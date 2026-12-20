import { ActivityVisual } from "@/components/english/live-visual";
import { usePracticeMemory } from "@/lib/use-practice-memory";
import { adaptTurn, practiceFocus, readPractice } from "@/lib/adaptive-practice";
import { useState, useCallback, useEffect, useRef, useMemo } from "react";
import { Link, useLocation } from "wouter";
import { Navbar } from "@/components/navbar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useHistory } from "@/lib/use-history";
import { useGeminiStream } from "@/lib/use-gemini-stream";
import { useSpeechRecognition } from "@/lib/use-speech-recognition";
import { useGoogleTTS, unlockAudio } from "@/lib/use-edge-tts";
import { useStudentProfile } from "@/lib/use-student-profile";
import { useAuth } from "@/lib/use-auth";
import { useCredits, chargeInterview, tickInterview, endInterview, interviewCreditCost, interviewBlockSeconds, INTERVIEW_MAX_BLOCKS } from "@/lib/use-credits";
import { useGuestTrial, guestInterviewsLeft, consumeGuestInterview } from "@/lib/guest-trial";
import { AnimatedAvatar } from "@/components/avatar";
import { INTERVIEW_COACHES, recommendedCoachFor } from "@/lib/tutors";
import { COMPETENCIES, coveredCompetencies, weightedScoreFor, areaForBeat, functionalKnowledgeFor, questionFrameworkFor, calibrationFor, type CompetencyKey } from "@/lib/interview-format";
import { useToast } from "@/hooks/use-toast";
import { PageMeta } from "@/components/page-meta";
import { MobilePrimaryCTA } from "@/components/mobile-primary-cta";
import { formatGeneratedText } from "@/lib/english-tools";
import { trackFirstValue, trackFunnel, withAcquisition } from "@/lib/analytics";
import { CelebrationOverlay } from "@/components/english/word-power";
import { XP_VALUES, useGamification } from "@/lib/use-gamification";
import { interviewVerdict as verdictFor, recommendationForWeighted, ratingLabel, RECOMMENDATION_STYLES, type RecommendationLabel } from "@/lib/interview-verdict";
import { GuruHomeButton } from "@/components/navigation/guru-home-button";
import { requestTranslation, type TranslationLanguage } from "@/lib/use-translation";
import { InterviewSetupScreen } from "@/components/interview/interview-setup-screen";
import { InterviewFeedbackScreen } from "@/components/interview/interview-feedback-screen";
import { LanguageSheet, getSavedLanguageSettings } from "@/components/shared/language-sheet";
import {
  buildHumanOpeningV2,
  selectQuestionFromBankV2,
} from "@/lib/question-bank-v2";
import { AiWaveIndicator, AiPulseDots } from "@/components/ui/ai-thinking-indicator";
import {
  Mic, MicOff, PlayCircle, ChevronRight, Download, Volume2,
  LogOut, CheckCircle2, ChevronDown, ArrowDown, MessageCircle, Pencil, Flame, Brain,
  Star, Clock, Timer, AlertCircle, Save, PhoneOff, VideoOff, Video, Target, XCircle,
  Maximize2, Minimize2,
  RotateCw, Lightbulb, Sparkles, Gauge, Globe, Send,
} from "lucide-react";

// ─── Constants ─────────────────────────────────────────────────────────────────

const INTERVIEW_TYPES = [
  { value: "hr", label: "HR Round · एचआर इंटरव्यू", icon: "🤝" },
  { value: "self_intro", label: "Self-Introduction · अपना परिचय", icon: "🙋‍♂️" },
  { value: "communication", label: "Communication Round · संचार कौशल", icon: "🗣️" },
  { value: "software", label: "Technical · सॉफ्टवेयर व तकनीकी", icon: "💻" },
  { value: "banking", label: "Banking / BFSI · बैंकिंग और वित्त", icon: "🏦" },
  { value: "sales", label: "Sales & Customer Service · सेल्स व सर्विस", icon: "📈" },
  { value: "operations", label: "Operations & Back-Office · ऑपरेशन्स", icon: "⚙️" },
  { value: "bpo", label: "BPO / Call Center · बीपीओ", icon: "☎️" },
  { value: "business_analyst", label: "Business Analyst · बिजनेस एनालिस्ट", icon: "📊" },
  { value: "marketing", label: "Marketing Manager · मार्केटिंग", icon: "📣" },
  { value: "finance", label: "Finance / CA · अकाउंट्स व वित्त", icon: "💰" },
  { value: "freshers", label: "Freshers / Campus · कॉलेज फ्रेशर्स", icon: "🎓" },
  { value: "government", label: "Government / UPSC · सरकारी नौकरी", icon: "🏛️" },
];

const EXPERIENCE_LEVELS = ["Fresher", "1-2 years", "3-5 years", "5+ years"];
const DURATIONS = [
  { value: 10, label: "10 minutes" },
  { value: 15, label: "15 minutes" },
  { value: 25, label: "25 minutes" },
];
// A calm, deliberate interviewer voice. This changes delivery speed only;
// reply-start timing remains live-conversation speed.
const INTERVIEW_SPEECH_RATE = 1.0;
const ANANYA_SPEECH_RATE = 0.97;

// ─── Types ─────────────────────────────────────────────────────────────────────

type SubScores = {
  communication?: number;
  grammar?: number;
  confidence?: number;
  technical?: number;
};

type QA = {
  question: string;
  answer?: string;
  feedback?: string;
  relevance?: string;
  alignment?: string;
  authenticityObservation?: string;
  score?: number;
} & SubScores;

type Coach = typeof INTERVIEW_COACHES[number];

/** Interviewers introduce themselves by name only, without honorifics. */
function interviewerDisplayName(name: string): string {
  return name.replace(/\s+(?:sir|ma['’]am|madam)\b/gi, "").trim();
}

function spokenRoleLabel(label: string): string {
  const clean = (label.split("·")[0] ?? label).replace(/\s+Interview$/i, "").trim();
  return /freshers?|campus|self.intro|communication/i.test(clean) ? "entry-level" : clean || "this job";
}

type CompetencyRating = { rating: number; comment: string };

type InterviewReport = {
  /** 0–100 overall (= weightedScore × 20). Kept for analytics, trends and
   *  older saved reports so nothing downstream breaks. */
  overallScore: number;
  /** 1–5 Total Weighted Score — the scorecard's primary result. */
  weightedScore: number;
  /** Strong Hire / Hire / Hold / No Hire, derived from weightedScore. */
  recommendation: RecommendationLabel;
  communicationScore: number;
  grammarScore: number;
  confidenceScore: number;
  technicalScore: number;
  roleFit: string;
  /** Concise hiring-panel summary grounded in transcript evidence. */
  hiringSummary?: string;
  /** How much usable evidence the interview produced; not a truth detector. */
  evidenceQuality?: "High" | "Medium" | "Low";
  /** Observable answer-quality signals, never a claim that the candidate is truthful. */
  authenticitySignals?: string[];
  /** Specific gaps or untested areas that prevent a confident hiring decision. */
  evidenceLimitations?: string[];
  /** Questions a human panel should verify in the next round. */
  followUpChecks?: string[];
  /** Practical next action for the candidate or recruiter. */
  recommendedNextStep?: string;
  /** The job role that best suits this candidate based on their interests,
   *  motivation, strengths and answers — may differ from the role interviewed
   *  for. Empty string when not assessed (e.g. older saved reports). */
  bestFitRole?: string;
  /** Human hiring-recommendation rationale shown next to the Selected / Not
   *  Selected result (the label itself is derived from overallScore). */
  verdictReason?: string;
  /** Per-competency 1–5 ratings, keyed by CompetencyKey (only the competencies
   *  this interview length covered are present). */
  competencies?: Partial<Record<CompetencyKey, CompetencyRating>>;
  strengths: string[];
  concerns: string[];
  /** Legacy field kept only so older saved reports still parse cleanly. */
  improvements?: string[];
  nextSteps: string[];
  questionScores?: Array<{
    score: number; communication: number; grammar: number;
    confidence: number; technical?: number; feedback: string;
    relevance?: string; alignment?: string; authenticityObservation?: string;
  }>;
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function parseSubScore(text: string, key: string): number | undefined {
  const pattern = new RegExp(`\\b${key}\\b[^\\d]{0,10}(\\d{1,2})(?:\\s*\\/\\s*10)?`, "i");
  const m = text.match(pattern);
  if (!m) return undefined;
  const n = parseInt(m[1]!);
  return n >= 1 && n <= 10 ? n : undefined;
}

function avgOf(nums: (number | undefined)[]): number {
  const valid = nums.filter((n): n is number => n !== undefined);
  return valid.length ? Math.round(valid.reduce((a, b) => a + b, 0) / valid.length) : 0;
}

function grade(score: number): { label: string; color: string; bg: string } {
  if (score >= 90) return { label: "Outstanding", color: "text-emerald-700", bg: "bg-emerald-50 border-emerald-200" };
  if (score >= 80) return { label: "Excellent", color: "text-green-700", bg: "bg-green-50 border-green-200" };
  if (score >= 70) return { label: "Good", color: "text-blue-700", bg: "bg-blue-50 border-blue-200" };
  if (score >= 60) return { label: "Average", color: "text-yellow-700", bg: "bg-yellow-50 border-yellow-200" };
  if (score >= 50) return { label: "Below Average", color: "text-orange-700", bg: "bg-orange-50 border-orange-200" };
  return { label: "Needs Work", color: "text-red-700", bg: "bg-red-50 border-red-200" };
}

const INTERVIEW_VOICE_STYLE = "Natural Indian English conversational interviewer.";

function interviewSpeechLanguage() {
  const settings = getSavedLanguageSettings();
  return settings.questionLang === "english" ? "English" : settings.helpLang;
}

function formatTime(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = Math.floor(totalSeconds % 60);
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}

async function streamInterviewNextTurn(
  payload: Record<string, unknown>,
  onChunk: (partial: string) => void,
  timeoutMs = 8500,
): Promise<{ text: string; source?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const base = (import.meta.env.BASE_URL ?? "/").replace(/\/$/, "");
  try {
    const response = await fetch(`${base}/api/interview/next-turn`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!response.ok || !response.body) {
      throw new Error(`Interview turn HTTP ${response.status}`);
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let full = "";
    let source: string | undefined;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data: ")) continue;
          try {
            const evt = JSON.parse(trimmed.slice(6)) as {
              content?: string;
              done?: boolean;
              source?: string;
              error?: string;
            };
            if (evt.error) throw new Error(evt.error);
            if (evt.content) {
              full += evt.content;
              onChunk(full);
            }
            if (evt.done) {
              source = evt.source;
              return { text: full.trim(), source };
            }
          } catch (parseErr) {
            if (parseErr instanceof Error && parseErr.message !== "Unexpected end of JSON input") {
              throw parseErr;
            }
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
    return { text: full.trim(), source };
  } finally {
    clearTimeout(timer);
  }
}

/** Remove any prompt artifacts (Ack:/Next:, labels, markdown) that could leak into TTS. */
function cleanForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, "")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/^(?:Ack|Next):\s*/gim, "")
    .replace(/\b(?:Ack|Next):\s*/gi, "")
    .replace(/^[A-Za-zÀ-ÿ'\s]{2,30}:\s*/, "")
    .replace(/\b(hello|hi|hey)(?:[,\s!]+)(?:hello|hi|hey)\b/gi, "$1")
    .replace(/\bchat(?:ting)?\b/gi, "conversation")
    .replace(/[#*_]+/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * Keep the live interviewer conversational: one clear question per turn.
 * The prompt asks the model for this shape, but this final guard prevents a
 * model occasionally returning a two-part questionnaire or a long paragraph.
 */
function keepOneSimpleQuestion(text: string): string {
  let question = text
    .replace(/^(?:Next|Question):\s*/i, "")
    .replace(/\s+/g, " ")
    .trim();

  const questionEnd = question.indexOf("?");
  if (questionEnd >= 0) {
    question = question.slice(0, questionEnd + 1).trim();
  } else {
    const sentenceEnd = question.search(/[.!](?:\s|$)/);
    if (sentenceEnd >= 0) question = question.slice(0, sentenceEnd + 1).trim();
  }

  return question;
}

const INTERVIEW_FALLBACK_QUESTIONS = [
  "What did you learn?",
  "What did you do first?",
  "What changed because of your actions?",
  "How would you handle it now?",
  "What would success look like?",
  "What would be most challenging?",
  "How would you explain your approach?",
  "What would you improve next time?",
  "What would you do if the plan failed?",
  "What is one example from your work or studies?",
  "How did you know it worked?",
  "What would help you do this well?",
  "What would you try differently?",
  "How would you make this easier?",
  "What is the first sign of a problem?",
  "What would you like to strengthen?",
];

const INTERVIEW_BEHAVIOR_MOMENTS = [
  "If the answer reveals effort or uncertainty, acknowledge that specific human detail briefly before asking the next question.",
  "If the answer is short, stay curious rather than sounding disappointed; offer a concrete angle that makes answering easier.",
  "If the candidate shares a win, let a little genuine energy through, then test what they personally contributed.",
  "Occasionally use a short bridge such as “That’s useful context,” “I can see why that mattered,” or “Let’s stay with that for a moment,” but never repeat one.",
  "Vary the shape of the next question: a choice, a counterfactual, a concrete example, a trade-off, a reflection, or a role-specific scenario.",
  "Leave room for a natural conversational beat. Do not pack every response with praise or rush to the next competency.",
];

const INTERVIEW_SCENARIOS = [
  "a first week in the role", "a deadline slipping", "a customer changing direction",
  "a handoff between teams", "a quality issue found late", "a manager asking for options",
  "a new tool being introduced", "two priorities competing", "a process that keeps failing",
  "a result that exceeded expectations", "a teammate challenging the approach", "limited information",
] as const;
const INTERVIEW_STAKEHOLDERS = [
  "a customer", "a teammate", "a manager", "a new joiner", "a senior leader", "a vendor",
  "another department", "a difficult prospect", "an operations partner", "an end user",
  "a compliance reviewer", "a small business owner",
] as const;
const INTERVIEW_CONSTRAINTS = [
  "with one day left", "without extra budget", "with incomplete data", "after a misunderstanding",
  "while quality still matters", "when the first plan fails", "with two reasonable options",
  "when the stakeholder disagrees", "under a strict policy", "during a busy period",
  "with a junior colleague involved", "when the result must be measured",
] as const;
const INTERVIEW_LENSES = [
  "personal ownership", "decision quality", "trade-off", "measurable result",
  "risk awareness", "customer impact", "team communication", "learning speed",
  "prioritisation", "clarity of explanation", "professional judgement", "follow-through",
] as const;
const INTERVIEW_QUESTION_SHAPES = [
  "ask for the first action", "ask what they would measure", "ask them to choose between two options",
  "ask what could go wrong", "ask how they would explain the decision", "ask what they would change",
  "ask for a real example", "ask how they would check understanding", "ask what success looks like",
  "ask for the hardest trade-off", "ask how they would involve another person", "ask what they learned",
] as const;

function hashInterviewSeed(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function interviewSeededIndex(seed: string, length: number, offset = 0): number {
  const base = hashInterviewSeed(seed);
  const mixed = Math.imul(base ^ Math.imul(offset + 1, 374761393), 668265263) >>> 0;
  return mixed % length;
}

function interviewTurnBlueprint(seed: string, turn: number, areaKey: string): string {
  const offset = turn * 5 + hashInterviewSeed(areaKey);
  return [
    `scenario: ${INTERVIEW_SCENARIOS[interviewSeededIndex(seed, INTERVIEW_SCENARIOS.length, offset)]}`,
    `stakeholder: ${INTERVIEW_STAKEHOLDERS[interviewSeededIndex(seed, INTERVIEW_STAKEHOLDERS.length, offset + 1)]}`,
    `constraint: ${INTERVIEW_CONSTRAINTS[interviewSeededIndex(seed, INTERVIEW_CONSTRAINTS.length, offset + 2)]}`,
    `evaluation lens: ${INTERVIEW_LENSES[interviewSeededIndex(seed, INTERVIEW_LENSES.length, offset + 3)]}`,
    `question shape: ${INTERVIEW_QUESTION_SHAPES[interviewSeededIndex(seed, INTERVIEW_QUESTION_SHAPES.length, offset + 4)]}`,
  ].join("; ");
}

function answerEvaluationCue(answer: string): string {
  if (/\d|percent|revenue|time|hours?|days?|target|metric/i.test(answer)) {
    return "The answer includes a result or number. Test what caused that result or how it was measured.";
  }
  if (/\bwe\b/i.test(answer) && !/\bI\b/.test(answer)) {
    return "The answer mainly says “we”. Clarify the candidate's own decision or contribution without sounding accusatory.";
  }
  if (/\b(because|so that|therefore|reason)\b/i.test(answer)) {
    return "The answer gives a reason. Test the trade-off, alternative, or consequence behind it.";
  }
  return "Look for one observable detail that would make the answer useful to a real evaluator.";
}

function humourGuidance(answer: string, seed: string, turn: number, weak: boolean): string {
  const serious = /\b(death|died|bereave|harass|abuse|accident|injur|illness|fired|laid off|discrimination|trauma|grief)\b/i.test(answer);
  if (weak || serious) {
    return "HUMOUR MODE: none. Stay warm and respectful; this answer does not call for humour.";
  }
  const allow = interviewSeededIndex(seed, 4, turn) === 0;
  return allow
    ? "HUMOUR MODE: optional light touch. You may add one gentle, situation-based witty phrase of at most six words before the question. Never joke about the candidate, identity, accent, ability, hardship, or answer quality."
    : "HUMOUR MODE: neutral this turn. Keep the natural warmth, but do not force a joke.";
}

const NO_REPLY_AUTO_END_MS = 33_000;

function naturalOpeningRole(role: string, type: string): string {
  const cleaned = role.replace(/\s*\/\s*/g, " or ").trim();
  if (type === "freshers" || /\bfreshers?\b/i.test(cleaned)) {
    return "entry-level";
  }
  return cleaned;
}

const INTERVIEW_OPENINGS = [
  (coachName: string, role: string, type: string) =>
    type === "freshers"
      ? `Hi! I'm ${coachName}. Thanks for joining me today — to get us started, tell me a little about yourself and what kind of role you're excited to step into after college.`
      : `Hi! I'm ${coachName}. Thanks for joining me today — to kick things off, tell me a little about yourself and what draws you to ${naturalOpeningRole(role, type)} roles.`,
  (coachName: string, role: string, type: string) =>
    type === "freshers"
      ? `Welcome! I'm ${coachName}. Why don't you start by introducing yourself and sharing one project or campus experience you're really proud of?`
      : `Welcome! I'm ${coachName}. Let's start with a quick introduction — tell me about your background and one piece of work you're proud of in ${naturalOpeningRole(role, type)}.`,
  (coachName: string, _role: string, _type: string) =>
    `Good to meet you! I'm ${coachName}. Walk me through your background briefly, and tell me about a challenge you enjoyed figuring out recently.`,
  (coachName: string, role: string, type: string) =>
    type === "freshers"
      ? `Great to have you here — I'm ${coachName}. To start, tell me a bit about yourself and one skill you've worked hard to build lately.`
      : `Great to have you here — I'm ${coachName}. Tell me a bit about yourself and the biggest strength you'd bring to a ${naturalOpeningRole(role, type)} team.`,
];

const AREA_FALLBACK_QUESTIONS: Record<string, string[]> = {
  education: [
    "Which part of your education has prepared you best for this role?",
    "What subject or project from your studies do you feel most confident talking about?",
    "Was there a course or project that changed how you think about work?",
  ],
  personality: [
    "What's something you enjoy doing outside work or studies that helps you recharge?",
    "If you had a completely free weekend, how would you spend it?",
    "What's a hobby or interest people are often surprised to learn about you?",
    "What's something you've gotten better at recently, just for yourself?",
  ],
  adaptability: [
    "Tell me about a time you had to quickly learn something new for a task.",
    "How do you usually react when plans change at the last minute?",
    "What's one skill you're currently trying to build or improve?",
    "How do you typically respond when feedback catches you off guard?",
  ],
  problemSolving: [
    "Walk me through how you'd tackle a problem you've never seen before.",
    "When you're stuck on something, what's usually the first thing you try?",
    "Describe a time you had to make a decision without all the information you wanted.",
  ],
  ownership: [
    "Tell me about something you saw through from start to finish, even when it got hard.",
    "Describe a time no one was checking on your work — what did you do?",
    "When have you caught your own mistake before someone else did?",
  ],
  collaboration: [
    "How do you usually handle a disagreement with a teammate?",
    "Tell me about a time you had to work closely with someone very different from you.",
    "What does being a good team player mean to you?",
  ],
  itSkills: [
    "Which digital tool or app do you use confidently, and how does it help you?",
    "How comfortable are you picking up new software or systems on the job?",
    "What's your approach to keeping your work and data organised digitally?",
  ],
  domainKnowledge: [],
};

/** Functional/domain fallback questions woven around the actual role label, so
 *  even a fallback question still sounds tied to the job being interviewed for
 *  rather than generic. */
function domainFallbackQuestions(roleLabel: string, type: string, experience: string): string[] {
  const roleQuestions: Record<string, string[]> = {
    sales: [
      "How would you find and qualify a new prospect for this role?",
      "A prospect says your product is too expensive. How would you respond?",
      "How would you decide whether to follow up with a lead and what would you record in a CRM?",
    ],
    sales_manager: [
      "A team is behind target halfway through the month. What would you inspect first?",
      "How would you coach a representative whose activity is high but conversions are low?",
      "What would you include in a reliable sales forecast, and how would you test it?",
    ],
    operations: [
      "A process is missing its SLA because of a repeated handoff error. How would you investigate it?",
      "How would you balance speed and accuracy when the team has a growing backlog?",
      "What would you measure before deciding that an operations process has improved?",
    ],
    customer_service: [
      "A customer is upset because their issue has not been resolved. What would you do first?",
      "How would you decide whether to resolve a complaint yourself or escalate it?",
      "Which details would you record after a customer interaction so the next colleague can help effectively?",
    ],
  };
  return [
    ...(roleQuestions[type] ?? []),
    `What part of a ${roleLabel} role do you think you'd pick up the fastest?`,
    `What's one thing about ${roleLabel} work you're still figuring out?`,
    `If you started this ${roleLabel} role tomorrow as a ${experience || "new"} candidate, what would you want to learn first?`,
    `What do you think separates someone average at ${roleLabel} work from someone really good at it?`,
  ];
}

/** These recovery questions are used if the live model is slow. They keep the
 * conversation practical and job-specific instead of falling back to a generic
 * prompt that wastes a short mock interview. */
function roleScenarioFallbackQuestions(roleLabel: string, type: string, areaKey: string): string[] {
  const salesQuestions: Record<string, string[]> = {
    domainKnowledge: [
      "How would you turn a cold lead into a qualified sales opportunity?",
      "What would you ask first to understand a prospect before pitching?",
      "How would you respond when a prospect says they are happy with their current supplier?",
      "Which signs tell you a lead is serious enough to prioritise?",
    ],
    problemSolving: [
      "Your calls are high but meetings are low. What would you check and change first?",
      "A promising customer stops replying after a demo. What would you do next?",
      "You have two days left to hit target. How would you prioritise your pipeline?",
    ],
    ownership: [
      "You miss a weekly sales target. What would you review before planning the next week?",
      "How would you make sure no important lead is forgotten after a busy day?",
      "You gave a customer incomplete information. How would you fix it?",
    ],
    adaptability: [
      "Your product price changes suddenly. How would you explain the change to an interested prospect?",
      "How would you learn a new product quickly before speaking with customers?",
      "A customer prefers a channel you have not used much. How would you adapt your follow-up?",
    ],
    collaboration: [
      "When would you involve a product or operations colleague in a sales conversation?",
      "How would you share useful customer feedback with marketing or your manager?",
      "A teammate and you both contact the same prospect. How would you handle it?",
    ],
    itSkills: [
      "After a customer call, what would you update in the CRM and why?",
      "How would you use a spreadsheet or CRM to decide who to follow up with today?",
      "What customer information should never be shared casually in a sales role?",
    ],
  };
  if (type === "sales" && salesQuestions[areaKey]) return salesQuestions[areaKey]!;

  const genericByArea: Record<string, string[]> = {
    domainKnowledge: [
      `What is one daily decision a good ${roleLabel} must make well?`,
      `Which result would tell you that you are doing ${roleLabel} work well?`,
    ],
    problemSolving: [
      `A routine ${roleLabel} task is delayed. What would you check before deciding what to do?`,
      `How would you handle two urgent ${roleLabel} priorities arriving at once?`,
    ],
    ownership: [
      `How would you keep a ${roleLabel} task on track when no one is checking on you?`,
      `What would you do after noticing a mistake in your own ${roleLabel} work?`,
    ],
    adaptability: [
      `A process changes in this ${roleLabel} role. How would you learn it without disrupting your work?`,
      `What new tool or skill would you learn first to become better at ${roleLabel}?`,
    ],
    collaboration: [
      `What information would you share with a teammate to make a ${roleLabel} handoff smooth?`,
      `How would you handle a disagreement about the best way to complete a ${roleLabel} task?`,
    ],
    itSkills: [
      `Which digital record or tool would help you stay organised in a ${roleLabel} role?`,
      `How would you keep customer or company data safe while doing ${roleLabel} work?`,
    ],
  };
  return genericByArea[areaKey] ?? [];
}

/** The selected role is the contract for the whole interview: question wording,
 * domain expertise, fallback questions, and report language must all use it. */
function roleLabelFor(
  preferredRole: string,
  selectedType: string,
  typeLabel: string,
  mapRoleToType: (role: string) => string,
): string {
  const savedRole = preferredRole.trim();
  const practiceRound = ["freshers", "hr", "self_intro", "communication"].includes(selectedType);
  return savedRole && (practiceRound || mapRoleToType(savedRole) === selectedType) ? savedRole : typeLabel;
}

/** Simple Fisher-Yates shuffle so repeated fallbacks (which happen whenever the
 *  AI stream is slow) don't hand every candidate the exact same question in the
 *  exact same order. */
function shuffled<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

function normalizeInterviewQuestion(text: string): string {
  return cleanForSpeech(text)
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isRepeatedInterviewQuestion(question: string, askedQuestions: string[]): boolean {
  const candidate = normalizeInterviewQuestion(question);
  if (!candidate) return true;
  const candidateWords = new Set(candidate.split(" ").filter(word => word.length > 2));
  return askedQuestions.some(asked => {
    const normalizedAsked = normalizeInterviewQuestion(asked);
    if (normalizedAsked === candidate) return true;
    const askedWords = new Set(normalizedAsked.split(" ").filter(word => word.length > 2));
    if (!candidateWords.size || !askedWords.size) return false;
    const shared = [...candidateWords].filter(word => askedWords.has(word)).length;
    return shared / Math.min(candidateWords.size, askedWords.size) >= 0.78;
  });
}

function hasInterviewLabelLeak(question: string): boolean {
  return /freshers?\s*[/·]|campus\s*[/·]|कॉलेज फ्रेशर्स|in\s+(?:freshers?|campus|self.intro|communication)\b|structured enterprise|scenario:|competency:/i.test(question);
}

function isCannedInterviewQuestion(question: string): boolean {
  return /^(?:could|can|would|please)\s+(?:you\s+)?(?:elaborate|tell me more|walk me through)|^can you give me a specific example|^what was the biggest challenge you faced in that situation/i.test(
    normalizeInterviewQuestion(question),
  );
}

function nextUnusedInterviewQuestion(
  askedQuestions: string[],
  areaKey: string,
  roleLabel: string,
  type: string,
  experience: string,
  variationSeed = "fallback",
): string {
  const campus = /freshers?|campus|self.intro|communication|^hr$/i.test(type);
  const fresherQuestions: Record<string, string[]> = {
    communication: ["What are you most interested in learning?", "Which subject did you enjoy most at college?", "How would you describe your strengths?"],
    domainKnowledge: ["Tell me about a subject you know well.", "What skills have you learned that could help you in your first job?"],
    problemSolving: ["Suppose your assignment is due tomorrow and you are behind schedule. What would you do?", "Tell me about a difficult problem you solved at college."],
    ownership: ["Tell me about a responsibility you handled on your own.", "How do you make sure you finish your work on time?"],
    adaptability: ["How do you go about learning something unfamiliar?", "Tell me about a time you had to change your plans."],
    collaboration: ["Tell me about a group project you worked on.", "What would you do if a teammate disagreed with you?"],
    itSkills: ["Which computer applications are you comfortable using?", "How have you used Excel or other digital tools in your studies?"],
  };
  const bankQuestion = selectQuestionFromBankV2({ role: type, roleLabel, level: experience, competency: areaKey }, askedQuestions, variationSeed).question;
  if (!isRepeatedInterviewQuestion(bankQuestion, askedQuestions) && !isCannedInterviewQuestion(bankQuestion)) return bankQuestion;
  const cleanRole = spokenRoleLabel(roleLabel);
  const candidates = campus ? [
    ...shuffled(fresherQuestions[areaKey] ?? []),
    ...shuffled(["What are your career plans?", "What have you learned outside your coursework?", "What would you like to improve about yourself?", "How do you prepare for a new responsibility?", "What kind of work interests you?"]),
  ] : [
    ...shuffled(roleScenarioFallbackQuestions(cleanRole, type, areaKey)),
    ...shuffled(AREA_FALLBACK_QUESTIONS[areaKey] ?? []),
    ...(areaKey === "domainKnowledge" ? shuffled(domainFallbackQuestions(cleanRole, type, experience)) : []),
    ...shuffled(INTERVIEW_FALLBACK_QUESTIONS),
  ];
  return candidates.find(question =>
    !hasInterviewLabelLeak(question) && !isRepeatedInterviewQuestion(question, askedQuestions) && !isCannedInterviewQuestion(question),
  ) ?? "What is one new thing you would try next time?";
}

function technicalRelevanceForQuestion(question: string): "high" | "low" {
  return /\b(introduce yourself|tell me about your path|background|education|hobby|hobbies|interest|outside work|outside studies|why are you interested|what attracts you|strengths|proud of|what kind of work|what do you like|what do you enjoy|what appeals|working as|working in|learn something new|respond when feedback|feedback catches|personality|grow into)\b/i.test(question)
    ? "low"
    : "high";
}

function parseCompetencyRating(v: unknown): CompetencyRating {
  const o = v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  const raw = Number(o["rating"]);
  const rating = Number.isFinite(raw) ? Math.min(5, Math.max(1, Math.round(raw))) : 3;
  return { rating, comment: String(o["comment"] || "") };
}

/** Deterministically derive the weighted score (1–5), the 0–100 overall
 *  (weighted × 20, kept for analytics/trends), the recommendation band and the
 *  typed sub-scores from the 1–5 ratings — over the competencies this interview
 *  length covers. Computing this here (not from the AI) guarantees the score,
 *  ratings and recommendation can never contradict one another. */
function deriveScores(
  competencies: Partial<Record<CompetencyKey, CompetencyRating>>,
  durationMin: number,
) {
  const ratings: Partial<Record<CompetencyKey, number>> = {};
  for (const key of Object.keys(competencies) as CompetencyKey[]) {
    ratings[key] = competencies[key]!.rating;
  }
  const weightedScore = weightedScoreFor(ratings, durationMin);
  const overallScore = Math.round(weightedScore * 20);
  const recommendation = Object.keys(ratings).length < coveredCompetencies(durationMin).length ? "Hold" as const : recommendationForWeighted(weightedScore).label;
  const pct = (key: CompetencyKey) =>
    typeof ratings[key] === "number" ? ratings[key]! * 20 : 0;
  return {
    weightedScore,
    overallScore,
    recommendation,
    communicationScore: pct("communication"),
    grammarScore: pct("communication"),
    confidenceScore: 0,
    technicalScore: pct("domainKnowledge"),
  };
}

/** A neutral fallback report (every covered competency rated 3) used only when
 *  automated scoring is interrupted, so the user still sees a coherent result. */
function neutralReport(durationMin: number): InterviewReport {
  const competencies: Partial<Record<CompetencyKey, CompetencyRating>> = {};

  return {
    ...deriveScores(competencies, durationMin),
    roleFit: "Insufficient evidence to assess role fit.",
    hiringSummary: "Automated scoring was interrupted, so this report contains no reliable ratings and should not be used as a hiring decision.",
    evidenceQuality: "Low",
    evidenceLimitations: ["The transcript could not be scored reliably, so no competency ratings were established."],
    bestFitRole: "",
    verdictReason: "Automated scoring was interrupted, so this is an indicative result — please review the detailed feedback below.",
    competencies,
    strengths: [],
    concerns: ["The transcript could not be scored reliably; no strengths or weaknesses should be inferred from this report."],
    nextSteps: ["Re-run the interview for a precise assessment", "Answer with one specific example per question", "Book another mock interview after reviewing the transcript"],
  };
}

/** Always give the candidate one bounded rehearsal they can do next. This is
 * derived from the lowest observed scorecard area, not from a claim about
 * hiring likelihood or real-world performance. */
function nextPracticeActionFor(report: InterviewReport, roleLabel: string): string {
  const rated = Object.entries(report.competencies ?? {}) as Array<[CompetencyKey, CompetencyRating]>;
  const lowestKey = rated.sort((a, b) => a[1].rating - b[1].rating)[0]?.[0];
  const actions: Partial<Record<CompetencyKey, string>> = {
    communication: "Record a 90-second answer, then replay it once and remove any sentence that does not support your main point.",
    education: `Practise a 90-second explanation linking one course or project directly to a ${roleLabel} responsibility.`,
    personality: "Record a 60-second strengths answer with one example of how that strength helped another person or a team.",
    domainKnowledge: `Choose one common ${roleLabel} scenario and record a two-minute answer naming your first action, the tool or process you would use, and the result you would measure.`,
    problemSolving: "Redo one scenario answer in 90 seconds using: problem, two options considered, choice made, and measurable result.",
    adaptability: "Practise a 90-second STAR answer about learning a new process, including what changed after your action.",
    ownership: "Practise a 90-second STAR answer about a mistake or missed target, stating what you personally fixed and how you prevented a repeat.",
    collaboration: "Practise a 90-second conflict answer that names the other person's concern, your action, and the shared outcome.",
    itSkills: `Pick one digital tool used in ${roleLabel} work and record a 90-second example of the task, steps, and safety check you would perform.`,
  };
  return actions[lowestKey ?? "communication"] ?? actions.communication!;
}

function hasAnswerEvidence(answer: string, excerpt: unknown): boolean {
  if (typeof excerpt !== "string" || !excerpt.trim()) return false;
  const normalize = (text: string) => text.trim().toLowerCase().replace(/\s+/g, " ");
  return normalize(answer).includes(normalize(excerpt));
}

async function localizeInterviewQuestion(question: string): Promise<string> {
  const { questionLang, helpLang } = getSavedLanguageSettings();
  if (questionLang === "english" || helpLang === "English") return question;
  try {
    const translated = await requestTranslation(question, helpLang as TranslationLanguage, "translate");
    if (translated.trim()) return questionLang === "native" ? translated : question + "\n" + translated;
  } catch { /* Keep the original question available when translation fails. */ }
  return question;
}

function parseReportJson(text: string, durationMin: number, candidateAnswers: string[]): InterviewReport | null {
  let cleaned = text.replace(/```json\s*/g, "").replace(/```\s*/g, "").trim();
  // If the model wrapped the JSON in prose, keep only the outermost {...} block
  // so a stray sentence before/after the object doesn't break JSON.parse.
  const first = cleaned.indexOf("{");
  const last = cleaned.lastIndexOf("}");
  if (first !== -1 && last !== -1 && last > first) cleaned = cleaned.slice(first, last + 1);
  try {
    const parsed = JSON.parse(cleaned) as Record<string, unknown>;
    const rawComp =
      parsed["competencies"] && typeof parsed["competencies"] === "object"
        ? (parsed["competencies"] as Record<string, unknown>)
        : {};
    // Keep the complete scorecard; every competency is required for every
    // interview, with a neutral note when the transcript contains limited
    // evidence for one area.
    const competencies: Partial<Record<CompetencyKey, CompetencyRating>> = {};
    for (const c of coveredCompetencies(durationMin)) {
      const entry = rawComp[c.key] as Record<string, unknown> | undefined;
      if (entry && typeof entry.rating === "number" && entry.rating >= 1 && entry.rating <= 5 && typeof entry.comment === "string" && entry.comment.trim() && typeof entry.evidence === "string" && entry.evidence.trim() && candidateAnswers.some(answer => answer.toLowerCase().replace(/\s+/g, " ").includes(String(entry.evidence).trim().toLowerCase().replace(/\s+/g, " ")))) {
        competencies[c.key] = parseCompetencyRating(entry);
      }
    }
    const concerns = Array.isArray(parsed["concerns"])
      ? parsed["concerns"].map(String)
      : Array.isArray(parsed["improvements"])
        ? parsed["improvements"].map(String)
        : [];
    return {
      ...deriveScores(competencies, durationMin),
      roleFit: String(parsed["roleFit"] || ""),
      hiringSummary: String(parsed["hiringSummary"] || ""),
      evidenceQuality:
        parsed["evidenceQuality"] === "High" ||
        parsed["evidenceQuality"] === "Medium" ||
        parsed["evidenceQuality"] === "Low"
          ? parsed["evidenceQuality"]
          : "Medium",
      authenticitySignals: Array.isArray(parsed["authenticitySignals"])
        ? parsed["authenticitySignals"].map(String).slice(0, 5)
        : [],
      evidenceLimitations: Array.isArray(parsed["evidenceLimitations"])
        ? parsed["evidenceLimitations"].map(String).slice(0, 5)
        : [],
      followUpChecks: Array.isArray(parsed["followUpChecks"])
        ? parsed["followUpChecks"].map(String).slice(0, 5)
        : [],
      recommendedNextStep: String(parsed["recommendedNextStep"] || ""),
      bestFitRole: String(parsed["bestFitRole"] || ""),
      verdictReason: String(parsed["verdictReason"] || parsed["recommendation"] || ""),
      competencies,
      strengths: Array.isArray(parsed["strengths"]) ? parsed["strengths"].map(String) : [],
      concerns,
      nextSteps: Array.isArray(parsed["nextSteps"]) ? parsed["nextSteps"].map(String) : [],
    };
  } catch { return null; }
}

// ─── Small components ─────────────────────────────────────────────────────────

function ScoreBadge({ score }: { score: number }) {
  const g = grade(score);
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-sm font-bold border ${g.bg} ${g.color}`}>
      {score}%
    </span>
  );
}

/** Compact 1–10 score chip for the live micro-feedback card. */
function MicroScore({ label, value }: { label: string; value: number }) {
  const tone = value >= 8 ? "bg-green-100 text-green-800" : value >= 6 ? "bg-amber-100 text-amber-800" : "bg-red-100 text-red-700";
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-bold ${tone}`}>
      {label} {value}/10
    </span>
  );
}

function SkillBar({ icon: Icon, label, value, color }: {
  icon: React.ElementType; label: string; value: number; color: string;
}) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <div className={`flex items-center gap-1.5 text-xs font-bold ${color}`}>
          <Icon className="w-3 h-3" />{label}
        </div>
        <span className={`text-xs font-bold ${color}`}>{value}%</span>
      </div>
      <Progress value={value} className="h-2" />
    </div>
  );
}

function AvatarBar({ coach, isSpeaking, isThinking, className = "" }: {
  coach: Coach; isSpeaking: boolean; isThinking: boolean; className?: string;
}) {
  const displayName = interviewerDisplayName(coach.name);
  return (
    <div className={`flex items-center gap-3 p-3 bg-card rounded-xl border shadow-sm ${className}`}>
      <AnimatedAvatar
        plainBackground
        name={displayName}
        subtitle={coach.role}
        isSpeaking={isSpeaking}
        isThinking={isThinking}
        gender={coach.gender}
        size="md"
        imageSrc={coach.imageSrc}
      />
      <div className="min-w-0">
        <p className="font-bold text-sm text-secondary">{displayName}</p>
        <p className="text-xs text-muted-foreground">{coach.role}</p>
        {isThinking && <span className="text-xs text-primary animate-pulse">Thinking...</span>}
        {isSpeaking && !isThinking && <span className="text-xs text-primary animate-pulse">Speaking...</span>}
      </div>
    </div>
  );
}

function TimerDisplay({ elapsedSeconds, durationMinutes }: { elapsedSeconds: number; durationMinutes: number }) {
  const totalSeconds = durationMinutes * 60;
  const pct = Math.min(100, (elapsedSeconds / totalSeconds) * 100);
  const remaining = totalSeconds - elapsedSeconds;
  const isEnding = remaining <= 30;
  return (
    <div className="flex items-center gap-3">
      <div className={`flex items-center gap-1.5 text-sm font-bold ${isEnding ? "text-red-600" : "text-muted-foreground"}`}>
        <Timer className="w-4 h-4" />
        {formatTime(elapsedSeconds)} / {durationMinutes} min
      </div>
      <div className="w-24 h-2 bg-muted rounded-full overflow-hidden">
        <div
          className={`h-full transition-all ${isEnding ? "bg-red-500" : "bg-primary"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function CreditGate({ onClose, isLoggedIn }: { onClose: () => void; isLoggedIn: boolean }) {
  return (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-950/45 px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="credit-gate-title"
    >
      <div className="w-full max-w-md rounded-3xl border bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-primary">Interview Ace</p>
            <h2 id="credit-gate-title" className="mt-1 text-xl font-display font-bold text-secondary">
              {isLoggedIn ? "You're out of credits" : "Keep practising with free credits"}
            </h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-full p-1 text-muted-foreground hover:bg-muted" aria-label="Close">
            <XCircle className="h-5 w-5" />
          </button>
        </div>
        {isLoggedIn ? (
          <>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Your credit balance is too low to start this interview. Top up to keep practising — your saved progress and reports stay right where they are.
            </p>
            <ul className="mt-4 space-y-2 text-sm text-secondary">
              <li>✓ Instant top-up, no waiting</li>
              <li>✓ Credits never expire</li>
              <li>✓ All your past reports stay saved</li>
            </ul>
            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <Button variant="ghost" onClick={onClose}>Maybe later</Button>
              <Link href={withAcquisition("/credits?returnTo=%2Finterview-ace")} onClick={() => trackFunnel("cta_clicked", { cta: "top_up_credits", placement: "interview_ace_gate" })}>
                <Button className="font-bold">Top Up Credits</Button>
              </Link>
            </div>
          </>
        ) : (
          <>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Your free interview sessions are used up. Sign up to unlock 20 free credits and continue practising with your saved progress.
            </p>
            <ul className="mt-4 space-y-2 text-sm text-secondary">
              <li>✓ 20 free credits to start</li>
              <li>✓ Save interview reports and score trends</li>
              <li>✓ Personalised AI feedback after every session</li>
            </ul>
            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <Button variant="ghost" onClick={onClose}>Maybe later</Button>
              <Link href={withAcquisition("/login?returnTo=%2Finterview-ace")} onClick={() => trackFunnel("cta_clicked", { cta: "sign_up_free", placement: "interview_ace_gate" })}>
                <Button className="font-bold">Sign Up — it’s free</Button>
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Main page ─────────────────────────────────────────────────────────────────

export default function InterviewAce() {
  return (
    <>
      <PageMeta
        title="Interview Ace"
        description="Practice AI mock interviews with voice feedback, scores, and personalised tips for Indian roles."
        ogUrl="https://leadonto.com/interview-ace"
        canonicalUrl="https://leadonto.com/interview-ace"
      />
      <InterviewAceContent />
    </>
  );
}

function InterviewAceContent() {
  const [routeLocation, setLocation] = useLocation();
  const { save } = useHistory();
  const { text: streamText, isStreaming, stream, reset: resetStream } = useGeminiStream();
  const synth = useGoogleTTS();
  const handleUnclearSpeechRef = useRef<(() => void) | null>(null);
  const speech = useSpeechRecognition("English", {
    realtime: true,
    silenceMs: 850,
    helperLanguage: "English",
    onUnclearSpeech: () => handleUnclearSpeechRef.current?.(),
  });
  // Tracks whether the coach is currently speaking (TTS active). The auto-listen
  // effect checks this so it never restarts the mic while the coach is mid-speech,
  // fixing the "stops after 1 question" bug caused by the effect firing eagerly
  // between when the stream ends and when speakCoach actually starts TTS.
  const [coachSpeaking, setCoachSpeaking] = useState(false);
  // coachThinking drives the "considering your answer" indicator during the
  // deliberate pause between the candidate finishing and the interviewer replying.
  const [coachThinking, setCoachThinking] = useState(false);
  // Safety timer: if TTS is aborted or the fetch hangs, onEnd never fires and
  // coachSpeaking gets stuck true permanently — the mic never starts. This ref
  // holds a fallback timer that force-clears the flag after a generous timeout.
  const coachSafetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The TTS callback must be able to wake the current answer listener without
  // waiting for a React effect/state round-trip.
  const resumeInterviewListeningRef = useRef<(() => void) | null>(null);
  const coachIdRef = useRef("priya_coach");
  /**
   * speakCoach — the ONLY way the interviewer should talk. It hard-pauses the
   * mic the instant the AI begins speaking (kills echo/self-repeat on phones
   * and laptop speakers) and releases it with the same echo-safe timing as
   * Live Conversation after the audio ends.
   * coachSpeaking stays true until TTS finishes, letting the auto-listen effect
   * know it should wait before restarting the mic.
   */
  const speakCoach = useCallback(
    (text: string, opts: { voiceGender?: "male" | "female"; voiceStyle?: string; pitch?: number; rate?: number }) => {
      const ttsText = cleanForSpeech(text);
      if (!ttsText) return;
      speech.suspend();
      // Clear any previous safety timer before starting fresh
      if (coachSafetyTimerRef.current) { clearTimeout(coachSafetyTimerRef.current); coachSafetyTimerRef.current = null; }
      setCoachSpeaking(true);
      const firstAudioTimeoutMs = 45_000;
      const safetyMs = firstAudioTimeoutMs + Math.max(text.length * 100, 15_000);
      coachSafetyTimerRef.current = setTimeout(() => {
        coachSafetyTimerRef.current = null;
        synth.stop();
        turnInFlightRef.current = false;
        setCoachSpeaking(false);
        resumeInterviewListeningRef.current?.();
      }, safetyMs);
      void synth.speak(ttsText, interviewSpeechLanguage(), () => {
        if (coachSafetyTimerRef.current) { clearTimeout(coachSafetyTimerRef.current); coachSafetyTimerRef.current = null; }
        turnInFlightRef.current = false;
        setCoachSpeaking(false);
        resumeInterviewListeningRef.current?.();
      }, {
        ...opts,
        firstAudioTimeoutMs,
        streamAudio: true,
        speechStyle: INTERVIEW_VOICE_STYLE,
        // Keep interviewer replies brisk and conversational so the candidate
        // gets the next question within the live-turn budget.
        rate: Math.min(
          opts.rate ?? (coachIdRef.current === "ananya" ? ANANYA_SPEECH_RATE : INTERVIEW_SPEECH_RATE),
          coachIdRef.current === "ananya" ? ANANYA_SPEECH_RATE : INTERVIEW_SPEECH_RATE,
        ),
      });
    },
    [speech, synth],
  );
  /**
   * interruptCoach — lets the candidate tap the avatar to cut the interviewer
   * off mid-sentence, like a real conversation, instead of sitting through
   * the whole question. Mirrors the exact cleanup speakCoach's onEnd does
   * (clear safety timer, release the mic, drop coachSpeaking) so interrupting
   * can never leave the mic stuck paused.
   */
  const interruptCoach = useCallback(() => {
    if (coachSafetyTimerRef.current) { clearTimeout(coachSafetyTimerRef.current); coachSafetyTimerRef.current = null; }
    synth.stop();
    resumeInterviewListeningRef.current?.();
    setCoachSpeaking(false);
  }, [speech, synth]);
  const { profile, updateProfile } = useStudentProfile();
  const [helperLanguage, setHelperLanguage] = useState<string>(() => profile.preferredLanguage || "Hindi");
  const [questionTranslation, setQuestionTranslation] = useState<string | null>(null);
  const [translatingQuestion, setTranslatingQuestion] = useState(false);

  const handleTranslateQuestion = useCallback(async (questionText: string) => {
    if (questionTranslation) {
      setQuestionTranslation(null);
      return;
    }
    setTranslatingQuestion(true);
    try {
      const res = await requestTranslation(questionText, helperLanguage as TranslationLanguage, "explain");
      setQuestionTranslation(res);
    } catch {
      setQuestionTranslation("इस प्रश्न में अपने अनुभव, पढ़ाई या प्रोजेक्ट के बारे में स्पष्ट और सरल शब्दों में बताएं।");
    } finally {
      setTranslatingQuestion(false);
    }
  }, [helperLanguage, questionTranslation]);
  const { user, isLoading: authLoading } = useAuth();
  usePracticeMemory(user?.id);
  const { toast } = useToast();
  const gam = useGamification(0);
  const { balance } = useCredits();
  const { interviewsLeft: guestInterviewsRemaining } = useGuestTrial();

  useEffect(() => {
    trackFunnel("landing_viewed", { placement: "interview_ace" });
  }, []);

  const mapPreferredRoleToType = (role: string): string => {
    const r = role.toLowerCase();
    if (r.includes("software") || r.includes("developer") || r.includes("engineer") || r.includes("tech")) return "software";
    if (r.includes("sales manager") || r.includes("sales lead") || r.includes("sales head")) return "sales";
    if (r.includes("sales")) return "sales";
    if (r.includes("market")) return "marketing";
    if (r.includes("customer") || r.includes("support")) return "bpo";
    if (/account|finance|chartered/.test(r)) return "finance";
    if (/bank|bfsi|casa|credit|loan|insurance/.test(r)) return "banking";
    if (/business analyst|data|analytic/.test(r)) return "business_analyst";
    if (r.includes("operation")) return "operations";
    if (r.includes("government") || r.includes("ssc") || r.includes("upsc")) return "government";
    if (r.includes("fresher") || r.includes("campus")) return "freshers";
    return INTERVIEW_TYPES[0]!.value;
  };

  // B2B interview params — populated when this page is launched from a recruiter invite link.
  const b2bParams = useMemo(() => {
    const p = new URLSearchParams(window.location.search);
    return {
      token:    p.get("b2bToken"),
      type:     p.get("b2bType"),
      duration: p.get("b2bDuration") ? Number(p.get("b2bDuration")) : null,
      coach:    p.get("b2bCoach"),
    };
  }, []);
  const b2bToken = b2bParams.token;

  const invitedType = INTERVIEW_TYPES.find(item => item.value === b2bParams.type)?.value;
  const initialType = invitedType ?? "freshers";
  const [type, setType] = useState(initialType);
  const [round, setRound] = useState(["hr", "self_intro", "communication", "freshers"].includes(initialType) ? initialType : "freshers");
  const roundLabel = INTERVIEW_TYPES.find(item => item.value === round)!.label.split("·")[0]!.trim();
  // Fresher is the initial default; preserve the candidate’s chosen experience when changing roles.
  const [experience, setExperience] = useState("Fresher");
  const [companyType, setCompanyType] = useState("mnc");
  const [difficulty, setDifficulty] = useState("medium");
  const [visibleViewportHeight, setVisibleViewportHeight] = useState<number | null>(null);
  const invitedCoach = INTERVIEW_COACHES.find(item => item.id === b2bParams.coach);
  const [manualCoach, setManualCoach] = useState<Coach | null>(null);
  const coach = invitedCoach ?? manualCoach ?? recommendedCoachFor(type, round);
  coachIdRef.current = coach.id;
  const displayCoachName = interviewerDisplayName(coach.name);
  const candidateDisplayName = profile.name || user?.name || "You";
  const [duration, setDuration] = useState(() => b2bParams.duration || 10);
  const [phase, setPhase] = useState<"setup" | "interview" | "report">("setup");

  // The navbar's "Interview Ace" link appends ?begin=1 when the user is ALREADY
  // on this route (see navbar.tsx) specifically so a click from the feedback/
  // report page lands back on the setup/Begin screen — wouter keeps this page
  // mounted for a same-path navigation, so without this the URL changed but
  // nothing ever reacted to it and the user stayed stuck on the report view.
  useEffect(() => {
    if (!routeLocation.includes("begin=1")) return;
    endingRef.current = true;
    setPhase("setup");
    setQuestions([]);
    setReport(null);
    setAutoEndMessage(null);
    setSaved(false);
    // Strip the flag so it doesn't re-trigger on the next unrelated re-render
    // and doesn't fight with the user pressing Begin themselves.
    setLocation("/interview-ace", { replace: true });
  }, [routeLocation]);
  const [showCreditGate, setShowCreditGate] = useState(false);
  const [showActiveInterviewPrompt, setShowActiveInterviewPrompt] = useState(false);
  const [questions, setQuestions] = useState<QA[]>([]);
  const questionsRef = useRef<QA[]>([]);
  useEffect(() => { questionsRef.current = questions; }, [questions]);
  // phaseRef mirrors `phase` so async callbacks (e.g. an in-flight submit) can
  // tell if the interview already ended without capturing a stale `phase`.
  const phaseRef = useRef(phase);
  useEffect(() => { phaseRef.current = phase; }, [phase]);
  const [currentIdx, setCurrentIdx] = useState(0);
  useEffect(() => { setQuestionTranslation(null); }, [currentIdx]);
  const [answer, setAnswer] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [autoListenEnabled, setAutoListenEnabled] = useState(true);
  const [sessionStart, setSessionStart] = useState(() => Date.now());
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [report, setReport] = useState<InterviewReport | null>(null);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const interviewGamAwardedRef = useRef(false);
  const rewardedAnswerIndexesRef = useRef(new Set<number>());
  const [completedAnswerRewards, setCompletedAnswerRewards] = useState(0);
  // Live-room additions: an answer pacing clock (target 45–90 s), the hint
  // drawer, and per-answer micro-feedback that never blocks the next question.
  const [answerSeconds, setAnswerSeconds] = useState(0);
  const answerStartRef = useRef<number | null>(null);
  const [hintOpen, setHintOpen] = useState(false);
  const [hint, setHint] = useState<{ cues: string[]; points: string[]; starters: string[] } | null>(null);
  const [hintLoading, setHintLoading] = useState(false);
  const [microFeedback, setMicroFeedback] = useState<{
    index: number;
    relevance: number;
    accuracy: number;
    clarity: number;
    confidence: number;
    mistakes?: string[];
    improvedAnswer: string;
    hindiExplanation?: string;
    practicalTip: string;
    tip?: string;
    stronger?: string;
    structure?: number;
    fluency?: number;
  } | null>(null);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [showLangSheet, setShowLangSheet] = useState(false);
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [autoEndMessage, setAutoEndMessage] = useState<string | null>(null);
  const autoSubmitRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // No-reply watchdog: if the candidate says NOTHING for 33 s after a question is
  // asked (never even starts an answer), we conclude the interview and generate
  // feedback. Armed when the mic starts listening; cleared the instant they speak.
  const noReplyRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const endingRef = useRef(false);
  const windDownRef = useRef(false);
  // Guards against a second interview turn starting before the current one finishes
  // (record → stream → thinking pause → speak). Set synchronously at the top of
  // submitCurrentAnswer; reset reactively below when the coach stops speaking — which
  // marks the true end of a turn (coachSpeaking stays true through the thinking pause).
  const turnInFlightRef = useRef(false);
  // Monotonically invalidates late STT/AI work from a recovered or cancelled turn.
  // This is stronger than a boolean because the candidate may answer the recovery
  // question before the old stream resolves.
  const turnGenerationRef = useRef(0);
  useEffect(() => { if (!coachSpeaking) turnInFlightRef.current = false; }, [coachSpeaking]);
  const turnRecoveryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const turnRecoveredRef = useRef(false);
  // Diversified interview rotation: which "beat" (competency area) the current
  // question targets. Advances one beat per answered question so consecutive
  // questions cover DIFFERENT areas instead of chaining the same topic.
  const beatIdxRef = useRef(0);
  // Tracks the last spoken acknowledgement so the conversational filler does
  // not repeat back-to-back.
  // Retries on the current beat, for the 2-attempt rule: a weak answer earns ONE
  // gentle re-ask; after that we move on to a fresh area rather than dwelling.
  const retryRef = useRef(0);
  // Fresh entropy for every interview. It is included in the prompt and
  // fallback ordering so two candidates with the same role and answer path do
  // not receive the same short script.
  const questionVariationRef = useRef("");
  const preparedQuestions = useRef<Record<string, string>>({});
  const preparationRequest = useRef<AbortController | null>(null);
  useEffect(() => () => preparationRequest.current?.abort(), []);
  // Interview credits are metered per completed block (1 credit each). No block is
  // charged only after completion; this counts completed blocks up to the max
  // (a full session costs at most INTERVIEW_MAX_BLOCKS credits).
  const interviewBlocksChargedRef = useRef(0);
  const interviewMeterStartedAtRef = useRef<number | null>(null);
  const interviewTickInFlightRef = useRef(false);
  // Server-minted token for THIS tab's interview (from /charge); presented on
  // every tick/end so this tab can only bill/clear the interview it started.
  const interviewIdRef = useRef<string | null>(null);
  const answerRef = useRef("");
  const answerTextareaRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const textarea = answerTextareaRef.current;
    if (!textarea) return;

    // Keep a short answer compact so the video stage gets the available
    // viewport height. Long answers grow until the answer panel's viewport
    // budget is reached, then scroll internally instead of pushing controls
    // below the fold.
    textarea.style.height = "auto";
    const minHeight = 28;
    const maxHeight = Math.max(minHeight, Math.floor(window.innerHeight * 0.08));
    const nextHeight = Math.min(Math.max(textarea.scrollHeight, minHeight), maxHeight);
    textarea.style.height = `${nextHeight}px`;
    textarea.style.overflowY = textarea.scrollHeight > maxHeight ? "auto" : "hidden";
  }, [answer, speech.interimTranscript]);
  // Webcam for video call mode
  const webcamRef = useRef<HTMLVideoElement>(null);
  const webcamStreamRef = useRef<MediaStream | null>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState(false);
  const [cameraResolution, setCameraResolution] = useState("");
  const [candidateVideoExpanded, setCandidateVideoExpanded] = useState(false);
  const [landscapeMode, setLandscapeMode] = useState(false);

  const typeMeta = INTERVIEW_TYPES.find(t => t.value === type)!;
  const interviewRoleLabel = roleLabelFor(
    profile.preferredRole,
    type,
    typeMeta.label,
    mapPreferredRoleToType,
  );
  const practiceRound = ["freshers", "hr", "self_intro", "communication"].includes(type);
  const mappedRole = profile.preferredRole ? mapPreferredRoleToType(profile.preferredRole) : "";
  const questionRole = practiceRound && mappedRole && mappedRole !== "hr" ? mappedRole : type;
  const spokenInterviewRoleLabel = spokenRoleLabel(interviewRoleLabel);
  const domainExpertise = `Interview round: ${roundLabel}. Use this round to choose the competency and the selected role to frame the scenario. For self-introduction focus on presenting relevant experience. For communication assess audience, clarity and listening. For campus interviews accept examples from coursework. Ask one question at a time and probe the candidate’s own example.\n${functionalKnowledgeFor(questionRole, interviewRoleLabel)}
${questionFrameworkFor(questionRole, interviewRoleLabel, experience, profile.industryPreference)}`;
  const currentQ = questions[currentIdx];
  const { prepare } = synth;
  const prepareQuestion = useCallback((text: string) => prepare(cleanForSpeech(text), interviewSpeechLanguage(), {
    voiceStyle: coach.voiceStyle, voiceGender: coach.gender, speechStyle: INTERVIEW_VOICE_STYLE,
  }), [prepare, coach.voiceStyle, coach.gender]);
  const standbyQuestion = useRef<{ index: number; area: string; text: string; settings: string; ready: boolean } | null>(null);
  useEffect(() => {
    if (phase !== "interview" || !currentQ?.question || endingRef.current) return;
    const asked = questionsRef.current.map(q => q.question);
    const area = areaForBeat(beatIdxRef.current + 1, { durationMin: duration, experience, type, roleLabel: interviewRoleLabel });
    const plan = preparedQuestions.current[area.key];
    const question = plan && !isRepeatedInterviewQuestion(plan, asked) ? plan
      : nextUnusedInterviewQuestion(asked, area.key, interviewRoleLabel, questionRole, experience, questionVariationRef.current);
    const { questionLang, helpLang } = getSavedLanguageSettings();
    const standby = { index: currentIdx, area: area.key, text: question, settings: `${questionLang}:${helpLang}`, ready: false };
    standbyQuestion.current = standby;
    void localizeInterviewQuestion(question).then(async text => {
      if (standbyQuestion.current !== standby) return;
      standby.text = text;
      standby.ready = await prepareQuestion(text);
    });
    return () => { standbyQuestion.current = null; };
  }, [phase, currentIdx, currentQ?.question, duration, experience, type, interviewRoleLabel, questionRole, prepareQuestion, helperLanguage]);

  const answeredCount = questions.filter(q => q.answer).length;

  // Answer pacing clock. Runs only while the candidate is actually answering
  // (the mic is on and nothing is being processed), so it measures speaking
  // time rather than time spent reading the question.
  useEffect(() => {
    if (!isRecording || phase !== "interview") {
      answerStartRef.current = null;
      return;
    }
    if (answerStartRef.current === null) answerStartRef.current = Date.now();
    const id = setInterval(() => {
      if (answerStartRef.current !== null) {
        setAnswerSeconds(Math.floor((Date.now() - answerStartRef.current) / 1000));
      }
    }, 1000);
    return () => clearInterval(id);
  }, [isRecording, phase]);

  /** Ask for STAR cues and talking points for the current question. */
  const openHint = useCallback(async () => {
    const q = questions[currentIdx];
    if (!q) return;
    if (hint) { setHintOpen((v) => !v); return; }
    setHintOpen(true);
    setHintLoading(true);
    try {
      const text = await stream(
        `The candidate is practising for a ${interviewRoleLabel} interview and is stuck on this question:

"${q.question}"

Give practical help a nervous beginner could use in the next 20 seconds. Return STRICT JSON only:
{"cues":["Situation","Task","Action","Result"],"points":["...","...","..."],"starters":["...","...","..."]}
- cues: the STAR-method prompts to remember, at most 4 short labels
- points: 2–3 short bullet talking points specific to this question
- starters: 2–3 natural English sentence starters the candidate could begin with
No markdown, no extra keys.`,
        `You are a calm, encouraging interview coach in India. Be concrete and brief.`,
        undefined,
        { endpoint: "/api/ai/conversation?fast=1", maxTokens: 280, timeoutMs: 8_000 },
      );
      const cleaned = text.replace(/```json\s*/g, "").replace(/```/g, "").trim();
      const start = cleaned.indexOf("{");
      const end = cleaned.lastIndexOf("}");
      if (start !== -1 && end > start) {
        const json = JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
        setHint({
          cues: Array.isArray(json.cues) ? json.cues.map(String).slice(0, 4) : [],
          points: Array.isArray(json.points) ? json.points.map(String).slice(0, 3) : [],
          starters: Array.isArray(json.starters) ? json.starters.map(String).slice(0, 3) : [],
        });
      }
    } catch {
      setHint({
        cues: ["Situation", "Task", "Action", "Result"],
        points: ["Pick one real example from your studies or work.", "Say what you did yourself.", "End with what changed."],
        starters: ["In my last project, I…", "The situation was that…"],
      });
    } finally {
      setHintLoading(false);
    }
  }, [questions, currentIdx, interviewRoleLabel, hint, stream]);

  /** Quick, non-blocking feedback badges for the answer just given. */
  const buildMicroFeedback = useCallback(async (questionIndex: number, spoken: string) => {
    const q = questions[questionIndex];
    if (!q || !spoken.trim()) return;
    setFeedbackLoading(true);
    try {
      const text = await stream(
        `Interview question: "${q.question}"
Candidate's answer: "${spoken}"

Score accurately for an Indian job candidate. Return STRICT JSON only:
{
  "evidence": "verbatim excerpt from this candidate answer",
  "relevance": 1-10,
  "accuracy": 1-10,
  "clarity": 1-10,
  "confidence": 1-10,
  "mistakes": ["specific mistake 1", "specific mistake 2"],
  "improvedAnswer": "a stronger, natural English answer under 35 words",
  "hindiExplanation": "सरल हिंदी में गलती समझाएं (e.g. 'I am having 2 years' की जगह 'I have 2 years' बोलिए)",
  "practicalTip": "one practical actionable tip for the next response"
}
Judge relevance to question, technical accuracy, clarity of thought, and English confidence. Do not penalise an Indian accent. No markdown.`,
        `You are a supportive, expert Indian interview coach. Give precise, constructive bilingual feedback.`,
        undefined,
        { endpoint: "/api/ai/conversation?fast=1", maxTokens: 320, timeoutMs: 9_000 },
      );
      const cleaned = text.replace(/```json\s*/g, "").replace(/```/g, "").trim();
      const start = cleaned.indexOf("{");
      const end = cleaned.lastIndexOf("}");
      if (start !== -1 && end > start) {
        const j = JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
        if (!hasAnswerEvidence(spoken, j.evidence) || !["relevance", "accuracy", "clarity", "confidence"].every(key => Number.isInteger(j[key]) && Number(j[key]) >= 1 && Number(j[key]) <= 10)) return;
        const clamp = (v: unknown) => Number(v);
        const parsedMistakes = Array.isArray(j.mistakes)
          ? j.mistakes.map(String).filter(Boolean)
          : typeof j.mistakes === "string" && j.mistakes.trim()
            ? [j.mistakes.trim()]
            : [];

        setMicroFeedback({
          index: questionIndex,
          relevance: clamp(j.relevance ?? j.structure),
          accuracy: clamp(j.accuracy ?? j.fluency),
          clarity: clamp(j.clarity),
          confidence: clamp(j.confidence),
          mistakes: parsedMistakes,
          improvedAnswer: String(j.improvedAnswer || j.stronger || "").trim(),
          hindiExplanation: String(j.hindiExplanation || "").trim(),
          practicalTip: String(j.practicalTip || j.tip || "").trim(),
          tip: String(j.practicalTip || j.tip || "").trim(),
          stronger: String(j.improvedAnswer || j.stronger || "").trim(),
          structure: clamp(j.relevance ?? j.structure),
          fluency: clamp(j.accuracy ?? j.fluency),
        });
        // Keep the live inline feedback card updated without forcefully modal-hijacking Question 2 mid-speech;
        // candidates can tap "Full Feedback Card" whenever they want to inspect it.
      }
    } catch { /* feedback is optional — never block the interview */ }
    finally { setFeedbackLoading(false); }
  }, [questions, stream]);
  const interviewCost = interviewCreditCost(duration);
  const interviewProgress = Math.min(100, Math.round((elapsedSeconds / (duration * 60)) * 100));

  useEffect(() => { answerRef.current = answer; }, [answer]);

  const rewardCompletedAnswer = useCallback((questionIndex: number) => {
    // A question earns once only after non-empty answer evidence is committed.
    // Mic/button activity alone never pays XP.
    if (rewardedAnswerIndexesRef.current.has(questionIndex)) return;
    rewardedAnswerIndexesRef.current.add(questionIndex);
    setCompletedAnswerRewards(rewardedAnswerIndexesRef.current.size);
    gam.award("message", { product: "interview-ace" });
  }, [gam.award]);

  const clearAutoSubmitTimer = useCallback(() => {
    if (autoSubmitRef.current) clearTimeout(autoSubmitRef.current);
    autoSubmitRef.current = null;
    // Clear the no-reply watchdog in lockstep: any time the pending auto-submit is
    // cleared (candidate spoke, submitted, paused or the interview ended) the
    // "said nothing at all" window no longer applies.
    if (noReplyRef.current) clearTimeout(noReplyRef.current);
    noReplyRef.current = null;
  }, []);

  // The navbar can be clicked while this stateful route is already mounted.
  // A query flag makes that navigation an explicit request for a fresh Begin
  // screen instead of leaving the candidate on the previous report.
  useEffect(() => {
    const params = new URLSearchParams(routeLocation.split("?")[1] ?? "");
    if (params.get("begin") !== "1") return;
    endingRef.current = true;
    clearAutoSubmitTimer();
    speech.stop();
    synth.stop();
    setPhase("setup");
    setManualCoach(null);
    setQuestions([]);
    setReport(null);
    setSaved(false);
    setShowCreditGate(false);
    window.history.replaceState({}, "", `${window.location.pathname}`);
    // This is intentionally a one-shot navigation command.
  }, [routeLocation]);

  // Live timer during interview
  useEffect(() => {
    if (phase !== "interview") return;
    const id = setInterval(() => setElapsedSeconds(Math.floor((Date.now() - sessionStart) / 1000)), 1000);
    return () => clearInterval(id);
  }, [phase, sessionStart]);

  // Start the wind-down 30 seconds before the selected duration ends. The first
  // branch only announces the closing window; the second branch still ends at
  // the selected duration so candidates do not lose the final 30 seconds.
  useEffect(() => {
    if (phase !== "interview" || endingRef.current) return;
    if (elapsedSeconds < Math.max(0, duration * 60 - 30)) return;
    if (!windDownRef.current) {
      windDownRef.current = true;
      resetStream();
      clearAutoSubmitTimer();
      if (!isRecording) {
        speakCoach(`We have about 30 seconds left, ${((profile.name || "there").split(" ")[0])}. Finish your thought and I’ll wrap up shortly.`, { voiceGender: coach.gender, voiceStyle: coach.voiceStyle });
      }
    }
    if (elapsedSeconds < duration * 60) return;
    endingRef.current = true;
    // Abort any in-flight "next question" stream so it can't resolve after the
    // sign-off and tack on an extra question / make the coach speak again.
    resetStream();
    if (autoSubmitRef.current) { clearTimeout(autoSubmitRef.current); autoSubmitRef.current = null; }
    if (noReplyRef.current) { clearTimeout(noReplyRef.current); noReplyRef.current = null; }
    speech.stop();
    setIsRecording(false);
    setAutoListenEnabled(false);
    const pending = answerRef.current.trim();
    if (pending) {
      setQuestions(prev => prev.map((q, i) => i === currentIdx && !q.answer ? { ...q, answer: pending } : q));
      rewardCompletedAnswer(currentIdx);
    }
    const firstName = (profile.name || "there").split(" ")[0];
    speakCoach(`That is all the time we have, ${firstName}. I’ll now prepare your feedback report.`, { voiceGender: coach.gender, voiceStyle: coach.voiceStyle });
    setTimeout(() => setPhase("report"), 2600);
  }, [elapsedSeconds, duration, phase, currentIdx, profile.name, coach.gender, speakCoach, speech, resetStream, clearAutoSubmitTimer, isRecording, rewardCompletedAnswer]);

  // Conclude the interview when the candidate goes completely silent on a new
  // question (the 30 s no-reply watchdog fired). Mirrors the clock-runout path:
  // stop the mic and any in-flight stream, give a short natural sign-off, then
  // move to the report so feedback is generated from whatever was answered.
  const concludeNoReply = useCallback(() => {
    if (endingRef.current || phaseRef.current !== "interview") return;
    endingRef.current = true;
    resetStream();
    clearAutoSubmitTimer();
    speech.stop();
    setIsRecording(false);
    setAutoListenEnabled(false);
    const firstName = (profile.name || "there").split(" ")[0];
    const closingMessage = `It looks like there's no reply right now, ${firstName}. Thank you for your time — I'll wrap up the interview here and get your feedback ready.`;
    setAutoEndMessage(closingMessage);
    toast({
      title: "Interview ended automatically",
      description: "No reply was received for 33 seconds. Preparing your feedback report…",
    });
    speakCoach(closingMessage, { voiceGender: coach.gender, voiceStyle: coach.voiceStyle });
    setTimeout(() => setPhase("report"), 3400);
  }, [resetStream, clearAutoSubmitTimer, speech, profile.name, coach.gender, coach.voiceStyle, speakCoach, toast]);

  // Live ref so the 30 s timer (armed inside the auto-listen effect) always calls
  // the latest concludeNoReply without adding it to that effect's deps.
  const concludeNoReplyRef = useRef(concludeNoReply);
  useEffect(() => { concludeNoReplyRef.current = concludeNoReply; }, [concludeNoReply]);

  const startWebcam = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      // The interview may have ended (time-up / hang-up / final question) while the
      // permission prompt was still open. The phase-transition cleanup already ran
      // and won't fire again for this stream, so release it now instead of leaving
      // the camera live on the report screen.
      if (phaseRef.current !== "interview") {
        stream.getTracks().forEach(t => t.stop());
        return;
      }
      webcamStreamRef.current = stream;
      // Attach to video element once it mounts (slight delay to allow React render)
      setTimeout(() => {
        if (webcamRef.current) webcamRef.current.srcObject = stream;
      }, 200);
      setCameraOn(true);
      setCameraError(false);
      const track = stream.getVideoTracks()[0];
      const settings = track?.getSettings();
      setCameraResolution(settings?.width && settings?.height ? `${settings.width} × ${settings.height}` : "Preview active");
      track?.addEventListener("ended", () => { if (webcamStreamRef.current === stream) { setCameraOn(false); setCameraError(true); setCameraResolution(""); } });
    } catch {
      setCameraError(true);
      setCameraOn(false);
    }
  }, []);

  const stopWebcam = useCallback(() => {
    webcamStreamRef.current?.getTracks().forEach(t => t.stop());
    webcamStreamRef.current = null;
    if (webcamRef.current) webcamRef.current.srcObject = null;
    setCameraOn(false);
    setCameraResolution("");
  }, []);

  const toggleLandscapeMode = useCallback(async () => {
    const next = !landscapeMode;
    setLandscapeMode(next);
    try {
      const orientation = window.screen.orientation as ScreenOrientation & {
        lock?: (orientation: "landscape" | "portrait") => Promise<void>;
        unlock?: () => void;
      };
      if (next) await orientation.lock?.("landscape");
      else orientation.unlock?.();
    } catch {
      // Some mobile browsers permit orientation locking only in fullscreen.
      // Keep the in-app layout state changed so the control still remains useful.
    }
  }, [landscapeMode]);

  // Cleanup webcam on unmount
  useEffect(() => () => stopWebcam(), [stopWebcam]);

  // Never leave the device locked in landscape after leaving the call.
  useEffect(() => () => {
    try {
      (window.screen.orientation as ScreenOrientation & { unlock?: () => void }).unlock?.();
    } catch {
      // Orientation APIs are unavailable in some desktop browsers.
    }
  }, []);

  // Auto-release the candidate's camera the moment the interview is over
  // (time-up, all questions answered, or hang-up). The webcam PiP lives only in
  // the "interview" phase, but this component stays mounted through the report,
  // so stop the stream on any transition out of "interview" instead of relying
  // on unmount.
  useEffect(() => {
    if (phase !== "interview") stopWebcam();
  }, [phase, stopWebcam]);

  useEffect(() => {
    if (phase !== "interview") {
      clearAutoSubmitTimer();
      if (isRecording) { setIsRecording(false); speech.stop(); }
    } else if (isStreaming || synth.isSpeaking) {
      clearAutoSubmitTimer();
      if (isRecording) { setIsRecording(false); speech.suspend(); }
    }
  }, [phase, isStreaming, synth.isSpeaking, isRecording, speech, clearAutoSubmitTimer]);

  useEffect(() => { return () => clearAutoSubmitTimer(); }, [clearAutoSubmitTimer]);

  const buildProfileSummary = useCallback(() => {
    return [
      `Name: ${profile.name || "Candidate"}`,
      `Education: ${profile.degree || "Not specified"}`,
      `Experience: ${experience}`,
      `Career goal: ${profile.careerGoal || interviewRoleLabel}`,
      `Preferred role: ${interviewRoleLabel}`,
      `Industry preference (not proof of employment): ${profile.industryPreference || "Not specified"}`,
      `Profile-listed skills (unverified until demonstrated): ${(profile.skills || []).join(", ") || "Not specified"}`,
      `English level: ${profile.englishLevel || "Beginner"}`,
    ].join(" | ");
  }, [profile, experience, interviewRoleLabel]);

  const buildTranscript = useCallback((upToIndex: number) => {
    return questions
      .slice(0, upToIndex + 1)
      .map((q, i) => `Q${i + 1}: ${q.question}\nA${i + 1}: ${q.answer ?? "(not answered)"}`)
      .join("\n\n");
  }, [questions]);

  const startSession = useCallback(async () => {
    trackFunnel("cta_clicked", { cta: "start_interview", placement: "interview_ace_setup", role: type, round });
    if (!experience) {
      toast({
        title: "Select your experience level",
        description: "Choose Fresher, 1–2 years, 3–5 years, or 5+ years before starting.",
        variant: "destructive",
      });
      return;
    }
    // Unlock browser autoplay policy synchronously within the user-gesture stack.
    // Must run before any await so Chrome still considers this a gesture-initiated play.
    unlockAudio();
    // Interview Ace requires a live microphone. Ask for it before the opening AI
    // request, while this function is still running from the Begin button gesture.
    // Waiting until after the AI request can make Chrome/Brave reject Speech-
    // Recognition without a useful permission prompt.
    if (typeof navigator !== "undefined" && typeof navigator.mediaDevices?.getUserMedia === "function") {
      const ok = await speech.prepareMicrophone();
      if (!ok) {
        toast({
          title: "माइक अनुमति आवश्यक है · Microphone needed",
          description: "कृपया ब्राउज़र में माइक Allow करें या नीचे टाइप करें। (Allow mic access or type your answers.)",
          variant: "destructive",
        });
      }
    }
    // Don't decide guest vs. paid until auth has resolved — otherwise a signed-in
    // user could slip onto the free path before /api/auth/me returns.
    if (authLoading) {
      toast({ title: "One moment…", description: "Checking your account — please try again in a second." });
      return;
    }
    resetStream();
    synth.resetVoiceSession();
    const candidateName = profile.name || "there";
    const firstName = candidateName.split(" ")[0];
    // Every interview begins with a basic introduction before domain testing.
    const sessionVariation = crypto.randomUUID();
    questionVariationRef.current = sessionVariation;
    const opening = buildHumanOpeningV2({
      coachName: displayCoachName,
      role: typeMeta.value,
      roleLabel: spokenInterviewRoleLabel,
      level: experience,
      companyType,
      round,
      variationSeed: sessionVariation,
    });
    // Now that a real interview is starting:
    // - Valid B2B token: company pays on completion — no charge to the candidate
    // - Guest (no b2b): consume free trial slot
    // - Signed-in user (no b2b): charge credits as usual
    if (b2bToken) {
      // Validate the invite token server-side BEFORE bypassing credit/trial checks.
      // This prevents fake tokens from granting unlimited free interviews.
      const baseCheck = (import.meta.env.BASE_URL ?? "/").replace(/\/$/, "");
      try {
        const infoRes = await fetch(`${baseCheck}/api/b2b/invite/${b2bToken}/info`, { credentials: "include" });
        if (!infoRes.ok) {
          const d = await infoRes.json() as { error?: string };
          toast({ title: d.error ?? "Invalid invite link", description: "This interview link could not be verified.", variant: "destructive" });
          return;
        }
      } catch {
        toast({ title: "Could not verify invite link", description: "Check your internet connection and try again.", variant: "destructive" });
        return;
      }
      // Valid B2B invite — company's account is billed when the session is submitted
    } else if (!user) {
      // Ordinary guests get 2 free interviews. A valid B2B invite bypasses this
      // local trial gate because the company pays for the candidate's session.
      if (guestInterviewsLeft() <= 0) {
        setShowCreditGate(true);
        return;
      }
      consumeGuestInterview();
    } else {
      const charge = await chargeInterview(duration);
      if (!charge.ok) {
        if (charge.status === 402) {
          setShowCreditGate(true);
        } else if (charge.status === 409) {
          setShowActiveInterviewPrompt(true);
        } else {
          toast({ title: "Couldn't start interview", description: charge.error ?? "Please try again.", variant: "destructive" });
        }
        return;
      }
      interviewIdRef.current = charge.interviewId ?? null;
      interviewMeterStartedAtRef.current = charge.startedAt ?? Date.now();
    }
    // The opening combines greeting + first question — store as first QA entry
    // Prepare a structured interview while the candidate hears the introduction.
    // Live turns still take priority when the answer merits a specific follow-up.
    preparedQuestions.current = {};
    preparationRequest.current?.abort();
    const request = new AbortController();
    preparationRequest.current = request;
    const base = (import.meta.env.BASE_URL ?? "/").replace(/\/$/, "");
    void fetch(`${base}/api/interview/question-set`, {
      method: "POST", credentials: "include", signal: request.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        filters: { role: questionRole, roleLabel: spokenInterviewRoleLabel, level: experience, round, difficulty, companyType },
        roleContext: (({
          scaffold: "Use concise single-part questions with concrete situations. ",
          example: "Invite examples of personal actions and outcomes. ",
          tradeoff: "Include realistic constraints and decisions between alternatives. ",
          standard: "",
        })[practiceFocus(readPractice(user?.id))] + domainExpertise).slice(0, 5000),
      }),
    }).then(async response => {
      if (!response.ok) return;
      const { questions: plan } = await response.json();
      if (questionVariationRef.current !== sessionVariation || request.signal.aborted) return;
      for (const { key } of COMPETENCIES) {
        const q = plan?.[key];
        if (typeof q === "string" && !hasInterviewLabelLeak(q) && !isCannedInterviewQuestion(q)) {
          preparedQuestions.current[key] = q;
        }
      }
    }).catch(() => { /* Live generation and the role-filtered bank remain available. */ });
    const safeOpening = await localizeInterviewQuestion(opening);
    turnInFlightRef.current = false;
    answerRef.current = "";
    setQuestions([{ question: safeOpening }]);
    setCurrentIdx(0);
    setAnswer("");
    setIsRecording(false);
    setAutoListenEnabled(true);
    setSessionStart(Date.now());
    setElapsedSeconds(0);
    setReport(null);
    setSaved(false);
    interviewGamAwardedRef.current = false;
    rewardedAnswerIndexesRef.current.clear();
    setCompletedAnswerRewards(0);
    endingRef.current = false;
    windDownRef.current = false;
    beatIdxRef.current = 0;
    retryRef.current = 0;
    setPhase("interview");
    trackFunnel("first_session_started", { feature: "interview_ace", authenticated: Boolean(user), guest: !user, role: type, round });
    const pitchVariation = coach.gender === "male" ? 0.9 : 1.05;
    setCoachSpeaking(true);
    speakCoach(safeOpening, { voiceGender: coach.gender, voiceStyle: coach.voiceStyle, pitch: pitchVariation });
  }, [typeMeta, experience, duration, coach, stream, resetStream, synth.resetVoiceSession, speakCoach, profile.name, user, authLoading, toast, spokenInterviewRoleLabel, displayCoachName, interviewRoleLabel, companyType, difficulty, round, helperLanguage]);

  const toggleRecording = useCallback(() => {
    if (autoListenEnabled) {
      setAutoListenEnabled(false);
      clearAutoSubmitTimer();
      setIsRecording(false);
      speech.stop();
      return;
    }
    // Resuming: clear any lingering mic-block window (e.g. from a stuck pause())
    // so the auto-listen effect can start recognition immediately.
    speech.blockFor(0);
    setIsRecording(false); // force auto-listen effect to re-evaluate and restart
    setAutoListenEnabled(true);
  }, [autoListenEnabled, clearAutoSubmitTimer, speech]);

  const submitCurrentAnswer = useCallback(async (userAnswer: string) => {
    if (!userAnswer || !currentQ) return;
    // Non-reentrancy: never start a new turn while one is still in flight. The
    // deliberate thinking pause leaves isStreaming false for ~4.5s, so a manual
    // submit could otherwise start an overlapping turn and double-advance the
    // stage. The ref is synchronous, closing even a same-tick double submit.
    if (turnInFlightRef.current) return;
    turnInFlightRef.current = true;
    const turnGeneration = ++turnGenerationRef.current;
    turnRecoveredRef.current = false;
    if (turnRecoveryTimerRef.current) clearTimeout(turnRecoveryTimerRef.current);
    // A model/network failure must never strand the candidate on the current
    // question. The normal path commits well before this deadline; if it does
    // not, advance with a deterministic unused question and ignore the late
    // model response.
    turnRecoveryTimerRef.current = setTimeout(() => {
      if (
        !turnInFlightRef.current
        || turnGeneration !== turnGenerationRef.current
        || phaseRef.current !== "interview"
      ) return;
      turnRecoveredRef.current = true;
      turnGenerationRef.current++;
      turnInFlightRef.current = false;
      turnRecoveryTimerRef.current = null;
      clearAutoSubmitTimer();
      resetStream();
      setCoachThinking(false);
      setIsRecording(false);
      speech.suspend();
      setCoachSpeaking(true);
      const asked = questionsRef.current.map(q => q.question);
      const recoveryArea = areaForBeat(beatIdxRef.current + 1, {
        durationMin: duration,
        experience,
        type: typeMeta.value,
        roleLabel: interviewRoleLabel,
      });
      const recoveryQuestion = nextUnusedInterviewQuestion(
        asked,
        recoveryArea.key,
        interviewRoleLabel,
        questionRole,
        experience,
        questionVariationRef.current,
      );
      beatIdxRef.current += 1;
      retryRef.current = 0;
      setQuestions(prev => [...prev, { question: recoveryQuestion }]);
      setCurrentIdx(prev => prev + 1);
      setAnswer("");
      answerRef.current = "";
      speech.blockFor(0);
      speakCoach(recoveryQuestion, {
        voiceGender: coach.gender,
        voiceStyle: coach.voiceStyle,
        pitch: coach.gender === "male" ? 0.9 : 1.05,
      });
    }, 2_000);
    clearAutoSubmitTimer();
    setIsRecording(false);
    speech.suspend();
    // Lock the coach-speaking flag BEFORE the async stream call so the auto-listen
    // effect never sees a window where isRecording=false AND coachSpeaking=false AND
    // isStreaming=false all at once (which would make it restart the mic mid-processing).
    setCoachSpeaking(true);
    const recordedAnswer = userAnswer.trim();
    const focus = practiceFocus(adaptTurn(user?.id, recordedAnswer, "interview",
      /\b(?:not sure|no idea|don['’]?t know|do not know)\b/i.test(recordedAnswer)));
    // Keep the candidate's spoken words visible inside the input box while
    // Ananya/Priya processes the reply; line 2101 clears it on the next question.
    setAnswer(recordedAnswer);
    answerRef.current = recordedAnswer;
    resetStream();

    const elapsedMin = Math.floor(elapsedSeconds / 60);
    const remainingMin = duration - elapsedMin;
    const isFinalQuestion = elapsedSeconds >= duration * 60 - 30;

    // Record the answer without generating per-question feedback
    setQuestions(prev => prev.map((q, i) => i === currentIdx
      ? { ...q, answer: recordedAnswer }
      : q
    ));
    rewardCompletedAnswer(currentIdx);
    trackFirstValue("interview_ace_reply", { role: type, round });
    // Fire-and-forget: the feedback card appears whenever it's ready and never
    // delays the interviewer's next question.
    // Final report performs assessment; do not run a competing AI stream during live turns.

    const firstName = (profile.name || "there").split(" ")[0];

    if (isFinalQuestion) {
      endingRef.current = true;
      speakCoach(`That is our final response, ${firstName}. I’ll prepare your feedback report now.`, { voiceGender: coach.gender, voiceStyle: coach.voiceStyle });
      const remainingMs = Math.max(1500, (duration * 60 - elapsedSeconds) * 1000);
      setTimeout(() => setPhase("report"), remainingMs);
      return;
    }

    // Build recent interview history for context (last 3 answered questions)
    const recentAnswered = questionsRef.current
      .filter(q => q.answer)
      .slice(-3)
      .map((q, i) => `Q: ${q.question}\nA: ${q.answer}`)
      .join("\n\n");
    const askedQuestions = questionsRef.current.map(q => q.question);

    // Detect whether the candidate could not answer, so we can apply the
    // 2-attempt rule (give ONE more chance, then move on kindly) instead of
    // drilling the same question over and over.
    const wordCount = recordedAnswer.split(/\s+/).filter(Boolean).length;
    const lowerAnswer = recordedAnswer.toLowerCase();
    const saysDontKnow = /\b(i (?:really |just )?(?:don'?t|do not) know|not sure|no idea|can'?t (?:recall|remember|answer)|don'?t (?:recall|remember)|i'?m not sure|no clue|not aware|please skip|skip this|next question|let'?s move on|move to the next)\b/.test(lowerAnswer);
    const strippedNoise = recordedAnswer.replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim().toLowerCase();
    const looksLikeFillerOnly = /^(?:u+h+|u+m+|h+m+|e+r+|a+h+|h+u+h+|o+h+|inaudible|noise|pardon|sorry|what)(?:\s+(?:u+h+|u+m+|h+m+|e+r+|a+h+|sorry|what))*$/i.test(strippedNoise);
    const isUnclearAnswer = !saysDontKnow && (looksLikeFillerOnly || wordCount < 6);
    const isWeakAnswer = saysDontKnow || wordCount < 8;

    // DIVERSIFIED rotation: each question targets a DIFFERENT competency area so
    // the interview never becomes a chain of near-identical questions.
    // 2-attempt clarity rule: an unclear/garbled answer clarifies ONCE on the SAME
    // competency; if still unclear on attempt 2 (or candidate skips), move cleanly on.
    const willRetry = isUnclearAnswer && retryRef.current === 0;
    const nextRetry = willRetry ? retryRef.current + 1 : 0;
    const targetBeatIdx = willRetry ? beatIdxRef.current : beatIdxRef.current + 1;
    const area = areaForBeat(targetBeatIdx, {
      durationMin: duration,
      experience,
      type: typeMeta.value,
      roleLabel: interviewRoleLabel,
    });
    // areaForBeat already composes the full focus (role-specific for domain
    // knowledge, experience-specific for the depth probe), so use it directly.
    const areaFocus = area.focus;
    const turnBlueprint = interviewTurnBlueprint(
      questionVariationRef.current,
      askedQuestions.length,
      area.key,
    );
    const evaluatorCue = answerEvaluationCue(recordedAnswer);
    const turnHumourGuidance = humourGuidance(
      recordedAnswer,
      questionVariationRef.current,
      askedQuestions.length,
      isWeakAnswer,
    );

    let directive: string;
    if (willRetry) {
      directive = `${firstName}'s reply sounded unclear or incomplete${looksLikeFillerOnly ? "" : ` (${wordCount} words)`}. Politely ask them ONCE in one warm, short sentence to repeat or clarify what they meant, keeping the focus on "${area.label}".`;
    } else if (isWeakAnswer) {
      directive = `${firstName} could not answer clearly or asked to move on — do NOT ask them to repeat again. Acknowledge warmly ("No problem, let's move on."), then ask a fresh question on a NEW area: ${area.label}. Focus on: ${areaFocus}.`;
    } else if (area.kind === "warmup") {
      directive = `Keep the conversation warm and focused on the role. Briefly react to one real detail in ${firstName}'s answer, then ask one fresh question about: ${areaFocus}. Make the bridge sound natural, not like a section change.`;
    } else {
      directive = `Keep the interview varied, but do not sound like you are changing sections. Use one concrete detail from ${firstName}'s answer as a brief bridge. Then ask one fresh question in the new area — ${area.label}. Focus on: ${areaFocus}. If their answer included a real example, probe a decision, trade-off or result; if it was vague, ask for one simple practical detail.`;
    }

    const turnStartedAt = performance.now();
    let response: string;
    const STREAM_DEADLINE_MS = 1_250;
    const streamDeadlinePromise = new Promise<string>(resolve =>
      setTimeout(() => resolve(""), STREAM_DEADLINE_MS)
    );

    setCoachThinking(true);
    const historyForApi = questionsRef.current.flatMap((q, idx) => {
      const items: Array<{ role: "interviewer" | "candidate"; text: string }> = [
        { role: "interviewer", text: q.question },
      ];
      const ans = idx === currentIdx ? recordedAnswer : q.answer;
      if (ans) items.push({ role: "candidate", text: ans });
      return items;
    });

    try {
      const apiResult = await Promise.race([
        streamInterviewNextTurn(
          {
            coachName: displayCoachName,
            coachRole: coach.role,
            candidateName: firstName,
            filters: {
              role: questionRole,
              roleLabel: spokenInterviewRoleLabel,
              level: experience,
              domain: questionRole,
              companyType,
              difficulty,
              round,
              language: helperLanguage,
              competency: area.key,
            },
            conversationHistory: historyForApi.slice(-30).map(item => ({ ...item, text: item.text.slice(0, 2000) })),
            practiceFocus: focus,
            lastAnswer: recordedAnswer.slice(0, 4000),
            askedQuestions: askedQuestions.slice(-50).map(question => question.slice(0, 500)),
            targetCompetency: area.key,
            variationSeed: questionVariationRef.current,
            isOpening: false,
            unclearRetryCount: retryRef.current,
          },
          () => {},
          1_200,
        ),
        streamDeadlinePromise.then(() => ({ text: "", source: "timeout" })),
      ]);
      const prepared = preparedQuestions.current[area.key];
      const usePrepared = prepared && !isRepeatedInterviewQuestion(prepared, askedQuestions)
        && (apiResult.source === "fallback" || !apiResult.text);
      response = usePrepared ? `Next: ${prepared}` : apiResult.text ? `Next: ${apiResult.text}` : "";
    } catch (err) {
      console.error("[Interview Ace] next-turn stream failed", err);
      response = "";
    }

    if (!response.trim()) {
      resetStream();
      if (willRetry) {
        response = `Next: Sorry ${firstName === "there" ? "" : firstName}, I didn't catch that clearly — could you repeat your answer briefly?`.replace(/\s+,/, ",");
      } else {
        const v2Entry = selectQuestionFromBankV2(
          {
            role: questionRole,
            roleLabel: interviewRoleLabel,
            level: experience,
            domain: questionRole,
            companyType,
            difficulty,
            round,
            language: helperLanguage,
            competency: area.key,
          },
          askedQuestions,
          `${questionVariationRef.current}:${askedQuestions.length}`,
        );
        const prepared = preparedQuestions.current[area.key];
        response = `Next: ${prepared && !isRepeatedInterviewQuestion(prepared, askedQuestions) ? prepared : v2Entry.question}`;
      }
    }

    if (
      endingRef.current
      || phaseRef.current !== "interview"
      || turnGeneration !== turnGenerationRef.current
    ) { setCoachThinking(false); return; }

    // Robust parsing — tolerates minor model format drift and missing labels.
    // The short acknowledgement was already spoken while the model streamed,
    // so only the new question should be spoken here.
    const nextMatch = response.match(/^Next:\s*([\s\S]+?)$/im);
    let nextQuestion = nextMatch?.[1]?.trim().replace(/\n+/g, " ");

    // Fallback: if structured parsing failed, split by paragraphs/lines so the
    // interview can continue rather than ending the session.
    if (!nextQuestion && response.trim()) {
      const lines = response.trim().split(/\n+/).map(l => l.replace(/^(Ack:|Next:)\s*/i, "").trim()).filter(Boolean);
      if (lines.length >= 2) {
        nextQuestion = lines[lines.length - 1];
      } else if (lines.length === 1 && lines[0]!.includes("?")) {
        nextQuestion = lines[0];
      }
    }

    // Strip any stray greeting prefix the model sneaks into the question.
    // Covers: "Hello, ..." / "Hi Priya, ..." / "Tell me, Hello — ..." / "Priya, Hello, ..."
    const stripGreeting = (q: string) => {
      let s = q;
      // "Tell me, Hello — ..." or "Tell me, Hi ..."
      s = s.replace(/^Tell\s+me[,\s]+(?:Hello|Hi|Hey)\b[\s,—–-]*/i, "");
      // "Name, Hello, ..." e.g. "Priya, Hello, ..."
      s = s.replace(/^[A-Z][a-z]+[,\s]+(?:Hello|Hi|Hey)\b[\s,—–-]*/i, "");
      // Plain "Hello, ..." / "Hi Priya, ..." / "Hey, ..."
      s = s.replace(/^(?:Hello|Hi|Hey)\b(?:\s+[A-Z][a-z]+)?[\s,—–-]+/i, "");
      // Strip any leftover leading punctuation/dashes after greeting removal
      s = s.replace(/^[\s—–\-:,]+/, "");
      return s.trim();
    };
    if (nextQuestion) nextQuestion = stripGreeting(nextQuestion);
    if (nextQuestion) nextQuestion = keepOneSimpleQuestion(nextQuestion);
    // Capitalise first letter if stripping lowercased it
    if (nextQuestion) nextQuestion = nextQuestion.charAt(0).toUpperCase() + nextQuestion.slice(1);

    // Safety: never let a parsing failure silently end the interview.
    if (!nextQuestion || nextQuestion.split(/\s+/).filter(Boolean).length > 38) {
      nextQuestion = nextUnusedInterviewQuestion(askedQuestions, area.key, interviewRoleLabel, questionRole, experience, questionVariationRef.current);
    }

    if (turnRecoveredRef.current || turnGeneration !== turnGenerationRef.current) {
      setCoachThinking(false);
      return;
    }
    if (
      hasInterviewLabelLeak(nextQuestion)
      || isCannedInterviewQuestion(nextQuestion)
      || isRepeatedInterviewQuestion(nextQuestion, askedQuestions)
    ) {
      nextQuestion = nextUnusedInterviewQuestion(askedQuestions, area.key, interviewRoleLabel, questionRole, experience, questionVariationRef.current);
    }

      // Speak immediately after the stream or fallback resolves. Do not add a
      // separate "Okay"/"Got it" TTS clip here: on phones it sounds like a
      // notification chime between the candidate and the next question.
    if (endingRef.current || phaseRef.current !== "interview") { setCoachThinking(false); return; }
    if (turnRecoveryTimerRef.current) clearTimeout(turnRecoveryTimerRef.current);
    turnRecoveryTimerRef.current = null;
    setCoachThinking(false);

    if (preparedQuestions.current[area.key] === nextQuestion) delete preparedQuestions.current[area.key];
    // Skip localization wait when English is active so audio starts immediately.
    const langSettings = getSavedLanguageSettings();
    if (langSettings.questionLang !== "english" && langSettings.helpLang !== "English") {
      nextQuestion = await Promise.race([localizeInterviewQuestion(nextQuestion), new Promise<string>(resolve => setTimeout(() => resolve(nextQuestion!), 150))]);
    }
    if (endingRef.current || phaseRef.current !== "interview" || turnGeneration !== turnGenerationRef.current) return;
    const standby = standbyQuestion.current;
    if (!willRetry && focus === "standard" && standby?.ready && standby.index === currentIdx && standby.area === area.key &&
        standby.settings === `${langSettings.questionLang}:${langSettings.helpLang}` && standby.text !== nextQuestion) {
      // A role-specific question is ready to play. Prefer an answer-specific
      // follow-up when its audio can also start within the live turn budget.
      const remainingMs = Math.max(0, 1_550 - (performance.now() - turnStartedAt));
      const tailoredReady = remainingMs > 0 && await Promise.race([
        prepareQuestion(nextQuestion),
        new Promise<boolean>(resolve => setTimeout(() => resolve(false), remainingMs)),
      ]);
      if (!tailoredReady) nextQuestion = standby.text;
    }
    if (endingRef.current || phaseRef.current !== "interview" || turnGeneration !== turnGenerationRef.current) return;
    // Commit the beat advance + retry counter now that we have a valid question.
    beatIdxRef.current = targetBeatIdx;
    retryRef.current = nextRetry;
    setQuestions(prev => [...prev, { question: nextQuestion! }]);
    setCurrentIdx(prev => prev + 1);
    setAnswer("");
    answerRef.current = "";
    setIsRecording(false);
    const pitchVariation = coach.gender === "male" ? 0.9 : 1.05;
    speakCoach(nextQuestion, { voiceGender: coach.gender, voiceStyle: coach.voiceStyle, pitch: pitchVariation });
  }, [currentQ, currentIdx, experience, duration, elapsedSeconds, coach, stream, resetStream, synth, typeMeta, interviewRoleLabel, domainExpertise, buildProfileSummary, buildTranscript, clearAutoSubmitTimer, speech, profile, rewardCompletedAnswer, user?.id]);

  /**
   * submitCurrentAnswerRef — always points to the latest submitCurrentAnswer.
   * Used in the auto-listen startContinuous callback so the callback closure
   * doesn't need submitCurrentAnswer in deps. Without this, the elapsedSeconds
   * dep in submitCurrentAnswer causes a new reference every second, which makes
   * the auto-listen effect re-run every second and its cleanup clears the 800ms
   * auto-submit timer before it can fire — the user's answer is never submitted.
   */
    const submitCurrentAnswerRef = useRef<typeof submitCurrentAnswer>(submitCurrentAnswer);
  useEffect(() => { submitCurrentAnswerRef.current = submitCurrentAnswer; }, [submitCurrentAnswer]);

  useEffect(() => {
    handleUnclearSpeechRef.current = () => {
      if (endingRef.current || turnInFlightRef.current || phaseRef.current !== "interview") return;
      speech.suspend();
      setIsRecording(false);
      clearAutoSubmitTimer();
      setAnswer("");
      answerRef.current = "";
      if (retryRef.current === 0) {
        retryRef.current = 1;
        setCoachSpeaking(true);
        speakCoach("Sorry, I couldn't hear that clearly — could you repeat your answer?", {
          voiceGender: coach.gender,
          voiceStyle: coach.voiceStyle,
        });
        return;
      }
      retryRef.current = 0;
      const asked = questionsRef.current.map((q) => q.question);
      const nextBeat = beatIdxRef.current + 1;
      const nextArea = areaForBeat(nextBeat, {
        durationMin: duration,
        experience,
        type: typeMeta.value,
        roleLabel: interviewRoleLabel,
      });
      const nextQ = nextUnusedInterviewQuestion(
        asked,
        nextArea.key,
        interviewRoleLabel,
        questionRole,
        experience,
        questionVariationRef.current,
      );
      const movePrompt = `No problem at all — let's move on. ${nextQ}`;
      beatIdxRef.current = nextBeat;
      setQuestions((prev) => [...prev, { question: nextQ }]);
      setCurrentIdx((prev) => prev + 1);
      setCoachSpeaking(true);
      speakCoach(movePrompt, { voiceGender: coach.gender, voiceStyle: coach.voiceStyle });
    };
  }, [clearAutoSubmitTimer, coach.gender, coach.voiceStyle, duration, experience, interviewRoleLabel, questionRole, speakCoach, speech, typeMeta.value]);

  const submitAnswer = useCallback(() => {
    const spoken = answerRef.current.trim() || answer.trim() || speech.interimTranscript.trim();
    if (!spoken || turnInFlightRef.current) return;
    void submitCurrentAnswer(spoken);
  }, [answer, speech.interimTranscript, submitCurrentAnswer]);

  const nextQuestion = useCallback(() => {
    const nextIdx = currentIdx + 1;
    if (nextIdx >= questions.length) { setPhase("report"); return; }
    setCurrentIdx(nextIdx);
    setAnswer("");
    setIsRecording(false);
    clearAutoSubmitTimer();
    resetStream();
    // Clear the previous question's aids so nothing stale carries over.
    setAnswerSeconds(0);
    answerStartRef.current = null;
    setHint(null);
    setHintOpen(false);
    setMicroFeedback(null);
    setCoachSpeaking(true);
    speakCoach(questions[nextIdx]!.question, { voiceGender: coach.gender, voiceStyle: coach.voiceStyle });
  }, [currentIdx, questions, resetStream, speakCoach, clearAutoSubmitTimer, coach.gender, coach.voiceStyle]);

  const endEarly = useCallback(() => {
    endingRef.current = true;
    if (turnRecoveryTimerRef.current) clearTimeout(turnRecoveryTimerRef.current);
    turnRecoveryTimerRef.current = null;
    clearAutoSubmitTimer();
    speech.stop();
    synth.stop();
    stopWebcam();
    setIsRecording(false);
    setAutoListenEnabled(false);
    setPhase("report");
  }, [speech, synth, clearAutoSubmitTimer, stopWebcam]);

  // Keep a live ref to endEarly so the long-interval billing timer below is not
  // torn down every render. endEarly's deps (speech/synth) are fresh objects each
  // render and this page re-renders every second — without the ref the interval
  // would be cleared before a block ever elapses, so ticks would never fire.
  const endEarlyRef = useRef(endEarly);
  useEffect(() => { endEarlyRef.current = endEarly; }, [endEarly]);

  // Release the server-side interview meter when the interview ends (any path to
  // the report) or the user leaves mid-interview, so the "one interview per
  // account at a time" lock frees promptly and the next start isn't rejected.
  const activeUserRef = useRef(user);
  useEffect(() => { activeUserRef.current = user; }, [user]);
  useEffect(() => {
    if (phase === "report" && user) void endInterview(interviewIdRef.current ?? undefined);
  }, [phase, user]);
  useEffect(() => () => { if (activeUserRef.current) void endInterview(interviewIdRef.current ?? undefined); }, []);

  // Meter interview credits by ACTUAL usage: 1 credit per block entered, with the
  // block is charged until its full duration elapses, so leaving early costs less and a full
  // session costs at most INTERVIEW_MAX_BLOCKS credits. If the balance runs out
  // mid-interview, end gracefully to the report. Guests use free trials, not credits.
  useEffect(() => {
    if (phase !== "interview" || !user) return;
    interviewBlocksChargedRef.current = 0; // no block is charged until it completes
    const blockMs = interviewBlockSeconds(duration) * 1000;
    const chargeDueBlocks = async () => {
      if (interviewTickInFlightRef.current || !interviewMeterStartedAtRef.current) return;
      if (phaseRef.current !== "interview" || endingRef.current) return;
      interviewTickInFlightRef.current = true;
      try {
        const elapsedBlocks = Math.floor((Date.now() - interviewMeterStartedAtRef.current) / blockMs);
        while (interviewBlocksChargedRef.current < Math.min(elapsedBlocks, INTERVIEW_MAX_BLOCKS) && phaseRef.current === "interview" && !endingRef.current) {
          const nextBlock = interviewBlocksChargedRef.current + 1;
          const r = await tickInterview(nextBlock, interviewIdRef.current ?? undefined);
          if (r.ok) {
            interviewBlocksChargedRef.current = nextBlock;
          } else if (r.status === 402 || r.status === 401 || r.status === 409) {
            if (endingRef.current) return;
            if (r.status === 402) {
              toast({ title: "Credits used up", description: "Wrapping up your interview now. Top up to practise longer next time.", variant: "destructive" });
            }
            endEarlyRef.current();
            break;
          } else {
            break;
          }
        }
      } finally {
        interviewTickInFlightRef.current = false;
      }
    };
    void chargeDueBlocks();
    const id = setInterval(() => void chargeDueBlocks(), 10_000);
    const onVisible = () => { if (document.visibilityState === "visible") void chargeDueBlocks(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [phase, user, duration, toast]);

  const handleCandidatePhrase = useCallback((text: string) => {
    const chunk = text.trim();
    if (!chunk) return;
    if (endingRef.current || turnInFlightRef.current || phaseRef.current !== "interview") return;
    const next = `${answerRef.current ? `${answerRef.current} ` : ""}${chunk}`.trim();
    answerRef.current = next;
    setAnswer(next);
    clearAutoSubmitTimer();
    // Phrase finalization already waited for silenceMs VAD; submit briskly (60ms
    // debounce merges back-to-back finalized chunks without adding dead lag).
    autoSubmitRef.current = setTimeout(() => {
      autoSubmitRef.current = null;
      const latest = answerRef.current.trim();
      if (latest) void submitCurrentAnswerRef.current(latest);
    }, 60);
  }, [clearAutoSubmitTimer]);

  useEffect(() => {
    resumeInterviewListeningRef.current = () => {
      if (phaseRef.current !== "interview" || !speech.isSupported || !autoListenEnabled || endingRef.current) return;
      turnInFlightRef.current = false;
      setIsRecording(true);
      speech.blockFor(0);
      speech.startContinuous(handleCandidatePhrase);
    };
    return () => { resumeInterviewListeningRef.current = null; };
  }, [autoListenEnabled, speech, handleCandidatePhrase]);

  useEffect(() => {
    // coachSpeaking guard: don't start mic while the AI coach is speaking — prevents
    // the mic from activating between when the stream ends and when TTS actually starts.
    if (phase !== "interview" || !autoListenEnabled || !speech.isSupported || !currentQ || isStreaming || synth.isSpeaking || isRecording || coachSpeaking || coachThinking || endingRef.current) return;
    speech.blockFor(0);
    setIsRecording(true);
    // No-reply watchdog is managed by the dedicated 33 s effect below.
    speech.startContinuous(handleCandidatePhrase);
    // No clearAutoSubmitTimer in cleanup: timer must survive normal dep changes.
    // Unmount cleanup is handled by the dedicated effect above. Clearing here
    // would cancel in-flight auto-submits whenever any dep ticks (e.g. speech.status).
  }, [phase, currentQ, autoListenEnabled, speech.isSupported, speech.startContinuous, isStreaming, synth.isSpeaking, isRecording, coachSpeaking, coachThinking, handleCandidatePhrase]);

  // Interim speech means the candidate is still talking, even before the
  // browser emits a final chunk. Cancel a pending submit immediately so a
  // long answer cannot be cut off mid-sentence.
  useEffect(() => {
    if (!isRecording || coachSpeaking || coachThinking || endingRef.current) return;
    if (speech.interimTranscript.trim()) {
      if (autoSubmitRef.current) clearTimeout(autoSubmitRef.current);
      autoSubmitRef.current = null;
    } else if (answerRef.current.trim() && !autoSubmitRef.current && !turnInFlightRef.current) {
      autoSubmitRef.current = setTimeout(() => {
        autoSubmitRef.current = null;
        const latest = answerRef.current.trim();
        if (latest) void submitCurrentAnswerRef.current(latest);
      }, 300);
    }
  }, [speech.interimTranscript, isRecording, coachSpeaking, coachThinking]);

  // Auto-end interview with an ending message after 33 s if there is no reply from the user.
  useEffect(() => {
    if (noReplyRef.current) {
      clearTimeout(noReplyRef.current);
      noReplyRef.current = null;
    }
    if (
      phase !== "interview" ||
      !currentQ ||
      isStreaming ||
      synth.isSpeaking ||
      coachSpeaking ||
      endingRef.current ||
      Boolean(autoEndMessage) ||
      Boolean(answer.trim()) ||
      Boolean(speech.interimTranscript.trim())
    ) {
      return;
    }
    noReplyRef.current = setTimeout(() => {
      concludeNoReplyRef.current();
    }, NO_REPLY_AUTO_END_MS);
    return () => {
      if (noReplyRef.current) {
        clearTimeout(noReplyRef.current);
        noReplyRef.current = null;
      }
    };
  }, [phase, currentQ, isStreaming, synth.isSpeaking, coachSpeaking, autoEndMessage, answer, speech.interimTranscript]);

  // Watchdog: if isRecording is true but the recognition has silently died
  // (speech status is "idle" for 4+ seconds while nothing else is blocking),
  // reset isRecording so the auto-listen effect above retries startContinuous.
  useEffect(() => {
    if (phase !== "interview" || !autoListenEnabled) return;
    const id = setInterval(() => {
      if (
        isRecording &&
        (speech.status === "idle" || speech.status === "error") &&
        !coachSpeaking &&
        !synth.isSpeaking &&
        !isStreaming
      ) {
        setIsRecording(false); // triggers auto-listen effect to restart mic
      }
    }, 1_000);
    return () => clearInterval(id);
  }, [phase, autoListenEnabled, isRecording, speech.status, coachSpeaking, synth.isSpeaking, isStreaming]);

  // Generate detailed report when entering report phase
  useEffect(() => {
    if (phase !== "report" || report || isGeneratingReport) return;
    const answered = questions.filter(q => q.answer);
    setIsGeneratingReport(true);

    const generate = async () => {
      const transcript = answered.length > 0
        ? answered
            .map((q, i) => `Q${i + 1}: ${q.question}\nA${i + 1}: ${q.answer ?? ""}`)
            .join("\n\n")
        : "(The candidate did not provide any answer before the interview ended. Give honest, clearly labelled feedback about insufficient evidence and recommend practising a complete response.)";

      // Build the covered-competency list + JSON template for THIS interview
      // length so the model only scores what the format actually covers.
      const covered = coveredCompetencies(duration);
      const compLines = covered
        .map((c) => {
          const focus =
            c.key === "domainKnowledge"
              ? `${c.focus} — ${domainExpertise}`
              : c.focus;
          return `- "${c.key}" — ${c.label} (weight ${Math.round(c.weight * 100)}%): ${focus}`;
        })
        .join("\n");
      const compJsonKeys = covered
        .map((c) => `    "${c.key}": {"rating": 1-5 or null, "comment": "specific observed evidence or not assessed", "evidence": "verbatim candidate answer excerpt or empty string"}`)
        .join(",\n");

      const reportText = await stream(
        `You are an expert interview panellist scoring a mock interview against a structured, weighted competency scorecard.

Role: ${interviewRoleLabel}
Candidate experience level: ${experience}
Interview length: EXACTLY ${duration} minutes (${formatTime(elapsedSeconds)} used). Never mention a different interview duration.
Profile: ${buildProfileSummary()}

CALIBRATION — read carefully: ${calibrationFor(experience)}

Rate each competency on this 1-5 scale, calibrated to the experience level above:
1 = Considerable improvement, 2 = Moderate improvement, 3 = Meets expectations, 4 = Exceeds expectations, 5 = Outstanding.

Assess these competencies; omit ratings when direct evidence is insufficient:
${compLines}

Full interview transcript:
${transcript}

Return ONLY a valid JSON object with exactly these keys (no markdown, no commentary before or after):
{
  "competencies": {
${compJsonKeys}
  },
  "hiringSummary": "2-3 sentences for a recruiter: what the candidate demonstrated for this exact role, at this experience level, and the decision confidence",
  "evidenceQuality": "High | Medium | Low",
  "authenticitySignals": ["2-4 observable signals such as specific examples, ownership language, measurable detail, consistency, or thoughtful uncertainty — never call these proof of honesty"],
  "evidenceLimitations": ["1-4 important gaps, untested areas, vague claims, or transcript limitations that reduce decision confidence"],
  "followUpChecks": ["2-4 targeted questions or practical checks for a human next round"],
  "recommendedNextStep": "one concrete candidate practice action that can be completed in 5-10 minutes, with a clear method and output",
  "roleFit": "one honest sentence about this candidate for the ${interviewRoleLabel} role they interviewed for",
  "bestFitRole": "name the ONE job role or job title that best fits this candidate based on their interests, motivation, strengths and answers — it may be the same as the role they interviewed for or a different one — with a short reason, one sentence",
  "strengths": ["2-3 specific strengths observed in the transcript"],
  "concerns": ["2-3 honest concerns or red flags — use an empty array [] ONLY if there are genuinely none"],
  "nextSteps": ["3 concrete, actionable steps to improve"],
  "verdictReason": "1-2 honest sentences summarising your hiring recommendation for THIS role at THIS experience level and why"
}

Rate only competencies with direct candidate-answer evidence. Use null for untested areas. The evaluator receives text only: do not infer vocal tone, energy, confidence, body language or eye contact. Evaluate role-relevant clarity, reasoning, relevance, professionalism, problem-solving and knowledge — not accent, nationality, regional pronunciation, or minor grammar slips. A non-native or Indian accent must never reduce a score when the answer is understandable; grammar matters only when it materially obscures meaning. Be fair, specific and honest — never inflate a candidate who lacks the core functional knowledge for the role. When naming the best-fit role, weigh the candidate's stated interests, motivation and strengths (including the early getting-to-know-you answers), not only their functional depth. Use Indian and globally common hiring standards.

IMPORTANT REPORT GENUINENESS RULES: This is a transcript-based coaching simulation, not a lie detector, background check, or final hiring decision. Never claim that a candidate is honest, dishonest, genuine, deceptive, or culturally fit as a fact. "Authenticity signals" must describe observable answer behaviour only: specific examples, ownership, measurable outcomes, consistency, reflection, or appropriate uncertainty. "Evidence limitations" must name what was not demonstrated. Low evidence quality is appropriate when there are too few answers, vague answers, heavy transcription uncertainty, or a short interview. Do not convert confidence, fluency, accent, eye contact, personality style, or speaking speed into an honesty judgement. Keep hiring recommendations conditional and explain what a human panel should verify.

PROFILE AND TRANSCRIPT CONFLICTS: If the profile says Fresher but the candidate claims years of experience, report this neutrally as "profile/transcript inconsistency requiring verification." Do NOT call it misrepresentation, dishonesty, a credibility gap, or a red flag unless the transcript contains direct, repeated evidence of intentional deception — and even then recommend human verification rather than deciding guilt. Do not reduce integrity, personality, or ownership scores because of a profile-field mismatch. Score the demonstrated answer content separately from the accuracy of the stored profile.

TRANSCRIPT QUALITY AND FAIRNESS: Speech-to-text can omit words, merge phrases, or produce nonsense. Do not treat transcription artefacts, incomplete auto-captions, pauses, hesitation, accent, pronunciation, fluency, grammar, speaking speed, or nervousness as proof of poor character or lack of experience. Score communication only when the intended meaning is reasonably clear from the full answer. If meaning is uncertain, lower evidence quality and ask a follow-up question rather than inventing what the candidate meant. Do not recommend a low-skill role such as Data Entry solely because a voice transcript was unclear.

HIRING DECISION CALIBRATION: A ten-minute practice interview cannot establish that someone is "not fit at any experience level." Make the recommendation conditional on this interview and the selected role/experience benchmark. A No Hire recommendation must cite role-critical evidence and proposed verification steps, not a profile mismatch alone. Best-fit roles must be supported by stated experience or interests; if evidence is insufficient, say "not enough evidence to recommend an alternative role" instead of inventing one.`,
          `You are a senior hiring manager and ${interviewRoleLabel} domain panellist evaluating an Indian candidate against a weighted scorecard. Give human, realistic, honest feedback and rate strictly on the 1-5 scale. Judge role fit against ${interviewRoleLabel}, not against a generic job. Do not penalise Indian accents, non-native English, or minor grammar errors unless meaning is genuinely unclear. Use evidence-based hiring language suitable for India and overseas employers, and clearly separate demonstrated evidence from assumptions and follow-up checks.`,
        undefined,
        { endpoint: "/api/ai/stream?provider=quality", maxTokens: 2000, timeoutMs: 20_000 }
      );

      const parsed = parseReportJson(reportText, duration, answered.map(q => q.answer ?? "")) ?? neutralReport(duration);

      // Per-question feedback is ALWAYS fetched in a separate, focused call.
      // Keeping it out of the main report keeps that JSON small, so the overall
      // scores and competencies never get lost to truncation (the old cause of a
      // uniform-60 fallback when a long questionScores array overflowed the cap).
      {
       const fbText = await stream(
          `You are an interview coach. For each answer below, give a 2-3 sentence honest, natural, specific feedback.

${answered.map((q, i) => `Q${i + 1}: ${q.question}\nQuestion type: ${technicalRelevanceForQuestion(q.question) === "low" ? "introductory / behavioural — do not score technical knowledge" : "role or problem-solving — technical score may apply"}\nAnswer: ${q.answer ?? ""}`).join("\n\n")}

 Judge each answer against the exact question and the selected ${interviewRoleLabel} role. Explicitly check:
 - relevance: whether the answer actually addresses the question
 - alignment: whether the demonstrated content supports the selected role, not an assumed industry or unverified profile claim
 - authenticityObservation: only observable evidence behaviour such as a concrete example, ownership language, measurable detail, consistency, or appropriate uncertainty; never declare the candidate honest or dishonest
 Do not penalise an Indian or non-native accent, and do not lower grammar just for minor errors that do not obscure meaning. If transcription is unclear, say that evidence is uncertain rather than inventing meaning. For introductory, education, hobby, motivation, strengths, and background questions, set technical to null and explain that technical knowledge was not tested; never give those questions an artificial technical score. Return ONLY a valid JSON array (no markdown) with one object per question in order:
[{"evidence":"exact excerpt from this answer","score":1-10,"communication":1-10,"grammar":1-10,"confidence":1-10,"technical":1-10 or null,"relevance":"Relevant | Partly relevant | Not demonstrated","alignment":"Aligned | Partly aligned | Not demonstrated","authenticityObservation":"observable evidence only","feedback":"2-3 sentences"}]`,
          `Treat transcripts as evidence only. Anchor ratings to the question: 1–3 misses the task, 4–6 partly answers, 7–8 gives a relevant concrete example, 9–10 demonstrates sound judgment and a clear result where relevant. Assess observable wording only. Never infer personality or verify employment from a transcript.`,
          undefined,
          { endpoint: "/api/ai/stream?provider=quality", maxTokens: 2000, timeoutMs: 20_000 }
        );
        let cleaned = fbText.replace(/```json\s*/g, "").replace(/```\s*/g, "").trim();
        const firstBracket = cleaned.indexOf("[");
        const lastBracket = cleaned.lastIndexOf("]");
        if (firstBracket !== -1 && lastBracket !== -1 && lastBracket > firstBracket) {
          cleaned = cleaned.slice(firstBracket, lastBracket + 1);
        }
        try {
          const arr = JSON.parse(cleaned) as Array<Record<string, unknown>>;
          if (Array.isArray(arr) && arr.length === answered.length && arr.every((row, index) =>
            row && hasAnswerEvidence(answered[index]?.answer ?? "", row.evidence)
            && ["score", "communication", "grammar", "confidence"].every(key =>
              Number.isInteger(row[key]) && Number(row[key]) >= 1 && Number(row[key]) <= 10))) {
           parsed.questionScores = arr.map((qs, questionIndex) => ({
             // Warm-up and behavioural prompts do not test technical knowledge.
             // Enforce this locally even if the evaluator ignores the prompt.
             technical: technicalRelevanceForQuestion(answered[questionIndex]?.question ?? "") === "low"
               ? undefined
               : (typeof qs["technical"] === "number" && Number.isFinite(qs["technical"])
                 ? Math.min(10, Math.max(1, Math.round(qs["technical"])))
                 : undefined),
              score: Math.min(10, Math.max(1, Number(qs["score"]) || 5)),
              communication: Math.min(10, Math.max(1, Number(qs["communication"]) || 5)),
              grammar: Math.min(10, Math.max(1, Number(qs["grammar"]) || 5)),
              confidence: Math.min(10, Math.max(1, Number(qs["confidence"]) || 5)),
             relevance: String(qs["relevance"] || "Not assessed"),
             alignment: String(qs["alignment"] || "Not assessed"),
             authenticityObservation: String(qs["authenticityObservation"] || "No authenticity conclusion can be drawn from a transcript alone."),
             feedback: String(qs["feedback"] || "") + " · “" + String(qs.evidence).trim() + "”",
           }));
          }
        } catch { /* keep without per-question scores */ }
      }

      // Populate per-question feedback from report questionScores
      let updatedAnswered = answered;
      if (parsed.questionScores && parsed.questionScores.length > 0) {
        updatedAnswered = answered.map((q, i) => {
          const qs = parsed.questionScores![i];
          if (!qs) return q;
           return {
             ...q,
             feedback: qs.feedback,
             relevance: qs.relevance,
             alignment: qs.alignment,
             authenticityObservation: qs.authenticityObservation,
             score: qs.score,
             communication: qs.communication,
             grammar: qs.grammar,
             confidence: qs.confidence,
             technical: qs.technical,
           };
        });
        // Use index-based mapping so text-match failures don't drop feedback
        setQuestions(prev => {
          let feedbackIdx = 0;
          return prev.map(q => {
            if (!q.answer) return q;
            const updated = updatedAnswered[feedbackIdx++];
            return updated ?? q;
          });
        });
      }

      setReport(parsed);
      setIsGeneratingReport(false);
      if (Object.keys(parsed.competencies ?? {}).length === coveredCompetencies(duration).length) await saveSession(parsed, updatedAnswered);
    };

    void generate();
  }, [phase, report, isGeneratingReport, questions, interviewRoleLabel, domainExpertise, typeMeta, experience, elapsedSeconds, duration, stream, buildProfileSummary]);

  const saveSession = useCallback(async (reportData: InterviewReport, answered: QA[]) => {
    if (saved) return;
    setIsSaving(true);
    if (!interviewGamAwardedRef.current) {
      interviewGamAwardedRef.current = true;
      gam.award("interview_complete", { product: "interview-ace", score: reportData.overallScore });
      if (reportData.overallScore >= 80) {
        gam.award("interview_star", { score: reportData.overallScore, product: "interview-ace" });
      }
    }
    const durationSeconds = elapsedSeconds;
    const payload = {
      role: interviewRoleLabel,
      experienceLevel: experience,
      interviewType: roundLabel + " · " + interviewRoleLabel,
      questionsData: JSON.stringify(answered),
      overallScore: reportData.overallScore,
      durationSeconds,
      feedbackJson: JSON.stringify(reportData),
      communicationScore: reportData.communicationScore,
      grammarScore: reportData.grammarScore,
      confidenceScore: reportData.confidenceScore,
      technicalScore: reportData.technicalScore,
    };

    // Save to localStorage as fallback / offline
    try {
      const key = "edubharat_interview_sessions";
      const existing = JSON.parse(localStorage.getItem(key) || "[]") as Array<Record<string, unknown>>;
      existing.unshift({ ...payload, savedAt: new Date().toISOString(), local: true });
      localStorage.setItem(key, JSON.stringify(existing.slice(0, 50)));
    } catch { /* ignore */ }

    const base = (import.meta.env.BASE_URL ?? "/").replace(/\/$/, "");
    if (b2bToken) {
      // B2B: submit to the recruiter endpoint (works for both guests and logged-in users)
      try {
        const res = await fetch(`${base}/api/b2b/invite/${b2bToken}/complete`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ ...payload, candidateName: profile.name || undefined }),
        });
        if (!res.ok) throw new Error("B2B submit failed");
        toast({ title: "Interview submitted", description: "Your results have been shared with the company." });
      } catch {
        toast({ title: "Could not submit results", description: "Your report was saved locally.", variant: "destructive" });
      }
    } else if (user) {
      try {
        const res = await fetch(`${base}/api/sessions/interview`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error("Server save failed");
        // Account sync is intentionally silent: the report page already shows
        // the saved state, and a toast obscures the report on mobile browsers.
      } catch {
        toast({ title: "Saved locally", description: "Report saved on this device. Sign in to sync across devices.", variant: "destructive" });
      }
    }
    setSaved(true);
    setIsSaving(false);
  }, [saved, elapsedSeconds, interviewRoleLabel, experience, user, toast, gam.award]);

  const downloadReport = useCallback(() => {
    const label = typeMeta.label;
    const answered = questions.filter(q => q.answer);
    const durationMin = Math.round(elapsedSeconds / 60);
    const avgScore = avgOf(answered.map(q => q.score)) * 10;
    const lines = [
      `LEAD ONTO — INTERVIEW ACE REPORT`,
      `Coach: ${displayCoachName} (${coach.role})`,
      `Role: ${label} | Experience: ${experience} | Duration: ${durationMin} min`,
      `Date: ${new Date().toLocaleDateString("en-IN")}`,
      report ? `Total Weighted Score: ${report.weightedScore.toFixed(1)} / 5.0 (${report.overallScore}%) — ${report.recommendation}` : `Overall Score: ${avgScore}% — ${grade(avgScore).label}`,
      report ? `Result: ${Object.keys(report.competencies ?? {}).length < COMPETENCIES.length ? "Insufficient evidence" : verdictFor(report.overallScore).label}${report.verdictReason ? ` — ${report.verdictReason}` : ""}` : `Result: ${verdictFor(avgScore).label}`,
      report?.hiringSummary ? `Hiring Summary: ${report.hiringSummary}` : "",
      report?.evidenceQuality ? `Evidence Quality: ${report.evidenceQuality} (transcript-based; not a lie detector)` : "",
      report ? `Role Fit: ${report.roleFit}` : "",
      report && report.bestFitRole ? `Best-Fit Role: ${report.bestFitRole}` : "",
      ``,
      ...(report?.authenticitySignals?.length ? [
        `OBSERVABLE AUTHENTICITY SIGNALS (not proof of honesty)`,
        ...report.authenticitySignals,
        ``,
      ] : []),
      ...(report?.evidenceLimitations?.length ? [
        `EVIDENCE LIMITATIONS`,
        ...report.evidenceLimitations,
        ``,
      ] : []),
      ...(report?.followUpChecks?.length ? [
        `HUMAN FOLLOW-UP CHECKS`,
        ...report.followUpChecks,
        ``,
      ] : []),
      ...(report?.competencies ? [
        `COMPETENCY SCORECARD (rated 1-5)`,
        ...COMPETENCIES.filter(c => report.competencies![c.key]).map(c => {
          const cr = report.competencies![c.key]!;
          return `${c.label} (${Math.round(c.weight * 100)}%): ${cr.rating}/5 — ${ratingLabel(cr.rating)}${cr.comment ? ` — ${cr.comment}` : ""}`;
        }),
        ``,
      ] : []),
      `STRENGTHS`,
      ...(report ? report.strengths : []),
      ``,
      `CONCERNS / RED FLAGS`,
      ...(report ? (report.concerns.length ? report.concerns : ["None noted."]) : []),
      ``,
      `NEXT STEPS`,
      ...(report ? report.nextSteps : []),
      ``,
      `QUESTION-BY-QUESTION`,
      ...answered.map((q, i) => [
        `Q${i + 1}: ${q.question}`,
        `Your Answer: ${q.answer ?? ""}`,
        `Score: ${q.score ?? "N/A"}/10`,
         ...(q.communication !== undefined ? [
           `  Communication: ${q.communication}/10 | Grammar: ${q.grammar}/10 | Confidence: ${q.confidence}/10${
             q.technical !== undefined ? ` | Technical: ${q.technical}/10` : " | Technical: Not tested"
           }`,
         ] : []),
        `Feedback:\n${q.feedback ?? ""}`,
        "",
      ].join("\n")),
    ].join("\n");
    const blob = new Blob([lines], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `interview-${label.toLowerCase().replace(/ /g, "-")}-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }, [questions, type, experience, elapsedSeconds, typeMeta, coach, report]);

  // Track visualViewport height so mobile virtual keyboards never cover the pinned mic & input bar.
  useEffect(() => {
    if (phase !== "interview" || typeof window === "undefined") return;
    const viewport = window.visualViewport;
    if (!viewport) return;
    const syncViewport = () => {
      if (viewport.scale === 1) {
        setVisibleViewportHeight(Math.round(viewport.height));
      } else {
        setVisibleViewportHeight(null);
      }
    };
    syncViewport();
    viewport.addEventListener("resize", syncViewport);
    viewport.addEventListener("scroll", syncViewport);
    return () => {
      viewport.removeEventListener("resize", syncViewport);
      viewport.removeEventListener("scroll", syncViewport);
      setVisibleViewportHeight(null);
    };
  }, [phase]);


  // ── Setup ──────────────────────────────────────────────────────────────────
  if (phase === "setup") {
    return (
      <>
        <Navbar />
        <InterviewSetupScreen
          user={user}
          profile={profile}
          selectedRound={round}
          onSelectRound={value => {
            setRound(value);
            setManualCoach(null);
            if (["hr", "self_intro", "communication", "freshers"].includes(type)) setType(value);
          }}
          selectedType={type}
          onSelectType={(v) => {
            setType(v);
            setManualCoach(null);
          }}
          selectedExperience={experience}
          onSelectExperience={setExperience}
          selectedDuration={duration}
          onSelectDuration={setDuration}
          selectedCompanyType={companyType}
          onSelectCompanyType={setCompanyType}
          selectedDifficulty={difficulty}
          onSelectDifficulty={setDifficulty}
          selectedCoach={coach}
          coachLocked={Boolean(invitedCoach)}
          onSelectCoach={setManualCoach}
          onBegin={() => void startSession()}
          onOpenLanguageSheet={() => setShowLangSheet(true)}
          helperLanguage={helperLanguage}
          guestLeft={guestInterviewsLeft()}
          balance={balance}
          interviewTypes={INTERVIEW_TYPES}
          experienceLevels={EXPERIENCE_LEVELS}
          durations={DURATIONS}
          coaches={INTERVIEW_COACHES}
        />

        <LanguageSheet
          open={showLangSheet}
          onClose={() => setShowLangSheet(false)}
          showQuestionLangSetting={true}
          onSave={(settings) => {
            setHelperLanguage(settings.helpLang);
            updateProfile({ preferredLanguage: settings.helpLang });
          }}
        />

        {showCreditGate && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={user ? "Add credits to continue" : "Create free account to continue"}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          >
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4">
              <div className="flex items-start gap-3">
                <Sparkles className="mt-0.5 h-6 w-6 shrink-0 text-orange-600" />
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    {user ? "Out of credits" : "Your 2 free interviews are complete"}
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                    {user
                      ? "Top up from just ₹10 (₹1 = 1 credit) to continue your mock interview practice."
                      : "Create a free account in 10 seconds to unlock 20 bonus credits and keep practising."}
                  </p>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setShowCreditGate(false)}>
                  Cancel
                </Button>
                <Button asChild className="bg-orange-600 hover:bg-orange-700 text-white font-bold">
                  <Link
                    href={withAcquisition(user ? "/buy-credits?returnTo=%2Finterview-ace" : "/login?returnTo=%2Finterview-ace")}
                    onClick={() => trackFunnel("cta_clicked", { cta: user ? "buy_credits" : "sign_up_free", placement: "interview_ace_credit_gate" })}
                  >
                    {user ? "Buy Credits" : "Sign up free (20 credits)"}
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        )}

        {showActiveInterviewPrompt && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Interview already in progress"
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          >
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 h-6 w-6 shrink-0 text-red-500" />
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Interview already in progress</h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    A previous interview session is still open for this account. Close it here if that tab has already been closed.
                  </p>
                </div>
              </div>
              <div className="mt-5 flex justify-end gap-2">
                <Button variant="outline" onClick={() => setShowActiveInterviewPrompt(false)}>Keep it open</Button>
                <Button
                  variant="destructive"
                  onClick={() => {
                    void endInterview().then(() => {
                      setShowActiveInterviewPrompt(false);
                      toast({ title: "Previous interview closed", description: "You can start a new interview now." });
                    });
                  }}
                >
                  Close previous interview
                </Button>
              </div>

            </div>
          </div>
        )}
      </>
    );
  }

  // ── Report ─────────────────────────────────────────────────────────────────
  if (phase === "report") {
    const answered = questions.filter(q => q.answer);
    const avgScore = avgOf(answered.map(q => q.score)) * 10;
    const durationMin = Math.round(elapsedSeconds / 60);
    const g = grade(avgScore); // fallback styling used only when there is no AI report
    const reportConfidence = report?.evidenceQuality ?? "Medium";

    return (
      <div className="interview-workspace min-h-full container mx-auto px-3 sm:px-4 py-4 sm:py-8 max-w-4xl space-y-4 sm:space-y-6 overflow-x-hidden">
        <div className="sticky top-0 z-20 -mx-3 sm:-mx-4 px-3 sm:px-4 py-2 bg-background/95 backdrop-blur-sm flex items-center justify-between gap-3 border-b border-slate-200">
          <GuruHomeButton variant="pill" />
          <Button
            onClick={() => {
              endingRef.current = true;
              setPhase("setup");
              setQuestions([]);
              setReport(null);
              setAutoEndMessage(null);
              setSaved(false);
              interviewGamAwardedRef.current = false;
            }}
            className="w-full sm:w-auto font-bold shadow-xs min-h-[44px]"
          >
            <PlayCircle className="w-4 h-4 mr-2" />नया इंटरव्यू · New Session
          </Button>
        </div>
        {/* Hero */}
        <div className="text-center">
          <div className="flex justify-center mb-4">
            <AnimatedAvatar plainBackground name={displayCoachName} subtitle={coach.role} isSpeaking={synth.isSpeaking} gender={coach.gender} size="lg" imageSrc={coach.imageSrc} />
          </div>
          <h1 className="text-3xl sm:text-4xl font-display font-bold text-secondary mt-2 mb-3">Interview Complete!</h1>
          {autoEndMessage && (
            <div className="mx-auto mb-4 max-w-xl rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
              {autoEndMessage}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              const weakest = answered
                .slice()
                .sort((a, b) => (a.score ?? 10) - (b.score ?? 10))
                .slice(0, 3)
                .map(q => q.question);
              try {
                sessionStorage.setItem("sprint-seed", JSON.stringify({
                  role: type,
                  roleLabel: typeMeta.label.split(" · ")[0],
                  level: experience,
                  questions: weakest,
                }));
              } catch { /* sprint still works without the seed */ }
              setLocation("/interview-ace/sprint");
            }}
            className="mx-auto mb-4 flex min-h-[48px] w-full max-w-md items-center justify-center gap-2 rounded-2xl border-2 border-orange-200 bg-orange-50 px-4 text-sm font-extrabold text-orange-700 active:scale-[.99]"
          >
            <span>⚡ कमज़ोर जवाब? 6-Minute Sprint में दोबारा अभ्यास करें</span>
          </button>

          {report ? (
            <>
              {(() => {
                const style = RECOMMENDATION_STYLES[report.recommendation];
                return (
                  <div className={`w-full max-w-md justify-center inline-flex items-center gap-3 sm:gap-4 px-3 sm:px-6 py-4 rounded-2xl border-2 ${style.badge}`}>
                    <div className="text-left leading-none">
                      <span className={`text-4xl sm:text-5xl font-extrabold ${style.text}`}>{Object.keys(report.competencies ?? {}).length ? report.weightedScore.toFixed(1) : "N/A"}</span>
                      <span className={`text-lg sm:text-xl font-bold ${style.text}`}> / 5.0</span>
                    </div>
                    <div className="text-left border-l-2 pl-4">
                      <div className={`text-[10px] font-bold uppercase tracking-wider ${style.text}`}>Recommendation</div>
                      <div className={`text-base sm:text-lg font-extrabold break-words ${style.text}`}>{report.recommendation}</div>
                      <div className={`text-xs font-semibold ${style.text} opacity-80`}>{report.overallScore}% overall</div>
                    </div>
                  </div>
                );
              })()}
              {(() => {
                const v = Object.keys(report.competencies ?? {}).length < COMPETENCIES.length ? {label: "Insufficient evidence", selected: false} : verdictFor(report.overallScore);
                return (
                  <div className="mt-4">
                    <div className={`max-w-full inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-full font-bold text-sm border-2 ${v.selected ? "bg-green-100 text-green-800 border-green-300" : "bg-red-100 text-red-800 border-red-300"}`}>
                      {v.selected ? <CheckCircle2 className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
                      Result: {v.label}
                    </div>
                    {report.verdictReason && (
                      <p className="text-sm text-muted-foreground mt-2 max-w-xl mx-auto">{report.verdictReason}</p>
                    )}
                    {report.roleFit && (
                      <p className="text-sm text-secondary mt-2 max-w-xl mx-auto italic">{report.roleFit}</p>
                    )}
                    {report.bestFitRole && (
                      <p className="text-sm text-secondary mt-2 max-w-xl mx-auto">
                        <span className="font-semibold">Best-fit role:</span> {report.bestFitRole}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground mt-3 max-w-xl mx-auto">
                      Practice simulation only. Camera is a local self-preview: check lighting and framing yourself. Video, vocal confidence and personality traits are not automatically scored. Untested competencies are excluded.
                    </p>
                  </div>
                );
              })()}
            </>
          ) : (
            <div className={`inline-flex items-center gap-3 px-6 py-3 rounded-2xl border-2 ${g.bg}`}>
              <span className={`text-5xl font-extrabold ${g.color}`}>{avgScore}</span>
              <div className="text-left">
                <div className={`text-xs font-bold uppercase tracking-wider ${g.color}`}>Overall Score</div>
                <div className={`text-lg font-bold ${g.color}`}>{g.label}</div>
              </div>
            </div>
          )}

          <p className="text-muted-foreground mt-3 text-sm">
            {typeMeta.icon} {typeMeta.label} · {experience} · {answered.length} questions · {durationMin} min · with {displayCoachName}
          </p>
        </div>

        {isGeneratingReport && !report && (
          <div className="text-center py-8">
            <AiWaveIndicator size="lg" className="text-primary mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">Generating your detailed interview report...</p>
          </div>
        )}

        {report && (
          <>
            <Card className="border-emerald-200 bg-emerald-50/70 shadow-sm">
              <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:justify-between">
                <div>
                  <p className="text-sm font-bold text-emerald-900">Completed evidence rewarded</p>
                  <p className="text-xs text-emerald-800">
                    {answered.length} completed {answered.length === 1 ? "answer" : "answers"} · +{answered.length * XP_VALUES.message} XP, report completed · +{XP_VALUES.interview_complete} XP
                    {report.overallScore >= 80 ? `, score milestone · +${XP_VALUES.interview_star} XP` : ""}
                  </p>
                </div>
                <Badge className="w-fit bg-emerald-700 text-white hover:bg-emerald-700">
                  <Star className="w-3 h-3 mr-1" />Evidence, not taps
                </Badge>
              </CardContent>
            </Card>

            <Card className="border-primary/20 bg-primary/[0.03] shadow-sm">
              <CardHeader className="pb-2 pt-5 px-5">
                <CardTitle className="text-base flex items-center gap-2">
                  <Target className="w-4 h-4 text-primary" />
                  Hiring panel summary
                </CardTitle>
                <p className="text-xs text-muted-foreground mt-1">
                  Evidence-based guidance for the selected {interviewRoleLabel} role at {experience} level
                </p>
              </CardHeader>
              <CardContent className="px-5 pb-5 space-y-3">
                <p className="text-sm leading-relaxed text-secondary">
                  {report.hiringSummary || report.verdictReason || "The report is based only on the answers captured in this practice interview."}
                </p>
                <div className="rounded-xl border border-primary/20 bg-background p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-primary mb-1">Your next practice — do this once</p>
                  <p className="text-sm font-semibold text-secondary">{nextPracticeActionFor(report, interviewRoleLabel)}</p>
                </div>
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
              <Card className="border shadow-sm">
                <CardHeader className="pb-2 pt-4 px-4 sm:px-5">
                  <CardTitle className="text-base flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-green-600" />
                    Evidence & authenticity signals
                    <Badge variant="secondary" className="ml-auto text-[10px]">
                      {report.evidenceQuality ?? "Medium"} evidence
                    </Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 sm:px-5 pb-5">
                  <p className="text-xs text-muted-foreground mb-2">
                    Observable answer behaviour only — this is not a lie detector or background check.
                  </p>
                  <div className="mb-3 rounded-lg border bg-muted/30 px-3 py-2">
                    <p className="text-xs font-bold text-secondary">Assessment confidence: {reportConfidence}</p>
                    <p className="text-[11px] text-muted-foreground">
                      Based on {answered.length} captured {answered.length === 1 ? "answer" : "answers"} and the limits listed here. This describes transcript coverage, not verified accuracy or hiring likelihood.
                    </p>
                  </div>
                  <ul className="space-y-2">
                    {(report.authenticitySignals?.length ? report.authenticitySignals : ["Review specific examples and measurable outcomes in a human interview."]).map((item, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-secondary">
                        <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0 mt-0.5" />{item}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
              <Card className="border shadow-sm">
                <CardHeader className="pb-2 pt-4 px-4 sm:px-5">
                  <CardTitle className="text-base flex items-center gap-2 text-orange-700">
                    <AlertCircle className="w-4 h-4" />
                    Gaps & decision limits
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 sm:px-5 pb-5">
                  <ul className="space-y-2">
                    {(report.evidenceLimitations?.length ? report.evidenceLimitations : ["A practice transcript cannot verify employment history, references, qualifications, or real-world performance."]).map((item, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-secondary">
                        <AlertCircle className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />{item}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </div>

            {!!report.followUpChecks?.length && (
              <Card className="border shadow-sm">
                <CardHeader className="pb-2 pt-4 px-4 sm:px-5">
                  <CardTitle className="text-base flex items-center gap-2">
                    <MessageCircle className="w-4 h-4 text-primary" />
                    Human follow-up checks
                  </CardTitle>
                  <p className="text-xs text-muted-foreground mt-1">
                    Use these checks in the next round before making a hiring decision.
                  </p>
                </CardHeader>
                <CardContent className="px-4 sm:px-5 pb-5">
                  <ol className="space-y-2 list-decimal list-inside text-sm text-secondary">
                    {report.followUpChecks.map((item, i) => <li key={i}>{item}</li>)}
                  </ol>
                </CardContent>
              </Card>
            )}

            {report.competencies && (
              <Card className="border shadow-sm">
                <CardHeader className="pb-2 pt-5 px-5">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Target className="w-4 h-4 text-primary" />
                    Competency Scorecard
                  </CardTitle>
                  <p className="text-xs text-muted-foreground mt-1">
                    Rated 1–5 · weighted to a {report.weightedScore.toFixed(1)} / 5.0 total for this {durationMin}-min interview
                  </p>
                </CardHeader>
                <CardContent className="px-5 pb-5 space-y-4">
                  {COMPETENCIES.filter(c => report.competencies![c.key]).map(c => {
                    const cr = report.competencies![c.key]!;
                    return (
                      <div key={c.key}>
                        <div className="flex items-center justify-between mb-1.5 gap-3">
                          <span className="text-sm font-bold text-secondary">
                            {c.label}
                            <span className="text-xs font-medium text-muted-foreground ml-1.5">{Math.round(c.weight * 100)}%</span>
                          </span>
                          <span className="text-xs font-bold text-secondary whitespace-nowrap">{cr.rating}/5 · {ratingLabel(cr.rating)}</span>
                        </div>
                        <div className="flex gap-1">
                          {[1, 2, 3, 4, 5].map(n => (
                            <div key={n} className={`h-2 flex-1 rounded-full ${n <= cr.rating ? "bg-primary" : "bg-muted"}`} />
                          ))}
                        </div>
                        {cr.comment && <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">{cr.comment}</p>}
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <Card className="border shadow-sm">
                <CardHeader className="pb-2 pt-4 sm:pt-5 px-4 sm:px-5">
                  <CardTitle className="text-base flex items-center gap-2 text-green-700">
                    <Star className="w-4 h-4" />Strengths
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 sm:px-5 pb-5">
                  <ul className="space-y-2">
                    {report.strengths.map((s, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-secondary">
                        <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0 mt-0.5" />{s}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
              <Card className="border shadow-sm">
                <CardHeader className="pb-2 pt-4 sm:pt-5 px-4 sm:px-5">
                  <CardTitle className="text-base flex items-center gap-2 text-orange-700">
                    <AlertCircle className="w-4 h-4" />Concerns / Red Flags
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 sm:px-5 pb-5">
                  {report.concerns.length > 0 ? (
                    <ul className="space-y-2">
                      {report.concerns.map((s, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm text-secondary">
                          <AlertCircle className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />{s}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-muted-foreground">No significant concerns noted — a clean interview.</p>
                  )}
                </CardContent>
              </Card>
            </div>

            <Card className="border shadow-sm">
              <CardHeader className="pb-2 pt-4 sm:pt-5 px-4 sm:px-5">
                <CardTitle className="text-base flex items-center gap-2">
                  <Brain className="w-4 h-4 text-primary" />Personalised Learning Plan
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4 sm:px-5 pb-5">
                <ol className="space-y-2 list-decimal list-inside text-sm text-secondary">
                  {report.nextSteps.map((s, i) => <li key={i}>{s}</li>)}
                </ol>
              </CardContent>
            </Card>
          </>
        )}

        {!report && !isGeneratingReport && (
          <Card className="border shadow-sm">
            <CardContent className="p-5 text-center">
              <p className="text-sm text-muted-foreground">Could not generate a detailed report. Per-question feedback is still available below.</p>
            </CardContent>
          </Card>
        )}

        {/* Per-question review */}
        <div className="space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Question-by-Question</h2>
            {answered.map((q, i) => <QuestionReview key={i} q={q} idx={i} coachName={displayCoachName} hasReport={!!report} />)}
        </div>

        {/* Connected Next Steps Funnel */}
        <Card className="border border-orange-200 bg-orange-50/40 shadow-xs">
          <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-orange-800">अगला कदम · Next Recommended Steps</p>
              <p className="text-xs text-slate-600 mt-0.5">Strengthen your English fluency, explore matched vacancies, or track your scores.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/english-guru/app">
                <Button size="sm" variant="outline" className="text-xs font-bold bg-white">Practise English</Button>
              </Link>
              <Link href={`/rozgar-samachar?q=${encodeURIComponent(spokenInterviewRoleLabel)}`}>
                <Button size="sm" className="text-xs font-bold bg-[#F97316] hover:bg-[#C2410C]">See Matched Jobs →</Button>
              </Link>
            </div>
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="flex gap-2 sm:gap-3 justify-center flex-wrap pb-6">
          <Button className="w-full sm:w-auto" variant="outline" onClick={downloadReport}>
            <Download className="w-4 h-4 mr-2" />Download Report
          </Button>
          <Button
            className="w-full sm:w-auto"
            variant={saved ? "secondary" : "default"}
            onClick={() => report && saveSession(report, answered)}
            disabled={isSaving || saved || !report}
          >
            {isSaving ? <AiPulseDots size="sm" className="mr-2" /> : saved ? <CheckCircle2 className="w-4 h-4 mr-2" /> : <Save className="w-4 h-4 mr-2" />}
            {saved ? "Saved" : isSaving ? "Saving..." : "Save Report"}
          </Button>
        </div>
        {gam.celebration && (
          <CelebrationOverlay
            title={gam.celebration.title}
            subtitle={gam.celebration.subtitle}
            onDismiss={gam.dismissCelebration}
          />
        )}
      </div>
    );
  }

  // ── Answer Feedback Mode (Canvas Board 12) ───────────────────────────────
  if (phase === "interview" && showFeedbackModal && microFeedback) {
    const answeredQ = questions[microFeedback.index] || currentQ;
    return (
      <InterviewFeedbackScreen
        coachPortrait={synth.isSpeaking && <AnimatedAvatar plainBackground name={displayCoachName} subtitle={coach.role}
          isSpeaking gender={coach.gender} size="md" imageSrc={coach.imageSrc} />}
        questionNumber={(microFeedback.index ?? currentIdx) + 1}
        totalQuestions={Math.max(questions.length, (microFeedback.index ?? currentIdx) + 1)}
        questionText={answeredQ?.question || "Interview Question"}
        userAnswer={answeredQ?.answer || answer || "Your answer"}
        scores={{
          relevance: microFeedback.relevance,
          accuracy: microFeedback.accuracy,
          clarity: microFeedback.clarity,
          confidence: microFeedback.confidence,
        }}
        mistakes={microFeedback.mistakes}
        improvedAnswer={microFeedback.improvedAnswer}
        hindiExplanation={microFeedback.hindiExplanation}
        practicalTip={microFeedback.practicalTip}
        onSpeakAgain={() => {
          setShowFeedbackModal(false);
          setMicroFeedback(null);
          setAnswer("");
          setIsRecording(true);
        }}
        onNextQuestion={() => {
          setShowFeedbackModal(false);
          setMicroFeedback(null);
          nextQuestion();
        }}
        onListenSample={(txt) => {
          speakCoach(txt, { voiceGender: coach.gender, voiceStyle: coach.voiceStyle });
        }}
      />
    );
  }

  // ── Interview — Video Call Mode ────────────────────────────────────────────
  const micVisualState: "speaking" | "processing" | "listening" | "idle" =
    synth.isSpeaking || coachSpeaking
      ? "speaking"
      : speech.status === "processing" || isStreaming || coachThinking
        ? "processing"
        : isRecording
          ? "listening"
          : "idle";

  return (
    <div
      data-testid="interview-shell"
      className={`fixed inset-x-0 top-0 bg-white text-slate-900 flex flex-col overflow-hidden z-[9999] ${landscapeMode ? "interview-landscape" : ""}`}
      style={{ height: visibleViewportHeight ? `${visibleViewportHeight}px` : "100dvh" }}
    >
      <Navbar />
      {/* ── Compact Top HUD (minimized vertical footprint on mobile) ──────── */}
      <header className="shrink-0 flex items-center justify-between px-2.5 sm:px-4 py-1 sm:py-2 bg-white border-b border-slate-200 shadow-2xs z-10 gap-2">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
          <GuruHomeButton
            variant="pill"
            isDirty={questions.length > 0}
            className="shrink-0 min-h-8 sm:min-h-10 px-2"
            onLeave={() => {
              endingRef.current = true;
              speech.stop();
              synth.stop();
            }}
          />
          <span className="text-slate-800 text-xs sm:text-sm font-bold truncate min-w-0">{displayCoachName}</span>
          <span className="text-slate-500 text-xs truncate hidden md:inline">
            · {typeMeta.icon} {typeMeta.label} · {experience}
          </span>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowLangSheet(true)}
            className="inline-flex items-center gap-1 rounded-full border border-orange-200 bg-orange-50/70 px-2.5 py-1 text-xs font-bold text-orange-900 hover:bg-orange-100 min-h-8 sm:min-h-9 shrink-0"
            aria-label="Choose helper language"
          >
            <Globe className="h-3.5 w-3.5 text-orange-600 shrink-0" />
            <span className="hidden sm:inline">Helper:</span>
            <span className="max-w-20 truncate">{helperLanguage}</span>
          </button>
          <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-orange-100 text-orange-900 border border-orange-200 shrink-0">
            ब्लॉक {Math.min(5, Math.floor(elapsedSeconds / interviewBlockSeconds(duration)) + 1)}/5
          </span>
          <div className="flex items-center gap-1 text-slate-700 text-xs sm:text-sm font-bold shrink-0 whitespace-nowrap">
            <Timer className="w-3.5 h-3.5 text-orange-500 shrink-0" />
            <span className={elapsedSeconds >= duration * 60 - 30 ? "text-red-500 font-extrabold" : ""}>
              {formatTime(elapsedSeconds)}<span className="hidden sm:inline"> / {duration}:00</span>
            </span>
          </div>
          <button
            type="button"
            onClick={() => void toggleLandscapeMode()}
            className="hidden sm:inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100 min-h-9 shrink-0"
            aria-label={landscapeMode ? "Switch to portrait view" : "Switch to landscape view"}
          >
            <RotateCw className="h-3.5 w-3.5" />
            <span className="hidden md:inline">{landscapeMode ? "Portrait" : "Landscape"}</span>
          </button>
        </div>
      </header>

      {/* ── Thin Progress Line + Desktop Status Strip (collapsed on mobile) ── */}
      <div className="shrink-0 h-0.5 bg-orange-100 z-10">
        <div
          className={`h-full transition-all ${elapsedSeconds >= duration * 60 - 30 ? "bg-red-500" : "bg-primary"}`}
          style={{ width: `${Math.min(100, (elapsedSeconds / (duration * 60)) * 100)}%` }}
        />
      </div>
      <div className="hidden sm:flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-1 text-xs z-10">
        <div className="flex items-center gap-1.5 min-w-0">
          <Target className="w-3.5 h-3.5 text-primary shrink-0" />
          <span className="font-bold text-slate-700 truncate">Progress {interviewProgress}%</span>
        </div>
        <div className="flex items-center gap-1 text-emerald-700 shrink-0" aria-live="polite">
          <Flame className="w-3.5 h-3.5 shrink-0" />
          <span className="font-bold">+{completedAnswerRewards * XP_VALUES.message} XP</span>
          <span className="font-semibold text-slate-500">· {completedAnswerRewards} answered</span>
        </div>
      </div>

      {/* ── Compact Interviewer Stage (keeps >=60% viewport for conversation on mobile) ── */}
      <div className="shrink-0 px-2 sm:px-4 pt-1.5 sm:pt-2">
        <div className="relative mx-auto max-w-4xl h-[168px] sm:h-[180px] rounded-2xl bg-white overflow-hidden">
          {/* Candidate camera — compact PiP */}
          <div
            className={`absolute right-1.5 sm:right-3 bottom-1.5 sm:bottom-2 z-20 rounded-xl bg-slate-900 border border-slate-300 shadow-md overflow-hidden transition-[width,height] duration-200 ${
              candidateVideoExpanded
                ? "w-[176px] max-w-[48%] h-[128px] sm:max-w-none sm:w-[200px] sm:h-[132px]"
                : "w-[148px] max-w-[48%] h-[128px] sm:max-w-none sm:w-[128px] sm:h-[128px]"
            }`}
          >
            {cameraOn ? (
              <video
                ref={webcamRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-contain bg-black"
                style={{ transform: "scaleX(-1)" }}
                onLoadedMetadata={e => { (e.target as HTMLVideoElement).play().catch(() => {}); }}
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center gap-0.5 text-slate-400 px-1">
                <VideoOff className="w-4 h-4 sm:w-6 sm:h-6 text-slate-400" />
                <span className="text-[9px] sm:text-xs text-slate-400 leading-tight">{cameraError ? "No cam" : "Cam off"}</span>
              </div>
            )}
            <button
              type="button"
              className="absolute top-1 right-1 z-10 inline-flex items-center bg-black/65 text-white text-[9px] font-semibold px-1.5 py-0.5 rounded-full hover:bg-black/80"
              onClick={cameraOn ? stopWebcam : () => void startWebcam()}
              title={cameraOn ? "Turn off camera" : "Enable camera (optional)"}
            >
              {cameraOn ? "Off" : "Cam"}
            </button>
            <button
              type="button"
              className="hidden sm:flex absolute top-1 left-1 z-10 rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
              onClick={() => setCandidateVideoExpanded(value => !value)}
              title={candidateVideoExpanded ? "Minimize candidate video" : "Enlarge candidate video"}
              aria-label={candidateVideoExpanded ? "Minimize candidate video" : "Enlarge candidate video"}
            >
              {candidateVideoExpanded ? <Minimize2 className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
            </button>
          </div>

          {/* Interviewer and stage share the same solid white background. */}
          <div className="absolute left-1.5 sm:left-1/2 top-1.5 sm:top-2 bottom-1.5 sm:bottom-2 right-[calc(min(148px,48%)+12px)] sm:right-auto z-10 sm:w-[54%] sm:-translate-x-1/2 rounded-xl bg-white flex flex-col items-center justify-center gap-0 sm:gap-1 px-0 sm:p-2 overflow-hidden">
            <button
              type="button"
              className={`shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 appearance-none border-0 bg-white p-0 ${synth.isSpeaking ? "cursor-pointer" : "cursor-default"}`}
              onClick={synth.isSpeaking ? interruptCoach : undefined}
              aria-label={synth.isSpeaking ? "Tap to interrupt and respond" : undefined}
              disabled={!synth.isSpeaking}
            >
              <AnimatedAvatar
                plainBackground
                listenerLevel={isRecording ? speech.audioLevel : undefined}
                name={displayCoachName}
                subtitle={coach.role}
                isSpeaking={synth.isSpeaking}
                isThinking={isStreaming || coachThinking}
                gender={coach.gender}
                size="lg"
                imageSrc={coach.imageSrc}
                hideCaption
              />
            </button>

            <div className="min-w-0 max-w-full flex flex-col items-center">
              <div className="flex items-center gap-1.5">
                <p className="text-slate-900 text-xs sm:text-sm font-bold truncate">{displayCoachName}</p>
                {(synth.isSpeaking || coachSpeaking) && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-orange-600 px-1.5 py-0.5 text-[9px] font-bold text-white animate-pulse">
                    <Volume2 className="h-2.5 w-2.5" /> Speaking
                  </span>
                )}
                {(isStreaming || coachThinking) && !synth.isSpeaking && (
                  <span className="text-amber-700 text-[10px] font-semibold animate-pulse">Thinking…</span>
                )}
              </div>
              {synth.isSpeaking && (
                <button
                  type="button"
                  onClick={interruptCoach}
                  className="text-left sm:text-center text-[10px] text-slate-600 hover:text-slate-900 underline underline-offset-2"
                >
                  Tap to interrupt
                </button>
              )}
              {!synth.isSpeaking && !isStreaming && !coachThinking && (
                <p className="text-[11px] text-slate-600 truncate hidden sm:block">{coach.role}</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Active question remains in view regardless of transcript or feedback scrolling. */}
      <section key={currentIdx} data-testid="interview-active-question" aria-label="Current interview question" className="shrink-0 bg-white px-2.5 sm:px-6 pt-1">
        <div className="mx-auto max-w-4xl">
            {questions.slice(currentIdx, currentIdx + 1).map((q) => {
              const idx = currentIdx;
              const isLatest = idx === currentIdx;
              return (
                <div key={idx} className="space-y-2.5">
                  {/* Interviewer Question Bubble */}
                  <div className="flex justify-start">
                    <div className="w-full sm:max-w-[88%] rounded-2xl border border-slate-200 bg-white px-3 py-2 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          {displayCoachName} · Question {idx + 1}
                        </span>
                        {isLatest && isRecording && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                              answerSeconds < 45
                                ? "bg-amber-50 text-amber-700"
                                : answerSeconds <= 90
                                  ? "bg-green-50 text-green-700"
                                  : "bg-orange-50 text-orange-700"
                            }`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${answerSeconds >= 45 && answerSeconds <= 90 ? "bg-green-500" : "bg-amber-500"} animate-pulse`} />
                            {answerSeconds}s
                          </span>
                        )}
                      </div>

                      <p className="text-slate-900 text-sm sm:text-[17px] font-semibold leading-snug">
                        {q.question}
                      </p>

                      {isLatest && (
                        <>
                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                            <button
                              type="button"
                              className="inline-flex min-h-7 items-center gap-1 rounded-full bg-slate-100 hover:bg-slate-200 px-3 py-1 text-xs font-semibold text-primary"
                              onClick={() => speakCoach(q.question, { voiceGender: coach.gender, voiceStyle: coach.voiceStyle, pitch: coach.gender === "male" ? 0.88 : 1.08 })}
                            >
                              <Volume2 className="w-3.5 h-3.5" /> Repeat
                            </button>
                            <button
                              type="button"
                              className="inline-flex min-h-7 items-center gap-1 rounded-full bg-blue-50 hover:bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-700"
                              onClick={() => void handleTranslateQuestion(q.question)}
                              disabled={translatingQuestion}
                              aria-expanded={Boolean(questionTranslation)}
                            >
                              <Globe className="w-3.5 h-3.5" />
                              {translatingQuestion ? "अनुवाद…" : questionTranslation ? "छुपाएं" : `${helperLanguage} में समझें`}
                            </button>
                            <button
                              type="button"
                              className="inline-flex min-h-7 items-center gap-1 rounded-full bg-amber-50 hover:bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800"
                              onClick={() => void openHint()}
                              aria-expanded={hintOpen}
                            >
                              <Lightbulb className="w-3.5 h-3.5" /> Hint
                            </button>
                          </div>

                          {questionTranslation && (
                            <div className="rounded-xl border border-blue-200 bg-blue-50/80 p-3 text-left text-blue-950">
                              <p className="text-[11px] font-bold text-blue-800 flex items-center gap-1 mb-1">
                                <Globe className="w-3 h-3" />
                                <span>{helperLanguage} में प्रश्न का सरल अर्थ:</span>
                              </p>
                              <p className="text-sm leading-relaxed">{questionTranslation}</p>
                            </div>
                          )}

                          {hintOpen && (
                            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-left">
                              {hintLoading && !hint ? (
                                <p className="text-xs text-amber-800 animate-pulse">Preparing a hint…</p>
                              ) : hint ? (
                                <div className="space-y-1.5">
                                  <p className="text-[10px] font-extrabold uppercase tracking-wide text-amber-800">
                                    STAR · {hint.cues.join(" → ")}
                                  </p>
                                  <ul className="list-disc space-y-0.5 pl-4 text-xs text-amber-950">
                                    {hint.points.map((pt, i) => <li key={i}>{pt}</li>)}
                                  </ul>
                                  {hint.starters.length > 0 && (
                                    <div className="flex flex-wrap gap-1 pt-0.5">
                                      {hint.starters.map((s, i) => (
                                        <button
                                          key={i}
                                          type="button"
                                          onClick={() => {
                                            answerRef.current = answerRef.current ? `${answerRef.current} ${s}` : s;
                                            setAnswer(answerRef.current);
                                            answerTextareaRef.current?.focus();
                                          }}
                                          className="rounded-full border border-amber-300 bg-white px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                                        >
                                          {s}
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              ) : null}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>


                </div>
              );
            })}


        </div>
      </section>
      {/* No chat history in live interview. Answers remain in the input and internal assessment record. */}
      <div className="flex-1 min-h-0 overflow-y-auto bg-white px-3" aria-live="polite">
        {autoEndMessage && <p className="mx-auto max-w-4xl py-2 text-sm font-semibold text-slate-700">{autoEndMessage}</p>}
        {(isStreaming || coachThinking) && !synth.isSpeaking && <p className="mx-auto max-w-4xl py-2 text-xs text-slate-500">{displayCoachName} is preparing the next question…</p>}
      </div>

      {/* ── Pinned Bottom Mic + Input & Action Bar (never scrolls away) ────── */}
      <div
        data-testid="interview-bottom-bar"
        className="shrink-0 sticky bottom-0 z-20 bg-white border-t border-slate-200 px-2.5 sm:px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] space-y-1.5 shadow-[0_-4px_16px_rgba(15,23,42,0.06)]"
      >
        {/* Assessment feedback is reserved for the final report. */}
        {/* Primary Thumb-Friendly Mic (56x56px) + Input + Send + End */}
        <div className="mx-auto max-w-4xl flex items-end gap-2">
          <button
            type="button"
            data-testid="interview-mic-btn"
            onClick={() => {
              if (micVisualState === "speaking") {
                interruptCoach();
              } else if (isRecording && speech.status !== "processing") {
                speech.finishCurrentSpeech();
              } else if (micVisualState !== "processing") {
                // A tap on an idle microphone always STARTS listening, never disables auto-mic.
                speech.blockFor(0);
                setAutoListenEnabled(true);
                setIsRecording(false);
              }
            }}
            disabled={!speech.isSupported && micVisualState !== "speaking"}
            aria-label={
              micVisualState === "speaking"
                ? "Interviewer speaking — tap to interrupt"
                : micVisualState === "processing"
                  ? "Processing your answer"
                  : micVisualState === "listening"
                    ? "Listening — tap to send speech"
                    : "Tap microphone to speak"
            }
            data-mic-state={micVisualState}
            className={`relative h-14 w-14 min-w-[56px] min-h-[56px] shrink-0 rounded-full flex items-center justify-center text-white shadow-md transition-all active:scale-95 disabled:opacity-50 ${
              micVisualState === "listening"
                ? "bg-emerald-600 ring-4 ring-emerald-200"
                : micVisualState === "processing"
                  ? "bg-amber-600 ring-4 ring-amber-200"
                  : micVisualState === "speaking"
                    ? "bg-blue-600 ring-4 ring-blue-200 animate-pulse"
                    : "bg-orange-600 hover:bg-orange-700"
            }`}
          >
            {micVisualState === "processing" ? (
              <AiWaveIndicator size="md" className="text-white" />
            ) : micVisualState === "speaking" ? (
              <Volume2 className="h-6 w-6" />
            ) : (
              <Mic className="h-6 w-6" />
            )}
            {micVisualState === "listening" && (
              <span
                aria-hidden="true"
                className="absolute inset-0 rounded-full border-2 border-emerald-400 animate-ping opacity-40"
              />
            )}
          </button>

          <Textarea
            ref={answerTextareaRef}
            placeholder="Speak or type your answer…"
            className={`min-h-[48px] max-h-[84px] flex-1 min-w-0 text-base sm:text-sm resize-none bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-400 focus-visible:ring-primary ${
              isRecording ? "border-emerald-500/60" : ""
            }`}
            value={speech.interimTranscript ? `${answer} ${speech.interimTranscript}`.trimStart() : answer}
            onChange={e => {
              const next = e.target.value;
              answerRef.current = next;
              setAnswer(next);
            }}
          />

          <Button
            type="button"
            size="sm"
            className="h-12 min-w-[48px] px-3 sm:px-4 font-bold bg-[#EA580C] hover:bg-[#C2410C] text-white disabled:bg-slate-200 disabled:text-slate-600 disabled:opacity-100 shrink-0 rounded-xl"
            disabled={!(answer.trim() || speech.interimTranscript.trim()) || isStreaming || coachSpeaking || coachThinking}
            onClick={submitAnswer}
            aria-label="Submit answer"
          >
            {isStreaming ? <AiPulseDots size="sm" className="text-white" /> : <><Send className="w-4 h-4 sm:mr-1" /><span className="hidden sm:inline">Done</span></>}
          </Button>

          <button
            type="button"
            onClick={endEarly}
            className="h-12 w-12 min-w-[48px] rounded-full bg-red-600 hover:bg-red-700 active:scale-95 flex items-center justify-center shadow-md transition-all shrink-0"
            title="End Interview"
            aria-label="End Interview"
          >
            <PhoneOff className="w-4 h-4 text-white" />
          </button>
        </div>

        {/* Compact Mic State + Waveform + Auto-Mic Pill Row */}
        <div className="mx-auto max-w-4xl flex items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-2 min-w-0">
            <span className={`font-bold truncate ${
              micVisualState === "listening"
                ? "text-emerald-700"
                : micVisualState === "processing"
                  ? "text-amber-700"
                  : micVisualState === "speaking"
                    ? "text-blue-700"
                    : "text-slate-500"
            }`}>
              {micVisualState === "listening"
                ? "सुन रहे हैं · Listening (tap mic to send)"
                : micVisualState === "processing"
                  ? "समझ रहे हैं… · Processing"
                  : micVisualState === "speaking"
                    ? `${displayCoachName} speaking · tap mic to interrupt`
                    : "Mic idle · tap mic or type"}
            </span>
            {(micVisualState === "listening" || micVisualState === "speaking") && (
              <span className="flex items-center gap-0.5 h-3.5 shrink-0" aria-hidden="true">
                {[0.5, 0.85, 1, 0.7, 0.9].map((mult, idx) => (
                  <span
                    key={idx}
                    className={`w-1 rounded-full transition-all duration-75 ${micVisualState === "listening" ? "bg-emerald-500" : "bg-blue-500"}`}
                    style={{ height: `${Math.max(25, Math.round(Math.max(0.18, speech.audioLevel) * mult * 100))}%` }}
                  />
                ))}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {speech.error && (
              <button
                type="button"
                onClick={async () => {
                  const ok = await speech.prepareMicrophone();
                  if (!ok) {
                    toast({
                      title: "Microphone unavailable",
                      description: "Allow microphone access in browser settings or type below.",
                      variant: "destructive",
                    });
                    return;
                  }
                  speech.reset();
                  setAutoListenEnabled(true);
                  setIsRecording(false);
                }}
                className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800"
              >
                Retry mic
              </button>
            )}
            <button
              type="button"
              onClick={toggleRecording}
              aria-pressed={autoListenEnabled}
              disabled={!speech.isSupported}
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                autoListenEnabled
                  ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                  : "border-slate-200 bg-slate-50 text-slate-600"
              }`}
            >
              Auto-mic: {autoListenEnabled ? "ON" : "OFF"}
            </button>
          </div>
        </div>
      </div>

      {gam.celebration && (
        <CelebrationOverlay
          title={gam.celebration.title}
          subtitle={gam.celebration.subtitle}
          onDismiss={gam.dismissCelebration}
        />
      )}
      <LanguageSheet
        open={showLangSheet}
        onClose={() => setShowLangSheet(false)}
        showQuestionLangSetting={true}
        onSave={(settings) => {
          setHelperLanguage(settings.helpLang);
          updateProfile({ preferredLanguage: settings.helpLang });
          setQuestionTranslation(null);
        }}
      />
    </div>
  );
}

// ─── Question review card ──────────────────────────────────────────────────────

function QuestionReview({ q, idx, coachName, hasReport }: { q: QA; idx: number; coachName: string; hasReport: boolean }) {
  const [open, setOpen] = useState(idx === 0);
  return (
    <Card className="border shadow-sm overflow-hidden">
      <button
        className="w-full flex items-center justify-between p-4 text-left hover:bg-muted/40 transition-colors"
        onClick={() => setOpen(o => !o)}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-sm font-bold text-muted-foreground shrink-0">Q{idx + 1}</span>
          <span className="text-sm font-semibold text-secondary line-clamp-1">{q.question}</span>
        </div>
        <div className="flex items-center gap-2 shrink-0 ml-2">
          {q.score !== undefined && <ScoreBadge score={q.score * 10} />}
          <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
        </div>
      </button>
      {open && (
        <div className="border-t px-4 pb-4 pt-3 space-y-3 bg-muted/20 animate-in slide-in-from-top-1">
          {q.communication !== undefined && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { label: "Communication", val: q.communication, icon: MessageCircle, color: "text-blue-600 bg-blue-50" },
                { label: "Grammar", val: q.grammar, icon: Pencil, color: "text-green-600 bg-green-50" },
                { label: "Confidence", val: q.confidence, icon: Flame, color: "text-orange-600 bg-orange-50" },
                { label: "Technical", val: q.technical, icon: Brain, color: "text-purple-600 bg-purple-50" },
              ].map(s => s.val !== undefined && (
                <div key={s.label} className={`rounded-xl p-2.5 ${s.color.split(" ")[1]}`}>
                  <div className={`text-[10px] font-bold ${s.color.split(" ")[0]} mb-0.5`}>{s.label}</div>
                  <div className={`text-lg font-display font-bold ${s.color.split(" ")[0]}`}>{s.val}/10</div>
                  <Progress value={s.val * 10} className="h-1 mt-1" />
                </div>
              ))}
            </div>
          )}
          <div className="rounded-xl bg-background border p-3">
            <p className="text-xs font-bold text-muted-foreground mb-1">Your Answer</p>
            <p className="text-sm text-secondary leading-relaxed">{q.answer}</p>
          </div>
          <div className="rounded-xl bg-green-50 border border-green-100 p-3">
            <p className="text-xs font-bold text-green-700 mb-1">{coachName}'s Feedback</p>
            <p className="text-sm text-green-950 whitespace-pre-wrap leading-relaxed">{formatGeneratedText(q.feedback ?? (hasReport ? "See overall analysis above for feedback on this answer." : "Generating your personalised feedback…"))}</p>
          </div>
          {q.feedback && <ActivityVisual title="Interview feedback in context" content={formatGeneratedText(q.feedback)} />}
          {hasReport && (q.relevance || q.alignment || q.authenticityObservation) && (
            <div className="grid gap-2 sm:grid-cols-3">
              {q.relevance && (
                <div className="rounded-lg border bg-blue-50/60 px-3 py-2">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-blue-700">Question relevance</p>
                  <p className="mt-0.5 text-xs text-blue-950">{q.relevance}</p>
                </div>
              )}
              {q.alignment && (
                <div className="rounded-lg border bg-violet-50/60 px-3 py-2">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-violet-700">Role alignment</p>
                  <p className="mt-0.5 text-xs text-violet-950">{q.alignment}</p>
                </div>
              )}
              {q.authenticityObservation && (
                <div className="rounded-lg border bg-amber-50/60 px-3 py-2">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-amber-700">Evidence observation</p>
                  <p className="mt-0.5 text-xs text-amber-950">{q.authenticityObservation}</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
