import { Router, type IRouter } from "express";
import { z } from "zod/v4";
import { db, analyticsEventsTable, webVitalsTable, usersTable } from "@workspace/db";
import { and, desc, eq, gte, inArray, like, or } from "drizzle-orm";
import { requireAdmin } from "../lib/guards.js";
import { logger } from "../lib/logger.js";
import { embeddedBrowserName } from "../lib/google-browser.js";
import { funnelDiagnostics } from "../lib/funnel-diagnostics.js";
import { reportActivityFailure, saveActivity } from "../lib/activity-store.js";
import { automationSignal, linkGoogleFlows } from "../lib/visitor-traffic.js";
import { geolocateIp } from "../lib/geo.js";

const eventSchema = z.object({
  deliveryId: z.uuid().optional(),
  anonymousId: z.string().max(64),
  event: z.string().max(64),
  path: z.string().max(512),
  properties: z.record(z.string(), z.unknown()).optional(),
});

const feedbackSchema = z.object({
  anonymousId: z.string().max(64).optional(),
  rating: z.number().int().min(1).max(5).optional(),
  sentiment: z.enum(["great", "good", "okay", "confused"]).optional(),
  tags: z.array(z.string().max(48)).max(10).optional(),
  comment: z.string().max(600).optional(),
  kind: z.enum(["turn", "session"]).default("session"),
  mode: z.enum(["voice", "typed"]).optional(),
  tutorId: z.string().max(40).optional(),
  language: z.string().max(40).optional(),
  elapsedSeconds: z.number().int().min(0).max(86400).optional(),
});

const webVitalSchema = z.object({
  anonymousId: z.string().max(64),
  name: z.enum(["CLS", "FCP", "FID", "INP", "LCP", "TTFB"]),
  value: z.number(),
  rating: z.enum(["good", "needs-improvement", "poor"]).optional(),
  delta: z.number().optional(),
  navigationType: z.string().optional(),
  path: z.string().max(512),
});

const router: IRouter = Router();
const activityLocationCache = new Map<string, { location: string | null; expiresAt: number }>();
const ACTIVITY_LOCATION_TTL_MS = 30 * 60 * 1000;
const MAX_ACTIVITY_LOCATION_LOOKUPS = 100;
// This is the PC identified in the supplied activity export. Mobile activity
// from the same network remains part of Unique Visitors.
const TARGET_PC_IP = "117.97.191.137";

async function resolveActivityLocations(ips: string[]): Promise<Map<string, string | null>> {
  const resolved = new Map<string, string | null>();
  const pending = ips.filter((ip) => {
    const cached = activityLocationCache.get(ip);
    if (cached && cached.expiresAt > Date.now()) {
      resolved.set(ip, cached.location);
      return false;
    }
    return true;
  });
  const lookupIps = pending.slice(0, MAX_ACTIVITY_LOCATION_LOOKUPS);

  let cursor = 0;
  const workerCount = Math.min(8, lookupIps.length);
  await Promise.all(Array.from({ length: workerCount }, async () => {
    while (cursor < lookupIps.length) {
      const ip = lookupIps[cursor++];
      const location = await geolocateIp(ip);
      activityLocationCache.set(ip, { location, expiresAt: Date.now() + ACTIVITY_LOCATION_TTL_MS });
      resolved.set(ip, location);
    }
  }));
  return resolved;
}

router.post("/analytics/events", async (req, res) => {
  const parse = eventSchema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "Invalid event payload" });
    return;
  }
  const { event, properties } = parse.data;
  // Completions and Google redirects are recorded only by the auth routes.
  if (["account_created", "funnel_account_created", "funnel_signup_completed", "login_completed"].includes(event)
    || (event === "funnel_signup_started" && properties?.method === "google")) {
    res.status(400).json({ error: "Server event only" });
    return;
  }
  if (event === "service_time") {
    const duration = properties?.durationMs;
    const active = properties?.activeMs;
    if (typeof duration !== "number" || !Number.isInteger(duration) || duration < 1 || duration > 120000
      || (active !== undefined && (typeof active !== "number" || !Number.isInteger(active) || active < 0 || active > duration))) {
      res.status(400).json({ error: "Invalid timing interval" });
      return;
    }
  }
  try {
    await saveActivity(req, [parse.data]);
    res.json({ ok: true });
  } catch (error) {
    reportActivityFailure(error);
    res.setHeader("Retry-After", "1");
    res.status(503).json({ ok: false });
  }
});

const FUNNEL_STAGES = [
  "landing_viewed",
  "cta_clicked",
  "communication_check_opened",
  "communication_check_started",
  "communication_check_completed",
  "signup_opened",
  "signup_started",
  "otp_requested",
  "otp_verified",
  "account_created",
  "signup_completed",
  "first_session_started",
  "first_value_received",
  "payment_page_viewed",
  "payment_started",
  "payment_submitted",
  "payment_pending",
  "payment_approved",
  "payment_succeeded",
  "payment_rejected",
] as const;

function parseProperties(raw: string | null): Record<string, unknown> {
  if (!raw) return {};
  try {
    const value = JSON.parse(raw) as unknown;
    return value && typeof value === "object" ? value as Record<string, unknown> : {};
  } catch {
    return {};
  }
}

function browserFromUserAgent(userAgent: string | null): string {
  if (!userAgent) return "Unknown";
  const embedded = embeddedBrowserName(userAgent);
  if (embedded) return embedded;
  if (/CriOS/i.test(userAgent)) return "Chrome iOS";
  if (/FxiOS/i.test(userAgent)) return "Firefox iOS";
  if (/Edg/i.test(userAgent)) return "Edge";
  if (/Chrome/i.test(userAgent)) return "Chrome";
  if (/Safari/i.test(userAgent)) return "Safari";
  if (/Firefox/i.test(userAgent)) return "Firefox";
  return "Other";
}

function deviceFromUserAgent(userAgent: string | null): string {
  if (!userAgent) return "Unknown";
  if (/iPad|Tablet/i.test(userAgent)) return "Tablet";
  if (/Mobile|Android|iPhone|iPod/i.test(userAgent)) return "Mobile";
  return "Desktop";
}

function isTargetPcActivity(userAgent: string | null, ipAddress: string | null): boolean {
  return ipAddress === TARGET_PC_IP && deviceFromUserAgent(userAgent) === "Desktop";
}

function sourceFrom(properties: Record<string, unknown>, path: string): string {
  const acquisition =
    properties.acquisition && typeof properties.acquisition === "object"
      ? (properties.acquisition as Record<string, unknown>)
      : {};
  const rawSource =
    properties.utm_source ??
    properties.source ??
    properties.trafficSource ??
    acquisition.utm_source ??
    acquisition.source;
  if (typeof rawSource === "string" && rawSource.trim()) {
    const cleaned = rawSource.trim().slice(0, 80);
    return /^google$/i.test(cleaned) ? "google" : cleaned;
  }
  if (acquisition.gclid || acquisition.gbraid || acquisition.wbraid || acquisition.gad_source || acquisition.gad_campaignid) {
    return "google";
  }
  const sourceMatch = path.match(/[?&](?:utm_source|source)=([^&]+)/i);
  if (sourceMatch?.[1]) {
    try {
      const cleaned = decodeURIComponent(sourceMatch[1]).trim().slice(0, 80);
      if (cleaned) return /^google$/i.test(cleaned) ? "google" : cleaned;
    } catch {
      const cleaned = sourceMatch[1].trim().slice(0, 80);
      if (cleaned) return /^google$/i.test(cleaned) ? "google" : cleaned;
    }
  }
  if (/[?&](?:gclid|gbraid|wbraid|gad_source|gad_campaignid)=/i.test(path)) {
    return "google";
  }
  return "Direct / unknown";
}

type AdminClassifiableRow = {
  path: string;
  properties: string | null;
  anonymousId: string;
  userId: number | null;
  userEmail: string | null;
  userAgent: string | null;
  ipAddress: string | null;
};

function isDirectAdminOrTestRow(row: AdminClassifiableRow, props: Record<string, unknown>): boolean {
  if (row.path.startsWith("/admin")) return true;
  if (isTargetPcActivity(row.userAgent, row.ipAddress)) return true;
  if (row.userEmail?.toLowerCase() === "admin@edubharat.in") return true;
  if (
    props.isAdmin === true ||
    props.adminActor === true ||
    props.test === true ||
    props.isTest === true ||
    props.environment === "test"
  ) {
    return true;
  }
  return false;
}

async function fetchKnownAdminActorSets() {
  const rows = await db
    .select({
      anonymousId: analyticsEventsTable.anonymousId,
      userId: analyticsEventsTable.userId,
      userEmail: usersTable.email,
      ipAddress: analyticsEventsTable.ipAddress,
      userAgent: analyticsEventsTable.userAgent,
      path: analyticsEventsTable.path,
      properties: analyticsEventsTable.properties,
    })
    .from(analyticsEventsTable)
    .leftJoin(usersTable, eq(analyticsEventsTable.userId, usersTable.id))
    .where(
      or(
        like(analyticsEventsTable.path, "/admin%"),
        eq(usersTable.email, "admin@edubharat.in"),
        eq(analyticsEventsTable.ipAddress, TARGET_PC_IP),
        like(analyticsEventsTable.properties, "%\"isAdmin\":true%"),
        like(analyticsEventsTable.properties, "%\"adminActor\":true%")
      )
    )
    .limit(5000);

  const adminAnonIds = new Set<string>();
  const adminUserIds = new Set<number>();
  for (const row of rows) {
    const props = parseProperties(row.properties);
    if (isDirectAdminOrTestRow(row, props)) {
      if (row.anonymousId && row.anonymousId !== "anon-unknown") adminAnonIds.add(row.anonymousId);
      if (row.userId !== null) adminUserIds.add(row.userId);
    }
  }
  return { adminAnonIds, adminUserIds };
}

function buildCanonicalSourceMap(rows: AdminClassifiableRow[]): Map<string, string> {
  const sourceByVisitor = new Map<string, string>();
  for (const row of rows) {
    const candidate = sourceFrom(parseProperties(row.properties), row.path);
    const existing = sourceByVisitor.get(row.anonymousId);
    if (candidate === "google") {
      sourceByVisitor.set(row.anonymousId, "google");
    } else if (!existing || (existing === "Direct / unknown" && candidate !== "Direct / unknown")) {
      sourceByVisitor.set(row.anonymousId, candidate);
    }
  }
  return sourceByVisitor;
}

// Funnel summary deliberately uses anonymous IDs rather than user IDs so a
// visitor remains one person across the anonymous → OTP/OAuth transition.
router.get("/admin/funnel", requireAdmin, async (req, res) => {
  try {
    const daysRaw = Number(req.query.days ?? 30);
    const days = Number.isFinite(daysRaw) ? Math.max(1, Math.min(180, Math.round(daysRaw))) : 30;
    const sourceFilter = req.query.source === "google" ? "google" : "all";
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const [rows, { adminAnonIds, adminUserIds }] = await Promise.all([
      db
        .select({
          event: analyticsEventsTable.event,
          path: analyticsEventsTable.path,
          properties: analyticsEventsTable.properties,
          anonymousId: analyticsEventsTable.anonymousId,
          userId: analyticsEventsTable.userId,
          userEmail: usersTable.email,
          userAgent: analyticsEventsTable.userAgent,
          ipAddress: analyticsEventsTable.ipAddress,
          createdAt: analyticsEventsTable.createdAt,
        })
        .from(analyticsEventsTable)
        .leftJoin(usersTable, eq(analyticsEventsTable.userId, usersTable.id))
        .where(gte(analyticsEventsTable.createdAt, since))
        .orderBy(desc(analyticsEventsTable.createdAt))
        .limit(20000),
      fetchKnownAdminActorSets(),
    ]);

    linkGoogleFlows(rows);
    const externalRows: typeof rows = [];
    const adminRows: typeof rows = [];
    for (const row of rows) {
      const props = parseProperties(row.properties);
      const isAdminRow =
        isDirectAdminOrTestRow(row, props) ||
        adminAnonIds.has(row.anonymousId) ||
        (row.userId !== null && adminUserIds.has(row.userId));
      if (isAdminRow) {
        adminRows.push(row);
      } else {
        externalRows.push(row);
      }
    }

    const visitorSourceMap = buildCanonicalSourceMap(externalRows);
    const scoped = sourceFilter === "google"
      ? externalRows.filter((row) => visitorSourceMap.get(row.anonymousId) === "google")
      : externalRows;

    const usable = scoped.filter(row => !automationSignal(row.userAgent));
    const unique = (items: typeof usable) => new Set(items.map((row) => row.anonymousId)).size;
    const stageRows = FUNNEL_STAGES.map((stage) => {
      const matching = usable.filter(row => {
        if (row.event !== `funnel_${stage}`) return false;
        if (stage !== "signup_started") return true;
        const method = parseProperties(row.properties).method;
        return method !== "lead_email" && method !== "account_cta";
      });
      return { stage, events: matching.length, uniqueVisitors: unique(matching) };
    });
    const { errors, diagnostics } = funnelDiagnostics(usable, parseProperties, browserFromUserAgent, deviceFromUserAgent);
    const breakdown = (key: "browser" | "device" | "source") => {
      const map = new Map<string, Set<string>>();
      for (const row of usable) {
        const value = key === "browser"
          ? browserFromUserAgent(row.userAgent)
          : key === "device"
            ? deviceFromUserAgent(row.userAgent)
            : (visitorSourceMap.get(row.anonymousId) ?? "Direct / unknown");
        if (!map.has(value)) map.set(value, new Set());
        map.get(value)!.add(row.anonymousId);
      }
      return [...map.entries()]
        .map(([label, ids]) => ({ label, uniqueVisitors: ids.size }))
        .sort((a, b) => b.uniqueVisitors - a.uniqueVisitors);
    };
    const landing = stageRows[0]?.uniqueVisitors ?? 0;
    res.setHeader("Cache-Control", "no-store");
    res.json({
      days,
      source: sourceFilter,
      generatedAt: new Date().toISOString(),
      uniqueVisitors: unique(usable),
      automationExcludedEvents: scoped.length - usable.length,
      adminExcludedEvents: adminRows.length,
      adminExcludedActors: new Set(adminRows.map((row) => row.anonymousId)).size,
      stages: stageRows.map((stage) => ({
        ...stage,
        conversionFromLanding: landing ? Math.round((stage.uniqueVisitors / landing) * 1000) / 10 : 0,
      })),
      errors,
      diagnostics,
      breakdowns: { browser: breakdown("browser"), device: breakdown("device"), source: breakdown("source") },
    });
  } catch (err) {
    logger.error({ err }, "Failed to load funnel summary");
    res.status(500).json({ error: "Could not load funnel summary" });
  }
});

// Admin activity view — separates external visitors (and Google Ads filter) from admin/internal testing.
router.get("/admin/visitor-activity", requireAdmin, async (req, res) => {
  try {
    const scope =
      req.query.scope === "automation" ||
      req.query.scope === "admin" ||
      req.query.scope === "google" ||
      req.query.scope === "mobile" ||
      req.query.scope === "pc"
        ? req.query.scope
        : "visitor";
    const [activities, { adminAnonIds, adminUserIds }] = await Promise.all([
      db
        .select({
          id: analyticsEventsTable.id,
          event: analyticsEventsTable.event,
          path: analyticsEventsTable.path,
          properties: analyticsEventsTable.properties,
          anonymousId: analyticsEventsTable.anonymousId,
          ipAddress: analyticsEventsTable.ipAddress,
          userAgent: analyticsEventsTable.userAgent,
          createdAt: analyticsEventsTable.createdAt,
          userId: analyticsEventsTable.userId,
          userName: usersTable.name,
          userEmail: usersTable.email,
          signupLocation: usersTable.signupLocation,
          lastLoginLocation: usersTable.lastLoginLocation,
        })
        .from(analyticsEventsTable)
        .leftJoin(usersTable, eq(analyticsEventsTable.userId, usersTable.id))
        .orderBy(desc(analyticsEventsTable.createdAt))
        .limit(4000),
      fetchKnownAdminActorSets(),
    ]);

    linkGoogleFlows(activities);
    const isAdminRow = (activity: (typeof activities)[number]) => {
      const props = parseProperties(activity.properties);
      return (
        isDirectAdminOrTestRow(activity, props) ||
        adminAnonIds.has(activity.anonymousId) ||
        (activity.userId !== null && adminUserIds.has(activity.userId))
      );
    };

    const nonAdmin = activities.filter(activity => !isAdminRow(activity));
    const externalActivities = nonAdmin.filter(activity => !automationSignal(activity.userAgent));
    const visitorSourceMap = buildCanonicalSourceMap(externalActivities);

    const scopedActivities = scope === "automation"
      ? nonAdmin.filter(activity => automationSignal(activity.userAgent))
      : scope === "admin"
      ? activities.filter((activity) => isAdminRow(activity))
      : scope === "google"
        ? externalActivities.filter((activity) => visitorSourceMap.get(activity.anonymousId) === "google")
        : scope === "mobile"
          ? externalActivities.filter((activity) => {
              const dev = deviceFromUserAgent(activity.userAgent);
              return dev === "Mobile" || dev === "Tablet";
            })
          : scope === "pc"
            ? activities.filter((activity) => isTargetPcActivity(activity.userAgent, activity.ipAddress))
            : externalActivities;

    const limitedActivities = scopedActivities.slice(0, 2000);
    const activityIps = Array.from(new Set(
      limitedActivities
        .filter((activity) => !activity.lastLoginLocation && !activity.signupLocation && activity.ipAddress)
        .map((activity) => activity.ipAddress as string),
    ));
    const ipLocations = await resolveActivityLocations(activityIps);
    const enrichedActivities = limitedActivities.map(({ signupLocation, lastLoginLocation, ...activity }) => ({
      ...activity,
      automationSignal: automationSignal(activity.userAgent),
      location: lastLoginLocation || signupLocation || (activity.ipAddress ? ipLocations.get(activity.ipAddress) ?? null : null),
    }));
    res.setHeader("Cache-Control", "no-store");
    res.json({ activities: enrichedActivities });
  } catch (err) {
    logger.error({ err }, "Failed to load visitor activity");
    res.status(500).json({ error: "Failed to load visitor activity" });
  }
});

router.delete("/admin/visitor-activity", requireAdmin, async (req, res) => {
  const ids = Array.isArray(req.body?.ids)
    ? req.body.ids.filter((id: unknown): id is number => typeof id === "number" && Number.isInteger(id) && id > 0).slice(0, 500)
    : [];
  if (!ids.length) {
    res.status(400).json({ error: "Choose at least one activity row to delete." });
    return;
  }
  try {
    const deleted = await db
      .delete(analyticsEventsTable)
      .where(and(inArray(analyticsEventsTable.id, ids)));
    res.json({ ok: true, deleted: ids.length });
  } catch (err) {
    logger.error({ err }, "Failed to delete activity events");
    res.status(500).json({ error: "Failed to delete activity rows" });
  }
});

router.post("/feedback", async (req, res) => {
  const parse = feedbackSchema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "Invalid feedback payload" });
    return;
  }
  const { anonymousId, rating, sentiment, tags, comment, kind, mode, tutorId, language, elapsedSeconds } = parse.data;
  const userId = req.session?.userId ?? null;
  req.log.info({ userId, kind, rating, sentiment, tags, mode, tutorId, language, elapsedSeconds }, "[user-feedback] received");
  try {
    await saveActivity(req, [{
      anonymousId: anonymousId || "guest",
      event: "user_feedback",
      path: "/english-guru",
      properties: {
        userId,
        kind,
        rating: rating ?? null,
        sentiment: sentiment ?? null,
        tags: tags ?? [],
        comment: comment?.trim() || null,
        mode: mode ?? null,
        tutorId: tutorId ?? null,
        language: language ?? null,
        elapsedSeconds: elapsedSeconds ?? null,
      },
    }]);
    res.json({ ok: true, persisted: true });
  } catch (error) {
    reportActivityFailure(error);
    res.json({ ok: true, persisted: false });
  }
});

router.post("/analytics/web-vitals", async (req, res) => {
  const parse = webVitalSchema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "Invalid web vital payload" });
    return;
  }
  const userId = req.user ? (req.user as { id: number }).id : null;
  const { anonymousId, name, value, rating, delta, navigationType, path } = parse.data;
  try {
    await db.insert(webVitalsTable).values({
      userId,
      anonymousId,
      name,
      value: String(value),
      rating,
      delta: delta !== undefined ? String(delta) : null,
      navigationType,
      path,
    });
    res.json({ ok: true });
  } catch (err) {
    logger.error({ err }, "Failed to insert web vital");
    res.status(500).json({ error: "Failed to store web vital" });
  }
});

export default router;
