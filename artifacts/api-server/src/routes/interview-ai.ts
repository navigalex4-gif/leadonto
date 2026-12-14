import { Router, type IRouter, type Request, type Response } from "express";
import { desc, eq } from "drizzle-orm";
import { z } from "zod/v4";
import { db, resumeVersionsTable } from "@workspace/db";
import {
  answerUserInterviewQuestion,
  getConfiguredProviderOrder,
  isInterviewAiDisabled,
  QUESTION_PROVIDER_ORDER,
  prepareInterviewSet,
  streamNextInterviewTurn,
} from "../lib/interview-engine.js";
import { QUESTION_BANK_V2 } from "../lib/question-bank-v2.js";

const router: IRouter = Router();

const NextTurnBodySchema = z.object({
  coachName: z.string().min(1).max(60).default("Priya"),
  coachRole: z.string().max(100).optional(),
  candidateName: z.string().max(80).optional(),
  filters: z.object({
    role: z.string().min(1).max(60),
    roleLabel: z.string().max(120).optional(),
    level: z.string().max(40).default("Fresher"),
    domain: z.string().max(60).optional(),
    companyType: z.string().max(40).optional(),
    difficulty: z.string().max(20).optional(),
    round: z.string().max(40).optional(),
    language: z.string().max(40).optional(),
    competency: z.string().max(40).optional(),
  }),
  resumeSummary: z.string().max(1500).optional(),
  conversationHistory: z
    .array(
      z.object({
        role: z.enum(["interviewer", "candidate"]),
        text: z.string().max(2000),
      }),
    )
    .max(30)
    .default([]),
  practiceFocus: z.enum(["standard", "scaffold", "example", "tradeoff"]).optional(),
  lastAnswer: z.string().max(4000).optional(),
  askedQuestions: z.array(z.string().max(500)).max(50).default([]),
  askedQuestionIds: z.array(z.string().max(80)).max(50).optional(),
  targetCompetency: z.string().max(40).optional(),
  variationSeed: z.string().max(80).optional(),
  isOpening: z.boolean().optional(),
  unclearRetryCount: z.number().int().min(0).max(5).optional(),
});

async function loadResumeSummaryIfSignedIn(req: Request): Promise<string | undefined> {
  const userId = req.session?.userId;
  if (!userId) return undefined;
  try {
    const rows = await db
      .select({
        resumeText: resumeVersionsTable.resumeText,
        targetRole: resumeVersionsTable.targetRole,
        experienceLevel: resumeVersionsTable.experienceLevel,
      })
      .from(resumeVersionsTable)
      .where(eq(resumeVersionsTable.userId, userId))
      .orderBy(desc(resumeVersionsTable.createdAt))
      .limit(1);
    const latest = rows[0];
    if (!latest?.resumeText) return undefined;
    const prefix = [
      latest.targetRole ? `Target: ${latest.targetRole}` : "",
      latest.experienceLevel ? `Level: ${latest.experienceLevel}` : "",
    ]
      .filter(Boolean)
      .join(" | ");
    return `${prefix ? `${prefix}. ` : ""}${latest.resumeText.replace(/\s+/g, " ").slice(0, 500)}`;
  } catch {
    return undefined;
  }
}

router.get("/interview/status", (_req: Request, res: Response) => {
  const providers = getConfiguredProviderOrder();
  res.json({
    disabled: isInterviewAiDisabled(),
    preferredProvider: QUESTION_PROVIDER_ORDER[0],
    providerOrder: QUESTION_PROVIDER_ORDER,
    activeProviders: providers,
    fallbackReady: true,
    questionBankVersion: "v2",
    questionBankCount: QUESTION_BANK_V2.length,
  });
});

const SetBody = NextTurnBodySchema.pick({ filters: true }).extend({ roleContext: z.string().max(5000).default("") });

router.post("/interview/question-set", async (req: Request, res: Response) => {
  const input = SetBody.safeParse(req.body);
  if (!input.success) { res.status(400).json({ error: "Invalid interview filters" }); return; }
  const controller = new AbortController();
  res.once("close", () => controller.abort());
  const result = await prepareInterviewSet(input.data.filters, input.data.roleContext, controller.signal);
  if (controller.signal.aborted) return;
  res.setHeader("Cache-Control", "no-store");
  res.json({ source: result?.source ?? "fallback", questions: result?.value ?? {} });
});

router.post("/interview/next-turn", async (req: Request, res: Response) => {
  const parsed = NextTurnBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid interview turn payload" });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  try {
    const resumeSummary = parsed.data.resumeSummary?.trim() || (await loadResumeSummaryIfSignedIn(req));
    const result = await streamNextInterviewTurn(
      {
        ...parsed.data,
        resumeSummary,
      },
      (chunk) => {
        res.write(`data: ${JSON.stringify({ content: chunk })}\n\n`);
      },
    );
    res.write(
      `data: ${JSON.stringify({
        done: true,
        source: result.source,
        questionId: result.questionId,
        cached: result.cached,
        isFollowUp: result.isFollowUp,
      })}\n\n`,
    );
    res.end();
  } catch (err) {
    req.log?.warn?.({ err }, "Interview turn endpoint failed");
    res.write(`data: ${JSON.stringify({ error: "Could not generate next interview turn" })}\n\n`);
    res.end();
  }
});

const AskQuestionBodySchema = z.object({
  question: z.string().trim().min(3).max(600),
  role: z.string().max(60).optional(),
  roleLabel: z.string().max(120).optional(),
  level: z.string().max(40).optional(),
  companyType: z.string().max(40).optional(),
  language: z.string().max(40).optional(),
});

router.post("/interview/ask-question", async (req: Request, res: Response) => {
  const parsed = AskQuestionBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Please enter a valid interview question (at least 3 characters)." });
    return;
  }
  const controller = new AbortController();
  res.once("close", () => controller.abort());
  try {
    const answer = await answerUserInterviewQuestion(parsed.data, controller.signal);
    if (controller.signal.aborted) return;
    res.setHeader("Cache-Control", "no-store");
    res.json({ ok: true, answer });
  } catch (err) {
    req.log?.warn?.({ err }, "Interview ask-question failed");
    res.status(500).json({ error: "Could not answer that question right now. Please try again." });
  }
});

export default router;
