import type { Scene, VisualLesson } from "./live-visuals";

export type LessonPicture = {
  sheet: "places" | "feelings";
  index: number;
  id: string;
  alt: string;
  hindi: string;
};
export type ReasonLink = { result: string; reason: string; sample: boolean; initial?: boolean };

type Entry = [string, RegExp, string, string, string, string, string];
// The order is the row-major order of the two local 3x3 sheets.
const feelings: Entry[] = [
  ["happy", /\b(?:happy|cheerful|joyful|delighted)\b|खुश(?:ी)?/iu, "Happy", "Feeling good about something.", "खुश", "I’m happy to see you.", "A broad smile and crinkled eyes"],
  ["sad", /\b(?:sad|sorrowful|unhappy|heartbroken)\b|उदास|दुखी/iu, "Sad", "Feeling unhappy about something.", "उदास", "I felt sad when my friend moved away.", "Downcast eyes and a tear"],
  ["angry", /\b(?:angry|anger|furious|annoyed|irritated)\b|गुस्स|नाराज़?/iu, "Angry", "Feeling upset because something seems wrong or unfair.", "गुस्से में", "I felt angry when he broke his promise.", "Furrowed brows and tightly pressed lips"],
  ["nervous", /\b(?:nervous|nervousness|anxious|worried|anxiety)\b|घबराहट|घबरा|चिंतित/iu, "Nervous", "Worried about what might happen next.", "घबराया हुआ", "I felt nervous before my interview.", "A worried man fidgets with his tie"],
  ["surprised", /\b(?:surprised|surprise|astonished|amazed|shocked)\b|हैरान|आश्चर्य/iu, "Surprised", "Reacting to something you didn’t expect.", "हैरान", "I was surprised to see my friend at the airport.", "Eyes wide open and hands on cheeks"],
  ["confused", /\b(?:confused|confusion|puzzled|perplexed)\b|उलझन|समझ नहीं आ रहा था/iu, "Confused", "Unsure what something means or what to do.", "उलझन में", "I was confused by the two different prices.", "A raised eyebrow and an open palm"],
  ["excited", /\b(?:excited|excitement|thrilled|overjoyed)\b|उत्साहित|रोमांचित/iu, "Excited", "Very happy and eager about something.", "उत्साहित", "I’m excited about starting my new job.", "A joyful smile and both fists raised"],
  ["tired", /\b(?:tired|exhausted|sleepy|worn out|fatigued)\b|थकान|थका हुआ|थकी हुई/iu, "Exhausted", "So tired that you have very little energy left.", "बहुत थका हुआ", "I was exhausted after the long journey.", "A man yawning with his head resting on his hand"],
  ["relieved", /\b(?:relieved|relief|at ease)\b|राहत|सुकून/iu, "Relieved", "No longer worried after a problem has passed.", "राहत महसूस करना", "I felt relieved when I found my keys.", "A gentle sigh and a hand resting on the heart"],
];
const places: Entry[] = [
  ["interview", /\b(?:(?:job |campus |mock )?interview(?:s|er|ing)?|applying for a job)\b|इंटरव्यू|साक्षात्कार/iu, "Job interview", "An employer asks a candidate about their skills and experience.", "नौकरी के लिए साक्षात्कार", "I have a job interview tomorrow.", "An interviewer talking to a job candidate"],
  ["cafe", /\b(?:cafe|coffee shop|barista|coffee|cappuccino|latte|espresso)\b|café|कॉफी|कैफ़े/iu, "Ordering coffee", "Use “Could I have …?” to order politely.", "कैफ़े में ऑर्डर देना", "Could I have a coffee, please?", "A customer orders coffee at a café counter"],
  ["traffic", /\b(?:traffic(?: jam)?|gridlock|congested road)\b|ट्रैफिक|ट्रैफ़िक|जाम में/iu, "Heavy traffic", "So many vehicles are on the road that they move slowly.", "सड़क पर बहुत भीड़", "I was late because I got stuck in traffic.", "Cars and auto rickshaws stuck in traffic"],
  ["market", /\b(?:(?:vegetable|fruit|local|street|busy) market|(?:at|to|in|the|a) (?:the )?market|greengrocer|groceries|buy(?:ing)? (?:some )?(?:vegetables|tomatoes))\b|सब्ज़?ी|बाज़?ार/iu, "At the market", "Ask how much something costs before you buy it.", "बाज़ार में खरीदारी", "How much are these tomatoes?", "A shopper choosing tomatoes at a market stall"],
  ["station", /\b(?:train station|railway (?:station|platform)|platform (?:number |no\.? )?\d+|(?:catch|board|wait(?:ing)? for|missed) (?:the |my |a )?train|at the station)\b|रेलवे स्टेशन|रेलगाड़ी/iu, "At the station", "A platform is where you wait for a train.", "रेलवे स्टेशन पर", "Which platform does my train leave from?", "A passenger beside a train on the platform"],
  ["classroom", /\b(?:classroom|in class|teaching a class|blackboard|whiteboard|class presentation)\b|कक्षा/iu,"In the classroom","A student can ask the teacher to explain a point again.","कक्षा में","Could you explain that again, please?","A teacher pointing to a whiteboard in class"],
  ["doctor", /\b(?:clinic|doctor(?:’s|'s)?|medical checkup|blood pressure)\b|डॉक्टर|चिकित्सक/iu,"At the clinic","Tell the doctor how you feel and when it started.","डॉक्टर के पास","I’ve had a cough since Monday.","A doctor checking a patient’s blood pressure"],
  ["directions", /\b(?:asking (?:for )?directions|ask (?:for )?directions|give directions|which way|how (?:do|can) i get to|turn (?:left|right)|go straight|find my way)\b|रास्ता पूछ/iu,"Asking for directions","Ask someone how to get to a place.","रास्ता पूछना","Excuse me, which way is the station?","A local pointing down the street for a visitor holding a map"],
  ["meeting", /\b(?:team meeting|in a meeting|in the meeting|office meeting|project meeting|client meeting|have a meeting|brainstorming|team discussion|business meeting|meeting at work)\b|मीटिंग|बैठक/iu,"In a meeting","Invite colleagues to share their views.","टीम की बैठक","What do you think of this plan?","Colleagues discussing a project together"],
];
const clean = (s: string) => s.trim().replace(/^[“"‘']|[”"’']$/g, "").replace(/\s+/g, " ").trim();
const strip = (s: string) => clean(s).replace(/[.,!?।]+$/, "").trim();
const cap = (s: string) => s ? s[0]!.toUpperCase()+s.slice(1) : s;
const mediaCue = /\b(?:gifs?|animations?|pictures?|photos?|pics?|images?|visuals?|animate|show|illustrat\w*|role[- ]?play|define|meaning|means?|explain|what is)\b|मतलब|चित्र|फोटो|तस्वीर|दिखा|अर्थ|समझा/iu;
const meta = /^(?:could you (?:say|repeat|finish|spell)|i missed the end|i (?:didn.t catch|couldn.t hear)|please (?:say|repeat|finish)|which (?:word|sentence)|आखिरी बात साफ़ नहीं|कृपया वह अंग्रेज़ी वाक्य फिर|आवाज़ साफ़ नहीं)/iu;
export function clarification(text: string) {
  return meta.test(text.trim()) || /\b(?:say that again|what do you mean by that|finish that thought|what you mean by)\b/i.test(text);
}

export function findPicture(source: string) {
  const text = source.replace(/\s+(?:rather than|instead of|not a picture of)\s+.*/i, "");
  if (/\b(?:stock market|market share|web traffic|network traffic|interviewed a celebrity|coffee table|coffee machine)\b/i.test(text)) return;
  for (const [sheet, entries] of [["feelings",feelings],["places",places]] as const) {
    const hits = entries.map(([id, pattern, title, meaning, hindi, example, alt],index) => {
      const m = pattern.exec(text);
      if (!m || /(?:\b(?:not|isn.t|wasn.t|never|no longer|don.t feel|didn.t feel|isn.t feeling|not feeling|not a|no|without)\s+(?:very |really |so )?|बिना )$/i.test(text.slice(0,m.index)) || /^\s*(?:नहीं|मत दिखा)/u.test(text.slice(m.index + m[0].length))) return;
      const picture: LessonPicture = { sheet, index, id, alt, hindi };
      return { picture, title, meaning, example, token: m[0], at:m.index };
    }).filter(x => !!x);
    if (hits.length) return hits.sort((a,b) => a.at-b.at)[0];
  }
  return undefined;
}

function exampleIn(text: string, token: string) {
  const line = text.split(/(?<=[.!?।])\s+/).find(part => part.toLowerCase().includes(token.toLowerCase()) && (!part.endsWith("?") || /(?:^|say[,: ]+|saying[,: ]+)(?:could i|can i|how much|which platform|excuse me|which way|how do i)\b/i.test(part)));
  if (!line) return;
  const actual = clean(line.replace(/^.*?(?:try saying|for example|you (?:can|could) say|say this|we say|कहिए|बोलिए|जैसे)[,: ]+/iu, ""));
  if (actual.length<8 || actual.length>175 || !actual.toLowerCase().includes(token.toLowerCase()) || mediaCue.test(actual)
    || /^(?:imagine|what|how|why|suppose|do you|tell me|try to|instead of|ask|use the|did you|if you|which|picture this|let.s)\b/i.test(actual)) return;
  return actual;
}

function asPicture(hit: NonNullable<ReturnType<typeof findPicture>>, source: string): VisualLesson {
  let { title, meaning, example, picture, token } = hit;
  const exact = token.toLowerCase();
  if (picture.sheet==="feelings" && /^[a-z ]+$/i.test(exact) && exact !== title.toLowerCase()) {
    const variants: Record<string, [string,string,string]> = {
      tired:["Needing rest after mental or physical effort.","I’m tired after work.","थका हुआ"],
      sleepy:["Ready to fall asleep.","I feel sleepy after lunch.","नींद आ रही है"],
      worried:["Thinking something might go wrong.","I’m worried about the test.","चिंतित"],
      anxious:["Uneasy about what might happen.","I feel anxious before an exam.","चिंतित"],
      furious:["Extremely angry.","I was furious when they lost my bag.","बहुत गुस्से में"],
      puzzled:["Unsure how to make sense of something.","I was puzzled by his reply.","उलझन में"],
      thrilled:["Extremely excited and happy.","I was thrilled to get the job.","बहुत उत्साहित"],
      delighted:["Very pleased.","I was delighted to see her.","बहुत खुश"],
      nervousness:["The feeling of being worried before something important.","I took a breath to calm my nervousness.","घबराहट"],
      anxiety:["A feeling of worry or unease.","I felt some anxiety before the exam.","चिंता"],
      astonished:["Very surprised by something unexpected.","I was astonished by the result.","हैरान"],
      amazed:["Very surprised, often in a good way.","I was amazed by her performance.","चकित"],
      shocked:["Very surprised by upsetting news.","I was shocked to hear about the accident.","स्तब्ध"],
      surprise:["A feeling caused by something unexpected.","I gasped in surprise.","हैरानी"],
      confusion:["A feeling of not knowing what something means.","The last-minute change caused confusion.","उलझन"],
      perplexed:["Confused by something difficult to understand.","I was perplexed by his answer.","उलझन में"],
      excitement:["An eager, happy feeling.","She jumped with excitement.","उत्साह"],
      overjoyed:["Extremely happy.","I was overjoyed when I got the job.","बेहद खुश"],
      cheerful:["In a good mood.","She sounded cheerful on the phone.","प्रसन्न"],
      joyful:["Feeling great happiness.","It was a joyful moment.","आनंद से भरा"],
      unhappy:["Sad or dissatisfied.","She was unhappy with the result.","दुखी"],
      heartbroken:["Deeply sad after a loss.","He was heartbroken when his dog died.","बहुत दुखी"],
      sorrowful:["Feeling or showing deep sadness.","She looked sorrowful as we said goodbye.","दुखी"],
      annoyed:["A little angry.","I was annoyed by the constant noise.","नाराज़"],
      irritated:["Annoyed by something that keeps bothering you.","I felt irritated by the interruptions.","चिढ़ा हुआ"],
      fatigued:["Very tired after effort.","I was fatigued after the long shift.","थका हुआ"],
      "worn out":["Very tired.","I felt worn out after work.","बहुत थका हुआ"],
      "at ease":["Relaxed and comfortable.","The friendly welcome made me feel at ease.","सहज"],
      relief:["The feeling when a worry ends.","What a relief to find my phone!","राहत"],
      anger:["A strong feeling of being upset.","I took a breath to calm my anger.","गुस्सा"],
    };
    const variant = variants[exact];
    if (variant) { title=cap(exact); meaning=variant[0]; example=variant[1]; picture={...picture,hindi:variant[2]}; }
  }
  const heard = exampleIn(source,token);
  return { title, meaning, example:heard ?? example, preferPhoto:/\b(?:picture|photo|image|pic)s?\b|चित्र|तस्वीर|फ़?ोटो/iu.test(source) || picture.sheet==="places", scene: picture.sheet==="feelings"?"emotion":"definition", picture };
}

export function pictureRequest(student: string): VisualLesson | undefined {
  if (!mediaCue.test(student) || /\b(?:instead of|rather than)\b.+(?:instead of|rather than)/i.test(student)) return;
  const hit = findPicture(student);
  if (!hit) return;
  // A term in an example is not necessarily the term being defined.
  const subject = student.match(/\bwhat does ["“]?(.+?)["”]? mean\b/i)?.[1];
  if (subject && !subject.toLowerCase().includes(hit.token.toLowerCase())) return;
  if (/\b(?:what does|meaning of|define|what is)\b/i.test(student) && hit.picture.sheet === "places") return;
  return asPicture(hit, student);
}

function clause(line: string) {
  const value=strip(line.replace(/^.*?(?:try saying|for example|you (?:can|could) say|try this|you said|कहिए|बोलिए|जैसे)[,: ]+/iu,""));
  return /^(?:i\b|i['’](?:m|ve|d|ll)\b|we\b|he\b|she\b|they\b|it\b|my |our |the |a |you (?:can|are|were|have|had|will|like|enjoy) |[A-Z][a-z]+ (?:is|was|went|came|has|had|felt) )/i.test(value)
    && value.length>4 && value.length<=155 && !/^(?:I (?:don.t understand|didn.t get|want a (?:gif|picture))|you (?:can|could) say)\b/i.test(value) ? value : "";
}

function linked(result: string, reason: string, sample: boolean, initial = false, original?: string): VisualLesson {
  const src = reason+" "+result;
  const scene: Scene = /\bmiss(?:ed)? (?:my |the |a )?bus\b/i.test(src) ? "bus" : /\b(?:rain(?:ing|ed|y)?|pouring|downpour)\b/i.test(src) ? "rain"
    : /\b(?:studied|worked) (?:all night|late)|midnight oil/i.test(src) ? "night" : "definition";
  const photo = scene==="definition" ? findPicture(reason)?.picture ?? findPicture(result)?.picture : undefined;
  const example=original ?? result+" because "+(reason ? reason+"." : "…");
  return { title:"Because", scene, meaning:"Use because to give a reason.", example,
    link:{ result, reason, sample, initial }, picture: photo };
}

export function reasonLesson(text: string): VisualLesson | undefined {
  for(const raw of text.split(/(?<=[.!?।])\s+/)) {
    if (!/\bbecause\b(?!\s+of\b)/i.test(raw)) continue;
    const sentence = clean(raw.replace(/^.*?(?:try saying|for example|you (?:can|could) say|try this|you said|कहिए|बोलिए|जैसे)[,: ]+/iu,""));
    const m=strip(sentence).match(/^because (.+?),\s*(.+)$/i);
    if (m && clause(m[2]!)) return linked(clause(m[2]!),m[1]!,false,true,sentence);
    const n=strip(sentence).match(/^(.+?)\s+because\s+(.{3,})$/i);
    const result = n && clause(n[1]!);
    if (n && result && !/^(?:means|is a|is used|is the|to show|to give|it links)\b/i.test(n[2]!)) return linked(result,n[2]!,false,false,sentence);
  }
  return undefined;
}

export function addReason(line: string): VisualLesson {
  const actual=reasonLesson(line);
  if (actual) return actual;
  const result=clause(line.split(/(?<=[.!?])\s+/).at(-1) ?? "");
  if (!result || /\bbecause\b/i.test(result)) return linked("I was late","I missed the bus",true);
  const samples: [RegExp,string][] = [
    [/\b(?:I was late|I arrived late|I got (?:there|home) late)\b/i,"I missed the bus"],
    [/\bI (?:stayed|was) (?:at )?home\b/i,"it was raining"],
    [/\bI (?:am |want to |like |enjoy |have been |need to )?(?:learn|practis|practic|study|improv)\w* (?:my )?(?:spoken )?english/i,"I have a job interview next week"],
    [/\bI (?:like|love|enjoy) (?:playing )?(?:cricket|football|badminton)\b/i,"I get to play with my friends"],
    [/\bI (?:feel|am|felt|was) (?:nervous|anxious|worried)\b/i,"I have an interview today"],
    [/\bI (?:feel|am|felt|was) (?:happy|excited)\b/i,"I got the job"],
    [/\bI (?:feel|am|felt|was) (?:exhausted|tired)\b/i,"I worked late"],
    [/\bI (?:like|love|enjoy) (?:music|reading|dancing|singing|travelling)/i,"it helps me relax"],
    [/\bI (?:want|need) (?:a|this|the) job\b/i,"I want to support my family"],
    [/\bI (?:go|went) to (?:the )?market/i,"I needed some vegetables"],
  ];
  return linked(cap(result), samples.find(([pattern])=>pattern.test(result))?.[1] ?? "",true);
}

export function focusLesson(reply: string, student: string): VisualLesson | undefined {
  if(clarification(reply)) return;
  const teachingReason = /(?:\b(?:add(?:ing)?|give|giving|include|explain) (?:a |your |the )?reason\b|\b(?:use|with|using|means|say|add) ["“‘']?because\b|\bbecause (?:means|gives|shows|tells|introduces)|वजह (?:बत|जोड़)|कारण बत)/iu;
  if (!/\b(?:instead of|means|refers to)\b/i.test(reply)) {
    const heard = reasonLesson(reply);
    if(heard) return heard;
  }
  if (teachingReason.test(reply) || /\b(?:explain because|what does because mean|meaning of because)\b/i.test(student)) return addReason(student);
  const own = reasonLesson(student);
  if(own && !mediaCue.test(student) && !/\b(?:means|instead of|try saying)\b/i.test(reply)) return own;
  if (/\binstead of\b/i.test(reply)) return;
  const given = findPicture(reply);
  const studentPic = findPicture(student);
  if (given && studentPic && given.picture.id===studentPic.picture.id && exampleIn(student,studentPic.token)
      && !/\b(?:instead of|means|refers to|try saying|you (?:can|could) say|for example)\b/i.test(reply)) return asPicture(studentPic,student);
  if (given && !/^(?:what |why |when |how |could you |do you |are you |did you )/i.test(reply) && !/\b(?:means|refers to)\b/i.test(reply))
    return asPicture(given,reply);
  if (studentPic && !/\b(?:means|refers to|instead of)\b/i.test(reply) && !/\?$/.test(student.trim())
    && (studentPic.picture.sheet==="feelings" || /\b(?:at|in|interview|traffic|order|directions|bought|waiting)\b/i.test(student) || /घबरा|गुस्स|बाज़?ार|इंटरव्यू/u.test(student))) return asPicture(studentPic, student);
  return undefined;
}
