/**
 * Cleaned & metadata-tagged Question Bank v2.
 *
 * Replaces v1's robotic templates and generic fillers with conversational,
 * interviewer-natural questions tagged by role, experience level, domain,
 * company type, round, difficulty, competency, expected answer themes, and
 * 2-3 follow-up probes.
 */

export type ExperienceLevel = "Fresher" | "1-2 years" | "3-5 years" | "5+ years";
export type CompanyType =
  | "mnc"
  | "it"
  | "banking"
  | "startup"
  | "bpo"
  | "consulting"
  | "healthcare"
  | "edtech"
  | "retail"
  | "manufacturing"
  | "sme"
  | "government";
export type DifficultyLevel = "easy" | "medium" | "hard";
export type InterviewRound = "hr" | "self_intro" | "communication" | "technical" | "domain";
export type BankCompetency =
  | "communication"
  | "education"
  | "personality"
  | "domainKnowledge"
  | "problemSolving"
  | "ownership"
  | "adaptability"
  | "collaboration"
  | "itSkills"
  | "aiImpact";

export type QuestionBankEntryV2 = {
  id: string;
  question: string;
  roles: string[];
  levels: ExperienceLevel[];
  domain: string;
  companyTypes: CompanyType[];
  rounds: InterviewRound[];
  difficulty: DifficultyLevel;
  competency: BankCompetency;
  expectedThemes: string[];
  followUpProbes: [string, string, ...string[]];
};

export type InterviewFiltersV2 = {
  role: string;
  roleLabel?: string;
  level: string;
  domain?: string;
  companyType?: string;
  difficulty?: string;
  round?: string;
  language?: string;
  competency?: string;
};

export const QUESTION_BANK_V2: QuestionBankEntryV2[] = [
  {
    id: "software-work-sample-01",
    roles: ["software"], domain: "software", competency: "problemSolving",
    levels: ["Fresher", "1-2 years", "3-5 years", "5+ years"],
    rounds: ["hr", "domain", "technical", "communication"], companyTypes: ["startup", "sme", "mnc", "government"],
    difficulty: "easy",
    question: "A checkout form accepts an empty address. Which test would you write first?",
    expectedThemes: ["reproduce the boundary case"],
    followUpProbes: ["What should happen when the field contains only spaces?", "How would you check that your approach worked?"],
  },
  {
    id: "banking-work-sample-01",
    roles: ["banking"], domain: "banking", competency: "domainKnowledge",
    levels: ["Fresher", "1-2 years", "3-5 years", "5+ years"],
    rounds: ["hr", "domain", "technical", "communication"], companyTypes: ["startup", "sme", "mnc", "government"],
    difficulty: "easy",
    question: "A customer wants a savings account for irregular income. What would you ask before recommending one?",
    expectedThemes: ["understand usage and costs"],
    followUpProbes: ["How would you explain a balance requirement in plain language?", "How would you check that your approach worked?"],
  },
  {
    id: "sales-work-sample-01",
    roles: ["sales"], domain: "sales", competency: "communication",
    levels: ["Fresher", "1-2 years", "3-5 years", "5+ years"],
    rounds: ["hr", "domain", "technical", "communication"], companyTypes: ["startup", "sme", "mnc", "government"],
    difficulty: "easy",
    question: "A shop owner has five minutes before customers arrive. What would you ask to find out whether your product fits their business?",
    expectedThemes: ["discover a business need"],
    followUpProbes: ["What answer would make you stop pitching?", "How would you check that your approach worked?"],
  },
  {
    id: "operations-work-sample-01",
    roles: ["operations"], domain: "operations", competency: "problemSolving",
    levels: ["Fresher", "1-2 years", "3-5 years", "5+ years"],
    rounds: ["hr", "domain", "technical", "communication"], companyTypes: ["startup", "sme", "mnc", "government"],
    difficulty: "easy",
    question: "Two invoices have the same supplier and amount but different invoice numbers. What would you check before releasing payment?",
    expectedThemes: ["verify source records"],
    followUpProbes: ["How would you record your decision for the next shift?", "How would you check that your approach worked?"],
  },
  {
    id: "bpo-work-sample-01",
    roles: ["bpo"], domain: "bpo", competency: "ownership",
    levels: ["Fresher", "1-2 years", "3-5 years", "5+ years"],
    rounds: ["hr", "domain", "technical", "communication"], companyTypes: ["startup", "sme", "mnc", "government"],
    difficulty: "easy",
    question: "You promised a caller an update today, but the specialist has not replied. What would you tell the caller?",
    expectedThemes: ["give an accurate update"],
    followUpProbes: ["How would you make sure the next agent sees that promise?", "How would you check that your approach worked?"],
  },
  {
    id: "business_analyst-work-sample-01",
    roles: ["business_analyst"], domain: "business_analyst", competency: "problemSolving",
    levels: ["Fresher", "1-2 years", "3-5 years", "5+ years"],
    rounds: ["hr", "domain", "technical", "communication"], companyTypes: ["startup", "sme", "mnc", "government"],
    difficulty: "easy",
    question: "Sales and finance report different monthly revenue totals. What would you compare before changing the dashboard?",
    expectedThemes: ["reconcile definitions and dates"],
    followUpProbes: ["How would you get both teams to agree on a definition?", "How would you check that your approach worked?"],
  },
  {
    id: "marketing-work-sample-01",
    roles: ["marketing"], domain: "marketing", competency: "domainKnowledge",
    levels: ["Fresher", "1-2 years", "3-5 years", "5+ years"],
    rounds: ["hr", "domain", "technical", "communication"], companyTypes: ["startup", "sme", "mnc", "government"],
    difficulty: "easy",
    question: "You can test only one audience for a new campaign. How would you choose it?",
    expectedThemes: ["identify an audience hypothesis"],
    followUpProbes: ["What result would make you rethink your choice?", "How would you check that your approach worked?"],
  },
  {
    id: "finance-work-sample-01",
    roles: ["finance"], domain: "finance", competency: "domainKnowledge",
    levels: ["Fresher", "1-2 years", "3-5 years", "5+ years"],
    rounds: ["hr", "domain", "technical", "communication"], companyTypes: ["startup", "sme", "mnc", "government"],
    difficulty: "easy",
    question: "Your bank statement and cash ledger show different closing balances. Which entries would you check first?",
    expectedThemes: ["reconcile cash movements"],
    followUpProbes: ["How would you tell a timing difference from an incorrect entry?", "How would you check that your approach worked?"],
  },
  {
    id: "government-work-sample-01",
    roles: ["government"], domain: "government", competency: "problemSolving",
    levels: ["Fresher", "1-2 years", "3-5 years", "5+ years"],
    rounds: ["hr", "domain", "technical", "communication"], companyTypes: ["startup", "sme", "mnc", "government"],
    difficulty: "easy",
    question: "Two villages request the same mobile service visit on the same day. How would you decide the order fairly?",
    expectedThemes: ["use transparent service criteria"],
    followUpProbes: ["What would you tell the village scheduled second?", "How would you check that your approach worked?"],
  },
  // ── Education / Opening & Motivation (Warm, Human) ───────────────────────
  {
    id: "edu-fresher-01",
    question: "What subject or college project did you enjoy working on the most, and why did it stick with you?",
    roles: ["freshers", "hr", "self_intro", "communication", "all"],
    levels: ["Fresher"],
    domain: "general",
    companyTypes: ["startup", "mnc", "sme", "government"],
    rounds: ["hr", "self_intro", "communication"],
    difficulty: "easy",
    competency: "education",
    expectedThemes: ["specific project or subject", "personal contribution", "what they learned"],
    followUpProbes: [
      "What part of that project was hardest for you personally?",
      "If you did it again today, what would you change?",
      "How does that connect to the kind of work you want to do now?",
    ],
  },
  {
    id: "edu-exp-01",
    question: "Looking back at your recent work or studies, what experience prepared you best for the role you're aiming for now?",
    roles: ["all"],
    levels: ["1-2 years", "3-5 years", "5+ years"],
    domain: "general",
    companyTypes: ["startup", "mnc", "sme", "government"],
    rounds: ["hr", "self_intro", "domain"],
    difficulty: "easy",
    competency: "education",
    expectedThemes: ["relevant experience", "transferable skills", "clear outcome"],
    followUpProbes: [
      "What made that experience a turning point for you?",
      "Which skill from that time do you still rely on every week?",
    ],
  },
  {
    id: "pers-motivation-01",
    question: "What kind of everyday work actually gives you energy, and what drains you quickly?",
    roles: ["hr", "self_intro", "communication", "freshers", "all"],
    levels: ["Fresher", "1-2 years", "3-5 years", "5+ years"],
    domain: "general",
    companyTypes: ["startup", "mnc", "sme"],
    rounds: ["hr", "communication"],
    difficulty: "easy",
    competency: "personality",
    expectedThemes: ["self-awareness", "honest reflection", "alignment with role"],
    followUpProbes: [
      "Tell me about a time you still had to push through the kind of work that drains you.",
      "How do you keep yourself steady on slower or repetitive days?",
    ],
  },
  {
    id: "pers-communication-01",
    question: "Tell me about a time you had to explain something complicated to someone who wasn't familiar with the topic — how did you keep it clear?",
    roles: ["communication", "hr", "business_analyst", "software", "customer_service", "all"],
    levels: ["Fresher", "1-2 years", "3-5 years", "5+ years"],
    domain: "communication",
    companyTypes: ["startup", "mnc", "sme", "government"],
    rounds: ["communication", "hr", "technical"],
    difficulty: "medium",
    competency: "personality",
    expectedThemes: ["audience awareness", "simple language", "checking understanding"],
    followUpProbes: [
      "How did you know the other person actually understood you?",
      "What did you leave out so you wouldn't overwhelm them?",
    ],
  },

  // ── Software / Technical ─────────────────────────────────────────────────
  {
    id: "tech-debug-01",
    question: "Walk me through a bug or technical issue that stumped you for a bit — how did you narrow down the cause and fix it?",
    roles: ["software"],
    levels: ["Fresher", "1-2 years", "3-5 years"],
    domain: "technology",
    companyTypes: ["startup", "mnc", "sme"],
    rounds: ["technical", "domain"],
    difficulty: "medium",
    competency: "domainKnowledge",
    expectedThemes: ["reproducing the bug", "root-cause isolation", "verification and prevention"],
    followUpProbes: [
      "What clue finally pointed you to the real cause?",
      "How did you make sure the fix didn't break anything else?",
      "Did you add a check or test afterward so it wouldn't happen again?",
    ],
  },
  {
    id: "tech-arch-02",
    question: "Suppose an API endpoint your team owns suddenly slows down under peak traffic — what would you check in the first 15 minutes?",
    roles: ["software"],
    levels: ["1-2 years", "3-5 years", "5+ years"],
    domain: "technology",
    companyTypes: ["startup", "mnc", "sme"],
    rounds: ["technical", "domain"],
    difficulty: "hard",
    competency: "problemSolving",
    expectedThemes: ["logs and metrics", "database/query bottlenecks", "safe mitigation vs rollback"],
    followUpProbes: [
      "How would you tell whether the bottleneck is in the database, network, or application code?",
      "When would you roll back a release versus patching forward?",
    ],
  },
  {
    id: "tech-fresher-03",
    question: "Pick a project you built recently — why did you choose the tech stack or structure you used, and what part would you redesign now?",
    roles: ["software"],
    levels: ["Fresher", "1-2 years"],
    domain: "technology",
    companyTypes: ["startup", "mnc", "sme"],
    rounds: ["technical", "domain"],
    difficulty: "easy",
    competency: "domainKnowledge",
    expectedThemes: ["architecture rationale", "trade-offs", "honest hindsight"],
    followUpProbes: [
      "What broke or slowed you down the most while building it?",
      "If 1,000 users signed up tomorrow, what part of your project would struggle first?",
    ],
  },

  // ── Data & Business Analysis ─────────────────────────────────────────────
  {
    id: "ba-req-01",
    question: "Tell me about a time a stakeholder asked for a feature or report, and you realised they actually needed something different — how did you handle it?",
    roles: ["business_analyst", "data_analytics"],
    levels: ["1-2 years", "3-5 years", "5+ years"],
    domain: "analytics",
    companyTypes: ["startup", "mnc", "sme"],
    rounds: ["domain", "technical", "hr"],
    difficulty: "medium",
    competency: "domainKnowledge",
    expectedThemes: ["root problem discovery", "diplomatic pushback", "clear acceptance criteria"],
    followUpProbes: [
      "What questions did you ask to uncover what they really needed?",
      "How did you get them comfortable with changing the original request?",
    ],
  },
  {
    id: "ba-data-02",
    question: "Walk me through how you'd verify that a sudden drop in a weekly dashboard metric is a real business issue and not a tracking bug.",
    roles: ["business_analyst", "data_analytics", "marketing"],
    levels: ["Fresher", "1-2 years", "3-5 years", "5+ years"],
    domain: "analytics",
    companyTypes: ["startup", "mnc", "sme"],
    rounds: ["domain", "technical"],
    difficulty: "medium",
    competency: "problemSolving",
    expectedThemes: ["data sanity checks", "segment breakdown", "cross-checking raw logs"],
    followUpProbes: [
      "Which segments or channels would you slice first?",
      "Who would you loop in before escalating the numbers to leadership?",
    ],
  },

  // ── Banking / BFSI & Finance ─────────────────────────────────────────────
  {
    id: "bfsi-kyc-01",
    question: "Suppose a long-time customer is annoyed because you asked for fresh KYC documents before processing their request — how would you handle that conversation?",
    roles: ["banking"],
    levels: ["Fresher", "1-2 years", "3-5 years"],
    domain: "banking",
    companyTypes: ["mnc", "sme", "government"],
    rounds: ["domain", "hr", "communication"],
    difficulty: "easy",
    competency: "domainKnowledge",
    expectedThemes: ["empathy without bending rules", "clear compliance explanation", "making next step easy"],
    followUpProbes: [
      "What would you say if they threatened to close their account on the spot?",
      "What checks should you never skip even for a familiar customer?",
    ],
  },
  {
    id: "bfsi-risk-02",
    question: "Walk me through the key things you'd look at before recommending someone for a personal or small-business loan.",
    roles: ["banking"],
    levels: ["1-2 years", "3-5 years", "5+ years"],
    domain: "banking",
    companyTypes: ["mnc", "sme", "government"],
    rounds: ["domain", "technical"],
    difficulty: "medium",
    competency: "domainKnowledge",
    expectedThemes: ["income stability", "repayment capacity/FOIR", "credit history and intent"],
    followUpProbes: [
      "What red flag in a bank statement would make you pause right away?",
      "How would you explain a rejection respectfully without creating friction?",
    ],
  },
  {
    id: "fin-ratio-01",
    question: "If a company's revenue is growing fast but its cash balance keeps shrinking, where would you look first to find out why?",
    roles: ["finance", "banking", "business_analyst"],
    levels: ["1-2 years", "3-5 years", "5+ years"],
    domain: "finance",
    companyTypes: ["startup", "mnc", "sme"],
    rounds: ["domain", "technical"],
    difficulty: "hard",
    competency: "problemSolving",
    expectedThemes: ["working capital/receivables", "inventory build-up", "margins and burn"],
    followUpProbes: [
      "Which two financial metrics would you pull side by side?",
      "What short-term action could ease that cash squeeze?",
    ],
  },

  // ── Sales & Sales Manager ────────────────────────────────────────────────
  {
    id: "sales-discover-01",
    question: "Before you pitch a product to a new prospect, what are the first two or three questions you ask to see if they actually need it?",
    roles: ["sales"],
    levels: ["Fresher", "1-2 years", "3-5 years"],
    domain: "sales",
    companyTypes: ["startup", "mnc", "sme"],
    rounds: ["domain", "communication"],
    difficulty: "easy",
    competency: "domainKnowledge",
    expectedThemes: ["current pain/process", "budget or urgency", "decision-maker clarity"],
    followUpProbes: [
      "What answer tells you this lead is worth your time right now?",
      "If they're using a competitor already, what do you ask next?",
    ],
  },
  {
    id: "sales-price-02",
    question: "Suppose a prospect likes what you showed them, then says 'Your price is way higher than what I pay now' — what do you say next?",
    roles: ["sales", "sales_manager"],
    levels: ["Fresher", "1-2 years", "3-5 years", "5+ years"],
    domain: "sales",
    companyTypes: ["startup", "mnc", "sme"],
    rounds: ["domain", "communication"],
    difficulty: "medium",
    competency: "domainKnowledge",
    expectedThemes: ["acknowledge without discounting immediately", "uncover value gap", "anchor on ROI/cost of problem"],
    followUpProbes: [
      "When would you actually offer a discount versus walking away?",
      "How do you bring the conversation back to outcomes instead of price?",
    ],
  },
  {
    id: "sales-ghost-03",
    question: "A warm prospect sounded excited on a call, then went completely silent for a week — how do you follow up without sounding pushy?",
    roles: ["sales"],
    levels: ["Fresher", "1-2 years", "3-5 years"],
    domain: "sales",
    companyTypes: ["startup", "mnc", "sme"],
    rounds: ["domain", "hr"],
    difficulty: "medium",
    competency: "problemSolving",
    expectedThemes: ["value-add follow-up", "channel variation", "clear low-friction close"],
    followUpProbes: [
      "How many follow-ups would you send before moving on?",
      "What would you log in the CRM so you remember the context next month?",
    ],
  },
  {
    id: "salesmgr-forecast-01",
    question: "Imagine your team is 30 percent behind target halfway through the month — what do you inspect first, and how do you coach the reps?",
    roles: ["sales_manager"],
    levels: ["3-5 years", "5+ years"],
    domain: "sales",
    companyTypes: ["startup", "mnc", "sme"],
    rounds: ["domain", "hr"],
    difficulty: "hard",
    competency: "domainKnowledge",
    expectedThemes: ["pipeline stage bottlenecks", "deal-by-deal inspection", "targeted coaching over pressure"],
    followUpProbes: [
      "How do you tell the difference between an activity problem and a skill problem on your team?",
      "What would you tell leadership about the month-end forecast?",
    ],
  },

  // ── Operations, Customer Service & BPO ───────────────────────────────────
  {
    id: "ops-sla-01",
    question: "Suppose a recurring handoff error between two teams keeps causing missed SLAs — walk me through how you'd track down the root cause and fix it.",
    roles: ["operations"],
    levels: ["1-2 years", "3-5 years", "5+ years"],
    domain: "operations",
    companyTypes: ["startup", "mnc", "sme"],
    rounds: ["domain", "problemSolving" as unknown as InterviewRound].filter((x): x is InterviewRound => x === "domain"),
    difficulty: "medium",
    competency: "domainKnowledge",
    expectedThemes: ["mapping the handoff", "spotting missing checks", "owner + feedback loop"],
    followUpProbes: [
      "How would you prevent the error without slowing the whole workflow down?",
      "What number would you track for two weeks to prove the fix actually worked?",
    ],
  },
  {
    id: "ops-backlog-02",
    question: "When a backlog piles up and everything feels urgent, how do you decide what gets done first without letting quality slip?",
    roles: ["operations", "bpo", "customer_service"],
    levels: ["Fresher", "1-2 years", "3-5 years"],
    domain: "operations",
    companyTypes: ["startup", "mnc", "sme"],
    rounds: ["domain", "hr"],
    difficulty: "easy",
    competency: "problemSolving",
    expectedThemes: ["triage by impact/SLA", "batching similar tasks", "transparent escalation"],
    followUpProbes: [
      "When do you raise your hand to ask for help versus pushing through alone?",
      "How do you communicate delays to stakeholders early?",
    ],
  },
  {
    id: "cs-angry-01",
    question: "A customer comes onto a call already frustrated because their issue wasn't solved the first two times — what do you say in the first 30 seconds?",
    roles: ["customer_service", "bpo"],
    levels: ["Fresher", "1-2 years", "3-5 years"],
    domain: "customer_service",
    companyTypes: ["startup", "mnc", "sme"],
    rounds: ["domain", "communication", "hr"],
    difficulty: "easy",
    competency: "domainKnowledge",
    expectedThemes: ["active listening", "calm acknowledgement", "taking ownership of next step"],
    followUpProbes: [
      "What if the customer keeps interrupting you while you're trying to check their account?",
      "When would you escalate the ticket instead of trying to solve it yourself?",
    ],
  },
  {
    id: "bpo-qa-01",
    question: "In a fast-paced support shift, how do you keep both your handle time and your quality score healthy without rushing the customer?",
    roles: ["bpo", "customer_service"],
    levels: ["Fresher", "1-2 years", "3-5 years"],
    domain: "bpo",
    companyTypes: ["mnc", "sme"],
    rounds: ["domain", "communication"],
    difficulty: "medium",
    competency: "domainKnowledge",
    expectedThemes: ["structured probing", "notes while listening", "clear call wrap-up"],
    followUpProbes: [
      "What part of a call usually wastes the most time for new agents?",
      "How do you reset mentally right after a tough call so the next customer doesn't feel it?",
    ],
  },

  // ── Marketing ────────────────────────────────────────────────────────────
  {
    id: "mkt-roi-01",
    question: "Suppose an ad campaign brings lots of cheap clicks, but almost nobody signs up — what would you check first to fix the drop-off?",
    roles: ["marketing"],
    levels: ["Fresher", "1-2 years", "3-5 years", "5+ years"],
    domain: "marketing",
    companyTypes: ["startup", "mnc", "sme"],
    rounds: ["domain", "technical"],
    difficulty: "medium",
    competency: "domainKnowledge",
    expectedThemes: ["ad-to-landing message match", "audience intent", "funnel conversion tracking"],
    followUpProbes: [
      "How would you test whether the problem is the ad copy or the landing page?",
      "Which single metric would tell you the change worked?",
    ],
  },

  // ── Government / Public Sector ───────────────────────────────────────────
  {
    id: "gov-policy-01",
    question: "Tell me about a public policy or citizen service issue in India that caught your attention recently — what makes it hard to solve on the ground?",
    roles: ["government"],
    levels: ["Fresher", "1-2 years", "3-5 years", "5+ years"],
    domain: "government",
    companyTypes: ["government"],
    rounds: ["domain", "hr", "communication"],
    difficulty: "medium",
    competency: "domainKnowledge",
    expectedThemes: ["balanced perspective", "implementation bottlenecks", "practical civic focus"],
    followUpProbes: [
      "If you were coordinating that at the district level, what is the first bottleneck you'd tackle?",
      "How do you balance strict rules with helping someone who lacks paperwork?",
    ],
  },

  // ── Cross-Role Core Competencies (Ownership, Adaptability, Collaboration, IT, AI) ──
  {
    id: "own-mistake-01",
    question: "Tell me about a time you caught your own mistake in a project or task before anyone else noticed — what did you do next?",
    roles: ["all"],
    levels: ["Fresher", "1-2 years", "3-5 years", "5+ years"],
    domain: "general",
    companyTypes: ["startup", "mnc", "sme", "government"],
    rounds: ["hr", "domain", "technical"],
    difficulty: "medium",
    competency: "ownership",
    expectedThemes: ["early transparency", "fixing root cause", "preventing repeat"],
    followUpProbes: [
      "Were you tempted to just fix it quietly, and why did you handle it the way you did?",
      "What habit or checklist did you add afterward so it wouldn't happen again?",
    ],
  },
  {
    id: "own-unsupervised-02",
    question: "Tell me about a goal or assignment you had to push across the finish line when nobody was checking in on you — how did you stay on track?",
    roles: ["all"],
    levels: ["Fresher", "1-2 years", "3-5 years"],
    domain: "general",
    companyTypes: ["startup", "mnc", "sme"],
    rounds: ["hr", "domain"],
    difficulty: "easy",
    competency: "ownership",
    expectedThemes: ["self-discipline", "breaking work into milestones", "follow-through"],
    followUpProbes: [
      "What was the hardest moment to stay motivated?",
      "How did you know the work was actually good enough to call done?",
    ],
  },
  {
    id: "adp-startup-01",
    question: "Suppose you join a fast-moving team and there's no written guide for a task you've been given — how would you figure out what to do in your first week?",
    roles: ["all"],
    levels: ["Fresher", "1-2 years", "3-5 years"],
    domain: "general",
    companyTypes: ["startup", "sme"],
    rounds: ["hr", "domain"],
    difficulty: "medium",
    competency: "adaptability",
    expectedThemes: ["proactive questions", "observing existing work", "fast small iterations"],
    followUpProbes: [
      "Who would you ask first, and how would you avoid bothering them with basic questions?",
      "How would you make sure your first draft is heading in the right direction before spending days on it?",
    ],
  },
  {
    id: "adp-feedback-02",
    question: "Tell me about a time someone gave you feedback you didn't completely agree with at first — how did you react and what happened next?",
    roles: ["all"],
    levels: ["Fresher", "1-2 years", "3-5 years", "5+ years"],
    domain: "general",
    companyTypes: ["startup", "mnc", "sme", "government"],
    rounds: ["hr", "communication"],
    difficulty: "medium",
    competency: "adaptability",
    expectedThemes: ["listening without defensiveness", "separating intent from tone", "constructive action"],
    followUpProbes: [
      "Looking back, was there a kernel of truth in what they said?",
      "What changed in how you worked with that person afterward?",
    ],
  },
  {
    id: "col-disagree-01",
    question: "Walk me through a time you and a teammate or classmate strongly disagreed on how to do something — how did you resolve it without stalling the work?",
    roles: ["all"],
    levels: ["Fresher", "1-2 years", "3-5 years", "5+ years"],
    domain: "general",
    companyTypes: ["startup", "mnc", "sme", "government"],
    rounds: ["hr", "communication", "domain"],
    difficulty: "medium",
    competency: "collaboration",
    expectedThemes: ["listening to other side", "focusing on shared goal/evidence", "compromise or clear decision"],
    followUpProbes: [
      "What did you concede, or how did you convince them?",
      "If a similar disagreement came up in a larger team, what would you do differently?",
    ],
  },
  {
    id: "col-mnc-02",
    question: "Suppose you're depending on another team for an update and they keep missing your deadline — how do you get things moving without burning the relationship?",
    roles: ["all"],
    levels: ["1-2 years", "3-5 years", "5+ years"],
    domain: "general",
    companyTypes: ["mnc", "startup", "government"],
    rounds: ["hr", "domain"],
    difficulty: "hard",
    competency: "collaboration",
    expectedThemes: ["understanding their blocker", "clear shared timeline", "timely escalation"],
    followUpProbes: [
      "At what point do you loop in a manager, and how do you frame it?",
      "What could you do upfront next time to avoid that bottleneck?",
    ],
  },
  {
    id: "ps-ambiguity-01",
    question: "Tell me about a time you had to make a quick call without having all the facts you wanted — how did you decide what to do?",
    roles: ["all"],
    levels: ["1-2 years", "3-5 years", "5+ years"],
    domain: "general",
    companyTypes: ["startup", "mnc", "sme"],
    rounds: ["hr", "domain", "technical"],
    difficulty: "hard",
    competency: "problemSolving",
    expectedThemes: ["weighing risks", "identifying reversible vs irreversible choices", "post-decision check"],
    followUpProbes: [
      "What was the biggest risk if you got it wrong?",
      "What information did you check immediately afterward to confirm your call?",
    ],
  },
  {
    id: "ps-fresher-02",
    question: "Walk me through how you'd break down a task you've never done before so you don't feel overwhelmed in the first hour.",
    roles: ["freshers", "all"],
    levels: ["Fresher", "1-2 years"],
    domain: "general",
    companyTypes: ["startup", "mnc", "sme", "government"],
    rounds: ["hr", "communication", "technical"],
    difficulty: "easy",
    competency: "problemSolving",
    expectedThemes: ["clarifying expected output", "splitting into small steps", "checking early"],
    followUpProbes: [
      "How do you decide which small piece to tackle first?",
      "When would you ask for a sanity check?",
    ],
  },
  {
    id: "it-tools-01",
    question: "Which digital tool, spreadsheet trick, or app do you rely on most to keep your daily work organised, and how do you use it?",
    roles: ["all"],
    levels: ["Fresher", "1-2 years", "3-5 years", "5+ years"],
    domain: "general",
    companyTypes: ["startup", "mnc", "sme", "government"],
    rounds: ["hr", "domain", "technical"],
    difficulty: "easy",
    competency: "itSkills",
    expectedThemes: ["practical workflow example", "accuracy/version habits", "time saved"],
    followUpProbes: [
      "How do you avoid losing track of updates or overwriting someone else's work?",
      "Have you ever had to pick up a brand-new software tool in just a few days?",
    ],
  },
  {
    id: "it-security-02",
    question: "Suppose a colleague asks you to share a customer list or sensitive file over personal WhatsApp to move faster — how do you handle that?",
    roles: ["all"],
    levels: ["Fresher", "1-2 years", "3-5 years", "5+ years"],
    domain: "general",
    companyTypes: ["mnc", "sme", "government", "startup"],
    rounds: ["hr", "domain"],
    difficulty: "medium",
    competency: "itSkills",
    expectedThemes: ["refusing unsafe sharing politely", "offering approved secure channel", "data privacy awareness"],
    followUpProbes: [
      "What if it's an urgent request from someone senior?",
      "What simple data-safety habits do you follow every day?",
    ],
  },
  {
    id: "ai-impact-01",
    question: "How have you used AI or automation tools recently to speed up your learning or work, and where do you still double-check what they give you?",
    roles: ["all"],
    levels: ["Fresher", "1-2 years", "3-5 years", "5+ years"],
    domain: "general",
    companyTypes: ["startup", "mnc", "sme", "government"],
    rounds: ["hr", "technical", "domain", "communication"],
    difficulty: "medium",
    competency: "aiImpact",
    expectedThemes: ["practical AI use case", "human verification/judgement", "awareness of limits/privacy"],
    followUpProbes: [
      "Has an AI tool ever given you a confident answer that turned out to be wrong?",
      "What part of this role do you think humans will still need to own even as AI improves?",
    ],
  },
];

export function naturalRolePhrase(roleLabel: string, roleValue: string): string {
  const clean = (roleLabel.split("·")[0] ?? roleLabel).replace(/\s+Interview$/i, "").replace(/\s*\/\s*/g, " or ").trim();
  if (roleValue === "freshers" || /\bfreshers?\b/i.test(clean)) {
    return "entry-level";
  }
  return clean || "this";
}

export function buildHumanOpeningV2(params: {
  coachName: string;
  role: string;
  roleLabel: string;
  level: string;
  companyType?: string;
  round?: string;
  variationSeed?: string;
}): string {
  const { coachName, level, variationSeed = "open" } = params;
  const variants = level === "Fresher"
    ? [
        `Hi, I'm ${coachName}. Could you tell me a little about yourself?`,
        `Hello, I'm ${coachName}. Could you introduce yourself?`,
      ]
    : [
        `Hi, I'm ${coachName}. Could you give me a quick overview of your recent work?`,
        `Hello, I'm ${coachName}. How would you describe your professional background?`,
      ];

  let hash = 2166136261;
  for (let i = 0; i < variationSeed.length; i += 1) {
    hash ^= variationSeed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return variants[(hash >>> 0) % variants.length]!;
}

function normalizeForDupCheck(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isNearDuplicate(candidate: string, askedQuestions: string[]): boolean {
  const normCandidate = normalizeForDupCheck(candidate);
  if (!normCandidate) return true;
  const candidateWords = new Set(normCandidate.split(" ").filter((w) => w.length > 2));
  return askedQuestions.some((asked) => {
    const normAsked = normalizeForDupCheck(asked);
    if (normAsked === normCandidate) return true;
    const askedWords = new Set(normAsked.split(" ").filter((w) => w.length > 2));
    if (!candidateWords.size || !askedWords.size) return false;
    const shared = [...candidateWords].filter((w) => askedWords.has(w)).length;
    return shared / Math.min(candidateWords.size, askedWords.size) >= 0.72;
  });
}

const COMPANY_DOMAIN_AFFINITY: Record<string, string[]> = {
  banking: ["banking", "finance"],
  it: ["software", "business_analyst"],
  bpo: ["bpo", "customer_service", "sales"],
  consulting: ["business_analyst", "finance", "marketing"],
  retail: ["sales", "marketing", "operations"],
  manufacturing: ["operations"],
  edtech: ["communication", "sales"],
  healthcare: ["operations", "customer_service"],
};

const COMPANY_STYLE_PARENT: Record<string, CompanyType> = {
  banking: "mnc",
  it: "mnc",
  bpo: "mnc",
  consulting: "mnc",
  retail: "sme",
  manufacturing: "mnc",
  edtech: "startup",
  healthcare: "mnc",
};

export function selectQuestionFromBankV2(
  filters: InterviewFiltersV2,
  askedQuestions: string[],
  variationSeed = "v2",
): QuestionBankEntryV2 {
  const role = (filters.role || "hr").toLowerCase();
  const level = (filters.level || "Fresher") as ExperienceLevel;
  const companyType = (filters.companyType || "mnc").toLowerCase() as CompanyType;
  const mappedCompanyType = COMPANY_STYLE_PARENT[companyType] ?? companyType;
  const domainAffinities = COMPANY_DOMAIN_AFFINITY[companyType] ?? [];
  const difficulty = (filters.difficulty || "medium").toLowerCase() as DifficultyLevel;
  const round = (filters.round || "hr").toLowerCase() as InterviewRound;
  const competency = filters.competency;

  const eligible = QUESTION_BANK_V2.filter(entry =>
    (entry.roles.includes(role) || entry.roles.includes("all")) && entry.levels.includes(level));
  const compatible = eligible.length ? eligible : QUESTION_BANK_V2.filter(entry => entry.roles.includes("all"));
  const unused = compatible.filter(entry => !isNearDuplicate(entry.question, askedQuestions));
  const pool = unused.length ? unused : compatible;

  const scored = pool.map((entry, idx) => {
    let score = 0;
    if (entry.roles.includes(role)) score += 40;
    else if (entry.roles.includes("all")) score += 12;

    if (competency && entry.competency === competency) score += 30;
    if (entry.levels.includes(level)) score += 16;
    if (entry.companyTypes.includes(companyType) || entry.companyTypes.includes(mappedCompanyType)) score += 10;
    if (domainAffinities.includes(entry.domain)) score += 14;
    if (entry.rounds.includes(round)) score += 10;
    if (entry.difficulty === difficulty) score += 8;

    // Deterministic tie-breaker per session seed so repeat interviews vary
    let hash = 2166136261 ^ idx;
    for (let i = 0; i < variationSeed.length; i += 1) {
      hash ^= variationSeed.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    score += ((hash >>> 0) % 7) * 0.1;
    return { entry, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored[0]!.entry;
}
