import React from "react";
import { portraitPoster } from "@/components/avatar/speaking-portrait";
import {
  Clock,
  Sparkles,
  ShieldCheck,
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
  const practiceIds = new Set(["hr", "self_intro", "communication", "freshers"]);
  const practiceTypes = interviewTypes.filter(t => practiceIds.has(t.value));
  const jobRoles = interviewTypes.filter(t => !practiceIds.has(t.value));
  const currentRoleMeta = interviewTypes.find(t => t.value === selectedType) || interviewTypes[0]!;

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
            {selectedCoach?.imageSrc && <img src={portraitPoster(selectedCoach.imageSrc)} alt={selectedCoach.name} className="hidden h-24 w-24 shrink-0 bg-white object-contain sm:block" />}
          </div>
        </section>
      </div>

      <main className="flex-1 mx-auto grid w-full max-w-7xl grid-cols-1 items-start gap-4 px-3 py-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_340px]">
          <section className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
            <label className="grid gap-1 text-sm font-bold">Interview type · इंटरव्यू का प्रकार
              <select className="min-h-11 w-full rounded-lg border bg-white px-2" value={selectedRound} onChange={event => onSelectRound(event.target.value)}>
                {practiceTypes.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </label>
            <label className="grid gap-1 text-sm font-bold">Job role or sector · नौकरी का क्षेत्र
              <select className="min-h-11 w-full rounded-lg border bg-white px-2" value={jobRoles.some(role => role.value === selectedType) ? selectedType : ''} onChange={event => onSelectType(event.target.value || selectedRound)}>
                <option value="">General practice · सामान्य</option>
                {jobRoles.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </label>
            <label className="grid gap-1 text-sm font-bold">Experience · अनुभव
              <select className="min-h-11 w-full rounded-lg border bg-white px-2" value={selectedExperience} onChange={event => onSelectExperience(event.target.value)}>
                {experienceLevels.map(item => <option key={item}>{item}</option>)}
              </select>
            </label>
            <label className="grid gap-1 text-sm font-bold">Duration · अवधि
              <select className="min-h-11 w-full rounded-lg border bg-white px-2" value={selectedDuration} onChange={event => onSelectDuration(Number(event.target.value))}>
                {durations.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </label>
            {onSelectCompanyType && (
              <label className="grid gap-1 text-sm font-bold">Company style · कंपनी प्रकार
                <select className="min-h-11 w-full rounded-lg border bg-white px-2" value={selectedCompanyType} onChange={event => onSelectCompanyType(event.target.value)}>
                  <option value="mnc">MNC / Corporate</option>
                  <option value="startup">Startup / Fast-paced</option>
                  <option value="sme">SME / Local Business</option>
                  <option value="government">Government / PSU</option>
                </select>
              </label>
            )}
            {onSelectDifficulty && (
              <label className="grid gap-1 text-sm font-bold">Difficulty · कठिनाई स्तर
                <select className="min-h-11 w-full rounded-lg border bg-white px-2" value={selectedDifficulty} onChange={event => onSelectDifficulty(event.target.value)}>
                  <option value="easy">Warm-up (Easy)</option>
                  <option value="medium">Realistic (Medium)</option>
                  <option value="hard">Challenging (Hard)</option>
                </select>
              </label>
            )}
            <button type="button" onClick={onOpenLanguageSheet} className="self-end min-h-11 rounded-lg border bg-white px-3 text-left text-sm font-bold">
              Interview language · भाषा — {LANGUAGE_NATIVE_NAMES[helperLanguage] || helperLanguage}
            </button>
            <fieldset className="min-w-0 sm:col-span-2">
              <legend className="mb-2 text-sm font-bold">Choose your interviewer · इंटरव्यूअर चुनें</legend>
              <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                {coaches.map(item => (
                  <label key={item.id} className={`flex min-w-0 flex-col items-center gap-1 rounded-xl border p-2 text-center focus-within:ring-2 focus-within:ring-indigo-500 ${selectedCoach.id === item.id ? "border-indigo-600 bg-indigo-50" : "border-slate-200 bg-white"} ${coachLocked ? "" : "cursor-pointer"}`}>
                    <input type="radio" name="interview-coach" value={item.id} checked={selectedCoach.id === item.id}
                      disabled={coachLocked} onChange={() => onSelectCoach(item)} className="accent-indigo-700 self-end" />
                    <img src={portraitPoster(item.imageSrc)} alt="" className="h-12 w-12 bg-white object-contain" />
                    <span className="text-sm font-bold">{item.name}</span>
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
              <img src={portraitPoster(selectedCoach.imageSrc)} alt={selectedCoach.name} className="h-14 w-14 shrink-0 bg-white object-contain" />
              <div className="min-w-0"><p className="text-sm font-extrabold text-indigo-950">{selectedCoach.name}</p><p className="text-xs text-indigo-700">{selectedCoach.role}</p></div>
            </div>}
            <div className="space-y-3 pb-4 border-b border-slate-100 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">लक्ष्य · Goal:</span>
                <span className="font-bold text-slate-900 text-right max-w-[200px]">
                  {practiceTypes.find(item => item.value === selectedRound)?.label.split("·")[0]?.trim()}{jobRoles.some(item => item.value === selectedType) && ` · ${currentRoleMeta.label.split("·")[0]?.trim()}`}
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
              {practiceTypes.find(item => item.value === selectedRound)?.label.split("·")[0]?.trim()}{jobRoles.some(item => item.value === selectedType) && ` · ${currentRoleMeta.label.split("·")[0]?.trim()}`}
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
