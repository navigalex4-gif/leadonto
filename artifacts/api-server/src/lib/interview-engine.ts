import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenAI } from "@google/genai";
import {
  buildHumanOpeningV2,
  naturalRolePhrase,
  QUESTION_BANK_V2,
  selectQuestionFromBankV2,
  type InterviewFiltersV2,
  type QuestionBankEntryV2,
} from "./question-bank-v2.js";

export type InterviewProvider = "groq" | "gemini" | "claude" | "grok" | "fallback";

export type InterviewTurnRequest = {
  coachName: string;
  coachRole?: string;
  candidateName?: string;
  filters: InterviewFiltersV2;
  resumeSummary?: string;
  conversationHistory: Array<{ role: "interviewer" | "candidate"; text: string }>;
  practiceFocus?: "standard" | "scaffold" | "example" | "tradeoff";
  lastAnswer?: string;
  askedQuestions: string[];
  askedQuestionIds?: string[];
  targetCompetency?: string;
  variationSeed?: string;
  isOpening?: boolean;
  unclearRetryCount?: number;
};

export type InterviewTurnResult = {
  text: string;
  source: InterviewProvider;
  questionId: string;
  cached: boolean;
  isFollowUp: boolean;
};

const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX_ENTRIES = 200;
type QuestionProvider = Exclude<InterviewProvider, "fallback">;
export const QUESTION_PROVIDER_ORDER = ["groq", "gemini", "claude", "grok"] as const;
const providerBackoffUntil = new Map<QuestionProvider, number>();
let vertexDisabledUntil = 0;

function pauseProvider(provider: QuestionProvider, err: unknown) {
  const error = err as { status?: number; message?: string } | null;
  const status = error?.status;
  const msg = error?.message ?? "";
  if (status === 401 || status === 403 || status === 404 || status === 429 || status === 529 || /credit balance|billing|permission|not_found/i.test(msg)) {
    const cooldown = status === 429 ? 60_000 : 10 * 60_000;
    providerBackoffUntil.set(provider, Date.now() + cooldown);
  }
}

const responseCache = new Map<string, { value: InterviewTurnResult; expiresAt: number }>();

function getCached(key: string): InterviewTurnResult | null {
  const hit = responseCache.get(key);
  if (!hit) return null;
  if (hit.expiresAt <= Date.now()) {
    responseCache.delete(key);
    return null;
  }
  // Refresh insertion order for simple LRU behavior
  responseCache.delete(key);
  responseCache.set(key, hit);
  return { ...hit.value, cached: true };
}

function setCached(key: string, value: InterviewTurnResult): void {
  if (responseCache.size >= CACHE_MAX_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey !== undefined) responseCache.delete(oldestKey);
  }
  responseCache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
}

export function isInterviewAiDisabled(): boolean {
  const flag = (process.env["INTERVIEW_AI_DISABLED"] ?? "").trim().toLowerCase();
  return flag === "1" || flag === "true" || flag === "yes";
}

function groqApiKey() {
  return (process.env["GROQ_API_KEY"] ?? process.env["GROQ API KEY"] ?? "").trim();
}

function grokKey() {
  return process.env["XAI_API_KEY"]?.trim() || process.env["GROK_API_KEY"]?.trim();
}

function geminiKeys(): string[] {
  const keys = [process.env["GEMINI_API_KEY"], process.env["GEMINI API KEY"], process.env["GOOGLE_API_KEY"],
    process.env["GEMINI_API_KEY_BACKUP"], process.env["GEMINI_FALLBACK_API_KEY"]];
  return [...new Set(keys.map(key => key?.replace(/^["'\s]+|["'\s]+$/g, "")).filter((key): key is string => Boolean(key)))];
}

export function getConfiguredProviderOrder(): QuestionProvider[] {
  if (isInterviewAiDisabled()) return [];
  const now = Date.now();
  const configured = {
    groq: groqApiKey(),
    gemini: geminiKeys()[0] || (vertexDisabledUntil <= now ? process.env["GOOGLE_VERTEX_SERVICE_ACCOUNT_JSON"] : ""),
    claude: process.env["ANTHROPIC_DIRECT_API_KEY"] || process.env["ANTHROPIC_API_KEY"],
    grok: grokKey(),
  };
  return QUESTION_PROVIDER_ORDER.filter(provider => Boolean(configured[provider]?.trim()) && (providerBackoffUntil.get(provider) ?? 0) <= now);
}

let cachedVertexAi: GoogleGenAI | null = null;
function getVertexClient(): GoogleGenAI | null {
  if (vertexDisabledUntil > Date.now()) return null;
  const vertexJson = process.env["GOOGLE_VERTEX_SERVICE_ACCOUNT_JSON"];
  if (vertexJson) {
    if (cachedVertexAi) return cachedVertexAi;
    const creds = JSON.parse(vertexJson) as { project_id?: string; client_email?: string; private_key?: string };
    if (creds.project_id && creds.client_email && creds.private_key) {
      cachedVertexAi = new GoogleGenAI({
        vertexai: true,
        project: creds.project_id,
        location: process.env["GOOGLE_VERTEX_LOCATION"] || "global",
        googleAuthOptions: {
          credentials: { client_email: creds.client_email, private_key: creds.private_key },
          scopes: ["https://www.googleapis.com/auth/cloud-platform"],
        },
      });
      return cachedVertexAi;
    }
  }
  return null;
}

function logGenerationFailure(provider: string, kind: string, model: string, err: unknown) {
  const error = err as { status?: unknown; name?: unknown } | null;
  // Exclude request bodies, credentials, provider error text and candidate answers.
  console.warn(JSON.stringify({
    event: "interview_generation_failed", provider, kind, model,
    status: typeof error?.status === "number" ? error.status : undefined,
    reason: error instanceof Error ? error.name : "InvalidResponse",
  }));
}

type AnswerDiagnosis = {
  mode: "opening" | "clarify_once" | "skip" | "probe_vague" | "probe_ownership" | "challenge_or_next" | "next_topic";
  guidance: string;
};

function isUnclearInterviewAnswer(text: string): boolean {
  const cleaned = text.replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim().toLowerCase();
  if (!cleaned) return true;
  if (/^(?:u+h+|u+m+|h+m+|e+r+|a+h+|h+u+h+|o+h+|inaudible|noise|pardon|what|sorry)(?:\s+(?:u+h+|u+m+|h+m+|e+r+|a+h+|sorry|what))*$/i.test(cleaned)) {
    return true;
  }
  const words = cleaned.split(" ").filter(Boolean);
  return words.length < 4 && words.every((w) => w.length <= 2 || !/[aeiouy]/i.test(w));
}

export function analyzeAnswerForAdaptation(
  lastAnswer: string | undefined,
  historyLen: number,
  isOpening?: boolean,
  unclearRetryCount = 0,
): AnswerDiagnosis {
  if (isOpening || !lastAnswer?.trim()) {
    return {
      mode: "opening",
      guidance: "Warmly welcome the candidate by your name and ask the natural opening question for their selected role and level.",
    };
  }
  const trimmed = lastAnswer.trim();
  const words = trimmed.split(/\s+/).filter(Boolean).length;
  const lower = trimmed.toLowerCase();

  if (/\b(don'?t know|do not know|not sure|no idea|skip|next question|move on)\b/.test(lower)) {
    return {
      mode: "skip",
      guidance: "Acknowledge kindly ('No problem at all — let's try a different angle.') and move cleanly to the next question without dwelling.",
    };
  }
  if (isUnclearInterviewAnswer(trimmed) || words < 8) {
    if (unclearRetryCount === 0) {
      return {
        mode: "clarify_once",
        guidance: "The candidate's answer was unclear or too brief. Warmly ask them ONCE in one short sentence to repeat or clarify what they meant, staying on the same topic without jumping ahead.",
      };
    }
    return {
      mode: "skip",
      guidance: "You already asked to clarify on the previous turn and the answer is still unclear. Warmly say 'No problem, let's move on' and immediately ask a fresh question in the next competency. Do not ask them to repeat again.",
    };
  }
  if (/\bwe\b/i.test(trimmed) && !/\bi\b/i.test(trimmed)) {
    return {
      mode: "probe_ownership",
      guidance: "The candidate spoke mostly about 'we'. Briefly appreciate the team context and ask what part they personally owned or decided.",
    };
  }
  if (historyLen >= 2 && historyLen % 4 === 2 && /\d|percent|%|result|metric|customer|bug|project/i.test(trimmed)) {
    return {
      mode: "challenge_or_next",
      guidance: "Acknowledge the concrete detail they shared, then gently test an assumption, trade-off, or measurable result behind it.",
    };
  }
  return {
    mode: "next_topic",
    guidance: "Ask the next job-relevant question directly. Connect it to a specific detail only when that detail changes what you would ask. Never open with a generic acknowledgement.",
  };
}

const COMPANY_STYLE_CONTEXT: Record<string, string> = {
  mnc: "MNC / Corporate (structured processes, stakeholder professionalism, measurable impact)",
  it: "IT / Tech & Software (engineering/IT services & product teams like TCS, Infosys, SaaS — system thinking, debugging, delivery, clean communication)",
  banking: "Banking / BFSI & Finance (HDFC, ICICI, SBI, NBFCs — KYC/RBI compliance, accuracy with numbers, customer trust, integrity, cross-selling ethics)",
  startup: "Startup / Fast-paced (high ownership, wearing multiple hats, speed, scrappy execution, user obsession)",
  bpo: "BPO / Customer Support (clear pronunciation, active listening, empathy, AHT/CSAT balance, handling irate callers calmly)",
  consulting: "Consulting / Audit (Big 4 / Advisory — structured problem solving, client readiness, data-backed recommendations)",
  healthcare: "Healthcare / Pharma (patient safety, regulatory precision, SOP adherence, compassionate communication)",
  edtech: "EdTech / Teaching (clarity of explanation, student empathy, counselling/conversion, outcomes)",
  retail: "Retail / Sales & FMCG (store/field targets, objection handling, merchandising, customer rapport)",
  manufacturing: "Manufacturing / Core Engineering (safety, SOPs, lean/six-sigma quality, shop-floor coordination)",
  sme: "SME / Local Business (practicality, multi-tasking, loyalty, direct owner accountability)",
  government: "Government / PSU & Public Sector (constitutional values, balanced perspective, public service ethics, procedure fairness)",
};

export function buildInterviewSystemPrompt(req: InterviewTurnRequest, candidateEntry: QuestionBankEntryV2): string {
  const { coachName, coachRole = "Interviewer", filters } = req;
  const roleName = naturalRolePhrase(filters.roleLabel || filters.role, filters.role);
  const language = filters.language || "English";
  const companyDesc = COMPANY_STYLE_CONTEXT[(filters.companyType || "mnc").toLowerCase()] || (filters.companyType || "mnc");

  return [
    `You are ${coachName}, a ${coachRole} conducting a live spoken mock interview.`,
    `PERSONA & TONE: You are a curious, experienced human-style recruiter in a live conversation. Speak in short, everyday English with contractions. Never recite the question bank, give stock praise, narrate your process or use corporate jargon. Listen and respond to what the candidate actually said.`,
    `INTERVIEW JUDGMENT: Privately assess relevance, specificity, evidence, gaps and contradictions. Decide whether to clarify, probe a detail, test understanding or move on. Reference only details actually stated. If an answer is unclear or unintelligible and you have not clarified it yet, ask ONCE politely to repeat or clarify; if the answer is still unclear after one clarification attempt (or the candidate says they don't know), warmly acknowledge and immediately move on to a different question. A relevant, substantive answer may receive at most one meaningful follow-up, then change topic; accept coursework, projects, volunteering, internships and everyday examples for freshers. Never assume employment experience. Answer genuine candidate questions briefly before continuing.`,
    `OPENING: On the first turn, introduce yourself by name and ask only for a brief self-introduction. For freshers/campus use simple everyday language. No company-type labels, enterprise jargon, job assumptions or multi-part questions. Do not address anyone as "there".`,
    `SELECTED INTERVIEW FILTERS (STAY STRICTLY ON THESE):`,
    `- Role: ${roleName} (${filters.role})`,
    `- Experience level: ${filters.level || "Fresher"}`,
    `- Domain: ${filters.domain || candidateEntry.domain}`,
    `- Company style: ${companyDesc}`,
    `- Interview round: ${filters.round || "hr"}`,
    `- Difficulty: ${filters.difficulty || "medium"}`,
    `- Language: ${language === "English" ? "Everyday spoken English (clear, natural Indian-workplace friendly)" : `English interview with active ${language} helper support: if the candidate speaks or asks for help in ${language}, briefly help/clarify in warm ${language} (1 short sentence), then smoothly switch back to English for the next interview question`}`,
    "For each new topic pick an actual task, decision or work sample for the named job. Ask what the candidate would do or personally did. Frame communication and HR questions in that job context. For an unspecified role, use transferable evidence from the answer. Avoid trivia and invented employer details.",
    `HARD RULES (NEVER BREAK):`,
    `1. Ask EXACTLY ONE concise question per turn (1 short spoken sentence, ideally 10–22 words, strictly under 28 words total) so spoken delivery feels crisp and immediate.`,
    `2. Plain spoken dialogue ONLY: NO bullet lists, NO numbered lists, NO markdown, NO stage directions. Never say category, round, experience, competency or filter labels aloud (including Freshers / Campus or translated labels). Use complete, everyday sentences a recruiter would actually speak. For campus candidates, use studies, interests, internships, projects or realistic simple situations, not corporate jargon.`,
    `3. NEVER reveal the ideal answer, scorecard rubric, or expected themes (${candidateEntry.expectedThemes.join(", ")}) to the candidate.`,
    `4. NEVER repeat or closely paraphrase any already-asked question.`,
    `5. Respect the evidence boundary: never assume the candidate worked on a team, pricing decision, client account, project, or company they did not explicitly mention in their own answers. For Freshers, keep questions anchored in college studies, everyday customer scenarios, or simple hypothetical situations ("How would you handle...").`,
  ].join("\n");
}

export function buildInterviewTurnPrompt(
  req: InterviewTurnRequest,
  candidateEntry: QuestionBankEntryV2,
  diagnosis: AnswerDiagnosis,
): string {
  const candidateName = (req.candidateName || "there").split(" ")[0];
  const recentHistory = req.conversationHistory
    .slice(-16)
    .map((m) => `${m.role === "interviewer" ? req.coachName : candidateName}: ${m.text}`)
    .join("\n");

  const resumeBlock = req.resumeSummary?.trim()
    ? `Candidate resume context (adapt naturally if relevant, don't recite verbatim): ${req.resumeSummary.trim().slice(0, 600)}`
    : "Candidate resume context: Not provided.";

  const helperLang = req.filters.language || "English";
  const spokeInHelper =
    helperLang !== "English" &&
    Boolean(req.lastAnswer?.trim()) &&
    (/[\u0900-\u0DFF]/.test(req.lastAnswer!) ||
      /\b(samajh|hindi|tamil|telugu|marathi|bengali|gujarati|matlab|batao|kya|kaise|nahi|haan|mera|naam|bolna|madad)\b/i.test(req.lastAnswer!));

  return [
    `Candidate first name: ${candidateName === "there" ? "Not provided" : candidateName}`,
    resumeBlock,
    `Recent conversation:\n${recentHistory || "(Start of interview)"}`,
    req.lastAnswer ? `Candidate's latest answer: "${req.lastAnswer.trim()}"` : "",
    spokeInHelper
      ? `HELPER LANGUAGE SWITCH: The candidate just spoke in ${helperLang}. Warmly help or clarify in 1 short ${helperLang} sentence, then immediately switch back to English to ask the next interview question.`
      : "",
    `Already asked (do NOT repeat):\n${req.askedQuestions.map((q, i) => `${i + 1}. ${q}`).join("\n") || "(None)"}`,
    `Adaptation instruction for this turn (${diagnosis.mode}): ${diagnosis.guidance}`,
    req.practiceFocus === "scaffold" ? "Keep this question short. Offer one specific situation, with one action to describe." :
      req.practiceFocus === "example" ? "Where appropriate, invite one concrete example or outcome the candidate personally influenced." :
      req.practiceFocus === "tradeoff" ? "When appropriate, test a choice between two plausible alternatives. Keep the selected role and difficulty." : "",
    `Optional question-bank inspiration (use a new topic when the answer is unclear): ${candidateEntry.competency}, ${candidateEntry.difficulty}.`,
    `- Possible new topic only if a follow-up is not more useful: "${candidateEntry.question}"`,
    `- Follow-up probes you may adapt if probing their last answer: ${candidateEntry.followUpProbes.map((p) => `"${p}"`).join(" | ")}`,
    `Output ONLY the spoken interviewer reply (optional short bridge + one natural question).`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

function sanitizeSpokenOutput(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, "")
    .replace(/^[-*•\d.)]+\s+/gm, "")
    .replace(/[*_`#>]/g, "")
    .replace(/^(?:Ack|Next|Question|Interviewer):\s*/gim, "")
    .replace(/\s+/g, " ")
    .replace(/^(?:got it(?:,? that helps)?|good to know|thanks for sharing(?: that)?|that makes sense)\s*[.,!—–-]+\s*/i, "")
    .replace(/^\p{Ll}/u, letter => letter.toUpperCase())
    .trim();
}

function findMatchingBankEntry(questionText: string): QuestionBankEntryV2 | undefined {
  const norm = questionText.toLowerCase().replace(/[^a-z0-9\s]/g, "").trim();
  return QUESTION_BANK_V2.find((e) => {
    const qNorm = e.question.toLowerCase().replace(/[^a-z0-9\s]/g, "").trim();
    return qNorm === norm || (norm.length > 18 && qNorm.includes(norm.slice(0, 24)));
  });
}

export function buildStaticFallbackTurn(req: InterviewTurnRequest): InterviewTurnResult {
  const diagnosis = analyzeAnswerForAdaptation(
    req.lastAnswer,
    req.conversationHistory.length,
    req.isOpening,
    req.unclearRetryCount ?? 0,
  );
  const seed = `${req.variationSeed || "fb"}:${req.askedQuestions.length}`;

  if (req.isOpening || req.askedQuestions.length === 0) {
    const openingText = buildHumanOpeningV2({
      coachName: req.coachName,
      role: req.filters.role,
      roleLabel: req.filters.roleLabel || req.filters.role,
      level: req.filters.level,
      companyType: req.filters.companyType,
      round: req.filters.round,
      variationSeed: seed,
    });
    return {
      text: openingText,
      source: "fallback",
      questionId: "v2-opening",
      cached: false,
      isFollowUp: false,
    };
  }

  // Dynamic static follow-up when last answer was brief/ownership-ambiguous
  const lastInterviewerTurn = [...req.conversationHistory].reverse().find((m) => m.role === "interviewer");
  const matchedEntry = lastInterviewerTurn ? findMatchingBankEntry(lastInterviewerTurn.text) : undefined;
  const unusedProbe = matchedEntry?.followUpProbes.find(
    (probe) => !req.askedQuestions.some((asked) => asked.toLowerCase().includes(probe.slice(0, 20).toLowerCase())),
  );

  if (
    unusedProbe &&
    (diagnosis.mode === "probe_vague" || diagnosis.mode === "probe_ownership" || diagnosis.mode === "challenge_or_next")
  ) {
    const bridges = [
      "Got it —",
      "Makes sense.",
      "Thanks for sharing that.",
    ];
    const bridge = bridges[req.askedQuestions.length % bridges.length]!;
    return {
      text: `${bridge} ${unusedProbe}`,
      source: "fallback",
      questionId: `${matchedEntry!.id}:probe`,
      cached: false,
      isFollowUp: true,
    };
  }

  const nextEntry = selectQuestionFromBankV2(
    {
      ...req.filters,
      competency: req.targetCompetency || req.filters.competency,
    },
    req.askedQuestions,
    seed,
  );

  return {
    text: nextEntry.question,
    source: "fallback",
    questionId: nextEntry.id,
    cached: false,
    isFollowUp: false,
  };
}

const SET_COMPETENCIES = ["domainKnowledge", "communication", "problemSolving", "adaptability", "ownership", "collaboration", "personality", "education", "itSkills"];

const SET_RESPONSE_SCHEMA = {
  type: "object",
  properties: Object.fromEntries(SET_COMPETENCIES.map(key => [key, { type: "string" }])),
  required: SET_COMPETENCIES,
};

type Generation = "set" | "turn";

async function generateQuestions(provider: QuestionProvider, kind: Generation, system: string, prompt: string, signal: AbortSignal) {
  const maxTokens = kind === "set" ? 2000 : 120;
  if (provider === "groq") {
    const model = process.env["GROQ_MODEL"] || "openai/gpt-oss-20b";
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      signal,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${groqApiKey()}` },
      body: JSON.stringify({
        model,
        messages: [{ role: "system", content: system }, { role: "user", content: prompt }],
        max_tokens: maxTokens,
        temperature: 0.6,
        ...(model.startsWith("openai/gpt-oss-") ? { reasoning_effort: "low" } : {}),
        ...(kind === "set" ? { response_format: { type: "json_object" } } : {}),
      }),
    });
    if (!response.ok) throw Object.assign(new Error(`Groq interview HTTP ${response.status}`), { status: response.status });
    const result = await response.json() as { choices?: { message?: { content?: string } }[] };
    return result.choices?.[0]?.message?.content ?? "";
  }
  if (provider === "claude") {
    const direct = process.env["ANTHROPIC_DIRECT_API_KEY"]?.trim();
    const primary = process.env["ANTHROPIC_API_KEY"]?.trim();
    const base = (process.env["ANTHROPIC_BASE_URL"]?.trim() || "https://api.anthropic.com").replace(/\/v1\/?$/, "").replace(/\/$/, "");
    const connections = [
      ...(primary ? [{ apiKey: primary, baseURL: base }] : []),
      ...(direct && (direct !== primary || base !== "https://api.anthropic.com")
        ? [{ apiKey: direct, baseURL: "https://api.anthropic.com" }] : []),
    ];
    for (const { apiKey, baseURL } of connections) {
      signal.throwIfAborted();
      const model = (kind === "set" && process.env["CLAUDE_INTERVIEW_SET_MODEL"]) || process.env["CLAUDE_INTERVIEW_MODEL"] ||
        (kind === "set" ? "claude-sonnet-4-5" : "claude-haiku-4-5");
      try {
        const client = new Anthropic({ apiKey, baseURL, maxRetries: 0 });
        const result = await client.messages.create({
          model, system, max_tokens: maxTokens, messages: [{ role: "user", content: prompt }],
        }, { signal });
        return result.content.map(part => part.type === "text" ? part.text : "").join("");
      } catch (err) {
        logGenerationFailure(provider, kind, model, err);
      }
    }
    throw Object.assign(new Error("Claude unavailable"), { status: 503 });
  }
  if (provider === "gemini") {
    const model = (kind === "set" && process.env["GEMINI_INTERVIEW_SET_MODEL"]) || process.env["GEMINI_INTERVIEW_MODEL"] ||
      (kind === "set" ? "gemini-3.8-flash" : "gemini-3.5-flash-lite");
    for (const apiKey of geminiKeys()) {
      signal.throwIfAborted();
      try {
        const response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
          body: JSON.stringify({
            model, input: prompt, system_instruction: system, store: false,
            generation_config: {
              max_output_tokens: maxTokens,
              ...(/^gemini-3\.8-flash$/.test(model) ? { thinking_level: "low" } : {}),
              ...(/^gemini-3\.5-flash-lite$/.test(model) ? { thinking_level: "minimal" } : {}),
            },
            ...(kind === "set" ? {
              response_format: { type: "text", mime_type: "application/json", schema: SET_RESPONSE_SCHEMA },
            } : {}),
          }),
          signal: kind === "set" ? AbortSignal.any([signal, AbortSignal.timeout(12_000)]) : signal,
        });
        if (!response.ok) throw Object.assign(new Error("Gemini request failed"), { status: response.status });
        type Content = { type: string; text?: string };
        const result = await response.json() as { steps?: { type: string; content?: Content[] }[] };
        const text = result.steps?.filter(step => step.type === "model_output")
          .flatMap(step => step.content ?? []).filter(part => part.type === "text")
          .map(part => part.text ?? "").join("").trim();
        if (text) return text;
      } catch (err) {
        logGenerationFailure(provider, kind, model, err);
      }
    }
    signal.throwIfAborted();
    const vertex = getVertexClient();
    if (vertex) {
      try {
        const result = await vertex.models.generateContent({
          model, contents: prompt, config: {
            systemInstruction: system, maxOutputTokens: maxTokens, abortSignal: signal,
            ...(kind === "set" ? { responseMimeType: "application/json" } : {}),
          },
        });
        return result.text ?? "";
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const status = (err as { status?: number })?.status;
        if (status === 401 || status === 403 || /BILLING_DISABLED|PERMISSION_DENIED|billing/i.test(msg)) {
          vertexDisabledUntil = Date.now() + 30 * 60_000;
        }
        throw err;
      }
    }
    throw new Error("Gemini unavailable");
  }

  const response = await fetch("https://api.x.ai/v1/chat/completions", {
    method: "POST", signal,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${grokKey()}` },
    body: JSON.stringify({
      model: process.env["GROK_INTERVIEW_MODEL"] || "grok-4.7",
      messages: [{ role: "system", content: system }, { role: "user", content: prompt }],
      max_tokens: maxTokens,
    }),
  });
  if (!response.ok) throw new Error(`xAI interview HTTP ${response.status}`);
  const result = await response.json() as { choices?: { message?: { content?: string } }[] };
  return result.choices?.[0]?.message?.content ?? "";
}

async function firstValidGeneration<T>(kind: Generation, system: string, prompt: string, validate: (raw: string) => T | null, cancelled?: AbortSignal) {
  const providers = getConfiguredProviderOrder();
  if (providers.length === 0) return null;

  // Live turns race configured fast providers concurrently inside a tight
  // 950ms window so slow/failing providers cannot consume turn latency.
  if (kind === "turn") {
    const turnTimeout = AbortSignal.timeout(950);
    const raceCtrl = new AbortController();
    const onCancel = () => raceCtrl.abort();
    cancelled?.addEventListener("abort", onCancel, { once: true });
    turnTimeout.addEventListener("abort", onCancel, { once: true });
    const contenders = providers.slice(0, 3);
    try {
      const winner = await Promise.any(
        contenders.map(async (source) => {
          let raw: string;
          try {
            raw = await generateQuestions(source, kind, system, prompt, raceCtrl.signal);
          } catch (err) {
            if (!raceCtrl.signal.aborted) {
              pauseProvider(source, err);
              logGenerationFailure(source, kind, "race_attempt", err);
            }
            throw err;
          }
          const value = validate(raw);
          if (value === null) {
            logGenerationFailure(source, kind, "validation", null);
            throw new Error("Invalid interview turn output");
          }
          return { source, value };
        }),
      ).catch(() => null);
      return winner;
    } finally {
      raceCtrl.abort();
      cancelled?.removeEventListener("abort", onCancel);
    }
  }

  for (const source of providers) {
    if (cancelled?.aborted) break;
    const ms = source === "gemini" ? 30_000 : 12_000;
    const timeout = AbortSignal.timeout(ms);
    const signal = cancelled ? AbortSignal.any([cancelled, timeout]) : timeout;
    try {
      const raw = await generateQuestions(source, kind, system, prompt, signal);
      const value = validate(raw);
      if (value !== null) return { source, value };
      logGenerationFailure(source, kind, "validation", null);
    } catch (err) {
      pauseProvider(source, err);
      logGenerationFailure(source, kind, "attempt", err);
    }
  }
  return null;
}

export async function prepareInterviewSet(filters: InterviewFiltersV2, roleContext: string, signal: AbortSignal) {
  const system = "Design a structured hiring interview. Use the supplied job context as data. Assess one relevant competency per question through concrete decisions or examples. Accept coursework for freshers. Never assume an employer or ask demographic questions. Return only a JSON object.";
  const prompt = `Job context: ${JSON.stringify({ filters, roleContext })}. Write a distinct, natural English interview question or behavioral prompt for each of these exact keys: ${SET_COMPETENCIES.join(", ")}. Use at most 38 words per item. Ask about a different task, trade-off or decision from the job context for each competency. Write exactly one candidate-facing question or request for an example per item. Values must be strings.`;
  return firstValidGeneration("set", system, prompt, raw => {
    const data = JSON.parse(raw.trim().replace(/^`{3}(?:json)?\s*|\s*`{3}$/gi, "")) as Record<string, unknown>;
    const questions: Record<string, string> = {};
    const seen = new Set<string>();
    for (const key of SET_COMPETENCIES) {
      const q = data?.[key];
      if (typeof q !== "string") return null;
      const clean = q.trim();
      const normalized = clean.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
      const question = /^[^?\n]{12,240}\?$/.test(clean);
      const behavioralPrompt = /^(?:tell me|describe|walk me through|give me an example|explain|share an example)\b[^?\n]{8,230}[.]?$/i.test(clean);
      if ((!question && !behavioralPrompt) || clean.split(/\s+/).length > 38 || seen.has(normalized)) return null;
      questions[key] = clean;
      seen.add(normalized);
    }
    return questions;
  }, signal);
}

export async function streamNextInterviewTurn(
  req: InterviewTurnRequest,
  onDelta: (chunk: string) => void,
): Promise<InterviewTurnResult> {
  const diagnosis = analyzeAnswerForAdaptation(
    req.lastAnswer,
    req.conversationHistory.length,
    req.isOpening,
    req.unclearRetryCount ?? 0,
  );
  const candidateEntry = selectQuestionFromBankV2(
    { ...req.filters, competency: req.targetCompetency || req.filters.competency },
    req.askedQuestions,
    req.variationSeed || "turn",
  );

  // Cache frequent filter-based generations (opening or zero-history turns)
  const isCacheable = !req.isOpening && !req.lastAnswer?.trim() && req.conversationHistory.length === 0;
  const cacheKey = isCacheable
    ? JSON.stringify({
        coach: req.coachName,
        filters: req.filters,
        opening: Boolean(req.isOpening),
        providers: getConfiguredProviderOrder(),
        disabled: isInterviewAiDisabled(),
      })
    : null;

  if (cacheKey) {
    const hit = getCached(cacheKey);
    if (hit) {
      onDelta(hit.text);
      return hit;
    }
  }

  const generated = await firstValidGeneration("turn", buildInterviewSystemPrompt(req, candidateEntry),
    buildInterviewTurnPrompt(req, candidateEntry, diagnosis), raw => {
      const text = sanitizeSpokenOutput(raw);
      if (!text.endsWith("?") || text.split("?").length !== 2 ||
          text.split(/\s+/).length > 38 || req.askedQuestions.some(q => q.toLowerCase() === text.toLowerCase())) return null;
      return text;
    });
  if (generated) {
    const result = {
      text: generated.value, source: generated.source, questionId: candidateEntry.id, cached: false,
      isFollowUp: diagnosis.mode === "probe_ownership" || diagnosis.mode === "challenge_or_next",
    };
    onDelta(result.text);
    if (cacheKey) setCached(cacheKey, result);
    return result;
  }

  // Deterministic static fallback from cleaned v2 question bank
  const fallback = buildStaticFallbackTurn(req);
  onDelta(fallback.text);
  if (cacheKey) setCached(cacheKey, fallback);
  return fallback;
}

export type AskQuestionInput = {
  question: string;
  role?: string;
  roleLabel?: string;
  level?: string;
  companyType?: string;
  language?: string;
};

export type AskQuestionAnswer = {
  directAnswer: string;
  whyTheyAsk: string;
  keyPoints: string[];
  mistakesToAvoid: string[];
  followUpQuestion: string;
  languageTip: string;
  provider: string;
};

const ASK_QA_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    directAnswer: { type: "string" },
    whyTheyAsk: { type: "string" },
    keyPoints: { type: "array", items: { type: "string" } },
    mistakesToAvoid: { type: "array", items: { type: "string" } },
    followUpQuestion: { type: "string" },
    languageTip: { type: "string" },
  },
  required: ["directAnswer", "whyTheyAsk", "keyPoints", "mistakesToAvoid", "followUpQuestion", "languageTip"],
};

const QA_CACHE_MAX = 200;
const QA_CACHE_TTL_MS = 15 * 60 * 1000;
const qaAnswerCache = new Map<string, { value: AskQuestionAnswer; expiresAt: number }>();

function getQaCached(key: string): AskQuestionAnswer | null {
  const hit = qaAnswerCache.get(key);
  if (!hit) return null;
  if (hit.expiresAt <= Date.now()) {
    qaAnswerCache.delete(key);
    return null;
  }
  qaAnswerCache.delete(key);
  qaAnswerCache.set(key, hit);
  return hit.value;
}

function setQaCached(key: string, value: AskQuestionAnswer): void {
  if (qaAnswerCache.size >= QA_CACHE_MAX) {
    const oldest = qaAnswerCache.keys().next().value;
    if (oldest !== undefined) qaAnswerCache.delete(oldest);
  }
  qaAnswerCache.set(key, { value, expiresAt: Date.now() + QA_CACHE_TTL_MS });
}

async function runQaProvider(
  provider: QuestionProvider,
  system: string,
  prompt: string,
  signal: AbortSignal,
): Promise<string> {
  if (provider === "gemini") {
    const model = process.env["GEMINI_QA_MODEL"] || "gemini-3.5-flash-lite";
    for (const apiKey of geminiKeys()) {
      signal.throwIfAborted();
      try {
        const response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
          body: JSON.stringify({
            model,
            input: prompt,
            system_instruction: system,
            store: false,
            generation_config: {
              max_output_tokens: 750,
              ...(/^gemini-3\.(?:5|8)-flash/.test(model) ? { thinking_level: "minimal" } : {}),
            },
            response_format: { type: "text", mime_type: "application/json", schema: ASK_QA_RESPONSE_SCHEMA },
          }),
          signal,
        });
        if (!response.ok) throw Object.assign(new Error(`Gemini QA HTTP ${response.status}`), { status: response.status });
        type Content = { type: string; text?: string };
        const result = await response.json() as { steps?: { type: string; content?: Content[] }[] };
        const text = result.steps?.filter(step => step.type === "model_output")
          .flatMap(step => step.content ?? []).filter(part => part.type === "text")
          .map(part => part.text ?? "").join("").trim();
        if (text) return text;
      } catch (err) {
        if (signal.aborted) throw err;
        logGenerationFailure(provider, "set", model, err);
      }
    }
    throw new Error("Gemini QA unavailable");
  }
  if (provider === "groq") {
    const model = process.env["GROQ_MODEL"] || "openai/gpt-oss-20b";
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      signal,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${groqApiKey()}` },
      body: JSON.stringify({
        model,
        messages: [{ role: "system", content: system }, { role: "user", content: prompt }],
        max_tokens: 750,
        temperature: 0.45,
        ...(model.startsWith("openai/gpt-oss-") ? { reasoning_effort: "low" } : {}),
        response_format: { type: "json_object" },
      }),
    });
    if (!response.ok) throw Object.assign(new Error(`Groq QA HTTP ${response.status}`), { status: response.status });
    const result = await response.json() as { choices?: { message?: { content?: string } }[] };
    return result.choices?.[0]?.message?.content ?? "";
  }
  if (provider === "claude") {
    const direct = process.env["ANTHROPIC_DIRECT_API_KEY"]?.trim();
    const primary = process.env["ANTHROPIC_API_KEY"]?.trim();
    const base = (process.env["ANTHROPIC_BASE_URL"]?.trim() || "https://api.anthropic.com").replace(/\/v1\/?$/, "").replace(/\/$/, "");
    const connections = [
      ...(primary ? [{ apiKey: primary, baseURL: base }] : []),
      ...(direct && (direct !== primary || base !== "https://api.anthropic.com")
        ? [{ apiKey: direct, baseURL: "https://api.anthropic.com" }] : []),
    ];
    for (const { apiKey, baseURL } of connections) {
      signal.throwIfAborted();
      const model = process.env["CLAUDE_QA_MODEL"] || "claude-haiku-4-5";
      try {
        const client = new Anthropic({ apiKey, baseURL, maxRetries: 0 });
        const result = await client.messages.create({
          model, system, max_tokens: 750, messages: [{ role: "user", content: prompt }],
        }, { signal });
        return result.content.map(part => part.type === "text" ? part.text : "").join("");
      } catch (err) {
        if (signal.aborted) throw err;
        logGenerationFailure(provider, "set", model, err);
      }
    }
    throw Object.assign(new Error("Claude QA unavailable"), { status: 503 });
  }
  return generateQuestions(provider, "set", system, prompt, signal);
}

function normalizeQaJson(raw: string): Omit<AskQuestionAnswer, "provider"> | null {
  try {
    const cleaned = raw.trim().replace(/^`{3}(?:json)?\s*|\s*`{3}$/gi, "");
    const parsed = JSON.parse(cleaned) as Partial<AskQuestionAnswer>;
    const directAnswer = typeof parsed.directAnswer === "string" ? parsed.directAnswer.trim() : "";
    const whyTheyAsk = typeof parsed.whyTheyAsk === "string" ? parsed.whyTheyAsk.trim() : "";
    if (!directAnswer || !whyTheyAsk) return null;
    const keyPoints = Array.isArray(parsed.keyPoints)
      ? parsed.keyPoints.filter((x): x is string => typeof x === "string" && x.trim().length > 0).slice(0, 4)
      : [];
    const mistakesToAvoid = Array.isArray(parsed.mistakesToAvoid)
      ? parsed.mistakesToAvoid.filter((x): x is string => typeof x === "string" && x.trim().length > 0).slice(0, 3)
      : [];
    const followUpQuestion = typeof parsed.followUpQuestion === "string" ? parsed.followUpQuestion.trim() : "";
    const languageTip = typeof parsed.languageTip === "string" ? parsed.languageTip.trim() : "";
    return {
      directAnswer,
      whyTheyAsk,
      keyPoints: keyPoints.length ? keyPoints : ["Open directly with your core fit, share one real example, and connect to how you will contribute."],
      mistakesToAvoid: mistakesToAvoid.length ? mistakesToAvoid : ["Avoid vague generic adjectives without an example."],
      followUpQuestion: followUpQuestion || "Can you share one specific example of how you handled a similar challenge?",
      languageTip,
    };
  } catch {
    return null;
  }
}

export async function answerUserInterviewQuestion(
  input: AskQuestionInput,
  cancelled?: AbortSignal,
): Promise<AskQuestionAnswer> {
  const rawRole = (input.role || "general_hr").toLowerCase();
  const isGeneralRole =
    rawRole === "general_hr" ||
    rawRole === "hr" ||
    rawRole === "self_intro" ||
    rawRole === "communication" ||
    rawRole === "freshers";
  const roleLabel = isGeneralRole
    ? "General / HR (all academic/career backgrounds — NOT specifically Computer Science or Coding)"
    : (input.roleLabel || naturalRolePhrase(rawRole, rawRole));
  const level = input.level || "Fresher";
  const companyKey = (input.companyType || "mnc").toLowerCase();
  const companyDesc = COMPANY_STYLE_CONTEXT[companyKey] || companyKey;
  const language = input.language || "English";

  const cacheKey = JSON.stringify({
    q: input.question.trim().toLowerCase().replace(/\s+/g, " "),
    r: rawRole,
    l: level.toLowerCase(),
    c: companyKey,
    lang: language.toLowerCase(),
  });
  const cached = getQaCached(cacheKey);
  if (cached) return cached;

  const isTechContext =
    rawRole === "software" ||
    rawRole === "business_analyst" ||
    companyKey === "it" ||
    /\b(sql|python|java|javascript|react|api|coding|developer|software|git|bug)\b/i.test(input.question);

  const system = [
    "You are Lead Onto's senior Indian career & interview coach.",
    "STRICT FILTER RELEVANCE RULES (NEVER BREAK):",
    `1. Tailor ONLY to the selected Target Role ("${roleLabel}"), Company Style ("${companyDesc}"), and Experience Level ("${level}").`,
    !isTechContext
      ? "2. CRITICAL: Do NOT default to Computer Science, coding, Python, SQL, app development, fintech startups, or a software development team because the user selected a non-tech/general role! Keep the sample answer universally applicable using clean editable slots like [Your Degree/Background] and [One Project, Internship, or Responsibility]."
      : "2. Stay strictly within the selected technical/analytical scope and Company Style.",
    "3. NEVER invent fake entities or fake metrics such as 'XYZ University', 'ABC Corp', or made-up percentages ('improved by 20%'). Use clean editable placeholders like [Your College/Course] or natural everyday phrasing instead.",
    "4. For Freshers, base examples on academics, college projects, volunteering, internships, or transferable skills — never assume prior full-time corporate employment.",
    "5. Return ONLY valid JSON matching the requested schema. Keep directAnswer crisp, conversational, and natural (55–95 words) so it reads smoothly aloud in ~35 seconds.",
  ].join(" ");

  const prompt = [
    `Candidate's question: "${input.question.trim()}"`,
    `Selected Target Role: ${roleLabel}`,
    `Selected Company Style: ${companyDesc}`,
    `Selected Experience Level: ${level}`,
    `Helper Language: ${language}`,
    "Write the sample answer, interview rationale, key points, mistakes, and follow-up in English. Only the languageTip may use a different language.",
    language !== "English"
      ? `In "languageTip", write 1–2 practical sentences in simple ${language} on delivering this well.`
      : `In "languageTip", give 1 short spoken-delivery confidence tip in English.`,
    `Return ONLY JSON: { directAnswer, whyTheyAsk, keyPoints (3-4 concise items), mistakesToAvoid (2-3 concise items), followUpQuestion, languageTip }.`,
  ].join("\n");

  const configured = getConfiguredProviderOrder();
  const fastRaceOrder: QuestionProvider[] = [
    ...(["groq", "gemini", "claude", "grok"] as const).filter((p) => configured.includes(p)),
  ];

  if (fastRaceOrder.length > 0) {
    const raceCtrl = new AbortController();
    const timeout = AbortSignal.timeout(5_500);
    const onAbort = () => raceCtrl.abort();
    cancelled?.addEventListener("abort", onAbort, { once: true });
    timeout.addEventListener("abort", onAbort, { once: true });
    try {
      const winner = await Promise.any(
        fastRaceOrder.slice(0, 3).map(async (provider) => {
          try {
            const raw = await runQaProvider(provider, system, prompt, raceCtrl.signal);
            const parsed = normalizeQaJson(raw);
            if (!parsed) throw new Error("Invalid QA JSON");
            return { ...parsed, provider } as AskQuestionAnswer;
          } catch (err) {
            if (!raceCtrl.signal.aborted) {
              pauseProvider(provider, err);
            }
            throw err;
          }
        }),
      ).catch(() => null);

      if (winner) {
        setQaCached(cacheKey, winner);
        return winner;
      }
    } finally {
      raceCtrl.abort();
      cancelled?.removeEventListener("abort", onAbort);
    }
  }

  return {
    directAnswer: `For a ${level} ${isGeneralRole ? "candidate" : roleLabel} in a ${companyDesc.split("(")[0]!.trim()} environment, keep your answer crisp: "I completed [Your Degree/Course] where I built strong foundations in communication and teamwork. During [Your Project or Internship], I took responsibility for delivering work on time and solving practical issues, and I'm excited to bring that same ownership and eagerness to learn to your team."`,
    whyTheyAsk: `Interviewers assess your communication clarity, preparation for a ${companyDesc.split("(")[0]!.trim()} workplace, and whether your ${level} background fits the role.`,
    keyPoints: [
      "Start with a 1-sentence headline of your educational or practical background.",
      "Share one real responsibility or project from college, volunteering, or work — without exaggerating.",
      `Close by connecting your strengths directly to what ${companyDesc.split("(")[0]!.trim()} recruiters value.`,
    ],
    mistakesToAvoid: [
      "Reciting a memorised script or personal life story unrelated to the role.",
      "Adding unverified numbers or claiming skills not matched to the job description.",
    ],
    followUpQuestion: "What did you personally learn or contribute most during that experience?",
    languageTip: "Pause for half a second before speaking, smile naturally, and finish cleanly in under 45 seconds.",
    provider: "fallback",
  };
}
