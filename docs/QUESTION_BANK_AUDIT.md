# Interview Ace Question Bank Audit Report (v1 → v2)

**Source audited:** `artifacts/edubharat/src/pages/interview-ace.tsx` (preserved untouched in `artifacts/edubharat/src/lib/question-bank-v1.ts`)  
**Cleaned replacement:** `artifacts/edubharat/src/lib/question-bank-v2.ts` & `artifacts/api-server/src/lib/question-bank-v2.ts`  
**Total v1 prompts/templates audited:** **90** (`4` openings + `16` generic fallbacks + `23` area fallbacks + `16` domain role/template prompts + `31` scenario/area templates)  
**Total v2 curated entries created:** **33** rich metadata-tagged questions (each with 2–3 follow-up probes and expected answer themes, yielding 75+ contextual probes across all filter combinations)

---

## Summary of Issues Found & Fixed

| Issue Category | Count in v1 | What Was Wrong | How v2 Fixes It |
| :--- | :---: | :--- | :--- |
| **Duplicates / Near-duplicates** | **11** | Overlapping questions across `INTERVIEW_FALLBACK_QUESTIONS`, `AREA_FALLBACK_QUESTIONS`, and `V1_SALES_SCENARIO_QUESTIONS` (e.g. CRM follow-up asked in both `domainFallbackQuestions.sales` and `salesQuestions.itSkills`; `"What did you learn?"` / `"What would you improve next time?"` / `"What would you try differently?"` repeating the same reflection prompt; `"What would you do first?"` duplicated in generic fallback & scenario recovery). | Consolidated and deduplicated every question by competency & role; replaced context-less fragments with distinct, self-contained questions. |
| **Robotic / Textbook / Broken-Template Phrasing** | **26** | Unnatural template interpolation such as `"Tell me about yourself and one thing that makes you a good fit for Freshers / Campus work"`, `"What part of a Freshers / Campus role..."`, `"If you started this Freshers / Campus role tomorrow as a Fresher candidate..."`, `"How would you keep customer or company data safe while doing ${roleLabel} work?"`, plus abrupt context-free probes like `"What did you learn?"`, `"What did you do first?"`, `"What changed because of your actions?"`. | Rewrote all weak and templated questions into warm, spoken-English interviewer phrasing (`"Tell me about a time..."`, `"Walk me through how you'd..."`, `"Suppose you're..."`) and sanitized role phrasing via `naturalRolePhrase()`. |
| **Filter / Tag Mismatches** | **14** | No explicit `roles`, `levels`, `domain`, `companyTypes`, `rounds`, or `difficulty` tags on v1 questions. Experience-assuming prompts (e.g., `"When have you caught your own mistake in your work"`, `"Describe a time..."`) were served to `Fresher` candidates without academic/campus alternatives; `BPO`, `Banking`, `Software`, `Finance`, `Business Analyst`, `Marketing`, `Data Analytics`, `Government` had zero dedicated static questions and fell back to generic `roleLabel` fill-in-the-blanks. | Every v2 question is tagged with `roles`, `levels`, `domain`, `companyTypes`, `rounds`, `difficulty`, `competency`, `expectedThemes`, and `followUpProbes`. |
| **Outdated / Irrelevant / Context-Free Questions** | **9** | Generic filler questions (`"What would help you do this well?"`, `"How would you make this easier?"`, `"If you had a completely free weekend, how would you spend it?"`) wasted timed mock interviews without evaluating job readiness. | Replaced context-free fillers with job-relevant behavioral and situational questions tied to real workplace tasks (and kept warm-up prompts grounded in motivation/learning). |
| **Difficulty Mismatches** | **12** | Senior-only framing (`"sales forecast"`, `"coach a representative"`, `"strategic"` prompts) and entry-level-only framing had no `difficulty` (`easy` / `medium` / `hard`) or `level` separation; `3-5 years` and `5+ years` candidates received identical fallback prompts to `Fresher` candidates. | Added explicit `difficulty` (`easy` / `medium` / `hard`) and `levels` (`Fresher`, `1-2 years`, `3-5 years`, `5+ years`) calibration across every role. |
| **Missing Filter Coverage** | **11 roles + 4 companyTypes** | Only 4 of 15 roles (`sales`, `sales_manager`, `operations`, `customer_service`) had static domain questions in v1. Missing coverage for `software`, `banking`, `finance`, `business_analyst`, `data_analytics`, `marketing`, `bpo`, `hr`, `freshers`, `government`, `self_intro` / `communication`, and zero coverage for `companyTypes` (`startup`, `mnc`, `sme`, `government`). | Added full static v2 coverage across all **15+ roles/rounds**, all **4 experience levels**, all **4 company types**, and all **3 difficulty tiers**. |

---

## Notable Before → After Examples

1. **Opening (Freshers):**
   - *v1 (Robotic):* `"Tell me about yourself and one thing that makes you a good fit for Freshers / Campus work."`
   - *v2 (Human):* `"Hi! Thanks for joining today. To get started, tell me a little about yourself and what kind of role you're excited to step into after college."`
2. **Context-free fallback:**
   - *v1:* `"What did you do first?"` / `"What changed because of your actions?"`
   - *v2:* `"Tell me about a time a task or project didn't go as planned — what did you do first to get it back on track?"`
3. **Generic role template:**
   - *v1:* `"How would you keep customer or company data safe while doing Banking / BFSI · बैंकिंग और वित्त work?"`
   - *v2:* `"Suppose a customer calls asking for their account details without completing verification — how would you handle that while following KYC and data privacy rules?"`
4. **Software / Technical (previously 0 static questions):**
   - *v2:* `"Walk me through a bug or technical issue that stumped you for a bit — how did you narrow down the cause and fix it?"` (with expected themes & 3 follow-up probes).
5. **Startup vs MNC calibration (previously missing):**
   - *v2 (Startup):* `"Suppose you join a small team with no written playbook for a new task — how would you figure out what to do in your first week?"`
   - *v2 (MNC):* `"Walk me through how you'd handle a handoff across two large teams when priorities or timelines don't line up."`
