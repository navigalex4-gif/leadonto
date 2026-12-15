import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Activity, BarChart3, CheckSquare, Clock3, Download, Globe2, Loader2, MapPin, RefreshCw, Search, Trash2, UserRound, Users } from "lucide-react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { PageMeta } from "@/components/page-meta";
import { FunnelDiagnostics, type FunnelDiagnostic } from "@/components/funnel-diagnostics";
import { AdminNav } from "@/components/admin-nav";
import { useAuth } from "@/lib/use-auth";
import { downloadCsv } from "@/lib/export-data";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";

type ActivityRow = {
  automationSignal?: string | null;
  id: number;
  event: string;
  path: string;
  properties: string | null;
  anonymousId: string;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
  userId: number | null;
  userName: string | null;
  userEmail: string | null;
  location: string | null;
};

type FunnelSummary = {
  days: number;
  source?: "all" | "google";
  uniqueVisitors: number;
  adminExcludedEvents?: number;
  adminExcludedActors?: number;
  stages: { stage: string; events: number; uniqueVisitors: number; conversionFromLanding: number }[];
  errors: Record<string, number>;
  diagnostics?: FunnelDiagnostic[];
  breakdowns: Record<string, { label: string; uniqueVisitors: number }[]>;
};

type ActivityTab = "visitors" | "automation" | "admin";

type ActivitySession = {
  key: string;
  rows: ActivityRow[];
  firstAt: string;
  lastAt: string;
  visitorId: string;
  ipAddress: string | null;
  location: string | null;
  userAgent: string | null;
  userId: number | null;
  userName: string | null;
  userEmail: string | null;
  paths: string[];
};

function fmt(iso: string): string {
  try {
    return new Date(iso).toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return "—";
  }
}

function funnelLabel(value: string): string {
  return value.replace(/^communication_check_/, "check ").replace(/_/g, " ");
}

const SESSION_GAP_MS = 30 * 60 * 1000;

const SERVICE_NAMES = new Map([
  ["english-guru", "English Guru"], ["ad/english", "English Guru"], ["lp/speak", "English Guru"],
  ["interview-ace", "Interview Ace"], ["ad/interview", "Interview Ace"],
  ["rozgar-samachar", "Jobs"], ["resume-intelligence", "Resume Intelligence"],
  ["communication-check", "Communication Check"], ["learning-journey", "Learning Journey"],
  ["progress", "My Progress"], ["tools-pro", "Tools Pro"], ["history", "History"],
  ["login", "Sign-in"], ["profile", "Profile"], ["pricing", "Pricing"],
  ["buy-credits", "Credits"], ["credits", "Credits"], ["b2b", "Business portal"],
  ["b2b-interview", "Business interview"], ["", "Home"],
]);

function serviceName(path: string) {
  const route = path.split(/[?#]/)[0]?.replace(/^\/+|\/+$/g, "") ?? "";
  return SERVICE_NAMES.get(route) ?? SERVICE_NAMES.get(route.split("/")[0]!) ?? "Other pages";
}

function measuredMs(row: ActivityRow) {
  if (row.event !== "service_time") return 0;
  try {
    const ms = JSON.parse(row.properties ?? "{}")?.durationMs;
    return Number.isSafeInteger(ms) && ms > 0 && ms <= 120_000 ? Number(ms) : 0;
  } catch {
    return 0;
  }
}

// First production release with foreground measurement, 14 December 2026 IST.
const TIMING_START = Date.parse("2026-12-14T05:28:00Z");

function recentInputMs(row: ActivityRow): number | null {
  const duration = measuredMs(row);
  if (!duration) return null;
  const ms = JSON.parse(row.properties!)?.activeMs;
  return Number.isSafeInteger(ms) && ms >= 0 && ms <= duration ? ms : null;
}

function timeStatus(row: ActivityRow) {
  if (measuredMs(row)) return "Measured";
  if (row.path.startsWith("/admin")) return "Admin page excluded";
  if (Date.parse(row.createdAt) < TIMING_START) return "Before tracking began";
  return "No timing sample received";
}

function durationLabel(ms: number) {
  if (ms === 0) return "0s";
  if (ms < 1000) return "<1s";
  const seconds = Math.floor(ms / 1000);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  return [hours && `${hours}h`, minutes && `${minutes}m`, `${seconds % 60}s`].filter(Boolean).join(" ");
}

function usageSummary(rows: ActivityRow[]) {
  const services = new Map<string, number>();
  let total = 0;
  let input = 0;
  let coverage = 0;
  for (const row of rows) {
    const ms = measuredMs(row);
    if (!ms) continue;
    const service = serviceName(row.path);
    services.set(service, (services.get(service) ?? 0) + ms);
    total += ms;
    const recent = recentInputMs(row);
    if (recent !== null) { input += recent; coverage += ms; }
  }
  const breakdown = [...services].sort((a, b) => b[1] - a[1])
    .map(([service, ms]) => `${service} ${durationLabel(ms)}`).join(" · ");
  if (!total) return "";
  const activity = coverage
    ? " · Recent input " + durationLabel(input) + (coverage < total ? " of " + durationLabel(coverage) + " sampled" : "")
    : " · Input data unavailable";
  return durationLabel(total) + " focused" + activity + " · " + breakdown;
}

function visitorKey(session: ActivitySession) {
  return session.userId ? `user-${session.userId}` : `guest-${session.visitorId}`;
}

function groupIntoSessions(rows: ActivityRow[]): ActivitySession[] {
  const sorted = [...rows].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  const sessions: ActivitySession[] = [];
  const activeByVisitor = new Map<string, ActivitySession>();

  for (const row of sorted) {
    const previous = activeByVisitor.get(row.anonymousId);
    const previousTime = previous ? new Date(previous.lastAt).getTime() : 0;
    const currentTime = new Date(row.createdAt).getTime();
    const sameAccount = !previous?.userId || !row.userId || previous.userId === row.userId;
    const sameIp = !previous?.ipAddress || !row.ipAddress || previous.ipAddress === row.ipAddress;
    const isContinuation = Boolean(previous) &&
      currentTime - previousTime <= SESSION_GAP_MS &&
      sameAccount &&
      sameIp;

    const session = isContinuation && previous
      ? previous
      : {
          key: `${row.anonymousId}-${row.id}`,
          rows: [],
          firstAt: row.createdAt,
          lastAt: row.createdAt,
          visitorId: row.anonymousId,
          ipAddress: row.ipAddress,
          location: row.location,
          userAgent: row.userAgent,
          userId: row.userId,
          userName: row.userName,
          userEmail: row.userEmail,
          paths: [],
        };

    session.rows.push(row);
    session.firstAt = session.rows[0]!.createdAt;
    session.lastAt = row.createdAt;
    session.ipAddress ||= row.ipAddress;
    session.location ||= row.location;
    session.userAgent ||= row.userAgent;
    session.userId ||= row.userId;
    session.userName ||= row.userName;
    session.userEmail ||= row.userEmail;
    if (row.path && !session.paths.includes(row.path)) session.paths.push(row.path);
    if (!isContinuation) sessions.push(session);
    activeByVisitor.set(row.anonymousId, session);
  }

  return sessions
    .map((session) => ({ ...session, rows: [...session.rows].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()) }))
    .sort((a, b) => new Date(b.lastAt).getTime() - new Date(a.lastAt).getTime());
}

export default function AdminActivity() {
  const { user, isLoading } = useAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [rows, setRows] = useState<ActivityRow[]>([]);
  const [query, setQuery] = useState("");
  const [eventFilter, setEventFilter] = useState("all");
  const [visitorFilter, setVisitorFilter] = useState<"all" | "anonymous" | "signed-in">("all");
  const [locationFilters, setLocationFilters] = useState<string[]>([]);
  const [activityTab, setActivityTab] = useState<ActivityTab>("visitors");
  const [sourceScope, setSourceScope] = useState<"all" | "google">("all");
  const [funnelDays, setFunnelDays] = useState("30");
  const [funnelSummary, setFunnelSummary] = useState<FunnelSummary | null>(null);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const isAdmin = user?.isAdmin === true;

  const requestNumber = useRef(0);
  const fetchActivity = useCallback(async () => {
    const request = ++requestNumber.current;
    setFetching(true);
    try {
      const scope = activityTab !== "visitors" ? activityTab : sourceScope === "google" ? "google" : "visitor";
      const res = await fetch(`${BASE}/api/admin/visitor-activity?scope=${scope}`, { credentials: "include" });
      if (!res.ok) {
        toast({ title: "Failed to load activity", variant: "destructive" });
        return;
      }
      const data = (await res.json()) as { activities?: ActivityRow[] };
      if (request !== requestNumber.current) return;
      setRows(data.activities ?? []);
      setSelectedIds([]);
    } catch {
      toast({ title: "Network error", variant: "destructive" });
    } finally {
      if (request === requestNumber.current) setFetching(false);
    }
  }, [activityTab, sourceScope, toast]);

  const funnelRequest = useRef(0);
  const fetchFunnel = useCallback(async () => {
    const request = ++funnelRequest.current;
    try {
      const response = await fetch(`${BASE}/api/admin/funnel?days=${funnelDays}&source=${sourceScope}`, { credentials: "include" });
      const data = await response.json() as FunnelSummary & { error?: string };
      if (!response.ok) throw new Error(data.error || "Could not load acquisition funnel");
      if (request === funnelRequest.current) setFunnelSummary(data);
    } catch (error) {
      toast({ title: "Could not load acquisition funnel", description: error instanceof Error ? error.message : "Try again.", variant: "destructive" });
    }
  }, [funnelDays, sourceScope, toast]);

  useEffect(() => {
    if (!isLoading && !isAdmin) navigate("/");
  }, [isLoading, isAdmin, navigate]);

  useEffect(() => {
    if (isAdmin) void fetchActivity();
  }, [isAdmin, fetchActivity]);

  useEffect(() => {
    if (isAdmin && activityTab === "visitors") void fetchFunnel();
  }, [activityTab, fetchFunnel, isAdmin]);

  const deleteSelected = async () => {
    if (!selectedIds.length || deleting) return;
    setDeleting(true);
    try {
      const res = await fetch(`${BASE}/api/admin/visitor-activity`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ ids: selectedIds }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast({ title: data.error || "Failed to delete activity", variant: "destructive" });
        return;
      }
      setRows((current) => current.filter((row) => !selectedIds.includes(row.id)));
      setSelectedIds([]);
      toast({ title: "Activity deleted", description: `${selectedIds.length} row${selectedIds.length === 1 ? "" : "s"} removed.` });
    } catch {
      toast({ title: "Network error while deleting activity", variant: "destructive" });
    } finally {
      setDeleting(false);
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (eventFilter !== "all" && row.event !== eventFilter) return false;
      if (visitorFilter === "anonymous" && row.userId !== null) return false;
      if (visitorFilter === "signed-in" && row.userId === null) return false;
      if (locationFilters.length > 0 && !locationFilters.includes(row.location || "Location unavailable")) return false;
      if (!q) return true;
      return [row.event, row.path, row.ipAddress, row.location, row.anonymousId, row.userName, row.userEmail, row.userAgent]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q));
    });
  }, [rows, query, eventFilter, visitorFilter, locationFilters]);

  // A search can match just one event. Keep the time for its entire session.
  const sessions = useMemo(() => {
    const matches = new Set(filtered.map((row) => row.id));
    return groupIntoSessions(rows).flatMap((session) => {
      const visible = session.rows.filter((row) => matches.has(row.id));
      return visible.length ? [{ ...session, rows: visible, usage: usageSummary(session.rows), allRows: session.rows }] : [];
    });
  }, [rows, filtered]);

  const visitorUsage = useMemo(() => {
    const grouped = new Map<string, ActivityRow[]>();
    for (const session of sessions) {
      const key = visitorKey(session);
      const records = grouped.get(key) ?? [];
      records.push(...session.allRows);
      grouped.set(key, records);
    }
    return new Map([...grouped].map(([key, records]) => [key, usageSummary(records)]));
  }, [sessions]);

  const eventOptions = useMemo(
    () => Array.from(new Set(rows.map((row) => row.event))).sort(),
    [rows],
  );
  const locationOptions = useMemo(
    () => Array.from(new Set(rows.map((row) => row.location || "Location unavailable"))).sort(),
    [rows],
  );
  const allLocationsSelected = locationFilters.length === 0;
  const timingByEvent = useMemo(() => {
    const result = new Map<number, string>();
    for (const session of sessions) {
      const status = session.usage || timeStatus(session.allRows[session.allRows.length - 1]!);
      for (const row of session.rows) result.set(row.id, status);
    }
    return result;
  }, [sessions]);
  const allVisibleSelected = sessions.length > 0 && sessions.every((session) => session.rows.every((row) => selectedIds.includes(row.id)));
  const scopeLabel = activityTab === "automation" ? "Suspected automation" : activityTab === "admin" ? "Admin Activity" : sourceScope === "google" ? "Google Ads Visitors" : "Unique Visitors";
  const scopeDescription = activityTab === "automation"
    ? "These browsers identify as scripts, crawlers or automated tools. They are excluded from visitor and conversion totals."
    : activityTab === "admin"
    ? "Admin logins, /admin pages, and all testing sessions from admin PC or mobile devices are isolated here — never counted in Unique Visitors or Google Ads funnel reports."
    : sourceScope === "google"
      ? "Showing only Google Ads (utm_source=google / gclid) external visitors. Admin and internal test sessions are automatically moved to the Admin Activity tab."
      : "Visitor activity excludes recognised automation and admin tests. Unflagged visits can still include bots.";
  const funnelExportRows = funnelSummary
    ? [
        ...funnelSummary.stages.map((stage) => ({ type: "stage", ...stage })),
        ...Object.entries(funnelSummary.breakdowns).flatMap(([type, items]) => items.map((item) => ({ type, stage: item.label, events: "", uniqueVisitors: item.uniqueVisitors, conversionFromLanding: "" }))),
        ...(funnelSummary.diagnostics?.map(({ kind, event, ...details }) => ({ type: kind, stage: event, ...details }))
          ?? Object.entries(funnelSummary.errors).map(([stage, events]) => ({ type: "error", stage, events }))),
      ]
    : [];

  const prettyProperties = (properties: string | null) => {
    if (!properties) return "No additional event data";
    try {
      return JSON.stringify(JSON.parse(properties), null, 2);
    } catch {
      return properties;
    }
  };

  if (isLoading) {
    return <div className="flex min-h-[60vh] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;
  }
  if (!isAdmin) return null;

  return (
    <div className="container mx-auto max-w-5xl px-4 py-8 lg:grid lg:grid-cols-[12rem_minmax(0,1fr)] lg:items-start lg:gap-6">
      <PageMeta title="Activity · Admin · Lead Onto" description="Anonymous visitor and signed-in activity" />
      <AdminNav />

      <main className="min-w-0">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Activity className="h-6 w-6 text-primary" />
            <h1 className="font-display text-2xl font-bold text-secondary">{scopeLabel}</h1>
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-bold text-secondary">{sessions.length} sessions</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
            <Button
            size="sm"
            className="font-semibold"
            onClick={() => downloadCsv(filtered.map((row) => ({
            id: row.id, event: row.event, path: row.path, anonymousId: row.anonymousId,
            userId: row.userId, userName: row.userName, userEmail: row.userEmail,
             ipAddress: row.ipAddress, location: row.location, userAgent: row.userAgent, createdAt: row.createdAt,
            service: serviceName(row.path), foregroundSeconds: measuredMs(row) / 1000 || "",
            recentInputSeconds: recentInputMs(row) === null ? "" : recentInputMs(row)! / 1000,
            timingStatus: row.event === "service_time" ? timeStatus(row) : "See session timing",
            sessionTiming: timingByEvent.get(row.id),
            traffic: row.automationSignal || (activityTab === "admin" ? "Admin or test" : "Unflagged"),
            properties: row.properties,
          })), "edubharat-activity")}
            disabled={!filtered.length}
          >
            <Download className="mr-1.5 h-4 w-4" />Download CSV
          </Button>
          <Button variant="outline" size="sm" onClick={() => { void fetchActivity(); if (activityTab === "visitors") void fetchFunnel(); }} disabled={fetching}>
            <RefreshCw className={`mr-1.5 h-4 w-4 ${fetching ? "animate-spin" : ""}`} />Refresh
          </Button>
           <Button variant="outline" size="sm" onClick={() => void deleteSelected()} disabled={!selectedIds.length || deleting || activityTab !== "admin"}>
             {deleting ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Trash2 className="mr-1.5 h-4 w-4" />}
             Delete{selectedIds.length ? ` (${selectedIds.length})` : ""}
           </Button>
        </div>
      </div>

        <div className="mb-4 flex flex-wrap gap-2 rounded-xl border border-border bg-card p-2" role="tablist" aria-label="Activity type">
         {([
            ["visitors", "Unique Visitors"],
            ["automation", "Suspected automation"],
            ["admin", "Admin Activity"],
         ] as const).map(([scope, label]) => (
           <button
             key={scope}
             type="button"
             role="tab"
              aria-selected={activityTab === scope}
             onClick={() => {
                if (scope === activityTab) return;
                setRows([]);
                setSelectedIds([]);
                setActivityTab(scope);
               setEventFilter("all");
               setVisitorFilter("all");
               setLocationFilters([]);
             }}
             className={`rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                activityTab === scope
                 ? "bg-primary text-primary-foreground shadow-sm"
                 : "text-muted-foreground hover:bg-muted hover:text-secondary"
             }`}
           >
             {label}
           </button>
         ))}
       </div>
        <p className="mb-4 text-sm text-muted-foreground">{scopeDescription} Select a row to view its full data.</p>

        {activityTab !== "admin" && (
          <div className="mb-4 rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
            <strong className="text-secondary">{sessions.filter(session => session.usage).length} of {sessions.length} sessions with measured time</strong>
            <p className="mt-1">Focus time includes reading and idle time. Recent input counts up to 30 seconds after a tap, click, keypress or wheel movement. Voice-only practice can show zero input.</p>
            <p>Tracking began 14 Dec 2026. Background tabs, interrupted exits and missed reports can leave gaps. Missing time is unknown.</p>
          </div>
        )}

        {activityTab === "visitors" && (
          <Card className="mb-5">
            <CardContent className="p-4">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="h-5 w-5 text-primary" />
                    <div>
                      <h2 className="font-display text-lg font-bold text-secondary">
                        {sourceScope === "google" ? "Google Ads acquisition funnel" : "Acquisition funnel"}
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        Visitor conversion ({sourceScope === "google" ? "Google Ads traffic only" : "all external sources"}).
                        {funnelSummary?.adminExcludedEvents ? ` ${funnelSummary.adminExcludedEvents} admin/test events isolated in Admin Activity tab.` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex rounded-lg border border-border bg-muted/30 p-0.5 text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => setSourceScope("all")}
                        className={`rounded-md px-2.5 py-1 transition-colors ${sourceScope === "all" ? "bg-background text-secondary shadow-sm" : "text-muted-foreground hover:text-secondary"}`}
                      >
                        All sources
                      </button>
                      <button
                        type="button"
                        onClick={() => setSourceScope("google")}
                        className={`rounded-md px-2.5 py-1 transition-colors ${sourceScope === "google" ? "bg-background text-primary shadow-sm" : "text-muted-foreground hover:text-secondary"}`}
                      >
                        Google Ads
                      </button>
                    </div>
                    <label className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                      Duration
                      <input
                        aria-label="Acquisition funnel duration in days"
                        type="number"
                        min="1"
                        max="180"
                        value={funnelDays}
                        onChange={(event) => setFunnelDays(event.target.value)}
                        onBlur={() => void fetchFunnel()}
                        onKeyDown={(event) => { if (event.key === "Enter") void fetchFunnel(); }}
                        className="w-20 rounded-md border border-border bg-background px-2 py-1.5 text-sm font-normal text-secondary"
                      />
                      <span>days</span>
                    </label>
                    <Button variant="outline" size="sm" onClick={() => void fetchFunnel()} disabled={fetching}>
                      <RefreshCw className={`mr-1.5 h-4 w-4 ${fetching ? "animate-spin" : ""}`} />Refresh
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => downloadCsv(funnelExportRows, sourceScope === "google" ? "leadonto-google-ads-funnel" : "leadonto-acquisition-funnel")} disabled={!funnelExportRows.length}>
                      <Download className="mr-1.5 h-4 w-4" />Download CSV
                    </Button>
                  </div>
                </div>
                {funnelSummary ? (
                  <div className="space-y-3">
                    <div className="grid gap-2 sm:grid-cols-3">
                      <div className="rounded-lg border border-border bg-muted/20 p-3"><Users className="h-4 w-4 text-primary" /><p className="mt-1 text-2xl font-extrabold text-secondary">{funnelSummary.uniqueVisitors}</p><p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Unique visitors</p></div>
                      <div className="rounded-lg border border-border bg-muted/20 p-3"><p className="text-2xl font-extrabold text-secondary">{funnelSummary.stages.find((stage) => stage.stage === "account_created")?.uniqueVisitors ?? 0}</p><p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Accounts created</p></div>
                      <div className="rounded-lg border border-border bg-muted/20 p-3"><p className="text-2xl font-extrabold text-secondary">{funnelSummary.stages.find((stage) => stage.stage === "payment_succeeded")?.uniqueVisitors ?? 0}</p><p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Purchases completed</p></div>
                    </div>
                    <div className="rounded-lg border border-border p-3">
                      <h3 className="mb-2 text-sm font-bold text-secondary">Stage conversion</h3>
                      <div className="space-y-2">{funnelSummary.stages.map((stage) => <div key={stage.stage} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 text-xs"><span className="font-semibold capitalize text-secondary">{funnelLabel(stage.stage)}</span><span className="text-muted-foreground">{stage.uniqueVisitors} visitors · {stage.events} events</span><span className="font-bold text-primary">{stage.conversionFromLanding}%</span></div>)}</div>
                    </div>
                    <div className="grid gap-3 md:grid-cols-3">
                      {(["source", "device", "browser"] as const).map((kind) => (
                        <div key={kind} className="rounded-lg border border-border p-3 text-xs">
                          <h4 className="mb-1.5 font-bold capitalize text-secondary">{kind}</h4>
                          {(funnelSummary.breakdowns[kind] ?? []).length ? (
                            <div className="space-y-1">
                              {funnelSummary.breakdowns[kind]!.map((item) => (
                                <div key={item.label} className="flex justify-between gap-2">
                                  <span className="truncate text-secondary">{item.label}</span>
                                  <span className="font-bold text-muted-foreground">{item.uniqueVisitors}</span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="text-muted-foreground">No data yet.</p>
                          )}
                        </div>
                      ))}
                    </div>
                    <FunnelDiagnostics summary={funnelSummary} />
                  </div>
                ) : <p className="py-4 text-sm text-muted-foreground">Loading acquisition funnel…</p>}
            </CardContent>
          </Card>
        )}

      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          className="pl-9"
          placeholder="Search by IP, route, event, visitor or user…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
       <div className="mb-4 rounded-xl border border-border bg-muted/20">
         <button type="button" className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left" onClick={() => setFiltersOpen((open) => !open)} aria-expanded={filtersOpen}>
           <span className="text-xs font-bold uppercase tracking-wide text-secondary">Filter activity</span>
            <span className="text-xs text-muted-foreground">{sessions.length} sessions · {filtered.length} events · {filtersOpen ? "Hide" : "Show"}</span>
         </button>
         {filtersOpen && <div className="border-t border-border p-3">
         <div className="mb-2 grid gap-2 sm:grid-cols-4">
           <label htmlFor="activity-event-filter" className="text-xs font-semibold text-muted-foreground">
             Event type
             <select
               id="activity-event-filter"
               className="mt-1 block w-full rounded-md border border-border bg-background px-3 py-2 text-sm font-normal text-secondary"
               value={eventFilter}
               onChange={(event) => setEventFilter(event.target.value)}
             >
               <option value="all">All events</option>
               {eventOptions.map((event) => <option key={event} value={event}>{event}</option>)}
             </select>
           </label>
           <label htmlFor="activity-visitor-filter" className="text-xs font-semibold text-muted-foreground">
             Visitor type
             <select
               id="activity-visitor-filter"
               className="mt-1 block w-full rounded-md border border-border bg-background px-3 py-2 text-sm font-normal text-secondary"
               value={visitorFilter}
               onChange={(event) => setVisitorFilter(event.target.value as typeof visitorFilter)}
             >
               <option value="all">All visitors</option>
               <option value="anonymous">Anonymous visitors</option>
               <option value="signed-in">Signed-in users</option>
             </select>
           </label>
           <label htmlFor="activity-location-filter" className="text-xs font-semibold text-muted-foreground">
             Location
             <details className="group relative mt-1">
               <summary id="activity-location-filter" className="flex cursor-pointer list-none items-center justify-between rounded-md border border-border bg-background px-3 py-2 text-sm font-normal text-secondary [&::-webkit-details-marker]:hidden">
                 <span>{allLocationsSelected ? "All locations" : `${locationFilters.length} location${locationFilters.length === 1 ? "" : "s"} selected`}</span>
                 <span className="text-xs text-muted-foreground transition-transform group-open:rotate-180">⌄</span>
               </summary>
               <div className="absolute left-0 right-0 z-30 mt-1 max-h-64 overflow-y-auto rounded-md border border-border bg-background p-2 shadow-xl">
                 <label className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm font-semibold text-secondary hover:bg-muted">
                   <input type="checkbox" checked={allLocationsSelected} onChange={(event) => setLocationFilters(event.target.checked ? [] : locationOptions)} className="h-4 w-4 accent-primary" />
                   All locations
                 </label>
                 <div className="my-1 border-t border-border" />
                 {locationOptions.map((location) => (
                   <label key={location} className="flex cursor-pointer items-start gap-2 rounded px-2 py-1.5 text-sm font-normal text-secondary hover:bg-muted">
                     <input
                       type="checkbox"
                       checked={allLocationsSelected || locationFilters.includes(location)}
                       onChange={(event) => {
                         setLocationFilters((current) => {
                           if (allLocationsSelected) return event.target.checked ? [] : locationOptions.filter((item) => item !== location);
                           const next = event.target.checked ? [...current, location] : current.filter((selected) => selected !== location);
                           return next.length === locationOptions.length ? [] : next;
                         });
                       }}
                       className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
                     />
                     <span>{location}</span>
                   </label>
                 ))}
               </div>
             </details>
           </label>
         </div>
         </div>}
      </div>

       {fetching && rows.length === 0 ? (
        <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
       ) : sessions.length === 0 ? (
        <Card><CardContent className="py-12 text-center text-muted-foreground">No {scopeLabel.toLowerCase()} found.</CardContent></Card>
      ) : (
        <div className="space-y-2">
           <div className="flex items-center justify-between rounded-lg border border-border bg-card px-3 py-2 text-xs">
             <label className="flex cursor-pointer items-center gap-2 font-semibold text-secondary">
                <input type="checkbox" checked={allVisibleSelected} onChange={(event) => setSelectedIds(event.target.checked ? sessions.flatMap((session) => session.rows.map((row) => row.id)) : [])} className="h-4 w-4 accent-primary" />
                <CheckSquare className="h-3.5 w-3.5 text-primary" />Select all sessions
             </label>
              <span className="text-muted-foreground">{selectedIds.length} events selected</span>
           </div>
            {sessions.map((session) => (
              <Card key={session.key}>
               <CardContent className="p-3">
                 <div className="flex items-start gap-3">
                    <input type="checkbox" aria-label={`Select session ${session.key}`} checked={session.rows.every((row) => selectedIds.includes(row.id))} onChange={(event) => setSelectedIds((current) => event.target.checked ? [...new Set([...current, ...session.rows.map((row) => row.id)])] : current.filter((id) => !session.rows.some((row) => row.id === id)))} className="mt-1 h-4 w-4 accent-primary" />
                   <details className="min-w-0 flex-1 group">
                     <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                       <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">Session</span>
                          {session.userId ? (
                            <span className="inline-flex items-center gap-1 text-xs text-emerald-700"><UserRound className="h-3 w-3" />{session.userName || session.userEmail || `User ${session.userId}`}</span>
                         ) : (
                           <span className="text-xs text-muted-foreground">Anonymous visitor</span>
                         )}
                          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">{session.rows.length} events</span>
                          <span className="ml-auto text-xs font-semibold text-muted-foreground group-open:text-primary">View details⌄</span>
                       </div>
                        <div className="mt-2 grid gap-x-4 gap-y-1 text-xs text-muted-foreground sm:grid-cols-2">
                          <span><Clock3 className="mr-1 inline h-3 w-3" />{fmt(session.firstAt)} – {fmt(session.lastAt)}</span>
                          <span><Globe2 className="mr-1 inline h-3 w-3" />IP: {session.ipAddress || "Not recorded"}</span>
                          <span><MapPin className="mr-1 inline h-3 w-3" />{session.location || "Location unavailable"}</span>
                          <span className="truncate" title={session.userAgent || undefined}>Device: {session.userAgent || "User agent not recorded"}</span>
                        </div>
                        {session.allRows[0]?.automationSignal && (
                          <p className="mt-2 text-xs font-semibold text-orange-800">{session.allRows[0].automationSignal}</p>
                        )}
                        {session.usage ? (
                          <p className="mt-2 text-sm text-emerald-800">
                            <strong>Time in app</strong> · {session.usage}
                          </p>
                        ) : (
                          <p className="mt-2 text-xs text-muted-foreground">Time unavailable · {timeStatus(session.allRows[session.allRows.length - 1]!)}</p>
                        )}
                        <p className="mt-2 truncate text-xs font-semibold text-secondary" title={session.paths.join(", ")}>Activity: {session.paths.slice(0, 3).join(" · ")}{session.paths.length > 3 ? ` +${session.paths.length - 3} more` : ""}</p>
                     </summary>
                      <div className="mt-3 max-h-96 overflow-y-auto border-l-4 border-primary/30 pl-3 pr-2" style={{ scrollbarColor: "hsl(var(--primary)) transparent", scrollbarWidth: "thin" }}>
                        <div className="mb-3 grid gap-2 border-b border-border pb-3 text-xs text-muted-foreground sm:grid-cols-2">
                          <span className="break-all">Visitor: {session.visitorId}</span>
                          <span className="break-all">{session.userEmail || session.userName || "Anonymous visitor"}</span>
                          {visitorUsage.get(visitorKey(session)) && (
                            <div className="sm:col-span-2 rounded-lg bg-muted p-3">
                              <strong className="text-secondary">Visitor time across matching sessions</strong>
                              <p className="my-1 text-secondary">{visitorUsage.get(visitorKey(session))}</p>
                              Measured while the page was visible and focused. Includes only loaded sessions with timing data.
                            </div>
                          )}
                          <span className="sm:col-span-2">Event timeline · {session.rows.length} events, oldest first</span>
                        </div>
                        <div className="space-y-3">
                          {session.rows.map((row) => (
                            <div key={row.id} className="border-b border-border/70 pb-3 last:border-0 last:pb-0">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-semibold text-secondary">{measuredMs(row) ? `${serviceName(row.path)} · ${durationLabel(measuredMs(row))}` : row.event}</span>
                                <span className="text-xs text-muted-foreground">{fmt(row.createdAt)}</span>
                              </div>
                              <p className="mt-1 text-xs text-muted-foreground">Page: {row.path}</p>
                              <div className="mt-2 grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
                                <span>IP: {row.ipAddress || "Not recorded"}</span>
                                <span>Location: {row.location || "Location unavailable"}</span>
                                <span className="break-all sm:col-span-2">Event data: <pre className="mt-1 whitespace-pre-wrap break-words rounded-md bg-muted/50 p-2 font-mono">{prettyProperties(row.properties)}</pre></span>
                              </div>
                            </div>
                          ))}
                        </div>
                     </div>
                   </details>
                 </div>
               </CardContent>
             </Card>
           ))}
        </div>
      )}
      </main>
    </div>
  );
}