import React, { useEffect, useRef, useState } from "react";
import {
  Send,
  Volume2,
  Square,
  Copy,
  Check,
  Lightbulb,
  AlertTriangle,
  HelpCircle,
  ArrowRight,
  MessageSquareText,
  CheckCircle2,
  Globe,
} from "lucide-react";
import { AiWaveIndicator, AiPulseDots } from "@/components/ui/ai-thinking-indicator";
import { useGoogleTTS, unlockAudio } from "@/lib/use-edge-tts";
import { requestTranslation, type TranslationLanguage } from "@/lib/use-translation";
import { GURU_COLORS } from "@/components/english/guru-theme";
import { trackFirstValue, trackFunnel } from "@/lib/analytics";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";

export type CompanyStyleOption = {
  value: string;
  label: string;
};

export type QuestionAnswerItem = {
  id: string;
  question: string;
  roleLabel: string;
  companyLabel: string;
  directAnswer: string;
  whyTheyAsk: string;
  keyPoints: string[];
  mistakesToAvoid: string[];
  followUpQuestion: string;
  languageTip: string;
  provider: string;
};

const QUICK_STARTER_QUESTIONS: Array<{ tag: string; q: string }> = [
  { tag: "HR", q: "Tell me about yourself and why you are a good fit for this role." },
  { tag: "Banking", q: "Why do you want to build a career in banking, and how do you handle KYC and customer trust?" },
  { tag: "IT / Tech", q: "Walk me through a project or bug you solved recently and what trade-offs you made." },
  { tag: "Fresher", q: "What are your strengths and weakness, and why should we hire you as a fresher?" },
  { tag: "Sales / BPO", q: "How would you calm down an angry customer who was charged twice?" },
  { tag: "Career Gap", q: "How do I explain a study or career gap confidently in an HR interview?" },
];

export interface InterviewQuestionsPanelProps {
  selectedRound: string;
  selectedType: string;
  onSelectType: (type: string) => void;
  selectedExperience: string;
  onSelectExperience: (exp: string) => void;
  selectedCompanyType: string;
  onSelectCompanyType: (companyType: string) => void;
  helperLanguage: string;
  onOpenLanguageSheet?: () => void;
  interviewTypes: { value: string; label: string; icon: string }[];
  experienceLevels: string[];
  companyStyles: CompanyStyleOption[];
  onSwitchToLiveInterview: () => void;
}

export function InterviewQuestionsPanel({
  selectedRound,
  selectedType,
  onSelectType,
  selectedExperience,
  onSelectExperience,
  selectedCompanyType,
  onSelectCompanyType,
  helperLanguage,
  onOpenLanguageSheet,
  interviewTypes,
  experienceLevels,
  companyStyles,
  onSwitchToLiveInterview,
}: InterviewQuestionsPanelProps) {
  const [questionInput, setQuestionInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [history, setHistory] = useState<QuestionAnswerItem[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  type LocalizedCard = { question: string; answer: string };
  const translations = useRef(new Map<string, Promise<LocalizedCard>>());
  const [localized, setLocalized] = useState<Record<string, LocalizedCard | "error">>({});
  const [retry, setRetry] = useState(0);
  const answerFeedRef = useRef<HTMLDivElement>(null);
  const sessionTrackedRef = useRef(false);

  const synth = useGoogleTTS();
  const stopSpeaking = synth.stop;
  useEffect(() => {
    setSpeakingId(null);
    return stopSpeaking;
  }, [helperLanguage, stopSpeaking]);

  useEffect(() => {
    if (helperLanguage === "English") return;
    const language = helperLanguage as TranslationLanguage;
    let active = true;
    for (const item of history) {
      const key = `${language}:${item.id}`;
      let pending = translations.current.get(key);
      if (!pending) {
        pending = Promise.all([
          requestTranslation(item.question, language),
          requestTranslation(item.directAnswer, language),
        ]).then(([question, answer]) => ({ question, answer }));
        translations.current.set(key, pending);
      }
      void pending.then(
        (card) => {
          if (active) setLocalized((prev) => ({ ...prev, [key]: card }));
        },
        () => {
          if (active) setLocalized((prev) => ({ ...prev, [key]: "error" }));
        },
      );
    }
    return () => { active = false; };
  }, [helperLanguage, history, retry]);

  const practiceIds = new Set(["hr", "self_intro", "communication", "freshers"]);
  const jobRoles = interviewTypes.filter((t) => !practiceIds.has(t.value));
  const selectedIsJobRole = jobRoles.some((t) => t.value === selectedType);
  const effectiveRoleValue = selectedIsJobRole ? selectedType : "general_hr";
  const effectiveRoleLabel = selectedIsJobRole
    ? (jobRoles.find((t) => t.value === selectedType)?.label.split("·")[0]?.trim() ?? "General / HR")
    : "General / HR";
  const activeCompanyMeta =
    companyStyles.find((c) => c.value === selectedCompanyType) ?? companyStyles[0]!;

  const askQuestion = async (rawQuestion?: string) => {
    const q = (rawQuestion ?? questionInput).trim();
    if (q.length < 3 || loading) {
      setError("Please type an interview question (at least 3 characters).");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const englishQuestion = /[\u0600-\u06ff\u0900-\u0d7f]/u.test(q)
        ? await requestTranslation(q, "English")
        : q;
      const res = await fetch(`${BASE}/api/interview/ask-question`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          question: englishQuestion,
          role: effectiveRoleValue,
          roleLabel: effectiveRoleLabel,
          level: selectedExperience,
          companyType: selectedCompanyType,
          language: "English",
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        answer?: Omit<QuestionAnswerItem, "id" | "question" | "roleLabel" | "companyLabel">;
      };
      if (!res.ok || !data.answer) {
        throw new Error(data.error || "Could not get an answer right now.");
      }
      const item: QuestionAnswerItem = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        question: englishQuestion,
        roleLabel: effectiveRoleLabel,
        companyLabel: activeCompanyMeta.label,
        ...data.answer,
      };
      setHistory((prev) => [item, ...prev].slice(0, 12));
      if (!sessionTrackedRef.current) {
        sessionTrackedRef.current = true;
        trackFunnel("first_session_started", { feature: "interview_questions", role: effectiveRoleValue });
      }
      trackFirstValue("interview_question_answer", { role: effectiveRoleValue });
      if (!rawQuestion) setQuestionInput("");
      requestAnimationFrame(() => {
        answerFeedRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch answer. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleListen = (id: string, text: string) => {
    unlockAudio();
    if (speakingId === id) {
      synth.stop();
      setSpeakingId(null);
      return;
    }
    synth.stop();
    setSpeakingId(id);
    const onEnd = () => {
      setSpeakingId((current) => (current === id ? null : current));
    };
    void synth.speak(text, helperLanguage, onEnd, {
      voiceGender: "female",
      voiceStyle: "indian",
      rate: 1.0,
    }).catch(onEnd);
  };

  const handleCopy = (id: string, answer: string) => {
    void navigator.clipboard?.writeText(answer);
    setCopiedId(id);
    setTimeout(() => setCopiedId((current) => (current === id ? null : current)), 2000);
  };

  return (
    <div className="space-y-5">
      {/* ── Ask Input Card ── */}
      <section className="rounded-2xl border border-indigo-100 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-indigo-100 text-indigo-700">
              <MessageSquareText className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#12163A]">
                Ask any interview question · कोई भी सवाल पूछें
              </h2>
              <p className="text-xs text-slate-500">
                Get a tailored spoken sample answer, key points, and follow-up tips for your exact role and company style.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onSwitchToLiveInterview}
            className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100 transition-colors"
          >
            <span>Try Live Voice Interview</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Context Selectors */}
        <div className="grid gap-3 sm:grid-cols-3 mb-4">
          <label className="grid gap-1 text-xs font-bold text-slate-700">
            Role / Sector · क्षेत्र
            <select
              className="min-h-10 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-2.5 text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:bg-white outline-none"
              value={jobRoles.some((r) => r.value === selectedType) ? selectedType : ""}
              onChange={(e) => onSelectType(e.target.value || selectedRound)}
            >
              <option value="">General / HR · सामान्य</option>
              {jobRoles.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-1 text-xs font-bold text-slate-700">
            Company style · कंपनी प्रकार
            <select
              className="min-h-10 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-2.5 text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:bg-white outline-none"
              value={selectedCompanyType}
              onChange={(e) => onSelectCompanyType(e.target.value)}
            >
              {companyStyles.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-1 text-xs font-bold text-slate-700">
            Experience · अनुभव
            <select
              className="min-h-10 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-2.5 text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:bg-white outline-none"
              value={selectedExperience}
              onChange={(e) => onSelectExperience(e.target.value)}
            >
              {experienceLevels.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Question Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void askQuestion();
          }}
          className="space-y-3"
        >
          <div className="relative">
            <textarea
              rows={3}
              value={questionInput}
              onChange={(e) => setQuestionInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void askQuestion();
                }
              }}
              placeholder="Type your interview question here… e.g. 'Why should we hire you for HDFC Banking?', 'Difference between SQL JOIN types', or 'Tell me about yourself as a fresher'"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 outline-none resize-none"
              disabled={loading}
            />
          </div>

          {error && (
            <p className="text-xs font-semibold text-red-600">{error}</p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[11px] text-slate-500">
              Free Q&amp;A coach · Tailored for {effectiveRoleLabel} · {selectedExperience} · {activeCompanyMeta.label}
            </p>
            <button
              type="submit"
              disabled={loading || questionInput.trim().length < 3}
              className="min-h-10 inline-flex items-center justify-center gap-2 rounded-xl px-5 text-sm font-extrabold text-white shadow-sm transition active:scale-98 disabled:opacity-70"
              style={{ backgroundColor: GURU_COLORS.accent }}
            >
              {loading ? (
                <>
                  <AiWaveIndicator size="sm" className="text-white" />
                  <span>Preparing best answer…</span>
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  <span>Get Answer · जवाब पाएं</span>
                </>
              )}
            </button>
          </div>
        </form>

        {loading && (
          <div className="mt-4 flex items-center gap-3 rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-3 text-indigo-900">
            <AiPulseDots size="md" className="text-indigo-600" />
            <div className="min-w-0">
              <p className="text-xs font-extrabold">Crafting answer for {effectiveRoleLabel} ({selectedExperience} · {activeCompanyMeta.label})</p>
              <p className="text-[11px] text-indigo-700/80">Matching your exact role &amp; company style…</p>
            </div>
          </div>
        )}

        {/* Popular Starter Chips */}
        <div className="mt-4 border-t border-slate-100 pt-3">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Popular questions — tap to ask instantly:
          </p>
          <div className="flex flex-wrap gap-2">
            {QUICK_STARTER_QUESTIONS.map((item) => (
              <button
                key={item.q}
                type="button"
                disabled={loading}
                onClick={() => {
                  setQuestionInput(item.q);
                  void askQuestion(item.q);
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 hover:border-indigo-300 hover:bg-indigo-50/70 px-3 py-1.5 text-left text-xs font-medium text-slate-700 transition-colors disabled:opacity-50"
              >
                <span className="rounded-full bg-indigo-100 px-1.5 py-0.5 text-[10px] font-extrabold text-indigo-700">
                  {item.tag}
                </span>
                <span className="line-clamp-1">{item.q}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ── Answers Feed ── */}
      <div ref={answerFeedRef} className="scroll-mt-20 space-y-4">
      {history.map((item) => {
        const translationKey = `${helperLanguage}:${item.id}`;
        const card = helperLanguage === "English"
          ? { question: item.question, answer: item.directAnswer }
          : localized[translationKey];
        const ready = card && card !== "error" ? card : null;
        return (
          <article
            key={item.id}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 mb-1">
                  <span className="rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
                    {item.roleLabel}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                    {item.companyLabel}
                  </span>
                </div>
                <h3 className="text-base font-extrabold text-slate-900">
                  “{item.question}”
                </h3>
                {helperLanguage !== "English" && ready && (
                  <p className="mt-1 text-sm text-slate-700">
                    <span className="font-semibold">{helperLanguage} · </span>
                    {ready.question}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(["question", "answer"] as const).map((part) => {
                  const id = `${translationKey}:${part}`;
                  const playing = speakingId === id;
                  return (
                    <button
                      key={part}
                      type="button"
                      disabled={!ready}
                      onClick={() => ready && handleListen(id, ready[part])}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 disabled:opacity-50"
                    >
                      {playing ? <Square className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                      {playing ? "Stop" : `Listen to ${part}`}
                    </button>
                  );
                })}
                {onOpenLanguageSheet && (
                  <button
                    type="button"
                    onClick={onOpenLanguageSheet}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    title="Change helper language"
                  >
                    <Globe className="h-3.5 w-3.5 text-slate-500" />
                    <span>{helperLanguage}</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={!ready}
                  onClick={() => ready && handleCopy(item.id, ready.answer)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  {copiedId === item.id ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Best Sample Answer */}
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-800 mb-1.5">
                Best spoken sample answer
              </p>
              <p className="text-sm leading-relaxed text-slate-900 font-medium">
                {item.directAnswer}
              </p>
              {helperLanguage !== "English" && ready && (
                <p className="mt-3 border-t border-emerald-200 pt-3 text-sm leading-relaxed text-slate-900">
                  <span className="mb-1 block font-bold text-emerald-800">{helperLanguage}</span>
                  {ready.answer}
                </p>
              )}
              {!ready && (
                <p role="status" className="text-sm text-slate-700">
                  {card === "error" ? (
                    <>
                      Could not translate to {helperLanguage}.{" "}
                      <button type="button" className="font-bold underline" onClick={() => {
                        translations.current.delete(translationKey);
                        setLocalized(({ [translationKey]: discarded, ...rest }) => rest);
                        setRetry((count) => count + 1);
                      }}>Retry</button>
                    </>
                  ) : `Translating to ${helperLanguage}…`}
                </p>
              )}
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-2">
                <p className="flex items-center gap-1.5 text-xs font-extrabold text-indigo-900">
                  <HelpCircle className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                  <span>Why interviewers ask this</span>
                </p>
                <p className="text-xs leading-relaxed text-slate-700">
                  {item.whyTheyAsk}
                </p>
                <p className="pt-1 text-xs font-extrabold text-indigo-900">
                  How to structure your answer
                </p>
                <ul className="space-y-1.5">
                  {item.keyPoints.map((pt, idx) => (
                    <li key={idx} className="flex items-start gap-1.5 text-xs text-slate-700">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-2.5">
                <p className="flex items-center gap-1.5 text-xs font-extrabold text-amber-900">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                  <span>Mistakes to avoid</span>
                </p>
                <ul className="space-y-1.5">
                  {item.mistakesToAvoid.map((m, idx) => (
                    <li key={idx} className="text-xs text-slate-700 flex items-start gap-1.5">
                      <span className="font-bold text-amber-700">•</span>
                      <span>{m}</span>
                    </li>
                  ))}
                </ul>

                <div className="rounded-lg border border-indigo-100 bg-white p-2.5">
                  <p className="text-[11px] font-extrabold text-indigo-800">
                    Likely follow-up question
                  </p>
                  <p className="mt-0.5 text-xs text-slate-700">
                    “{item.followUpQuestion}”
                  </p>
                </div>

                {item.languageTip && (
                  <div className="rounded-lg border border-orange-200 bg-orange-50/70 p-2.5 flex items-start gap-2">
                    <Lightbulb className="h-3.5 w-3.5 text-orange-600 shrink-0 mt-0.5" />
                    <p className="text-xs text-orange-950">{item.languageTip}</p>
                  </div>
                )}
              </div>
            </div>
          </article>
        );
      })}
      </div>
    </div>
  );
}
export default InterviewQuestionsPanel;
