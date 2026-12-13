import { Link } from "wouter";
import {
  ArrowRight,
  Building2,
  Check,
  FileText,
  GraduationCap,
  Languages,
  Mic2,
  MessageCircle,
  Newspaper,
  Route,
  Clock,
  Shield,
  Smartphone,
  X,
  PhoneCall,
  Star,
  HelpCircle
} from "lucide-react";
import { TUTORS } from "@/lib/tutors";
import { HomeMeta } from "@/components/page-meta";
import { useContent } from "@/lib/use-content";
import { track, trackFunnel, withAcquisition } from "@/lib/analytics";
import { PLANS, TESTIMONIALS } from "@/lib/plans";
import { INDIAN_LANGUAGES } from "@/lib/constants";

const PRODUCT_SHOWCASE = [
  {
    href: "/english-guru/app?goal=office",
    name: "Office & Meetings",
    description: "Speak up in meetings and handle workplace conversations.",
    icon: MessageCircle,
    iconClass: "bg-orange-100 text-orange-700",
    cardClass: "border-orange-200/70 bg-orange-50/60 hover:border-orange-400",
    linkClass: "text-orange-700",
  },
  {
    href: "/interview-ace",
    name: "Job Interviews",
    description: "Practise HR, technical rounds and salary discussions.",
    icon: Mic2,
    iconClass: "bg-blue-100 text-blue-700",
    cardClass: "border-blue-200/70 bg-blue-50/60 hover:border-blue-400",
    linkClass: "text-blue-700",
  },
  {
    href: "/english-guru/app?goal=customer",
    name: "Customer & BPO Calls",
    description: "Handle customer questions, complaints and refunds.",
    icon: PhoneCall,
    iconClass: "bg-violet-100 text-violet-700",
    cardClass: "border-violet-200/70 bg-violet-50/60 hover:border-violet-400",
    linkClass: "text-violet-700",
  },
  {
    href: "/english-guru/app?goal=ielts",
    name: "IELTS & PTE Speaking",
    description: "Practise examiner-style questions and speaking exercises.",
    icon: GraduationCap,
    iconClass: "bg-teal-100 text-teal-700",
    cardClass: "border-teal-200/70 bg-teal-50/60 hover:border-teal-400",
    linkClass: "text-teal-700",
  },
  {
    href: "/english-guru/app?goal=campus",
    name: "College & Campus",
    description: "Prepare for group discussions, viva and placements.",
    icon: Building2,
    iconClass: "bg-amber-100 text-amber-700",
    cardClass: "border-amber-200/70 bg-amber-50/60 hover:border-amber-400",
    linkClass: "text-amber-700",
  },
  {
    href: "/english-guru/app?goal=daily",
    name: "Daily Conversation",
    description: "Build fluency for travel, small talk and everyday life.",
    icon: Route,
    iconClass: "bg-rose-100 text-rose-700",
    cardClass: "border-rose-200/70 bg-rose-50/60 hover:border-rose-400",
    linkClass: "text-rose-700",
  },
] as const;

const FAQS = [
  {
    q: "Is it really free? Do I need to give my card?",
    a: "Your first 15 minutes are free with no signup and no card — just tap Start and begin talking. Create a free account and you get 20 credits, enough for about 4 hours of live conversation. You only enter payment details if you decide to buy more credits.",
  },
  {
    q: "My English is very weak. Will I be able to use this?",
    a: "That is exactly who this is built for. You can speak entirely in Hindi (or Tamil, Telugu, Bengali and 9 others) and your coach will help you say it in English, one sentence at a time. Beginners usually start with 3-minute sessions.",
  },
  {
    q: "How is this different from a free chatbot?",
    a: "Three things. It is spoken, not typed — which is the skill you are actually missing. It switches to your mother tongue at the exact moment you get stuck instead of repeating itself in English. And it tracks a Fluency Score across sessions so you can see whether you are improving.",
  },
  {
    q: "Will it work on my phone and my data pack?",
    a: "Yes. It runs in your phone's browser — nothing to install. There is an audio-light mode built for patchy 3G, and a typical 12-minute session uses far less data than a video call.",
  },
  {
    q: "Can I practise for a specific job or interview?",
    a: "Yes. Choose your scenario — HR interview, technical round, customer call, team meeting, IELTS speaking and group discussion. Interview Ace has role-based mock interviews for HR, Software, Sales, BPO, Banking, and more.",
  },
  {
    q: "How do credits work?",
    a: "One credit is ₹1 and covers 12 minutes of live conversation. The minimum top-up is ₹10, credits never expire, and there is no subscription.",
  },
  {
    q: "Is my conversation private?",
    a: "Your sessions and account data are handled according to our Privacy Policy. Sessions are private to your account.",
  },
  {
    q: "What if it doesn't work for me?",
    a: "Start with 15 guest minutes before paying. If you buy credits, see our Refund Policy for eligibility.",
  },
] as const;

const HABIT_FEATURES = [
  {
    title: "Short practice that fits your day",
    desc: "Speak for three minutes or fifteen. Small sessions make it easier to return tomorrow.",
    icon: Clock,
  },
  {
    title: "Feedback you can act on",
    desc: "See what went well and what to practise next instead of finishing a session without direction.",
    icon: Shield,
  },
  {
    title: "Built for your phone",
    desc: "Open Lead Onto in your browser and practise without installing another heavy app.",
    icon: Smartphone,
  },
  {
    title: "Take your learning with you",
    desc: "Save useful conversations and export practice notes when you want to review them later.",
    icon: FileText,
  }
];


function PrimaryLink({
  href,
  children,
  onClick,
  className = "",
}: {
  href: string;
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
}) {
  return (
    <Link
      href={withAcquisition(href)}
      onClick={onClick}
      className={`inline-flex min-h-11 items-center justify-center gap-2 text-center leading-tight rounded-xl bg-[#F97316] px-3 sm:px-5 text-sm font-extrabold text-white shadow-lg shadow-orange-500/25 transition-all hover:-translate-y-0.5 hover:bg-[#EA580C] hover:shadow-orange-500/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] focus-visible:ring-offset-2 ${className}`}
    >
      {children}
    </Link>
  );
}

function SecondaryLink({
  href,
  children,
  onClick,
  className = "",
}: {
  href: string;
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
}) {
  return (
    <Link
      href={withAcquisition(href)}
      onClick={onClick}
      className={`inline-flex min-h-11 items-center justify-center gap-2 text-center leading-tight rounded-xl border border-indigo-200 bg-white/95 px-3 sm:px-5 text-sm font-extrabold text-indigo-800 shadow-sm transition-all hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-indigo-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 ${className}`}
    >
      {children}
    </Link>
  );
}

function Testimonials() {
  const items = TESTIMONIALS.filter((t) => t.consent);
  if (items.length === 0) return null;
  return (
    <section className="bg-card py-6 sm:py-9" aria-labelledby="testimonials-title">
      <div className="container mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex items-center gap-2 mb-4 text-primary">
          <Star className="h-4 w-4 fill-current" />
          <span className="text-[10px] font-extrabold uppercase tracking-[0.16em]">Learner Stories</span>
        </div>
        <h2 id="testimonials-title" className="max-w-2xl text-xl font-extrabold leading-tight tracking-tight text-secondary sm:text-2xl">
          From "I'll just email them" to speaking up.
        </h2>
        <div className="mt-5 grid gap-3 md:grid-cols-3">
          {items.map((t) => (
            <figure key={t.id} className="flex flex-col justify-between rounded-2xl border border-border bg-white p-4 shadow-sm">
              <div>
                <div className="flex gap-1 mb-4 text-orange-400">
                  <Star className="h-4 w-4 fill-current" /><Star className="h-4 w-4 fill-current" /><Star className="h-4 w-4 fill-current" /><Star className="h-4 w-4 fill-current" /><Star className="h-4 w-4 fill-current" />
                </div>
                <blockquote className="text-base leading-7 text-secondary">"{t.quote}"</blockquote>
              </div>
              <figcaption className="mt-4 flex items-center gap-4 border-t border-border pt-6">
                {t.photo ? (
                  <img src={t.photo} alt="" width={48} height={48} loading="lazy" className="h-12 w-12 shrink-0 rounded-full object-cover" />
                ) : (
                  <div className="h-12 w-12 shrink-0 rounded-full bg-muted flex items-center justify-center font-bold text-muted-foreground">
                    {t.name.charAt(0)}
                  </div>
                )}
                <div>
                  <p className="font-extrabold text-secondary">{t.name}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {t.role} · {t.city}
                  </p>
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  const heroEyebrow = useContent(
    "home.hero.eyebrow",
    `IN हिंदी · தமிழ் · తెలుగు · বাংলা · मराठी + ${INDIAN_LANGUAGES.length - 5} MORE`,
  );
  
  const heroTitle = "Spoken English & Mock Interview Practice. Find your flow in 10 seconds.";

  const configuredSubtitle = useContent(
    "home.hero.subheadline",
    "Practise with a teacher in your own language, prepare for interviews and discover jobs. Start with 15 free minutes.",
  );
  // Migrate the former default text without discarding custom admin content.
  const heroSubtitle = configuredSubtitle === "Practise speaking English with an AI teacher who helps in Hindi, Tamil, Telugu, and 10+ Indian languages whenever you get stuck. No classes, no judgement — start your 15-minute free trial right now."
    ? "Practise with a teacher in your own language, prepare for interviews and discover jobs. Start with 15 free minutes." : configuredSubtitle.replace(/\ban AI teacher\b/g, "a teacher");
  const defaultStartLabel = "Start learning English free";
  const configuredStartLabel = useContent("home.hero.startCta", defaultStartLabel);
  const ctaPrimary = ["Start Free", "Start Speaking Free (15 min)"].includes(configuredStartLabel)
    ? defaultStartLabel
    : configuredStartLabel;
  const ctaCheck = useContent("home.hero.checkCta", "Practice Interview");
  
  const homePlans = PLANS.filter((p) => p.id === "free" || p.id === "credits");
  const heroTutor = TUTORS.find(t => t.id === "neha") || TUTORS[0]!;

  return (
    <>
      <HomeMeta />
      <div className="home-shell min-w-0 overflow-hidden bg-[#FFFDF9]">
        
        {/* HERO */}
        <section className="home-hero relative isolate overflow-hidden py-6 sm:py-8 lg:py-10" aria-labelledby="hero-title">
          <div className="pointer-events-none absolute -right-20 -top-32 -z-10 h-[34rem] w-[34rem] rounded-full bg-orange-500/25 blur-3xl" />
          <div className="pointer-events-none absolute -left-32 top-8 -z-10 h-[30rem] w-[30rem] rounded-full bg-violet-500/20 blur-3xl" />
          
          <div className="container mx-auto grid max-w-6xl items-center gap-3 px-4 sm:px-6 lg:gap-10 lg:grid-cols-[1.15fr_0.85fr]">
            <div className="home-reveal max-w-2xl">
              <p className="mb-3 inline-flex max-w-full rounded-full bg-white/10 px-3 sm:px-4 py-1.5 sm:py-2 text-[10px] font-extrabold uppercase tracking-widest text-orange-200 ring-1 ring-inset ring-white/20 backdrop-blur">
                {heroEyebrow}
              </p>
              <h1
                id="hero-title"
                className="text-[clamp(1.85rem,3.4vw,2.85rem)] font-extrabold leading-[1.12] tracking-[-0.035em] text-white text-balance"
              >
                {heroTitle}
              </h1>
              <p className="mt-3 max-w-xl text-sm sm:text-base leading-relaxed text-white/85">
                {heroSubtitle}
              </p>

              <ul className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-semibold text-white/90">
                <li className="flex items-center gap-1.5 "><Check className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-emerald-300" /> 15 minutes free</li>
                <li className="flex items-center gap-1.5 "><Check className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-emerald-300" /> No signup</li>
                <li className="flex items-center gap-1.5 "><Check className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-emerald-300" /> No card</li>
                <li className="flex items-center gap-1.5"><Smartphone className="h-3.5 w-3.5 text-emerald-300" /> Mobile friendly</li>
              </ul>

              <div className="mt-5 grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 sm:flex sm:flex-wrap">
                <PrimaryLink
                  href="/english-guru/app"
                  onClick={() => {
                    track("home_cta_clicked", { cta: "start_english_guru", placement: "hero_primary" });
                    trackFunnel("cta_clicked", { cta: "start_english_guru", placement: "hero_primary" });
                  }}
                  className="w-full sm:w-auto"
                >
                  <span className="flex flex-col gap-0.5 py-2">
                    <span>{ctaPrimary}</span>
                    <span className="text-xs font-semibold">with your helper language</span>
                  </span>
                  <ArrowRight aria-hidden="true" className="h-5 w-5 shrink-0" />
                </PrimaryLink>
                <SecondaryLink
                  href="/interview-ace"
                  onClick={() => {
                    track("home_cta_clicked", { cta: "practice_interview", placement: "hero_secondary" });
                    trackFunnel("cta_clicked", { cta: "practice_interview", placement: "hero_secondary" });
                  }}
                  className="w-full sm:w-auto"
                >
                  <Mic2 className="h-5 w-5" />
                  {ctaCheck}
                </SecondaryLink>
              </div>
            </div>

            <div className="home-reveal relative mx-auto w-full max-w-[390px] lg:ml-auto">
              <div className="overflow-hidden rounded-2xl border border-white/25 bg-white p-3.5 sm:p-4 text-slate-800 shadow-xl">
                <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
                  <img src={heroTutor.imageSrc} alt={heroTutor.name} width={52} height={52} className="h-13 w-13 rounded-full object-cover object-top ring-2 ring-indigo-100" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-extrabold">{heroTutor.name}</p>
                    <p className="text-xs text-slate-500">Your English coach</p>
                  </div>
                  <span className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-700"><span className="h-2 w-2 rounded-full bg-emerald-500" /> Practice preview</span>
                </div>
                <div className="space-y-2.5 py-3 text-xs sm:text-sm leading-relaxed">
                  <p className="mr-7 rounded-xl rounded-tl-none bg-slate-100 px-3 py-2.5">Tell me about your last job.</p>
                  <p className="ml-7 rounded-xl rounded-tr-none bg-indigo-50 px-3 py-2.5 text-indigo-900">I know the answer, but how do I say it?</p>
                  <div className="mr-2 rounded-xl rounded-tl-none border border-emerald-100 bg-emerald-50 px-3 py-2.5 text-emerald-900">
                    <div className="mb-1 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-700"><Languages className="h-3.5 w-3.5" /> Help in Hindi</div>
                    कोई बात नहीं! बोलिए: <strong>I handled customer complaints.</strong>
                  </div>
                </div>
                <Link href={withAcquisition("/english-guru/app")} onClick={() => trackFunnel("cta_clicked", { cta: "start_english_guru", placement: "hero_preview" })} className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-indigo-700 px-3 text-sm font-bold text-white hover:bg-indigo-800">
                  <Mic2 className="h-4 w-4 shrink-0" /> Try a live conversation <ArrowRight className="h-4 w-4 shrink-0" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* 3-STEP CONNECTED LEARNING JOURNEY */}
        <section className="py-6 sm:py-9 bg-white border-y border-border/50">
          <div className="container mx-auto max-w-6xl px-4 sm:px-6">
            <div className="text-center mb-4">
              <p className="mb-2 text-[10px] font-extrabold uppercase tracking-widest text-primary">One Connected Journey</p>
              <h2 className="text-xl font-extrabold tracking-tight text-secondary sm:text-2xl">
                Your path to better opportunities
              </h2>
            </div>
            <div className="grid gap-3 sm:grid-cols-3 relative">
              <Link href={withAcquisition("/english-guru/app")} className="group rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-xs transition-all hover:-translate-y-1 hover:border-orange-300 hover:shadow-md">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-orange-100 text-orange-700 mb-3"><Mic2 className="h-6 w-6" /></div>
                <h3 className="text-lg font-extrabold text-secondary">English Guru</h3>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                  Speak English with instant help in your own language.
                </p>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-extrabold text-[#F97316] group-hover:underline">
                  Start speaking free <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Link>
              <Link href={withAcquisition("/interview-ace")} className="group rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-xs transition-all hover:-translate-y-1 hover:border-blue-300 hover:shadow-md">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-100 text-blue-700 mb-3"><MessageCircle className="h-6 w-6" /></div>
                <h3 className="text-lg font-extrabold text-secondary">Interview Ace</h3>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                  Role-based mock interviews with feedback and sample answers.
                </p>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-extrabold text-blue-700 group-hover:underline">
                  Try Interview Ace <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Link>
              <Link href={withAcquisition("/rozgar-samachar")} className="group rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-xs transition-all hover:-translate-y-1 hover:border-emerald-300 hover:shadow-md">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 mb-3"><Newspaper className="h-6 w-6" /></div>
                <h3 className="text-lg font-extrabold text-secondary">Rozgar Samachar</h3>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                  Explore jobs matching your interests and profile.
                </p>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-extrabold text-emerald-700 group-hover:underline">
                  Explore jobs <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            </div>
          </div>
        </section>

        {/* TEACHERS */}
        <section className="py-6 sm:py-9 bg-white border-b border-border/50">
          <div className="container mx-auto max-w-6xl px-4 sm:px-6">
            <div className="text-center mb-4 max-w-2xl mx-auto">
              <p className="mb-4 text-[10px] font-extrabold uppercase tracking-widest text-primary">Your Teachers</p>
              <h2 className="text-xl font-extrabold tracking-tight text-secondary sm:text-2xl">
                  Choose your teacher
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                  Different teaching styles and Indian languages.
              </p>
            </div>
            
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
              {TUTORS.slice(0, 6).map((tutor) => (
                <div key={tutor.id} className="group flex min-w-0 flex-col items-center rounded-xl border border-border bg-[#FFFDF9] p-2.5 text-center transition-all hover:border-orange-300 hover:shadow-sm">
                  <div className="flex w-full min-w-0 flex-col items-center gap-2 mb-2">
                    <img src={tutor.imageSrc} alt={tutor.name} className="h-14 w-14 rounded-full object-cover object-top ring-2 ring-white shadow-sm" />
                    <div>
                      <h4 className="font-extrabold text-secondary text-sm">{tutor.name}</h4>
                      <p className="text-[10px] leading-tight font-semibold text-primary mt-0.5">{tutor.role.replace(" Specialist", " Coach")}</p>
                    </div>
                  </div>
                  <div className="text-[10px] leading-snug text-muted-foreground break-words">
                    Speaks {tutor.languages.slice(1).join(" + ")}
                  </div>

                </div>
              ))}
            </div>
          </div>
        </section>

        {/* USE CASES */}
        <section className="relative overflow-hidden bg-gradient-to-b from-indigo-50/70 to-white py-7 sm:py-10" aria-labelledby="practice-title">
          <div className="container mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="mb-1.5 text-[11px] font-extrabold uppercase tracking-widest text-indigo-700">Find your practice</p>
                <h2 id="practice-title" className="text-xl font-extrabold tracking-tight text-secondary sm:text-2xl">
                  Practise real-life situations
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">Pick a goal. Start a conversation.</p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-indigo-700 ring-1 ring-indigo-100"><Mic2 className="h-3.5 w-3.5" /> 6 practice areas</span>
            </div>
            <div className="grid grid-cols-1 gap-2.5 min-[360px]:grid-cols-2 lg:grid-cols-3 sm:gap-3">
              {PRODUCT_SHOWCASE.map(({ href, name, description, icon: Icon, iconClass, cardClass, linkClass }) => (
                <Link
                  key={name}
                  href={withAcquisition(href)}
                  className={`group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border p-3 sm:p-4 transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${cardClass}`}
                  onClick={() => trackFunnel("cta_clicked", { cta: `product_${name.toLowerCase().replace(/ /g, '_')}`, placement: "home_usecases" })}
                >
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl sm:h-11 sm:w-11 ${iconClass}`}>
                      <Icon className="h-5 w-5 sm:h-6 sm:w-6" />
                    </span>
                    <ArrowRight aria-hidden="true" className={`h-4 w-4 shrink-0 transition-transform group-hover:translate-x-1 ${linkClass}`} />
                  </div>
                  <h3 className="text-sm font-extrabold leading-tight text-secondary sm:text-base">{name}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{description}</p>
                  <span className={`mt-auto flex items-center gap-1.5 pt-3 text-xs font-extrabold ${linkClass}`}>
                    <span className="h-1.5 w-1.5 rounded-full bg-current" /> Start practice
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* WHY IT STICKS (Habit) */}
        <section className="py-6 sm:py-9 bg-white border-t border-border/50">
          <div className="container mx-auto max-w-6xl px-4 sm:px-6">
            <div className="text-center mb-4 max-w-2xl mx-auto">
              <p className="mb-4 text-[10px] font-extrabold uppercase tracking-widest text-primary">Why it sticks</p>
              <h2 className="text-xl font-extrabold tracking-tight text-secondary sm:text-2xl">
                Make practice a daily habit
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Short sessions, useful feedback and steady progress.
              </p>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {HABIT_FEATURES.map((feature, idx) => (
                <div key={idx} className="text-left rounded-xl border border-slate-100 p-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-orange-50 text-orange-600 mb-4">
                    <feature.icon className="h-6 w-6" />
                  </div>
                  <h3 className="text-sm font-extrabold text-secondary mb-1">{feature.title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{feature.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* PRICING */}
        <section className="py-6 sm:py-9 bg-white" aria-labelledby="pricing-title">
          <div className="container mx-auto max-w-6xl px-4 sm:px-6">
            <div className="text-center mb-4 max-w-2xl mx-auto">
              <p className="mb-4 text-[10px] font-extrabold uppercase tracking-widest text-primary">Simple Pricing</p>
              <h2 id="pricing-title" className="text-xl font-extrabold tracking-tight text-secondary sm:text-2xl">
                Start free. Pay only when needed.
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                No subscription required.
              </p>
            </div>

            <div className="grid gap-5 md:grid-cols-2 max-w-4xl mx-auto">
              {homePlans.map((p) => {
                const isHighlight = !!p.highlight;
                return (
                  <div
                    key={p.id}
                    className={`relative flex flex-col rounded-2xl p-4 transition-transform hover:-translate-y-1 ${
                      isHighlight
                        ? "border-2 border-orange-500 bg-white shadow-xl shadow-orange-500/10 z-10"
                        : "border border-border bg-card/60"
                    }`}
                  >
                    {p.pricingBadge && (
                      <span className={`absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-4 py-1 text-[10px] font-extrabold uppercase tracking-widest shadow-sm ${
                        isHighlight ? "bg-orange-500 text-white" : "bg-secondary text-white"
                      }`}>
                        {p.pricingBadge}
                      </span>
                    )}
                    <h3 className="text-xl font-extrabold text-secondary mt-2">{p.name}</h3>
                    <p className="mt-2 text-sm text-muted-foreground min-h-[2.5rem]">{p.tagline}</p>
                    <div className="my-3 border-b border-border/50 pb-3">
                      <p className="text-3xl font-extrabold text-secondary">
                        {p.priceLabel}
                        {p.cadence && p.cadence !== "once" && (
                          <span className="text-base font-semibold text-muted-foreground">/{p.cadence}</span>
                        )}
                      </p>
                    </div>
                    <ul className="mb-4 space-y-1.5 text-xs sm:text-sm text-secondary flex-1">
                      {p.homeBullets.map((b) => (
                        <li key={b} className="flex items-start gap-3 leading-relaxed">
                          <Check className={`mt-0.5 h-5 w-5 shrink-0 ${isHighlight ? "text-orange-500" : "text-emerald-500"}`} />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                    <Link
                       href={withAcquisition(p.ctaHref)}
                      onClick={() => trackFunnel("cta_clicked", { cta: `pricing_${p.id}`, placement: "home_pricing" })}
                      className={`inline-flex w-full min-h-12 items-center justify-center rounded-xl px-5 text-sm font-extrabold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${
                        isHighlight
                          ? "bg-orange-500 text-white hover:bg-orange-600 focus-visible:ring-orange-500 shadow-md"
                          : "bg-secondary text-white hover:bg-secondary/90 focus-visible:ring-secondary"
                      }`}
                    >
                      {p.ctaLabel}
                    </Link>
                  </div>
                );
              })}
            </div>
            
            <p className="mt-5 text-center text-xs font-semibold text-muted-foreground max-w-2xl mx-auto">
              Credit top-ups start at ₹10 and never expire. See our Refund Policy for refund eligibility.
            </p>
          </div>
        </section>

        {/* TESTIMONIALS */}
        <Testimonials />

        {/* FAQ */}
        <section className="py-6 sm:py-9 bg-[#FFFDF9] border-t border-border/50" aria-labelledby="faq-title">
          <div className="container mx-auto max-w-3xl px-4 sm:px-6">
            <div className="flex items-center gap-2 mb-4 text-primary">
              <HelpCircle className="h-4 w-4" />
              <span className="text-[10px] font-extrabold uppercase tracking-[0.16em]">Questions</span>
            </div>
            <h2 id="faq-title" className="text-xl font-extrabold tracking-tight text-secondary sm:text-2xl">
              Frequently asked questions
            </h2>
            <dl className="mt-5 divide-y divide-border/60 border-t border-border/60">
              {FAQS.map((f) => (
                <details key={f.q} className="group py-3">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-bold text-secondary outline-none">
                    {f.q}
                    <span className="ml-4 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground transition-transform group-open:rotate-45 group-open:bg-primary/10 group-open:text-primary">
                      <X className="h-4 w-4 rotate-45" />
                    </span>
                  </summary>
                  <p className="mt-4 text-sm leading-relaxed text-muted-foreground pr-10">{f.a}</p>
                </details>
              ))}
            </dl>
          </div>
        </section>

        {/* FINAL CTA */}
        <section className="bg-slate-900 py-7 sm:py-10 text-white relative overflow-hidden text-center" aria-labelledby="final-title">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-blue-900/40 via-slate-900 to-slate-900 pointer-events-none" />
          <div className="container mx-auto max-w-3xl px-4 sm:px-6 relative z-10">
            <h2 id="final-title" className="text-[clamp(1.5rem,3vw,2.25rem)] font-extrabold leading-tight tracking-tight">
              Ready to speak with confidence?
            </h2>
            <p className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-slate-300">
              15 minutes free. No signup or card required.
            </p>
            <div className="mt-5 flex flex-col justify-center gap-4 sm:flex-row">
              <PrimaryLink
                href="/english-guru/app"
                onClick={() => {
                  track("home_cta_clicked", { cta: "start_english_guru", placement: "footer" });
                  trackFunnel("cta_clicked", { cta: "start_english_guru", placement: "footer" });
                }}
                className="w-full sm:w-auto"
              >
                Start Speaking Free — 15 Minutes <ArrowRight className="h-5 w-5" />
              </PrimaryLink>
            </div>
            <p className="mt-6 text-xs font-semibold text-slate-400">
               Then top up from ₹10 only when you need more practice
            </p>
          </div>
        </section>
      </div>
    </>
  );
}
