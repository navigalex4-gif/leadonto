import type { Request } from "express";
import { randomUUID } from "node:crypto";
import { analyticsEventsTable, db, withConnectionRetry } from "@workspace/db";
import { sql } from "drizzle-orm";
import { logger } from "./logger";

type Activity = {
  anonymousId: string;
  event: string;
  path: string;
  properties?: Record<string, unknown>;
  deliveryId?: string;
};

// Existing databases have no delivery_id. Keep old rows nullable and unmodified.
// One shared operation per process, retried on the next write if the DB is asleep.
let ready: Promise<void> | undefined;
async function prepareDeliveryIds() {
  const result = await db.execute(sql`SELECT 1 FROM pg_attribute
    WHERE attrelid = 'analytics_events'::regclass AND attname = 'delivery_id' AND NOT attisdropped`);
  if (!result.rows.length) {
    await db.transaction(async tx => {
      await tx.execute(sql`SET LOCAL lock_timeout = '2s'`);
      await tx.execute(sql`ALTER TABLE analytics_events ADD COLUMN IF NOT EXISTS delivery_id text CONSTRAINT analytics_events_delivery_id_unique UNIQUE`);
    });
  }
}

export async function saveActivity(req: Request, events: Activity[]) {
  const isAdmin = req.session?.isAdmin === true ||
    req.session?.userEmail?.toLowerCase() === "admin@edubharat.in" ||
    Boolean(req.headers.cookie?.includes("leadonto_admin_actor=1"));
  const forwarded = req.headers["x-forwarded-for"];
  const ipAddress = req.get("cf-connecting-ip")?.trim() || req.get("x-real-ip")?.trim() ||
    (Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(",")[0])?.trim() || req.ip || null;
  const values = events.map(({ deliveryId, properties, ...event }) => ({
    ...event,
    deliveryId: deliveryId ?? randomUUID(),
    userId: req.session?.userId ?? (req.user as { id?: number } | undefined)?.id ?? null,
    properties: isAdmin ? JSON.stringify({ ...properties, isAdmin: true }) :
      properties ? JSON.stringify(properties) : null,
    ipAddress,
    userAgent: req.get("user-agent") ?? null,
  }));
  // Keep the same IDs through uncertain responses. Only this idempotent insert can be replayed.
  await withConnectionRetry(async () => {
    ready ??= prepareDeliveryIds().catch(error => { ready = undefined; throw error; });
    await ready;
    await db.insert(analyticsEventsTable).values(values)
      .onConflictDoNothing({ target: analyticsEventsTable.deliveryId });
  });
}

export function reportActivityFailure(error: unknown) {
  // Drizzle messages contain all bound parameters, including personal data.
  const cause = (error as { cause?: unknown })?.cause ?? error;
  const code = (cause as { code?: string })?.code;
  logger.warn({ code: code ?? "unknown" }, "Activity write failed after retries");
}

export function analyticsId(value: unknown) {
  return typeof value === "string" && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value)
    ? value : randomUUID();
}

export function recordAuthActivity(req: Request, anonymousId: string, method: "google" | "email_otp" | "b2b",
  result: "start" | "created" | "returning", returnTo = "/") {
  const names = result === "created" ? ["account_created", "funnel_account_created", "funnel_signup_completed"]
    : result === "start" ? ["funnel_signup_started"] : ["login_completed"];
  const params = new URL(returnTo, "https://leadonto.local").searchParams;
  const acquisition: Record<string, string> = {};
  for (const field of ["utm_source", "utm_campaign", "gad_campaignid", "gad_source", "gclid", "gbraid", "wbraid"]) {
    const value = params.get(field);
    if (value) acquisition[field] = value.slice(0, 180);
  }
  const account = method === "b2b" ? "company:" + req.session.b2bCompanyId : "user:" + req.session.userId;
  void saveActivity(req, names.map(event => ({
    anonymousId, event, path: method === "b2b" ? "/b2b/register" : "/login", properties: { method, acquisition, serverConfirmed: true },
    deliveryId: result === "created" ? "signup:" + account + ":" + event : undefined,
  }))).catch(reportActivityFailure);
}
