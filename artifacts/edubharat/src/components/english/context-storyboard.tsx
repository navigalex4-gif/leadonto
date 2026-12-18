import { useEffect, useId, useState } from "react";
import type { VisualLesson } from "@/lib/live-visuals";

const SETTINGS = ["home","office","cafe","street","classroom","shop","station","nature","community"] as const;
const ACTIONS = ["talk","listen","offer","receive","walk","notice","ignore","compare","think","write","wait","celebrate","separate","connect","practice"] as const;
const PROPS = ["phone","book","document","cup","money","clock","laptop","bag","parcel","umbrella","barrier","key","none"] as const;
type Setting = typeof SETTINGS[number]; type Action = typeof ACTIONS[number]; type Prop = typeof PROPS[number];
type Frame = { action: Action; prop: Prop; caption: string };
type Plan = { setting: Setting; frames: Frame[] };
const cache = new Map<string, Plan>();
const BASE = (import.meta.env.BASE_URL ?? "/").replace(/\/$/, "");

// Direction matters for language contrasts. Keep these demonstrations deterministic.
const comparisons: Record<string, Plan> = {
  "Yes, please": { setting: "cafe", frames: [
    { action: "offer", prop: "cup", caption: "Would you like some tea?" },
    { action: "receive", prop: "cup", caption: "Yes, please. I’d love some tea." },
  ] },
  "No, thank you": { setting: "cafe", frames: [
    { action: "offer", prop: "cup", caption: "Would you like some more tea?" },
    { action: "talk", prop: "none", caption: "No, thank you." },
  ] },
  "reliable": { setting: "office", frames: [
    { action: "talk", prop: "clock", caption: "Anita promises to send the report by noon." },
    { action: "write", prop: "laptop", caption: "At 11:45 she sends it, just as she promised." },
    { action: "receive", prop: "document", caption: "Her team can count on her. Anita is reliable." },
  ] },
  "opportunity": { setting: "office", frames: [
    { action: "notice", prop: "document", caption: "An internship opens at a design studio." },
    { action: "write", prop: "laptop", caption: "I apply. It’s an opportunity to learn from designers." },
  ] },
  "confident": { setting: "classroom", frames: [
    { action: "practice", prop: "document", caption: "Riya practises her speech with notes." },
    { action: "talk", prop: "none", caption: "Now she feels confident enough to speak without them." },
  ] },
  "Meticulous": { setting: "office", frames: [
    { action: "write", prop: "document", caption: "Ravi checks each name and number on the form." },
    { action: "notice", prop: "document", caption: "He spots one wrong digit. He’s meticulous about details." },
  ] },
  "Under the weather": { setting: "home", frames: [
    { action: "wait", prop: "cup", caption: "I have a sore throat and feel a little ill." },
    { action: "talk", prop: "phone", caption: "I call work. “I’m under the weather today.”" },
  ] },
  "A piece of cake": { setting: "classroom", frames: [
    { action: "write", prop: "document", caption: "I solve every question in five minutes." },
    { action: "celebrate", prop: "document", caption: "The test was a piece of cake. It was easy!" },
  ] },
  "Call it a day": { setting: "office", frames: [
    { action: "write", prop: "laptop", caption: "We finish the last report." },
    { action: "walk", prop: "bag", caption: "Let’s call it a day and go home." },
  ] },
  "Borrow or lend": { setting: "classroom", frames: [
    { action: "offer", prop: "book", caption: "Asha lends her book to Ravi. It goes from Asha to Ravi." },
    { action: "receive", prop: "book", caption: "Ravi borrows the book from Asha. He’ll return it tomorrow." },
  ] },
  "On time or in time": { setting: "station", frames: [
    { action: "walk", prop: "bag", caption: "It’s 8:58. You reach the platform in time to board." },
    { action: "notice", prop: "clock", caption: "It’s 9:00. The train leaves on time, exactly as scheduled." },
  ] },
};

function fallback(lesson: VisualLesson): Plan {
  const text = [lesson.title, lesson.meaning, lesson.example].join(" ").toLowerCase();
  const setting: Setting = /\b(caste|discriminat\w*|community|social group|equal access)\b/.test(text) ? "community"
    : /\b(restaurant|cafe|coffee|menu|waiter|meal)\b/.test(text) ? "cafe"
    : /\b(interview|office|report|meeting|manager|professional|client|workplace|colleague|email)\b/.test(text) ? "office"
    : /\b(train|station|bus|airport|ticket|commut\w*)\b/.test(text) ? "station"
    : /\b(shop|store|cash|purchase|customer|price)\b/.test(text) ? "shop"
    : /\b(class|school|teacher|lesson|learn|study|exam)\b/.test(text) ? "classroom"
    : /\b(forest|mountain|garden|lake|outdoor|park)\b/.test(text) ? "nature"
    : /\b(road|street|walk|traffic)\b/.test(text) ? "street" : "home";
  const prop: Prop = /\b(caste|discriminat\w*|exclu\w*|barrier)\b/.test(text) ? "barrier" : /\b(phone|call|ringing|message)\b/.test(text) ? "phone" : /\b(book|read|study)\b/.test(text) ? "book" : /\b(coffee|tea|drink)\b/.test(text) ? "cup" : /\b(report|document|letter|email|resume|interview)\b/.test(text) ? "document" : /\b(time|late|wait|deadline)\b/.test(text) ? "clock" : /\b(pay|money|price|cost)\b/.test(text) ? "money" : /\b(laptop|computer|online)\b/.test(text) ? "laptop" : /\b(parcel|deliver|package)\b/.test(text) ? "parcel" : /\b(rain|umbrella)\b/.test(text) ? "umbrella" : /\b(bag|travel|journey)\b/.test(text) ? "bag" : "none";
  const actions: Action[] = prop === "barrier" ? ["walk","separate"] : /\b(oblivious|unaware|ignore|distract)\b/.test(text) ? ["ignore","notice"] : /\b(compare|choice|rather|option|difference)\b/.test(text) ? ["think","compare"] : /\b(give|offer|request|deliver|borrow|lend|buy|sell)\b/.test(text) ? ["offer","receive"] : /\b(wait|delay|late|deadline)\b/.test(text) ? ["wait","notice"] : /\b(write|grammar|correct|edit|spell)\b/.test(text) ? ["write","practice"] : /\b(success|achieve|celebrate|congratulat\w*)\b/.test(text) ? ["practice","celebrate"] : /\b(travel|walk|arrive|leave|commute)\b/.test(text) ? ["walk","notice"] : ["think","talk"];
  const lines = lesson.meaning.replace(/^(?:picture this|imagine this)[.!:]\s+/i, "").split(/(?<=[.!?।])\s+/);
  const first = lines[0] || lesson.title;
  const next = lesson.example && lesson.example !== first ? lesson.example : lines[1];
  const captions = [first, next || (lesson.context ? "Say the same idea in your own words." : "Can you use “" + lesson.title + "” in a sentence?")];
  return { setting, frames: actions.map((action, i) => {
    const line = captions[i]!;
    return { action, prop, caption: line.length > 130 ? line.slice(0, 127).replace(/\s+\S*$/, "") + "…" : line };
  }) };
}

function parsePlan(value: unknown): Plan | null {
  if (!value || typeof value !== "object") return null;
  const x = value as { setting?: Setting; frames?: Frame[] };
  if (!x.setting || !SETTINGS.includes(x.setting) || !Array.isArray(x.frames) || x.frames.length < 2 || x.frames.length > 3) return null;
  if (!x.frames.every(f => f && ACTIONS.includes(f.action) && PROPS.includes(f.prop) && typeof f.caption==="string" && f.caption.trim().length>0 && f.caption.length<=130)) return null;
  return {setting:x.setting,frames:x.frames.map(f=>({action:f.action,prop:f.prop,caption:f.caption}))};
}

function Actor({x,y,coat,flip=false,action}:{x:number;y:number;coat:string;flip?:boolean;action:Action}) {
  const hand = action==="offer" || action==="receive" ? "M7-38q13 5 22-6" : action==="think" ? "M7-38q14-5 9-15" : action==="celebrate" ? "M7-38l14-24" : action==="write" ? "M7-38l17 12" : "M7-38q12 10 18-1";
  return <g transform={"translate("+x+" "+y+")"}>
    <g transform={flip?"scale(-1 1)":undefined}>
      <ellipse cy="3" rx="17" ry="4" fill="#24364b" opacity=".16"/>
      <path d="M-7-23L-10 0h7m9-23L10 0h7" fill="none" stroke="#29354a" strokeWidth="6" strokeLinecap="round"/>
      <path d="M-12-22L-11-39q11-10 22 0l2 17Z" fill={coat}/>
      <path d="M-9-37l-10 13" stroke={coat} strokeWidth="6" strokeLinecap="round"/>
      <path className={["talk", "offer", "practice", "write", "celebrate"].includes(action) ? "lv-actor-arm" : undefined} d={hand} stroke={coat} strokeWidth="6" fill="none" strokeLinecap="round"/>
      <g className="lv-actor-head">
      <circle cy="-54" r="12" fill="#b97550"/>
      <path d="M-12-53q-5-20 16-15 11 1 11 13L3-60-3-54Z" fill="#262d3b"/>
      <circle cx="5" cy="-54" r="1.5" fill="#252c3a"/>
      <path d={action==="think"?"M2-48h6":"M2-49q3 3 6 0"} stroke="#5d3028" strokeWidth="1.5" fill="none"/>
      </g>
    </g>
  </g>;
}

function ObjectArt({kind,x,y}:{kind:Prop;x:number;y:number}) {
  return <g transform={"translate("+x+" "+y+")"} strokeLinecap="round" strokeLinejoin="round">
    {kind==="phone"&&<><rect x="-9" y="-14" width="18" height="28" rx="4" fill="#283d5c"/><rect x="-6" y="-10" width="12" height="18" rx="2" fill="#91e4e6"/><circle cy="11" r="1.5" fill="white"/></>}
    {kind==="book"&&<><path d="M-20-10q10-4 20 3 10-7 20-3v24q-10-4-20 2-10-6-20-2Z" fill="#fff5cf" stroke="#b5804e" strokeWidth="2"/><path d="M0-7v23M-15-3l10 2m10-2 10-2M-15 4l10 2m10-2 10-2" stroke="#b5804e" strokeWidth="1.5"/></>}
    {kind==="document"&&<><rect x="-13" y="-17" width="26" height="34" rx="3" fill="#fff" stroke="#a5bacb"/><path d="M-8-9H8M-8-3H8M-8 3H4M-8 9H6" stroke="#6889a5" strokeWidth="2"/></>}
    {kind==="cup"&&<><rect x="-12" y="-7" width="22" height="20" rx="5" fill="#e8a33f"/><path d="M10-4q17-2 7 10h-7" fill="none" stroke="#e8a33f" strokeWidth="4"/><path d="M-5-11q-5-6 0-11m8 11q-5-6 0-11" stroke="#fff" fill="none" strokeWidth="2"/></>}
    {kind==="money"&&<><rect x="-20" y="-11" width="40" height="22" rx="4" fill="#a8dca8" stroke="#4f9569" strokeWidth="2"/><circle r="7" fill="#edf9dd"/><path d="M-4-5h9m-9 4h9m-7-4q6 0 2 6l5 5" stroke="#407c54" fill="none" strokeWidth="1.6"/></>}
    {kind==="clock"&&<><circle r="18" fill="#fff7df" stroke="#d09b50" strokeWidth="3"/><path d="M0-12V0h-10" fill="none" stroke="#37485a" strokeWidth="3"/><circle r="2" fill="#37485a"/></>}
    {kind==="laptop"&&<><rect x="-19" y="-14" width="38" height="25" rx="3" fill="#344968"/><rect x="-15" y="-10" width="30" height="17" fill="#9bd4d5"/><path d="M-24 14h48l-5 5h-38Z" fill="#8197b0"/></>}
    {kind==="bag"&&<><rect x="-14" y="-10" width="28" height="30" rx="6" fill="#d88b52"/><path d="M-6-10q0-12 12 0" stroke="#995d45" strokeWidth="4" fill="none"/><rect x="-9" y="3" width="18" height="12" rx="3" fill="#f4bf76"/></>}
    {kind==="parcel"&&<><rect x="-17" y="-14" width="34" height="29" rx="3" fill="#dca86f"/><path d="M0-14V15" stroke="#fff0bf" strokeWidth="7"/><path d="M-17-3H17" stroke="#b98557"/></>}
    {kind==="umbrella"&&<><path d="M-22 0q22-34 44 0q-8-5-15 0-7-5-14 0-7-5-15 0Z" fill="#e46355"/><path d="M0-18V16q0 8 7 5" stroke="#35485f" strokeWidth="2" fill="none"/></>}
    {kind==="barrier"&&<><path d="M-5-32H5V29H-5Z" fill="#8a98a9"/><rect x="-32" y="-23" width="64" height="10" rx="3" fill="#eebc65"/><path d="M-26-14l10-9m4 9 10-9m4 9 10-9m4 9 10-9" stroke="#cf7052" strokeWidth="3"/></>}
    {kind==="key"&&<><circle cx="-9" r="8" fill="none" stroke="#e6b14f" strokeWidth="5"/><path d="M-1 0H20v7m-7-7v5" stroke="#e6b14f" strokeWidth="4" fill="none"/></>}
  </g>;
}

function Backdrop({setting,id}:{setting:Setting;id:string}) {
  const outdoor = ["street","station","nature","community"].includes(setting);
  return <>
    <defs><linearGradient id={id} x2="0" y2="1"><stop stopColor={outdoor?"#bce5f3":"#f2e6d8"}/><stop offset="1" stopColor={outdoor?"#f6e4b7":"#f9f5e8"}/></linearGradient></defs>
    <rect width="320" height="180" fill={"url(#"+id+")"}/>
    {outdoor?<><circle cx="265" cy="30" r="19" fill="#fff2b4"/><path d="M0 99Q45 39 106 88T220 83T320 75V180H0Z" fill="#8fb8a8"/><path d="M0 116Q90 96 165 118T320 110V180H0Z" fill="#558a7b"/>
      {setting!=="nature"&&[15,57,106,214,265].map((x,i)=><g key={x}><rect x={x} y={47+(i%2)*13} width="41" height="65" rx="2" fill={i%2?"#7e9bb3":"#b2a6a1"}/>{[0,1,2,3].map(j=><rect key={j} x={x+7+j%2*16} y={56+(i%2)*13+Math.floor(j/2)*16} width="9" height="9" fill="#e1ecdf"/>)}</g>)}
      <path d="M0 133H320V180H0Z" fill={setting==="nature"?"#b9c891":"#b5b9bf"}/>{setting==="station"&&<><path d="M0 153H320M0 170H320" stroke="#68788b" strokeWidth="3"/><rect x="122" y="65" width="76" height="20" rx="5" fill="#315d78"/><text x="160" y="79" textAnchor="middle" fontSize="9" fill="white">STATION</text></>}
      {setting==="community"&&<><path d="M130 112V58h60v54" fill="#ecdebc" stroke="#8da5a5" strokeWidth="2"/><path d="M123 59l37-25 37 25Z" fill="#9f6b56"/></>}
    </>:<>
      <rect x="24" y="18" width="76" height="66" rx="5" fill="#fff"/><rect x="29" y="23" width="66" height="56" fill="#b2dce4"/><path d="M62 23V79M29 51H95" stroke="#fff" strokeWidth="4"/><path d="M0 130H320V180H0Z" fill="#d1b99f"/>
      {setting==="office"&&<><rect x="208" y="29" width="84" height="53" rx="5" fill="#647d94"/><rect x="213" y="34" width="74" height="43" fill="#c2e6e2"/><path d="M222 65l15-15 15 8 23-17" stroke="#4f9d83" fill="none" strokeWidth="4"/><rect x="207" y="110" width="88" height="7" fill="#9a775f"/></>}
      {setting==="classroom"&&<><rect x="155" y="17" width="139" height="70" rx="5" fill="#38675f"/><path d="M173 35h101m-101 13h68m-68 13h92" stroke="#b9d5c7" strokeWidth="3"/></>}
      {(setting==="shop"||setting==="cafe")&&<><rect x="183" y="20" width="112" height="72" rx="4" fill="#c68e6b"/>{[0,1,2,3,4].map(i=><g key={i}><rect x={191+i*20} y="31" width="13" height="20" rx="3" fill={i%2?"#f8d177":"#8fc7af"}/><rect x={191+i*20} y="61" width="13" height="20" rx="3" fill={i%2?"#c0d8e4":"#e49a80"}/></g>)}<rect x="182" y="51" width="113" height="5" fill="#8c624f"/></>}
      {setting==="home"&&<><rect x="224" y="25" width="68" height="57" rx="4" fill="#ad8b71"/><rect x="229" y="30" width="58" height="47" fill="#f8ebcd"/><path d="M232 68l16-23 14 15 12-12 10 20" fill="#8ab8a0"/><circle cx="273" cy="40" r="5" fill="#e7b65e"/></>}
    </>}
  </>;
}

export function ContextStoryboard({lesson,playing}:{lesson:VisualLesson;playing:boolean}) {
  const id=useId().replace(/[^a-zA-Z0-9]/g,"");
  const source=[lesson.title,lesson.meaning,lesson.example].join("\n").slice(0,1800);
  const [resolved,setResolved]=useState<{source:string;plan:Plan}|null>(null);
  const [step,setStep]=useState(0);
  const planned=resolved?.source===source?resolved.plan:cache.get(source);
  const comparison = Object.hasOwn(comparisons, lesson.title)
    ? comparisons[lesson.title]
    : lesson.contrast
      ? {
          setting: "classroom" as const,
          frames: [
            { action: "think" as const, prop: "document" as const, caption: `Common slip to avoid: "${lesson.contrast.avoid}"` },
            { action: "celebrate" as const, prop: "key" as const, caption: `Natural English: "${lesson.contrast.say}"` },
          ],
        }
      : undefined;
  const localPlan = comparison ?? planned ?? fallback(lesson);
  const plan = localPlan;
  const isGenericFallback = !comparison && !planned;
  useEffect(()=>{
    if (!playing || comparison || cache.has(source) || !isGenericFallback) return;
    const ctrl=new AbortController();
    const timer=window.setTimeout(()=>ctrl.abort(),3200);
    const debounce=window.setTimeout(()=>{ void fetch(BASE+"/api/ai/visual-plan",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({content:source}),signal:ctrl.signal})
      .then(async res=>res.ok?parsePlan(await res.json()):null)
      .then(result=>{if(!result||ctrl.signal.aborted)return; if(cache.size>=40){const first=cache.keys().next().value;if(first)cache.delete(first);}cache.set(source,result);setResolved({source,plan:result});setStep(0);})
      .catch(()=>{}).finally(()=>clearTimeout(timer)); },200);
    return ()=>{clearTimeout(debounce);clearTimeout(timer);ctrl.abort();};
  },[source,playing,comparison,isGenericFallback]);
  useEffect(()=>{if(!playing)return;const t=window.setInterval(()=>setStep(n=>(n+1)%plan.frames.length),Math.max(2700, Math.min(7500, (plan.frames[step]?.caption.length ?? 0) * 64)));return ()=>clearInterval(t);},[playing,plan.frames.length,source,step,planned]);
  const frame=plan.frames[step%plan.frames.length]!;
  const action=frame.action;
  const left=action==="walk"?135:action==="separate"?69:89;
  const right=action==="separate"?252:action==="connect"?192:232;
  const showBubble=["talk","listen","practice","offer","receive"].includes(action);
  const ox=frame.prop==="barrier"?160:action==="offer"?124:action==="receive"?198:action==="ignore"?251:160;
  return <div className="lv-story bg-[#f5f8f4]" data-playing={playing}>
    <svg viewBox="0 0 320 180" role="img" aria-label={"Illustrated example: "+lesson.title} className="block aspect-video w-full" xmlns="http://www.w3.org/2000/svg">
      <Backdrop setting={plan.setting} id={id}/>
      <g style={{transform:"translateX("+left+"px)",transition:playing?"transform 700ms ease":"none"}}><Actor x={0} y={148} coat="#df775a" action={action}/></g>
      <g style={{transform:"translateX("+right+"px)",transition:playing?"transform 700ms ease":"none"}}><Actor x={0} y={148} coat="#277e82" action={action==="ignore"?"notice":action==="talk"?"listen":action==="offer"?"receive":action==="receive"?"offer":action} flip/></g>
      {showBubble&&<g transform={action==="receive"?"translate(140 0)":undefined}><g className="lv-speaking"><rect x="57" y="34" width="77" height="31" rx="15" fill="#fff"/><path d="M90 64l7 10 6-10" fill="#fff"/>{[76,94,112].map((x,i)=><circle key={x} cx={x} cy="49" r="4" fill={i===step?"#e17a59":"#87b5b3"}/>)}</g></g>}
      {action==="think"&&<g className="lv-thought" fill="#fff"><circle cx="112" cy="73" r="4"/><circle cx="119" cy="63" r="7"/><ellipse cx="143" cy="42" rx="28" ry="19"/><text x="143" y="50" textAnchor="middle" fontSize="23" fontWeight="bold" fill="#64849a">?</text></g>}
      {action==="compare"&&<><rect x="130" y="47" width="22" height="22" rx="4" fill="#e7a369"/><rect x="171" y="47" width="22" height="22" rx="4" fill="#7bb7a9"/><path d="M158 40v39" stroke="#506d83" strokeWidth="2" strokeDasharray="4 3"/></>}
      {action==="celebrate"&&Array.from({length:14},(_,i)=><circle key={i} cx={45+(i*37+step*12)%225} cy={14+(i*19)%64} r={2+i%3} fill={["#f3b953","#e97b66","#61ada4"][i%3]}/>)}
      {action==="notice"&&<path d="M162 51v13m-14-9 6 10m22-10-6 10" stroke="#ef9b3f" strokeWidth="3" strokeLinecap="round"/>}
      {frame.prop!=="none"&&<g style={{transform:"translate("+ox+"px,"+(frame.prop==="barrier"?117:114)+"px)",transition:playing?"transform 700ms ease":"none"}}><ObjectArt kind={frame.prop} x={0} y={0}/></g>}
      {lesson.title === "Borrow or lend" && <g textAnchor="middle" fill="#29354a" fontSize="13" fontWeight="bold">
        <text x="89" y="170">Asha</text><text x="232" y="170">Ravi</text>
        <path d="M135 83h48l-7-6m7 6-7 6" fill="none" stroke="#216264" strokeWidth="3" strokeLinecap="round"/>
      </g>}
      {action==="connect"&&<path d="M110 118h100" stroke="#79b9ad" strokeWidth="5" strokeDasharray="7 5"/>}
      {action==="write"&&<path d="M119 118l24-18" stroke="#e4a552" strokeWidth="4" strokeLinecap="round"/>}
    </svg>
    <div className="px-2.5 pb-2 pt-1 text-xs font-medium text-slate-700">
      <div className="flex items-center justify-between gap-2"><span className="font-bold text-teal-900">{comparison ? (step === 0 ? "First" : step===plan.frames.length-1 ? "Result" : "Then") : step===0?"Picture this":step===plan.frames.length-1?"Try it":"What happens next"}</span><span>{step%plan.frames.length+1}/{plan.frames.length}</span></div>
      <p className="mt-1 min-h-10 leading-snug">{frame.caption}</p>
      <div className="mt-1 flex gap-1">{plan.frames.map((_,i)=><button key={i} type="button" aria-label={"Show step " + (i+1)} aria-pressed={i===step} onClick={()=>setStep(i)} className="flex-1 py-2"><span className={"block h-1.5 rounded-full "+(i===step?"bg-teal-600":"bg-teal-100")}/></button>)}</div>
    </div>
  </div>;
}
