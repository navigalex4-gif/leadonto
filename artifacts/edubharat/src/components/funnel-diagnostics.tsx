export type FunnelDiagnostic = {
  kind: "error" | "access" | "legacy" | "handoff";
  event: string;
  reason: string;
  browser: string;
  device: string;
  events: number;
  recent: number;
  lastSeen: string;
};

type Summary = {
  days: number;
  automationExcludedEvents?: number;
  errors: Record<string, number>;
  diagnostics?: FunnelDiagnostic[];
};

const dateFormat = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric",
  hour: "numeric", minute: "2-digit", hour12: true,
});

function DiagnosticList({ rows }: { rows: FunnelDiagnostic[] }) {
  return (
    <ul className="divide-y divide-slate-200">
      {rows.map((row) => (
        <li key={JSON.stringify([row.event, row.reason, row.browser, row.device])}
          className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2 text-sm">
          <div>
            <div className="font-semibold text-slate-900">{row.reason} · {row.events}</div>
            <div className="text-xs text-slate-600">{row.browser} · {row.device}</div>
          </div>
          <div className="text-xs text-slate-600">
            <div className="font-medium">{row.recent} in the last 24 hours</div>
            Last seen <time dateTime={row.lastSeen}>{dateFormat.format(new Date(row.lastSeen))} IST</time>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function FunnelDiagnostics({ summary }: { summary: Summary }) {
  const period = summary.days === 1 ? "Last 24 hours" : "Last " + summary.days + " days";
  const failures = summary.diagnostics?.filter(row => row.kind === "error") ?? [];
  const activity = summary.diagnostics?.filter(row => row.kind !== "error") ?? [];
  const count = Object.values(summary.errors).reduce((total, value) => total + value, 0);
  const recent = failures.reduce((total, row) => total + row.recent, 0);
  return (
    <section aria-label="Funnel diagnostics" className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-slate-900">Funnel errors · {count} · {period}</h3>
        {summary.diagnostics && summary.days > 1 && (
          <span className={recent ? "text-sm font-semibold text-red-700" : "text-sm text-slate-600"}>
            {recent} in the last 24 hours
          </span>
        )}
      </div>
      <p className="text-xs text-slate-600">
        {summary.automationExcludedEvents ?? 0} suspected automated events excluded.
        Google starts count when the sign-in server accepts the browser. Taps are listed separately.
      </p>
      {failures.length ? <DiagnosticList rows={failures} /> : count > 0 ? (
        Object.entries(summary.errors).map(([event, total]) => (
          <p className="text-sm" key={event}>{event.replace(/_/g, " ")} · {total}</p>
        ))
      ) : <p className="text-sm text-slate-600">No technical errors recorded in this period.</p>}
      {activity.length > 0 && (
        <div className="border-t border-slate-200 pt-3">
          <h3 className="text-sm font-bold text-slate-900">Sign-in activity · {period}</h3>
          {activity.some(row => row.kind === "legacy") && (
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              The old tracker labelled every in-app login page view as “WebView blocked”, even before a sign-in attempt.
            </p>
          )}
          <DiagnosticList rows={activity} />
        </div>
      )}
    </section>
  );
}
