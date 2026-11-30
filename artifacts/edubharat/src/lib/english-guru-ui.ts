export interface GuruWorkspaceCopy {
  helperLangShort: string;
  helperLangFull: string;
  helperLangExplain: string;
  switchLangChipPrompt: string;
  beginnerBadge: string;
  levelLabel: string;
  levelCheckBtn: string;
  welcomeTitle: string;
  welcomeSub: string;
  step1Title: string;
  step1Desc: string;
  step2Title: string;
  step2Desc: string;
  step3Title: string;
  step3Desc: string;
  coachAskedTag: string;
  pickTopicTitle: string;
  whatToSayTitle: string;
  whatToSaySub: string;
  useThisBtn: string;
  listenBtn: string;
  listenSlowBtn: string;
  meaningBtnShow: string;
  meaningBtnHide: string;
  meaningLoading: string;
  yourReplyHeading: string;
  tapToSpeakBtn: string;
  tapToStopSpeakBtn: string;
  liveCallBtn: string;
  orTypeHint: string;
  inputPlaceholder: string;
  sendBtnLabel: string;
  gentleCoachTitle: string;
  gentleCoachWhyPrefix: string;
  trySayingBtn: string;
  previousTitle: string;
  nameLabel: string;
  nameHelper: string;
  namePlaceholder: string;
  switchTeacherBtn: string;
  canHelpIn: string;
  autoListenLabel: string;
  saveChatLabel: string;
  startFreshLabel: string;
  topicsLabel: string;
  micHintIdle: string;
  micHintListening: string;
  micHintProcessing: string;
  thinkingLabel: string;
  speakingLabel: string;
  liveActiveBadge: string;
  sendNowBtn: string;
  roadmapHeading: string;
  roadmapSub: string;
}

const ENGLISH_COPY: GuruWorkspaceCopy = {
  helperLangShort: "Helper",
  helperLangFull: "Helper Language",
  helperLangExplain: "Explanations, word meanings & reply hints appear in your selected Helper Language.",
  switchLangChipPrompt: "Need help in Hindi, Marathi, Tamil or another language? Pick your Helper Language:",
  beginnerBadge: "First-Time Friendly Mode",
  levelLabel: "Level",
  levelCheckBtn: "Check My Level",
  welcomeTitle: "Welcome! Take your time — mistakes are completely normal here.",
  welcomeSub: "Follow three gentle steps below to practise speaking English without pressure.",
  step1Title: "1. Listen first",
  step1Desc: "Tap Listen or Slow to hear the question clearly.",
  step2Title: "2. Pick or speak",
  step2Desc: "Tap a ready answer below, use the mic, or type.",
  step3Title: "3. Get gentle help",
  step3Desc: "See simpler wording in your Helper Language anytime.",
  coachAskedTag: "Your Coach Asked",
  pickTopicTitle: "Choose a topic to start",
  whatToSayTitle: "Not sure what to say? Try one of these ready replies",
  whatToSaySub: "Tap Listen to hear pronunciation first, or Use This to reply.",
  useThisBtn: "Use this",
  listenBtn: "Listen",
  listenSlowBtn: "Slow (0.75x)",
  meaningBtnShow: "Simple meaning",
  meaningBtnHide: "Hide meaning",
  meaningLoading: "Getting meaning…",
  yourReplyHeading: "Your Turn to Reply",
  tapToSpeakBtn: "Tap to Speak",
  tapToStopSpeakBtn: "Done Speaking · Send",
  liveCallBtn: "Start Live Call",
  orTypeHint: "Or type below — broken English is totally fine:",
  inputPlaceholder: "Type your answer in English…",
  sendBtnLabel: "Send",
  gentleCoachTitle: "Even Better Way to Say It",
  gentleCoachWhyPrefix: "Tip:",
  trySayingBtn: "Try this sentence",
  previousTitle: "Earlier in this chat",
  nameLabel: "What should your coach call you?",
  nameHelper: "Used during practice so conversations feel personal.",
  namePlaceholder: "Enter your first name",
  switchTeacherBtn: "Switch Coach",
  canHelpIn: "Helps in",
  autoListenLabel: "Auto-listen on calls",
  saveChatLabel: "Save notes:",
  startFreshLabel: "Start over",
  topicsLabel: "Beginner Topics",
  micHintIdle: "Tap Speak to record one answer, or use Live Call for back-and-forth talk.",
  micHintListening: "Listening… speak naturally, then tap Done Speaking.",
  micHintProcessing: "Understanding what you said…",
  thinkingLabel: "Coach is thinking…",
  speakingLabel: "Coach is speaking…",
  liveActiveBadge: "Live Voice Call",
  sendNowBtn: "Send Answer Now",
  roadmapHeading: "Step-by-Step Lessons, Roadmap & 7 Practice Modes",
  roadmapSub: "Word Power, Easy Grammar, Listening Drills & Real-Life Roleplay",
};

const HINDI_COPY: GuruWorkspaceCopy = {
  helperLangShort: "मदद की भाषा",
  helperLangFull: "सहायक भाषा · Helper Language",
  helperLangExplain: "मतलब, उच्चारण और आसान मदद आपकी चुनी हुई सहायक भाषा (Hindi) में दिखती है।",
  switchLangChipPrompt: "सहायक भाषा चुनें (Helper Language):",
  beginnerBadge: "नए सीखने वालों के लिए आसान मोड",
  levelLabel: "स्तर",
  levelCheckBtn: "लेवल जाँचें",
  welcomeTitle: "स्वागत है! बिना झिझक बोलिए — यहाँ गलती होना बिल्कुल ठीक है।",
  welcomeSub: "पहली बार शुरू करने के लिए बस नीचे दिए 3 आसान कदम अपनाएं:",
  step1Title: "1. ध्यान से सुनें",
  step1Desc: "सवाल सुनने के लिए Listen या Slow दबाएं।",
  step2Title: "2. चुनें या बोलें",
  step2Desc: "नीचे दिया आसान जवाब चुनें, माइक दबाएं या टाइप करें।",
  step3Title: "3. आसान मदद पाएं",
  step3Desc: "अटकने पर Hindi में अर्थ और सही वाक्य तुरंत देखें।",
  coachAskedTag: "शिक्षक का सवाल",
  pickTopicTitle: "बातचीत का विषय चुनें",
  whatToSayTitle: "क्या बोलें? · आसान शुरुआती जवाब चुनें",
  whatToSaySub: "पहले सुनने के लिए 🔊 दबाएं, या जवाब भेजने के लिए 'Use this' चुनें।",
  useThisBtn: "यही बोलें",
  listenBtn: "सुनें · Listen",
  listenSlowBtn: "धीरे सुनें · Slow",
  meaningBtnShow: "Hindi में अर्थ देखें",
  meaningBtnHide: "अर्थ छिपाएं",
  meaningLoading: "अर्थ ला रहे हैं…",
  yourReplyHeading: "अब आपकी बारी",
  tapToSpeakBtn: "बोलने के लिए दबाएं · Speak",
  tapToStopSpeakBtn: "बोल लिया · भेजें",
  liveCallBtn: "सीधी कॉल · Live Call",
  orTypeHint: "या नीचे लिखें — टूटी-फूटी अंग्रेज़ी या Hindi दोनों चलेंगे:",
  inputPlaceholder: "यहाँ अंग्रेज़ी या Hindi में लिखें…",
  sendBtnLabel: "भेजें",
  gentleCoachTitle: "सही और आसान तरीका",
  gentleCoachWhyPrefix: "समझें:",
  trySayingBtn: "यह वाक्य बोलें",
  previousTitle: "पिछली बातचीत",
  nameLabel: "आपका नाम (अभ्यास के लिए)",
  nameHelper: "शिक्षक बातचीत में आपका नाम उपयोग करेंगे।",
  namePlaceholder: "अपना पहला नाम लिखें",
  switchTeacherBtn: "शिक्षक बदलें",
  canHelpIn: "सहायक भाषाएँ",
  autoListenLabel: "कॉल पर ऑटो-माइक",
  saveChatLabel: "नोट्स सेव करें:",
  startFreshLabel: "नए सिरे से शुरू करें",
  topicsLabel: "शुरुआती विषय",
  micHintIdle: "एक जवाब बोलने के लिए 'बोलने के लिए दबाएं' चुनें, या लगातार बात के लिए Live Call दबाएं।",
  micHintListening: "सुन रहे हैं… आराम से बोलें, फिर 'बोल लिया' दबाएं।",
  micHintProcessing: "आपकी आवाज़ समझ रहे हैं…",
  thinkingLabel: "शिक्षक सोच रही हैं…",
  speakingLabel: "शिक्षक बोल रही हैं…",
  liveActiveBadge: "लाइव कॉल चालू · Live",
  sendNowBtn: "बोल लिया · अभी भेजें",
  roadmapHeading: "क्रमवार पाठ, रोडमैप और 7 अभ्यास · Lessons & 7 Activities",
  roadmapSub: "नए शब्द, आसान व्याकरण, सुनने का अभ्यास और रोज़मर्रा के संवाद",
};

const MARATHI_COPY: GuruWorkspaceCopy = {
  ...ENGLISH_COPY,
  helperLangShort: "मदतीची भाषा",
  helperLangFull: "मदतनीस भाषा · Helper Language",
  helperLangExplain: "अर्थ, उच्चार आणि सोपी मदत तुमच्या निवडलेल्या मराठी भाषेत दिसेल.",
  switchLangChipPrompt: "मदतनीस भाषा निवडा (Helper Language):",
  beginnerBadge: "नवीन शिकणाऱ्यांसाठी सोपा मोड",
  levelLabel: "पातळी",
  levelCheckBtn: "पातळी तपासा",
  welcomeTitle: "स्वागत आहे! न घाबरता बोला — इथे चुका होणे अगदी स्वाभाविक आहे.",
  welcomeSub: "पहिल्यांदाच इंग्रजी बोलण्याचा सराव करण्यासाठी हे ३ सोपे टप्पे पहा:",
  step1Title: "1. आधी ऐका",
  step1Desc: "प्रश्न ऐकण्यासाठी Listen किंवा Slow दाबा.",
  step2Title: "2. निवडा किंवा बोला",
  step2Desc: "खालील सोपे उत्तर निवडा, माइक दाबा किंवा टाईप करा.",
  step3Title: "3. मराठीत मदत घ्या",
  step3Desc: "अडल्यास लगेच मराठीत अर्थ आणि सोपे वाक्य पहा.",
  coachAskedTag: "शिक्षकाचा प्रश्न",
  pickTopicTitle: "सरावाचा विषय निवडा",
  whatToSayTitle: "काय बोलावे? · तयार सोपी उत्तरे निवडा",
  whatToSaySub: "आधी उच्चार ऐकण्यासाठी 🔊 दाबा, किंवा उत्तर देण्यासाठी वाक्य निवडा.",
  useThisBtn: "हे वापरा",
  listenBtn: "ऐका · Listen",
  listenSlowBtn: "हळू ऐका · Slow",
  meaningBtnShow: "Marathi मध्ये अर्थ पहा",
  meaningBtnHide: "अर्थ लपवा",
  meaningLoading: "अर्थ आणत आहोत…",
  yourReplyHeading: "आता तुमची पाळी",
  tapToSpeakBtn: "बोलण्यासाठी दाबा · Speak",
  tapToStopSpeakBtn: "बोलून झाले · पाठवा",
  liveCallBtn: "थेट कॉल · Live Call",
  orTypeHint: "किंवा खाली टाईप करा — थोडे चुकले तरी चालेल:",
  inputPlaceholder: "येथे इंग्रजी किंवा मराठीत टाईप करा…",
  sendBtnLabel: "पाठवा",
  gentleCoachTitle: "अधिक योग्य व सोपा मार्ग",
  gentleCoachWhyPrefix: "टीप:",
  trySayingBtn: "हे वाक्य म्हणून पहा",
  previousTitle: "मागील संभाषण",
  nameLabel: "तुमचे नाव (सरावासाठी)",
  nameHelper: "शिक्षक संवादात तुमचे नाव वापरतील.",
  namePlaceholder: "तुमचे पहिले नाव टाका",
  switchTeacherBtn: "शिक्षक बदला",
  canHelpIn: "मदतीच्या भाषा",
  autoListenLabel: "कॉलवर ऑटो-माइक",
  saveChatLabel: "नोट्स जतन करा:",
  startFreshLabel: "पुन्हा नव्याने सुरू करा",
  topicsLabel: "सुरुवातीचे विषय",
  micHintIdle: "एक उत्तर बोलण्यासाठी Speak दाबा किंवा सलग गप्पांसाठी Live Call सुरू करा.",
  micHintListening: "ऐकत आहोत… आरामात बोला, मग पाठवा दाबा.",
  micHintProcessing: "तुमचा आवाज समजून घेत आहोत…",
  thinkingLabel: "शिक्षक विचार करत आहेत…",
  speakingLabel: "शिक्षक बोलत आहेत…",
  liveActiveBadge: "थेट व्हॉइस कॉल · Live",
  sendNowBtn: "बोलून झाले · आत्ता पाठवा",
  roadmapHeading: "धडे, रोडमॅप आणि ७ सराव · Lessons & 7 Activities",
  roadmapSub: "नवीन शब्द, सोपे व्याकरण आणि दैनंदिन संभाषण",
};

const TAMIL_COPY: GuruWorkspaceCopy = {
  ...ENGLISH_COPY,
  helperLangShort: "உதவி மொழி",
  helperLangFull: "உதவி மொழி · Helper Language",
  helperLangExplain: "அர்த்தம், உச்சரிப்பு மற்றும் எளிய உதவி உங்கள் தமிழ் மொழியில் தோன்றும்.",
  switchLangChipPrompt: "உதவி மொழியைத் தேர்ந்தெடுக்கவும் (Helper Language):",
  beginnerBadge: "புதிய கற்பவர்களுக்கான எளிய முறை",
  levelLabel: "நிலை",
  levelCheckBtn: "நிலையைச் சரிபார்",
  welcomeTitle: "வரவேற்கிறோம்! தயங்காமல் பேசுங்கள் — தவறுகள் செய்வது இயல்பானது.",
  welcomeSub: "முதல் முறை பயிற்சி செய்ய கீழே உள்ள 3 எளிய படிகளைப் பின்பற்றுங்கள்:",
  step1Title: "1. முதலில் கேளுங்கள்",
  step1Desc: "கேள்வியைக் கேட்க Listen அல்லது Slow அழுத்தவும்.",
  step2Title: "2. தேர்வு செய்யவும் அல்லது பேசவும்",
  step2Desc: "கீழே உள்ள பதிலைத் தொடவும், மைக் அழுத்தவும் அல்லது தட்டச்சு செய்யவும்.",
  step3Title: "3. தமிழில் உதவி பெறுங்கள்",
  step3Desc: "எப்போது வேண்டுமானாலும் தமிழில் அர்த்தத்தையும் சரியான வாக்கியத்தையும் காண்க.",
  coachAskedTag: "பயிற்சியாளரின் கேள்வி",
  pickTopicTitle: "பயிற்சித் தலைப்பைத் தேர்ந்தெடுக்கவும்",
  whatToSayTitle: "என்ன பேசலாம்? · எளிய பதிலை இங்கே தேர்ந்தெடுக்கவும்",
  whatToSaySub: "உச்சரிப்பைக் கேட்க 🔊 அழுத்தவும் அல்லது பதில் சொல்ல Use this அழுத்தவும்.",
  useThisBtn: "இதைப் பயன்படுத்து",
  listenBtn: "கேளுங்கள் · Listen",
  listenSlowBtn: "மெதுவாக · Slow",
  meaningBtnShow: "தமிழில் அர்த்தம் பார்",
  meaningBtnHide: "அர்த்தத்தை மறை",
  meaningLoading: "அர்த்தம் வருகிறது…",
  yourReplyHeading: "இப்போது உங்கள் முறை",
  tapToSpeakBtn: "பேச அழுத்தவும் · Speak",
  tapToStopSpeakBtn: "பேசி முடித்தேன் · அனுப்பு",
  liveCallBtn: "நேரடி அழைப்பு · Live Call",
  orTypeHint: "அல்லது கீழே தட்டச்சு செய்யவும் — ஆங்கிலம் அல்லது தமிழில்:",
  inputPlaceholder: "இங்கே ஆங்கிலம் அல்லது தமிழில் தட்டச்சு செய்யவும்…",
  sendBtnLabel: "அனுப்பு",
  gentleCoachTitle: "இன்னும் சிறந்த முறையில் சொல்ல",
  gentleCoachWhyPrefix: "குறிப்பு:",
  trySayingBtn: "இதைச் சொல்லிப் பாருங்கள்",
  previousTitle: "முந்தைய உரையாடல்",
  nameLabel: "உங்கள் பெயர் (பயிற்சிக்காக)",
  nameHelper: "பயிற்சியின்போது உங்கள் பெயரைப் பயன்படுத்துவோம்.",
  namePlaceholder: "உங்கள் முதல் பெயரை உள்ளிடவும்",
  switchTeacherBtn: "ஆசிரியரை மாற்று",
  canHelpIn: "உதவி மொழிகள்",
  autoListenLabel: "அழைப்பில் தானியங்கி மைக்",
  saveChatLabel: "குறிப்பு சேமிக்க:",
  startFreshLabel: "புதிதாகத் தொடங்கு",
  topicsLabel: "தொடக்கத் தலைப்புகள்",
  micHintIdle: "ஒரு பதில் பேச Speak அழுத்தவும், அல்லது தொடர்ந்து பேச Live Call அழுத்தவும்.",
  micHintListening: "கேட்கிறது… மெதுவாகப் பேசுங்கள், பிறகு அனுப்பு அழுத்தவும்.",
  micHintProcessing: "உங்கள் குரலைப் புரிந்துகொள்கிறது…",
  thinkingLabel: "ஆசிரியர் சிந்திக்கிறார்…",
  speakingLabel: "ஆசிரியர் பேசுகிறார்…",
  liveActiveBadge: "நேரடி குரல் அழைப்பு · Live",
  sendNowBtn: "பதில் அனுப்பு",
  roadmapHeading: "பாடங்கள், வழிகாட்டி & 7 பயிற்சிகள் · Lessons & 7 Activities",
  roadmapSub: "புதிய சொற்கள், எளிய இலக்கணம் மற்றும் அன்றாட உரையாடல்",
};

const TELUGU_COPY: GuruWorkspaceCopy = {
  ...ENGLISH_COPY,
  helperLangShort: "సహాయక భాష",
  helperLangFull: "సహాయక భాష · Helper Language",
  helperLangExplain: "అర్థాలు, ఉచ్చారణ మరియు సులభమైన సహాయం మీ తెలుగులో కనిపిస్తాయి.",
  switchLangChipPrompt: "సహాయక భాషను ఎంచుకోండి (Helper Language):",
  beginnerBadge: "మొదటిసారి నేర్చుకునేవారి కోసం సులభమైన మోడ్",
  levelLabel: "స్థాయి",
  levelCheckBtn: "స్థాయిని పరీక్షించు",
  welcomeTitle: "స్వాగతం! భయపడకుండా మాట్లాడండి — తప్పులు సహజం.",
  welcomeSub: "మొదటిసారి ఇంగ్లీష్ మాట్లాడటం మొదలుపెట్టడానికి ఈ 3 సులభమైన దశలు అనుసరించండి:",
  step1Title: "1. ముందుగా వినండి",
  step1Desc: "ప్రశ్నను వినడానికి Listen లేదా Slow నొక్కండి.",
  step2Title: "2. ఎంచుకోండి లేదా మాట్లాడండి",
  step2Desc: "కింద ఉన్న సులభమైన జవాబును ఎంచుకోండి లేదా మైక్ నొక్కండి.",
  step3Title: "3. తెలుగులో అర్థం చూడండి",
  step3Desc: "అవసరమైనప్పుడల్లా తెలుగులో అర్థం మరియు సరైన వాక్యం చూడండి.",
  coachAskedTag: "కోచ్ అడిగిన ప్రశ్న",
  pickTopicTitle: "మాట్లాడటానికి అంశాన్ని ఎంచుకోండి",
  whatToSayTitle: "ఏం చెప్పాలి? · ఈ సులభమైన వాక్యాలను వాడండి",
  whatToSaySub: "ముందుగా వినడానికి 🔊 నొక్కండి లేదా సమాధానం ఇవ్వడానికి Use this నొక్కండి.",
  useThisBtn: "ఇది వాడు",
  listenBtn: "వినండి · Listen",
  listenSlowBtn: "నెమ్మదిగా · Slow",
  meaningBtnShow: "తెలుగులో అర్థం చూడండి",
  meaningBtnHide: "అర్థం దాచండి",
  meaningLoading: "అర్థం లోడ్ అవుతోంది…",
  yourReplyHeading: "ఇప్పుడు మీ వంతు",
  tapToSpeakBtn: "మాట్లాడటానికి నొక్కండి · Speak",
  tapToStopSpeakBtn: "మాట్లాడటం పూర్తయింది · పంపు",
  liveCallBtn: "లైవ్ కాల్ · Live Call",
  orTypeHint: "లేదా ఇక్కడ టైప్ చేయండి — ఇంగ్లీష్ లేదా తెలుగులో:",
  inputPlaceholder: "ఇక్కడ ఇంగ్లీష్ లేదా తెలుగులో టైప్ చేయండి…",
  sendBtnLabel: "పంపు",
  gentleCoachTitle: "ఇంకా చక్కగా ఇలా చెప్పవచ్చు",
  gentleCoachWhyPrefix: "సూచన:",
  trySayingBtn: "ఈ వాక్యాన్ని ప్రయత్నించండి",
  previousTitle: "గత సంభాషణ",
  nameLabel: "మీ పేరు (సాధన కోసం)",
  nameHelper: "కోచ్ మాట్లాడేటప్పుడు మీ పేరును ఉపయోగిస్తారు.",
  namePlaceholder: "మీ మొదటి పేరు రాయండి",
  switchTeacherBtn: "కోచ్‌ను మార్చండి",
  canHelpIn: "సహాయక భాషలు",
  autoListenLabel: "కాల్‌లో ఆటో-మైక్",
  saveChatLabel: "నోట్స్ సేవ్ చేయండి:",
  startFreshLabel: "మళ్లీ మొదటి నుండి",
  topicsLabel: "ప్రారంభ అంశాలు",
  micHintIdle: "ఒక జవాబు మాట్లాడటానికి Speak నొక్కండి లేదా లైవ్ కాల్ కోసం Live Call నొక్కండి.",
  micHintListening: "వింటున్నాము… నిదానంగా మాట్లాడండి, ఆపై Send నొక్కండి.",
  micHintProcessing: "మీ మాటను అర్థం చేసుకుంటున్నాము…",
  thinkingLabel: "కోచ్ ఆలోచిస్తున్నారు…",
  speakingLabel: "కోచ్ మాట్లాడుతున్నారు…",
  liveActiveBadge: "లైవ్ వాయిస్ కాల్ · Live",
  sendNowBtn: "ఇప్పుడే పంపు",
  roadmapHeading: "పాఠాలు, రోడ్‌మ్యాప్ & 7 సాధనలు · Lessons & 7 Activities",
  roadmapSub: "కొత్త పదాలు, సులభమైన గ్రామర్ & రోజువారీ సంభాషణ",
};

const BENGALI_COPY: GuruWorkspaceCopy = {
  ...ENGLISH_COPY,
  helperLangShort: "সহায়ক ভাষা",
  helperLangFull: "সহায়ক ভাষা · Helper Language",
  helperLangExplain: "অর্থ, উচ্চারণ এবং সহজ সাহায্য আপনার বাংলায় দেখা যাবে।",
  switchLangChipPrompt: "সহায়ক ভাষা বেছে নিন (Helper Language):",
  beginnerBadge: "নতুন শিক্ষার্থীদের জন্য সহজ মোড",
  levelLabel: "স্তর",
  levelCheckBtn: "লেভেল দেখুন",
  welcomeTitle: "স্বাগতম! নির্ভয়ে বলুন — এখানে ভুল হওয়া একদম স্বাভাবিক।",
  welcomeSub: "প্রথমবার শুরু করতে নিচের ৩টি সহজ ধাপ অনুসরণ করুন:",
  step1Title: "1. আগে শুনুন",
  step1Desc: "প্রশ্ন শুনতে Listen বা Slow চাপুন।",
  step2Title: "2. বেছে নিন বা বলুন",
  step2Desc: "নিচের সহজ উত্তর বেছে নিন, মাইক চাপুন বা টাইপ করুন।",
  step3Title: "3. বাংলায় সাহায্য পান",
  step3Desc: "প্রয়োজনে বাংলায় অর্থ ও সঠিক ইংরেজি বাক্য দেখে নিন।",
  coachAskedTag: "শিক্ষকের প্রশ্ন",
  pickTopicTitle: "কথা বলার বিষয় বেছে নিন",
  whatToSayTitle: "কী বলবেন? · সহজ উত্তর বেছে নিন",
  whatToSaySub: "উচ্চারণ শুনতে 🔊 চাপুন, অথবা উত্তর দিতে 'Use this' চাপুন।",
  useThisBtn: "এটি ব্যবহার করুন",
  listenBtn: "শুনুন · Listen",
  listenSlowBtn: "ধীরে শুনুন · Slow",
  meaningBtnShow: "বাংলায় অর্থ দেখুন",
  meaningBtnHide: "অর্থ লুকান",
  meaningLoading: "অর্থ আনা হচ্ছে…",
  yourReplyHeading: "এবার আপনার পালা",
  tapToSpeakBtn: "কথা বলতে চাপুন · Speak",
  tapToStopSpeakBtn: "বলা শেষ · পাঠান",
  liveCallBtn: "সরাসরি কল · Live Call",
  orTypeHint: "অথবা নিচে লিখুন — ইংরেজি বা বাংলায়:",
  inputPlaceholder: "এখানে ইংরেজি বা বাংলায় লিখুন…",
  sendBtnLabel: "পাঠান",
  gentleCoachTitle: "আরও সুন্দরভাবে বলার উপায়",
  gentleCoachWhyPrefix: "টিপস:",
  trySayingBtn: "এই বাক্যটি বলে দেখুন",
  previousTitle: "আগের কথোপকথন",
  nameLabel: "আপনার নাম (অনুশীলনের জন্য)",
  nameHelper: "কথোপকথনে শিক্ষক আপনার নাম ব্যবহার করবেন।",
  namePlaceholder: "আপনার প্রথম নাম লিখুন",
  switchTeacherBtn: "শিক্ষক বদলান",
  canHelpIn: "সহায়ক ভাষাসমূহ",
  autoListenLabel: "কলে অটো-মাইক",
  saveChatLabel: "নোট সেভ করুন:",
  startFreshLabel: "নতুন করে শুরু করুন",
  topicsLabel: "শুরুর বিষয়সমূহ",
  micHintIdle: "একটি উত্তর বলতে Speak চাপুন বা লাইভ কথাবার্তার জন্য Live Call চাপুন।",
  micHintListening: "শুনছি… ধীরে সুস্থে বলুন, তারপর পাঠান চাপুন।",
  micHintProcessing: "আপনার কথা বোঝা হচ্ছে…",
  thinkingLabel: "শিক্ষক ভাবছেন…",
  speakingLabel: "শিক্ষক বলছেন…",
  liveActiveBadge: "লাইভ ভয়েস কল · Live",
  sendNowBtn: "এখনই পাঠান",
  roadmapHeading: "পাঠ, রোডম্যাপ ও ৭টি অনুশীলন · Lessons & 7 Activities",
  roadmapSub: "নতুন শব্দ, সহজ ব্যাকরণ এবং দৈনন্দিন কথোপকথন",
};

const GUJARATI_COPY: GuruWorkspaceCopy = {
  ...ENGLISH_COPY,
  helperLangShort: "મદદની ભાષા",
  helperLangFull: "સહાયક ભાષા · Helper Language",
  helperLangExplain: "અર્થ, ઉચ્ચાર અને સરળ મદદ તમારી ગુજરાતી ભાષામાં દેખાશે.",
  switchLangChipPrompt: "સહાયક ભાષા પસંદ કરો (Helper Language):",
  beginnerBadge: "નવા શીખનારાઓ માટે સરળ મોડ",
  levelLabel: "સ્તર",
  levelCheckBtn: "લેવલ ચકાસો",
  welcomeTitle: "સ્વાગત છે! ડર્યા વગર બોલો — અહીં ભૂલ થવી બિલકુલ સામાન્ય છે.",
  welcomeSub: "પહેલીવાર શરૂ કરવા માટે નીચેના ૩ સરળ પગલાં અનુસરો:",
  step1Title: "1. પહેલા સાંભળો",
  step1Desc: "પ્રશ્ન સાંભળવા Listen અથવા Slow દબાવો.",
  step2Title: "2. પસંદ કરો અથવા બોલો",
  step2Desc: "નીચેનો સરળ જવાબ પસંદ કરો, માઇક દબાવો અથવા લખો.",
  step3Title: "3. ગુજરાતીમાં મદદ મેળવો",
  step3Desc: "અટકો ત્યારે તરત ગુજરાતીમાં અર્થ અને સાચું વાક્ય જુઓ.",
  coachAskedTag: "શિક્ષકનો પ્રશ્ન",
  whatToSayTitle: "શું બોલવું? · સરળ શરૂઆતી જવાબ પસંદ કરો",
  whatToSaySub: "ઉચ્ચાર સાંભળવા 🔊 દબાવો અથવા જવાબ આપવા 'Use this' દબાવો.",
  useThisBtn: "આ વાપરો",
  listenBtn: "સાંભળો · Listen",
  listenSlowBtn: "ધીમે · Slow",
  meaningBtnShow: "ગુજરાતીમાં અર્થ જુઓ",
  meaningBtnHide: "અર્થ છુપાવો",
  yourReplyHeading: "હવે તમારો વારો",
  tapToSpeakBtn: "બોલવા માટે દબાવો · Speak",
  tapToStopSpeakBtn: "બોલાઈ ગયું · મોકલો",
  liveCallBtn: "લાઇવ કૉલ · Live Call",
  orTypeHint: "અથવા નીચે ટાઇપ કરો — અંગ્રેજી કે ગુજરાતીમાં:",
  inputPlaceholder: "અહીં અંગ્રેજી અથવા ગુજરાતીમાં લખો…",
  sendBtnLabel: "મોકલો",
  nameLabel: "તમારું નામ (અભ્યાસ માટે)",
  namePlaceholder: "તમારું પહેલું નામ લખો",
  switchTeacherBtn: "શિક્ષક બદલો",
  startFreshLabel: "ફરીથી શરૂ કરો",
};

const PUNJABI_COPY: GuruWorkspaceCopy = {
  ...ENGLISH_COPY,
  helperLangShort: "ਮਦਦਗਾਰ ਭਾਸ਼ਾ",
  helperLangFull: "ਮਦਦਗਾਰ ਭਾਸ਼ਾ · Helper Language",
  helperLangExplain: "ਅਰਥ, ਉਚਾਰਨ ਅਤੇ ਸੌਖੀ ਮਦਦ ਤੁਹਾਡੀ ਪੰਜਾਬੀ ਭਾਸ਼ਾ ਵਿੱਚ ਦਿਖੇਗੀ।",
  switchLangChipPrompt: "ਮਦਦਗਾਰ ਭਾਸ਼ਾ ਚੁਣੋ (Helper Language):",
  beginnerBadge: "ਨਵੇਂ ਸਿੱਖਣ ਵਾਲਿਆਂ ਲਈ ਸੌਖਾ ਮੋਡ",
  welcomeTitle: "ਜੀ ਆਇਆਂ ਨੂੰ! ਬਿਨਾਂ ਝਿਜਕ ਬੋਲੋ — ਗਲਤੀਆਂ ਹੋਣਾ ਬਿਲਕੁਲ ਠੀਕ ਹੈ।",
  whatToSayTitle: "ਕੀ ਬੋਲੀਏ? · ਸੌਖੇ ਜਵਾਬ ਚੁਣੋ",
  meaningBtnShow: "ਪੰਜਾਬੀ ਵਿੱਚ ਅਰਥ ਦੇਖੋ",
  tapToSpeakBtn: "ਬੋਲਣ ਲਈ ਦਬਾਓ · Speak",
  switchTeacherBtn: "ਅਧਿਆਪਕ ਬਦਲੋ",
};

const KANNADA_COPY: GuruWorkspaceCopy = {
  ...ENGLISH_COPY,
  helperLangShort: "ಸಹಾಯಕ ಭಾಷೆ",
  helperLangFull: "ಸಹಾಯಕ ಭಾಷೆ · Helper Language",
  helperLangExplain: "ಅರ್ಥ, ಉಚ್ಚಾರಣೆ ಮತ್ತು ಸರಳ ಸಹಾಯ ನಿಮ್ಮ ಕನ್ನಡದಲ್ಲಿ ಕಾಣಿಸುತ್ತದೆ.",
  switchLangChipPrompt: "ಸಹಾಯಕ ಭಾಷೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ (Helper Language):",
  welcomeTitle: "ಸ್ವಾಗತ! ಹಿಂಜರಿಯದೆ ಮಾತನಾಡಿ — ತಪ್ಪುಗಳು ಸಹಜ.",
  whatToSayTitle: "ಏನು ಹೇಳಬೇಕು? · ಸುಲಭ ಉತ್ತರವನ್ನು ಆರಿಸಿ",
  meaningBtnShow: "ಕನ್ನಡದಲ್ಲಿ ಅರ್ಥ ನೋಡಿ",
  tapToSpeakBtn: "ಮಾತನಾಡಲು ಒತ್ತಿ · Speak",
  switchTeacherBtn: "ಶಿಕ್ಷಕರನ್ನು ಬದಲಿಸಿ",
};

const MALAYALAM_COPY: GuruWorkspaceCopy = {
  ...ENGLISH_COPY,
  helperLangShort: "സഹായക ഭാഷ",
  helperLangFull: "സഹായക ഭാഷ · Helper Language",
  helperLangExplain: "അർത്ഥവും ഉച്ചാരണവും ലളിതമായ സഹായവും മലയാളത്തിൽ കാണാം.",
  switchLangChipPrompt: "സഹായക ഭാഷ തിരഞ്ഞെടുക്കുക (Helper Language):",
  welcomeTitle: "സ്വാഗതം! മടിയില്ലാതെ സംസാരിക്കൂ — തെറ്റുകൾ സ്വാഭാവികമാണ്.",
  whatToSayTitle: "എന്ത് പറയണം? · എളുപ്പമുള്ള മറുപടി തിരഞ്ഞെടുക്കൂ",
  meaningBtnShow: "മലയാളത്തിൽ അർത്ഥം കാണുക",
  tapToSpeakBtn: "സംസാരിക്കാൻ അമർത്തുക · Speak",
  switchTeacherBtn: "ടീച്ചറെ മാറ്റുക",
};

const ODIA_COPY: GuruWorkspaceCopy = {
  ...ENGLISH_COPY,
  helperLangShort: "ସହାୟକ ଭାଷା",
  helperLangFull: "ସହାୟକ ଭାଷା · Helper Language",
  helperLangExplain: "ଅର୍ଥ, ଉଚ୍ଚାରଣ ଏବଂ ସହଜ ସାହାଯ୍ୟ ଓଡ଼ିଆରେ ଦେଖାଯିବ।",
  switchLangChipPrompt: "ସହାୟକ ଭାଷା ବାଛନ୍ତୁ (Helper Language):",
  welcomeTitle: "ସ୍ୱାଗତ! ବିନା ଦ୍ୱିଧାରେ କୁହନ୍ତୁ — ଭୁଲ୍ ହେବା ସାଧାରଣ କଥା।",
  whatToSayTitle: "କଣ କହିବେ? · ସହଜ ଉତ୍ତର ବାଛନ୍ତୁ",
  meaningBtnShow: "ଓଡ଼ିଆରେ ଅର୍ଥ ଦେଖନ୍ତୁ",
  tapToSpeakBtn: "କହିବାକୁ ଦବାନ୍ତୁ · Speak",
  switchTeacherBtn: "ଶିକ୍ଷକ ବଦଳାନ୍ତୁ",
};

const ASSAMESE_COPY: GuruWorkspaceCopy = {
  ...BENGALI_COPY,
  helperLangShort: "সহায়ক ভাষা",
  helperLangFull: "সহায়ক ভাষা · Helper Language",
  helperLangExplain: "অৰ্থ, উচ্চাৰণ আৰু সহজ সহায় অসমীয়াত দেখা যাব।",
  switchLangChipPrompt: "সহায়ক ভাষা বাছক (Helper Language):",
  welcomeTitle: "স্বাগতম! ভয় নকৰাকৈ কওক — ভুল হোৱাটো একেবাৰে স্বাভাৱিক।",
  whatToSayTitle: "কি ক'ব? · সহজ উত্তৰ বাছক",
  meaningBtnShow: "অসমীয়াত অৰ্থ চাওক",
};

const URDU_COPY: GuruWorkspaceCopy = {
  ...ENGLISH_COPY,
  helperLangShort: "مددگار زبان",
  helperLangFull: "مددگار زبان · Helper Language",
  helperLangExplain: "معنی، تلفظ اور آسان مدد آپ کی منتخب اردو زبان میں نظر آئے گی۔",
  switchLangChipPrompt: "مددگار زبان منتخب کریں (Helper Language):",
  welcomeTitle: "خوش آمدید! بلا جھجک بولیں — یہاں غلطیاں ہونا بالکل عام بات ہے۔",
  whatToSayTitle: "کیا کہیں؟ · آسان جواب منتخب کریں",
  meaningBtnShow: "اردو میں معنی دیکھیں",
  tapToSpeakBtn: "بولنے کے لیے دبائیں · Speak",
  switchTeacherBtn: "استاد بدلیں",
};

const COPY_BY_LANG: Record<string, GuruWorkspaceCopy> = {
  English: ENGLISH_COPY,
  Hindi: HINDI_COPY,
  Marathi: MARATHI_COPY,
  Tamil: TAMIL_COPY,
  Telugu: TELUGU_COPY,
  Bengali: BENGALI_COPY,
  Gujarati: GUJARATI_COPY,
  Punjabi: PUNJABI_COPY,
  Kannada: KANNADA_COPY,
  Malayalam: MALAYALAM_COPY,
  Odia: ODIA_COPY,
  Assamese: ASSAMESE_COPY,
  Urdu: URDU_COPY,
};

export function getWorkspaceCopy(helperLang: string): GuruWorkspaceCopy {
  return COPY_BY_LANG[helperLang] ?? ENGLISH_COPY;
}

export interface LocalizedReplyVariant {
  en: string;
  phonetic: string;
  native: string;
}

/**
 * Localized opening starter replies for Self Introduction ("What is your name, and where are you from?")
 * and Level Check Question 1 so first-time learners NEVER see wrong-language Hindi when they picked
 * English, Marathi, Tamil, Telugu, Bengali, Gujarati, etc.
 */
const INTRO_REPLIES_BY_LANG: Record<string, LocalizedReplyVariant[]> = {
  English: [
    { en: "My name is Mohan.", phonetic: "Say: My naym iz Mo-han", native: "Simple way to share your name" },
    { en: "I am a student.", phonetic: "Say: Eye am uh stoo-dent", native: "Or say: I work in an office." },
    { en: "I live in Delhi.", phonetic: "Say: Eye liv in Del-ee", native: "Replace Delhi with your city" },
  ],
  Hindi: [
    { en: "My name is Mohan.", phonetic: "माय नेम इज़ मोहन", native: "मेरा नाम मोहन है।" },
    { en: "I am a student.", phonetic: "आई एम अ स्टूडेंट", native: "मैं एक विद्यार्थी हूँ।" },
    { en: "I live in Delhi.", phonetic: "आई लिव इन दिल्ली", native: "मैं दिल्ली में रहता हूँ।" },
  ],
  Marathi: [
    { en: "My name is Mohan.", phonetic: "माय नेम इझ मोहन", native: "माझे नाव मोहन आहे." },
    { en: "I am a student.", phonetic: "आय एम अ स्टुडंट", native: "मी एक विद्यार्थी आहे." },
    { en: "I live in Pune.", phonetic: "आय लिव्ह इन पुणे", native: "मी पुण्यात राहतो / राहते." },
  ],
  Tamil: [
    { en: "My name is Mohan.", phonetic: "மை நேம் இஸ் மோகன்", native: "என் பெயர் மோகன்." },
    { en: "I am a student.", phonetic: "ஐ ஆம் அ ஸ்டூடன்ட்", native: "நான் ஒரு மாணவன் / மாணவி." },
    { en: "I live in Chennai.", phonetic: "ஐ லிவ் இன் சென்னை", native: "நான் சென்னையில் வசிக்கிறேன்." },
  ],
  Telugu: [
    { en: "My name is Mohan.", phonetic: "మై నేమ్ ఈజ్ మోహన్", native: "నా పేరు మోహన్." },
    { en: "I am a student.", phonetic: "ఐ యామ్ ఎ స్టూడెంట్", native: "నేను విద్యార్థిని." },
    { en: "I live in Hyderabad.", phonetic: "ఐ లివ్ ఇన్ హైదరాబాద్", native: "నేను హైదరాబాద్‌లో ఉంటాను." },
  ],
  Bengali: [
    { en: "My name is Mohan.", phonetic: "মাই নেম ইজ মোহন", native: "আমার নাম মোহন।" },
    { en: "I am a student.", phonetic: "আই অ্যাম আ স্টুডেন্ট", native: "আমি একজন ছাত্র / ছাত্রী।" },
    { en: "I live in Kolkata.", phonetic: "আই লিভ ইন কলকাতা", native: "আমি কলকাতায় থাকি।" },
  ],
  Gujarati: [
    { en: "My name is Mohan.", phonetic: "માય નેમ ઇઝ મોહન", native: "મારું નામ મોહન છે." },
    { en: "I am a student.", phonetic: "આઇ એમ અ સ્ટુડન્ટ", native: "હું એક વિદ્યાર્થી છું." },
    { en: "I live in Ahmedabad.", phonetic: "આઇ લિવ ઇન અમદાવાદ", native: "હું અમદાવાદમાં રહું છું." },
  ],
  Punjabi: [
    { en: "My name is Mohan.", phonetic: "ਮਾਏ ਨੇਮ ਇਜ਼ ਮੋਹਨ", native: "ਮੇਰਾ ਨਾਮ ਮੋਹਨ ਹੈ।" },
    { en: "I am a student.", phonetic: "ਆਈ ਐਮ ਅ ਸਟੂਡੈਂਟ", native: "ਮੈਂ ਇੱਕ ਵਿਦਿਆਰਥੀ ਹਾਂ।" },
    { en: "I live in Chandigarh.", phonetic: "ਆਈ ਲਿਵ ਇਨ ਚੰਡੀਗੜ੍ਹ", native: "ਮੈਂ ਚੰਡੀਗੜ੍ਹ ਵਿੱਚ ਰਹਿੰਦਾ ਹਾਂ।" },
  ],
  Kannada: [
    { en: "My name is Mohan.", phonetic: "ಮೈ ನೇಮ್ ಇಸ್ ಮೋಹನ್", native: "ನನ್ನ ಹೆಸರು ಮೋಹನ್." },
    { en: "I am a student.", phonetic: "ಐ ಆಮ್ ಎ ಸ್ಟೂಡೆಂಟ್", native: "ನಾನು ಒಬ್ಬ ವಿದ್ಯಾರ್ಥಿ." },
    { en: "I live in Bengaluru.", phonetic: "ಐ ಲಿವ್ ಇನ್ ಬೆಂಗಳೂರು", native: "ನಾನು ಬೆಂಗಳೂರಿನಲ್ಲಿ ವಾಸಿಸುತ್ತಿದ್ದೇನೆ." },
  ],
  Malayalam: [
    { en: "My name is Mohan.", phonetic: "മൈ നെയിം ഈസ് മോഹൻ", native: "എന്റെ പേര് മോഹൻ എന്നാണ്." },
    { en: "I am a student.", phonetic: "ഐ ആം എ സ്റ്റുഡന്റ്", native: "ഞാൻ ഒരു വിദ്യാർത്ഥിയാണ്." },
    { en: "I live in Kochi.", phonetic: "ഐ ലിവ് ഇൻ കൊച്ചി", native: "ഞാൻ കൊച്ചിയിലാണ് താമസിക്കുന്നത്." },
  ],
  Odia: [
    { en: "My name is Mohan.", phonetic: "ମାଇ ନେମ୍ ଇଜ୍ ମୋହନ", native: "ମୋର ନାମ ମୋହନ।" },
    { en: "I am a student.", phonetic: "ଆଇ ଆମ୍ ଏ ଷ୍ଟୁଡେଣ୍ଟ", native: "ମୁଁ ଜଣେ ଛାତ୍ର / ଛାତ୍ରୀ।" },
    { en: "I live in Bhubaneswar.", phonetic: "ଆଇ ଲିଭ୍ ଇନ୍ ଭୁବନେଶ୍ୱର", native: "ମୁଁ ଭୁବନେଶ୍ୱରରେ ରହେ।" },
  ],
  Assamese: [
    { en: "My name is Mohan.", phonetic: "মাই নেম ইজ মোহন", native: "মোৰ নাম মোহন।" },
    { en: "I am a student.", phonetic: "আই এম এ ষ্টুডেণ্ট", native: "মই এজন ছাত্ৰ / ছাত্ৰী।" },
    { en: "I live in Guwahati.", phonetic: "আই লিভ ইন গুৱাহাটী", native: "মই গুৱাহাটীত থাকোঁ।" },
  ],
  Urdu: [
    { en: "My name is Mohan.", phonetic: "مائی نیم از موہن", native: "میرا نام موہن ہے۔" },
    { en: "I am a student.", phonetic: "آئی ایم آ اسٹوڈنٹ", native: "میں ایک طالب علم ہوں۔" },
    { en: "I live in Delhi.", phonetic: "آئی لو ان دہلی", native: "میں دہلی میں رہتا ہوں۔" },
  ],
};

export function getIntroRepliesForLanguage(helperLang: string): LocalizedReplyVariant[] {
  return INTRO_REPLIES_BY_LANG[helperLang] ?? INTRO_REPLIES_BY_LANG.English!;
}

/**
 * Deterministic instant meaning lookup for the default scenario opening questions
 * so first-time users get an immediate helper-language translation with zero latency.
 */
export const INSTANT_QUESTION_MEANINGS: Record<string, Record<string, string>> = {
  "What is your name, and where are you from?": {
    English: "Tell your coach your name and the city or town you live in.",
    Hindi: "आपका नाम क्या है, और आप कहाँ से (किस शहर से) हैं?",
    Marathi: "तुमचे नाव काय आहे आणि तुम्ही कुठून (कोणत्या शहरातून) आहात?",
    Tamil: "உங்கள் பெயர் என்ன, நீங்கள் எந்த ஊரிலிருந்து வருகிறீர்கள்?",
    Telugu: "మీ పేరు ఏమిటి, మీరు ఎక్కడి నుండి (ఏ ఊరి నుండి) వచ్చారు?",
    Bengali: "আপনার নাম কী, এবং আপনি কোথা থেকে (কোন শহর থেকে) এসেছেন?",
    Gujarati: "તમારું નામ શું છે અને તમે ક્યાંથી (કયા શહેરથી) છો?",
    Punjabi: "ਤੁਹਾਡਾ ਨਾਮ ਕੀ ਹੈ ਅਤੇ ਤੁਸੀਂ ਕਿੱਥੋਂ ਦੇ ਰਹਿਣ ਵਾਲੇ ਹੋ?",
    Kannada: "ನಿಮ್ಮ ಹೆಸರು ಏನು ಮತ್ತು ನೀವು ಎಲ್ಲಿಂದ ಬಂದಿದ್ದೀರಿ?",
    Malayalam: "നിങ്ങളുടെ പേര് എന്താണ്, നിങ്ങൾ എവിടെ നിന്നാണ് വരുന്നത്?",
    Odia: "ଆପଣଙ୍କ ନାମ କଣ ଏବଂ ଆପଣ କେଉଁଠାରୁ ଆସିଛନ୍ତି?",
    Assamese: "আপোনাৰ নাম কি, আৰু আপুনি ক'ৰ পৰা আহিছে?",
    Urdu: "آپ کا نام کیا ہے، اور آپ کہاں سے (کس شہر سے) ہیں؟",
  },
  "What did you have for breakfast or tea this morning?": {
    English: "Share what you ate or drank this morning (tea, coffee, paratha, idli, etc.).",
    Hindi: "आज सुबह आपने नाश्ते या चाय में क्या लिया?",
    Marathi: "आज सकाळी तुम्ही नाश्त्यात किंवा चहासोबत काय घेतले?",
    Tamil: "இன்று காலை சிற்றுண்டி அல்லது தேநீரில் என்ன சாப்பிட்டீர்கள்?",
    Telugu: "ఈరోజు ఉదయం మీరు బ్రేక్‌ఫాస్ట్ లేదా టీలో ఏమి తీసుకున్నారు?",
    Bengali: "আজ সকালে আপনি নাস্তা বা চায়ে কী খেয়েছেন?",
  },
};

export const TOPIC_LABELS_BY_LANG: Record<string, Record<string, string>> = {
  intro: {
    English: "Self Introduction",
    Hindi: "अपना परिचय",
    Marathi: "स्वतःची ओळख",
    Tamil: "சுய அறிமுகம்",
    Telugu: "స్వీయ పరిచయం",
    Bengali: "নিজের পরিচয়",
    Gujarati: "પોતાની ઓળખ",
  },
  daily: {
    English: "Daily Life",
    Hindi: "रोज़मर्रा की बातें",
    Marathi: "दैनंदिन जीवन",
    Tamil: "அன்றாட வாழ்க்கை",
    Telugu: "రోజువారీ జీవితం",
    Bengali: "দৈনন্দিন জীবন",
    Gujarati: "દૈનિક જીવન",
  },
  office: {
    English: "Job & Office",
    Hindi: "नौकरी और दफ़्तर",
    Marathi: "नोकरी व कार्यालय",
    Tamil: "வேலை மற்றும் அலுவலகம்",
    Telugu: "ఉద్యోగం & ఆఫీసు",
    Bengali: "চাকরি ও অফিস",
    Gujarati: "નોકરી અને ઑફિસ",
  },
  travel: {
    English: "Market & Travel",
    Hindi: "यात्रा और बाज़ार",
    Marathi: "प्रवास आणि बाजार",
    Tamil: "பயணம் & கடை",
    Telugu: "ప్రయాణం & మార్కెట్",
    Bengali: "ভ্রমণ ও বাজার",
    Gujarati: "પ્રવાસ અને બજાર",
  },
  customer: {
    English: "Customer Calls",
    Hindi: "ग्राहक सेवा",
    Marathi: "ग्राहक सेवा",
    Tamil: "வாடிக்கையாளர் அழைப்பு",
    Telugu: "కస్టమర్ కాల్స్",
    Bengali: "কাস্টমার সাপোর্ট",
    Gujarati: "ગ્રાહક સેવા",
  },
  speaking: {
    English: "Free Practice",
    Hindi: "खुली बातचीत",
    Marathi: "मोकळा संवाद",
    Tamil: "இயல்பான பேச்சு",
    Telugu: "సరళమైన సంభాషణ",
    Bengali: "খোলা কথা বলা",
    Gujarati: "મનગમતી વાતચીત",
  },
};

export interface HelperLanguageOption {
  value: string;
  nativeName: string;
  englishName: string;
  shortTag: string;
}

export const HELPER_LANGUAGE_OPTIONS: HelperLanguageOption[] = [
  { value: "Hindi", nativeName: "हिन्दी", englishName: "Hindi", shortTag: "हिन्दी · Hindi" },
  { value: "Marathi", nativeName: "मराठी", englishName: "Marathi", shortTag: "मराठी · Marathi" },
  { value: "Tamil", nativeName: "தமிழ்", englishName: "Tamil", shortTag: "தமிழ் · Tamil" },
  { value: "Telugu", nativeName: "తెలుగు", englishName: "Telugu", shortTag: "తెలుగు · Telugu" },
  { value: "Bengali", nativeName: "বাংলা", englishName: "Bengali", shortTag: "বাংলা · Bengali" },
  { value: "Gujarati", nativeName: "ગુજરાતી", englishName: "Gujarati", shortTag: "ગુજરાતી · Gujarati" },
  { value: "Kannada", nativeName: "ಕನ್ನಡ", englishName: "Kannada", shortTag: "ಕನ್ನಡ · Kannada" },
  { value: "Malayalam", nativeName: "മലയാളം", englishName: "Malayalam", shortTag: "മലയാളം · Malayalam" },
  { value: "Punjabi", nativeName: "ਪੰਜਾਬੀ", englishName: "Punjabi", shortTag: "ਪੰਜਾਬੀ · Punjabi" },
  { value: "Odia", nativeName: "ଓଡ଼ିଆ", englishName: "Odia", shortTag: "ଓଡ଼ିଆ · Odia" },
  { value: "Assamese", nativeName: "অসমীয়া", englishName: "Assamese", shortTag: "অসমীয়া · Assamese" },
  { value: "Urdu", nativeName: "اردو", englishName: "Urdu", shortTag: "اردو · Urdu" },
  { value: "English", nativeName: "English", englishName: "All English", shortTag: "English" },
];

export function getHelperLanguageDisplay(lang: string): HelperLanguageOption {
  return HELPER_LANGUAGE_OPTIONS.find((o) => o.value === lang) ?? HELPER_LANGUAGE_OPTIONS[HELPER_LANGUAGE_OPTIONS.length - 1]!;
}

export function getTopicLabel(scenarioId: string, helperLang: string, fallbackEn: string): string {
  const map = TOPIC_LABELS_BY_LANG[scenarioId];
  if (!map) return fallbackEn;
  const localized = map[helperLang];
  if (!localized || helperLang === "English") return fallbackEn;
  return `${localized} · ${fallbackEn}`;
}

export function getScenarioRepliesForLanguage(
  scenarioId: string,
  defaultReplies: LocalizedReplyVariant[],
  helperLang: string,
): LocalizedReplyVariant[] {
  if (scenarioId === "intro") {
    return getIntroRepliesForLanguage(helperLang);
  }
  if (helperLang === "Hindi") {
    return defaultReplies;
  }
  // Never show unrelated Hindi script when user chose English or another Indian helper language
  return defaultReplies.map((item) => ({
    en: item.en,
    phonetic: helperLang === "English" ? "Tap Listen to hear pronunciation" : "",
    native: "",
  }));
}

export function getLevelCheckReplies(helperLang: string): LocalizedReplyVariant[] {
  if (helperLang === "Hindi") {
    return [
      { en: "I woke up at 7 and had tea.", phonetic: "आइ वोक अप एट सेवेन एंड हैड टी", native: "मैं 7 बजे उठा और चाय पी।" },
      { en: "I got ready and went to work.", phonetic: "आइ गॉट रेडी एंड वेंट टू वर्क", native: "मैं तैयार हुआ और काम पर गया।" },
      { en: "I studied for one hour in the morning.", phonetic: "आइ स्टडीड फॉर वन आवर इन द मॉर्निंग", native: "मैंने सुबह एक घंटे पढ़ाई की।" },
    ];
  }
  if (helperLang === "Marathi") {
    return [
      { en: "I woke up at 7 and had tea.", phonetic: "आय वोक अप अ‍ॅट सेव्हन अँड हॅड टी", native: "मी ७ वाजता उठलो आणि चहा घेतला." },
      { en: "I got ready and went to work.", phonetic: "आय गॉट रेडी अँड वेंट टू वर्क", native: "मी तयार झालो आणि कामावर गेलो." },
      { en: "I studied for one hour in the morning.", phonetic: "आय स्टडीड फॉर वन अवर इन द मॉर्निंग", native: "मी सकाळी एक तास अभ्यास केला." },
    ];
  }
  return [
    { en: "I woke up at 7 and had tea.", phonetic: "Tap Listen to hear how it sounds", native: "" },
    { en: "I got ready and went to work.", phonetic: "Simple past-tense daily sentence", native: "" },
    { en: "I studied for one hour in the morning.", phonetic: "Great starter reply for students", native: "" },
  ];
}

