export const googleMessages = new Map([
  ["google_access_denied", "Google access was cancelled or denied. You can try again or sign in by email below."],
  ["google_org_restricted", "This Google account is restricted by its organisation. Try a different account or use email below."],
  ["google_webview_rejected", "Google requires a separate browser. Open this link in your browser or use email below."],
  ["google_state_mismatch", "Your sign-in session expired. Start again and finish in the same browser, or use email below."],
  ["google_token_error", "Google could not finish signing you in. Try again or use email below."],
  ["google_failed", "Google could not finish signing you in. Try again or use email below."],
  ["google_unavailable", "Google Sign-In is temporarily unavailable. Use email below."],
  ["server_error", "We could not save your sign-in. Try again or use email below."],
]);

// Consume only recognised OAuth results. Refresh and Back must not count another failure.
export function consumeGoogleResult() {
  const url = new URL(window.location.href);
  const code = url.searchParams.get("error");
  if (!code || !googleMessages.has(code)) return null;
  url.searchParams.delete("error");
  window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  return code;
}

export function browserLinks(googleUrl: URL, userAgent: string, base: string) {
  // A fallback must land on a help page, never recursively launch another intent.
  const fallback = new URL(base + "/login", googleUrl.origin);
  fallback.searchParams.set("returnTo", googleUrl.searchParams.get("returnTo") || "/");
  fallback.searchParams.set("openBrowser", "1");
  if (/Android/i.test(userAgent)) {
    const target = googleUrl.host + googleUrl.pathname + googleUrl.search;
    const intent = (app: string) => "intent://" + target + "#Intent;scheme=https;action=android.intent.action.VIEW;"
      + "category=android.intent.category.BROWSABLE;" + app
      + "S.browser_fallback_url=" + encodeURIComponent(fallback.href) + ";end";
    return {
      href: intent("package=com.android.chrome;"),
      alternate: intent(""),
      label: "Open Chrome for Google",
    };
  }
  if (/(iPhone|iPad|iPod)/i.test(userAgent) && googleUrl.protocol === "https:") {
    return { href: googleUrl.href.replace(/^https:/, "x-safari-https:"), label: "Open Safari for Google" };
  }
  return { href: googleUrl.href, label: "Open browser for Google" };
}
