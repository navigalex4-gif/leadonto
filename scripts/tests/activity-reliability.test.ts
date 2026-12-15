// From scripts run node --import tsx --test tests/activity-reliability.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { withConnectionRetry } from "../../lib/db/src/connection-retry";
import { automationSignal, linkGoogleFlows } from "../../artifacts/api-server/src/lib/visitor-traffic";
import { browserLinks } from "../../artifacts/edubharat/src/lib/google-sign-in";
import { funnelDiagnostics } from "../../artifacts/api-server/src/lib/funnel-diagnostics";

test("reconnects on a sleeping Postgres instance and stops after a bounded number of attempts", async () => {
  const failed = Object.assign(new Error("starting up"), { code: "57P03" });
  let attempts = 0;
  const immediate = async () => {};
  assert.equal(await withConnectionRetry(async () => {
    if (++attempts < 3) throw failed;
    return "connected";
  }, immediate), "connected");
  assert.equal(attempts, 3);
  attempts = 0;
  await assert.rejects(withConnectionRetry(async () => {
    attempts++;
    throw new Error("Drizzle failed", { cause: Object.assign(new Error(), { code: "ECONNRESET" }) });
  }, immediate));
  assert.equal(attempts, 4);
  attempts = 0;
  await assert.rejects(withConnectionRetry(async () => {
    attempts++;
    throw Object.assign(new Error("permission denied"), { code: "42501" });
  }, immediate));
  assert.equal(attempts, 1);
});

test("recognises automation without treating a mobile WebView or a missing UA as a bot", () => {
  for (const ua of ["HeadlessChrome/154", "Python-urllib/3.14", "PayMeMerchantBot/1", "Googlebot", "FacebookExternalHit/1.1"]) {
    assert.ok(automationSignal(ua), ua);
  }
  for (const ua of [null, "Android 16; wv) Version/4.0 Chrome/159 Mobile Safari/537.36", "Chrome/150", "FB_IAB/FB4A"]) {
    assert.equal(automationSignal(ua), null);
  }
});

test("only the corresponding browser handoff is attributed to its click, regardless of delivery order", () => {
  const rows = [
    { event: "funnel_signup_completed", anonymousId: "oauth:abc", properties: null },
    { event: "funnel_signup_started", anonymousId: "oauth:abc", properties: null },
    { event: "funnel_signup_started", anonymousId: "oauth:other", properties: null },
    { event: "oauth_external_browser_clicked", anonymousId: "visitor", properties: JSON.stringify({ flowId: "abc" }) },
    { event: "oauth_google_clicked", anonymousId: "broken", properties: "invalid" },
  ];
  linkGoogleFlows(rows);
  assert.deepEqual(rows.map(row => row.anonymousId), ["visitor", "visitor", "oauth:other", "visitor", "broken"]);
});

test("Android offers Chrome, a chooser and a help fallback without forwarding OAuth secrets", () => {
  const url = new URL("https://leadonto.com/api/auth/google?flow=test&returnTo=%2Finterview-ace");
  const { href, alternate } = browserLinks(url, "Android 16; wv", "");
  assert.match(href, /package=com.android.chrome;/);
  assert.ok(alternate && !alternate.includes("package="));
  for (const launch of [href, alternate]) {
    assert.match(launch, /flow=test/);
    const fallback = new URL(decodeURIComponent(launch.split("S.browser_fallback_url=")[1]!.split(";")[0]!));
    assert.equal(fallback.pathname, "/login");
    assert.equal(fallback.searchParams.get("openBrowser"), "1");
    assert.equal(fallback.searchParams.get("returnTo"), "/interview-ace");
    assert.equal(fallback.searchParams.has("flow"), false);
  }
});

test("a visible handoff, copied link and click are separate observations, never false OAuth errors", () => {
  const rows = ["oauth_external_browser_clicked", "oauth_handoff_still_visible", "oauth_link_copied"].map(event => ({
    event, properties: null, createdAt: new Date(), userAgent: "Android",
  }));
  const summary = funnelDiagnostics(rows, () => ({}), () => "WebView", () => "Mobile");
  assert.deepEqual(summary.errors, {});
  assert.equal(summary.diagnostics.length, 3);
  assert.ok(summary.diagnostics.every(row => row.kind === "handoff"));
});
