import { usePracticeMemory } from "@/lib/use-practice-memory";
import { VoiceWording } from "@/lib/voice-wording";
import { CoachingControls } from "@/components/english/coaching-controls";
import { adaptTurn, pickMove, rateMove, addressInstruction, coachingMove, incompleteEnding, readPractice, rehearsal, resolveAddress, spokenAddress, turnTiming, updatePractice, weakReply, type Practice } from "@/lib/adaptive-practice";
import { WORD_MAP as practiceWords } from "@/lib/word-power";
import { lazy, Suspense, useMemo, useState, useCallback, useEffect, useRef } from "react";
import { Link } from "wouter";
import { Navbar } from "@/components/navbar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectLabel, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { INDIAN_LANGUAGES } from "@/lib/constants";
import { useAuth } from "@/lib/use-auth";
import { useToast } from "@/hooks/use-toast";
import { useCredits, startLiveBlock, pauseLiveBlock, resumeLiveBlock, tickLiveBlock, endLiveBlock, endLiveBlockBeacon, LIVE_BLOCK_SECONDS } from "@/lib/use-credits";
import { createLiveClock, pauseLiveClock, resumeLiveClock, getLiveClockMs, dueCreditBlocks, secondsUntilNextCredit, type LiveSessionClock } from "@/lib/live-session-clock";
import { useGuestTrial, guestLiveSecondsLeft, addGuestLiveSeconds } from "@/lib/guest-trial";
import { useProgress } from "@/lib/use-progress";
import { useGeminiStream } from "@/lib/use-gemini-stream";
import { requestTranslation, type TranslationLanguage } from "@/lib/use-translation";
import { useSpeechRecognition } from "@/lib/use-speech-recognition";
import { useGoogleTTS, unlockAudio, type GoogleSpeakOptions } from "@/lib/use-edge-tts";
import { useStudentProfile } from "@/lib/use-student-profile";
import { AnimatedAvatar } from "@/components/avatar";
import { TUTORS, getTutorById } from "@/lib/tutors";
import { PageMeta } from "@/components/page-meta";
import { MobilePrimaryCTA } from "@/components/mobile-primary-cta";
import { submitUserFeedback, trackFirstValue, trackFunnel, withAcquisition } from "@/lib/analytics";
import { exportConversationPdf, exportConversationWord } from "@/lib/export-conversation";
import {
  Mic, MessageCircle, Loader2, StopCircle, ChevronRight, ChevronDown,
  Users, FileText, FileDown, XCircle, Flame, Trophy, Globe, Volume2, HelpCircle,
  Radio, Play, Pause, Send, PhoneCall, BookOpen, Briefcase, AlertCircle, CheckCircle2,
} from "lucide-react";
import { stripMarkdownForSpeech, formatGeneratedText, mapEnglishLevel } from "@/lib/english-tools";
import { MicButton, TutorSelector } from "@/components/english/shared-ui";
import { WordPowerText, WordPowerPopup, CelebrationOverlay } from "@/components/english/word-power";
import { GuruHomeButton } from "@/components/navigation/guru-home-button";
import {
  CONVERSATION_STARTER_HOOKS,
  SESSION_FEEDBACK_MOODS,
  SESSION_FEEDBACK_TAGS,
  conversationOpening,
  explainLesson,
  feedbackInstruction,
  feedbackOptions,
  openingHints,
  recallInstruction,
  shouldUseSlowerPace,
} from "@/lib/live-coaching";
import { quickLesson, visualForConversation, spokenVisualRequest, teacherTurn, activityLesson, requestedVisual, resolveRequestedLesson, sameVisual, type ConversationTurn } from "@/lib/live-visuals";
import { illustrationFor, definitionFocus, illustratedWord } from "@/lib/cartoon-script";
import { LessonShelf } from "@/components/english/lesson-studio";
import { coachingTurn, spokenPractice, flowControl, freshPrompt, genericDrill, meaningSource, mediaRequest } from "@/lib/live-course";
import { useLiveVisuals } from "@/components/english/live-visual";
import { GuruLiveMission } from "@/components/english/guru-live-mission";
import { saveLanguageSettings } from "@/components/shared/language-sheet";
import {
  getWorkspaceCopy,
  HELPER_LANGUAGE_OPTIONS,
  getHelperLanguageDisplay,
  getScenarioRepliesForLanguage,
  getLevelCheckReplies,
  getTopicLabel,
  INSTANT_QUESTION_MEANINGS,
} from "@/lib/english-guru-ui";

const EnglishGuruRedesign = lazy(() => import("@/pages/english-guru-redesign"));
import {
  VoiceControlBar,
  SuggestedReplyChips,
  TutorBubble,
  GentleCoachStrip,
  ScenarioChips,
  SessionStatusPill,
  SCENARIOS,
  hasNativeScript,
  type SuggestedReply,
  type VoiceState,
  type CoachNote,
  type Scenario,
} from "@/components/english/live-ui";
import { useGamification } from "@/lib/use-gamification";
import { wordOfTheDay, type WordPowerEntry } from "@/lib/word-power";

const TUTOR_SPEAKING_STYLES: Record<string, string> = {
  priya: "Be warm, patient, and approachable. Explain things simply with relatable everyday examples.",
  rohit: "Be direct and practical without sounding strict. Give clear advice and realistic workplace examples when they fit the learner's question.",
  maya: "Be relaxed, thoughtful, and conversational. Use familiar everyday examples from Indian life when useful; avoid corporate jargon.",
  arjun: "Be lively and confident without overdoing enthusiasm. Keep examples practical, especially for interviews and everyday communication.",
  neha: "Be calm and attentive to pronunciation. Explain sounds clearly and at a comfortable pace without turning every reply into a drill.",
  rahul: "Be clear and logical when explaining grammar. Use short, relatable examples and explain the reason rather than reciting rules.",
};
// Brisk but natural classroom pace. Fast enough to feel responsive without
// sounding rushed; the live turn timing is unchanged.
const ENGLISH_GURU_SPEECH_RATE = 1.08;
const TUTOR_TTS_DELIVERY: Record<string, string> = {
  priya: "Warm, gently upbeat and reassuring. Speak like a patient teacher beside one learner; use expressive but subtle pitch changes.",
  rohit: "Confident, grounded Indian English with a crisp professional rhythm. Sound direct and approachable, not formal or announcer-like.",
  maya: "Calm, polished and thoughtful. Use smooth connected phrasing and restrained emphasis, like a relaxed business communication mentor.",
  arjun: "Energetic and encouraging with a lively conversational rhythm. Keep the delivery natural, never like a motivational speech.",
  neha: "Clear, gentle and precise. Keep pronunciation crisp while sounding like a person speaking naturally, not a pronunciation recording.",
  rahul: "Measured, clear and analytical. Use natural emphasis on key words, with no exaggerated pauses or classroom narration.",
};
const PRACTICE_STYLES = {
  conversation: { label: "Conversation", hindi: "बातचीत", direction: "Talk about the detail the learner just shared. Use a natural conversational recast only if it helps understanding. Give the learner space to lead." },
  coaching: { label: "Guided coaching", hindi: "कोच के साथ अभ्यास", direction: "Work on one useful phrase from the learner’s actual reply. If a change would help, model it briefly and invite a retry. Respond to that retry before moving on." },
  roleplay: { label: "Role-play", hindi: "रोल-प्ले", direction: "Take the other person's part in a realistic scene for the current topic. React in character to the learner's choice. Step out of character when they ask for help, then resume the scene." },
} as const;
type PracticeStyle = keyof typeof PRACTICE_STYLES;

const ENERGETIC_TUTOR_DIRECTION =
  "Sound like a real person having a thoughtful conversation, not a presenter or scripted chatbot. Listen to the exact point the learner made and respond to it directly. Use natural contractions, varied sentence lengths, and plain everyday language. Show warmth through relevant responses, not exaggerated praise or forced excitement. Avoid stock openings, repeated acknowledgements, corporate jargon, and unnecessary follow-up questions.";

function formatLiveTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function normalizeHelperLanguage(language: string): string {
  const value = language.trim();
  if (/^(?:gb|uk|us|indian)\s+english$/i.test(value)) return "English";
  return requestedHelperLanguage(value) ?? value;
}

const HELPER_LANGUAGE_ALIASES: Array<{ name: string; patterns: RegExp[] }> = [
  { name: "Hindi", patterns: [/\bhindi\b/i, /हिंदी|हिन्दी/u] },
  { name: "Marathi", patterns: [/\bmarathi\b/i, /मराठी/u] },
  { name: "Tamil", patterns: [/\btamil\b/i, /தமிழ்/u] },
  { name: "Telugu", patterns: [/\btelugu\b/i, /తెలుగు/u] },
  { name: "Bengali", patterns: [/\bbengali\b/i, /বাংলা|বাঙলা/u] },
  { name: "Gujarati", patterns: [/\bgujarati\b/i, /ગુજરાતી/u] },
  { name: "Kannada", patterns: [/\bkannada\b/i, /ಕನ್ನಡ/u] },
  { name: "Malayalam", patterns: [/\bmalayalam\b/i, /മലയാളം/u] },
  { name: "Punjabi", patterns: [/\bpunjabi\b/i, /ਪੰਜਾਬੀ/u] },
  { name: "Odia", patterns: [/\bodia\b|\boriya\b/i, /ଓଡ଼ିଆ|ଓଡିଆ/u] },
  { name: "Assamese", patterns: [/\bassamese\b/i, /অসমীয়া|অসমিয়া/u] },
  { name: "Urdu", patterns: [/\burdu\b/i, /اردو/u] },
  { name: "English", patterns: [/\benglish\b/i, /अंग्रेज़ी|ইংরেজি/u] },
];

function requestedHelperLanguage(text: string): string | null {
  return HELPER_LANGUAGE_ALIASES.find(({ patterns }) => patterns.some((pattern) => pattern.test(text)))?.name ?? null;
}

function isDirectHelperLanguageCommand(text: string): boolean {
  return (
    /\b(?:speak|talk|switch|use|respond|reply)\b/i.test(text)
    || /(?:पूरा|पूरी|पूर्ण|सिर्फ|केवल|स्पष्ट|ठीक\s*से|पूर्णपणे|फक्त)?.{0,24}(?:बोलो|बोलिए|बोला|सांगा|उत्तर\s*द्या|समजावून\s*सांगा)|(?:பேசு|பேசுங்கள்|பதில்\s*சொல்லுங்கள்)|(?:మాట్లాడు|మాట్లాడండి|చెప్పండి)|(?:বলুন|বলো)|(?:બોલો|કહો)|(?:ಮಾತನಾಡಿ|ಹೇಳಿ)|(?:സംസാരിക്കൂ|പറയൂ)|(?:ਬੋਲੋ|ਦੱਸੋ)|(?:କୁହନ୍ତୁ|କହନ୍ତୁ)|(?:কওক|কওঁক)|(?:بولیں|بات\s*کریں)/u.test(text)
  );
}

function isExplanationRequest(text: string): boolean {
  return (
    /\b(?:explain|clarify|help\s+me\s+understand|what\s+does.+mean|what\s+is\s+the\s+meaning)\b/i.test(text)
    || /(?:समझाओ|समझाइए|समजाव|स्पष्ट\s*करा|விளக்க|వివరించ|বোঝাও|বুঝিয়ে|સમજાવ|ವಿವರಿಸಿ|വിശദീകരി|ਸਮਝਾ|ବୁଝା|বুজাই|سمجھائیں)/u.test(text)
  );
}

function isNonReferentialTutorMessage(text: string): boolean {
  const normalized = text.replace(/\s+/g, " ").trim();
  return (
    isTranslationRecoveryMessage(normalized)
    || looksLikeGenericNativeAcknowledgement(normalized)
    || /\b(?:i(?:'m| am)\s+ready|absolutely.{0,30}ready|take\s+your\s+time|are\s+you\s+still\s+there)\b/i.test(normalized)
    || /\b(?:what|which).{0,50}(?:sentence|question|word|phrase).{0,40}(?:explain|translate|meaning)\b/i.test(normalized)
    || /\b(?:what|which).{0,30}(?:sentence|question|word|phrase).{0,30}(?:do\s+you\s+mean|are\s+you\s+referring\s+to|want)\b/i.test(normalized)
  );
}

function refersToTutorQuestion(text: string): boolean {
  return (
    /\b(?:(?:this|that|the|your)\s+question|(?:question|what)\s+you\s+asked|what\s+you\s+asked\s+me)\b/i.test(text)
    || /(?:आपने|तुमने).{0,20}(?:सवाल|प्रश्न).{0,20}(?:पूछा|किया)/u.test(text)
  );
}

function isReferentCorrection(text: string): boolean {
  return (
    refersToTutorQuestion(text)
    && (
      /\b(?:no|not\s+that|i\s+mean|i\s+meant|referring\s+to|talking\s+about)\b/i.test(text)
      || /(?:नहीं|मतलब|मेरा\s+मतलब)/u.test(text)
    )
  );
}

function resolveReferencedMessage(
  history: Array<{ role: "user" | "ai"; text: string }>,
  requestText: string,
  fallback: string,
): string {
  const wantsQuestion = refersToTutorQuestion(requestText);
  const candidates = [...history].reverse().filter((item) =>
    item.text.trim().length > 0
    && !(item.role === "user" && (
      isTranslationCommand(item.text)
      || isExplanationRequest(item.text)
      || isReferentCorrection(item.text)
    ))
    && !(item.role === "ai" && isNonReferentialTutorMessage(item.text)),
  );
  if (wantsQuestion) {
    const latestQuestion = candidates.find((item) => item.role === "ai" && item.text.includes("?"));
    if (latestQuestion) return latestQuestion.text;
  }
  return candidates[0]?.text ?? fallback;
}

function extractTranslationSource(text: string, previousConversationMessage: string): string {
  // Pull an explicit English word/phrase out of mixed-language requests such as
  // “Immediately को Marathi में क्या बोलते हैं?”. Function words are not a
  // translation source; when the learner says “this/that”, use the teacher's
  // latest real English sentence instead.
  if (
    refersToTutorQuestion(text)
    || /\b(?:this|that|it)(?:\s+(?:word|phrase|sentence|question))?\b/i.test(text)
  ) {
    return normalizeTranslationSource(previousConversationMessage);
  }
  const ignored = new Set([
    "a", "an", "the", "can", "could", "please", "you", "i", "me", "my", "is",
    "are", "do", "does", "did", "what", "this", "that", "these", "those",
    "say", "speak", "read", "repeat", "tell", "explain", "translate", "meaning",
    "mean", "in", "into", "to", "using", "of", "for", "how", "word",
    "sentence", "phrase", "question",
  ]);
  const explicitWords = (text.match(/[A-Za-z][A-Za-z'-]*/g) ?? [])
    .map((word) => word.toLowerCase())
    .filter((word) => !ignored.has(word) && !HELPER_LANGUAGE_ALIASES.some(({ name }) => name.toLowerCase() === word));
  if (explicitWords.length > 0) {
    return normalizeTranslationSource(explicitWords.join(" "));
  }
  return normalizeTranslationSource(previousConversationMessage);
}

function normalizeTranslationSource(source: string): string {
  const normalized = source.trim().replace(/\s+/g, " ");
  // Learners often join two English words when speaking. Treat this common
  // spelling of "strong growth" as the phrase they intended, rather than
  // sending an unknown token to the translator and then showing an unrelated
  // clarification.
  if (/^strongrowth$/i.test(normalized)) return "strong growth";
  return normalized;
}

const KNOWN_TRANSLATION_FALLBACKS: Record<string, Record<string, string>> = {
  "strong growth": {
    Hindi: "मज़बूत विकास",
    Marathi: "भक्कम वाढ",
    Tamil: "வலுவான வளர்ச்சி",
    Telugu: "బలమైన వృద్ధి",
    Bengali: "শক্তিশালী বৃদ্ধি",
    Gujarati: "મજબૂત વૃદ્ધિ",
    Kannada: "ಬಲವಾದ ಬೆಳವಣಿಗೆ",
    Malayalam: "ശക്തമായ വളർച്ച",
    Punjabi: "ਮਜ਼ਬੂਤ ਵਿਕਾਸ",
    Odia: "ଦୃଢ଼ ବିକାଶ",
    Assamese: "শক্তিশালী বৃদ্ধি",
    Urdu: "مضبوط ترقی",
  },
};

function isTranslationRecoveryMessage(text: string): boolean {
  const normalized = text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  return (
    looksLikeGenericNativeAcknowledgement(text)
    || normalized.includes("couldn t form that translation")
    || normalized.includes("not sure what you meant")
    || normalized.includes("not quite sure what you meant")
    || normalized.includes("say that again in english")
    || normalized.includes("say the sentence once more")
    || normalized.includes("need the sentence or word")
    || Object.values(NATIVE_TRANSLATION_CLARIFICATIONS).some(({ male, female }) =>
      [male, female].some((message) =>
        message
          .toLowerCase()
          .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ")
          .replace(/\s+/g, " ")
          .trim() === normalized,
      ),
    )
  );
}

function isTranslationCommand(text: string): boolean {
  return Boolean(
    requestedHelperLanguage(text)
    && (
      /\b(?:translate|meaning|mean|this|that|sentence|phrase|question|word)\b/i.test(text)
      || /\b(?:say|speak|read|repeat|tell|explain)\b.{0,70}\b(?:in|into|to|using)\b/i.test(text)
    )
  );
}

function isNativeTranslationRequest(text: string, targetLanguage: string, hasPreviousTeacherMessage: boolean): boolean {
  const hasLanguageName = requestedHelperLanguage(text) === targetLanguage;
  const sourceWords = (text.match(/[A-Za-z][A-Za-z'-]*/g) ?? [])
    .map((word) => word.toLowerCase())
    .filter((word) => !new Set([
      "a", "an", "the", "can", "could", "please", "you", "i", "me", "my", "is",
      "are", "do", "does", "did", "what", "this", "that", "these", "those",
      "say", "speak", "read", "repeat", "tell", "explain", "translate", "meaning",
      "mean", "in", "into", "to", "using", "of", "for", "how", "word",
      "sentence", "phrase", "question",
    ]).has(word))
    .filter((word) => !HELPER_LANGUAGE_ALIASES.some(({ name }) => name.toLowerCase() === word));
  const hasSourceReference = /\b(?:this|that|sentence|phrase|question|what)\b/i.test(text);
  const asksInEnglish =
    /\b(?:translate|meaning|mean)\b/i.test(text)
    || /\bwhat\s+(?:is|does|do|did)\b/i.test(text)
    || /\bhow\s+(?:do|does|can)\b/i.test(text)
    || (
      /(?:say|speak|read|repeat|tell|explain)\b.{0,70}\b(?:in|into|to|using)\b/i.test(text)
      && (sourceWords.length > 0 || hasSourceReference)
    );
  const asksInNativeScript = /(?:मतलब|अर्थ|क्या\s+बोलते|कैसे\s+कहते|काय\s+म्हणतात|कसा\s+म्हणतात|எப்படி|என்ன\s+அர்த்தம்|ఏమని|ఎలా\s+చెప్ప|মানে|অর্থ|શું\s+કહેવાય|ಅರ್ಥ|ಹೇಗೆ\s+ಹೇಳ|അർത്ഥം|എങ്ങനെ\s+പറയ|ਕੀ\s+ਕਹਿੰਦੇ|କଣ\s+କୁହାଯାଏ|মানে|معنی)/u.test(text);
  // Learners often combine the target language's postposition with an
  // English/native explanation verb, e.g. “मराठी में explain करो” or
  // “मराठीत समजावून सांगा”. This is an explanation/translation request, not
  // merely a request to switch the tutor's helper language.
  const asksMixedLanguageExplanation =
    hasLanguageName
    && /(?:में|मध्ये|मराठीत|हिंदी\s+में|தமிழில்|తెలుగులో|బెంగాలీలో|ગુજરાતીમાં|ಕನ್ನಡದಲ್ಲಿ|മലയാളത്തിൽ|ਪੰਜਾਬੀ\s+ਵਿੱਚ|ଓଡ଼ିଆରେ|অসমীয়াত|اردو\s+میں)/u.test(text)
    && (
      /\b(?:explain|translate|meaning|mean)\b/i.test(text)
      || /(?:समझाओ|समजाव|स्पष्ट\s*करा|விளக்க|వివరించ|বোঝাও|સમજાવ|ವಿವರಿಸಿ|വിശദീകരി|ਸਮਝਾ|ବୁଝାଅ|বুজাই|سمجھائیں)/u.test(text)
    );
  const asksWhatIsThis = /what\s+is\s+(?:this|that)|what\s+does\s+(?:this|that)\s+mean/i.test(text);
  const asksForEnglishRendering =
    targetLanguage === "English"
    && /(?:बोलो|बोलिए|कहो|कहिए|बताओ|बताइए|करो|करिए|translate|say|speak)/iu.test(text)
    && /(?:sentence|वाक्य|इसको|इसे|यह|जो|पहले|English|अंग्रेज़ी)/iu.test(text);
  return Boolean(
    (hasLanguageName && (asksInEnglish || asksWhatIsThis || asksInNativeScript || asksMixedLanguageExplanation))
    || (hasLanguageName && asksForEnglishRendering)
    || (
      targetLanguage !== "English"
      && hasPreviousTeacherMessage
      && asksInEnglish
      && hasSourceReference
    )
    || (hasPreviousTeacherMessage && asksInNativeScript),
  );
}

function alignTutorGender(text: string, voiceGender: "male" | "female"): string {
  if (voiceGender === "female") {
    return text
      .replace(/\bsamajh\s+j(a|ā)unga\b/gi, "samajh jaungi")
      .replace(/\bkarunga\b/gi, "karungi")
      .replace(/\bkahunga\b/gi, "kahungi")
      .replace(/\bbataunga\b/gi, "bataungi")
      .replace(/\bdunga\b/gi, "dungi")
      .replace(/समझ जाऊँगा/g, "समझ जाऊँगी")
      .replace(/करूँगा/g, "करूँगी")
      .replace(/कहूँगा/g, "कहूँगी")
      .replace(/बताऊँगा/g, "बताऊँगी");
  }
  return text
    .replace(/\bsamajh\s+jaungi\b/gi, "samajh jaunga")
    .replace(/\bkarungi\b/gi, "karunga")
    .replace(/\bkahungi\b/gi, "kahunga")
    .replace(/\bbataungi\b/gi, "bataunga")
    .replace(/\bdungi\b/gi, "dunga")
    .replace(/समझ जाऊँगी/g, "समझ जाऊँगा")
    .replace(/करूँगी/g, "करूँगा")
    .replace(/कहूँगी/g, "कहूँगा")
    .replace(/बताऊँगी/g, "बताऊँगा");
}

const NATIVE_RETRY_FALLBACKS: Record<string, { male: string; female: string }> = {
  Hindi: {
    male: "मैं अभी आपकी बात का सही जवाब नहीं दे पाया। कृपया आख़िरी वाक्य एक बार फिर कहें; मैं उसी का सीधा जवाब दूँगा।",
    female: "मैं अभी आपकी बात का सही जवाब नहीं दे पाई। कृपया आख़िरी वाक्य एक बार फिर कहें; मैं उसी का सीधा जवाब दूँगी।",
  },
  Marathi: { male: "समजलं. चला, हळूहळू सराव करूया.", female: "समजलं. चला, हळूहळू सराव करूया." },
  Tamil: { male: "புரிந்தது. மெதுவாகப் பயிற்சி செய்வோம்.", female: "புரிந்தது. மெதுவாகப் பயிற்சி செய்வோம்." },
  Telugu: { male: "అర్థమైంది. నెమ్మదిగా సాధన చేద్దాం.", female: "అర్థమైంది. నెమ్మదిగా సాధన చేద్దాం." },
  Bengali: { male: "বুঝতে পেরেছি। চলুন ধীরে ধীরে অনুশীলন করি।", female: "বুঝতে পেরেছি। চলুন ধীরে ধীরে অনুশীলন করি।" },
  Gujarati: { male: "સમજાયું. ચાલો ધીમે ધીમે અભ્યાસ કરીએ.", female: "સમજાયું. ચાલો ધીમે ધીમે અભ્યાસ કરીએ." },
  Kannada: { male: "ಅರ್ಥವಾಯಿತು. ನಿಧಾನವಾಗಿ ಅಭ್ಯಾಸ ಮಾಡೋಣ.", female: "ಅರ್ಥವಾಯಿತು. ನಿಧಾನವಾಗಿ ಅಭ್ಯಾಸ ಮಾಡೋಣ." },
  Malayalam: { male: "മനസ്സിലായി. നമുക്ക് പതുക്കെ പരിശീലിക്കാം.", female: "മനസ്സിലായി. നമുക്ക് പതുക്കെ പരിശീലിക്കാം." },
  Punjabi: { male: "ਸਮਝ ਗਿਆ। ਆਓ ਹੌਲੀ-ਹੌਲੀ ਅਭਿਆਸ ਕਰੀਏ.", female: "ਸਮਝ ਗਈ। ਆਓ ਹੌਲੀ-ਹੌਲੀ ਅਭਿਆਸ ਕਰੀਏ." },
  Odia: { male: "ବୁଝିଲି। ଚାଲନ୍ତୁ ଧୀରେ ଧୀରେ ଅଭ୍ୟାସ କରିବା।", female: "ବୁଝିଲି। ଚାଲନ୍ତୁ ଧୀରେ ଧୀରେ ଅଭ୍ୟାସ କରିବା।" },
  Assamese: { male: "বুজিলোঁ। আহক লাহে লাহে অনুশীলন কৰোঁ।", female: "বুজিলোঁ। আহক লাহে লাহে অনুশীলন কৰোঁ।" },
  Urdu: { male: "سمجھ گیا۔ آئیے آہستہ آہستہ مشق کرتے ہیں۔", female: "سمجھ گئی۔ آئیے آہستہ آہستہ مشق کرتے ہیں۔" },
};

const NATIVE_TRANSLATION_CLARIFICATIONS: Record<string, { male: string; female: string }> = {
  English: {
    male: "Could you say that once more? I am listening.",
    female: "Could you say that once more? I am listening.",
  },
  Hindi: {
    male: "कृपया वह अंग्रेज़ी वाक्य फिर से बोलिए। मैं उसे हिंदी में साफ़-साफ़ बताऊँगा।",
    female: "कृपया वह अंग्रेज़ी वाक्य फिर से बोलिए। मैं उसे हिंदी में साफ़-साफ़ बताऊँगी।",
  },
  Marathi: {
    male: "कृपया ते इंग्रजी वाक्य पुन्हा सांगा. मी त्याचा अर्थ मराठीत स्पष्टपणे सांगेन.",
    female: "कृपया ते इंग्रजी वाक्य पुन्हा सांगा. मी त्याचा अर्थ मराठीत स्पष्टपणे सांगेन.",
  },
  Tamil: {
    male: "தயவுசெய்து அந்த ஆங்கில வாக்கியத்தை மீண்டும் சொல்லுங்கள். அதைத் தெளிவாக தமிழில் சொல்கிறேன்.",
    female: "தயவுசெய்து அந்த ஆங்கில வாக்கியத்தை மீண்டும் சொல்லுங்கள். அதைத் தெளிவாக தமிழில் சொல்கிறேன்.",
  },
  Telugu: {
    male: "దయచేసి ఆ ఇంగ్లీష్ వాక్యాన్ని మళ్లీ చెప్పండి. దాన్ని తెలుగులో స్పష్టంగా చెబుతాను.",
    female: "దయచేసి ఆ ఇంగ్లీష్ వాక్యాన్ని మళ్లీ చెప్పండి. దాన్ని తెలుగులో స్పష్టంగా చెబుతాను.",
  },
  Bengali: {
    male: "দয়া করে ইংরেজি বাক্যটি আবার বলুন। আমি সেটি বাংলায় পরিষ্কার করে বলব।",
    female: "দয়া করে ইংরেজি বাক্যটি আবার বলুন। আমি সেটি বাংলায় পরিষ্কার করে বলব।",
  },
  Gujarati: {
    male: "કૃપા કરીને તે અંગ્રેજી વાક્ય ફરી કહો. હું તેનો અર્થ ગુજરાતીમાં સ્પષ્ટ રીતે કહીશ.",
    female: "કૃપા કરીને તે અંગ્રેજી વાક્ય ફરી કહો. હું તેનો અર્થ ગુજરાતીમાં સ્પષ્ટ રીતે કહીશ.",
  },
  Kannada: {
    male: "ದಯವಿಟ್ಟು ಆ ಇಂಗ್ಲಿಷ್ ವಾಕ್ಯವನ್ನು ಮತ್ತೊಮ್ಮೆ ಹೇಳಿ. ಅದರ ಅರ್ಥವನ್ನು ಕನ್ನಡದಲ್ಲಿ ಸ್ಪಷ್ಟವಾಗಿ ಹೇಳುತ್ತೇನೆ.",
    female: "ದಯವಿಟ್ಟು ಆ ಇಂಗ್ಲಿಷ್ ವಾಕ್ಯವನ್ನು ಮತ್ತೊಮ್ಮೆ ಹೇಳಿ. ಅದರ ಅರ್ಥವನ್ನು ಕನ್ನಡದಲ್ಲಿ ಸ್ಪಷ್ಟವಾಗಿ ಹೇಳುತ್ತೇನೆ.",
  },
  Malayalam: {
    male: "ദയവായി ആ ഇംഗ്ലീഷ് വാക്യം ഒരിക്കൽ കൂടി പറയൂ. അതിന്റെ അർത്ഥം മലയാളത്തിൽ വ്യക്തമായി പറയാം.",
    female: "ദയവായി ആ ഇംഗ്ലീഷ് വാക്യം ഒരിക്കൽ കൂടി പറയൂ. അതിന്റെ അർത്ഥം മലയാളത്തിൽ വ്യക്തമായി പറയാം.",
  },
  Punjabi: {
    male: "ਕਿਰਪਾ ਕਰਕੇ ਉਹ ਅੰਗਰੇਜ਼ੀ ਵਾਕ ਦੁਬਾਰਾ ਦੱਸੋ। ਮੈਂ ਉਸਦਾ ਅਰਥ ਪੰਜਾਬੀ ਵਿੱਚ ਸਪਸ਼ਟ ਕਰਾਂਗਾ।",
    female: "ਕਿਰਪਾ ਕਰਕੇ ਉਹ ਅੰਗਰੇਜ਼ੀ ਵਾਕ ਦੁਬਾਰਾ ਦੱਸੋ। ਮੈਂ ਉਸਦਾ ਅਰਥ ਪੰਜਾਬੀ ਵਿੱਚ ਸਪਸ਼ਟ ਕਰਾਂਗੀ।",
  },
  Odia: {
    male: "ଦୟାକରି ସେହି ଇଂରାଜୀ ବାକ୍ୟଟି ପୁଣି କୁହନ୍ତୁ। ମୁଁ ତାହାର ଅର୍ଥ ଓଡ଼ିଆରେ ସ୍ପଷ୍ଟ ଭାବେ କହିବି।",
    female: "ଦୟାକରି ସେହି ଇଂରାଜୀ ବାକ୍ୟଟି ପୁଣି କୁହନ୍ତୁ। ମୁଁ ତାହାର ଅର୍ଥ ଓଡ଼ିଆରେ ସ୍ପଷ୍ଟ ଭାବେ କହିବି।",
  },
  Assamese: {
    male: "অনুগ্ৰহ কৰি সেই ইংৰাজী বাক্যটো আকৌ কওক। মই তাৰ অৰ্থ অসমীয়াত স্পষ্টকৈ ক'ম।",
    female: "অনুগ্ৰহ কৰি সেই ইংৰাজী বাক্যটো আকৌ কওক। মই তাৰ অৰ্থ অসমীয়াত স্পষ্টকৈ ক'ম।",
  },
  Urdu: {
    male: "براہِ کرم وہ انگریزی جملہ دوبارہ کہیں۔ میں اس کا مطلب اردو میں واضح طور پر بتاؤں گا۔",
    female: "براہِ کرم وہ انگریزی جملہ دوبارہ کہیں۔ میں اس کا مطلب اردو میں واضح طور پر بتاؤں گی۔",
  },
};

const NATIVE_LANGUAGE_CONFIRMATIONS: Record<string, { male: string; female: string }> = {
  Hindi: {
    male: "हाँ, मैं साफ़ और सही हिंदी में आपकी मदद करूँगा। आप अटकें तो मैं हिंदी में समझाऊँगा और फिर हम अंग्रेज़ी का अभ्यास जारी रखेंगे।",
    female: "हाँ, मैं साफ़ और सही हिंदी में आपकी मदद करूँगी। आप अटकें तो मैं हिंदी में समझाऊँगी और फिर हम अंग्रेज़ी का अभ्यास जारी रखेंगे।",
  },
  Marathi: { male: "हो, मी स्पष्ट आणि योग्य मराठीत तुमची मदत करेन. तुम्ही अडकलात तर मी मराठीत समजावून सांगेन आणि आपण इंग्रजीचा सराव सुरू ठेवू.", female: "हो, मी स्पष्ट आणि योग्य मराठीत तुमची मदत करेन. तुम्ही अडकलात तर मी मराठीत समजावून सांगेन आणि आपण इंग्रजीचा सराव सुरू ठेवू." },
  Tamil: { male: "ஆம், நான் தெளிவான தமிழில் உங்களுக்கு உதவுவேன். நீங்கள் சிக்கிக்கொண்டால் தமிழில் விளக்கி, மீண்டும் ஆங்கிலப் பயிற்சியைத் தொடர்வோம்.", female: "ஆம், நான் தெளிவான தமிழில் உங்களுக்கு உதவுவேன். நீங்கள் சிக்கிக்கொண்டால் தமிழில் விளக்கி, மீண்டும் ஆங்கிலப் பயிற்சியைத் தொடர்வோம்." },
  Telugu: { male: "అవును, నేను స్పష్టమైన తెలుగులో మీకు సహాయం చేస్తాను. మీరు ఇబ్బంది పడితే తెలుగులో వివరించి, మళ్లీ ఇంగ్లీష్ సాధన కొనసాగిస్తాం.", female: "అవును, నేను స్పష్టమైన తెలుగులో మీకు సహాయం చేస్తాను. మీరు ఇబ్బంది పడితే తెలుగులో వివరించి, మళ్లీ ఇంగ్లీష్ సాధన కొనసాగిస్తాం." },
  Bengali: { male: "হ্যাঁ, আমি পরিষ্কার বাংলায় আপনাকে সাহায্য করব। আপনি আটকে গেলে বাংলায় বুঝিয়ে আবার ইংরেজি অনুশীলন চালিয়ে যাব।", female: "হ্যাঁ, আমি পরিষ্কার বাংলায় আপনাকে সাহায্য করব। আপনি আটকে গেলে বাংলায় বুঝিয়ে আবার ইংরেজি অনুশীলন চালিয়ে যাব।" },
  Gujarati: { male: "હા, હું સ્પષ્ટ ગુજરાતીમાં તમારી મદદ કરીશ. તમે અટકી જાઓ તો ગુજરાતીમાં સમજાવીને ફરી અંગ્રેજીનો અભ્યાસ ચાલુ રાખીશું.", female: "હા, હું સ્પષ્ટ ગુજરાતીમાં તમારી મદદ કરીશ. તમે અટકી જાઓ તો ગુજરાતીમાં સમજાવીને ફરી અંગ્રેજીનો અભ્યાસ ચાલુ રાખીશું." },
  Kannada: { male: "ಹೌದು, ನಾನು ಸ್ಪಷ್ಟವಾದ ಕನ್ನಡದಲ್ಲಿ ನಿಮಗೆ ಸಹಾಯ ಮಾಡುತ್ತೇನೆ. ನೀವು ಸಿಲುಕಿಕೊಂಡರೆ ಕನ್ನಡದಲ್ಲಿ ವಿವರಿಸಿ ಮತ್ತೆ ಇಂಗ್ಲಿಷ್ ಅಭ್ಯಾಸ ಮುಂದುವರಿಸುತ್ತೇವೆ.", female: "ಹೌದು, ನಾನು ಸ್ಪಷ್ಟವಾದ ಕನ್ನಡದಲ್ಲಿ ನಿಮಗೆ ಸಹಾಯ ಮಾಡುತ್ತೇನೆ. ನೀವು ಸಿಲುಕಿಕೊಂಡರೆ ಕನ್ನಡದಲ್ಲಿ ವಿವರಿಸಿ ಮತ್ತೆ ಇಂಗ್ಲಿಷ್ ಅಭ್ಯಾಸ ಮುಂದುವರಿಸುತ್ತೇವೆ." },
  Malayalam: { male: "അതെ, ഞാൻ വ്യക്തമായ മലയാളത്തിൽ നിങ്ങളെ സഹായിക്കാം. നിങ്ങൾക്ക് ബുദ്ധിമുട്ടുണ്ടെങ്കിൽ മലയാളത്തിൽ വിശദീകരിച്ച് വീണ്ടും ഇംഗ്ലീഷ് പരിശീലനം തുടരും.", female: "അതെ, ഞാൻ വ്യക്തമായ മലയാളത്തിൽ നിങ്ങളെ സഹായിക്കാം. നിങ്ങൾക്ക് ബുദ്ധിമുട്ടുണ്ടെങ്കിൽ മലയാളത്തിൽ വിശദീകരിച്ച് വീണ്ടും ഇംഗ്ലീഷ് പരിശീലനം തുടരും." },
  Punjabi: { male: "ਹਾਂ, ਮੈਂ ਸਾਫ਼ ਪੰਜਾਬੀ ਵਿੱਚ ਤੁਹਾਡੀ ਮਦਦ ਕਰਾਂਗਾ। ਜੇ ਤੁਸੀਂ ਅਟਕੋ ਤਾਂ ਪੰਜਾਬੀ ਵਿੱਚ ਸਮਝਾ ਕੇ ਅਸੀਂ ਅੰਗਰੇਜ਼ੀ ਦੀ ਅਭਿਆਸ ਜਾਰੀ ਰੱਖਾਂਗੇ।", female: "ਹਾਂ, ਮੈਂ ਸਾਫ਼ ਪੰਜਾਬੀ ਵਿੱਚ ਤੁਹਾਡੀ ਮਦਦ ਕਰਾਂਗੀ। ਜੇ ਤੁਸੀਂ ਅਟਕੋ ਤਾਂ ਪੰਜਾਬੀ ਵਿੱਚ ਸਮਝਾ ਕੇ ਅਸੀਂ ਅੰਗਰੇਜ਼ੀ ਦੀ ਅਭਿਆਸ ਜਾਰੀ ਰੱਖਾਂਗੇ।" },
  Odia: { male: "ହଁ, ମୁଁ ସ୍ପଷ୍ଟ ଓଡ଼ିଆରେ ଆପଣଙ୍କୁ ସାହାଯ୍ୟ କରିବି। ଆପଣ ଅଟକିଗଲେ ଓଡ଼ିଆରେ ବୁଝାଇ ପୁଣି ଇଂରାଜୀ ଅଭ୍ୟାସ କରିବା।", female: "ହଁ, ମୁଁ ସ୍ପଷ୍ଟ ଓଡ଼ିଆରେ ଆପଣଙ୍କୁ ସାହାଯ୍ୟ କରିବି। ଆପଣ ଅଟକିଗଲେ ଓଡ଼ିଆରେ ବୁଝାଇ ପୁଣି ଇଂରାଜୀ ଅଭ୍ୟାସ କରିବା।" },
  Assamese: { male: "হয়, মই স্পষ্ট অসমীয়াত আপোনাক সহায় কৰিম। আপুনি ৰৈ গ’লে অসমীয়াত বুজাই আকৌ ইংৰাজী অনুশীলন কৰিম।", female: "হয়, মই স্পষ্ট অসমীয়াত আপোনাক সহায় কৰিম। আপুনি ৰৈ গ’লে অসমীয়াত বুজাই আকৌ ইংৰাজী অনুশীলন কৰিম।" },
  Urdu: { male: "جی ہاں، میں صاف اور درست اردو میں آپ کی مدد کروں گا۔ اگر آپ رک جائیں تو میں اردو میں سمجھاؤں گا اور پھر انگریزی کی مشق جاری رکھیں گے۔", female: "جی ہاں، میں صاف اور درست اردو میں آپ کی مدد کروں گی۔ اگر آپ رک جائیں تو میں اردو میں سمجھاؤں گی اور پھر انگریزی کی مشق جاری رکھیں گے۔" },
};

function looksLikeGenericNativeAcknowledgement(text: string): boolean {
  const normalized = text.replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim().toLowerCase();
  return [
    "समझ गया चलिए धीरे धीरे अभ्यास करते हैं",
    "समझ गई चलिए धीरे धीरे अभ्यास करते हैं",
    "अर्थमైంది నెమ్మదిగా సాధన చేద్దాం",
    "புரிந்தது மெதுவாக பயிற்சி செய்வோம்",
    "समजलं चला हळूहळू सराव करूया",
    "i understand lets practise slowly",
    "i understand let us practise slowly",
  ].some((phrase) => normalized.includes(phrase))
    || /^(?:समझ गया|समझ गई|समजलं|i understand)\s.{0,90}(?:अभ्यास|सराव|practice|practise)/iu.test(normalized)
    || (
      normalized.includes("అర్థమైంది")
      && /నెమ్మదిగా|నమ్మదిగా/u.test(normalized)
      && /సాధన|ప్రాక్టీస్/u.test(normalized)
    );
}

function isUnclearLearnerInput(text: string): boolean {
  const cleaned = text.replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim().toLowerCase();
  if (!cleaned) return true;
  if (/^(?:जी|हाँ|हां|जी हाँ|जी हां|हाँ जी|हां जी|नहीं|ठीक है|अच्छा)$/u.test(cleaned)) return false;
  if (/^(?:u+h+|u+m+|h+m+|e+r+|a+h+|h+u+h+|o+h+|inaudible|noise|pardon|sorry|what|huh)(?:\s+(?:u+h+|u+m+|h+m+|e+r+|a+h+|pardon|sorry|what|huh))*$/iu.test(cleaned)) {
    return true;
  }
  const words = cleaned.split(" ").filter(Boolean);
  if (words.length >= 2 && words.every((w) => w.length <= 2 && !/^(?:hi|no|ok|go|do|so|me|my|we|am|is|it|in|on|at|to|of|he|up)$/i.test(w))) {
    return true;
  }
  if (words.length === 1 && !/^(?:hi|hey|yes|no|ok|okay|bye|fine|good|great|sure|yeah|yep|nope|thanks|thank|mohan|\d+)$/i.test(words[0]!) && words[0]!.length <= 2) {
    return true;
  }
  return false;
}

function wasPreviousTurnClarification(history: { role: "user" | "ai"; text: string }[]): boolean {
  const lastAi = [...history].reverse().find((m) => m.role === "ai")?.text ?? "";
  if (!lastAi) return false;
  return /\b(?:didn'?t|couldn'?t|did not|could not)\s+(?:quite\s+)?(?:catch|hear|understand)\b|\b(?:say|repeat)\s+(?:that|it)\s+(?:again|once more)\b|\b(?:unclear|clarify|come again|pardon|mean by)\b|एक बार फिर|दोबारा बता|समझ नहीं|फिर से (?:बता|कह)/i.test(lastAi);
}

function hasNonLatinLetters(text: string) {
  return /(?=\p{L})\P{Script=Latin}/u.test(text);
}

const INDIC_SCRIPT_CHARACTER = /[\u0900-\u0D7F\u0600-\u06FF]/u;

const NATIVE_SCRIPT_RANGES: Record<string, RegExp> = {
  Hindi: /[\u0900-\u097F]/u,
  Marathi: /[\u0900-\u097F]/u,
  Tamil: /[\u0B80-\u0BFF]/u,
  Telugu: /[\u0C00-\u0C7F]/u,
  Bengali: /[\u0980-\u09FF]/u,
  Gujarati: /[\u0A80-\u0AFF]/u,
  Kannada: /[\u0C80-\u0CFF]/u,
  Malayalam: /[\u0D00-\u0D7F]/u,
  Punjabi: /[\u0A00-\u0A7F]/u,
  Odia: /[\u0B00-\u0B7F]/u,
  Assamese: /[\u0980-\u09FF]/u,
  Urdu: /[\u0600-\u06FF]/u,
};

const SCRIPT_LANGUAGE_CANDIDATES: Array<{ language: string; script: RegExp }> = [
  { language: "Punjabi", script: /[\u0A00-\u0A7F]/u },
  { language: "Gujarati", script: /[\u0A80-\u0AFF]/u },
  { language: "Bengali", script: /[\u0980-\u09FF]/u },
  { language: "Odia", script: /[\u0B00-\u0B7F]/u },
  { language: "Tamil", script: /[\u0B80-\u0BFF]/u },
  { language: "Telugu", script: /[\u0C00-\u0C7F]/u },
  { language: "Kannada", script: /[\u0C80-\u0CFF]/u },
  { language: "Malayalam", script: /[\u0D00-\u0D7F]/u },
  { language: "Urdu", script: /[\u0600-\u06FF]/u },
  { language: "Hindi", script: /[\u0900-\u097F]/u },
];

function hasExpectedNativeScript(text: string, language: string): boolean {
  if (language === "English") return true;
  const script = NATIVE_SCRIPT_RANGES[language];
  if (!script) return false;
  return [...text].filter((character) => script.test(character)).length >= 2;
}

const ROMANIZED_NATIVE_MARKERS: Record<string, RegExp> = {
  Hindi: /\b(?:mujhe|mera|meri|nahi|nahin|samajh|matlab|kaise|kya|kyun|chahiye|batao|bolna|thoda|accha|acha|haan|ji)\b/i,
  Marathi: /\b(?:mala|majha|majhi|nahi|nahin|samajla|arth|kaay|kasa|kaise|sanga|bolaycha|thoda|ho)\b/i,
  Tamil: /\b(?:enakku|enna|illai|puriyala|artham|eppadi|sollunga|pesunga|venum|konjam|nandri)\b/i,
  Telugu: /\b(?:naaku|naaku|na|ardham|kaaledu|ela|cheppandi|maatlaadandi|kaavali|koncham|dhanyavadalu)\b/i,
  Bengali: /\b(?:amar|amake|bujhte|parchina|mane|kibhabe|bolun|bolben|chai|ektu|dhonnobad)\b/i,
  Gujarati: /\b(?:mane|maru|nathi|samajatu|arth|kem|kevi|kahejo|boljo|joiye|thodu)\b/i,
  Kannada: /\b(?:nanage|nanna|illa|arthavaagilla|hege|heli|maatadi|beku|swalpa|dhanyavaada)\b/i,
  Malayalam: /\b(?:enikku|ente|illa|manassilaayilla|engane|parayoo|samsaarikkoo|venam|kurachu|nandi)\b/i,
  Punjabi: /\b(?:mainu|mera|meri|nahi|samajh|matlab|kivein|dasso|bolo|chahida|thoda|haan)\b/i,
  Odia: /\b(?:mote|mora|nahi|bujhi|artha|kemiti|kuhantu|kahantu|darkar|tike|dhanyabad)\b/i,
  Assamese: /\b(?:moi|mur|nahi|bujibo|mane|kenekoi|kowk|kobo|lage|olop|dhanyabad)\b/i,
  Urdu: /\b(?:mujhe|mera|meri|nahin|samajh|matlab|kaise|kya|batayein|boliye|chahiye|thoda|shukriya)\b/i,
};

function isNativeLanguageTurn(text: string, language: string): boolean {
  if (language === "English" || !text.trim()) return false;
  const script = NATIVE_SCRIPT_RANGES[language];
  if (script) {
    const letters = [...text].filter((character) => /\p{L}/u.test(character)).length;
    const nativeCharacters = [...text].filter((character) => script.test(character)).length;
    if (nativeCharacters >= 2 && nativeCharacters / Math.max(1, letters) >= 0.15) return true;
  }
  return ROMANIZED_NATIVE_MARKERS[language]?.test(text) ?? false;
}

function detectNativeScriptLanguage(text: string, preferredLanguage: string): string | null {
  let best: { language: string; count: number } | null = null;
  for (const { language, script } of SCRIPT_LANGUAGE_CANDIDATES) {
    const count = [...text].filter((character) => script.test(character)).length;
    if (count >= 2 && (!best || count > best.count)) best = { language, count };
  }
  if (!best) return null;
  // Devanagari is shared by Hindi and Marathi; the selected helper language is
  // the safest distinction when the script itself cannot tell us which one.
  if (best.language === "Hindi" && (preferredLanguage === "Hindi" || preferredLanguage === "Marathi")) {
    return preferredLanguage;
  }
  // Bengali and Assamese share the Bengali script as well.
  if (best.language === "Bengali" && (preferredLanguage === "Bengali" || preferredLanguage === "Assamese")) {
    return preferredLanguage;
  }
  return best.language;
}

function detectNativeInputLanguage(text: string, preferredLanguage: string): string | null {
  // When Helper Language is English, keep responses strictly in English even if
  // noisy audio produces stray non-Latin characters. Explicit translation requests
  // are handled separately before calling conversation.
  if (preferredLanguage === "English") return null;
  // The dropdown is the learner's chosen helper language. Do not silently
  // replace Hindi with Kannada/Urdu/etc. because multilingual speech
  // recognition may render a code-switched utterance in another script.
  if (isNativeLanguageTurn(text, preferredLanguage)) return preferredLanguage;
  return detectNativeScriptLanguage(text, preferredLanguage)
    ? preferredLanguage
    : null;
}

const NATIVE_TURN_FALLBACKS: Record<string, { male: string; female: string }> = {
  Hindi: {
    male: "आपकी बात समझ में आ रही है। जिस शब्द या हिस्से पर दिक्कत है, उसे बताइए; मैं आसान हिंदी में समझाकर एक छोटा अंग्रेज़ी उदाहरण दूँगा।",
    female: "आपकी बात समझ में आ रही है। जिस शब्द या हिस्से पर दिक्कत है, उसे बताइए; मैं आसान हिंदी में समझाकर एक छोटा अंग्रेज़ी उदाहरण दूँगी।",
  },
  Marathi: {
    male: "तुमची गोष्ट मला समजत आहे. ज्या शब्दात किंवा भागात अडचण आहे तो सांगा; मी सोप्या मराठीत समजावून एक छोटं इंग्रजी उदाहरण देईन.",
    female: "तुमची गोष्ट मला समजत आहे. ज्या शब्दात किंवा भागात अडचण आहे तो सांगा; मी सोप्या मराठीत समजावून एक छोटं इंग्रजी उदाहरण देईन.",
  },
  Tamil: {
    male: "நீங்கள் சொல்வது எனக்கு புரிகிறது. எந்த வார்த்தை அல்லது பகுதி கடினமாக இருக்கிறது என்று சொல்லுங்கள்; அதை எளிய தமிழில் விளக்கி ஒரு சிறிய ஆங்கில உதாரணம் தருகிறேன்.",
    female: "நீங்கள் சொல்வது எனக்கு புரிகிறது. எந்த வார்த்தை அல்லது பகுதி கடினமாக இருக்கிறது என்று சொல்லுங்கள்; அதை எளிய தமிழில் விளக்கி ஒரு சிறிய ஆங்கில உதாரணம் தருகிறேன்.",
  },
  Telugu: {
    male: "మీరు చెప్పేది నాకు అర్థమవుతోంది. ఏ పదం లేదా భాగం కష్టంగా ఉందో చెప్పండి; నేను సులభమైన తెలుగులో వివరించి ఒక చిన్న ఇంగ్లీష్ ఉదాహరణ ఇస్తాను.",
    female: "మీరు చెప్పేది నాకు అర్థమవుతోంది. ఏ పదం లేదా భాగం కష్టంగా ఉందో చెప్పండి; నేను సులభమైన తెలుగులో వివరించి ఒక చిన్న ఇంగ్లీష్ ఉదాహరణ ఇస్తాను.",
  },
  Bengali: {
    male: "আপনি যা বলছেন তা আমি বুঝতে পারছি। কোন শব্দ বা অংশটি কঠিন লাগছে বলুন; আমি সহজ বাংলায় বুঝিয়ে একটি ছোট ইংরেজি উদাহরণ দেব।",
    female: "আপনি যা বলছেন তা আমি বুঝতে পারছি। কোন শব্দ বা অংশটি কঠিন লাগছে বলুন; আমি সহজ বাংলায় বুঝিয়ে একটি ছোট ইংরেজি উদাহরণ দেব।",
  },
  Gujarati: {
    male: "તમે જે કહી રહ્યા છો તે મને સમજાય છે. કયો શબ્દ અથવા ભાગ મુશ્કેલ લાગે છે તે કહો; હું સરળ ગુજરાતીમાં સમજાવીને એક નાનું અંગ્રેજી ઉદાહરણ આપીશ.",
    female: "તમે જે કહી રહ્યા છો તે મને સમજાય છે. કયો શબ્દ અથવા ભાગ મુશ્કેલ લાગે છે તે કહો; હું સરળ ગુજરાતીમાં સમજાવીને એક નાનું અંગ્રેજી ઉદાહરણ આપીશ.",
  },
  Kannada: {
    male: "ನೀವು ಹೇಳುತ್ತಿರುವುದು ನನಗೆ ಅರ್ಥವಾಗುತ್ತಿದೆ. ಯಾವ ಪದ ಅಥವಾ ಭಾಗ ಕಷ್ಟವಾಗಿದೆ ಎಂದು ಹೇಳಿ; ನಾನು ಸರಳ ಕನ್ನಡದಲ್ಲಿ ವಿವರಿಸಿ ಒಂದು ಚಿಕ್ಕ ಇಂಗ್ಲಿಷ್ ಉದಾಹರಣೆ ನೀಡುತ್ತೇನೆ.",
    female: "ನೀವು ಹೇಳುತ್ತಿರುವುದು ನನಗೆ ಅರ್ಥವಾಗುತ್ತಿದೆ. ಯಾವ ಪದ ಅಥವಾ ಭಾಗ ಕಷ್ಟವಾಗಿದೆ ಎಂದು ಹೇಳಿ; ನಾನು ಸರಳ ಕನ್ನಡದಲ್ಲಿ ವಿವರಿಸಿ ಒಂದು ಚಿಕ್ಕ ಇಂಗ್ಲಿಷ್ ಉದಾಹರಣೆ ನೀಡುತ್ತೇನೆ.",
  },
  Malayalam: {
    male: "നിങ്ങൾ പറയുന്നത് എനിക്ക് മനസ്സിലാകുന്നു. ഏത് വാക്കോ ഭാഗമോ ബുദ്ധിമുട്ടാണെന്ന് പറയൂ; ഞാൻ ലളിതമായ മലയാളത്തിൽ വിശദീകരിച്ച് ഒരു ചെറിയ ഇംഗ്ലീഷ് ഉദാഹരണം തരാം.",
    female: "നിങ്ങൾ പറയുന്നത് എനിക്ക് മനസ്സിലാകുന്നു. ഏത് വാക്കോ ഭാഗമോ ബുദ്ധിമുട്ടാണെന്ന് പറയൂ; ഞാൻ ലളിതമായ മലയാളത്തിൽ വിശദീകരിച്ച് ഒരു ചെറിയ ഇംഗ്ലീഷ് ഉദാഹരണം തരാം.",
  },
  Punjabi: {
    male: "ਤੁਸੀਂ ਜੋ ਕਹਿ ਰਹੇ ਹੋ ਉਹ ਮੈਨੂੰ ਸਮਝ ਆ ਰਿਹਾ ਹੈ। ਕਿਹੜਾ ਸ਼ਬਦ ਜਾਂ ਹਿੱਸਾ ਔਖਾ ਲੱਗ ਰਿਹਾ ਹੈ ਦੱਸੋ; ਮੈਂ ਸੌਖੀ ਪੰਜਾਬੀ ਵਿੱਚ ਸਮਝਾ ਕੇ ਇੱਕ ਛੋਟੀ ਅੰਗਰੇਜ਼ੀ ਉਦਾਹਰਨ ਦਿਆਂਗਾ।",
    female: "ਤੁਸੀਂ ਜੋ ਕਹਿ ਰਹੇ ਹੋ ਉਹ ਮੈਨੂੰ ਸਮਝ ਆ ਰਿਹਾ ਹੈ। ਕਿਹੜਾ ਸ਼ਬਦ ਜਾਂ ਹਿੱਸਾ ਔਖਾ ਲੱਗ ਰਿਹਾ ਹੈ ਦੱਸੋ; ਮੈਂ ਸੌਖੀ ਪੰਜਾਬੀ ਵਿੱਚ ਸਮਝਾ ਕੇ ਇੱਕ ਛੋਟੀ ਅੰਗਰੇਜ਼ੀ ਉਦਾਹਰਨ ਦਿਆਂਗੀ।",
  },
  Odia: {
    male: "ଆପଣ କହୁଥିବା କଥା ମୁଁ ବୁଝୁଛି। କେଉଁ ଶବ୍ଦ ବା ଅଂଶଟି କଷ୍ଟକର ଲାଗୁଛି କୁହନ୍ତୁ; ମୁଁ ସରଳ ଓଡ଼ିଆରେ ବୁଝାଇ ଏକ ଛୋଟ ଇଂରାଜୀ ଉଦାହରଣ ଦେବି।",
    female: "ଆପଣ କହୁଥିବା କଥା ମୁଁ ବୁଝୁଛି। କେଉଁ ଶବ୍ଦ ବା ଅଂଶଟି କଷ୍ଟକର ଲାଗୁଛି କୁହନ୍ତୁ; ମୁଁ ସରଳ ଓଡ଼ିଆରେ ବୁଝାଇ ଏକ ଛୋଟ ଇଂରାଜୀ ଉଦାହରଣ ଦେବି।",
  },
  Assamese: {
    male: "আপুনি কোৱা কথাটো মই বুজি পাইছোঁ। কোনটো শব্দ বা অংশ কঠিন লাগিছে কওক; মই সহজ অসমীয়াত বুজাই এটা সৰু ইংৰাজী উদাহৰণ দিম।",
    female: "আপুনি কোৱা কথাটো মই বুজি পাইছোঁ। কোনটো শব্দ বা অংশ কঠিন লাগিছে কওক; মই সহজ অসমীয়াত বুজাই এটা সৰু ইংৰাজী উদাহৰণ দিম।",
  },
  Urdu: {
    male: "آپ کی بات مجھے سمجھ آ رہی ہے۔ کون سا لفظ یا حصہ مشکل لگ رہا ہے بتائیے؛ میں آسان اردو میں سمجھا کر انگریزی کی ایک چھوٹی مثال دوں گا۔",
    female: "آپ کی بات مجھے سمجھ آ رہی ہے۔ کون سا لفظ یا حصہ مشکل لگ رہا ہے بتائیے؛ میں آسان اردو میں سمجھا کر انگریزی کی ایک چھوٹی مثال دوں گی۔",
  },
};

function contextualNativeTurnFallback(
  userMessage: string,
  language: string,
  voiceGender: "male" | "female",
): string | undefined {
  if (
    language === "Hindi"
    && /(?:बार\s*बार|एक\s+ही|दोहरा|repeat|same\s+thing)/iu.test(userMessage)
  ) {
    return voiceGender === "female"
      ? "आप सही कह रहे हैं—मैं एक ही जवाब दोहरा रही थी। अब मैं आपकी नई बात का सीधा जवाब दूँगी।"
      : "आप सही कह रहे हैं—मैं एक ही जवाब दोहरा रहा था। अब मैं आपकी नई बात का सीधा जवाब दूँगा।";
  }
  return NATIVE_TURN_FALLBACKS[language]?.[voiceGender];
}

/**
 * Some live-model responses place a space after every Indic grapheme. That is
 * not readable language and makes TTS spell each character aloud.
 */
function hasFragmentedNativeScript(text: string): boolean {
  const tokens = text.trim().split(/\s+/u).filter(Boolean);
  const nativeRuns: string[] = text.match(/[\u0900-\u0D7F\u0600-\u06FF]+/gu) ?? [];
  const nativeCharacterCount = nativeRuns.reduce((total, run) => total + [...run].length, 0);
  const whitespaceCount = (text.match(/\s/gu) ?? []).length;

  // Some provider responses have the opposite failure: a whole sentence is
  // emitted as one long Indic run with almost no word boundaries. Browsers
  // then wrap it at arbitrary characters, which looks like broken Hindi and
  // makes the TTS voice sound equally unnatural. This check must run before
  // the token-count guard because the broken response can be one token.
  if (
    nativeCharacterCount >= 18
    && whitespaceCount <= 2
    && nativeRuns.some((run) => [...run].length >= 14)
  ) return true;
  if (nativeRuns.some((run) => [...run].length >= 24)) return true;
  const scriptTokens = tokens.filter((token) =>
    [...token].some((character) => INDIC_SCRIPT_CHARACTER.test(character)),
  );
  const stripPunct = (token: string) => token.replace(/[.,!?।॥]/gu, "");
  const bareSingles = scriptTokens.filter((token) => {
    const chars = [...stripPunct(token)];
    return chars.length === 1 && INDIC_SCRIPT_CHARACTER.test(chars[0]!);
  }).length;
  // Keep this check active for short translations too. The broken PDF output
  // "व क य" has only three tokens, so the old four-token guard let it through.
  if (bareSingles >= 2) return true;
  if (tokens.length < 4) return false;
  const tinyScriptTokens = scriptTokens.filter((token) => [...stripPunct(token)].length <= 2).length;
  if (tokens.length >= 7 && bareSingles >= 1 && tinyScriptTokens / scriptTokens.length >= 0.5) return true;
  return false;
}

function hasUnexpectedNonLatinScript(text: string, language: string): boolean {
  const expectedScript = NATIVE_SCRIPT_RANGES[language];
  if (!expectedScript) return hasNonLatinLetters(text);
  return [...text].some((character) =>
    /\p{L}/u.test(character)
    && !/\p{Script=Latin}/u.test(character)
    && !expectedScript.test(character),
  );
}

function collapseFragmentedNativeScript(text: string): string {
  if (!hasFragmentedNativeScript(text)) return text;
  return text.replace(
    /([\u0900-\u0D7F\u0600-\u06FF])\s+(?=[\u0900-\u0D7F\u0600-\u06FF])/gu,
    "$1",
  );
}

/**
 * A streamed answer can end without punctuation when the browser timeout
 * closes the connection after useful text has already arrived. Native script,
 * not terminal punctuation, is the important safety signal here: preserve a
 * readable partial answer rather than replacing it with a canned acknowledgement.
 */
function isUsableNativeResponse(text: string, language: string): boolean {
  return Boolean(
    text.trim()
    && hasExpectedNativeScript(text, language)
    && !hasUnexpectedNonLatinScript(text, language)
    && !hasFragmentedNativeScript(text)
    && !looksLikeGenericNativeAcknowledgement(text),
  );
}

function sanitizeNativeDisplay(text: string, nativeMode: boolean): string {
  if (!nativeMode) return text;
  return collapseFragmentedNativeScript(text);
}

/** Keep native-language voice replies natural and safe for speech synthesis. */
function cleanSpokenReply(
  text: string,
  nativeMode: boolean,
  voiceGender: "male" | "female",
  nativeLanguage = "Hindi",
  allowGenericFallback = true,
): string {
  // Learner examples and faithful translations can have a different speaker.
  const plain = stripMarkdownForSpeech(text);
  let cleaned = (allowGenericFallback ? plain.split(/(“[^”]*”|"[^"]*"|‘[^’]*’)/g)
    .map((part, i) => i % 2 ? part : alignTutorGender(part, voiceGender)).join("") : plain)
    .replace(/^[A-Za-zÀ-ÿ'\s]{2,30}:\s*/, "")
    .trim();
  if (nativeMode) {
    // Quotes, dashes, brackets, emoji and markdown are visual notation, not
    // words the tutor should read aloud. Keep only sentence punctuation.
    cleaned = cleaned
      .replace(/[^\p{L}\p{M}\p{N}\s.,?!।॥'’]/gu, " ")
      .replace(/\s+([.,?!])/g, "$1")
      .replace(/\s{2,}/g, " ")
      .trim();
    // A provider can still occasionally emit a broken Devanagari fragment
    // despite the shared prompt. Never display or speak that fragment. A
    // short, complete fallback is safer than teaching the learner malformed
    // native language.
    const words = cleaned.split(/\s+/u).filter(Boolean);
    const isolatedIndicLetters = words.filter((word) =>
      /^[\u0900-\u0D7F\u0600-\u06FF]$/u.test(word.replace(/[,.!?।॥]/gu, "")),
    ).length;
    if (
      allowGenericFallback
      && (
        (
          words.length >= 4
          && isolatedIndicLetters >= 3
          && isolatedIndicLetters / words.length >= 0.45
        )
        || hasFragmentedNativeScript(cleaned)
      )
    ) {
      return NATIVE_RETRY_FALLBACKS[nativeLanguage]?.[voiceGender]
        ?? "I want to help you practise clearly. Let us try that again slowly.";
    }
    if (!allowGenericFallback && hasFragmentedNativeScript(cleaned)) {
      // A translation must never surface broken script or fall back to English.
      return NATIVE_TRANSLATION_CLARIFICATIONS[nativeLanguage]?.[voiceGender]
        ?? NATIVE_RETRY_FALLBACKS[nativeLanguage]?.[voiceGender]
        ?? cleaned;
    }
  }
  return cleaned;
}

function LanguageHighlight() {
  return (
    <div
      className="inline-flex max-w-full flex-wrap items-center justify-center rounded-full border border-orange-200 bg-orange-50 px-4 py-2 text-base font-medium leading-snug text-orange-800"
      aria-label="Learn in your language: Hindi, Tamil, Telugu, and more"
    >
      <span>🗣️ Apni Bhasha Mein Seekhiye —</span>
      <span className="ml-1.5 font-semibold">हिंदी, தமிழ், తెలుగు</span>
      <span className="ml-1.5 whitespace-nowrap">+10 more</span>
    </div>
  );
}

export default function EnglishGuru({ embedded = false }: { embedded?: boolean }) {
  return (
    <>
      <PageMeta
        title="English Guru"
        description="Practise spoken English with English coaches in Hindi, Tamil, Telugu, and 10 more Indian languages."
        ogUrl="https://leadonto.com/english-guru"
        canonicalUrl="https://leadonto.com/english-guru"
      />
      <EnglishGuruContent embedded={embedded} />
    </>
  );
}

function EnglishGuruContent({ embedded = false }: { embedded?: boolean }) {
  const workspaceRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (embedded) return;
    const previousRestoration = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    const top = () => contentRef.current?.scrollTo({ top: 0, behavior: "instant" });
    top();
    const frame = requestAnimationFrame(top);
    window.addEventListener("pageshow", top);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pageshow", top);
      window.history.scrollRestoration = previousRestoration;
    };
  }, [embedded]);
  const [replyPanel, setReplyPanel] = useState<"topics" | "suggestions" | null>(null);
  const topicsButton = useRef<HTMLButtonElement>(null);
  const suggestionsButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const viewport = window.visualViewport;
    const workspace = workspaceRef.current;
    if (!viewport || !workspace) return;
    const resize = () => {
      if (viewport.scale === 1) workspace.style.setProperty("--guru-visible-height", `${viewport.height}px`);
      else workspace.style.removeProperty("--guru-visible-height");
    };
    resize();
    viewport.addEventListener("resize", resize);
    return () => viewport.removeEventListener("resize", resize);
  }, [embedded]);
  const { user, isLoading: authLoading } = useAuth();
  const { toast } = useToast();
  const { balance } = useCredits();
  const { liveSecondsLeft: guestLiveLeft } = useGuestTrial();
  const { track, streak } = useProgress();
  const gam = useGamification(streak);
  const gamAwardRef = useRef(gam.award);
  useEffect(() => { gamAwardRef.current = gam.award; }, [gam.award]);
  const sessionStartedTrackedRef = useRef(false);
  useEffect(() => {
    trackFunnel("landing_viewed", { placement: embedded ? "english_guru_embed" : "english_guru_app" });
  }, [embedded]);
  const [guestWordSeed] = useState(() => {
    try {
      let seed = localStorage.getItem("edubharat_word_power_seed");
      if (!seed) {
        seed = crypto.randomUUID();
        localStorage.setItem("edubharat_word_power_seed", seed);
      }
      return seed;
    } catch {
      return "guest";
    }
  });
  const dailyWord = wordOfTheDay(new Date(), user?.id ? `user:${user.id}` : `guest:${guestWordSeed}`);
  const [wordPopup, setWordPopup] = useState<WordPowerEntry | null>(null);
  // Never auto-pop Word of the Day modal on first page load so live conversation is 100% immediate above the fold.
  const [wotdOpen, setWotdOpen] = useState(false);
  const [showRoadmap, setShowRoadmap] = useState(false);
  const [showSessionSummary, setShowSessionSummary] = useState(false);
  const [autoMic, setAutoMic] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem("edubharat_guru_auto_mic");
      return saved === null ? true : saved === "1";
    } catch {
      return true;
    }
  });
  const autoMicRef = useRef(autoMic);
  useEffect(() => { autoMicRef.current = autoMic; }, [autoMic]);
  const sessionStartRef = useRef<number>(Date.now());
  const [levelCheckQuestionIdx, setLevelCheckQuestionIdx] = useState<number | null>(null);
  const wotdAwardedRef = useRef(false);
  const closeWotd = useCallback(() => {
    setWotdOpen(false);
  }, []);
  const openWordCard = useCallback((entry: WordPowerEntry) => setWordPopup(entry), []);
  useEffect(() => {
    if (!wotdOpen || wotdAwardedRef.current) return;
    wotdAwardedRef.current = true;
    // Mark it as shown as soon as it opens. Refreshing or revisiting the route
    // must not keep blocking the teacher with the same modal all day.
    try {
      localStorage.setItem("edubharat_wotd_date", new Date().toISOString().slice(0, 10));
    } catch { /* local persistence is optional */ }
    gamAwardRef.current("word_of_day", { product: "english-guru" });
  }, [wotdOpen]);
  const { text: aiText, isStreaming, error: aiError, stream, reset: resetAI } = useGeminiStream();
  const synth = useGoogleTTS();
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const { profile, updateProfile } = useStudentProfile();
  const accountPractice = usePracticeMemory(user?.id);
  const lastMove = useRef<number | undefined>(undefined);
  const [practiceVersion, refreshPractice] = useState(0);
  const prefs = useMemo(() => readPractice(user?.id), [user?.id, practiceVersion, accountPractice.version]);
  const profileForm = user ? profile.gender : "";
  const [voiceWording] = useState(() => new VoiceWording());
  const [sessionForm, setSessionForm] = useState<ReturnType<typeof resolveAddress>>("neutral");
  const resetVoiceWording = useCallback(() => {
    voiceWording.reset();
    lastMove.current = undefined;
    setSessionForm("neutral");
  }, [voiceWording]);
  useEffect(resetVoiceWording, [resetVoiceWording, user?.id, prefs.address, profileForm]);
  const form = prefs.address === "voice" || (prefs.address === "profile" && !profileForm)
    ? sessionForm : resolveAddress(prefs, profileForm);
  const changePractice = useCallback((patch: Partial<Practice>, reset = false) => {
    if (reset || patch.learn === false) lastMove.current = undefined;
    updatePractice(user?.id, patch, reset);
    refreshPractice(i => i + 1);
  }, [user?.id]);
  const requestedPractice = new URLSearchParams(window.location.search);
  const requestedLang = requestedPractice.get("lang");
  const requestedGoal = requestedPractice.get("goal");
  const scenarioRef = useRef<Scenario | undefined>(SCENARIOS.find(s => s.id === requestedGoal));

  const [uiLang, setUiLang] = useState(() => {
    const requested = new URLSearchParams(window.location.search).get("lang");
    if (requested) return normalizeHelperLanguage(requested);
    return normalizeHelperLanguage(profile.preferredLanguage || "English");
  });

  const [level, setLevel] = useState(() => mapEnglishLevel(profile.englishLevel));
  const [tutorId, setTutorId] = useState(() => {
    const byId = TUTORS.find(t => t.id === profile.preferredTutor);
    if (byId) return byId.id;
    const match = TUTORS.find(t => t.voiceStyle === profile.voiceStyle);
    return match?.id ?? "priya";
  });
  const [showTutorPicker, setShowTutorPicker] = useState(false);

  const tutor = getTutorById(tutorId) ?? TUTORS[0]!;

  const [convHistory, setConvHistory] = useState<ConversationTurn[]>([]);
  const [practiceStyle, setPracticeStyle] = useState<PracticeStyle>("coaching");
  const [convInput, setConvInput] = useState("");
  const [liveChat, setLiveChat] = useState(false);
  useEffect(() => { if (!liveChat) resetVoiceWording(); }, [liveChat, resetVoiceWording]);
  const [showCreditGate, setShowCreditGate] = useState(false);
  const [livePaused, setLivePaused] = useState(false);
  const [liveElapsedSeconds, setLiveElapsedSeconds] = useState(0);
  const [convFlowState, setConvFlowState] = useState<"idle" | "user-speaking" | "ai-thinking" | "ai-speaking">("idle");
  const convInputRef = useRef<HTMLInputElement>(null);
  const convScrollRef = useRef<HTMLDivElement>(null);
  // Suggested replies for the latest tutor turn, plus tracker for which tutor
  // messages are showing their helper-language translation.
  const [suggestions, setSuggestions] = useState<SuggestedReply[]>([]);
  const [showNativeFor, setShowNativeFor] = useState<Record<number, boolean>>({});
  const [messageTranslations, setMessageTranslations] = useState<Record<number, { lang: string; text: string }>>({});
  const [translatingMsgIdx, setTranslatingMsgIdx] = useState<number | null>(null);
  const [coachNotes, setCoachNotes] = useState<Record<number, CoachNote>>({});
  const [activeScenarioId, setActiveScenarioId] = useState<string>(() => {
    const goalParam = (requestedGoal || "intro").toLowerCase();
    return (
      SCENARIOS.find(s => s.id === goalParam || goalParam.includes(s.id) || s.en.toLowerCase().includes(goalParam))?.id
      ?? SCENARIOS[0]!.id
    );
  });
  const [sessionSeed, setSessionSeed] = useState(() => (Math.random() < 0.7 ? 1 : 2));
  const intro = conversationOpening(tutor.name, profile.name || user?.name || "", sessionSeed,
    activeScenarioId === "intro" ? undefined : SCENARIOS.find(s => s.id === activeScenarioId)?.firstLine);
  const [rememberedConcepts, setRememberedConcepts] = useState(0);
  const [turnHelpfulSent, setTurnHelpfulSent] = useState(false);
  const [feedbackRating, setFeedbackRating] = useState<{ rating: number; sentiment: "great" | "good" | "okay" | "confused" } | null>(null);
  const [feedbackTags, setFeedbackTags] = useState<string[]>([]);
  const [feedbackComment, setFeedbackComment] = useState("");
  const [feedbackSubmitting, setFeedbackSubmitting] = useState(false);
  const [feedbackSubmitted, setFeedbackSubmitted] = useState(false);
  const [showWelcomeGuide, setShowWelcomeGuide] = useState<boolean>(() => {
    try {
      return localStorage.getItem("edubharat_hide_intro_guide") !== "1";
    } catch {
      return true;
    }
  });
  const suggestionsRef = useRef<SuggestedReply[]>([]);
  useEffect(() => { suggestionsRef.current = suggestions; }, [suggestions]);

  // Track asked questions so the AI never repeats questions
  const askedQuestionsRef = useRef<string[]>([]);

  // Phase 2: Start immediately with teacher question/exercise in the learner's chosen Helper Language
  useEffect(() => {
    if (convHistory.length === 0) {
      const goalParam = (requestedGoal || "intro").toLowerCase();
      const match = SCENARIOS.find(s => s.id === goalParam || goalParam.includes(s.id) || s.en.toLowerCase().includes(goalParam)) ?? SCENARIOS[0]!;
      scenarioRef.current = match;
      setActiveScenarioId(match.id);
      const opening = match.id === "intro" ? intro : match.firstLine;
      setConvHistory([teacherTurn(opening, true)]);
      setSuggestions(getScenarioRepliesForLanguage(match.id, match.replies, uiLang));
      askedQuestionsRef.current = [opening];
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Realtime STT uses Deepgram Nova-3 multilingual code-switching, so the
  // learner can move between English and their helper language in one turn.
  // Keep the legacy label for the hook's start-message contract; the server
  // intentionally ignores it for the live multilingual path.
  const recognitionLang = "English";
  const unclearTurnCountRef = useRef(0);
  const handleUnclearSpeechRef = useRef<(() => void) | null>(null);
  const previousTask = convHistory.at(-1);
  const { pauseMs, hintMs } = turnTiming(level === "Beginner", previousTask?.role === "ai" ? previousTask.text : "", prefs);
  const speech = useSpeechRecognition(recognitionLang, {
    realtime: true,
    silenceMs: pauseMs,
    prepareDuringPause: true,
    onVoicedFrame: liveChat && prefs.address === "voice" && !livePaused
      ? (data, rate, now) => voiceWording.sample(data, rate, now) : undefined,
    helperLanguage: uiLang,
    onUnclearSpeech: () => handleUnclearSpeechRef.current?.(),
  });
  /**
   * speechRef — always-current speech handle so handleConvPhrase doesn't need
   * `speech` in its deps (speech changes every render because it's an object
   * literal, causing unnecessary handleConvPhrase re-creation).
   */
  const speechRef = useRef(speech);
  useEffect(() => { speechRef.current = speech; }, [speech]);
  const latestTeacher = convHistory.findLast(turn => turn.role === "ai");
  const renderVisual = useLiveVisuals(convHistory.at(-1)?.role === "ai" ? latestTeacher : undefined, uiLang, {
    onSpeakSlow: (line) => {
      unlockAudio();
      // Replaying a visual must not let the microphone transcribe its own audio.
      const active = liveChatRef.current && !livePausedRef.current;
      if (active) {
        if (aiBusyRef.current) cancelActiveTurn();
        aiBusyRef.current = true;
        speechRef.current.pause();
        setConvFlowState("ai-speaking");
      }
      const revision = liveTurnGenerationRef.current;
      const release = () => {
        if (!active || revision!==liveTurnGenerationRef.current || livePausedRef.current || !liveChatRef.current) return;
        if(speakSafetyTimerRef.current){clearTimeout(speakSafetyTimerRef.current);speakSafetyTimerRef.current=null;}
        aiBusyRef.current=false;
        lastAiSpeechEndRef.current=Date.now();
        speechRef.current.blockFor(0);
        speechRef.current.startContinuous(p => handleConvPhraseRef.current?.(p));
        setConvFlowState("user-speaking");
      };
      if(active) {
        lastAiSpeechRef.current=line;
        speakSafetyTimerRef.current=setTimeout(()=>{if (revision===liveTurnGenerationRef.current && aiBusyRef.current){synth.stop();release();}},45000);
      }
      void speakRef.current(line, "English", release, {
        visualLesson:true,
        speechStyle:"Speak slowly, clearly and warmly. Emphasise the key word, with a natural pause at each clause.",
        voiceGender: tutor.voiceGender,
        voiceStyle: tutor.voiceStyle,
        rate: 0.82,
      });
    },
    onTryPhrase: (line) => {
      setConvInput(line);
      setTimeout(() => convInputRef.current?.focus(), 0);
    },
    onRemembered: (lesson) => {
      setRememberedConcepts((n) => n + 1);
      gamAwardRef.current("word_learned", { word: lesson.title, product: "english-guru" });
    },
  });
  const convHistoryRef = useRef(convHistory);
  const liveChatRef = useRef(liveChat);
  const liveIdRef = useRef<string | null>(null);
  const liveBlocksChargedRef = useRef(0);
  const liveClockRef = useRef<LiveSessionClock | null>(null);
  const lastGuestMeterAtRef = useRef<number | null>(null);
  const guestMeterRemainderMsRef = useRef(0);
  const liveTickInFlightRef = useRef(false);
  const livePausedRef = useRef(false);
  useEffect(() => { liveChatRef.current = liveChat; }, [liveChat]);
  const handleConvPhraseRef = useRef<((p: string) => void) | null>(null);
  // Every live turn captures this generation. Pause/end invalidates the
  // generation before aborting the fetch, so a late promise resolution cannot
  // append or speak an answer from the cancelled turn.
  const liveTurnGenerationRef = useRef(0);
  /**
   * aiBusyRef — true from the moment a phrase is accepted until the AI finishes
   * thinking AND speaking. Guards against a late/echoed recognition result
   * re-triggering handleConvPhrase mid-reply, which would call globalStop() and
   * cut the AI off abruptly. isStreaming alone doesn't cover the TTS window.
   */
  const aiBusyRef = useRef(false);
  /** Mirrors the global TTS hook synchronously enough to reject delayed mic
   * results while the coach is still speaking. This is a second line of
   * defence behind speech.pause(), for browsers that deliver a buffered final
   * result after recognition.stop(). */
  const ttsSpeakingRef = useRef(false);
  /** Safety timer: if TTS onEnd never fires, force-clear aiBusyRef so the mic comes back. */
  const speakSafetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Tracks last user speech activity (interim transcript / phrase) for silence detection. */
  const lastUserSpeechRef = useRef(Date.now());
  /** Prevents re-entrant silence probes if one is already in-flight. */
  const silenceProbeActiveRef = useRef(false);
  /** Counts consecutive silence probes since the user last spoke; max 2 nudges then stop. */
  const silenceProbeCountRef = useRef(0);
  const lastLiveFallbackRef = useRef("");
  const liveFallbackTurnRef = useRef(0);
  const lastAcceptedPhraseRef = useRef({ text: "", at: 0 });
  const requestedLangAppliedRef = useRef(false);
  const userRef = useRef(user);
  useEffect(() => { userRef.current = user; }, [user]);

  const flushGuestActiveTime = useCallback((now = Date.now()) => {
    if (userRef.current || !liveChatRef.current || livePausedRef.current || !lastGuestMeterAtRef.current) {
      return;
    }
    const elapsed = Math.max(0, now - lastGuestMeterAtRef.current) + guestMeterRemainderMsRef.current;
    lastGuestMeterAtRef.current = now;
    const wholeSeconds = Math.floor(elapsed / 1000);
    guestMeterRemainderMsRef.current = elapsed % 1000;
    if (wholeSeconds > 0) {
      addGuestLiveSeconds(wholeSeconds);
    }
  }, []);

  useEffect(() => {
    if (user?.name && !profile.name) updateProfile({ name: user.name });
  }, [user?.name, profile.name, updateProfile]);

  useEffect(() => {
    const normalized = normalizeHelperLanguage(profile.preferredLanguage || "English");
    if (requestedLang && !requestedLangAppliedRef.current) {
      const requested = normalizeHelperLanguage(requestedLang);
      requestedLangAppliedRef.current = true;
      setUiLang(requested);
      if (requested !== profile.preferredLanguage) updateProfile({ preferredLanguage: requested });
      return;
    }
    setUiLang(normalized);
    // Older profile records used values such as "GB English", which are not
    // valid helper-language keys and made the AI prompt unnecessarily
    // confusing. Normalize them once when the page loads.
    if (normalized !== profile.preferredLanguage) {
      updateProfile({ preferredLanguage: normalized });
    }
  }, [profile.preferredLanguage, requestedLang, updateProfile]);

  // Keep Turn 1 starter replies synchronized whenever uiLang changes (initial hydration or selector)
  useEffect(() => {
    if (
      convHistory.length === 1
      && convHistory[0]?.role === "ai"
      && levelCheckQuestionIdx === null
      && scenarioRef.current
      && (convHistory[0].text === scenarioRef.current.firstLine || convHistory[0].text === intro)
    ) {
      const hints = scenarioRef.current.id === "intro" ? openingHints(intro) : [];
      setSuggestions(hints.length
        ? hints.map(en => ({ en, native: "", phonetic: "" }))
        : getScenarioRepliesForLanguage(
          scenarioRef.current.id,
          scenarioRef.current.replies,
          uiLang,
        ),
      );
    }
  }, [uiLang, convHistory, levelCheckQuestionIdx, intro]);

  useEffect(() => { convHistoryRef.current = convHistory; }, [convHistory]);

  useEffect(() => {
    const el = convScrollRef.current;
    const content = contentRef.current;
    if (!el || !content || (!liveChat && !isStreaming && !speech.interimTranscript && !convHistory.some(message => message.role === "user"))) return;
    const frame = requestAnimationFrame(() => {
      // Keep a single natural scrolling history. New turns are inserted at its top.
      const rect = el.getBoundingClientRect();
      const controls = el.closest("main")?.querySelector(".guru-call-controls");
      const offset = controls && getComputedStyle(controls).position === "sticky" ? controls.getBoundingClientRect().height + 4 : 4;
      const targetTop = content.getBoundingClientRect().top + offset;
      content.scrollTo({ top: Math.max(0, content.scrollTop + rect.top - targetTop), behavior: "auto" });
    });
    return () => cancelAnimationFrame(frame);
  }, [convHistory.length, isStreaming, Boolean(speech.interimTranscript), liveChat]);

  useEffect(() => {
    if (liveChat && liveElapsedSeconds > 0 && liveElapsedSeconds % 60 === 0) {
      gamAwardRef.current("live_minute", { product: "english-guru" });
    }
  }, [liveElapsedSeconds, liveChat]);

  // Sync level to profile englishLevel when profile changes externally
  useEffect(() => {
    setLevel(mapEnglishLevel(profile.englishLevel));
  }, [profile.englishLevel]);

  // Update lastUserSpeechRef whenever recognition produces interim text
  useEffect(() => {
    if (speech.interimTranscript && liveChat) {
      lastUserSpeechRef.current = Date.now();
      silenceProbeActiveRef.current = false; // user is actively speaking — cancel any pending re-engage
      silenceProbeCountRef.current = 0; // user spoke — reset nudge counter
    }
  }, [speech.interimTranscript, liveChat]);

  // Silence re-engagement: one gentle prompt after a longer quiet spell.
  // Frequent automatic nudges make a live teacher sound scripted.
  useEffect(() => {
    if (!liveChat || convFlowState !== "user-speaking") {
      silenceProbeActiveRef.current = false;
      return;
    }
    // Reset the clock whenever we enter user-speaking state
    lastUserSpeechRef.current = Date.now();
    silenceProbeActiveRef.current = false;
    const id = setInterval(() => {
      if (aiBusyRef.current || !liveChatRef.current || silenceProbeActiveRef.current) return;
      if (silenceProbeCountRef.current >= 1) return; // one nudge per quiet stretch only
      const silentMs = Date.now() - lastUserSpeechRef.current;
      if (livePausedRef.current || !speechRef.current.isListening || speechRef.current.hasPendingSpeech()
          || speechRef.current.interimTranscript || convInputRef.current?.value.trim()) {
        lastUserSpeechRef.current = Date.now();
        return;
      }
      if (silentMs >= hintMs) {
        silenceProbeActiveRef.current = true;
        silenceProbeCountRef.current += 1;
        lastUserSpeechRef.current = Date.now();
        // Trigger re-engagement via the phrase handler using a sentinel value
        handleConvPhraseRef.current?.("__silence__");
      }
    }, 2_500);
    return () => clearInterval(id);
  }, [liveChat, convFlowState, hintMs]);

  // Initial profile hydration may select the saved teacher. After the learner
  // starts, only the teacher picker may change the speaker.
  const teacherSelected = useRef(false);
  useEffect(() => {
    if (teacherSelected.current || liveChat || convHistoryRef.current.some(turn => turn.role === "user")) return;
    const byId = TUTORS.find(t => t.id === profile.preferredTutor);
    const byStyle = TUTORS.find(t => t.voiceStyle === profile.voiceStyle);
    const preferred = byId ?? byStyle;
    if (preferred && preferred.id !== tutorId) setTutorId(preferred.id);
  }, [profile.preferredTutor, profile.voiceStyle, tutorId, liveChat]);

  const speak = useCallback((text: string, language = uiLang, onEnd?: () => void, opts: GoogleSpeakOptions = {}) => {
    const t = stripMarkdownForSpeech(text)
      .replace(/^(?:Teacher|AI|Assistant|System):\s*/i, "")
      .replace(/\b(?:Student|User):\s*/gi, "")
      .trim();
    // Send the complete cleaned reply to the shared sentence queue. The queue
    // owns sentence splitting and mixed-script voice selection; trimming this
    // to the first line made the UI show a full reply while the teacher spoke
    // only its opening fragment and released the mic too early.
    setVoiceError(null);
    synth.speak(t, language, onEnd, {
      onAudioError: setVoiceError,
      ...opts,
      guruVoice: true,
      nativeLanguage: opts.nativeLanguage ?? (uiLang !== "English" ? uiLang : undefined),
      streamAudio: liveChatRef.current,
      firstAudioTimeoutMs: liveChatRef.current ? 4_000 : undefined,
      voiceGender: opts.voiceGender ?? tutor.voiceGender,
      voiceStyle: opts.voiceStyle ?? tutor.voiceStyle,
      speechStyle: opts.speechStyle ?? `Live spoken conversation. ${TUTOR_TTS_DELIVERY[tutor.id] ?? "Natural, warm and attentive."} Use natural Indian English pronunciation whenever speaking English. Use the rhythm of a one-to-one conversation. Acknowledge the learner warmly, pause briefly at a change of thought, and give a practice phrase space to be heard. Let emphasis follow meaning.`,
      rate: Math.min(opts.rate ?? ENGLISH_GURU_SPEECH_RATE, ENGLISH_GURU_SPEECH_RATE),
    });
  }, [synth, uiLang, tutor.id, tutor.voiceGender, tutor.voiceStyle]);

  /**
   * speakRef — always-current speak function so handleConvPhrase doesn't need
   * `speak` in its deps (speak changes whenever synth.isSpeaking toggles).
   */
  const speakRef = useRef(speak);
  useEffect(() => { speakRef.current = speak; }, [speak]);
  useEffect(() => { ttsSpeakingRef.current = synth.isSpeaking; }, [synth.isSpeaking]);
  // Echo-rejection state: the AI's most recent spoken text and when it finished.
  // handleConvPhrase uses these to drop mic captures that are really the AI's
  // own voice coming back through the speaker.
  const lastAiSpeechRef = useRef("");
  const lastAiSpeechEndRef = useRef(0);
  const lastSubstantiveTutorQuestionRef = useRef("");
  const lastLanguageTaskRef = useRef<{ source: string; language: string; historyLength: number } | null>(null);
  const explicitQuestionReferentRef = useRef<{ source: string; historyLength: number } | null>(null);

  const cancelActiveTurn = useCallback(() => {
    liveTurnGenerationRef.current += 1;
    resetAI();
    synth.stop();
    speechRef.current.stop();
    aiBusyRef.current = false;
    if (speakSafetyTimerRef.current) {
      clearTimeout(speakSafetyTimerRef.current);
      speakSafetyTimerRef.current = null;
    }
    silenceProbeActiveRef.current = false;
  }, [resetAI, synth]);

  const handleSelectTutor = useCallback((id: string) => {
    const t = getTutorById(id);
    if (!t || id === tutorId) return;
    unlockAudio();
    cancelActiveTurn();
    const generation = liveTurnGenerationRef.current;
    teacherSelected.current = true;
    setTutorId(id);
    updateProfile({ voiceStyle: t.voiceStyle as typeof profile.voiceStyle, voiceGender: t.voiceGender, preferredTutor: id });
    // Keep the lesson, prior turns, suggestions and translation context intact.
    const history = convHistoryRef.current;
    const last = history[history.length - 1];
    const question = last?.role === "ai" ? last.text.trim().match(/[^.!?।]+\?$/)?.[0]?.trim() ?? "" : "";
    const intro = `Hi, I’m ${t.name}. ${question || "Where would you like to pick up?"}`;
    const greeting = teacherTurn(intro, liveChatRef.current);
    setConvHistory(h => [...h, greeting]);
    lastAiSpeechRef.current = intro;
    if (livePausedRef.current) { setConvFlowState("idle"); return; }
    aiBusyRef.current = true;
    setConvFlowState("ai-speaking");
    const release = () => {
      if (generation !== liveTurnGenerationRef.current) return;
      if (speakSafetyTimerRef.current) { clearTimeout(speakSafetyTimerRef.current); speakSafetyTimerRef.current = null; }
      aiBusyRef.current = false;
      lastAiSpeechEndRef.current = Date.now();
      if (liveChatRef.current && !livePausedRef.current) {
        speechRef.current.suppressUntil(Date.now() + 900);
        speechRef.current.blockFor(0);
        setConvFlowState("user-speaking");
        speechRef.current.startContinuous(p => handleConvPhraseRef.current?.(p));
      } else setConvFlowState("idle");
    };
    speakSafetyTimerRef.current = setTimeout(() => { synth.stop(); release(); }, 90_000);
    speakRef.current(intro, "English", release, {
      voiceGender: t.voiceGender, voiceStyle: t.voiceStyle,
      speechStyle: "Speak in natural Indian English, warmly and clearly, like a conversational teacher.",
    });
  }, [cancelActiveTurn, tutorId, updateProfile, synth]);

  const teacherShort = tutor.name.replace(/\s+(Ma'am|Sir)$/i, "");
  const coachStudentName = /^(?:admin|user|test|guest)$/i.test(profile.name.trim())
    ? "a student"
    : profile.name || "a student";

  // Sentinel value for silence-probe turns (no visible user message added)
  const SILENCE_MARKER = "__silence__";
  const silenceFallbacks = [
    "Take your time. Try just the first few words when you’re ready.",
    "I’m listening. One short sentence is enough to start.",
  ];
  const normalizeReply = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
  /** Word-overlap ratio (0–1) used to spot a paraphrased repeat of an earlier reply. */
  const similarity = (a: string, b: string) => {
    if (!a || !b) return 0;
    const aWords = new Set(a.split(" ").filter(Boolean));
    const bWords = b.split(" ").filter(Boolean);
    if (!aWords.size || !bWords.length) return 0;
    return bWords.filter((w) => aWords.has(w)).length / Math.max(aWords.size, bWords.length);
  };
  const collapseRepeatedSpeech = (text: string) => {
    const words = text.trim().split(/\s+/);
    // Android/server transcription can append the same short phrase twice:
    // "I want to know some I want to know some words." Keep one copy.
    for (let size = Math.min(8, Math.floor(words.length / 2)); size >= 2; size--) {
      for (let start = 0; start + size * 2 <= words.length; start++) {
        const first = words.slice(start, start + size).map((w) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""));
        const second = words.slice(start + size, start + size * 2).map((w) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""));
        if (first.every((word, index) => word && word === second[index])) {
          words.splice(start + size, size);
          return collapseRepeatedSpeech(words.join(" "));
        }
      }
    }
    return words.join(" ");
  };
  const variedFallback = (userMsg: string, isSilenceProbe: boolean) => {
    const turn = liveFallbackTurnRef.current++;
    const lower = userMsg.toLowerCase();
    const transliteratedWordMeanings: Record<string, { word: string; meaning: string; example: string }> = {
      paryavaran: { word: "environment", meaning: "the natural world around us", example: "I care about protecting the environment." },
      vatavaran: { word: "environment", meaning: "the surroundings or atmosphere around us", example: "The office has a friendly environment." },
      swachh: { word: "clean", meaning: "not dirty", example: "We should keep our streets clean." },
      jal: { word: "water", meaning: "the clear liquid that people, animals and plants need", example: "We must save water." },
      prakriti: { word: "nature", meaning: "the world of plants, animals and the outdoors", example: "I enjoy spending time in nature." },
    };
    const transliteratedMatch = Object.entries(transliteratedWordMeanings)
      .find(([source]) => new RegExp(`\\b${source}\\b`, "i").test(lower));
    const hasHowAreYou = /\bhow\s+are\s+you\b|\bhow're\s+you\b/.test(lower);
    const definitionMatch = lower.match(/\b(?:what is|what does|meaning of|define)\s+([a-z][a-z-]*)/i);
    const definitionWord = definitionMatch?.[1]?.toLowerCase() ?? "";
    let pool: string[];
    if (isSilenceProbe) {
      pool = silenceFallbacks;
    } else if (incompleteEnding(userMsg)) {
      pool = ["Can you give me just the last few words?", "Finish this line your way. What I mean is…"];
    } else if (transliteratedMatch) {
      const [, translation] = transliteratedMatch;
      pool = [
        `${hasHowAreYou ? "I’m doing well, thank you. " : ""}"${translation.word}" is the English word for ${translation.meaning}. For example, “${translation.example}” Can you make your own sentence?`,
      ];
    } else if (hasHowAreYou) {
      pool = [
        "I’m doing well, thank you. I’m ready to practise with you. How has your day been?",
        "I’m good, thank you. Let’s keep this conversation natural. What have you been working on today?",
      ];
    } else if (definitionWord) {
      const definitions: Record<string, string> = {
        social: "Social means connected with spending time or communicating with other people. For example, “I enjoy social conversations with my friends.” Can you make your own sentence with “social”?",
        family: "Family means the people who are related to you, such as your parents, siblings, cousins, or children. For example, “My family supports me.” Can you make a sentence with “family”?",
        vocabulary: "Vocabulary means the words that a person knows and uses. For example, “I’m building my English vocabulary.” Tell me one new word you want to learn.",
        confident: "Confident means feeling sure about your ability. For example, “I feel confident when I practise.” When do you feel confident speaking English?",
      };
      pool = [
        definitions[definitionWord] ?? (practiceWords.has(definitionWord)
          ? `${definitionWord} means ${practiceWords.get(definitionWord)!.meaning}. For example, ${practiceWords.get(definitionWord)!.example}`
          : `I need a little context for “${definitionWord}”. How was it used in the sentence?`),
      ];
    } else if (/\b(?:learn|speak|practise|practice) (?:some )?english\b/i.test(lower)) {
      pool = [
        "Picture your first day at a new job. I’m sitting next to you. How would you start our conversation?",
        "Let’s make a short voice note. Tell a friend one thing you’re planning this weekend.",
        "Imagine you’ve ordered lunch and the wrong dish arrives. How would you explain the mix-up politely?",
      ];
    } else if (/\b(?:work|job|project|office|internship)\b/.test(lower)) {
      pool = [
        "That connects to your goals. What was your personal responsibility in that work?",
        "Tell me about the result. What changed because of your effort?",
        "What part felt difficult, and what did you try first?",
        "If you could do that project again, what would you change?",
      ];
    } else if (lower.includes("family") || lower.includes("friend") || lower.includes("home")) {
      pool = [
        "That sounds meaningful. What is one small detail that makes it special?",
        "I can picture that. How did the other person respond?",
        "That kind of experience stays with us. What did it teach you?",
        "Would you describe that moment as funny, difficult, or comforting — and why?",
      ];
    } else if (lower.includes("feel") || lower.includes("happy") || lower.includes("difficult") || lower.includes("problem")) {
      pool = [
        "That sounds honest. What helped you handle the moment?",
        "I hear the feeling in that. What happened just before things changed?",
        "That was a real experience. What would you tell a friend facing something similar?",
        "What did you learn about yourself from that situation?",
      ];
    } else {
      return freshPrompt(userMsg, convHistoryRef.current);
    }
    const previous = normalizeReply(lastLiveFallbackRef.current);
    const available = pool.filter((reply) => normalizeReply(reply) !== previous);
    const source = available.filter(reply => !convHistoryRef.current.slice(-18).some(t => t.role === "ai" && similarity(normalizeReply(t.text), normalizeReply(reply)) > 0.83));
    const reply = source.length ? source[turn % source.length]! : freshPrompt(userMsg, convHistoryRef.current);
    lastLiveFallbackRef.current = reply;
    return reply;
  };

  // Live chat phrase handler
  /**
   * Produce the beginner aids for a completed tutor turn: 2–3 suggested
   * replies (English + phonetic + translation) and, when the learner's own
   * turn could be said better, a gentle coach note. Both are best-effort —
   * any failure just means no chips, never a broken conversation.
   */
  const buildTurnAids = useCallback(async (
    tutorReply: string,
    studentSaid: string,
    helperLanguage: string,
    tutorIndex: number,
  ) => {
    if (!tutorReply.trim()) return;
    const base = (import.meta.env.BASE_URL ?? "/").replace(/\/$/, "");
    const useEnglishOnlyHints = helperLanguage === "English";
    const nativeTarget = useEnglishOnlyHints ? "English" : helperLanguage;
    const spokeNative = /[ऀ-ൿঀ-৿਀-੿઀-૿଀-୿஀-௿ఀ-౿ಀ-೿ഀ-ൿ؀-ۿ]/.test(studentSaid);
    const wantCoach = spokeNative || studentSaid.trim().split(/\s+/).filter(Boolean).length < 5;

    const askAi = (system: string, prompt: string) => fetch(`${base}/api/ai/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      signal: AbortSignal.timeout(12_000),
      body: JSON.stringify({ system, prompt }),
    });

    const [replyRes, coachRes] = await Promise.allSettled([
      askAi(
        useEnglishOnlyHints
          ? `You help an absolute-beginner English learner. Read the tutor's last message and write 3 short replies the student could say next. Rules:
- Each "en" reply is at most 8 words, simple everyday English, a natural answer to the tutor.
- "phonetic" is a friendly pronunciation syllable hint in plain Latin letters (e.g. "Say: Eye live in Mumbai").
- "native" is a short 4-to-7 word English tip explaining when to use it.
Return STRICT JSON only: {"replies":[{"en":"...","phonetic":"...","native":"..."}]}. No markdown, no extra keys.`
          : `You help an absolute-beginner Indian English learner whose Helper Language is ${nativeTarget}. Read the tutor's last message and write 3 short replies the student could say next. Rules:
- Each English reply is at most 8 words, simple everyday English, a natural answer to the tutor.
- "phonetic" is that English sentence spelled out in ${nativeTarget === "Hindi" ? "Devanagari" : `${nativeTarget} script`} exactly as a beginner would pronounce it.
- "native" is the accurate ${nativeTarget} translation of the same sentence.
Return STRICT JSON only: {"replies":[{"en":"...","phonetic":"...","native":"..."}]}. No markdown, no extra keys.`,
        tutorReply.slice(0, 600),
      ),
      wantCoach
        ? askAi(
            useEnglishOnlyHints
              ? `You are a kind English coach for a first-time beginner. Given what the student said, return STRICT JSON: {"better":"...","why":"..."} where "better" is the natural simple English way to say the same thing (max 12 words), and "why" is ONE short gentle sentence in plain simple English explaining why. If the student's sentence is already good English, return {"better":"","why":""}. No markdown.`
              : `You are a kind English coach for an Indian beginner whose Helper Language is ${nativeTarget}. Given what the student said, return STRICT JSON: {"better":"...","why":"..."} where "better" is the natural English way to say the same thing (max 12 words), and "why" is ONE short warm sentence in ${nativeTarget} (native script) explaining the change. If the student's sentence is already good English, return {"better":"","why":""}. No markdown.`,
            studentSaid.slice(0, 400),
          )
        : Promise.resolve(null),
    ]);

    const parse = async (r: PromiseSettledResult<Response | null>) => {
      if (r.status !== "fulfilled" || !r.value || !r.value.ok) return null;
      try {
        const data = await r.value.json() as { text?: string };
        const raw = data.text ?? "";
        const match = raw.match(/\{[\s\S]*\}/);
        return match ? JSON.parse(match[0]) : null;
      } catch { return null; }
    };

    const replyJson = await parse(replyRes);
    if (replyJson && Array.isArray(replyJson.replies)) {
      const clean: SuggestedReply[] = replyJson.replies
        .filter((x: unknown): x is SuggestedReply => Boolean(x && typeof (x as SuggestedReply).en === "string" && (x as SuggestedReply).en.trim()))
        .slice(0, 3)
        .map((x: SuggestedReply) => ({ en: x.en.trim(), phonetic: (x.phonetic ?? "").trim(), native: (x.native ?? "").trim() }));
      if (clean.length && convHistoryRef.current.at(-1)?.role === "ai" && convHistoryRef.current.at(-1)?.text === tutorReply) setSuggestions(clean);
    }

    const coachJson = await parse(coachRes);
    if (coachJson && typeof coachJson.better === "string" && coachJson.better.trim()) {
      setCoachNotes((prev) => ({
        ...prev,
        [tutorIndex - 1]: { better: coachJson.better.trim(), why: (coachJson.why ?? "").trim() },
      }));
    }
  }, []);

  const pauseByVoice = useRef<() => void>(() => {});
  const handleConvPhrase = useCallback((phrase: string, typed = false) => {
    const command = flowControl(phrase);
    if (command === "noise") return;
    if (command === "pause" && liveChatRef.current) {
      pauseByVoice.current();
      return;
    }
    const isSilenceProbe = phrase === SILENCE_MARKER;
    if (!isSilenceProbe && !typed && hasUnexpectedNonLatinScript(phrase, uiLang)) {
      handleUnclearSpeechRef.current?.();
      return;
    }
    const practisingLine = rehearsal(lastAiSpeechRef.current);
    const deliberateRepeat = practisingLine && Date.now() - lastAiSpeechEndRef.current >= 500;
    // Guard: normal phrases need content; silence probes just need the channel to be free.
    if (!isSilenceProbe && (
      !phrase.trim()
      || (!liveChatRef.current && isStreaming)
      || aiBusyRef.current
      || (!liveChatRef.current && ttsSpeakingRef.current)
      || livePausedRef.current
    )) return;
    // MediaRecorder/Web Speech can emit the same final result twice during a
    // recorder handoff. Without this guard one utterance creates two AI turns,
    // which looks like the tutor is repeating itself.
    if (!isSilenceProbe && !typed) {
      const normalizedPhrase = phrase.toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
      const now = Date.now();
      if (
        normalizedPhrase.length >= 4
        && !deliberateRepeat
        && normalizedPhrase === lastAcceptedPhraseRef.current.text
        && now - lastAcceptedPhraseRef.current.at < 5000
      ) return;
      if (normalizedPhrase.length >= 4) {
        lastAcceptedPhraseRef.current = { text: normalizedPhrase, at: now };
      }
    }
    if (isSilenceProbe && (aiBusyRef.current || !liveChatRef.current)) return;
    if (!isSilenceProbe && !sessionStartedTrackedRef.current) {
      sessionStartedTrackedRef.current = true;
      trackFunnel("first_session_started", {
        feature: liveChatRef.current ? "english_guru_live" : "english_guru_chat",
        authenticated: Boolean(user),
        guest: !user,
      });
    }
    // Re-open the conversation immediately after the teacher finishes. We rely
    // on the content-based echo guard below instead of a fixed multi-second
    // dead zone, so a learner can naturally interrupt/respond right away.
    // Echo guard: a phrase arriving within ~3.5s of the AI finishing, that closely
    // matches what the AI just said, is the mic hearing the speaker — not the user.
    // Drop it so the teacher never "replies to its own voice".
    if (!isSilenceProbe && !typed && !deliberateRepeat && Date.now() - lastAiSpeechEndRef.current < 6000) {
      const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
      const p = norm(phrase);
      const ai = norm(lastAiSpeechRef.current);
      if (p.length >= 6 && ai) {
        const words = p.split(" ");
        const aiWords = new Set(ai.split(" "));
        const overlap = words.filter(w => aiWords.has(w)).length / words.length;
        // Substring match for longer fragments; overlap match needs several words
        // at a high ratio so short legit replies ("yes", "okay, tell me more")
        // are never mistaken for the AI's own echo. No upper word-count cap —
        // longer echoed phrases (15+ words) must be caught too.
        if ((p.length >= 10 && ai.includes(p)) || (words.length >= 4 && overlap >= 0.85)) return;
      }
    }
    // Real user phrase resets the silence-nudge counter
    if (!isSilenceProbe) {
      silenceProbeCountRef.current = 0;
      silenceProbeActiveRef.current = false;
      gamAwardRef.current("message", { product: "english-guru" });
    }
    aiBusyRef.current = true;
    const turnGeneration = liveTurnGenerationRef.current;
    // Measure the silence interval as well as recognition, generation and playback.
    const voiceEnd = !isSilenceProbe && !typed ? speechRef.current.lastVoicedAt() : 0;
    const transcriptAt = Date.now();
    const livePlayback = voiceEnd ? { deadline: voiceEnd + 2450 } : undefined;
    const onAudioStart = voiceEnd ? () => {
      const elapsedMs = Date.now() - voiceEnd;
      console.info("[voice-latency] first-reply-audio", { elapsedMs, recognitionMs: transcriptAt - voiceEnd, underThreeSeconds: elapsedMs < 3000 });
    } : undefined;
    if (liveChatRef.current) {
      // Live voice mode: hard-stop the mic and block it for the whole
      // think+speak cycle so it can never capture the AI's own voice from the
      // speaker (echo / self-repeat). The block is released in the speak onEnd.
      speechRef.current.pause();
    } else {
      // Typed mode: just stop any active recognition — never apply the long
      // pause block, or the mic button would stay dead afterwards.
      speechRef.current.stop();
    }
    setConvFlowState("ai-thinking");
    void (async () => {
      try {
        const rawMsg = isSilenceProbe ? "" : typed ? phrase : spokenVisualRequest(collapseRepeatedSpeech(phrase));
        const media = mediaRequest(rawMsg,convHistoryRef.current);
        const userMsg = media?.request ?? rawMsg;
        const course = !isSilenceProbe && levelCheckQuestionIdx === null && (command === "next" || practiceStyle !== "roleplay")
          ? coachingTurn(userMsg, uiLang, convHistoryRef.current) : undefined;
        let quick = media?.reply ?? course ?? (!isSilenceProbe && levelCheckQuestionIdx === null
          ? quickLesson(userMsg, uiLang, convHistoryRef.current) : undefined);
        const directLanguageCommand = !isSilenceProbe && isDirectHelperLanguageCommand(userMsg);
        const languageRequest = !isSilenceProbe
          ? requestedHelperLanguage(userMsg) ?? (directLanguageCommand && uiLang !== "English" ? uiLang : null)
          : null;
        // Only add normal phrases to visible conversation history
        if (!isSilenceProbe) {
          setConvHistory(h => [...h, { role: "user", text: rawMsg }]);
        }
        // Ask for a concrete usage example before an isolated unfamiliar
        // expression is treated as a general translation of the previous turn.
        const targetWord = !quick && !isSilenceProbe && levelCheckQuestionIdx === null
          ? definitionFocus(userMsg) : "";
        if (targetWord && !resolveRequestedLesson(userMsg, convHistoryRef.current)) {
          const base = (import.meta.env.BASE_URL ?? "/").replace(/\/$/, "");
          quick = await illustratedWord(base, targetWord, languageRequest ?? uiLang, typed ? 5200 : 1350);
          if (turnGeneration !== liveTurnGenerationRef.current) return;
        }
        // Build AI context. A six-message window made the model forget the topic
        // within a few turns and fall back on generic acknowledgements, so keep
        // a fuller recent history (~7 exchanges) while still bounding tokens.
        const historySlice = [...convHistoryRef.current.slice(-14)];
        if (!isSilenceProbe) historySlice.push({ role: "user" as const, text: userMsg });
        const recentHistory = historySlice
          .map(m => `${m.role === "user" ? "Student" : teacherShort}: ${m.text}`).join("\n");
        // Keep the latest useful tutor sentence for general explanation requests.
        // A previous error or generic acknowledgement is never a valid source.
        const previousTeacherMessage = [...convHistoryRef.current]
          .reverse()
          .find((item) =>
            item.role === "ai"
            && !isTranslationRecoveryMessage(item.text),
          )?.text
          ?? (
            !isTranslationRecoveryMessage(lastAiSpeechRef.current)
              ? lastAiSpeechRef.current
              : ""
          );
        // “Can you speak this sentence in Telugu?” often refers to the learner's
        // own previous Hindi/mixed-language sentence, not the tutor's last reply.
        // Walk backward through the actual conversation and use the nearest real
        // sentence from either person, skipping translation commands and recovery
        // messages. This also supports Hindi→Telugu and other native→native turns.
        const latestTutorQuestion = lastSubstantiveTutorQuestionRef.current
          || [...convHistoryRef.current]
            .reverse()
            .find((item) =>
              item.role === "ai"
              && item.text.includes("?")
              && !isNonReferentialTutorMessage(item.text),
            )?.text
          || previousTeacherMessage;
        if (refersToTutorQuestion(userMsg) && latestTutorQuestion) {
          explicitQuestionReferentRef.current = {
            source: latestTutorQuestion,
            historyLength: convHistoryRef.current.length,
          };
        }
        const carriedQuestionReferent = explicitQuestionReferentRef.current;
        const hasFreshCarriedQuestion = Boolean(
          carriedQuestionReferent
          && convHistoryRef.current.length - carriedQuestionReferent.historyLength <= 4
          && (
            refersToTutorQuestion(userMsg)
            || /\b(?:this|that|it)(?:\s+(?:question|sentence|phrase))?\b/i.test(userMsg)
          ),
        );
        const previousReferencedMessage = hasFreshCarriedQuestion && carriedQuestionReferent
          ? carriedQuestionReferent.source
          : resolveReferencedMessage(
              convHistoryRef.current,
              userMsg,
              previousTeacherMessage,
            );
        // Treat "say what you asked in Hindi" as a real translation request.
        // This common learner phrasing is easy for a small live-chat model to
        // mistake for a request to continue coaching, especially when it is
        // written in Devanagari. Give the model the exact source sentence.
        const legacyNativeTranslationDetected =
          uiLang !== "English" && (
             /(?:say|speak|read|repeat|tell).{0,35}(?:what|question).{0,35}(?:asked|said).{0,25}(?:in|using)\s+(?:hindi|marathi|tamil|telugu|bengali|gujarati|kannada|malayalam|punjabi|odia|urdu)/i.test(userMsg)
            || /(?:हिंदी|मराठी|तमिल|தமிழ்|तेलुगु|తెలుగు|बंगाली|बংলা|गुजराती|ગુજરાતી|कन्नड़|ಕನ್ನಡ|मलयालम|മലയാളം|पंजाबी|ਪੰਜਾਬੀ|उर्दू|اردو).{0,45}(?:बोलिए|कहिए|दोहराइए|बताइए).{0,45}(?:पूछा|कहा|सवाल)/u.test(userMsg)
          );
        const legacyDirectTranslationDetected =
          uiLang !== "English"
          && /(?:translate|say|speak|read|repeat|tell|explain|meaning).{0,55}(?:in|to|using)\s+(?:hindi|marathi|tamil|telugu|bengali|gujarati|kannada|malayalam|punjabi|odia|assamese|urdu)/i.test(userMsg)
          // “Speak in Hindi” is a language-setting command. Only classify it
          // as translation when the learner names something to translate.
          && /\b(?:translate|meaning|mean|this|that|sentence|phrase|question|word)\b/i.test(userMsg);
        const priorLanguageTask = lastLanguageTaskRef.current;
        const continuesPriorLanguageTask = Boolean(
          priorLanguageTask
          && !requestedHelperLanguage(userMsg)
          && isExplanationRequest(userMsg)
          && /\b(?:this|that|it|question|sentence|phrase|word)\b/i.test(userMsg)
          && convHistoryRef.current.length - priorLanguageTask.historyLength <= 4,
        );
        const translationLanguage = languageRequest
          ?? (continuesPriorLanguageTask && priorLanguageTask ? priorLanguageTask.language : uiLang);
        const translationRequested = !quick && !isSilenceProbe
          && (
            continuesPriorLanguageTask
            || isNativeTranslationRequest(userMsg, translationLanguage, Boolean(previousReferencedMessage))
            || legacyNativeTranslationDetected
            || legacyDirectTranslationDetected
          );
        const explanationRequested = translationRequested && isExplanationRequest(userMsg);
        const translationSource = translationRequested
          ? meaningSource(userMsg, convHistoryRef.current) ?? (continuesPriorLanguageTask && priorLanguageTask
            ? priorLanguageTask.source
            : extractTranslationSource(userMsg, previousReferencedMessage))
          : "";
        // A language *switch* only exists when the learner names a language
        // DIFFERENT from the one already selected. Without this guard, any
        // ordinary sentence containing the word "बोलिए" ("say it") was treated
        // as a switch to the current language and answered with the same canned
        // confirmation sentence, turn after turn — the "tutor is stuck repeating
        // itself" bug.
        const isDirectLanguageRequest = Boolean(
          !quick && languageRequest
          && directLanguageCommand
          && (uiLang !== "English" || /^(?:please\s+)?(?:(?:can|could) you\s+)?(?:switch(?: the helper language)? to|speak(?: to me)?(?: in)?|respond in|reply in|use)\s+\w+(?:\s+(?:please|from now on))?[.!?]*$/i.test(userMsg.trim()))
          && languageRequest !== uiLang
          && !translationRequested
          && !/(?:translate|meaning\s+of|what\s+(?:is|does|do|did)\s+(?:this|that))/i.test(userMsg),
        );
        const translationInstruction = translationRequested
          ? translationSource
            ? `\n[HIGHEST PRIORITY TRANSLATION REQUEST: Translate the exact source text "${translationSource}" into natural ${translationLanguage}. The source may be English or another Indian language. Return only the complete translation in ${translationLanguage}'s standard written form. Do not answer with an acknowledgement, a generic coaching phrase, a new question, or an exercise.]\n`
            : `\n[HIGHEST PRIORITY TRANSLATION REQUEST: Ask the learner to repeat the source sentence in ${translationLanguage}. Do not invent a translation.]\n`
          : "";
        const escapedUiLang = translationLanguage.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const archiveTranslationRequest = new RegExp(
          `\\b(say|speak|read|repeat|tell|explain|translate)\\b[^.?!]{0,25}\\b(in|into)\\b\\s*${escapedUiLang}\\b`
            + `|\\bwhat\\s+(does|do|did)\\b[^.?!]{0,30}\\bmean\\b`
            + `|\\bmeaning\\s+of\\b|\\btranslate\\b`,
          "i",
        );
        const explicitTranslationDirective =
          translationRequested && archiveTranslationRequest.test(userMsg)
             ? `\n[TRANSLATION TASK FOR THIS REPLY: Translate the exact source "${translationSource || previousReferencedMessage}" into natural ${translationLanguage} in its standard written form. The source may be English or another Indian language. Do not acknowledge, coach, ask a new question, or invent a practice sentence. Return the full translation.]\n`
            : "";
        resetAI();

        let webContext = "";
        if (
          turnGeneration !== liveTurnGenerationRef.current ||
          (liveChatRef.current && livePausedRef.current)
        ) {
          if (turnGeneration === liveTurnGenerationRef.current) aiBusyRef.current = false;
          return;
        }

        const visualRequest = !isSilenceProbe && requestedVisual(userMsg);
        const practiceTurn = !isSilenceProbe && !translationRequested && !isDirectLanguageRequest && levelCheckQuestionIdx === null;
        const preference = practiceTurn
          ? spokenAddress(userMsg, practisingLine || practiceStyle === "roleplay") : undefined;
        const nativeInputLanguage = !isSilenceProbe && !translationRequested && !preference
          ? detectNativeInputLanguage(userMsg, uiLang)
          : null;
        const responseHelperLanguage = nativeInputLanguage ?? uiLang;
        const isEnglishNative = responseHelperLanguage === "English";
        const nativeInputDetected = Boolean(nativeInputLanguage);
        const learnerStuck = practiceTurn && /(?:समझ\s*(?:में\s*)?(?:नहीं|नही)|क्या\s*बोल|पता\s*नहीं|क्या\s*सिखा|\b(?:i don[’']t understand|i do not understand|what should i say|i am confused|i[’']m confused|i don[’']t know what to say|stop repeating)\b)/iu.test(userMsg);
        const clipped = practiceTurn && incompleteEnding(userMsg);
        const inputLooksUnclear = !quick && !isSilenceProbe && !translationRequested && !isDirectLanguageRequest && !preference && !practisingLine && (clipped || isUnclearLearnerInput(userMsg));
        const feedback = practiceTurn ? feedbackInstruction(userMsg) : "";
        const memory = practiceTurn && !preference && !inputLooksUnclear
          ? rateMove(user?.id, lastMove.current, userMsg, lastAiSpeechRef.current)
          : readPractice(user?.id);
        const selectedMove = pickMove(memory, historySlice.length, lastMove.current);
        lastMove.current = undefined;
        let guidedResponse = "";
        const learnerForm = preference ?? voiceWording.resolve(memory, profileForm, userMsg,
          liveChatRef.current && !typed && practiceTurn && !practisingLine && !inputLooksUnclear && practiceStyle !== "roleplay");
        if (liveChatRef.current) setSessionForm(learnerForm);
        const guidance = addressInstruction(learnerForm);
        if (practiceTurn && !feedback && !preference && memory.learn && !practisingLine && !userMsg.includes("?")) {
          if (!command && !media && !visualRequest) adaptTurn(user?.id, userMsg, "coach", learnerStuck || inputLooksUnclear);
          refreshPractice(i => i + 1);
        }
        const prevWasClarification = wasPreviousTurnClarification(convHistoryRef.current);
        let unclearInstruction = "";
        if (!isSilenceProbe && !translationRequested && !isDirectLanguageRequest) {
          if (inputLooksUnclear && (unclearTurnCountRef.current >= 1 || prevWasClarification)) {
            unclearTurnCountRef.current = 0;
            unclearInstruction = `\n[CLARITY RULE — STILL UNCLEAR ON 2ND ATTEMPT, MOVE ON NOW: The learner's reply is still not clear after a clarification attempt. Do NOT ask them to repeat or clarify again. Warmly say "No problem at all — let's move on!"${isEnglishNative ? "" : ` (or naturally in ${responseHelperLanguage})`} and ask one fresh, easy question.]\n`;
          } else if (inputLooksUnclear) {
            unclearTurnCountRef.current = 1;
            unclearInstruction = `\n[CLARITY RULE — 1ST UNCLEAR ATTEMPT: The learner's message seems unclear or incomplete ("${userMsg}"). Politely ask ONCE in one short sentence to repeat or clarify what they meant. Do not guess their intended words.]\n`;
          } else if (prevWasClarification && unclearTurnCountRef.current >= 1) {
            unclearTurnCountRef.current = 0;
            unclearInstruction = `\n[CLARITY RULE — 2ND ATTEMPT FOLLOW-UP: You already asked to clarify on your previous turn. If their message still is not clear, do NOT ask to clarify again — warmly say no problem and move on immediately to a fresh topic or question. Only reply normally if their meaning is now clear.]\n`;
          } else {
            unclearTurnCountRef.current = 0;
          }
        }
        if (learnerStuck) {
          unclearTurnCountRef.current = 0;
          unclearInstruction = "\n[LEARNER NEEDS HELP: Stop the previous drill. Explain what you wanted them to do in their chosen helper language, using one concrete model, then offer an easy choice. Do not demand the same sentence again. If they change topic, follow it.]\n";
        }
        const languageGuidance = isEnglishNative
           ? `The learner's selected Helper Language is English. Respond strictly in clear, simple, natural English using Latin letters only. NEVER switch to Hindi, Telugu, Tamil, or any other Indian language or non-Latin script. Start with the substance of your reply rather than a repeated acknowledgement or filler. Use ordinary everyday language and natural contractions. Never force slang, motivational phrases, or artificial enthusiasm.`
           : nativeInputDetected
             ? `The learner's selected helper language is ${responseHelperLanguage}. This is the only Indian language you may use for help, even if speech recognition transcribes the learner's words in another Indian script. Understand and answer the actual message, not a vague acknowledgement or an unrelated question. Reply FIRST in two complete, natural ${responseHelperLanguage} sentences using its standard native script. Address the learner's meaning, explain the difficulty simply, and give one concrete next step. You may add one short English practice sentence after the ${responseHelperLanguage} explanation, but do not make English the main reply.`
           : `The student's ONLY helper language is ${uiLang} — do NOT use any other Indian language (not Hindi, not Kannada, not Tamil, not any other — ONLY ${uiLang} when needed). English is the goal, so speak MOSTLY in simple, clear English and keep them practicing. But use ${uiLang} as a warm helping hand whenever they need it: if the student replies in ${uiLang}, tells you (in any language) that they didn't understand, or clearly seems confused, briefly explain the tricky word or idea in ${uiLang}, then continue in English. You may give a short ${uiLang} explanation when it genuinely helps, but never put it in quotation marks or brackets. When the student asks you to speak, say, or translate an English sentence in ${uiLang} — including phrases like "say this in ${uiLang}" or "can you speak this in ${uiLang}" — translate that exact sentence into natural ${uiLang} immediately and say the translation. Do not answer that request with a generic recovery phrase or an English practice prompt. When the student explicitly asks what an English word or sentence MEANS in ${uiLang} (or asks you to translate or explain it in ${uiLang}), immediately give that meaning written MOSTLY in ${uiLang} — keep English down to just the word being explained — so it is spoken aloud in a natural ${uiLang} accent; keep that reply short and focused on the meaning, then switch straight back to English in your very next reply. Never guess, reinterpret, or expand an unclear or possibly misheard word or acronym. Never discuss transcription errors or invent meanings unless the student clearly said them. If you are unsure, ask one short clarification in ${uiLang} without quoting the unclear phrase. Never leave them stuck or embarrassed — slow down, simplify, and lean on ${uiLang} to unblock them, then gently guide them back to English. When they're managing fine in English, keep your whole reply in English.`;

        const nativeScriptQuality = !isEnglishNative
          ? ` When writing ${responseHelperLanguage}, use its standard native script with complete vowel marks, diacritics, and natural conversational grammar. Never drop script marks, split words into isolated letters, transliterate, or invent phonetic spellings.`
          : "";

        const webContextNote = webContext
          ? `\n\nLive web context (use naturally if relevant): "${webContext}"`
          : "";

        type TurnKind = "direct-language" | "structured-language" | "conversation" | "silence";
        const turnKind: TurnKind = isDirectLanguageRequest
          ? "direct-language"
          : translationRequested
            ? "structured-language"
            : isSilenceProbe
              ? "silence"
              : "conversation";
        const requestedLesson = quick ? quick.visual : (!isSilenceProbe && !isDirectLanguageRequest
          ? resolveRequestedLesson(userMsg, convHistoryRef.current) : undefined);
        // A translated reply still gets the English illustration. Keep its spoken language intact.
        const localLesson = quick ? quick.visual : (!translationRequested && !nativeInputDetected ? requestedLesson : undefined);
        // Keep early speech local to this turn, including when a request is cancelled.
        let spokenFirstText = "";
        let firstSentenceDonePlaying = false;
        let finishFirst: (() => void) | undefined;
        let response = "";
        let structuredLanguageSucceeded = false;
        if (quick) {
          response = quick.text;
        } else if (localLesson) {
          response = (localLesson.picture || localLesson.link
            ? localLesson.meaning + " " + localLesson.example : explainLesson(localLesson));
        } else if (isSilenceProbe) {
          response = practisingLine
            ? "Take your time. Try saying just the first part, then finish the line when you’re ready."
            : variedFallback("", true);
        } else if (preference) {
          changePractice({ address: preference });
          response = `I’ll use ${preference} wording for you. Let’s pick up where we left off.`;
        } else if (clipped && !nativeInputDetected) {
          response = unclearTurnCountRef.current === 1
            ? "I missed the end of that thought. Could you finish just the last part?"
            : "Let’s try a shorter sentence. Start with “Today I” and add one action.";
        } else if (isDirectLanguageRequest && languageRequest) {
          // A direct request such as “Can you speak in Tamil?” is a setting
          // change, not a request to translate an arbitrary previous sentence.
          // Answer it locally so a live model cannot return malformed native
          // script when the learner asks for a language it already has selected.
          if (languageRequest !== uiLang) {
            setUiLang(languageRequest);
            saveLanguageSettings({ helpLang: languageRequest });
            updateProfile({ preferredLanguage: languageRequest });
          }
          response = languageRequest === "Hindi"
            ? tutor.voiceGender === "female"
              ? NATIVE_LANGUAGE_CONFIRMATIONS.Hindi!.female
              : NATIVE_LANGUAGE_CONFIRMATIONS.Hindi!.male
            : NATIVE_LANGUAGE_CONFIRMATIONS[languageRequest]?.[tutor.voiceGender]
              ?? NATIVE_RETRY_FALLBACKS[languageRequest]?.[tutor.voiceGender]
              ?? `Yes — I can help in ${languageRequest}. I’ll use clear ${languageRequest} when you get stuck, and we’ll keep practising in English.`;
        } else if (translationRequested && translationSource) {
          // Translation has its own non-streaming Gemini JSON contract. It never
          // enters the conversation stream, so Claude cannot answer a
          // translation request with a contextual coaching reply.
          try {
            response = await Promise.race([requestTranslation(
              translationSource,
              translationLanguage as TranslationLanguage,
              explanationRequested ? "explain" : "translate",
              learnerForm,
            ), new Promise<string>(resolve => setTimeout(() => resolve(""), liveChatRef.current && !typed ? 1400 : 8000))]);
            structuredLanguageSucceeded = response.trim().length > 0;
          } catch (error) {
            console.warn("[English Guru] structured translation failed", error);
            response = "";
          }
        } else if (translationRequested) {
          // “Can you speak this in Hindi?” is not safe to send to the coach
          // when there is no real English source in the conversation. Ask for
          // the source deterministically instead of letting the model invent
          // a native-language paragraph.
          response = NATIVE_TRANSLATION_CLARIFICATIONS[translationLanguage]?.[tutor.voiceGender]
            ?? "Please say the English sentence once more, and I’ll translate it clearly.";
        } else {
          response = await stream(
           `${recentHistory}${translationInstruction}${unclearInstruction}${
             levelCheckQuestionIdx
               ? `\n[LEVEL CHECK STEP ${levelCheckQuestionIdx}/3]: ${
                   levelCheckQuestionIdx < 3
                     ? `Acknowledge their answer briefly, then ask Question ${levelCheckQuestionIdx + 1} of 3 (a slightly harder everyday English question).`
                     : `Quickly give their level (Beginner, Intermediate, or Advanced) + 1 tip in simple ${uiLang !== "English" ? uiLang + " & English" : "English"}, plus a short daily practice suggestion.`
                 }\n`
               : ""
           }\n${teacherShort}:`,
           `You are ${teacherShort}, a warm, experienced Indian English coach on a live voice call with ${coachStudentName} (${level} English level). ${scenarioRef.current ? `Current practice: ${scenarioRef.current.en}. Stay in this scenario across turns unless the learner explicitly changes topic. ${scenarioRef.current.id === "customer" ? "Role-play the customer; let the learner act as the agent, then give brief feedback on their responses. " : scenarioRef.current.id === "ielts" ? "First establish whether IELTS or PTE is preferred. For IELTS, ask one examiner-style question at a time across introductory, cue-card and discussion practice. For PTE, use read-aloud, repeat-sentence or spoken-response practice. Give formative feedback, not official scores; do not invent images or claim acoustic assessment without audio evidence. " : scenarioRef.current.id === "campus" ? "Follow the learner’s choice of group discussion, viva, presentation or campus interview, ask realistic follow-ups, and give brief feedback. " : scenarioRef.current.id === "office" ? "Role-play team meetings, updates, professional requests and workplace conversations. " : ""}` : ""}${tutor.teachingStyle}. ${ENERGETIC_TUTOR_DIRECTION} ${TUTOR_SPEAKING_STYLES[tutor.id] ?? ""} ${languageGuidance}${nativeScriptQuality}

The app handles a short introduction once on teacher change. Do not repeat it in ordinary replies. Respect the previous conversation and continue the current exercise without restarting. Use natural Indian English and start immediately with a direct, relevant response or question. If the learner's name is unknown, ask what they prefer to be called naturally, without delaying the lesson.${!isEnglishNative ? `\nWhen using Hindi or another gendered Indian-language phrase, keep the teacher's grammar aligned with your own voice gender: ${tutor.voiceGender === "female" ? "use feminine forms such as samajh jaungi, karungi, and bataungi — never masculine -unga forms for yourself." : "use masculine forms such as samajh jaunga, karunga, and bataunga — never feminine -ungi forms for yourself."}` : ""}

${guidance} The teacher uses ${tutor.voiceGender === "female" ? "feminine" : "masculine"} grammar for the teacher’s own actions only.
${practiceTurn ? feedback || coachingMove(memory, historySlice.length, selectedMove) : ""}
${practiceTurn && !feedback && memory.learn && !visualRequest && !practisingLine && !inputLooksUnclear ? recallInstruction(convHistoryRef.current, userMsg) : ""}
Rules for spoken replies:
- If they answer with a new understandable sentence, accept the change of topic even during a repeat exercise. If they express confusion, stop the drill and make the next step easier with a specific example. Never insist that a correct sentence be repeated. Treat teaching as a shared conversation, not a quiz loop.
- Give a completed task credit and advance one step using a detail in the latest answer. Do not assign an unrelated "because" or "this morning" exercise. A new topic overrides the previous one. An incomplete answer is an opportunity to model the full phrase, then offer a simple choice. Treat Roman Hindi as Hindi, not noise.
- ALWAYS respond to the student's most recent message — the last line labelled "Student:". Answer that specific thing before anything else. Never reply to an older message or to the conversation as a whole.
- For ordinary practice: ${PRACTICE_STYLES[practiceStyle].direction} A level check, translation, or explicit learner request takes priority.
- Start with a useful short sentence, preferably under ten words. Speak like a person. If they give their name, use it once and follow up on their own detail. Avoid repeating introductions, asking for a name they gave or stacking questions.
- Use one to three short spoken sentences. Ask at most one question when it moves this exchange forward. A direct answer, invitation to retry, or response in character can stand on its own.
- Make the exchange worth continuing: use a concrete detail the learner actually shared, introduce a realistic choice, small surprise, useful workplace situation, or short imaginative scene only when relevant. Vary the format instead of asking a generic question every time. Never invent facts about the learner.
- When coaching, use complete, speakable examples. Do not set a fill-in-the-blank exercise unless explicitly requested. A short answer can fully answer your question. Ask about the new detail and move on.
- For rehearsal, model one useful phrase at a time. Stop after asking the learner to try it; do not immediately answer for them or switch topics. On their next attempt, respond to the actual attempt, then advance or offer one small correction. No unsolicited explanations of obvious greetings or simple introductions.
- If the learner is comfortable, gradually challenge them with authentic decisions, idioms or phrasing they can use in real life; explain an unfamiliar expression with its meaning and a relevant example. When genuinely teaching a new non-basic word or idiom, explicitly say the exact target followed by “means”, then provide a natural example. Never invent meanings; distinguish “I’m on it” (I will handle it) from “onto” (movement onto a surface) and “onto something” (discovering something). If they want to change topic or stop, respect that immediately.
- Illustrations play automatically for useful examples. For a story, role-play, grammar correction or comparison, show the idea through one everyday action. Begin a scene with “Imagine” or “Picture this” when natural. A specific GIF request takes priority over an older topic. Give a simple explanation with a concrete example or act out the requested situation. If the subject is unclear, ask for it. Never describe UI controls.
- When explaining a word or phrase in English, name it, say "means" and give a simple definition. Follow with "For example" and one concrete sentence. Respect the learner's requested language.
- Preserve the meaning of the learner’s words. Correct at most one point per turn. If unclear, ask ONCE to clarify; if already asked on the previous turn and still unclear, warmly move on instead of asking again. Do not infer pronunciation from text.
- NEVER repeat a question already asked. Questions already asked in this session:
${askedQuestionsRef.current.slice(-10).map((q, i) => `${i + 1}. ${q.slice(0, 180)}`).join("\n")}
- Adapt to the student's level (${level}):
  * Beginner: use simple common words, short sentences, and ${responseHelperLanguage === "English" ? "gentle clarifying examples" : `${responseHelperLanguage} guidance`} when helpful.
  * Intermediate: natural conversational pacing, better vocabulary choices.
  * Advanced: fluency, professional idioms, and nuanced expressions.
- Feedback and encouragement must NEVER repeat boilerplate phrases.
- NEVER use bullet points, numbered lists, dashes, asterisks, or any formatting.
- NEVER start your reply with your name or any label like "Teacher:".
- Prefer pronounceable spoken forms for acronyms and workplace terms. Say "A I", "H R", "R B I", or "business to business" rather than rushing compressed letter strings.
- Always finish your thought — never cut off mid-sentence.
- If asked about news, sports, films, prices, or current events: use supplied live context when available. Without current context, say briefly that the information may have changed and avoid guessing.${webContextNote}${translationInstruction}${explicitTranslationDirective}`,
          (_chunk, partialText) => {
            if (
              spokenFirstText
              || turnKind !== "conversation"
              || turnGeneration !== liveTurnGenerationRef.current
              || (liveChatRef.current && livePausedRef.current)
            ) return;
            const match = partialText.match(/^(?:[A-Za-z]+:\s*)?([\s\S]{6,}?[.!?।！？])(?:\s|$)/);
            if (!match) return;
            const rawFirst = match[1]?.trim() ?? "";
            if (practiceTurn && spokenPractice(rawFirst, userMsg) !== rawFirst) return;
            if (!rawFirst || /\b(?:Mr|Mrs|Dr|Ms|Prof|e\.g|i\.e)\.$/i.test(rawFirst) || weakReply(rawFirst) || genericDrill(rawFirst, userMsg) || inputLooksUnclear
                || historySlice.some(m => m.role === "ai" && m.text.startsWith(rawFirst))) return;
            if (nativeInputDetected && !isUsableNativeResponse(rawFirst, responseHelperLanguage)) return;
            const firstClean = sanitizeNativeDisplay(
              cleanSpokenReply(rawFirst, nativeInputDetected, tutor.voiceGender, responseHelperLanguage, true),
              nativeInputDetected,
            );
            if (!firstClean || firstClean.length < 8) return;
            if (hasUnexpectedNonLatinScript(firstClean, responseHelperLanguage)) return;
            spokenFirstText = firstClean;
            setConvFlowState("ai-speaking");
            lastAiSpeechRef.current = firstClean;
            void speakRef.current(firstClean, "English", () => {
              firstSentenceDonePlaying = true;
              finishFirst?.();
            }, {
              onAudioStart, livePlayback,
              voiceGender: tutor.voiceGender,
              voiceStyle: tutor.voiceStyle,
              rate: ENGLISH_GURU_SPEECH_RATE,
              nativeLanguage: nativeInputDetected ? responseHelperLanguage : undefined,
              forceNativeLanguage: nativeInputDetected,
            });
          },
            {
              endpoint: liveChatRef.current
                ? "/api/ai/conversation?provider=muse&fast=1"
                : "/api/ai/conversation?provider=muse",
              maxTokens: nativeInputDetected ? 140 : liveChatRef.current ? 85 : 140,
              // Account for recognition time too. Leave room for the first
              // playable sentence when the conversation provider is slow.
              firstContentMs: liveChatRef.current
                ? (voiceEnd ? Math.max(720, Math.min(1_550, voiceEnd + 2_060 - Date.now())) : 1_650)
                : undefined,
              timeoutMs: liveChatRef.current ? 4_500 : 14_000,
              responseLanguage: responseHelperLanguage,
              nativeInputDetected,
            },
          );
          if (practiceTurn && turnKind === "conversation" && !quick && !localLesson) {
            const usable = spokenPractice(response, userMsg);
            if (usable !== response) {
              const next = usable || freshPrompt(userMsg, convHistoryRef.current);
              response = !spokenFirstText ? next : spokenFirstText.includes("?") || spokenFirstText === next
                ? spokenFirstText : spokenFirstText + " " + next;
            }
          }
          guidedResponse = response;
          if (!response.trim() && spokenFirstText) response = spokenFirstText;
        }
        // A native-language turn must not silently degrade into a vague English
        // recovery. Give Claude one bounded retry with an explicit native-output
        // contract before using the local, actionable fallback.
        if (
          turnKind === "conversation"
          && !liveChatRef.current && !quick
          && nativeInputDetected
          && (
            !isUsableNativeResponse(response, responseHelperLanguage)
          )
        ) {
          const nativeRetry = await stream(
            `${recentHistory}\n${teacherShort}:`,
            `You are ${teacherShort}, a warm Indian English coach. ${guidance} Current practice: ${scenarioRef.current?.en ?? "general conversation"}. Stay relevant to that scenario. The learner's selected helper language is ${responseHelperLanguage}. The speech transcript may contain a different Indian script; still answer in the selected helper language. Answer the actual latest message now. Return two complete, useful sentences in natural ${responseHelperLanguage} using its standard native script. Be specific and practical, not vague. Do not say only that you understand, do not ask what the learner means unless the message is genuinely unintelligible, and do not switch to English before addressing the learner in ${responseHelperLanguage}. You may add one short English practice example after the native-language answer. Never use another Indian language, transliteration, isolated script letters, markdown, or bullet points.`,
            undefined,
            {
              endpoint: "/api/ai/conversation?fast=1",
              maxTokens: 150,
               timeoutMs: 7_000,
              responseLanguage: responseHelperLanguage,
              nativeInputDetected: true,
            },
          );
          // Prefer the retry only when it is itself a valid native answer.
          // A timeout can return an empty or English-only retry; in that case
          // preserve the original if it already contains useful native text.
          if (isUsableNativeResponse(nativeRetry, responseHelperLanguage)) {
            response = nativeRetry;
          }
        }
        // /api/ai/translate already validates the target script and structured
        // response contract. A successful result is terminal and must not be
        // reinterpreted by the older conversation-quality heuristics.
        if (turnKind === "structured-language") {
          if (!structuredLanguageSucceeded) {
            structuredLanguageSucceeded = false;
            response = KNOWN_TRANSLATION_FALLBACKS[translationSource.toLowerCase()]?.[translationLanguage]
              ?? NATIVE_TRANSLATION_CLARIFICATIONS[translationLanguage]?.[tutor.voiceGender]
              ?? `Please say the English sentence once more, and I’ll translate it clearly into ${translationLanguage}.`;
          }
        }
        if (turnKind === "conversation" && !quick && nativeInputDetected && !spokenFirstText
          && responseHelperLanguage === "Hindi" && !isUsableNativeResponse(response, "Hindi")) {
          // No stale practice sentence when the helper model times out.
          const question = freshPrompt(userMsg, convHistoryRef.current);
          response = "छोटा सा जवाब भी चलेगा। " + question;
        }
        if (
          turnKind === "conversation" && !quick
          && nativeInputDetected
          && !isUsableNativeResponse(response, responseHelperLanguage)
        ) {
           response = contextualNativeTurnFallback(userMsg, responseHelperLanguage, tutor.voiceGender)
            ?? NATIVE_RETRY_FALLBACKS[responseHelperLanguage]?.[tutor.voiceGender]
            ?? `I want to help you in ${responseHelperLanguage}. Please tell me which word or part needs a clearer explanation.`;
        }
        if (practiceTurn && !quick && !localLesson && !visualRequest && !nativeInputDetected && !preference && !clipped && response.trim()) {
          // Keep the learner focused on one task. Quoted questions can be part of an example.
          if (!/["“”]/.test(response) && (response.match(/\?/g)?.length ?? 0) > 1) {
            response = response.slice(0, response.indexOf("?") + 1);
          }
          if (!spokenFirstText && (weakReply(response) || genericDrill(response, userMsg))) response = variedFallback(userMsg, false);
        }
        // Some providers answer a normal coaching turn with the same generic
        // native acknowledgement used by the emergency translator fallback.
        // It is not useful feedback and, when emitted twice, makes the tutor
        // sound stuck. Replace it with the contextual local fallback instead.
        if (!quick && turnKind === "conversation" && looksLikeGenericNativeAcknowledgement(response)) {
          response = nativeInputDetected
            ? contextualNativeTurnFallback(userMsg, responseHelperLanguage, tutor.voiceGender)
              ?? NATIVE_RETRY_FALLBACKS[responseHelperLanguage]?.[tutor.voiceGender]
              ?? variedFallback(userMsg, isSilenceProbe)
            : variedFallback(userMsg, isSilenceProbe);
        }
        // Never leave the student waiting while a provider stalls. The
        // fallback is spoken normally, so the mic handoff still completes.
        if (!response.trim() && (turnKind === "conversation" || turnKind === "silence")) {
          response = nativeInputDetected
             ? contextualNativeTurnFallback(userMsg, responseHelperLanguage, tutor.voiceGender)
              ?? NATIVE_RETRY_FALLBACKS[responseHelperLanguage]?.[tutor.voiceGender]
              ?? variedFallback(userMsg, isSilenceProbe)
            : variedFallback(userMsg, isSilenceProbe);
        }
        // Guard against repeating ANY of the last few tutor replies, not just
        // the immediately previous one. A canned confirmation whose slight
        // paraphrase alternates between turns would slip past a single-message
        // comparison and still sound like a stuck recording.
        const recentAiReplies = [...convHistoryRef.current]
          .reverse()
          .filter((item) => item.role === "ai")
          .slice(0, 8)
          .map((item) => normalizeReply(item.text));
        const currentNormalized = normalizeReply(response);
        if (
          !spokenFirstText && !quick && !localLesson && !visualRequest && !preference && !clipped && (turnKind === "conversation" || turnKind === "silence")
          && currentNormalized.length > 0
          && recentAiReplies.some((prev) => prev === currentNormalized || similarity(prev, currentNormalized) > 0.85)
        ) {
          response = variedFallback(userMsg, isSilenceProbe);
        }
        if (practiceTurn && !quick && !localLesson && !spokenFirstText && !visualRequest &&
            (genericDrill(response, userMsg) || recentAiReplies.includes(normalizeReply(response)))) {
          response = freshPrompt(userMsg, convHistoryRef.current);
        }
        // A fallback reply is a successful recovery, not a failed live turn.
        // Clear the hook error so mobile users are not left staring at a stale
        // "AI request failed" banner while the mic has already reopened.
        resetAI();
        if (
          turnGeneration !== liveTurnGenerationRef.current ||
          (liveChatRef.current && livePausedRef.current)
        ) {
          if (turnGeneration === liveTurnGenerationRef.current) aiBusyRef.current = false;
          return;
        }
        // A turn owns the microphone until the complete queued utterance ends.
        // This local latch also makes the safety fallback and TTS onEnd
        // mutually exclusive; without it, a slow multilingual queue could
        // release the mic twice and start two recognition lifecycles.
        let turnReleased = false;
        /** Release the busy lock and reopen the mic — called from TTS onEnd OR the safety timer. */
        const releaseTurn = () => {
          if (
            turnGeneration !== liveTurnGenerationRef.current ||
            (liveChatRef.current && livePausedRef.current)
          ) return;
          if (turnReleased) return;
          turnReleased = true;
          if (speakSafetyTimerRef.current) { clearTimeout(speakSafetyTimerRef.current); speakSafetyTimerRef.current = null; }
          aiBusyRef.current = false;
          if (liveChatRef.current) {
            // Open the mic as soon as the final audio callback fires. Keep only
            // a tiny 450ms suppression window for decoder/speaker-tail noise;
            // substantive echoes are filtered by the content guard in the phrase handler.
            lastAiSpeechEndRef.current = Date.now();
            speechRef.current.blockFor(0);
             // Re-arm the single recognition loop immediately. blockFor()
             // handles the short speaker-tail delay and prevents duplicate
             // recorders; do not wait for a React effect to notice the state.
             speechRef.current.startContinuous(p => handleConvPhraseRef.current?.(p));
            setConvFlowState("user-speaking");
          } else {
            setConvFlowState("idle");
          }
        };

        if (response) {
          // Strip any "TeacherName: " prefix the AI may echo, plus markdown
          const replyNativeLanguage = translationRequested || isDirectLanguageRequest
            ? translationLanguage
            : responseHelperLanguage;
          const replyUsesNativeLanguage = replyNativeLanguage !== "English";
            let cleanResponse = sanitizeNativeDisplay(
              cleanSpokenReply(response, replyUsesNativeLanguage, tutor.voiceGender, replyNativeLanguage, !translationRequested),
              replyUsesNativeLanguage,
            );
          // Enforce English-only replies when Helper Language is English and no
          // explicit native translation was requested.
          if (hasUnexpectedNonLatinScript(cleanResponse, replyNativeLanguage)) {
            const fallback = variedFallback(userMsg, isSilenceProbe);
            cleanResponse = nativeInputDetected ? (contextualNativeTurnFallback(userMsg, responseHelperLanguage, tutor.voiceGender) ?? "Let’s make it easier. Tell me one thing you enjoyed today.") : hasUnexpectedNonLatinScript(fallback, replyNativeLanguage) ? "Let’s make it easier. Tell me one thing you enjoyed today." : fallback;
          }
          if (
            turnKind === "conversation"
            && cleanResponse.includes("?")
            && !isNonReferentialTutorMessage(cleanResponse)
          ) {
            lastSubstantiveTutorQuestionRef.current = cleanResponse;
          }
          if (structuredLanguageSucceeded && translationSource) {
            lastLanguageTaskRef.current = {
              source: translationSource,
              language: translationLanguage,
              historyLength: convHistoryRef.current.length,
            };
            explicitQuestionReferentRef.current = null;
          }
          if (practiceTurn && !feedback && !inputLooksUnclear && memory.learn && guidedResponse && guidedResponse === response) {
            lastMove.current = selectedMove;
          }
          const teacherReply = teacherTurn(cleanResponse, !isSilenceProbe && !preference && !isDirectLanguageRequest && (!inputLooksUnclear || visualRequest), userMsg);
          if (requestedLesson && (localLesson || structuredLanguageSucceeded || nativeInputDetected)) {
            teacherReply.visual = requestedLesson;
          } else if (structuredLanguageSucceeded && (explanationRequested || visualRequest) && translationSource) {
            teacherReply.visual ??= teacherTurn(translationSource, true, "show a visual").visual;
          }
          if (!isSilenceProbe && !isDirectLanguageRequest && !preference && levelCheckQuestionIdx === null && (!inputLooksUnclear || visualRequest)) {
            teacherReply.visual = illustrationFor(teacherReply, userMsg, convHistoryRef.current);
          }
          if (course && !course.visual) delete teacherReply.visual;
          if (media && teacherReply.visual) teacherReply.visual={...teacherReply.visual,render:media.kind};
          const scene = teacherReply.visual;
          if (scene && !scene.cartoon && !liveChatRef.current && !requestedLesson && !visualRequest && !translationRequested && !feedback
            && convHistoryRef.current.slice(-3).some(t => sameVisual(t.visual, scene))) {
            delete teacherReply.visual;
          }
          setConvHistory(h => [...h, teacherReply]);
          if (!isSilenceProbe && levelCheckQuestionIdx !== null) {
            if (levelCheckQuestionIdx < 3) {
              setLevelCheckQuestionIdx(levelCheckQuestionIdx + 1);
            } else {
              if (/\bAdvanced\b/i.test(cleanResponse)) { setLevel("Advanced"); updateProfile({ englishLevel: "Advanced" }); }
              else if (/\bIntermediate\b/i.test(cleanResponse)) { setLevel("Intermediate"); updateProfile({ englishLevel: "Intermediate" }); }
              else if (/\bBeginner\b/i.test(cleanResponse)) { setLevel("Beginner"); updateProfile({ englishLevel: "Beginner" }); }
              setLevelCheckQuestionIdx(null);
            }
          }
          if (cleanResponse.includes("?")) {
            askedQuestionsRef.current.push(cleanResponse);
          }
          // Refresh beginner aids for the newest tutor turn. Both are quiet,
          // non-blocking calls: the conversation never waits on them.
          const repliedIndex = convHistoryRef.current.length;
          if (!liveChatRef.current) {
            setSuggestions([]);
            void buildTurnAids(cleanResponse, userMsg, replyNativeLanguage, repliedIndex);
          }
          track("English Guru", "Live Conversation");
          trackFirstValue(
            structuredLanguageSucceeded ? "english_guru_language_help" : "english_guru_reply",
            { mode: liveChatRef.current ? "voice" : "typed" },
          );
          setConvFlowState("ai-speaking");
          // Failsafe only: the normal path releases from the final queued audio
          // chunk. The old timeout was short enough to reopen the mic during a
          // long mixed-language response, so allow network retries and every
          // language chunk to finish before treating TTS as stuck.
          // Audio completion is normally released by TTS onEnd. Keep a short
          // watchdog so a missing audio callback cannot strand the mic.
          const safetyMs = liveChatRef.current ? 95_000 + cleanResponse.length * 90 : Math.max(cleanResponse.length * 70 + 8_000, 35_000);
          speakSafetyTimerRef.current = setTimeout(releaseTurn, safetyMs);
          // Voice the reply in English by default — the AI is instructed to speak
          // MOSTLY English here, so a native neural voice (e.g. Malayalam) reading
          // English text was the "teacher isn't speaking English" bug. Only switch
          // to the native voice when the reply is predominantly native script (a
          // heavier "help" moment), so that gloss is still pronounced correctly.
          // Use speakRef so we always call the latest speak closure even though
          // handleConvPhrase no longer has `speak` in its deps.
          lastAiSpeechRef.current = cleanResponse;
          if (spokenFirstText) {
            const tail = cleanResponse.startsWith(spokenFirstText)
              ? cleanResponse.slice(spokenFirstText.length).trim()
              : cleanResponse.replace(/^[\s\S]+?[.!?।！？](?:\s+|$)/, "").trim();
            if (tail.length >= 2) {
              const tailNativeLanguage = replyUsesNativeLanguage ? replyNativeLanguage : undefined;
              const tailForceNative = nativeInputDetected || translationRequested || isDirectLanguageRequest;
              speakRef.current(tail, "English", releaseTurn, {
                queueSpeech: true, livePlayback,
                voiceGender: tutor.voiceGender,
                voiceStyle: tutor.voiceStyle,
                rate: ENGLISH_GURU_SPEECH_RATE,
                nativeLanguage: tailNativeLanguage,
                forceNativeLanguage: tailForceNative,
              });
            } else if (firstSentenceDonePlaying) {
              releaseTurn();
            } else {
              finishFirst = releaseTurn;
            }
          } else {
            // Voice the reply with per-script accents: English words in the tutor's
            // English voice, native words in a true native accent.
            speakRef.current(cleanResponse, "English", releaseTurn, {
              onAudioStart, livePlayback,
              voiceGender: tutor.voiceGender,
              voiceStyle: tutor.voiceStyle,
              rate: ENGLISH_GURU_SPEECH_RATE,
              nativeLanguage: replyUsesNativeLanguage ? replyNativeLanguage : undefined,
              forceNativeLanguage: nativeInputDetected || translationRequested || isDirectLanguageRequest,
            });
          }
        } else {
          releaseTurn();
        }
      } catch (err) {
        console.error("[English Guru] conversation turn failed", err);
        if (turnGeneration !== liveTurnGenerationRef.current) return;
        // Never leave the busy flag latched on an unexpected failure, or all
        // future turns (live and typed) would be silently blocked.
        if (speakSafetyTimerRef.current) {
          clearTimeout(speakSafetyTimerRef.current);
          speakSafetyTimerRef.current = null;
        }
        aiBusyRef.current = false;
        if (liveChatRef.current && !livePausedRef.current) {
          speechRef.current.suppressUntil(Date.now() + 900);
          speechRef.current.blockFor(0);
          setConvFlowState("user-speaking");
          speechRef.current.startContinuous(p => handleConvPhraseRef.current?.(p));
        } else {
          setConvFlowState("idle");
        }
      }
    })();
    return true;
  // `speech` and `speak` intentionally removed from deps — accessed via
  // speechRef/speakRef so the callback isn't re-created on every render.
  // `level` and `uiLang` ARE deps so a filter change is picked up on the very
  // next turn (handleConvPhraseRef is refreshed by the effect below).
  }, [stream, resetAI, track, isStreaming, profile.name, profileForm, user?.id, changePractice, voiceWording, tutor, uiLang, level, teacherShort, practiceStyle, levelCheckQuestionIdx]);

  useEffect(() => { handleConvPhraseRef.current = handleConvPhrase; }, [handleConvPhrase]);

  useEffect(() => {
    handleUnclearSpeechRef.current = () => {
      if (aiBusyRef.current || (!liveChatRef.current && ttsSpeakingRef.current) || livePausedRef.current) return;
      if (liveChatRef.current) {
        speechRef.current.pause();
      } else {
        speechRef.current.stop();
      }
      aiBusyRef.current = true;
      const gen = liveTurnGenerationRef.current;
      let reply: string;
      if (unclearTurnCountRef.current === 0) {
        unclearTurnCountRef.current = 1;
        reply = uiLang === "Hindi" ? "आवाज़ साफ़ नहीं आई। आप धीरे से एक छोटी बात बोलें, अंग्रेज़ी या हिंदी में।" : "I missed a little of that. Try just the key words, in English or your helper language.";
      } else {
        unclearTurnCountRef.current = 0;
        const moveOnPrompts = [
          "No problem at all — let's move on. What did you enjoy doing today?",
          "No worries, let's try another question. What is your favourite hobby?",
          "That's completely fine — let's move on. Tell me a little about your daily routine.",
        ];
        const askedSet = new Set(askedQuestionsRef.current.map((q) => q.toLowerCase()));
        reply = uiLang === "Hindi" ? "कोई बात नहीं। एक आसान बात करते हैं। आज आपको क्या अच्छा लगा? एक शब्द भी चलेगा।" : moveOnPrompts.find((p) => !askedSet.has(p.toLowerCase())) ?? moveOnPrompts[0]!;
        askedQuestionsRef.current.push(reply);
      }

      setConvHistory((h) => [...h, { role: "ai", text: reply }]);
      lastAiSpeechRef.current = reply;
      setConvFlowState("ai-speaking");

      let done = false;
      const release = () => {
        if (done || gen !== liveTurnGenerationRef.current || (liveChatRef.current && livePausedRef.current)) return;
        done = true;
        if (speakSafetyTimerRef.current) { clearTimeout(speakSafetyTimerRef.current); speakSafetyTimerRef.current = null; }
        aiBusyRef.current = false;
        lastAiSpeechEndRef.current = Date.now();
        if (liveChatRef.current) {
          speechRef.current.suppressUntil(Date.now() + 450);
          speechRef.current.blockFor(0);
          speechRef.current.startContinuous((p) => handleConvPhraseRef.current?.(p));
          setConvFlowState("user-speaking");
        } else {
          setConvFlowState("idle");
        }
      };

      speakSafetyTimerRef.current = setTimeout(() => { synth.stop(); release(); }, 20_000);
      void speakRef.current(reply, "English", release, {
        voiceGender: tutor.voiceGender,
        voiceStyle: tutor.voiceStyle,
        rate: ENGLISH_GURU_SPEECH_RATE,
      });
    };
  }, [synth, tutor.voiceGender, tutor.voiceStyle, uiLang]);

  // Continuity watchdog: browsers occasionally kill the SpeechRecognition loop
  // (transient errors, tab backgrounding, OS mic hiccups), which would make the
  // teacher stop answering after a reply. While live chat is on and the AI isn't
  // mid-turn, re-kick the loop every few seconds. startContinuous() is now
  // idempotent — if a recognizer is already spawning or listening it's a no-op
  // (guarded by recognitionActiveRef); if the loop actually died, it respawns.
  // This is what guarantees the conversation keeps going until the user ends it.
  useEffect(() => {
    if (!liveChat) return;
    const id = setInterval(() => {
      if (!liveChatRef.current || livePausedRef.current || aiBusyRef.current) return;
      // Don't retry while the mic is in a hard-error state (e.g. not-allowed).
      // The user needs to tap "Retry mic" first — auto-retrying just causes
      // rapid error flickers and masks the real problem.
      if (speechRef.current.error && !/couldn't hear a clear answer/i.test(speechRef.current.error)) return;
      speechRef.current.startContinuous(p => handleConvPhraseRef.current?.(p));
    }, 1200);
    return () => clearInterval(id);
  }, [liveChat]);

  const greetingStyle = `Warm Indian English. ${TUTOR_TTS_DELIVERY[tutor.id]}`;
  const { prepare } = synth;
  useEffect(() => {
    void prepare(intro, "English", { guruVoice: true, voiceGender: tutor.voiceGender, voiceStyle: tutor.voiceStyle, speechStyle: greetingStyle });
  }, [prepare, intro, greetingStyle, tutor.voiceGender, tutor.voiceStyle]);

  const startLiveGreeting = useCallback(() => {
    const generation = liveTurnGenerationRef.current;
    aiBusyRef.current = true;
    speechRef.current.pause();
    const lastReply = convHistoryRef.current.findLast(turn => turn.role === "ai");
    const continuing = convHistoryRef.current.some(turn => turn.role === "user");
    const lastQuestion = lastReply?.text.match(/(?:^|[.!?]\s+)([^.!?]{5,120}\?)$/)?.[1];
    const greetingText = continuing ? `Welcome back. ${lastQuestion ?? "Shall we pick up where we left off?"}` : intro;
    const greeting = teacherTurn(greetingText, liveChatRef.current);
    if (!continuing && activeScenarioId !== "intro") {
      const topic = SCENARIOS.find(s => s.id === activeScenarioId);
      if (topic) greeting.visual = teacherTurn(topic.firstLine, true).visual ?? activityLesson(topic.en, topic.firstLine);
    }
    setConvHistory(h => h.length === 1 && h[0]?.role === "ai" ? [greeting] : [...h, greeting]);
    lastAiSpeechRef.current = greetingText;
    setConvFlowState("ai-speaking");
    let released = false;
    const release = () => {
      if (released || generation !== liveTurnGenerationRef.current) return;
      released = true;
      if (speakSafetyTimerRef.current) clearTimeout(speakSafetyTimerRef.current);
      speakSafetyTimerRef.current = null;
      aiBusyRef.current = false;
      lastAiSpeechEndRef.current = Date.now();
      if (!liveChatRef.current || livePausedRef.current) return;
      speechRef.current.suppressUntil(Date.now() + 250);
      speechRef.current.blockFor(0);
      setConvFlowState("user-speaking");
      speechRef.current.startContinuous(p => handleConvPhraseRef.current?.(p));
    };
    speakSafetyTimerRef.current = setTimeout(() => { synth.stop(); release(); }, 20000);
    void speakRef.current(greetingText, "English", release, {
      voiceGender: tutor.voiceGender, voiceStyle: tutor.voiceStyle,
      rate: ENGLISH_GURU_SPEECH_RATE, speechStyle: greetingStyle,
    });
  }, [intro, greetingStyle, tutor.voiceGender, tutor.voiceStyle, synth, activeScenarioId]);

  const toggleLiveChat = useCallback(async () => {
    // Unlock browser autoplay policy synchronously within the user-gesture stack.
    // Must run before any await so Chrome still considers this a gesture-initiated play.
    unlockAudio();
    if (liveChat) {
      flushGuestActiveTime();
      const hadActivity = liveElapsedSeconds >= 5 || convHistoryRef.current.some((m) => m.role === "user");
      cancelActiveTurn();
      void endLiveBlock(liveIdRef.current ?? undefined);
      liveIdRef.current = null;
      liveClockRef.current = null;
      lastGuestMeterAtRef.current = null;
      guestMeterRemainderMsRef.current = 0;
      setLiveElapsedSeconds(0);
      setLiveChat(false);
      setLivePaused(false);
      livePausedRef.current = false;
      setConvFlowState("idle");
      silenceProbeCountRef.current = 0;
      synth.resetVoiceSession();
      setSessionSeed(seed => seed + 1);
      if (hadActivity) setShowSessionSummary(true);
      return;
    }
    liveTurnGenerationRef.current += 1;
    // Don't decide guest vs. paid until auth has resolved — otherwise a signed-in
    // user could slip onto the free path before /api/auth/me returns.
    if (authLoading) {
      toast({ title: "One moment…", description: "Checking your account — please try again in a second." });
      return;
    }
    if (!user && guestLiveSecondsLeft() <= 0) {
      setShowCreditGate(true);
      return;
    }
    // Prepare microphone stream & AudioContext synchronously inside the Live button gesture
    // while starting billing check in parallel so the teacher greeting plays immediately.
    const micPromise = (typeof navigator !== "undefined" && typeof navigator.mediaDevices?.getUserMedia === "function")
      ? speechRef.current.prepareMicrophone()
      : Promise.resolve(true);
    const chargePromise = user ? startLiveBlock() : Promise.resolve({ ok: true as const, status: 200 });
    const [ok, charge] = await Promise.all([micPromise, chargePromise]);
    if (!ok) {
      toast({
        title: "माइक अनुमति आवश्यक है · Microphone needed",
        description: "कृपया ब्राउज़र में माइक Allow करें या नीचे टाइप करें। (Allow mic access or type below.)",
        variant: "destructive",
      });
      return;
    }
    if (user && !charge.ok) {
      if (charge.status === 402) {
        setShowCreditGate(true);
      } else {
        toast({ title: "Couldn't start live chat", description: ("error" in charge ? charge.error : undefined) ?? "Please try again.", variant: "destructive" });
      }
      return;
    }
    const startNow = Date.now();
    if (user && "liveId" in charge) {
      liveIdRef.current = charge.liveId ?? null;
      liveBlocksChargedRef.current = charge.blocksCharged ?? 0;
    } else {
      liveIdRef.current = null;
      liveBlocksChargedRef.current = 0;
    }
    sessionStartedTrackedRef.current = true;
    trackFunnel("first_session_started", { feature: "english_guru_live", authenticated: Boolean(user), guest: !user });
    liveClockRef.current = createLiveClock(startNow);
    lastGuestMeterAtRef.current = user ? null : startNow;
    guestMeterRemainderMsRef.current = 0;
    setFeedbackSubmitted(false);
    setFeedbackRating(null);
    setFeedbackTags([]);
    setFeedbackComment("");
    liveChatRef.current = true;
    autoMicRef.current = true;
    setAutoMic(true);
    livePausedRef.current = false;
    setLivePaused(false);
    setLiveElapsedSeconds(0);
    setLiveChat(true);
    setConvFlowState("user-speaking");
    gamAwardRef.current("live_start", { product: "english-guru" });
    // The teacher initiates first; the microphone starts after the greeting.
    startLiveGreeting();
  }, [liveChat, speech, user, authLoading, toast, cancelActiveTurn, startLiveGreeting, flushGuestActiveTime]);

  const pauseLiveSession = useCallback(() => {
    const now = Date.now();
    if (!livePausedRef.current) {
      flushGuestActiveTime(now);
      if (liveClockRef.current) {
        liveClockRef.current = pauseLiveClock(liveClockRef.current, now);
        setLiveElapsedSeconds(Math.floor(getLiveClockMs(liveClockRef.current, now) / 1000));
      }
      lastGuestMeterAtRef.current = null;
      if (liveIdRef.current) void pauseLiveBlock(liveIdRef.current);
    }
    livePausedRef.current = true;
    autoMicRef.current = false;
    setAutoMic(false);
    setLivePaused(true);
    // Invalidate first, then abort/stop everything. This makes pause
    // immediate even while the AI fetch is between await points.
    cancelActiveTurn();
    setConvFlowState("idle");
  }, [cancelActiveTurn, flushGuestActiveTime]);

  useEffect(() => { pauseByVoice.current = pauseLiveSession; }, [pauseLiveSession]);
  const togglePauseLiveChat = useCallback(() => {
    if (!liveChat) return;
    const next = !livePausedRef.current;
    if (next) {
      pauseLiveSession();
    } else {
      const now = Date.now();
      livePausedRef.current = false;
      autoMicRef.current = true;
      setAutoMic(true);
      setLivePaused(false);
      liveClockRef.current = liveClockRef.current ? resumeLiveClock(liveClockRef.current, now) : createLiveClock(now);
      if (!user) lastGuestMeterAtRef.current = now;
      if (liveIdRef.current) void resumeLiveBlock(liveIdRef.current);
      liveTurnGenerationRef.current += 1;
      const recentUser = [...convHistoryRef.current].reverse().find(m => m.role === "user")?.text;
      const recall = recentUser
        ? `Okay, we're back. We were talking about "${recentUser.slice(0, 90)}${recentUser.length > 90 ? "…" : ""}". Take your time and continue from there — I'm listening.`
        : "Okay, we're back. I remember where we were — go ahead and continue. I'm listening.";
      aiBusyRef.current = true;
      // pause() intentionally creates a long recognition block. Stop the
      // current recognizer first, then clear that block so resume never waits
      // for the old ten-minute pause window.
      speechRef.current.pause();
      speechRef.current.blockFor(0);
      setConvHistory(h => [...h, { role: "ai", text: recall }]);
      setConvFlowState("ai-speaking");
      lastAiSpeechRef.current = recall;
      const releaseResume = () => {
        aiBusyRef.current = false;
        if (!liveChatRef.current || livePausedRef.current) return;
        lastAiSpeechEndRef.current = Date.now();
        speechRef.current.suppressUntil(Date.now() + 1200);
        speechRef.current.blockFor(0);
        setConvFlowState("user-speaking");
      };
      speakRef.current(recall, "English", releaseResume, { rate: 1.0 });
    }
  }, [liveChat, user, pauseLiveSession]);

  // Keep a live reference to the "stop everything" action for the metering timer.
  const stopLiveRef = useRef<() => void>(() => {});
  useEffect(() => {
    stopLiveRef.current = () => {
      flushGuestActiveTime();
      synth.resetVoiceSession();
      setLiveChat(false);
      setLivePaused(false);
      livePausedRef.current = false;
      setConvFlowState("idle");
      cancelActiveTurn();
      void endLiveBlock(liveIdRef.current ?? undefined);
      liveIdRef.current = null;
      liveClockRef.current = null;
      lastGuestMeterAtRef.current = null;
      guestMeterRemainderMsRef.current = 0;
      setLiveElapsedSeconds(0);
    };
  }, [cancelActiveTurn, flushGuestActiveTime]);
  useEffect(() => {
    const onPageHide = () => {
      flushGuestActiveTime();
      if (liveIdRef.current) endLiveBlockBeacon(liveIdRef.current);
    };
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      flushGuestActiveTime();
      if (liveIdRef.current) endLiveBlockBeacon(liveIdRef.current);
    };
  }, [flushGuestActiveTime]);

  // Keep active elapsed time visible for both guests and signed-in users.
  // Paused periods never advance the clock or billing blocks.
  useEffect(() => {
    if (!liveChat || livePaused) return;
    const updateElapsed = () => {
      if (liveClockRef.current) {
        setLiveElapsedSeconds(Math.max(0, Math.floor(getLiveClockMs(liveClockRef.current, Date.now()) / 1000)));
      }
    };
    updateElapsed();
    const id = setInterval(updateElapsed, 1000);
    return () => clearInterval(id);
  }, [liveChat, livePaused]);

  // Meter live conversation: signed-in users spend 1 credit per 12 active minutes;
  // guests burn down a free 15-minute trial only while unpaused. Both freeze on pause.
  useEffect(() => {
    if (!liveChat || livePaused) return;
    if (user) {
      const chargeDueBlocks = async () => {
        if (livePausedRef.current || liveTickInFlightRef.current || !liveClockRef.current || !liveIdRef.current) return;
        liveTickInFlightRef.current = true;
        try {
          const activeMs = getLiveClockMs(liveClockRef.current, Date.now());
          const elapsedBlocks = dueCreditBlocks(activeMs, LIVE_BLOCK_SECONDS);
          while (liveBlocksChargedRef.current < elapsedBlocks && liveChatRef.current && !livePausedRef.current) {
            const nextBlock = liveBlocksChargedRef.current + 1;
            const r = await tickLiveBlock(nextBlock, liveIdRef.current);
            if (!r.ok) {
              if (r.status === 402) {
                stopLiveRef.current();
                toast({ title: "Credits used up", description: "Your live conversation ended. Top up to keep chatting.", variant: "destructive" });
              }
              break;
            }
            liveBlocksChargedRef.current = r.blocksCharged ?? nextBlock;
          }
        } finally {
          liveTickInFlightRef.current = false;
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
    }
    // Guest trial: tick down the free 15 active minutes locally (0 seconds while paused).
    lastGuestMeterAtRef.current ||= Date.now();
    const id = setInterval(() => {
      if (livePausedRef.current) return;
      flushGuestActiveTime();
      if (guestLiveSecondsLeft() <= 0) {
        stopLiveRef.current();
        toast({ title: "Free trial finished 🎉", description: "That's your 15 free minutes. Sign in to get 20 free credits and keep going.", variant: "destructive" });
      }
    }, 5_000);
    return () => clearInterval(id);
  }, [liveChat, livePaused, user, toast, flushGuestActiveTime]);

  const handleConvSend = useCallback(async (override?: string) => {
    unlockAudio();
    const userMsg = (override ?? convInput).trim();
    if (!userMsg) return;
    if (handleConvPhrase(userMsg, true) && !override) setConvInput("");
  }, [convInput, handleConvPhrase]);

  // Single-turn speech capture (Tap to Speak) — records one answer cleanly and sends it
  const handleTopMicClick = useCallback(() => {
    unlockAudio();
    if (liveChat) {
      if (speech.isListening) {
        speech.finishCurrentSpeech();
      } else {
        togglePauseLiveChat();
      }
      return;
    }
    if (speech.isListening) {
      // Transcribe and send immediately rather than discarding the learner's recording
      if (!speech.finishCurrentSpeech()) {
        speech.stop();
      }
      return;
    }
    void speechRef.current.prepareMicrophone().then((ok) => {
      if (!ok) {
        toast({
          title: "Microphone permission needed",
          description: "Allow mic access in your browser bar (🔒) or type your answer below.",
          variant: "destructive",
        });
        return;
      }
      speech.start((text) => {
        const clean = text.trim();
        if (clean) {
          void handleConvSend(clean);
        }
      });
    });
  }, [liveChat, speech, togglePauseLiveChat, handleConvSend, toast]);

  const toggleAutoMic = useCallback(() => {
    unlockAudio();
    const next = !autoMicRef.current;
    autoMicRef.current = next;
    setAutoMic(next);
    try { localStorage.setItem("edubharat_guru_auto_mic", next ? "1" : "0"); } catch { /* ignore */ }
    if (next) {
      if (!liveChat) {
        void toggleLiveChat();
      } else if (livePaused) {
        togglePauseLiveChat();
      }
    } else if (liveChat && !livePaused) {
      pauseLiveSession();
    } else if (!liveChat && speech.isListening) {
      speech.stop();
    }
  }, [liveChat, livePaused, speech, toggleLiveChat, togglePauseLiveChat, pauseLiveSession]);

  const handleLanguageSelect = useCallback((nextLang: string) => {
    const normalized = normalizeHelperLanguage(nextLang);
    if (normalized === uiLang) return;
    if (aiBusyRef.current || ttsSpeakingRef.current) {
      cancelActiveTurn();
      if (liveChatRef.current && !livePausedRef.current) {
        speechRef.current.blockFor(0);
        speechRef.current.startContinuous(p => handleConvPhraseRef.current?.(p));
        setConvFlowState("user-speaking");
      } else setConvFlowState("idle");
    }
    lastLanguageTaskRef.current = null;
    setUiLang(normalized);
    saveLanguageSettings({ helpLang: normalized });
    updateProfile({ preferredLanguage: normalized });
    setMessageTranslations({});
    // Keep Turn 1 starter replies aligned immediately when switching Helper Language before replying
    if (
      convHistoryRef.current.length === 1
      && convHistoryRef.current[0]?.role === "ai"
      && scenarioRef.current
    ) {
      setSuggestions(
        getScenarioRepliesForLanguage(
          scenarioRef.current.id,
          scenarioRef.current.replies,
          normalized,
        ),
      );
    }
  }, [uiLang, updateProfile, cancelActiveTurn]);

  const handlePickScenario = useCallback((scenario: Scenario) => {
    unlockAudio();
    unclearTurnCountRef.current = 0;
    scenarioRef.current = scenario;
    setActiveScenarioId(scenario.id);
    setLevelCheckQuestionIdx(null);
    const localizedReplies = getScenarioRepliesForLanguage(scenario.id, scenario.replies, uiLang);
    const hasUserReplies = convHistoryRef.current.some(m => m.role === "user");
    if (!hasUserReplies) {
      setConvHistory([{ ...teacherTurn(scenario.firstLine, true), visual: visualForConversation(scenario.firstLine, scenario.en) ?? activityLesson(scenario.en, scenario.firstLine) }]);
      setShowNativeFor({});
      setMessageTranslations({});
      askedQuestionsRef.current = [scenario.firstLine];
    } else {
      const opening = { ...teacherTurn(scenario.firstLine, true), visual: visualForConversation(scenario.firstLine, scenario.en) ?? activityLesson(scenario.en, scenario.firstLine) };
      setConvHistory(h => [...h, opening]);
      askedQuestionsRef.current.push(scenario.firstLine);
    }
    setSuggestions(localizedReplies);
    void speakRef.current(scenario.firstLine, "English", undefined, {
      voiceGender: tutor.voiceGender,
      voiceStyle: tutor.voiceStyle,
      rate: ENGLISH_GURU_SPEECH_RATE,
    });
  }, [uiLang, tutor.voiceGender, tutor.voiceStyle]);

  const handleToggleMessageTranslation = useCallback(async (idx: number, rawText: string) => {
    const isCurrentlyOpen = Boolean(showNativeFor[idx]);
    setShowNativeFor(prev => ({ ...prev, [idx]: !isCurrentlyOpen }));
    if (isCurrentlyOpen) return;

    const cached = messageTranslations[idx];
    if (cached && cached.lang === uiLang) return;

    const clean = rawText.trim();
    const instantMeaning = INSTANT_QUESTION_MEANINGS[clean]?.[uiLang];
    if (instantMeaning) {
      setMessageTranslations(prev => ({ ...prev, [idx]: { lang: uiLang, text: instantMeaning } }));
      return;
    }

    setTranslatingMsgIdx(idx);
    try {
      const translated = await requestTranslation(
        clean,
        uiLang as TranslationLanguage,
        "explain",
        form,
      );
      setMessageTranslations(prev => ({ ...prev, [idx]: { lang: uiLang, text: translated } }));
    } catch {
      setMessageTranslations(prev => ({
        ...prev,
        [idx]: {
          lang: uiLang,
          text: uiLang === "English"
            ? "Tap Listen or Slow above to hear each word clearly."
            : `${clean} (Tap Listen or Slow to hear clearly)`,
        },
      }));
    } finally {
      setTranslatingMsgIdx(curr => (curr === idx ? null : curr));
    }
  }, [showNativeFor, messageTranslations, uiLang, form]);
  useEffect(() => { setMessageTranslations({}); }, [form]);

  const startLevelCheck = useCallback(() => {
    unlockAudio();
    const firstQ = "Let's check your English level in 3 quick questions. Question 1: What did you do this morning?";
    setLevelCheckQuestionIdx(1);
    setConvHistory((h) => [...h, { role: "ai", text: firstQ }]);
    setSuggestions(getLevelCheckReplies(uiLang));
    askedQuestionsRef.current.push(firstQ);
    void speakRef.current(firstQ, "English", undefined, {
      voiceGender: tutor.voiceGender,
      voiceStyle: tutor.voiceStyle,
      rate: 1.0,
    });
  }, [tutor.voiceGender, tutor.voiceStyle, uiLang]);

  useEffect(() => {
    setTurnHelpfulSent(false);
  }, [latestTeacher]);

  const replyBlocked = isStreaming || synth.isSpeaking || livePaused
    || convFlowState === "ai-thinking" || convFlowState === "ai-speaking";
  const hasUserMessages = convHistory.some(m => m.role === "user");
  const feedbackRow = hasUserMessages && convHistory.at(-1)?.role === "ai" && levelCheckQuestionIdx === null && (
    <div role="group" aria-label="How was that explanation?" className="flex flex-wrap items-center gap-1.5">
      {latestTeacher && !latestTeacher.visual && latestTeacher.text.trim().length >= 3 && (
        <button type="button" className="min-h-8 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-900 hover:bg-teal-100"
          onClick={() => setConvHistory(history => history.map(turn => turn === latestTeacher
            ? { ...turn, visual: illustrationFor(turn, history.findLast(m => m.role === "user")?.text ?? "", history, true) ?? activityLesson("Your sentence", turn.text) }
            : turn))}>
          {uiLang === "Hindi" ? "उदाहरण देखें" : "See it"}
        </button>
      )}
      {feedbackOptions.map(({ label, message }) => (
        <button
          type="button"
          key={label}
          disabled={replyBlocked}
          title={message}
          className="min-h-8 rounded-full border border-indigo-200 bg-white px-2.5 py-1 text-xs font-semibold text-indigo-900 hover:bg-indigo-50 disabled:opacity-60"
          onClick={() => void handleConvSend(message)}
        >
          {label}
        </button>
      ))}
      <button
        type="button"
        disabled={replyBlocked}
        className="min-h-8 rounded-full border border-amber-200 bg-amber-50/80 px-2.5 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
        onClick={() => {
          updatePractice(user?.id, { extraTime: true });
          refreshPractice(i => i + 1);
          void submitUserFeedback({
            kind: "turn",
            sentiment: "confused",
            tags: ["Too fast"],
            mode: liveChat ? "voice" : "typed",
            tutorId,
            language: uiLang,
          });
          void handleConvSend("Please speak a bit slower using very simple words.");
        }}
      >
        Too fast
      </button>
      <button
        type="button"
        disabled={turnHelpfulSent}
        className={`min-h-8 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
          turnHelpfulSent
            ? "border-emerald-300 bg-emerald-100 text-emerald-900"
            : "border-emerald-200 bg-white text-emerald-800 hover:bg-emerald-50"
        }`}
        onClick={() => {
          setTurnHelpfulSent(true);
          void submitUserFeedback({
            kind: "turn",
            rating: 5,
            sentiment: "great",
            tags: ["Helpful explanation"],
            mode: liveChat ? "voice" : "typed",
            tutorId,
            language: uiLang,
          });
        }}
      >
        {turnHelpfulSent ? "👍 Noted!" : "👍 Helpful"}
      </button>
      {rememberedConcepts > 0 && (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-900">
          ✨ {rememberedConcepts} remembered
        </span>
      )}
      <button
        type="button"
        onClick={() => setShowSessionSummary(true)}
        className="ml-auto min-h-8 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
      >
        Feedback
      </button>
    </div>
  );

  if (embedded) {
    const currentTeacher = convHistory.map(turn => turn.role).lastIndexOf("ai");
    const earlierVisuals = convHistory.slice(0, Math.max(0, currentTeacher))
      .map((turn, i) => turn.visual ? <div key={i}>{renderVisual(turn)}</div> : null)
      .filter(Boolean).reverse();
    return (
      <>
        <GuruLiveMission
          user={user}
          profile={profile}
          balance={balance}
          guestLiveLeft={guestLiveLeft}
          uiLang={uiLang}
          setUiLang={handleLanguageSelect}
          level={level}
          setLevel={setLevel}
          tutor={tutor}
          tutorId={tutorId}
          onOpenTutorPicker={() => setShowTutorPicker(true)}
          speech={speech}
          synth={synth}
          speak={speak}
          convHistory={convHistory}
          visuals={<>
            {currentTeacher >= 0 && renderVisual(convHistory[currentTeacher]!)}
            {feedbackRow}
            {earlierVisuals.length > 0 && (
              <details className="text-sm text-teal-800">
                <summary className="cursor-pointer py-1 font-semibold">Earlier visuals ({earlierVisuals.length})</summary>
                {earlierVisuals}
              </details>
            )}
          </>}
          convFlowState={convFlowState}
          liveChat={liveChat}
          onToggleLive={toggleLiveChat}
          handleConvPhrase={(p) => void handleConvPhrase(p)}
          suggestions={suggestions}
          onAwardXp={() => gamAwardRef.current("live_minute", { product: "english-guru" })}
          requestedGoal={requestedGoal}
        />
        {showTutorPicker && (
          <TutorSelector
            currentId={tutorId}
            onSelect={handleSelectTutor}
            onClose={() => setShowTutorPicker(false)}
          />
        )}
      </>
    );
  }

  const copy = getWorkspaceCopy(uiLang);
  const helperDisplay = getHelperLanguageDisplay(uiLang);
  const activeScenarioObj = SCENARIOS.find(s => s.id === activeScenarioId) ?? SCENARIOS[0]!;
  const beginnerScenarios = SCENARIOS.filter(s => ["intro", "daily", "office", "travel", "customer", "speaking"].includes(s.id));

  const lastLearnerIndex = convHistory.map(message => message.role).lastIndexOf("user");
  const lastLearnerTurn = convHistory[lastLearnerIndex];
  const replyIdeas: SuggestedReply[] = liveChat || !suggestions.length
    ? [
        { en: "Could you give me an example?", native: "", phonetic: "" },
        { en: "Can you explain that in simple words?", native: "", phonetic: "" },
        { en: "Can we try another question?", native: "", phonetic: "" },
      ]
    : suggestions;

  const creditChip = (
    <>
    {user ? (
                <Link href={withAcquisition("/buy-credits")} className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 sm:px-3 py-1 text-xs font-bold text-amber-800 hover:bg-amber-100 min-h-7 sm:min-h-10 shrink-0 whitespace-nowrap">
                  <span>{balance ?? "…"} cr</span>
                </Link>
              ) : (
                <Link href={withAcquisition("/login?returnTo=%2Fenglish-guru%2Fapp")} className={`inline-flex items-center gap-1 rounded-full border px-2 sm:px-3 py-1 text-xs font-bold min-h-7 sm:min-h-10 shrink-0 whitespace-nowrap ${
                  guestLiveLeft <= 180 ? "bg-amber-50 border-amber-300 text-amber-900" : "bg-emerald-50 border-emerald-200 text-emerald-800"
                }`}>
                  {guestLiveLeft > 0 ? `${Math.ceil(guestLiveLeft / 60)}m free` : "Trial ended"}
                </Link>
              )}
    </>
  );

  return (
    <div ref={workspaceRef} className="english-workspace guru-workspace-shell mx-auto w-full min-w-0">
      <div className="guru-persistent-header min-w-0">
      <Navbar />
      {/* ── CLEAN TOP BAR WITH EXPLICIT HELPER LANGUAGE CONTROL ── */}
      <header className="guru-session-header relative z-20 mx-1.5 my-1 flex flex-wrap items-center justify-between gap-1 rounded-xl border border-slate-200 bg-white px-1.5 py-0.5 sm:mx-4 sm:gap-2 sm:px-3 sm:py-1.5">
        <div className="flex items-center gap-2 min-w-0">
          <GuruHomeButton
            variant="pill"
            isDirty={convHistory.length > 0 || liveChat}
            onLeave={() => { speechRef.current?.stop(); synth.stop(); }}
            className="guru-compact-home min-h-7 sm:min-h-10 px-2.5 shrink-0"
          />
          <div className="hidden sm:flex items-center gap-1.5 min-w-0">
            <span className="shrink-0 text-sm font-extrabold tracking-tight text-slate-900">English Guru</span>
            <span className="truncate rounded-full bg-orange-50 border border-orange-200/80 px-2 py-0.5 text-[10px] font-bold text-orange-800" title={copy.beginnerBadge}>
              {copy.beginnerBadge}
            </span>
          </div>
        </div>

          {/* EXPLICIT HELPER LANGUAGE SELECTOR */}
          <div
            className="guru-helper-control inline-flex items-center gap-1.5 rounded-full border border-orange-300/90 bg-orange-50/90 pl-2.5 pr-1 py-0.5 shadow-2xs min-h-7 sm:min-h-10"
            title={copy.helperLangExplain}
          >
            <Globe className="h-3.5 w-3.5 text-orange-700 shrink-0" aria-hidden="true" />
            <span className="text-xs font-extrabold text-orange-900 whitespace-nowrap"><span className="max-sm:hidden">Helper Language:</span><span className="sm:hidden">Helper:</span></span>
            <Select value={uiLang} onValueChange={handleLanguageSelect}>
              <SelectTrigger
                className="h-7 sm:h-8 min-h-7 sm:min-h-[34px] text-xs min-w-[85px] sm:min-w-[145px] rounded-full border-0 bg-white px-2.5 font-bold text-slate-900 shadow-none focus:ring-1 focus:ring-orange-400"
                aria-label={copy.helperLangFull}
              >
                <SelectValue>{helperDisplay.shortTag}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectLabel className="font-bold text-slate-900">Helper Language</SelectLabel>
                {HELPER_LANGUAGE_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    <span className="font-semibold">{opt.nativeName}</span>
                    {opt.value !== "English" && (
                      <span className="ml-1.5 text-xs text-slate-500">({opt.englishName})</span>
                    )}
                  </SelectItem>
                ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

        <div className="guru-credit-mobile sm:hidden">{creditChip}</div>

        <div className="guru-session-options flex flex-wrap items-center gap-1">
          <label className="guru-practice-control inline-flex items-center gap-1 rounded-full border bg-white px-2 text-xs font-semibold">
            <span>{uiLang === "Hindi" ? "अभ्यास" : "Practice"}</span>
            <select value={practiceStyle} onChange={event => setPracticeStyle(event.target.value as PracticeStyle)}
              className="min-h-8 max-w-32 bg-transparent sm:min-h-10">
              {(Object.keys(PRACTICE_STYLES) as PracticeStyle[]).map(key => (
                <option key={key} value={key}>{uiLang === "Hindi" ? PRACTICE_STYLES[key].hindi : PRACTICE_STYLES[key].label}</option>
              ))}
            </select>
          </label>
          <CoachingControls synced={accountPractice.synced} activeForm={form} prefs={prefs} change={changePractice} signedIn={Boolean(user)} />
          <Select value={level} onValueChange={(v) => {
            if (v === level) return;
            setLevel(v);
            updateProfile({ englishLevel: v });
          }}>
            <SelectTrigger className="guru-level-control min-h-7 sm:min-h-10 text-xs w-auto min-w-[98px] sm:w-[116px] rounded-full border-slate-200 bg-white font-semibold shrink-0" aria-label={copy.levelLabel}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {["Beginner", "Intermediate", "Advanced"].map(l => <SelectItem key={l} value={l}>{l}</SelectItem>)}
            </SelectContent>
          </Select>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={startLevelCheck}
            className="min-h-7 sm:min-h-10 rounded-full px-2 sm:px-3 text-xs font-bold border-blue-200 bg-blue-50/50 text-blue-800 hover:bg-blue-100 shrink-0"
            title="3-question quick English level check"
          >
            {copy.levelCheckBtn}
          </Button>

          <span className="contents max-sm:hidden">{creditChip}</span>

          {hasUserMessages && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowSessionSummary(true)}
              className="min-h-7 sm:min-h-10 rounded-full px-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100 shrink-0"
            >
              Summary
            </Button>
          )}
        </div>
      </header>
      </div>
      <div ref={contentRef} className="guru-workspace-content min-h-0 min-w-0 flex flex-col overflow-y-auto px-2.5 pt-1.5 pb-4 sm:px-4">
      {showTutorPicker && (
        <TutorSelector currentId={tutorId} onSelect={handleSelectTutor} onClose={() => setShowTutorPicker(false)} />
      )}

      <div className={`grid min-w-0 gap-2.5 ${embedded ? "" : "lg:grid-cols-[206px_minmax(0,1fr)] lg:gap-3"}`}>
        {/* ── CALM SIDEBAR (SINGLE COACH CARD, FRIENDLY NAME PROMPT, TOPIC STARTERS) ── */}
        <aside className={`hidden order-2 space-y-2.5 lg:order-1 lg:flex lg:flex-col lg:min-h-0 ${embedded ? "lg:hidden" : ""}`}>
          {/* Unified Coach Card — zero redundant top button or duplicate language badges */}
          <div className="flex flex-col items-center rounded-2xl border border-slate-200/90 bg-white px-3.5 py-3.5 shadow-xs text-center">
            <AnimatedAvatar
              name={tutor.name}
              subtitle={tutor.role}
              isSpeaking={synth.isSpeaking}
              isThinking={isStreaming}
              listenerLevel={speech.isListening ? speech.audioLevel : undefined}
              gender={tutor.gender}
              size="lg"
              imageSrc={tutor.imageSrc}
            />
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              &ldquo;{tutor.intro}&rdquo;
            </p>
            <div className="mt-2 w-full rounded-xl bg-slate-50 border border-slate-200/70 px-2.5 py-1.5">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                {copy.canHelpIn}
              </span>
              <span className="text-xs font-semibold text-slate-800">
                {tutor.languages.join(" · ")}
              </span>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-2.5 w-full min-h-9 rounded-xl border-orange-200 bg-orange-50/70 text-orange-900 font-bold hover:bg-orange-100"
              onClick={() => setShowTutorPicker(true)}
            >
              <Users className="w-3.5 h-3.5 mr-1.5 text-orange-700" />
              {copy.switchTeacherBtn}
            </Button>
            {liveChat && (
              <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-green-100 px-3 py-0.5 text-xs text-green-800 font-bold animate-pulse">
                <span className="w-2 h-2 rounded-full bg-green-600 inline-block" />Live ON
              </div>
            )}
          </div>

          {/* Friendly Name Card */}
          <Card className="border border-slate-200/90 shadow-xs bg-white">
            <CardContent className="pt-3 pb-3 space-y-1">
              <label className="block space-y-1">
                <span className="text-xs font-bold text-slate-900">{copy.nameLabel}</span>
                <span className="block text-[11px] text-slate-500 leading-snug">{copy.nameHelper}</span>
                <Input
                  value={profile.name}
                  onChange={(e) => updateProfile({ name: e.target.value })}
                  placeholder={user?.name ?? copy.namePlaceholder}
                  className="mt-1 h-9 text-sm bg-slate-50/70 border-slate-200 rounded-xl"
                />
              </label>
            </CardContent>
          </Card>

        </aside>

        {/* ── MAIN FIRST-TIME FRIENDLY LEARNING WORKSPACE ── */}
        <main className="order-1 min-w-0 flex flex-col gap-2.5 lg:order-2">

          <div className={liveChat ? "guru-live-stage" : "contents"}>
          {/* Voice controls stay above the conversation in both call and reply modes. */}
                <div className={`sticky top-0 z-20 rounded-xl border border-slate-200/90 bg-white ${liveChat ? "p-1 gap-x-1.5 space-y-0" : "p-1 sm:p-2 gap-x-2 space-y-0.5"} shadow-sm guru-call-controls grid grid-cols-[auto_minmax(0,1fr)] items-center lg:block`} data-live={liveChat}>
                  <figure className="m-0 self-center lg:hidden">
                    <AnimatedAvatar name={tutor.name} subtitle={tutor.role} gender={tutor.gender}
                      size={liveChat ? "xs" : "sm"} imageSrc={tutor.imageSrc} isSpeaking={synth.isSpeaking} listenerLevel={speech.isListening ? speech.audioLevel : undefined} hideCaption />
                  </figure>
                  {liveChat ? (
                    /* Active Live Call HUD — compact height (~1/2), all controls preserved */
                    <div className="space-y-0.5 sm:space-y-1.5 [&_button:not([data-mic-target='true'])]:max-sm:min-h-5 [&_button:not([data-mic-target='true'])]:max-sm:h-5">
                      <VoiceControlBar
                        compact
                        state={
                          !liveChat
                            ? "off"
                            : livePaused
                              ? "paused"
                              : synth.isSpeaking
                                ? "speaking"
                                : speech.isListening
                                  ? "listening"
                                  : convFlowState === "ai-thinking"
                                    ? "thinking"
                                    : convFlowState === "ai-speaking"
                                      ? "speaking"
                                      : "listening"
                        }
                        audioLevel={speech.audioLevel}
                        nativeLanguage={uiLang}
                        tutorName={tutor.name}
                        tutorGender={tutor.voiceGender}
                        listeningLabel={copy.micHintListening}
                        thinkingLabel={uiLang === "Hindi" ? (tutor.voiceGender === "male" ? "शिक्षक सोच रहे हैं…" : "शिक्षिका सोच रही हैं…") : copy.thinkingLabel}
                        speakingLabel={uiLang === "Hindi" ? (tutor.voiceGender === "male" ? "शिक्षक बोल रहे हैं…" : "शिक्षिका बोल रही हैं…") : copy.speakingLabel}
                        onToggleLive={() => void toggleLiveChat()}
                        onPauseResume={togglePauseLiveChat}
                      />

                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <div className="flex items-center gap-1">
                          {livePaused ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 border border-amber-300 px-1.5 py-0 text-[9px] leading-tight font-bold text-amber-900">
                              Paused · 0 credits
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-1.5 py-0 text-[9px] leading-tight font-bold text-green-800">
                              <span className="h-1.5 w-1.5 rounded-full bg-green-600 animate-pulse" />
                              {copy.liveActiveBadge}
                            </span>
                          )}
                          <span
                            className="text-[10px] font-bold text-slate-700 tabular-nums leading-none"
                            title={user ? "1 credit per 12 active minutes · paused time does not count" : "Active free trial time"}
                          >
                            {formatLiveTime(liveElapsedSeconds)}
                            {user && !livePaused ? ` · ${Math.max(1, Math.ceil(secondsUntilNextCredit(liveElapsedSeconds * 1000, LIVE_BLOCK_SECONDS) / 60))}m/cr` : ""}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1">
                          <Button type="button" size="sm" variant="outline" onClick={toggleAutoMic} aria-pressed={autoMic && !livePaused} className="font-bold text-[10px] h-5 sm:h-7 px-1.5 rounded-md bg-white leading-none">Auto-mic: {autoMic && !livePaused ? "ON" : "OFF"}</Button>
                          {speech.isListening && (
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => speech.finishCurrentSpeech()}
                              className="font-bold text-[10px] h-5 sm:h-7 px-1.5 sm:px-2.5 rounded-md bg-green-600 hover:bg-green-700 text-white leading-none"
                            >
                              {copy.sendNowBtn}
                            </Button>
                          )}
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={togglePauseLiveChat}
                            className="font-bold text-[10px] h-5 sm:h-7 px-1.5 sm:px-2 rounded-md bg-white leading-none"
                          >
                            {livePaused ? <><Play className="w-2.5 h-2.5 mr-0.5" />Resume</> : <><Pause className="w-2.5 h-2.5 mr-0.5" />Pause</>}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            onClick={toggleLiveChat}
                            className="font-bold text-[10px] h-5 sm:h-7 px-1.5 sm:px-2 rounded-md leading-none"
                          >
                            <StopCircle className="w-2.5 h-2.5 mr-0.5" />End Call
                          </Button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* Standard First-Time Mode: Unmistakably clear Speaking vs Live Call + Text */
                    <div className="guru-std space-y-3 max-sm:space-y-0">
                      <div className="guru-std-head flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-xs font-extrabold uppercase tracking-wide text-slate-700">
                          {copy.yourReplyHeading}
                        </p>
                        <p className={`text-xs font-medium ${
                          isStreaming || convFlowState === "ai-thinking"
                            ? "text-orange-700"
                            : synth.isSpeaking || convFlowState === "ai-speaking"
                              ? "text-emerald-700"
                              : speech.isListening
                                ? "text-red-600 font-bold"
                                : "text-slate-500"
                        }`}>
                          {isStreaming || convFlowState === "ai-thinking"
                            ? (uiLang === "Hindi" ? (tutor.voiceGender === "male" ? "शिक्षक सोच रहे हैं…" : "शिक्षिका सोच रही हैं…") : copy.thinkingLabel)
                            : synth.isSpeaking || convFlowState === "ai-speaking"
                              ? (uiLang === "Hindi" ? (tutor.voiceGender === "male" ? "शिक्षक बोल रहे हैं…" : "शिक्षिका बोल रही हैं…") : copy.speakingLabel)
                              : speech.status === "processing"
                                ? copy.micHintProcessing
                                : speech.isListening
                                  ? copy.micHintListening
                                  : copy.micHintIdle}
                        </p>
                      </div>

                      <div className="guru-std-buttons grid grid-cols-2 max-w-sm gap-2">
                        <Button
                          type="button"
                          onClick={handleTopMicClick}
                          disabled={!speech.isSupported}
                          className={`min-h-8 h-8 rounded-lg font-bold text-xs px-2.5 justify-center shadow-2xs transition ${
                            speech.isListening
                              ? "bg-red-600 hover:bg-red-700 text-white animate-pulse"
                              : "border border-rose-200 bg-[#fff5f7] text-rose-900 hover:bg-rose-100"
                          }`}
                        >
                          {speech.isListening ? (
                            <>
                              <StopCircle className="h-3.5 w-3.5 mr-1.5 shrink-0" />
                              <span className="truncate">{copy.tapToStopSpeakBtn}</span>
                            </>
                          ) : (
                            <>
                              <Mic className="h-3.5 w-3.5 mr-1.5 shrink-0" />
                              <span className="truncate">{copy.tapToSpeakBtn}</span>
                            </>
                          )}
                        </Button>

                        <Button
                          type="button"
                          variant="outline"
                          onClick={toggleLiveChat}
                          disabled={!speech.isSupported}
                          className="min-h-8 h-8 rounded-lg border-emerald-300 bg-emerald-50/70 hover:bg-emerald-100 text-emerald-900 font-bold text-xs px-2.5 justify-center"
                        >
                          <PhoneCall className="w-3.5 h-3.5 mr-1.5 text-emerald-700 shrink-0" />
                          <span className="truncate">{copy.liveCallBtn}</span>
                        </Button>
                      </div>

                      <div className="guru-std-note flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                        {user ? (
                          <span>
                            Live Call uses 1 credit / 12 min · Guided replies &amp; text help are included ({balance ?? "…"} credits available)
                          </span>
                        ) : guestLiveLeft > 0 ? (
                          <span>
                            {Math.ceil(guestLiveLeft / 60)} min free voice trial ·{" "}
                            <Link href="/login?returnTo=%2Fenglish-guru%2Fapp" className="font-bold text-orange-700 hover:underline">
                              Sign in free to save progress
                            </Link>
                          </span>
                        ) : (
                          <span>
                            Voice trial finished ·{" "}
                            <Link href="/login?returnTo=%2Fenglish-guru%2Fapp" className="font-bold text-orange-700 hover:underline">
                              Create free account (20 credits)
                            </Link>
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Clear Error Banner whenever Mic is Blocked */}
                  {speech.error && (
                    <div className="col-span-full flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                      <div className="flex items-start gap-2 min-w-0 flex-1">
                        <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
                        <span className="leading-snug">{speech.error}</span>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => void speechRef.current.prepareMicrophone().then((ok) => {
                          if (ok) {
                            speech.reset();
                            if (liveChat) {
                              speech.startContinuous((p) => handleConvPhraseRef.current?.(p));
                            }
                          }
                        })}
                        className="min-h-9 px-3 rounded-lg border-red-300 bg-white text-red-800 hover:bg-red-100 text-xs font-bold shrink-0"
                      >
                        Retry Mic
                      </Button>
                    </div>
                  )}
                </div>

          {/* ── CONVERSATION AND SUGGESTED REPLIES ── */}
          <section id="english-guru-live" className="flex flex-col flex-1 min-h-0">
            <LessonShelf identity={String(user?.id ?? "guest")} />
            <Card className={`flex flex-col flex-1 overflow-hidden border-2 transition-all ${liveChat ? "border-green-400 bg-green-50/20 min-h-[54dvh]" : "border-slate-200/90 bg-white min-h-[44dvh]"}`}>
              <CardContent className="px-2.5 pt-1.5 pb-2 sm:px-4 sm:pt-2 sm:pb-2.5 space-y-1.5 flex min-h-0 flex-col flex-1">

                {/* Empty / Scenario Pickers Fallback (only if cleared manually) */}
                {convHistory.length === 0 && !isStreaming && !speech.interimTranscript && (
                  <div className="rounded-2xl border border-dashed border-emerald-300 bg-emerald-50/40 p-4">
                    <p className="text-sm font-extrabold text-slate-900">{copy.pickTopicTitle}</p>
                    <p className="mt-1 text-xs text-slate-600">{copy.micHintIdle}</p>
                    <div className="mt-3">
                      <ScenarioChips
                        onPick={handlePickScenario}
                        onListen={(text) => speakRef.current(text, "English", undefined, { voiceGender: tutor.voiceGender, voiceStyle: tutor.voiceStyle, rate: 0.95 })}
                      />
                    </div>
                  </div>
                )}

                {/* ── 1. ACTIVE QUESTION STAGE (FIRST THING A BEGINNER SEES!) ── */}
                {convHistory.length > 0 && (() => {
                  const latestIdx = convHistory.length - 1;
                  const latestMsg = convHistory[latestIdx]!;
                  const activeTopicTitle = getTopicLabel(activeScenarioObj.id, uiLang, activeScenarioObj.en);
                  const cleanLatestText = latestMsg.role === "ai"
                    ? sanitizeNativeDisplay(formatGeneratedText(latestMsg.text), uiLang !== "English")
                    : latestMsg.text;
                  const cachedLatestMeaning = latestMsg.role === "ai"
                    ? (messageTranslations[latestIdx]?.lang === uiLang
                        ? messageTranslations[latestIdx]!.text
                        : INSTANT_QUESTION_MEANINGS[cleanLatestText]?.[uiLang])
                    : undefined;

                  return (
                    <div ref={convScrollRef} data-testid="guru-latest-conversation" className="guru-transcript min-w-0 space-y-1.5" aria-label="Latest conversation">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <img
                            src={tutor.imageSrc}
                            alt=""
                            className="h-5 w-5 rounded-full object-cover object-top border border-orange-300 shrink-0"
                          />
                          <span className="text-[11px] font-extrabold text-slate-900 truncate">
                            {tutor.name}
                          </span>
                          <span className="rounded-full bg-orange-100 px-2 py-0 text-[9px] font-bold text-orange-900">
                            {copy.coachAskedTag}
                          </span>
                          <span className="hidden sm:inline rounded-full bg-slate-100 px-2 py-0 text-[10px] font-semibold text-slate-600">
                            {activeTopicTitle}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[9px] font-extrabold uppercase tracking-wide text-orange-700">{uiLang === "Hindi" ? "ताज़ा बातचीत" : "Latest"}</span>
                          {levelCheckQuestionIdx !== null && (
                            <span className="rounded-full bg-blue-100 px-2 py-0 text-[9px] font-bold text-blue-800">
                              Level Check {levelCheckQuestionIdx}/3
                            </span>
                          )}
                          {(!showWelcomeGuide || hasUserMessages) && (
                            <button
                              type="button"
                              onClick={() => setShowWelcomeGuide(prev => !prev)}
                              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-50"
                            >
                              <HelpCircle className="h-3 w-3 text-orange-600" />
                              Guide
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Live Streaming AI Reply */}
                      {isStreaming && (
                        <div className="flex justify-start">
                          <div className="max-w-[94%] rounded-2xl bg-slate-50 border border-slate-200 px-4 py-3 text-sm text-slate-800 shadow-2xs">
                            {aiText && (uiLang !== "English" || !hasNonLatinLetters(aiText)) ? (
                              <WordPowerText
                                text={sanitizeNativeDisplay(formatGeneratedText(aiText), uiLang !== "English")}
                                onWordClick={openWordCard}
                                learnedWords={gam.wordsLearned}
                              />
                            ) : (
                              <div className="flex items-center gap-2 text-xs text-slate-500 py-0.5">
                                <Loader2 className="h-4 w-4 animate-spin text-orange-600" />
                                <span>{uiLang === "Hindi" ? "जवाब तैयार हो रहा है…" : copy.thinkingLabel}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {latestMsg.role === "ai" ? (
                        <div className="space-y-3">
                          <TutorBubble
                            fullWidth
                            compact={liveChat}
                            text={cleanLatestText}
                            visual={renderVisual(latestMsg)}
                            nativeLanguage={uiLang}
                            showNative={Boolean(showNativeFor[latestIdx])}
                            translatedText={cachedLatestMeaning}
                            translating={translatingMsgIdx === latestIdx}
                            listenLabel={copy.listenBtn}
                            slowLabel={copy.listenSlowBtn}
                            meaningShowLabel={copy.meaningBtnShow}
                            meaningHideLabel={copy.meaningBtnHide}
                            meaningLoadingLabel={copy.meaningLoading}
                            onToggleNative={() => void handleToggleMessageTranslation(latestIdx, cleanLatestText)}
                            onPlay={() => { unlockAudio(); speakRef.current(cleanLatestText, "English", undefined, { voiceGender: tutor.voiceGender, voiceStyle: tutor.voiceStyle, rate: 1 }); }}
                            onSlow={() => { unlockAudio(); speakRef.current(cleanLatestText, "English", undefined, { voiceGender: tutor.voiceGender, voiceStyle: tutor.voiceStyle, rate: 0.75 }); }}
                            onWordClick={openWordCard}
                            learnedWords={gam.wordsLearned}
                          />

                          {feedbackRow}

                          {!hasUserMessages && !isStreaming && (
                            <div className="rounded-xl border border-orange-200/80 bg-gradient-to-br from-orange-50/70 to-amber-50/40 p-2.5 space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-1">
                                <p className="text-[11px] font-extrabold text-orange-950">
                                  {uiLang === "Hindi"
                                    ? "बात शुरू करने का आसान तरीका चुनें (अंग्रेज़ी या हिंदी में बोलें):"
                                    : `Start naturally — reply in English or ${uiLang}, or pick a vibe:`}
                                </p>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                {CONVERSATION_STARTER_HOOKS.map((hook) => (
                                  <button
                                    key={hook.id}
                                    type="button"
                                    disabled={replyBlocked}
                                    onClick={() => void handleConvSend(hook.message)}
                                    className="flex items-center justify-between gap-2 rounded-lg border border-orange-200/90 bg-white px-2.5 py-1.5 text-left text-xs font-bold text-slate-800 hover:bg-orange-100/60 transition disabled:opacity-60"
                                  >
                                    <span className="truncate">{hook.label}</span>
                                    <span className="shrink-0 rounded-full bg-orange-100 px-1.5 py-0.5 text-[10px] font-semibold text-orange-800">
                                      {hook.hint}
                                    </span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Keep practice learner-led: answer suggestions open only on request. */}
                          {!liveChat && suggestions.length > 0 && !isStreaming && (
                            <details key={latestIdx} className="rounded-xl border border-emerald-200 bg-emerald-50/40">
                              <summary className="cursor-pointer px-3 py-2 text-xs font-bold text-emerald-900">
                                {uiLang === "Hindi" ? "मदद चाहिए? · Show example answers" : "Need help? Show example answers"}
                              </summary>
                              <div className="px-2 pb-2">
                            <SuggestedReplyChips
                              replies={suggestions}
                              nativeLanguage={uiLang}
                              title={copy.whatToSayTitle}
                              subtitle={copy.whatToSaySub}
                              useThisLabel={copy.useThisBtn}
                              listenLabel={copy.listenBtn}
                              onPick={(text) => void handleConvSend(text)}
                              onListen={(text) => speakRef.current(text, "English", undefined, { voiceGender: tutor.voiceGender, voiceStyle: tutor.voiceStyle, rate: 0.9 })}
                            />
                              </div>
                            </details>
                          )}
                        </div>
                      ) : (
                        <div className="flex flex-col items-end gap-1.5">
                          <div className="max-w-[90%] rounded-2xl bg-orange-600 px-4 py-3 text-base font-medium leading-relaxed text-white shadow-xs">
                            {latestMsg.text}
                          </div>
                          {coachNotes[latestIdx] && (
                            <GentleCoachStrip
                              note={coachNotes[latestIdx]!}
                              nativeLanguage={uiLang}
                              title={copy.gentleCoachTitle}
                              whyPrefix={copy.gentleCoachWhyPrefix}
                              tryLabel={copy.trySayingBtn}
                              listenLabel={copy.listenBtn}
                              onTry={(text) => void handleConvSend(text)}
                              onListen={(text) => speakRef.current(text, "English", undefined, { voiceGender: tutor.voiceGender, voiceStyle: tutor.voiceStyle, rate: 0.9 })}
                            />
                          )}
                        </div>
                      )}

                      {/* Live Interim User Speech */}
                      {speech.interimTranscript && (
                        <div className="flex justify-end">
                          <div className="max-w-[90%] rounded-2xl bg-orange-600 px-4 py-3 text-base font-medium leading-relaxed text-white shadow-xs">
                            <span className="text-[10px] uppercase font-bold text-orange-200 block mb-0.5">
                              {copy.micHintListening}
                            </span>
                            <p className="italic leading-relaxed whitespace-pre-wrap">{speech.interimTranscript}</p>
                            <span className="inline-block w-1.5 h-3.5 ml-1 bg-white animate-pulse align-middle" />
                          </div>
                        </div>
                      )}


                      {convHistory.slice(0, -1).reverse().map((msg, reverseIdx) => {
                        const idx = convHistory.length - 2 - reverseIdx;
                        if (msg.role === "user") {
                          return (
                            <div key={idx} className="flex flex-col items-end gap-0.5">
                              <div className="max-w-[90%] rounded-xl bg-slate-800 px-2.5 py-1.5 text-xs sm:text-sm leading-snug text-white">
                                {msg.text}
                              </div>
                              {coachNotes[idx] && (
                                <GentleCoachStrip
                                  note={coachNotes[idx]!}
                                  nativeLanguage={uiLang}
                                  title={copy.gentleCoachTitle}
                                  whyPrefix={copy.gentleCoachWhyPrefix}
                                  tryLabel={copy.trySayingBtn}
                                  listenLabel={copy.listenBtn}
                                  onTry={(text) => void handleConvSend(text)}
                                  onListen={(text) => speakRef.current(text, "English", undefined, { voiceGender: tutor.voiceGender, voiceStyle: tutor.voiceStyle, rate: 0.9 })}
                                />
                              )}
                            </div>
                          );
                        }
                        const cleanText = sanitizeNativeDisplay(formatGeneratedText(msg.text), uiLang !== "English");
                        const cachedTrans = messageTranslations[idx]?.lang === uiLang
                          ? messageTranslations[idx]!.text
                          : INSTANT_QUESTION_MEANINGS[cleanText]?.[uiLang];
                        return (
                          <div key={idx} className="flex flex-col items-start gap-1">
                            <TutorBubble
                              compact
                              text={cleanText}
                              nativeLanguage={uiLang}
                              showNative={Boolean(showNativeFor[idx])}
                              translatedText={cachedTrans}
                              translating={translatingMsgIdx === idx}
                              listenLabel={copy.listenBtn}
                              slowLabel={copy.listenSlowBtn}
                              meaningShowLabel={copy.meaningBtnShow}
                              meaningHideLabel={copy.meaningBtnHide}
                              meaningLoadingLabel={copy.meaningLoading}
                              onToggleNative={() => void handleToggleMessageTranslation(idx, cleanText)}
                              onPlay={() => { unlockAudio(); speakRef.current(cleanText, "English", undefined, { voiceGender: tutor.voiceGender, voiceStyle: tutor.voiceStyle, rate: 1 }); }}
                              onSlow={() => { unlockAudio(); speakRef.current(cleanText, "English", undefined, { voiceGender: tutor.voiceGender, voiceStyle: tutor.voiceStyle, rate: 0.75 }); }}
                              onWordClick={openWordCard}
                              learnedWords={gam.wordsLearned}
                            />
                            {renderVisual(msg)}
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}



                {voiceError && <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">{voiceError}</div>}
                {liveChat && aiError && (
                  <div className="px-3 py-2 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-xs">
                    {aiError} — tap mic to try again
                  </div>
                )}

                {/* Secondary Utilities: revealed cleanly once learner sends their first reply */}
                {hasUserMessages && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      hidden={liveChat}
                      onClick={toggleAutoMic}
                      aria-pressed={autoMic}
                      className={`h-9 rounded-lg border px-3 text-xs font-semibold transition ${
                        autoMic ? "border-emerald-300 bg-emerald-50 text-emerald-900" : "border-slate-200 bg-white text-slate-600"
                      }`}
                    >
                      {copy.autoListenLabel}: {autoMic ? "On" : "Off"}
                    </button>
                    <span className="text-xs font-semibold text-slate-500 ml-1">{copy.saveChatLabel}</span>
                    <Button variant="outline" size="sm" className="text-xs h-9 px-3 rounded-lg"
                      onClick={() => exportConversationPdf(convHistory, { aiName: teacherShort, userName: profile.name || "You" })}>
                      <FileDown className="w-3.5 h-3.5 mr-1.5" />PDF
                    </Button>
                    <Button variant="outline" size="sm" className="text-xs h-9 px-3 rounded-lg"
                      onClick={() => exportConversationWord(convHistory, { aiName: teacherShort, userName: profile.name || "You" })}>
                      <FileText className="w-3.5 h-3.5 mr-1.5" />Word
                    </Button>
                    <Button variant="ghost" size="sm" className="ml-auto h-9 px-3 text-xs text-slate-600 hover:text-slate-900"
                      onClick={() => {
                        cancelActiveTurn();
                        synth.resetVoiceSession();
                        setConvHistory([teacherTurn(activeScenarioObj.id === "intro" ? intro : activeScenarioObj.firstLine, true)]);
                        setSuggestions(getScenarioRepliesForLanguage(activeScenarioObj.id, activeScenarioObj.replies, uiLang));
                        setShowNativeFor({});
                        setMessageTranslations({});
                        setCoachNotes({});
                        lastSubstantiveTutorQuestionRef.current = "";
                        lastLanguageTaskRef.current = null;
                        explicitQuestionReferentRef.current = null;
                        unclearTurnCountRef.current = 0;
                        void endLiveBlock(liveIdRef.current ?? undefined);
                        liveIdRef.current = null;
                        setLiveChat(false);
                        setConvFlowState("idle");
                      }}>
                      {copy.startFreshLabel}
                    </Button>
                  </div>
                )}

                {!speech.isSupported && (
                  <p className="text-xs text-muted-foreground text-center">Voice requires Chrome or Edge browser — typing and guided replies work on every browser.</p>
                )}
              </CardContent>
            </Card>
          </section>

          </div>

          {/* Mobile / Tablet Compact Coach + Topics Strip */}
          <div className="lg:hidden space-y-2 rounded-2xl border border-slate-200/90 bg-white p-3 shadow-xs">
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={tutor.imageSrc}
                  alt={tutor.name}
                  className="h-11 w-11 shrink-0 rounded-full object-cover object-top border-2 border-orange-300"
                />
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-slate-900 truncate">{tutor.name}</p>
                  <p className="text-[11px] text-slate-600 leading-snug">
                    {copy.canHelpIn}: {tutor.languages.slice(0, 3).join(" · ")}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowTutorPicker(true)}
                className="min-h-10 rounded-full border-orange-200 bg-orange-50 px-3 text-xs font-bold text-orange-900 shrink-0"
              >
                {copy.switchTeacherBtn}
              </Button>
            </div>
          </div>

          {/* Warm First-Time Beginner Guide + Explicit Helper Language Callout (compact so controls fit above fold on 800px) */}
          {showWelcomeGuide && !hasUserMessages && (
            <section
              aria-label="First-time learner guide"
              className="rounded-2xl border border-orange-200/80 bg-gradient-to-br from-orange-50/80 via-white to-amber-50/40 px-3.5 py-2.5 shadow-xs space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-xs sm:text-sm font-extrabold text-slate-900 leading-snug">
                    {copy.welcomeTitle}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-700">
                    <span className="inline-flex items-center rounded-lg bg-white border border-orange-100 px-2 py-0.5 font-bold text-orange-900">
                      {copy.step1Title}
                    </span>
                    <span className="text-slate-400">→</span>
                    <span className="inline-flex items-center rounded-lg bg-white border border-orange-100 px-2 py-0.5 font-bold text-orange-900">
                      {copy.step2Title}
                    </span>
                    <span className="text-slate-400">→</span>
                    <span className="inline-flex items-center rounded-lg bg-white border border-orange-100 px-2 py-0.5 font-bold text-orange-900">
                      {copy.step3Title}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowWelcomeGuide(false);
                    try { localStorage.setItem("edubharat_hide_intro_guide", "1"); } catch { /* ignore */ }
                  }}
                  aria-label="Hide welcome guide"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 shrink-0"
                >
                  <XCircle className="h-4 w-4" />
                </button>
              </div>

              {/* Explicit Helper Language Quick-Switch Strip */}
              <div className="flex flex-col gap-1.5 rounded-xl border border-slate-200/80 bg-white/95 px-2.5 py-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2 text-xs text-slate-700 min-w-0">
                  <Globe className="h-4 w-4 text-orange-600 shrink-0" />
                  <p className="truncate sm:whitespace-normal">
                    <strong className="text-slate-900">{copy.helperLangFull}: </strong>
                    <span className="text-slate-600">{copy.helperLangExplain}</span>
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5 shrink-0">
                  {["Hindi", "Marathi", "Tamil", "Telugu", "Bengali", "English"].map((langCode) => {
                    const opt = getHelperLanguageDisplay(langCode);
                    const selected = uiLang === langCode;
                    return (
                      <button
                        key={langCode}
                        type="button"
                        onClick={() => handleLanguageSelect(langCode)}
                        aria-pressed={selected}
                        className={`min-h-8 sm:min-h-8 rounded-full px-2.5 py-1 text-[11px] font-bold border transition ${
                          selected
                            ? "border-orange-500 bg-orange-600 text-white"
                            : "border-slate-200 bg-slate-50 text-slate-700 hover:border-orange-300"
                        }`}
                      >
                        {opt.nativeName}
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {/* ── BELOW THE FOLD: Collapsible Lessons, Unit 1 Roadmap & 7 Activities ── */}
          {!embedded && (
            <section className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
              <button
                type="button"
                onClick={() => setShowRoadmap((prev) => !prev)}
                className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-slate-50 transition-colors min-h-[52px]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-100 text-orange-700">
                    <BookOpen className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-slate-900 truncate">
                      {copy.roadmapHeading}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {copy.roadmapSub}
                    </p>
                  </div>
                </div>
                <ChevronDown className={`h-5 w-5 shrink-0 text-slate-500 transition-transform ${showRoadmap ? "rotate-180" : ""}`} />
              </button>
              {showRoadmap && (
                <div className="border-t border-slate-200 bg-[#F7F5F2] p-3 sm:p-4">
                  <Suspense fallback={<div className="py-8 text-center text-xs text-slate-500">Loading lessons & activities...</div>}>
                    <EnglishGuruRedesign embeddedSection onTutorChange={handleSelectTutor} />
                  </Suspense>
                </div>
              )}
            </section>
          )}
        </main>
      </div>
      </div>
      {showSessionSummary && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-950/50 px-4 backdrop-blur-xs" role="dialog" aria-modal="true">
          <div className="max-h-[90dvh] overflow-y-auto w-full max-w-md rounded-3xl border bg-white p-5 sm:p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-0.5 text-[11px] font-bold text-green-800">
                  <CheckCircle2 className="h-3.5 w-3.5" /> सत्र पूरा हुआ · Session Summary
                </p>
                <h2 className="mt-2 text-lg sm:text-xl font-display font-extrabold text-slate-900">
                  {uiLang === "Hindi" ? "आज का अभ्यास" : "Your practice session"}
                </h2>
              </div>
              <button type="button" onClick={() => setShowSessionSummary(false)} className="rounded-full p-1 text-slate-400 hover:bg-slate-100" aria-label="Close">
                <XCircle className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-orange-50 border border-orange-200 p-2.5">
                <p className="text-lg font-extrabold text-orange-700">
                  {Math.max(1, Math.round((Date.now() - sessionStartRef.current) / 60000))} min
                </p>
                <p className="text-[11px] font-semibold text-slate-600">अभ्यास · Session</p>
              </div>
              <div className="rounded-xl bg-blue-50 border border-blue-200 p-2.5">
                <p className="text-lg font-extrabold text-blue-700">
                  {convHistory.filter((m) => m.role === "user").length}
                </p>
                <p className="text-[11px] font-semibold text-slate-600">जवाब · Replies</p>
              </div>
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5">
                <p className="text-lg font-extrabold text-amber-700">{streak || 0}</p>
                <p className="text-[11px] font-semibold text-slate-600">दिन · Streak</p>
              </div>
            </div>

            {lastLearnerTurn && (
              <section className="mt-4 space-y-2 rounded-xl border p-3 text-sm">
                <h3 className="font-bold">{uiLang === "Hindi" ? "आपका आखिरी जवाब" : "Your last reply"}</h3>
                <blockquote className="break-words">{lastLearnerTurn.text}</blockquote>
                {coachNotes[lastLearnerIndex] && <p>{coachNotes[lastLearnerIndex]?.better}</p>}
                <Button size="sm" variant="outline" onClick={() => {
                  setShowSessionSummary(false);
                  setConvInput(lastLearnerTurn.text);
                  requestAnimationFrame(() => convInputRef.current?.focus());
                }}>{uiLang === "Hindi" ? "फिर से कोशिश करें" : "Revise my reply"}</Button>
              </section>
            )}

            <section className="mt-4 rounded-2xl border border-indigo-200 bg-indigo-50/40 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wide text-indigo-950">
                  {uiLang === "Hindi" ? "आपका अनुभव कैसा रहा? · Quick Feedback" : "How did this conversation feel?"}
                </h3>
                {rememberedConcepts > 0 && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                    ✨ {rememberedConcepts} concepts saved
                  </span>
                )}
              </div>
              {feedbackSubmitted ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">
                  Thank you! {tutor.name} will adapt future explanations and pace from your feedback.
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-4 gap-1.5">
                    {SESSION_FEEDBACK_MOODS.map((m) => {
                      const active = feedbackRating?.rating === m.rating;
                      return (
                        <button
                          key={m.rating}
                          type="button"
                          onClick={() => setFeedbackRating({ rating: m.rating, sentiment: m.sentiment })}
                          aria-pressed={active}
                          className={`flex flex-col items-center gap-0.5 rounded-xl border px-1.5 py-2 text-[11px] font-bold transition ${
                            active
                              ? "border-indigo-500 bg-indigo-100 text-indigo-950 shadow-2xs"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          <span className="text-base leading-none">{m.emoji}</span>
                          <span>{m.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {SESSION_FEEDBACK_TAGS.map((tag) => {
                      const selected = feedbackTags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          aria-pressed={selected}
                          onClick={() =>
                            setFeedbackTags((prev) =>
                              prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag],
                            )
                          }
                          className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                            selected
                              ? "border-indigo-500 bg-indigo-600 text-white"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                  <Textarea
                    rows={2}
                    value={feedbackComment}
                    onChange={(e) => setFeedbackComment(e.target.value)}
                    placeholder={uiLang === "Hindi" ? "कोई सुझाव लिखें (वैकल्पिक)…" : "Optional note: what should we improve or practise next?"}
                    className="bg-white text-xs"
                  />
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      size="sm"
                      disabled={feedbackSubmitting || (!feedbackRating && feedbackTags.length === 0 && !feedbackComment.trim())}
                      onClick={async () => {
                        setFeedbackSubmitting(true);
                        const payload = {
                          kind: "session" as const,
                          rating: feedbackRating?.rating,
                          sentiment: feedbackRating?.sentiment,
                          tags: feedbackTags,
                          comment: feedbackComment.trim() || undefined,
                          mode: liveChat ? ("voice" as const) : ("typed" as const),
                          tutorId,
                          language: uiLang,
                          elapsedSeconds: liveElapsedSeconds || Math.round((Date.now() - sessionStartRef.current) / 1000),
                        };
                        if (shouldUseSlowerPace(payload)) {
                          updatePractice(user?.id, { extraTime: true });
                          refreshPractice((i) => i + 1);
                        }
                        await submitUserFeedback(payload);
                        setFeedbackSubmitting(false);
                        setFeedbackSubmitted(true);
                      }}
                      className="h-8 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-xs font-bold text-white"
                    >
                      {feedbackSubmitting ? "Saving…" : "Send Feedback"}
                    </Button>
                  </div>
                </>
              )}
            </section>

            <div className="mt-4 space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs font-extrabold text-slate-800">अगला कदम चुनें · Next Recommended Step:</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <Link href="/interview-ace">
                  <Button variant="default" className="w-full h-10 rounded-xl text-xs font-bold bg-[#F97316] hover:bg-[#C2410C]">
                    <Mic className="h-3.5 w-3.5 mr-1.5" />Mock Interview
                  </Button>
                </Link>
                <Link href="/rozgar-samachar">
                  <Button variant="outline" className="w-full h-10 rounded-xl text-xs font-bold">
                    <Briefcase className="h-3.5 w-3.5 mr-1.5" />Matched Jobs
                  </Button>
                </Link>
              </div>
              <Link href="/progress" className="block text-center text-xs font-semibold text-blue-700 hover:underline pt-1">
                मेरी प्रगति देखें · View My Progress →
              </Link>
            </div>

            {!user && guestLiveLeft <= 180 && (
              <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                <span className="font-bold">केवल {Math.max(0, Math.ceil(guestLiveLeft / 60))} मिनट बचे हैं:</span>{" "}
                <Link href="/login?returnTo=%2Fenglish-guru%2Fapp" className="underline font-bold">
                  फ्री अकाउंट बनाएं और 20 क्रेडिट पाएं →
                </Link>
              </div>
            )}

            <div className="mt-4 flex justify-end">
              <Button variant="ghost" onClick={() => setShowSessionSummary(false)}>Keep Practising</Button>
            </div>
          </div>
        </div>
      )}
      {showCreditGate && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-950/45 px-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-3xl border bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-primary">English Guru</p>
                <h2 className="mt-1 text-xl font-display font-bold text-secondary">
                  {user ? "You're out of credits" : "Keep practising with free credits"}
                </h2>
              </div>
              <button type="button" onClick={() => setShowCreditGate(false)} className="rounded-full p-1 text-muted-foreground hover:bg-muted" aria-label="Close">
                <XCircle className="h-5 w-5" />
              </button>
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {user
                ? "1 credit = 12 minutes of active live conversation (paused time never uses credits). Top up now and return here automatically."
                : "Sign in to receive your welcome credits and return to this conversation."}
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setShowCreditGate(false)}>Maybe later</Button>
              <Link
                href={withAcquisition(user ? "/credits?returnTo=%2Fenglish-guru" : "/login?returnTo=%2Fenglish-guru")}
                onClick={() => trackFunnel("cta_clicked", { cta: user ? "top_up_credits" : "sign_up_free", placement: "english_guru_credit_gate" })}
              >
                <Button className="font-bold">{user ? "Top Up Credits" : "Sign in — it’s free"}</Button>
              </Link>
            </div>
          </div>
        </div>
      )}
      {wotdOpen && (
        <WordPowerPopup
          entry={dailyWord}
          learned={gam.wordsLearned.includes(dailyWord.word)}
          onHear={(text) => speakRef.current(text, "English")}
          onPractice={(entry) => {
            setWotdOpen(false);
            setWordPopup(null);
            setConvInput(`I want to use "${entry.word}" in a sentence.`);
            setTimeout(() => convInputRef.current?.focus(), 0);
          }}
          onLearned={(entry) => {
            if (!gam.wordsLearned.includes(entry.word)) {
              gamAwardRef.current("word_learned", { word: entry.word, product: "english-guru" });
            }
             closeWotd();
          }}
          onClose={closeWotd}
        />
      )}
      {wordPopup && (
        <WordPowerPopup
          entry={wordPopup}
          learned={gam.wordsLearned.includes(wordPopup.word)}
          onHear={(text) => { unlockAudio(); speakRef.current(text, "English", undefined, { voiceGender: tutor.voiceGender, voiceStyle: tutor.voiceStyle, rate: 0.95 }); }}
          onPractice={(entry) => {
            setWordPopup(null);
            setConvInput(`I want to use "${entry.word}" in a sentence.`);
            setTimeout(() => convInputRef.current?.focus(), 0);
          }}
          onLearned={(entry) => {
            if (!gam.wordsLearned.includes(entry.word)) {
              gamAwardRef.current("word_learned", { word: entry.word, product: "english-guru" });
            }
             setWordPopup(null);
          }}
          onClose={() => setWordPopup(null)}
        />
      )}

      <section
        aria-label={copy.orTypeHint}
        className="guru-reply-bar border-t border-slate-200 bg-white px-2.5 pt-1.5 sm:px-4"
        onKeyDown={(event) => {
          if (event.key !== "Escape" || !replyPanel) return;
          setReplyPanel(null);
          (replyPanel === "topics" ? topicsButton : suggestionsButton).current?.focus();
        }}
      >
        <form
          className="guru-reply-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (!replyBlocked && convInput.trim()) {
              setReplyPanel(null);
              void handleConvSend();
            }
          }}
        >
          <Input
            ref={convInputRef}
            value={speech.interimTranscript ? `${convInput} ${speech.interimTranscript}`.trimStart() : convInput}
            aria-label={copy.orTypeHint}
            placeholder={copy.inputPlaceholder}
            onChange={(event) => setConvInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && event.nativeEvent.isComposing) event.preventDefault();
            }}
            className="h-10 min-w-0 flex-1 text-base sm:text-sm"
          />
          <Button type="submit" size="sm" disabled={replyBlocked || !convInput.trim()} aria-label={copy.sendBtnLabel}>
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">{copy.sendBtnLabel}</span>
          </Button>
          <div className="guru-reply-tools flex min-w-0 flex-wrap gap-1.5">
            <button
              type="button" ref={topicsButton} aria-expanded={replyPanel === "topics"} aria-controls="guru-topic-options"
              className="guru-reply-toggle" onClick={() => setReplyPanel(replyPanel === "topics" ? null : "topics")}
            >
              {copy.topicsLabel}<ChevronDown aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
            <button
              type="button" ref={suggestionsButton} aria-expanded={replyPanel === "suggestions"} aria-controls="guru-reply-options"
              className="guru-reply-toggle" onClick={() => setReplyPanel(replyPanel === "suggestions" ? null : "suggestions")}
            >
              {uiLang === "Hindi" ? "सुझाव" : "Suggestions"}<ChevronDown aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
          </div>
        </form>
        <div id="guru-topic-options" hidden={replyPanel !== "topics"} className="guru-options">
          <div className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-6">
            {beginnerScenarios.map((scenario) => {
              const active = scenario.id === activeScenarioId;
              return (
                <button
                  key={scenario.id}
                  type="button"
                  aria-pressed={active}
                  disabled={replyBlocked}
                  onClick={() => {
                    setReplyPanel(null);
                    topicsButton.current?.focus();
                    handlePickScenario(scenario);
                  }}
                  className={`min-h-10 rounded-lg border px-1.5 py-1 text-xs font-semibold leading-tight disabled:opacity-65 ${
                    active
                      ? "border-orange-300 bg-orange-50 text-orange-950"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {getTopicLabel(scenario.id, uiLang, scenario.en)}
                </button>
              );
            })}
          </div>
        </div>
        <div id="guru-reply-options" hidden={replyPanel !== "suggestions"} className="guru-options">
          <SuggestedReplyChips
            replies={replyIdeas}
            nativeLanguage={uiLang}
            title={copy.whatToSayTitle}
            subtitle={copy.whatToSaySub}
            useThisLabel={copy.useThisBtn}
            listenLabel={copy.listenBtn}
            onPick={(text) => {
              setConvInput(text);
              setReplyPanel(null);
              convInputRef.current?.focus();
            }}
            onListen={(text) => speakRef.current(text, "English", undefined, { voiceGender: tutor.voiceGender, voiceStyle: tutor.voiceStyle, rate: 0.9 })}
          />
        </div>
      </section>
    </div>
  );
}
