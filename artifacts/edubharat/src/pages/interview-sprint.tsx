import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { PageMeta } from "@/components/page-meta";
import { useGeminiStream } from "@/lib/use-gemini-stream";
import { useAuth } from "@/lib/use-auth";
import { useRetention } from "@/lib/use-retention";
import { selectQuestionFromBankV2 } from "@/lib/question-bank-v2";
import { trackFirstValue, trackFunnel } from "@/lib/analytics";
import { ArrowLeft, Flame, Timer, RotateCw, Target, Lightbulb } from "lucide-react";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";

/** Whole sprint lasts 6 minutes; the weakest answer is re-asked before time runs out. */
const SPRINT_SECONDS = 6 * 60;
const FIRST_ROUND_QUESTIONS = 3;

const ROLES = [
  { value: "freshers", label: "Freshers" },
  { value: "hr", label: "HR" },
  { value: "software", label: "Software" },
  { value: "sales", label: "Sales" },
  { value: "bpo", label: "BPO" },
  { value: "banking", label: "Banking" },
];

/** Written by the Interview Ace report screen so the sprint drills that interview's weak answers. */
type SprintSeed = { role: string; roleLabel?: string; level?: string; questions: string[] };

function readSeed(): SprintSeed | null {
  try {
    const raw = sessionStorage.getItem("sprint-seed");
    if (!raw) return null;
    const j = JSON.parse(raw) as Partial<SprintSeed>;
    if (typeof j.role !== "string" || !j.role) return null;
    const questions = Array.isArray(j.questions) ? j.questions.map(String).filter(Boolean).slice(0, FIRST_ROUND_QUESTIONS) : [];
    return { role: j.role, roleLabel: j.roleLabel, level: j.level, questions };
  } catch {
    return null;
  }
}

type Feedback = {
  score: number; // 1-10 overall
  relevance: number;
  accuracy: number;
  clarity: number;
  confidence: number;
  weakness: string;
  fix: string;
  hindi: string;
  tip: string;
};

type Turn = {
  question: string;
  answer: string;
  feedback: Feedback | null;
};

type Phase = "intro" | "question" | "feedback" | "done";

function formatClock(totalSeconds: number) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function parseFeedback(raw: string): Feedback | null {
  const cleaned = raw.replace(/```json\s*/g, "").replace(/```/g, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    const j = JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
    const dims = ["relevance", "accuracy", "clarity", "confidence"] as const;
    const values = dims.map(key => Number(j[key]));
    if (values.some(v => !Number.isFinite(v) || v < 1 || v > 10)) return null;
    const [relevance, accuracy, clarity, confidence] = values as [number, number, number, number];
    const mistakes = Array.isArray(j.mistakes) ? j.mistakes.map(String).filter(Boolean) : [];
    return {
      score: Math.round(((relevance + accuracy + clarity + confidence) / 4) * 10) / 10,
      relevance, accuracy, clarity, confidence,
      weakness: mistakes[0] ?? "Answer needs more specific detail.",
      fix: String(j.improvedAnswer ?? "").trim(),
      hindi: String(j.hindiExplanation ?? "").trim(),
      tip: String(j.practicalTip ?? "").trim(),
    };
  } catch {
    return null;
  }
}

export default function InterviewSprint() {
  return (
    <>
      <PageMeta
        title="6-Minute Sprint · Interview Ace"
        description="A 6-minute, tougher interview practice round with instant feedback and a retry on your weakest answer."
        ogUrl="https://leadonto.com/interview-ace/sprint"
        canonicalUrl="https://leadonto.com/interview-ace/sprint"
        noindex
      />
      <SprintContent />
    </>
  );
}

function SprintContent() {
  const { user } = useAuth();
  const retention = useRetention();
  const { stream } = useGeminiStream();

  const [seed, setSeed] = useState<SprintSeed | null>(() => readSeed());
  const [phase, setPhase] = useState<Phase>("intro");
  const [role, setRole] = useState(() => seed?.role ?? "freshers");
  const [secondsLeft, setSecondsLeft] = useState(SPRINT_SECONDS);
  const [questions, setQuestions] = useState<string[]>([]);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [retryIndex, setRetryIndex] = useState<number | null>(null);
  const [retryTurn, setRetryTurn] = useState<Turn | null>(null);
  const [answer, setAnswer] = useState("");
  const [scoring, setScoring] = useState(false);
  const [savedStreak, setSavedStreak] = useState<number | null>(null);

  const savedRef = useRef(false);
  const submittingRef = useRef(false);
  const answerRef = useRef("");
  answerRef.current = answer;

  const roleChips = useMemo(
    () => (seed && !ROLES.some(r => r.value === seed.role)
      ? [{ value: seed.role, label: seed.roleLabel ?? seed.role }, ...ROLES]
      : ROLES),
    [seed],
  );

  const inRetry = retryIndex !== null;
  const currentIndex = turns.length;
  const currentQuestion = inRetry
    ? questions[retryIndex]
    : questions[currentIndex];

  // ── Score one answer with the same coach prompt Interview Ace uses ────────────
  const scoreAnswer = useCallback(async (question: string, spoken: string): Promise<Feedback | null> => {
    if (!spoken.trim()) return null;
    try {
      const text = await stream(
        `Interview question: "${question}"
Candidate's answer: "${spoken}"

This is a hard practice round, so score strictly but fairly for an Indian job candidate. Return STRICT JSON only:
{
  "relevance": 1-10,
  "accuracy": 1-10,
  "clarity": 1-10,
  "confidence": 1-10,
  "mistakes": ["the single biggest weakness first", "optional second"],
  "improvedAnswer": "a stronger, natural English answer under 35 words",
  "hindiExplanation": "सरल हिंदी में गलती समझाएं",
  "practicalTip": "one concrete tip for the retry"
}
Do not penalise an Indian accent. No markdown.`,
        "You are a supportive, expert Indian interview coach. Give precise, constructive bilingual feedback.",
        undefined,
        { endpoint: "/api/ai/conversation?fast=1", maxTokens: 320, timeoutMs: 12_000 },
      );
      return parseFeedback(text);
    } catch {
      return null;
    }
  }, [stream]);

  // ── Start ────────────────────────────────────────────────────────────────────
  const start = useCallback(() => {
    // Weak answers from the live interview come first; the bank fills the rest.
    const weak = seed && seed.role === role ? seed.questions : [];
    const asked: string[] = [...weak];
    const picked: string[] = [...weak];
    const variation = `sprint-${Date.now()}`;
    for (let i = picked.length; i < FIRST_ROUND_QUESTIONS; i += 1) {
      const entry = selectQuestionFromBankV2(
        { role, level: seed?.level ?? "Fresher", difficulty: "hard", round: role === "software" ? "technical" : "hr" },
        asked,
        `${variation}-${i}`,
      );
      asked.push(entry.question);
      picked.push(entry.question);
    }
    try { sessionStorage.removeItem("sprint-seed"); } catch { /* ignore */ }
    setSeed(null);
    setQuestions(picked);
    setTurns([]);
    setRetryIndex(null);
    setRetryTurn(null);
    setAnswer("");
    setSecondsLeft(SPRINT_SECONDS);
    setSavedStreak(null);
    savedRef.current = false;
    submittingRef.current = false;
    setPhase("question");
    trackFunnel("first_session_started", { feature: "interview_sprint", authenticated: Boolean(user), guest: !user, role });
  }, [role, seed, user]);

  // ── Countdown ────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (phase !== "question" && phase !== "feedback") return;
    const timer = setInterval(() => setSecondsLeft(s => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, [phase]);

  // ── Submit an answer (manual or auto when the timer ends) ────────────────────
  const submit = useCallback(async (auto = false) => {
    if (submittingRef.current) return;
    const spoken = answerRef.current.trim();
    if (!spoken) {
      if (auto) setPhase("done");
      return;
    }
    submittingRef.current = true;
    setScoring(true);
    const question = currentQuestion ?? "";
    const feedback = await scoreAnswer(question, spoken);
    const turn: Turn = { question, answer: spoken, feedback };
    if (inRetry) setRetryTurn(turn);
    else setTurns(prev => [...prev, turn]);
    setAnswer("");
    setScoring(false);
    submittingRef.current = false;
    if (feedback) trackFirstValue("interview_sprint_feedback", { role });
    setPhase(auto ? "done" : "feedback");
  }, [currentQuestion, inRetry, scoreAnswer]);

  // Time is up: submit whatever has been typed, then finish.
  useEffect(() => {
    if (secondsLeft === 0 && phase === "question") void submit(true);
    if (secondsLeft === 0 && phase === "feedback") setPhase("done");
  }, [secondsLeft, phase, submit]);

  // ── After feedback: next question, mistake-loop retry, or finish ─────────────
  const next = useCallback(() => {
    if (inRetry) { setPhase("done"); return; }
    if (turns.length < FIRST_ROUND_QUESTIONS) { setPhase("question"); return; }
    // First round complete: re-ask the lowest-scoring answered question.
    let worst = -1;
    let worstScore = Infinity;
    turns.forEach((turn, i) => {
      if (turn.feedback && turn.feedback.score < worstScore) { worst = i; worstScore = turn.feedback.score; }
    });
    if (worst === -1 || secondsLeft < 30) { setPhase("done"); return; }
    setRetryIndex(worst);
    setPhase("question");
  }, [inRetry, turns, secondsLeft]);

  // ── Results ──────────────────────────────────────────────────────────────────
  const results = useMemo(() => {
    const scored = turns.filter(t => t.feedback);
    const avg = scored.length ? scored.reduce((s, t) => s + (t.feedback?.score ?? 0), 0) / scored.length : 0;
    const before = retryIndex !== null ? turns[retryIndex]?.feedback?.score : undefined;
    const after = retryTurn?.feedback?.score;
    const improvement = before !== undefined && after !== undefined ? Math.round((after - before) * 10) / 10 : null;
    const weakest = retryIndex !== null ? turns[retryIndex]?.feedback : scored.slice().sort((a, b) => (a.feedback?.score ?? 0) - (b.feedback?.score ?? 0))[0]?.feedback;
    return { scored, avg, before, after, improvement, weakest: weakest ?? null };
  }, [turns, retryIndex, retryTurn]);

  // Save once to the existing retention system so the daily streak updates.
  useEffect(() => {
    if (phase !== "done" || savedRef.current) return;
    savedRef.current = true;
    if (!user || results.scored.length === 0) return;
    const overall = Math.round(results.avg * 10);
    const clarity = Math.round((results.scored.reduce((s, t) => s + (t.feedback?.clarity ?? 0), 0) / results.scored.length) * 10);
    const confidence = Math.round((results.scored.reduce((s, t) => s + (t.feedback?.confidence ?? 0), 0) / results.scored.length) * 10);
    fetch(`${BASE}/api/retention/assessments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        source: "interview_ace",
        score: overall,
        dimensions: {
          pronunciation: overall,
          grammar: clarity,
          vocabulary: overall,
          fluency: confidence,
          sentenceFormation: clarity,
        },
      }),
    })
      .then(() => retention.refresh())
      .catch(() => { /* retention is additive; never block the result screen */ });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, user, results]);

  useEffect(() => {
    if (phase === "done" && retention.data) setSavedStreak(retention.data.streak);
  }, [phase, retention.data]);

  const lastTurn = inRetry ? retryTurn : turns[turns.length - 1];
  const progressValue = ((SPRINT_SECONDS - secondsLeft) / SPRINT_SECONDS) * 100;
  const questionLabel = inRetry
    ? "Retry · वही सवाल दोबारा"
    : `Question ${Math.min(currentIndex + 1, FIRST_ROUND_QUESTIONS)} of ${FIRST_ROUND_QUESTIONS}`;

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-5">
      <div className="mx-auto max-w-xl space-y-4">
        <Link href="/interview-ace" className="inline-flex items-center gap-1 text-sm text-slate-500">
          <ArrowLeft className="h-4 w-4" /> Interview Ace
        </Link>

        {phase === "intro" && (
          <Card>
            <CardContent className="space-y-5 p-5">
              <div>
                <h1 className="text-2xl font-extrabold text-[#12163A]">⚡ 6-Minute Sprint</h1>
                <p className="mt-1 text-sm text-slate-600">
                  3 कठिन सवाल, हर जवाब के बाद तुरंत फ़ीडबैक, और आपके सबसे कमज़ोर जवाब का दोबारा मौका।
                </p>
              </div>

              {seed && seed.questions.length > 0 && (
                <div className="rounded-xl bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-800">
                  आपके इंटरव्यू के {seed.questions.length} कमज़ोर जवाब सबसे पहले पूछे जाएँगे।
                </div>
              )}

              {retention.data && (
                <div className="flex items-center gap-2 rounded-xl bg-orange-50 px-3 py-2 text-sm font-bold text-orange-700">
                  <Flame className="h-4 w-4" /> {retention.data.streak} दिन की स्ट्रीक
                </div>
              )}

              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Role चुनें</p>
                <div className="flex flex-wrap gap-2">
                  {roleChips.map(r => (
                    <button
                      key={r.value}
                      type="button"
                      onClick={() => setRole(r.value)}
                      className={`min-h-[40px] rounded-full border px-4 text-sm font-semibold ${role === r.value ? "border-[#12163A] bg-[#12163A] text-white" : "border-slate-200 bg-white text-slate-700"}`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>

              <Button className="min-h-[52px] w-full text-base font-extrabold" onClick={start}>
                Sprint शुरू करें
              </Button>
              {!user && (
                <p className="text-center text-xs text-slate-400">लॉगिन करने पर आपकी स्ट्रीक और प्रगति सेव होगी।</p>
              )}
            </CardContent>
          </Card>
        )}

        {(phase === "question" || phase === "feedback") && (
          <>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm font-bold">
                <span className="text-slate-600">{questionLabel}</span>
                <span className={`inline-flex items-center gap-1 ${secondsLeft <= 60 ? "text-red-600" : "text-[#12163A]"}`}>
                  <Timer className="h-4 w-4" /> {formatClock(secondsLeft)}
                </span>
              </div>
              <Progress value={progressValue} />
            </div>

            {phase === "question" && (
              <Card>
                <CardContent className="space-y-4 p-5">
                  <p className="text-lg font-bold leading-snug text-[#12163A]">{currentQuestion}</p>
                  <Textarea
                    value={answer}
                    onChange={e => setAnswer(e.target.value)}
                    placeholder="अपना जवाब यहाँ लिखें…"
                    rows={6}
                    disabled={scoring}
                  />
                  <Button
                    className="min-h-[48px] w-full font-extrabold"
                    onClick={() => void submit(false)}
                    disabled={scoring || !answer.trim()}
                  >
                    {scoring ? "Feedback बन रहा है…" : "जवाब जमा करें"}
                  </Button>
                </CardContent>
              </Card>
            )}

            {phase === "feedback" && lastTurn && (
              <Card>
                <CardContent className="space-y-4 p-5">
                  {lastTurn.feedback ? (
                    <>
                      <div className="flex items-baseline gap-2">
                        <span className="text-4xl font-extrabold text-[#12163A]">{lastTurn.feedback.score}</span>
                        <span className="text-slate-500">/ 10</span>
                      </div>
                      <div className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
                        <p className="mb-1 flex items-center gap-1 font-bold"><Target className="h-4 w-4" /> कमज़ोरी</p>
                        {lastTurn.feedback.weakness}
                      </div>
                      {lastTurn.feedback.fix && (
                        <div className="rounded-xl bg-green-50 p-3 text-sm text-green-800">
                          <p className="mb-1 flex items-center gap-1 font-bold"><Lightbulb className="h-4 w-4" /> ऐसे बोलें</p>
                          {lastTurn.feedback.fix}
                        </div>
                      )}
                      {lastTurn.feedback.hindi && <p className="text-sm text-slate-600">{lastTurn.feedback.hindi}</p>}
                    </>
                  ) : (
                    <p className="text-sm text-slate-600">इस जवाब का स्कोर अभी नहीं बन पाया। अगले सवाल पर चलें।</p>
                  )}
                  <Button className="min-h-[48px] w-full font-extrabold" onClick={next}>
                    {inRetry ? "रिज़ल्ट देखें" : turns.length < FIRST_ROUND_QUESTIONS ? "अगला सवाल" : "सबसे कमज़ोर जवाब दोबारा दें"}
                  </Button>
                </CardContent>
              </Card>
            )}
          </>
        )}

        {phase === "done" && (
          <Card>
            <CardContent className="space-y-4 p-5">
              <h2 className="text-xl font-extrabold text-[#12163A]">Sprint पूरा हुआ 🎯</h2>

              {results.scored.length === 0 ? (
                <p className="text-sm text-slate-600">कोई जवाब स्कोर नहीं हो पाया। एक बार फिर कोशिश करें।</p>
              ) : (
                <>
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-extrabold text-[#12163A]">{Math.round(results.avg * 10) / 10}</span>
                    <span className="text-slate-500">/ 10 औसत</span>
                  </div>

                  {results.improvement !== null && (
                    <div className="rounded-xl bg-blue-50 p-3 text-sm font-semibold text-blue-800">
                      आज का सुधार: {results.before} → {results.after}{" "}
                      ({results.improvement >= 0 ? "+" : ""}{results.improvement})
                    </div>
                  )}

                  {results.weakest?.tip && (
                    <p className="text-sm text-slate-700">
                      <span className="font-bold">अगला कदम:</span> {results.weakest.tip}
                    </p>
                  )}
                </>
              )}

              {savedStreak !== null && (
                <div className="flex items-center gap-2 rounded-xl bg-orange-50 px-3 py-2 text-sm font-bold text-orange-700">
                  <Flame className="h-4 w-4" /> {savedStreak} दिन की स्ट्रीक
                </div>
              )}

              <div className="flex gap-2">
                <Button className="min-h-[48px] flex-1 font-extrabold" onClick={start}>
                  <RotateCw className="mr-1 h-4 w-4" /> फिर से
                </Button>
                <Link href="/interview-ace" className="flex-1">
                  <Button variant="outline" className="min-h-[48px] w-full font-bold">पूरा इंटरव्यू</Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
