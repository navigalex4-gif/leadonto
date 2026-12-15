type Event = {
  event: string;
  properties: string | null;
  userAgent: string | null;
  createdAt: Date;
};

type Issue = {
  kind: "error" | "access" | "legacy" | "handoff";
  event: string;
  reason: string;
  browser: string;
  device: string;
  events: number;
  recent: number;
  lastSeen: string;
};

const reasons = new Map([
  ["google_webview_rejected", "Google rejected the embedded browser"],
  ["disallowed_useragent", "Google rejected the embedded browser"],
  ["google_state_mismatch", "Google sign-in session expired or changed"],
  ["google_org_restricted", "Google organisation restriction"],
  ["google_token_error", "Google authentication failed"],
  ["google_failed", "Google sign-in failed"],
  ["google_unavailable", "Google sign-in unavailable"],
  ["server_error", "Sign-in session could not be saved"],
  ["funnel_otp_failed", "Email code request or verification failed"],
  ["funnel_otp_expired", "Email code expired"],
  ["funnel_validation_failed", "Form validation failed"],
  ["funnel_api_failed", "Service request failed"],
]);

function classify(event: string, properties: Record<string, unknown>): Pick<Issue, "kind" | "reason"> {
  const code = typeof properties.code === "string" ? properties.code : "";
  if (event === "oauth_handoff_still_visible") {
    return { kind: "handoff", reason: "Sign-in page remained visible after browser request" };
  }
  if (event === "oauth_link_copied") return { kind: "handoff", reason: "Google sign-in link copied" };
  if (event === "oauth_google_clicked") return { kind: "handoff", reason: "Continue with Google tapped" };
  if (event === "oauth_external_browser_clicked") {
    return { kind: "handoff", reason: "Open browser for Google tapped" };
  }
  // The retired signup tracker fired on page load before any Google interaction.
  // An explicit rejection or an unrecognised payload must remain visible as an error.
  if (event === "funnel_webview_blocked" && properties.stage === "signup"
      && typeof properties.browser === "string" && !code && !properties.error && !properties.reason) {
    return { kind: "legacy", reason: "In-app login page opened under the old tracker" };
  }
  if (event === "oauth_access_denied" || (event === "funnel_oauth_failed"
      && (code === "google_access_denied" || code === "access_denied"))) {
    return { kind: "access", reason: "Google access denied or cancelled" };
  }
  if (event === "oauth_google_rejected_serverside") {
    return { kind: "error", reason: "Google rejected the embedded browser" };
  }
  return {
    kind: "error",
    reason: reasons.get(code) ?? reasons.get(event) ?? event.replace(/^funnel_/, "").replace(/_/g, " "),
  };
}

export function funnelDiagnostics(
  rows: Event[],
  parse: (raw: string | null) => Record<string, unknown>,
  browserName: (ua: string | null) => string,
  deviceName: (ua: string | null) => string,
  now = Date.now(),
) {
  const errors: Record<string, number> = {};
  const groups = new Map<string, Issue>();
  const cutoff = now - 86_400_000;
  for (const row of rows) {
    const { event, userAgent, createdAt } = row;
    if (!/^funnel_.*(?:failed|expired|blocked)/.test(event) && event !== "oauth_access_denied"
      && !["oauth_external_browser_clicked", "oauth_handoff_still_visible", "oauth_link_copied",
        "oauth_google_clicked", "oauth_google_rejected_serverside"].includes(event)) continue;
    const props = parse(row.properties);
    const { kind, reason } = classify(event, props);
    if (kind === "error") errors[event] = (errors[event] ?? 0) + 1;
    const ua = userAgent || (typeof props.browser === "string" ? props.browser : null);
    const browser = browserName(ua);
    const device = deviceName(ua);
    const key = JSON.stringify([kind, event, reason, browser, device]);
    const time = createdAt.toISOString();
    const entry = groups.get(key) ?? { kind, event, reason, browser, device, events: 0, recent: 0, lastSeen: time };
    entry.events++;
    if (createdAt.getTime() >= cutoff) entry.recent++;
    if (entry.lastSeen < time) entry.lastSeen = time;
    groups.set(key, entry);
  }
  return { errors, diagnostics: [...groups.values()].sort((a, b) => b.lastSeen.localeCompare(a.lastSeen)) };
}
