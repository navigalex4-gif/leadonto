/** Explicit in-app markers take precedence over the Chrome/Safari compatibility tokens. */
export function embeddedBrowserName(ua: string | null | undefined): string | null {
  if (!ua) return null;
  if (/Instagram/i.test(ua)) return "Instagram";
  if (/FBAN|FBAV|FB_IAB|FBIOS|MessengerForiOS/i.test(ua)) return "Facebook / Messenger";
  if (/GSA\/|GoogleApp/i.test(ua)) return "Google app";
  if (/LinkedInApp/i.test(ua)) return "LinkedIn";
  if (/WhatsApp/i.test(ua)) return "WhatsApp";
  if (/TikTok|BytedanceWebview|musical_ly/i.test(ua)) return "TikTok";
  if (/MicroMessenger/i.test(ua)) return "WeChat";
  if (/\bLine\/|Twitter|Snapchat|Pinterest/i.test(ua)) return "In-app browser";
  if (/\bwv\b/i.test(ua) || (/Android/i.test(ua) && /Version\/4\.0.*Chrome\//i.test(ua))) return "Android WebView";
  if (/(iPhone|iPod|iPad)/i.test(ua) && /AppleWebKit.*Mobile\//i.test(ua)
    && !/Safari\/|CriOS\/|FxiOS\/|EdgiOS\/|OPiOS\//i.test(ua)) return "iOS WebView";
  return null;
}

export function loginDestination(input: unknown): string {
  if (typeof input !== "string" || !/^\/(?![\\/])/.test(input) || /[\r\n\t]/.test(input)) return "/";
  // Resolve dot segments before validating the eventual redirect path.
  const url = new URL(input, "https://leadonto.local");
  return url.pathname.startsWith("//") ? "/" : url.pathname + url.search + url.hash;
}

export function googleCallbackError(code: string) {
  switch (code) {
    case "access_denied": return "google_access_denied";
    case "org_internal": return "google_org_restricted";
    case "disallowed_useragent": return "google_webview_rejected";
    default: return "google_failed";
  }
}
