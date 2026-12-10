import React, { useState } from "react";
import { Link } from "wouter";
import { portraitPoster } from "@/components/avatar/speaking-portrait";
import {
  Clock,
  Mic,
  ShieldCheck,
  Globe,
  ArrowRight,
  Target,
  MessageSquareText,
  Briefcase,
} from "lucide-react";
import { GuruHomeButton } from "@/components/navigation/guru-home-button";
import { GURU_FONT, GURU_COLORS } from "@/components/english/guru-theme";
import { LANGUAGE_NATIVE_NAMES } from "@/components/shared/language-sheet";
import { InterviewQuestionsPanel, type CompanyStyleOption } from "./interview-questions-panel";

export const COMPANY_STYLES: CompanyStyleOption[] = [
  { value: "mnc", label: "MNC / Corporate" },
  { value: "it", label: "IT / Tech & Software" },
  { value: "banking", label: "Banking / BFSI & Finance" },
  { value: "startup", label: "Startup / Fast-paced" },
  { value: "bpo", label: "BPO / Customer Support" },
  { value: "consulting", label: "Consulting / Audit (Big 4)" },
  { value: "healthcare", label: "Healthcare / Pharma" },
  { value: "edtech", label: "EdTech / Teaching" },
  { value: "retail", label: "Retail / Sales & FMCG" },
  { value: "manufacturing", label: "Manufacturing / Core Engineering" },
  { value: "sme", label: "SME / Local Business" },
  { value: "government", label: "Government / PSU" },
];

export interface InterviewSetupScreenProps {
  user: any;
  profile: any;
  selectedRound: string;
  onSelectRound: (value: string) => void;
  selectedType: string;
  onSelectType: (type: string) => void;
  selectedExperience: string;
  onSelectExperience: (exp: string) => void;
  selectedDuration: number;
  onSelectDuration: (dur: number) => void;
  selectedCompanyType?: string;
  onSelectCompanyType?: (companyType: string) => void;
  selectedDifficulty?: string;
  onSelectDifficulty?: (difficulty: string) => void;
  coachLocked: boolean;
  selectedCoach: any;
  onSelectCoach: (coach: any) => void;
  onBegin: () => void;
  onOpenLanguageSheet: () => void;
  helperLanguage: string;
  guestLeft: number;
  balance: number | null;
  interviewTypes: { value: string; label: string; icon: string }[];
  experienceLevels: string[];
  durations: { value: number; label: string }[];
  coaches: any[];
}

export function InterviewSetupScreen({
  user,
  selectedRound,
  onSelectRound,
  selectedType,
  onSelectType,
  selectedExperience,
  onSelectExperience,
  selectedDuration,
  onSelectDuration,
  selectedCompanyType = "mnc",
  onSelectCompanyType,
  selectedDifficulty = "medium",
  onSelectDifficulty,
  coachLocked,
  selectedCoach,
  onSelectCoach,
  onBegin,
  onOpenLanguageSheet,
  helperLanguage,
  guestLeft,
  balance,
  interviewTypes,
  experienceLevels,
  durations,
  coaches,
}: InterviewSetupScreenProps) {
  const [activeSection, setActiveSection] = useState<"live" | "questions">("live");
  const practiceIds = new Set(["hr", "self_intro", "communication", "freshers"]);
  const practiceTypes = interviewTypes.filter(t => practiceIds.has(t.value));
  const jobRoles = interviewTypes.filter(t => !practiceIds.has(t.value));
  const currentRoleMeta = interviewTypes.find(t => t.value === selectedType) || interviewTypes[0]!;
  const activeCompanyLabel =
    COMPANY_STYLES.find((c) => c.value === selectedCompanyType)?.label ?? "MNC / Corporate";

  return (
    <div
      className="min-h-screen w-full bg-gradient-to-b from-indigo-50 via-slate-50 to-white flex flex-col pb-24 lg:pb-8"
      style={{ fontFamily: GURU_FONT }}
    >
      {/* ── HEADER ── */}
      <header className="sticky top-12 md:top-13 z-30 border-b border-indigo-100 bg-white/95 px-3 sm:px-6 py-2 shadow-sm backdrop-blur-sm">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <GuruHomeButton variant="pill" isDirty={false} className="min-h-10 shrink-0" />
            <span className="text-xs sm:text-sm font-extrabold text-[#12163A] truncate whitespace-nowrap">
              Interview Ace<span className="hidden sm:inline"> · सेटअप</span>
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenLanguageSheet}
              className="min-h-10 px-3 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800 flex items-center gap-1.5 shadow-2xs active:scale-95 transition-all whitespace-nowrap"
              aria-label="भाषा चुनें · Language Preferences"
            >
              <Globe className="h-3.5 w-3.5 text-orange-600 shrink-0" />
              <span>{LANGUAGE_NATIVE_NAMES[helperLanguage] || helperLanguage}</span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-7xl px-3 pt-4 sm:px-6 sm:pt-5">
        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#141b55] via-indigo-800 to-violet-700 px-4 py-5 text-white shadow-md sm:px-6 sm:py-6">
          <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full bg-violet-400/20" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 left-1/3 h-48 w-48 rounded-full bg-indigo-400/15" />
          <div className="relative flex items-center justify-between gap-4">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold text-indigo-50 ring-1 ring-white/20">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-orange-500 text-white shadow-xs">
                  <Mic className="h-3 w-3" />
                </span>
                AI mock interview
              </span>
              <h1 className="mt-2 text-xl font-extrabold leading-tight sm:text-3xl">Your next interview starts here.</h1>
              <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-indigo-100 sm:text-sm">अभ्यास करें, फीडबैक पाएं और आत्मविश्वास बढ़ाएं। Practise live interviews or ask any interview question for instant answers.</p>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs font-semibold text-white/90">
                <span className="inline-flex items-center gap-1.5"><Clock className="h-4 w-4" /> 10–25 minutes</span>
                <span className="inline-flex items-center gap-1.5"><Target className="h-4 w-4" /> Banking, IT, Govt &amp; MNC</span>
                <span className="inline-flex items-center gap-1.5"><Globe className="h-4 w-4" /> Language support</span>
              </div>
            </div>
            {selectedCoach?.imageSrc && (
              <img
                src={portraitPoster(selectedCoach.imageSrc)}
                alt={selectedCoach.name}
                className="hidden h-24 w-24 shrink-0 rounded-full bg-white object-contain p-1 ring-2 ring-white/30 shadow-lg sm:block"
              />
            )}
          </div>
        </section>

        {/* ── 2-Section Switcher: Live Interview | Interview Questions ── */}
        <div
          role="tablist"
          aria-label="Interview Ace sections"
          className="mt-3 sm:mt-4 grid grid-cols-2 gap-1.5 sm:gap-2.5 rounded-2xl border border-indigo-100 bg-white p-1.5 shadow-sm"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeSection === "live"}
            onClick={() => setActiveSection("live")}
            className={`flex items-center gap-2 sm:gap-3 rounded-xl px-2.5 py-2.5 sm:px-3.5 sm:py-3 text-left transition-all ${
              activeSection === "live"
                ? "bg-gradient-to-r from-[#141b55] to-indigo-700 text-white shadow-sm"
                : "text-slate-700 hover:bg-indigo-50/70"
            }`}
          >
            <span className={`inline-flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-full ${
              activeSection === "live" ? "bg-white/20 text-white" : "bg-indigo-50 text-indigo-700"
            }`}>
              <Mic className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-extrabold leading-tight truncate">Live Interview</div>
              <div className={`text-[10px] sm:text-[11px] truncate ${activeSection === "live" ? "text-indigo-100" : "text-slate-500"}`}>
                Voice mock round
              </div>
            </div>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeSection === "questions"}
            onClick={() => setActiveSection("questions")}
            className={`flex items-center gap-2 sm:gap-3 rounded-xl px-2.5 py-2.5 sm:px-3.5 sm:py-3 text-left transition-all ${
              activeSection === "questions"
                ? "bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-sm"
                : "border border-pink-200 bg-pink-50/90 text-pink-950 hover:bg-pink-100/80"
            }`}
          >
            <span className={`inline-flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-full ${
              activeSection === "questions" ? "bg-white/20 text-white" : "bg-pink-100 text-pink-600"
            }`}>
              <MessageSquareText className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-extrabold leading-tight truncate">Interview Questions</div>
              <div className={`text-[10px] sm:text-[11px] truncate ${activeSection === "questions" ? "text-pink-100" : "text-pink-700"}`}>
                Ask any Q&amp;A
              </div>
            </div>
          </button>
        </div>
      </div>

      {activeSection === "questions" ? (
        <main className="flex-1 mx-auto w-full max-w-7xl px-3 py-4 sm:px-6">
          <InterviewQuestionsPanel
            selectedRound={selectedRound}
            selectedType={selectedType}
            onSelectType={onSelectType}
            selectedExperience={selectedExperience}
            onSelectExperience={onSelectExperience}
            selectedCompanyType={selectedCompanyType}
            onSelectCompanyType={(val) => onSelectCompanyType?.(val)}
            helperLanguage={helperLanguage}
            onOpenLanguageSheet={onOpenLanguageSheet}
            interviewTypes={interviewTypes}
            experienceLevels={experienceLevels}
            companyStyles={COMPANY_STYLES}
            onSwitchToLiveInterview={() => setActiveSection("live")}
          />
        </main>
      ) : (
      <>
      <main className="flex-1 mx-auto grid w-full max-w-7xl grid-cols-1 items-start gap-4 px-3 py-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_340px]">
          <section className="grid gap-4 rounded-2xl border border-indigo-100 bg-white p-5 shadow-sm sm:grid-cols-2">
            <div className="sm:col-span-2 flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-indigo-50 text-indigo-700">
                  <Briefcase className="h-3.5 w-3.5" />
                </span>
                <div>
                  <h2 className="text-sm font-extrabold text-[#12163A]">Customize your live interview</h2>
                  <p className="text-[11px] text-slate-500">Pick your role, industry style, and AI interviewer below.</p>
                </div>
              </div>
            </div>
            <label className="grid gap-1 text-sm font-bold text-slate-800">Interview type · इंटरव्यू का प्रकार
              <select className="min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-2.5 focus:border-indigo-500 focus:bg-white outline-none" value={selectedRound} onChange={event => onSelectRound(event.target.value)}>
                {practiceTypes.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </label>
            <label className="grid gap-1 text-sm font-bold text-slate-800">Job role or sector · नौकरी का क्षेत्र
              <select className="min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-2.5 focus:border-indigo-500 focus:bg-white outline-none" value={jobRoles.some(role => role.value === selectedType) ? selectedType : ''} onChange={event => onSelectType(event.target.value || selectedRound)}>
                <option value="">General practice · सामान्य</option>
                {jobRoles.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </label>
            <label className="grid gap-1 text-sm font-bold text-slate-800">Experience · अनुभव
              <select className="min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-2.5 focus:border-indigo-500 focus:bg-white outline-none" value={selectedExperience} onChange={event => onSelectExperience(event.target.value)}>
                {experienceLevels.map(item => <option key={item}>{item}</option>)}
              </select>
            </label>
            <label className="grid gap-1 text-sm font-bold text-slate-800">Duration · अवधि
              <select className="min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-2.5 focus:border-indigo-500 focus:bg-white outline-none" value={selectedDuration} onChange={event => onSelectDuration(Number(event.target.value))}>
                {durations.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </label>
            {onSelectCompanyType && (
              <label className="grid gap-1 text-sm font-bold text-slate-800">Company style · कंपनी प्रकार
                <select className="min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-2.5 focus:border-indigo-500 focus:bg-white outline-none" value={selectedCompanyType} onChange={event => onSelectCompanyType(event.target.value)}>
                  {COMPANY_STYLES.map(item => (
                    <option key={item.value} value={item.value}>{item.label}</option>
                  ))}
                </select>
              </label>
            )}
            {onSelectDifficulty && (
              <label className="grid gap-1 text-sm font-bold text-slate-800">Difficulty · कठिनाई स्तर
                <select className="min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-2.5 focus:border-indigo-500 focus:bg-white outline-none" value={selectedDifficulty} onChange={event => onSelectDifficulty(event.target.value)}>
                  <option value="easy">Warm-up (Easy)</option>
                  <option value="medium">Realistic (Medium)</option>
                  <option value="hard">Challenging (Hard)</option>
                </select>
              </label>
            )}
            <button type="button" onClick={onOpenLanguageSheet} className="self-end min-h-11 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-slate-100/70 px-3 text-left text-sm font-bold transition-colors">
              Interview language · भाषा — {LANGUAGE_NATIVE_NAMES[helperLanguage] || helperLanguage}
            </button>
            <fieldset className="min-w-0 sm:col-span-2 pt-1">
              <legend className="mb-2 text-sm font-bold text-slate-800">Choose your interviewer · इंटरव्यूअर चुनें</legend>
              <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
                {coaches.map(item => (
                  <label key={item.id} className={`flex min-w-0 flex-col items-center gap-1 rounded-xl border p-2.5 text-center transition-all focus-within:ring-2 focus-within:ring-indigo-500 ${selectedCoach.id === item.id ? "border-indigo-600 bg-indigo-50/80 shadow-xs" : "border-slate-200 bg-white hover:border-indigo-200 hover:bg-slate-50/60"} ${coachLocked ? "" : "cursor-pointer"}`}>
                    <input type="radio" name="interview-coach" value={item.id} checked={selectedCoach.id === item.id}
                      disabled={coachLocked} onChange={() => onSelectCoach(item)} className="accent-indigo-700 self-end" />
                    <img src={portraitPoster(item.imageSrc)} alt="" className="h-12 w-12 rounded-full border border-indigo-100 bg-white object-contain p-0.5" />
                    <span className="text-sm font-bold text-slate-900">{item.name}</span>
                    <span className="text-xs text-slate-600">{item.role}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </section>

        {/* Right Column: Desktop Sticky Summary Card */}
        <aside className="hidden lg:flex flex-col space-y-4">
          <div className="sticky top-20 rounded-2xl border border-indigo-100 bg-white p-5 shadow-md">
            <h3 className="text-sm font-extrabold text-[#12163A] uppercase tracking-wider mb-4">
              इंटरव्यू सारांश · Your session
            </h3>

            {selectedCoach?.imageSrc && <div className="mb-4 flex items-center gap-3 rounded-xl bg-indigo-50 p-3">
              <img src={portraitPoster(selectedCoach.imageSrc)} alt={selectedCoach.name} className="h-14 w-14 shrink-0 rounded-full border border-indigo-100 bg-white object-contain p-0.5" />
              <div className="min-w-0"><p className="text-sm font-extrabold text-indigo-950">{selectedCoach.name}</p><p className="text-xs text-indigo-700">{selectedCoach.role}</p></div>
            </div>}
            <div className="space-y-3 pb-4 border-b border-slate-100 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">लक्ष्य · Goal:</span>
                <span className="font-bold text-slate-900 text-right max-w-[200px]">
                  {practiceTypes.find(item => item.value === selectedRound)?.label.split("·")[0]?.trim()}{jobRoles.some(item => item.value === selectedType) && ` · ${currentRoleMeta.label.split("·")[0]?.trim()}`}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">कंपनी · Style:</span>
                <span className="font-bold text-slate-900 text-right truncate max-w-[190px]">{activeCompanyLabel}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">अनुभव · Exp:</span>
                <span className="font-bold text-slate-900">{selectedExperience}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">अवधि · Time:</span>
                <span className="font-bold text-slate-900">{selectedDuration} मिनट</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">इंटरव्यूअर:</span>
                <span className="font-bold text-slate-900 truncate max-w-[180px]">
                  {selectedCoach?.name}
                </span>
              </div>
            </div>

            {/* Credit Info */}
            <div className="py-4 border-b border-slate-100">
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-bold text-slate-700">क्रेडिट स्थिति · Balance:</span>
                <span className="font-extrabold text-orange-600">
                  {!user
                    ? `${guestLeft} मुफ़्त इंटरव्यू बाकी`
                    : `${balance ?? 0} क्रेडिट उपलब्ध`}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                1 क्रेडिट प्रति पूरा ब्लॉक (अधिकतम 5 क्रेडिट)।
              </p>
            </div>

            {/* Primary Begin CTA */}
            <div className="pt-4 space-y-2">
              <button
                type="button"
                onClick={onBegin}
                className="min-h-[52px] w-full rounded-2xl text-base font-extrabold text-white shadow-md transition-all active:scale-98 flex items-center justify-center gap-2"
                style={{ backgroundColor: GURU_COLORS.accent }}
              >
                <span>इंटरव्यू शुरू करें · Begin</span>
                <ArrowRight className="h-5 w-5" />
              </button>

              <Link
                href="/interview-ace/sprint"
                className="min-h-[48px] w-full rounded-2xl border-2 border-orange-200 bg-orange-50 text-sm font-extrabold text-orange-700 flex items-center justify-center gap-2"
              >
                <span>⚡ 6-Minute Sprint · मुफ़्त और तेज़</span>
              </Link>

              <div className="text-center text-[11px] text-slate-400 pt-1">
                <span className="inline-flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5" /> Private practice session</span>
              </div>
            </div>
          </div>
        </aside>
      </main>

      {/* ── MOBILE STICKY BOTTOM BAR ── */}
      <div className="fixed bottom-0 inset-x-0 z-30 lg:hidden border-t border-slate-200 bg-white/95 px-4 py-3 shadow-lg backdrop-blur-md">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-[#12163A] truncate">
              {practiceTypes.find(item => item.value === selectedRound)?.label.split("·")[0]?.trim()}{jobRoles.some(item => item.value === selectedType) && ` · ${currentRoleMeta.label.split("·")[0]?.trim()}`}
            </div>
            <div className="text-[10px] text-slate-500 truncate">
              {activeCompanyLabel} · {selectedExperience} · {!user ? `${guestLeft} मुफ़्त बाकी` : `${balance ?? 0} cr`}
            </div>
          </div>
          <button
            type="button"
            onClick={onBegin}
            className="min-h-[48px] px-6 rounded-2xl text-sm font-extrabold text-white shadow-md transition-all active:scale-95 flex items-center justify-center gap-1.5 shrink-0"
            style={{ backgroundColor: GURU_COLORS.accent }}
          >
            <span>शुरू करें · Begin</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
      </>
      )}

    </div>
  );
}

export default InterviewSetupScreen;
