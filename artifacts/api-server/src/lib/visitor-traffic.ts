// Indicators only. A missing timer, short visit, shared IP or WebView is not proof of automation.
export function automationSignal(userAgent: string | null): string | null {
  if (!userAgent) return null;
  if (/headlesschrome|phantomjs|playwright|puppeteer|selenium|lighthouse/i.test(userAgent)) return "Automated browser";
  if (/python-(?:urllib|requests)|curl\/|wget\/|go-http-client|node-fetch|httpclient|httpx\//i.test(userAgent)) return "Scripted request";
  if (/bot\b|spider|crawler|facebookexternalhit|facebot|preview\/|uptimerobot|monitoring/i.test(userAgent)) return "Crawler or preview";
  return null;
}

// Correlate an external browser with the original click using a per-page random ID.
// No persistent visitor identifier or session token needs to be in a Google URL.
export function linkGoogleFlows(rows: Array<{ event: string; properties: string | null; anonymousId: string }>) {
  const byFlow = new Map<string, string>();
  for (const row of rows) {
    if (!["oauth_google_clicked", "oauth_external_browser_clicked", "oauth_link_copied"].includes(row.event)) continue;
    try {
      const flow = JSON.parse(row.properties ?? "{}")?.flowId;
      if (typeof flow === "string" && !row.anonymousId.startsWith("oauth:")) {
        byFlow.set("oauth:" + flow, row.anonymousId);
      }
    } catch { /* Older records sometimes lack JSON. */ }
  }
  for (const row of rows) {
    if (row.anonymousId.startsWith("oauth:")) row.anonymousId = byFlow.get(row.anonymousId) ?? row.anonymousId;
  }
}
