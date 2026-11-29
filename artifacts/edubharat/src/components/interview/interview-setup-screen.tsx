import React, { useState } from "react";
import {
  Briefcase,
  Clock,
  ChevronDown,
  ChevronUp,
  Sparkles,
  ShieldCheck,
  Check,
  Globe,
  ArrowRight,
  Target,
} from "lucide-react";
import { GuruHomeButton } from "@/components/navigation/guru-home-button";
import { GURU_FONT, GURU_COLORS } from "@/components/english/guru-theme";
import { LANGUAGE_NATIVE_NAMES } from "@/components/shared/language-sheet";

export interface InterviewSetupScreenProps {
  user: any;
  profile: any;
  selectedType: string;
  onSelectType: (type: string) => void;
  selectedExperience: string;
  onSelectExperience: (exp: string) => void;
  selectedDuration: number;
  onSelectDuration: (dur: number) => void;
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
  selectedType,
  onSelectType,
  selectedExperience,
  onSelectExperience,
  selectedDuration,
  onSelectDuration,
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
  const [showAllRoles, setShowAllRoles] = useState(false);
  const [showAllCoaches, setShowAllCoaches] = useState(false);

  const practiceIds = new Set(["hr", "self_intro", "communication", "freshers"]);
  const practiceTypes = interviewTypes.filter(t => practiceIds.has(t.value));
  const jobRoles = interviewTypes.filter(t => !practiceIds.has(t.value));
  const displayedRoles = showAllRoles ? jobRoles : jobRoles.slice(0, 6);
  const currentRoleMeta = interviewTypes.find(t => t.value === selectedType) || interviewTypes[0]!;
  const orderedCoaches = [...coaches].sort((a, b) => Number(b.id === selectedCoach?.id) - Number(a.id === selectedCoach?.id));
  const visibleCoaches = showAllCoaches ? orderedCoaches : orderedCoaches.slice(0, 4);

  const option = (role: { value: string; label: string; icon: string }) => {
    const active = selectedType === role.value;
    const [en, hi] = role.label.split("·").map(t => t.trim());
    return (
      <button key={role.value} type="button" aria-pressed={active} onClick={() => onSelectType(role.value)}
        className={`group relative flex min-h-[58px] min-w-0 items-center gap-2.5 rounded-xl border p-2.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${active ? "border-indigo-500 bg-indigo-50 ring-1 ring-indigo-500" : "border-slate-200 bg-white hover:border-indigo-300 hover:bg-slate-50"}`}>
        <span aria-hidden="true" className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-lg ${active ? "bg-indigo-100" : "bg-slate-100"}`}>{role.icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold leading-snug text-slate-900">{en}</span>
          {hi && <span className="mt-0.5 block text-[11px] leading-snug text-slate-500">{hi}</span>}
        </span>
        {active && <Check className="h-4 w-4 shrink-0 text-indigo-700" />}
      </button>
    );
  };

  return (
    <div
      className="min-h-screen w-full bg-gradient-to-b from-indigo-50 via-slate-50 to-white flex flex-col pb-24 lg:pb-8"
      style={{ fontFamily: GURU_FONT }}
    >
      {/* ── HEADER ── */}
      <header className="sticky top-0 z-30 border-b border-indigo-100 bg-white/95 px-3 sm:px-6 py-2 shadow-sm backdrop-blur-sm">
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
          <div className="relative flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-100"><Sparkles className="h-4 w-4" /> AI mock interview</span>
              <h1 className="mt-1.5 text-xl font-extrabold leading-tight sm:text-3xl">Your next interview starts here.</h1>
              <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-indigo-100 sm:text-sm">अभ्यास करें, फीडबैक पाएं और आत्मविश्वास बढ़ाएं। Practise real questions and get actionable feedback.</p>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs font-semibold text-white/90">
                <span className="inline-flex items-center gap-1.5"><Clock className="h-4 w-4" /> 10–25 minutes</span>
                <span className="inline-flex items-center gap-1.5"><Target className="h-4 w-4" /> Role-based practice</span>
                <span className="inline-flex items-center gap-1.5"><Globe className="h-4 w-4" /> Language support</span>
              </div>
            </div>
            {selectedCoach?.imageSrc && <img src={selectedCoach.imageSrc} alt={selectedCoach.name} className="hidden h-24 w-24 shrink-0 rounded-2xl border-2 border-white/50 object-cover object-top shadow-lg sm:block" />}
          </div>
        </section>
      </div>

      <main className="flex-1 mx-auto grid w-full max-w-7xl grid-cols-1 items-start gap-4 px-3 py-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-4">
          <section className="rounded-2xl border border-indigo-100 bg-white p-4 shadow-sm sm:p-5">
            <div className="mb-3 flex items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-sm font-extrabold text-white">1</span>
              <div>
                <h2 className="text-base font-extrabold text-slate-900 sm:text-lg">अपना लक्ष्य चुनें · Choose your goal</h2>
                <p className="text-xs text-slate-500">Select one interview type or job area.</p>
              </div>
            </div>
            <h3 className="mb-2 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-indigo-700"><Target className="h-4 w-4" /> Interview types · इंटरव्यू के प्रकार</h3>
            <div className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2 xl:grid-cols-4">
              {practiceTypes.map(option)}
            </div>
            <h3 className="mb-2 mt-4 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-indigo-700"><Briefcase className="h-4 w-4" /> Job roles &amp; sectors · नौकरी के क्षेत्र</h3>
            <div className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2 xl:grid-cols-3">
              {displayedRoles.map(option)}
            </div>
            {jobRoles.length > 6 && <button type="button" onClick={() => setShowAllRoles(v => !v)} className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-indigo-700 hover:underline" aria-expanded={showAllRoles}>
              {showAllRoles ? "Show fewer roles" : `View all ${jobRoles.length} roles`} {showAllRoles ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>}
          </section>

          {/* STEP 2: Experience & Duration */}
          <section className="rounded-2xl border border-indigo-100 bg-white p-4 sm:p-5 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-600 text-white font-extrabold text-xs">
                2
              </div>
              <h3 className="text-base sm:text-lg font-extrabold text-[#12163A]">
                अनुभव और समय · Experience &amp; Duration
              </h3>
            </div>

            {/* Experience Selection */}
            <div className="mb-5">
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                अनुभव स्तर · Experience Level
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {experienceLevels.map((exp) => {
                  const isSelected = selectedExperience === exp;
                  const hiLabel =
                    exp === "Fresher"
                      ? "फ्रेशर"
                      : exp === "1-2 years"
                      ? "1-2 साल"
                      : exp === "3-5 years"
                      ? "3-5 साल"
                      : "5+ साल";
                  return (
                    <button
                      key={exp}
                      type="button"
                      onClick={() => onSelectExperience(exp)}
                      className={`min-h-[46px] p-2.5 rounded-2xl border text-center transition-all active:scale-95 ${
                        isSelected
                          ? "border-indigo-500 bg-indigo-50 font-bold text-indigo-950 shadow-sm ring-1 ring-indigo-500"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <div className="text-xs sm:text-sm font-bold leading-tight">{hiLabel}</div>
                      <div className="text-[10px] text-slate-400 font-normal">{exp}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Duration Selection */}
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                इंटरव्यू समय · Duration
              </label>
              <div className="grid grid-cols-3 gap-2">
                {durations.map((dur) => {
                  const isSelected = selectedDuration === dur.value;
                  const hiLabel = `${dur.value} मिनट`;
                  const isFreeTrial = dur.value === 10;
                  return (
                    <button
                      key={dur.value}
                      type="button"
                      onClick={() => onSelectDuration(dur.value)}
                      className={`relative min-h-[50px] p-2.5 rounded-2xl border text-center transition-all active:scale-95 ${
                        isSelected
                          ? "border-indigo-500 bg-indigo-50 font-bold text-indigo-950 shadow-sm ring-1 ring-indigo-500"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {isFreeTrial && (
                        <span className="absolute -top-2 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[9px] font-black whitespace-nowrap">
                          2 मुफ़्त
                        </span>
                      )}
                      <div className="text-xs sm:text-sm font-bold">{hiLabel}</div>
                      <div className="text-[10px] text-slate-400 font-normal">{dur.label}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* STEP 3: Interviewer Selection */}
          <section className="rounded-2xl border border-indigo-100 bg-white p-4 shadow-sm sm:p-5">
            <div className="mb-3 flex items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-sm font-extrabold text-white">3</span>
              <div>
                <h3 className="text-base font-extrabold text-slate-900 sm:text-lg">इंटरव्यूअर चुनें · Choose your interviewer</h3>
                <p className="text-xs text-slate-500">Choose an AI coach for your practice.</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {visibleCoaches.map(coach => {
                const active = coach.id === selectedCoach?.id;
                return (
                  <button key={coach.id} type="button" aria-pressed={active} onClick={() => onSelectCoach(coach)}
                    className={`relative flex min-w-0 flex-col items-center rounded-xl border p-3 text-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${active ? "border-indigo-500 bg-indigo-50 ring-1 ring-indigo-500" : "border-slate-200 hover:border-indigo-300 hover:bg-slate-50"}`}>
                    {coach.imageSrc ? <img src={coach.imageSrc} alt={coach.name} className="h-16 w-16 rounded-full border-2 border-white object-cover object-top shadow-sm sm:h-20 sm:w-20" /> : <span className="flex h-16 w-16 items-center justify-center rounded-full bg-indigo-100 font-bold text-indigo-700">{coach.name.charAt(0)}</span>}
                    {active && <span className="absolute right-2 top-2 rounded-full bg-indigo-600 p-1 text-white"><Check className="h-3 w-3" /></span>}
                    <span className="mt-2 text-sm font-extrabold text-slate-900">{coach.name}</span>
                    <span className="mt-0.5 text-[11px] leading-snug text-slate-600">{coach.role}</span>
                    {active && <span className="mt-2 text-[10px] font-bold text-indigo-700">Selected</span>}
                  </button>
                );
              })}
            </div>
            {coaches.length > 4 && <button type="button" onClick={() => setShowAllCoaches(v => !v)} aria-expanded={showAllCoaches} className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-indigo-700 hover:underline">{showAllCoaches ? "Show fewer interviewers" : `View all ${coaches.length} interviewers`} {showAllCoaches ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}</button>}
          </section>
        </div>

        {/* Right Column: Desktop Sticky Summary Card */}
        <aside className="hidden lg:flex flex-col space-y-4">
          <div className="sticky top-20 rounded-2xl border border-indigo-100 bg-white p-5 shadow-md">
            <h3 className="text-sm font-extrabold text-[#12163A] uppercase tracking-wider mb-4">
              इंटरव्यू सारांश · Your session
            </h3>

            {selectedCoach?.imageSrc && <div className="mb-4 flex items-center gap-3 rounded-xl bg-indigo-50 p-3">
              <img src={selectedCoach.imageSrc} alt={selectedCoach.name} className="h-14 w-14 shrink-0 rounded-full border-2 border-white object-cover object-top shadow-sm" />
              <div className="min-w-0"><p className="text-sm font-extrabold text-indigo-950">{selectedCoach.name}</p><p className="text-xs text-indigo-700">{selectedCoach.role}</p></div>
            </div>}
            <div className="space-y-3 pb-4 border-b border-slate-100 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">लक्ष्य · Goal:</span>
                <span className="font-bold text-slate-900 truncate max-w-[180px]">
                  {currentRoleMeta.label.split("·")[0]?.trim()}
                </span>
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
              {currentRoleMeta.label.split("·")[0]?.trim()}
            </div>
            <div className="text-[10px] text-slate-500 truncate">
              {selectedExperience} · {selectedDuration}m · {!user ? `${guestLeft} मुफ़्त बाकी` : `${balance ?? 0} cr`}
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

    </div>
  );
}

export default InterviewSetupScreen;
