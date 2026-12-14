// Run from scripts with node --import tsx --test tests/sign-in-funnel.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { embeddedBrowserName, googleCallbackError, loginDestination } from "../../artifacts/api-server/src/lib/google-browser";
import { funnelDiagnostics } from "../../artifacts/api-server/src/lib/funnel-diagnostics";
import { browserLinks, consumeGoogleResult } from "../../artifacts/edubharat/src/lib/google-sign-in";

const webview = "Mozilla/5.0 (Linux; Android 15; Phone; wv) AppleWebKit/537.36 Version/4.0 Chrome/140 Mobile Safari/537.36";
const ios = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148";
const chrome = "Mozilla/5.0 (Linux; Android 15; Phone) AppleWebKit/537.36 Chrome/140 Mobile Safari/537.36";

test("identifies the app before matching Chrome and Safari tokens", () => {
  assert.equal(embeddedBrowserName(webview), "Android WebView");
  assert.equal(embeddedBrowserName(webview + " [FB_IAB/FB4A]"), "Facebook / Messenger");
  assert.equal(embeddedBrowserName(ios + " Instagram 304"), "Instagram");
  assert.equal(embeddedBrowserName(ios), "iOS WebView");
  assert.equal(embeddedBrowserName(chrome), null);
  assert.equal(embeddedBrowserName(ios + " Safari/604.1"), null);
  assert.equal(embeddedBrowserName(ios + " CriOS/142"), null);
});

test("opens an external browser with the original lesson and a non-looping Android fallback", () => {
  const url = new URL("https://leadonto.com/api/auth/google");
  const destination = "/interview-ace?utm_source=google&mode=hr#start";
  url.searchParams.set("returnTo", destination);
  url.searchParams.set("guestId", "sample");
  const intent = browserLinks(url, webview, "").href;
  assert.ok(intent.startsWith("intent://leadonto.com/api/auth/google?"));
  assert.match(intent, /guestId=sample#Intent;/);
  const fallback = new URL(decodeURIComponent(intent.split("S.browser_fallback_url=")[1]!.split(";")[0]!));
  assert.equal(fallback.pathname, "/login");
  assert.equal(fallback.searchParams.get("returnTo"), destination);
  assert.equal(fallback.searchParams.get("openBrowser"), "1");
  assert.equal(fallback.searchParams.has("error"), false);
  assert.equal(browserLinks(url, ios, "").href, url.href.replace("https:", "x-safari-https:"));
});

test("OAuth retains local routes and distinguishes cancellation from genuine failures", () => {
  assert.equal(loginDestination("/english-guru/app?lang=English"), "/english-guru/app?lang=English");
  for (const invalid of ["//other.invalid", "/..//other.invalid", "/\\other.invalid", ["a"], null]) {
    assert.equal(loginDestination(invalid), "/");
  }
  assert.equal(googleCallbackError("org_internal"), "google_org_restricted");
  assert.equal(googleCallbackError("access_denied"), "google_access_denied");
  assert.equal(googleCallbackError("disallowed_useragent"), "google_webview_rejected");
  assert.equal(googleCallbackError("unknown"), "google_failed");
});

test("refresh does not replay an OAuth result or lose the lesson", () => {
  const location = new URL("https://leadonto.com/login?error=google_token_error&returnTo=%2Fenglish-guru%2Fapp#email");
  const history = { state: {}, replaceState(_state: unknown, _title: string, href: string) { location.href = new URL(href, location).href; } };
  Object.defineProperty(globalThis, "window", { configurable: true, value: { location, history } });
  try {
    assert.equal(consumeGoogleResult(), "google_token_error");
    assert.equal(consumeGoogleResult(), null);
    assert.equal(location.searchParams.get("returnTo"), "/english-guru/app");
    assert.equal(location.hash, "#email");
    location.search = "?error=unrelated";
    assert.equal(consumeGoogleResult(), null);
  } finally {
    Reflect.deleteProperty(globalThis, "window");
  }
});

test("preserves five legacy views and two denials without masking technical errors", () => {
  const now = Date.parse("2026-12-14T06:00:00Z");
  const row = (event: string, properties: object, ageHours = 30) => ({
    event, userAgent: webview, properties: JSON.stringify(properties), createdAt: new Date(now - ageHours * 3600000),
  });
  const data = [
    ...Array.from({ length: 5 }, () => row("funnel_webview_blocked", { stage: "signup", browser: webview })),
    row("funnel_oauth_failed", { code: "google_access_denied" }),
    row("oauth_access_denied", { code: "google_access_denied" }),
    row("funnel_oauth_failed", { code: "google_token_error" }, 1),
    row("funnel_oauth_failed", { code: "google_token_error" }, 90),
    row("funnel_webview_blocked", { stage: "signup", browser: webview, code: "disallowed_useragent" }),
    row("oauth_google_rejected_serverside", {}),
    row("funnel_otp_expired", {}),
    row("page_view", {}),
  ];
  const { errors, diagnostics } = funnelDiagnostics(data, raw => JSON.parse(raw ?? "{}"),
    ua => embeddedBrowserName(ua) ?? "Other", () => "Mobile", now);
  const count = (kind: string) => diagnostics.filter(d => d.kind === kind).reduce((n, d) => n + d.events, 0);
  assert.equal(count("legacy"), 5);
  assert.equal(count("access"), 2);
  assert.equal(count("error"), 5);
  assert.equal(errors.funnel_oauth_failed, 2);
  assert.equal(errors.funnel_webview_blocked, 1);
  const token = diagnostics.find(d => d.kind === "error" && d.event === "funnel_oauth_failed")!;
  assert.equal(token.recent, 1);
  assert.equal(token.lastSeen, new Date(now - 3600000).toISOString());
  assert.equal(token.browser, "Android WebView");
});
