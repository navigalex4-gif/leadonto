import { useState, useCallback, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { INDIAN_LANGUAGES } from "@/lib/constants";
import { useAuth } from "@/lib/use-auth";
import { useHistory } from "@/lib/use-history";
import { useProgress } from "@/lib/use-progress";
import { useGeminiStream } from "@/lib/use-gemini-stream";
import { useSpeechRecognition } from "@/lib/use-speech-recognition";
import { useGoogleTTS } from "@/lib/use-edge-tts";
import { useStudentProfile } from "@/lib/use-student-profile";
import { AnimatedAvatar } from "@/components/avatar";
import { TUTORS, getTutorById } from "@/lib/tutors";
import { PageMeta } from "@/components/page-meta";
import { MobilePrimaryCTA } from "@/components/mobile-primary-cta";
import { MODES, type Mode, stripMarkdownForSpeech, mapEnglishLevel } from "@/lib/english-tools";
import { MicButton, TutorSelector } from "@/components/english/shared-ui";
import { ToolResultPanel } from "@/components/english/tool-result-panel";
import { downloadText } from "@/lib/export-data";
import { CelebrationOverlay } from "@/components/english/word-power";
import { useGamification } from "@/lib/use-gamification";
import {
  Volume2, SpellCheck, PenLine, BookOpen, GraduationCap, Briefcase, Loader2, Users,
  ArrowRight, CheckCircle2, NotebookPen, Trash2,
} from "lucide-react";

const IMPROVEMENT_NOTEBOOK_KEY = "edubharat_tools_pro_improvements_v1";

interface ImprovementEntry {
  id: string;
  mode: Mode;
  title: string;
  before: string;
  takeaway: string;
  practice: string;
  createdAt: string;
}

interface UsefulGeneration {
  id: number;
  mode: Mode;
  source: string;
  takeaway: string;
}

function loadImprovementNotebook(): ImprovementEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const value = JSON.parse(localStorage.getItem(IMPROVEMENT_NOTEBOOK_KEY) || "[]");
    return Array.isArray(value) ? value.slice(0, 8) : [];
  } catch {
    return [];
  }
}

function compactText(value: string, max = 220) {
  const clean = stripMarkdownForSpeech(value).replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max).trimEnd()}…` : clean;
}

function deriveTakeaway(value: string) {
  const lines = stripMarkdownForSpeech(value)
    .split(/\n+/)
    .map(line => line.replace(/^\s*(?:\d+[.)]|[-•])\s*/, "").trim())
    .filter(line => line.length > 18 && !/^(corrections?|improved version|key words|today'?s topic|pronunciation guide)\s*:?\s*$/i.test(line));
  return compactText(lines[0] || value);
}

const PRACTICE_PROMPTS: Record<Mode, string> = {
  grammar: "Rewrite one corrected sentence in your own words. Apply the same grammar rule.",
  write: "Write one new sentence using one of the improvements from the result.",
  vocab: "Use at least two of the new words in a sentence about your life or work.",
  pronounce: "Say the word or phrase three times, then note the syllable or sound you practised.",
  lesson: "Complete a small part of today's task in one or two sentences.",
  interview_english: "Use one phrase in a short answer for your target role.",
};

export default function ToolsPro() {
  return (
    <>
      <PageMeta
        title="Pro English tools"
        description="Pro English practice tools — fix grammar, write better, build vocabulary, master pronunciation, get a daily lesson, and learn interview phrases in Hindi and 11 Indian languages."
      />
      <ToolsProContent />
    </>
  );
}

function ToolsProContent() {
  const { user } = useAuth();
  const { save } = useHistory();
  const { track } = useProgress();
  const gam = useGamification(0);
  const { text: aiText, isStreaming, error: aiError, stream, reset: resetAI } = useGeminiStream();
  const synth = useGoogleTTS();
  const { profile, updateProfile } = useStudentProfile();

  const [mode, setMode] = useState<Mode>(() => {
    if (typeof window === "undefined") return "grammar";
    const requested = new URLSearchParams(window.location.search).get("mode");
    return (MODES.some(m => m.value === requested) ? requested : "grammar") as Mode;
  });
  const [uiLang, setUiLang] = useState(profile.preferredLanguage);
  const [level, setLevel] = useState(() => mapEnglishLevel(profile.englishLevel));
  const [tutorId, setTutorId] = useState(() => {
    // Prefer preferredTutor field; fallback to voiceStyle match
    const byId = TUTORS.find(t => t.id === profile.preferredTutor);
    if (byId) return byId.id;
    const match = TUTORS.find(t => t.voiceStyle === profile.voiceStyle);
    return match?.id ?? "priya";
  });
  const [showTutorPicker, setShowTutorPicker] = useState(false);

  const tutor = getTutorById(tutorId) ?? TUTORS[0]!;
  const teacherShort = tutor.name.replace(/\s+(Ma'am|Sir)$/i, "");

  const [grammarInput, setGrammarInput] = useState("");
  const [writeInput, setWriteInput] = useState("");
  const [vocabTopic, setVocabTopic] = useState("");
  const [pronounceWord, setPronounceWord] = useState("");
  const [result, setResult] = useState("");
  const [savedMap, setSavedMap] = useState<Record<string, boolean>>({});
  const [notebook, setNotebook] = useState<ImprovementEntry[]>(loadImprovementNotebook);
  const [usefulGeneration, setUsefulGeneration] = useState<UsefulGeneration | null>(null);
  const [practiceAnswer, setPracticeAnswer] = useState("");
  const [practiceError, setPracticeError] = useState("");
  const [practiceCompleted, setPracticeCompleted] = useState(false);
  const generationId = useRef(0);

  const speech = useSpeechRecognition(uiLang);
  const candidateContext = [
    `Name: ${profile.name || "Candidate"}`,
    `English level: ${level}`,
    `Preferred language: ${uiLang}`,
    `Career goal: ${profile.careerGoal || "Not specified"}`,
    `Target role: ${profile.preferredRole || "Not specified"}`,
    `Industry: ${profile.industryPreference || "Not specified"}`,
    `Experience: ${profile.experienceLevel || "Not specified"}`,
    `Education: ${profile.degree || "Not specified"}${profile.branch ? ` (${profile.branch})` : ""}`,
    `Skills: ${profile.skills.length ? profile.skills.join(", ") : "Not specified"}`,
    `Experience summary: ${profile.experienceSummary || profile.resumeAnalysis?.experienceSummary || "Not specified"}`,
  ].join(" | ");

  // Seed student name from the signed-in account
  useEffect(() => {
    if (user?.name && !profile.name) updateProfile({ name: user.name });
  }, [user?.name, profile.name, updateProfile]);

  // Keep selectors in sync when the profile changes externally
  useEffect(() => { setUiLang(profile.preferredLanguage); }, [profile.preferredLanguage]);
  useEffect(() => { setLevel(mapEnglishLevel(profile.englishLevel)); }, [profile.englishLevel]);
  useEffect(() => {
    const byId = TUTORS.find(t => t.id === profile.preferredTutor);
    const byStyle = TUTORS.find(t => t.voiceStyle === profile.voiceStyle);
    const preferred = byId ?? byStyle;
    if (preferred && preferred.id !== tutorId) setTutorId(preferred.id);
  }, [profile.preferredTutor, profile.voiceStyle, tutorId]);

  const speak = useCallback((text: string, language = uiLang) => {
    const t = stripMarkdownForSpeech(text)
      .replace(/^(?:Teacher|AI|Assistant|System):\s*/i, "")
      .replace(/\b(?:Student|User):\s*/gi, "")
      .trim();
    // Let the shared queue speak the complete cleaned result. It handles
    // sentence boundaries and keeps playback alive until the final chunk.
    synth.speak(t, language, undefined, {
      voiceGender: tutor.voiceGender,
      voiceStyle: tutor.voiceStyle,
      nativeLanguage: language !== "English" ? language : undefined,
    });
  }, [synth, uiLang, tutor.voiceGender, tutor.voiceStyle]);

  const handleSelectTutor = useCallback((id: string) => {
    const t = getTutorById(id);
    if (!t) return;
    synth.stop();
    setTutorId(id);
    updateProfile({ voiceStyle: t.voiceStyle as typeof profile.voiceStyle, voiceGender: t.voiceGender, preferredTutor: id });
  }, [synth, updateProfile]);

  const handleStream = useCallback(async (prompt: string, system: string, saveTitle: string) => {
    const generationMode = mode;
    const source = generationMode === "grammar" ? grammarInput
      : generationMode === "write" ? writeInput
      : generationMode === "vocab" ? vocabTopic
      : generationMode === "pronounce" ? pronounceWord
      : generationMode === "lesson" ? `${level} daily lesson`
      : profile.preferredRole || profile.careerGoal || "Interview English";
    resetAI();
    setResult("");
    setUsefulGeneration(null);
    setPracticeAnswer("");
    setPracticeError("");
    setPracticeCompleted(false);
    synth.stop();
    const full = await stream(
      `${prompt}\n\nCandidate context (use only to tailor examples; never invent missing facts): ${candidateContext}`,
      `${system}\nCandidate context: ${candidateContext}. Produce the requested exercise and concrete examples, not a conversational acknowledgement.`,
      undefined,
      { endpoint: "/api/ai/english-tools", maxTokens: 2200, timeoutMs: 90000 },
    );
    setResult(full);
    if (full) {
      track("English Guru", saveTitle);
      generationId.current += 1;
      setUsefulGeneration({
        id: generationId.current,
        mode: generationMode,
        source: compactText(source, 180),
        takeaway: deriveTakeaway(full),
      });
    }
    // Tool results are NOT auto-spoken — each result panel has its own Speak button.
    return full;
  }, [
    candidateContext, stream, resetAI, synth, track, mode, grammarInput, writeInput,
    vocabTopic, pronounceWord, level, profile.preferredRole, profile.careerGoal,
  ]);

  const saveResult = useCallback((key: string, title: string, content: string) => {
    save({ tool: "English Guru", title, content });
    setSavedMap(m => ({ ...m, [key]: true }));
  }, [save]);

  const displayed = isStreaming ? aiText : result;
  const activeMode = MODES.find(m => m.value === mode);
  const resultContext = {
    mode,
    coachName: tutor.name,
    coachImage: tutor.imageSrc,
    coachAccent: tutor.accentColor,
  };
  const downloadResult = useCallback((title: string) => {
    if (!displayed) return;
    downloadText(stripMarkdownForSpeech(displayed), `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.txt`);
  }, [displayed]);

  const completePractice = useCallback(() => {
    if (!usefulGeneration || practiceCompleted) return;
    const practice = compactText(practiceAnswer, 240);
    if (practice.length < 12) {
      setPracticeError("Add a specific sentence or note (at least 12 characters) to complete this practice.");
      return;
    }
    const modeLabel = MODES.find(item => item.value === usefulGeneration.mode)?.label || "English practice";
    const entry: ImprovementEntry = {
      id: `${Date.now()}-${usefulGeneration.id}`,
      mode: usefulGeneration.mode,
      title: modeLabel,
      before: usefulGeneration.source,
      takeaway: usefulGeneration.takeaway,
      practice,
      createdAt: new Date().toISOString(),
    };
    setNotebook(previous => {
      const next = [entry, ...previous].slice(0, 8);
      try { localStorage.setItem(IMPROVEMENT_NOTEBOOK_KEY, JSON.stringify(next)); } catch { /* local storage may be unavailable */ }
      return next;
    });
    setPracticeError("");
    setPracticeCompleted(true);
    gam.award("tool_use", { tool: usefulGeneration.mode, product: "tools-pro" });
  }, [usefulGeneration, practiceCompleted, practiceAnswer, gam.award]);

  const removeNotebookEntry = useCallback((id: string) => {
    setNotebook(previous => {
      const next = previous.filter(entry => entry.id !== id);
      try { localStorage.setItem(IMPROVEMENT_NOTEBOOK_KEY, JSON.stringify(next)); } catch { /* local storage may be unavailable */ }
      return next;
    });
  }, []);

  return (
    <div className="container mx-auto px-3 sm:px-4 py-4 max-w-5xl">
       {gam.celebration && (
         <CelebrationOverlay
           title={gam.celebration.title}
           subtitle={gam.celebration.subtitle}
           onDismiss={gam.dismissCelebration}
         />
       )}
      {showTutorPicker && (
        <TutorSelector currentId={tutorId} onSelect={handleSelectTutor} onClose={() => setShowTutorPicker(false)} />
      )}

      {/* Header */}
      <div className="mb-4">
        <div className="flex items-center gap-2 flex-wrap">
          <h1 className="text-2xl font-display font-bold text-secondary">Pro English tools</h1>
          <span className="text-[10px] font-bold uppercase tracking-wider bg-orange-500 text-white rounded-full px-2 py-0.5">Pro</span>
        </div>
        <p className="text-sm text-muted-foreground mt-1">
          Six focused English tools, powered by your AI Guru <span className="font-semibold text-secondary">{teacherShort}</span>.
        </p>
      </div>
       <MobilePrimaryCTA label="Explore Tools Free" onClick={() => document.getElementById("tools-pro-grid")?.scrollIntoView({ behavior: "smooth", block: "start" })} />

       <div id="tools-pro-grid" className="grid gap-4 lg:grid-cols-[260px_1fr]">
        {/* Sidebar */}
        <aside className="space-y-3">
          <Button
            variant="default"
            className="w-full font-semibold rounded-xl h-9"
            onClick={() => setShowTutorPicker(true)}
          >
            <Users className="w-4 h-4 mr-2" />Change Teacher
          </Button>

          {/* Tutor card */}
          <div className="flex flex-col items-center py-3 px-3 bg-card rounded-2xl border shadow-sm">
            <AnimatedAvatar
              name={tutor.name}
              subtitle={tutor.role}
              isSpeaking={synth.isSpeaking}
              isThinking={isStreaming}
              gender={tutor.gender}
              size="md"
              imageSrc={tutor.imageSrc}
            />
            <div className="mt-2 text-center px-2">
              <p className="text-[11px] text-muted-foreground leading-relaxed italic line-clamp-2">"{tutor.intro}"</p>
            </div>
            <div className="mt-2 flex flex-wrap justify-center gap-1">
              {tutor.languages.map(l => (
                <span key={l} className="text-[10px] bg-muted rounded-full px-2 py-0.5 text-muted-foreground">{l}</span>
              ))}
            </div>
          </div>

          {/* Settings card */}
          <Card className="border shadow-sm">
            <CardContent className="pt-3 pb-3 space-y-3">
               <label className="block space-y-1">
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Student Name</span>
                <Input
                  value={profile.name}
                  onChange={(e) => updateProfile({ name: e.target.value })}
                  placeholder={user?.name ?? "Your name"}
                  className="h-8 text-sm"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Native language</span>
                <Select value={uiLang} onValueChange={(v) => { setUiLang(v); updateProfile({ preferredLanguage: v }); }}>
                  <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="English">🇬🇧 English</SelectItem>
                    <SelectItem value="Hindi">🇮🇳 Hindi</SelectItem>
                    {INDIAN_LANGUAGES.filter(l => l !== "Hindi").map(l => <SelectItem key={l} value={l}>{l}</SelectItem>)}
                  </SelectContent>
                </Select>
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Level</span>
                 <Select value={level} onValueChange={(v) => { setLevel(v); updateProfile({ englishLevel: v }); }}>
                  <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["Beginner", "Intermediate", "Advanced"].map(l => <SelectItem key={l} value={l}>{l}</SelectItem>)}
                  </SelectContent>
                </Select>
              </label>
            </CardContent>
          </Card>
        </aside>

        {/* Main content */}
        <main className="min-w-0 space-y-3">
          {/* Mode selector */}
          <div className="flex items-center gap-2 flex-wrap">
            {MODES.map(m => {
              const MIcon = m.icon;
              const active = mode === m.value;
              return (
                <button
                  key={m.value}
                  onClick={() => {
                    setMode(m.value as Mode);
                    setResult("");
                    setUsefulGeneration(null);
                    setPracticeAnswer("");
                    setPracticeError("");
                    setPracticeCompleted(false);
                    resetAI();
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all
                    ${active
                      ? "bg-orange-500 text-white border-orange-500 shadow-sm"
                      : "bg-white text-muted-foreground border-border hover:border-orange-300 hover:text-orange-600"
                    }`}
                >
                  <MIcon className="w-3 h-3 shrink-0" />
                  {m.label}
                </button>
              );
            })}
          </div>

          {activeMode && <p className="text-xs text-muted-foreground">{activeMode.desc}</p>}
          {aiError && <p role="alert" className="text-sm text-destructive">{aiError}</p>}

          {/* ── GRAMMAR FIX ── */}
          {mode === "grammar" && (
            <Card>
              <CardContent className="pt-3 space-y-2">
                <Textarea placeholder="Type or speak your text..." className="min-h-[80px] text-sm"
                  value={grammarInput} onChange={e => setGrammarInput(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey && grammarInput.trim() && !isStreaming) { e.preventDefault(); handleStream(`Fix grammar: "${grammarInput}". List each correction with brief ${uiLang} explanation.`, `Encouraging English teacher named ${teacherShort} for Indian ${level} learners. ${tutor.teachingStyle}.`, "Grammar Fix"); } }} />
                <div className="flex items-center gap-2">
                  <MicButton isListening={speech.isListening} isSupported={speech.isSupported}
                    onStart={() => speech.start(t => setGrammarInput(p => p + t))} onStop={speech.stop} />
                  {speech.interimTranscript && <span className="text-xs text-muted-foreground italic flex-1 truncate">{speech.interimTranscript}</span>}
                  <Button className="ml-auto font-bold" disabled={isStreaming || !grammarInput.trim()}
                    onClick={() => handleStream(
                      `Fix grammar: "${grammarInput}". List each correction with brief ${uiLang} explanation.`,
                      `Encouraging English teacher named ${teacherShort} for Indian ${level} learners. ${tutor.teachingStyle}.`,
                      "Grammar Fix"
                    )}>
                    {isStreaming ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <SpellCheck className="w-4 h-4 mr-2" />}
                    Fix Grammar
                  </Button>
                </div>
                {displayed && <ToolResultPanel {...resultContext} title="Corrections:" content={displayed} isSpeaking={synth.isSpeaking}
                  onSpeak={() => speak(displayed)} onStop={synth.stop}
                  onSave={() => saveResult("grammar", `Grammar: "${grammarInput.slice(0, 50)}"`, displayed)} saved={!!savedMap["grammar"]}
                  onDownload={() => downloadResult("grammar-fix")} />}
              </CardContent>
            </Card>
          )}

          {/* ── WRITE BETTER ── */}
          {mode === "write" && (
            <Card>
              <CardContent className="pt-3 space-y-2">
                <Textarea placeholder="Type your draft..." className="min-h-[80px] text-sm"
                  value={writeInput} onChange={e => setWriteInput(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey && writeInput.trim() && !isStreaming) { e.preventDefault(); handleStream(`Improve this to sound professional: "${writeInput}". Show improved version + 3 key changes made.`, `Writing coach named ${teacherShort} for Indian ${level} English learners. ${tutor.teachingStyle}.`, "Write Better"); } }} />
                <div className="flex items-center gap-2">
                  <MicButton isListening={speech.isListening} isSupported={speech.isSupported}
                    onStart={() => speech.start(t => setWriteInput(p => p + t))} onStop={speech.stop} />
                  <Button className="ml-auto font-bold" disabled={isStreaming || !writeInput.trim()}
                    onClick={() => handleStream(
                      `Improve this to sound professional: "${writeInput}". Show improved version + 3 key changes made.`,
                      `Writing coach named ${teacherShort} for Indian ${level} English learners. ${tutor.teachingStyle}.`,
                      "Write Better"
                    )}>
                    {isStreaming ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <PenLine className="w-4 h-4 mr-2" />}
                    Improve Writing
                  </Button>
                </div>
                {displayed && <ToolResultPanel {...resultContext} title="Improved Version:" content={displayed} isSpeaking={synth.isSpeaking}
                  onSpeak={() => speak(displayed)} onStop={synth.stop}
                  onSave={() => saveResult("write", `Write Better: "${writeInput.slice(0, 50)}"`, displayed)} saved={!!savedMap["write"]}
                  onDownload={() => downloadResult("write-better")} />}
              </CardContent>
            </Card>
          )}

          {/* ── VOCABULARY ── */}
          {mode === "vocab" && (
            <Card>
              <CardContent className="pt-3 space-y-2">
                <Input placeholder="Topic (e.g. Job Interview, Office, Technology)" className="h-9 text-sm"
                  value={vocabTopic} onChange={e => setVocabTopic(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter" && vocabTopic.trim() && !isStreaming) { handleStream(`8 English words for "${vocabTopic}" (${level} level). Format: word — ${uiLang} meaning — example sentence.`, `English teacher named ${teacherShort} for Indian job seekers. Practical, commonly-used vocabulary.`, `Vocabulary: ${vocabTopic}`); } }} />
                <Button className="font-bold w-full" disabled={isStreaming || !vocabTopic.trim()}
                  onClick={() => handleStream(
                    `8 English words for "${vocabTopic}" (${level} level). Format: word — ${uiLang} meaning — example sentence.`,
                    `English teacher named ${teacherShort} for Indian job seekers. Practical, commonly-used vocabulary.`,
                    `Vocabulary: ${vocabTopic}`
                  )}>
                  {isStreaming ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <BookOpen className="w-4 h-4 mr-2" />}
                  Generate Vocabulary
                </Button>
                {displayed && <ToolResultPanel {...resultContext} title={`Vocabulary (${uiLang} meanings):`} content={displayed} isSpeaking={synth.isSpeaking}
                  onSpeak={() => speak(displayed)} onStop={synth.stop}
                  onSave={() => saveResult("vocab", `Vocabulary: ${vocabTopic}`, displayed)} saved={!!savedMap["vocab"]}
                  onDownload={() => downloadResult("vocabulary")} />}
              </CardContent>
            </Card>
          )}

          {/* ── PRONUNCIATION ── */}
          {mode === "pronounce" && (
            <Card>
              <CardContent className="pt-3 space-y-2">
                <p className="text-xs text-muted-foreground">AI says the word — you repeat and practise.</p>
                <div className="flex gap-2">
                  <Input placeholder="English word or phrase to practise"
                    value={pronounceWord} onChange={e => setPronounceWord(e.target.value)} className="h-9 flex-1 text-sm"
                    onKeyDown={e => { if (e.key === "Enter" && pronounceWord.trim() && !isStreaming) { handleStream(`Pronunciation guide for "${pronounceWord}": phonetic spelling, syllable breakdown, ${uiLang} guide, common Indian mistakes, 3 example sentences.`, `Pronunciation coach named ${teacherShort} for Indian ${level} learners. Simple phonetics.`, `Pronunciation: ${pronounceWord}`); } }} />
                  <Button variant="outline" size="icon" className="h-11 w-11 shrink-0"
                    onClick={() => speak(pronounceWord, "English")} disabled={!pronounceWord.trim() || synth.isSpeaking}>
                    <Volume2 className="w-4 h-4" />
                  </Button>
                </div>
                <Button className="font-bold w-full" disabled={isStreaming || !pronounceWord.trim()}
                  onClick={() => handleStream(
                    `Pronunciation guide for "${pronounceWord}": phonetic spelling, syllable breakdown, ${uiLang} guide, common Indian mistakes, 3 example sentences.`,
                    `Pronunciation coach named ${teacherShort} for Indian ${level} learners. Simple phonetics.`,
                    `Pronunciation: ${pronounceWord}`
                  )}>
                  {isStreaming ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Volume2 className="w-4 h-4 mr-2" />}
                  Get Pronunciation Guide
                </Button>
                {displayed && <ToolResultPanel {...resultContext} title="Pronunciation Guide:" content={displayed} isSpeaking={synth.isSpeaking}
                  onSpeak={() => speak(displayed)} onStop={synth.stop}
                  onSave={() => saveResult("pronounce", `Pronunciation: ${pronounceWord}`, displayed)} saved={!!savedMap["pronounce"]}
                  onDownload={() => downloadResult("pronunciation-guide")} />}
              </CardContent>
            </Card>
          )}

          {/* ── DAILY LESSON ── */}
          {mode === "lesson" && (
            <Card>
              <CardContent className="pt-3 space-y-2">
                <p className="text-xs text-muted-foreground">A fresh lesson tailored to your level and native language.</p>
                <Button className="font-bold w-full h-10" disabled={isStreaming}
                  onClick={() => {
                    const LESSON_TOPICS = [
                      "Greetings and Professional Introductions","Workplace Emails and Messages","Telephone Etiquette","Presenting Ideas in Meetings","Job Interview Phrases","Describing Your Work Experience","Polite Disagreement at Work","Asking and Giving Directions","Numbers, Dates and Time","Shopping and Negotiating","Expressing Opinions Clearly","Talking About Health and Wellbeing","Travel and Transportation","Banking and Financial Terms","Media and Current Events","Sports and Recreation Vocabulary","Technology and Social Media","Family and Relationships","Food and Restaurant English","Education and Learning Terms","Describing People and Personalities","Office Small Talk","Following Instructions","Making and Refusing Requests","Apologies and Reconciliation","Reports and Data Language","Leadership and Teamwork Phrases","Problem-Solving Language","Celebrations and Social Events","Environmental and Science Terms",
                    ];
                     const candidateRole = profile.preferredRole || profile.careerGoal || "an Indian job seeker";
                     const candidateIndustry = profile.industryPreference || "the candidate's target industry";
                     // Keep topic variation, but anchor scenarios to the candidate's
                     // actual goal instead of assigning a random occupation.
                    const topic = LESSON_TOPICS[Math.floor(Math.random() * LESSON_TOPICS.length)]!;
                    const seed  = Math.random().toString(36).slice(2, 8);
                    handleStream(
                      `[uid:${seed}] Write a fresh ${level}-level English lesson on: "${topic}"
Tailor every example to a ${candidateRole} in ${candidateIndustry}, with experience level ${profile.experienceLevel || "not specified"}.

Write ONLY plain text. No *, **, #, ---, bullets, or markdown of any kind.

Structure:

1. TODAY'S TOPIC
                     Two sentences about "${topic}" and why it helps someone like a ${candidateRole}.

2. WHY IT MATTERS
                     Two specific real-life examples from a ${candidateRole}'s daily work or life.

3. KEY WORDS
                     Five English words for this topic. For each: the word, its ${uiLang} meaning, one example sentence from a ${candidateRole}'s world.

4. PRACTICE SENTENCES
 Two fill-in-the-blank exercises set in this candidate's situation. Show the answers below each.

5. TODAY'S TASK
One specific 10-minute speaking or writing activity the student can do right now.

Teach warmly and directly. No markdown at all.`,
                      `You are ${teacherShort}, an English teacher for Indian ${level} students. ${tutor.teachingStyle}. Native language: ${uiLang}. Every generation must feel completely fresh — different words, different sentences, different scenarios every time. Plain text only, numbered sections only.`,
                      `Daily Lesson: ${topic}`
                    );
                  }}>
                  {isStreaming ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : <GraduationCap className="w-5 h-5 mr-2" />}
                  Generate Today's Lesson
                </Button>
                {displayed && <ToolResultPanel {...resultContext} title={`${level} English Lesson:`} content={displayed} isSpeaking={synth.isSpeaking}
                  onSpeak={() => speak(stripMarkdownForSpeech(displayed), "English")} onStop={synth.stop}
                  onSave={() => saveResult("lesson", `Daily Lesson: ${level}`, displayed)} saved={!!savedMap["lesson"]}
                  onDownload={() => downloadResult("daily-lesson")} />}
              </CardContent>
            </Card>
          )}

          {/* ── INTERVIEW ENGLISH ── */}
          {mode === "interview_english" && (
            <Card>
              <CardContent className="pt-3 space-y-2">
                <p className="text-xs text-muted-foreground">Essential phrases and expressions for job interviews.</p>
                <Button className="font-bold w-full h-10" disabled={isStreaming}
                  onClick={() => handleStream(
                    `10 essential interview phrases for Indian ${level} learners. Each: the phrase — when to use it — ${uiLang} meaning — example in context.`,
                    `Career English coach named ${teacherShort} for Indian job seekers. Practical, interview-ready expressions. ${tutor.teachingStyle}.`,
                    "Interview English"
                  )}>
                  {isStreaming ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : <Briefcase className="w-5 h-5 mr-2" />}
                  Get Interview Phrases
                </Button>
                {displayed && <ToolResultPanel {...resultContext} title="Interview Phrases:" content={displayed} isSpeaking={synth.isSpeaking}
                  onSpeak={() => speak(stripMarkdownForSpeech(displayed), "English")} onStop={synth.stop}
                  onSave={() => saveResult("interview_eng", "Interview English Phrases", displayed)} saved={!!savedMap["interview_eng"]}
                  onDownload={() => downloadResult("interview-english")} />}
              </CardContent>
            </Card>
          )}

          {/* A result becomes progress only after the learner applies it. */}
          {usefulGeneration && usefulGeneration.mode === mode && !isStreaming && result && (
            <Card className="border-orange-200 bg-orange-50/40">
              <CardContent className="pt-4 space-y-4">
                <div className="flex items-start gap-2">
                  <ArrowRight className="w-4 h-4 mt-0.5 text-orange-600 shrink-0" />
                  <div>
                    <h2 className="text-sm font-bold text-secondary">Turn this result into improvement</h2>
                    <p className="text-xs text-muted-foreground">Review the takeaway, then apply it once. Completed practice is saved to your notebook.</p>
                  </div>
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="rounded-xl border bg-background p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      {mode === "grammar" || mode === "write" ? "Before" : "Your focus"}
                    </p>
                    <p className="mt-1 text-sm leading-relaxed">{usefulGeneration.source}</p>
                  </div>
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Takeaway from this result</p>
                    <p className="mt-1 text-sm leading-relaxed">{usefulGeneration.takeaway}</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <label htmlFor="follow-up-practice" className="text-sm font-semibold text-secondary">
                    One follow-up practice
                  </label>
                  <p className="text-xs text-muted-foreground">{PRACTICE_PROMPTS[mode]}</p>
                  <Textarea
                    id="follow-up-practice"
                    value={practiceAnswer}
                    onChange={event => {
                      setPracticeAnswer(event.target.value);
                      if (practiceError) setPracticeError("");
                    }}
                    disabled={practiceCompleted}
                    placeholder="Write your practice answer or specific learning note…"
                    className="min-h-[72px] bg-background text-sm"
                  />
                  {practiceError && <p className="text-xs text-destructive">{practiceError}</p>}
                  <Button
                    type="button"
                    onClick={completePractice}
                    disabled={practiceCompleted || practiceAnswer.trim().length < 12}
                    className="font-bold"
                  >
                    <CheckCircle2 className="w-4 h-4 mr-2" />
                    {practiceCompleted ? "Practice completed · +10 XP" : "Complete & save improvement"}
                  </Button>
                  <p className="text-[11px] text-muted-foreground">
                    XP is awarded for completing this application step, not for generating results.
                  </p>
                </div>
              </CardContent>
            </Card>
          )}

          {notebook.length > 0 && (
            <Card>
              <CardContent className="pt-4 space-y-3">
                <div className="flex items-center gap-2">
                  <NotebookPen className="w-4 h-4 text-orange-600" />
                  <div>
                    <h2 className="text-sm font-bold text-secondary">My improvement notebook</h2>
                    <p className="text-xs text-muted-foreground">Your latest useful takeaways and completed practice, saved on this device.</p>
                  </div>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {notebook.map(entry => (
                    <div key={entry.id} className="relative rounded-xl border bg-muted/20 p-3 pr-9">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-orange-700">{entry.title}</p>
                      <p className="mt-1 text-xs text-muted-foreground line-clamp-2">{entry.takeaway}</p>
                      <p className="mt-2 text-sm font-medium line-clamp-2">My practice: {entry.practice}</p>
                      <button
                        type="button"
                        onClick={() => removeNotebookEntry(entry.id)}
                        className="absolute right-2 top-2 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-destructive"
                        aria-label={`Remove ${entry.title} notebook entry`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </main>
      </div>
    </div>
  );
}
