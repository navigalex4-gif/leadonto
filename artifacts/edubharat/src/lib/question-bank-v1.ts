/**
 * Original static question bank preserved intact (v1) for audit traceability.
 * Do not delete or mutate these original prompts; active runtime fallback uses
 * `question-bank-v2.ts`.
 */

export const V1_INTERVIEW_OPENINGS = [
  (_name: string, role: string) => `Tell me about yourself and one thing that makes you a good fit for ${role} work.`,
  (_name: string, role: string) => `Briefly introduce yourself and share a task or experience relevant to ${role}.`,
  (_name: string, _role: string) => `Give me a quick self-introduction and one problem you solved recently.`,
  (_name: string, role: string) => `Why are you interested in ${role} work, and what is your key strength?`,
] as const;

export const V1_INTERVIEW_FALLBACK_QUESTIONS = [
  "What did you learn?",
  "What did you do first?",
  "What changed because of your actions?",
  "How would you handle it now?",
  "What would success look like?",
  "What would be most challenging?",
  "How would you explain your approach?",
  "What would you improve next time?",
  "What would you do if the plan failed?",
  "What is one example from your work or studies?",
  "How did you know it worked?",
  "What would help you do this well?",
  "What would you try differently?",
  "How would you make this easier?",
  "What is the first sign of a problem?",
  "What would you like to strengthen?",
] as const;

export const V1_AREA_FALLBACK_QUESTIONS: Record<string, readonly string[]> = {
  education: [
    "Which part of your education has prepared you best for this role?",
    "What subject or project from your studies do you feel most confident talking about?",
    "Was there a course or project that changed how you think about work?",
  ],
  personality: [
    "What's something you enjoy doing outside work or studies that helps you recharge?",
    "If you had a completely free weekend, how would you spend it?",
    "What's a hobby or interest people are often surprised to learn about you?",
    "What's something you've gotten better at recently, just for yourself?",
  ],
  adaptability: [
    "Tell me about a time you had to quickly learn something new for a task.",
    "How do you usually react when plans change at the last minute?",
    "What's one skill you're currently trying to build or improve?",
    "How do you typically respond when feedback catches you off guard?",
  ],
  problemSolving: [
    "Walk me through how you'd tackle a problem you've never seen before.",
    "When you're stuck on something, what's usually the first thing you try?",
    "Describe a time you had to make a decision without all the information you wanted.",
  ],
  ownership: [
    "Tell me about something you saw through from start to finish, even when it got hard.",
    "Describe a time no one was checking on your work — what did you do?",
    "When have you caught your own mistake before someone else did?",
  ],
  collaboration: [
    "How do you usually handle a disagreement with a teammate?",
    "Tell me about a time you had to work closely with someone very different from you.",
    "What does being a good team player mean to you?",
  ],
  itSkills: [
    "Which digital tool or app do you use confidently, and how does it help you?",
    "How comfortable are you picking up new software or systems on the job?",
    "What's your approach to keeping your work and data organised digitally?",
  ],
  domainKnowledge: [],
};

export const V1_DOMAIN_ROLE_QUESTIONS: Record<string, readonly string[]> = {
  sales: [
    "How would you find and qualify a new prospect for this role?",
    "A prospect says your product is too expensive. How would you respond?",
    "How would you decide whether to follow up with a lead and what would you record in a CRM?",
  ],
  sales_manager: [
    "A team is behind target halfway through the month. What would you inspect first?",
    "How would you coach a representative whose activity is high but conversions are low?",
    "What would you include in a reliable sales forecast, and how would you test it?",
  ],
  operations: [
    "A process is missing its SLA because of a repeated handoff error. How would you investigate it?",
    "How would you balance speed and accuracy when the team has a growing backlog?",
    "What would you measure before deciding that an operations process has improved?",
  ],
  customer_service: [
    "A customer is upset because their issue has not been resolved. What would you do first?",
    "How would you decide whether to resolve a complaint yourself or escalate it?",
    "Which details would you record after a customer interaction so the next colleague can help effectively?",
  ],
};

export const V1_DOMAIN_TEMPLATE_QUESTIONS = [
  (roleLabel: string) => `What part of a ${roleLabel} role do you think you'd pick up the fastest?`,
  (roleLabel: string) => `What's one thing about ${roleLabel} work you're still figuring out?`,
  (roleLabel: string, experience: string) =>
    `If you started this ${roleLabel} role tomorrow as a ${experience || "new"} candidate, what would you want to learn first?`,
  (roleLabel: string) => `What do you think separates someone average at ${roleLabel} work from someone really good at it?`,
] as const;

export const V1_SALES_SCENARIO_QUESTIONS: Record<string, readonly string[]> = {
  domainKnowledge: [
    "How would you turn a cold lead into a qualified sales opportunity?",
    "What would you ask first to understand a prospect before pitching?",
    "How would you respond when a prospect says they are happy with their current supplier?",
    "Which signs tell you a lead is serious enough to prioritise?",
  ],
  problemSolving: [
    "Your calls are high but meetings are low. What would you check and change first?",
    "A promising customer stops replying after a demo. What would you do next?",
    "You have two days left to hit target. How would you prioritise your pipeline?",
  ],
  ownership: [
    "You miss a weekly sales target. What would you review before planning the next week?",
    "How would you make sure no important lead is forgotten after a busy day?",
    "You gave a customer incomplete information. How would you fix it?",
  ],
  adaptability: [
    "Your product price changes suddenly. How would you explain the change to an interested prospect?",
    "How would you learn a new product quickly before speaking with customers?",
    "A customer prefers a channel you have not used much. How would you adapt your follow-up?",
  ],
  collaboration: [
    "When would you involve a product or operations colleague in a sales conversation?",
    "How would you share useful customer feedback with marketing or your manager?",
    "A teammate and you both contact the same prospect. How would you handle it?",
  ],
  itSkills: [
    "After a customer call, what would you update in the CRM and why?",
    "How would you use a spreadsheet or CRM to decide who to follow up with today?",
    "What customer information should never be shared casually in a sales role?",
  ],
};

export const V1_GENERIC_AREA_TEMPLATES: Record<string, readonly ((roleLabel: string) => string)[]> = {
  domainKnowledge: [
    (roleLabel: string) => `What is one daily decision a good ${roleLabel} must make well?`,
    (roleLabel: string) => `Which result would tell you that you are doing ${roleLabel} work well?`,
  ],
  problemSolving: [
    (roleLabel: string) => `A routine ${roleLabel} task is delayed. What would you check before deciding what to do?`,
    (roleLabel: string) => `How would you handle two urgent ${roleLabel} priorities arriving at once?`,
  ],
  ownership: [
    (roleLabel: string) => `How would you keep a ${roleLabel} task on track when no one is checking on you?`,
    (roleLabel: string) => `What would you do after noticing a mistake in your own ${roleLabel} work?`,
  ],
  adaptability: [
    (roleLabel: string) => `A process changes in this ${roleLabel} role. How would you learn it without disrupting your work?`,
    (roleLabel: string) => `What new tool or skill would you learn first to become better at ${roleLabel}?`,
  ],
  collaboration: [
    (roleLabel: string) => `What information would you share with a teammate to make a ${roleLabel} handoff smooth?`,
    (roleLabel: string) => `How would you handle a disagreement about the best way to complete a ${roleLabel} task?`,
  ],
  itSkills: [
    (roleLabel: string) => `Which digital record or tool would help you stay organised in a ${roleLabel} role?`,
    (roleLabel: string) => `How would you keep customer or company data safe while doing ${roleLabel} work?`,
  ],
};
