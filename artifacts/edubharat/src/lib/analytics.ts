const ANALYTICS_BASE = (import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "") + "/api/analytics";
const CONSENT_KEY = "edubharat_analytics_consent";
const ANON_ID_KEY = "edubharat_anon_id";
const ACQUISITION_KEY = "edubharat_acquisition";
const FIRST_VALUE_KEY = "leadonto_first_value_received";
const ADMIN_DEVICE_KEY = "leadonto_is_admin";
const ENGAGEMENT_SENT_KEY = "leadonto_ads_engagement_sent";
const PURCHASE_SENT_PREFIX = "leadonto_ads_purchase_";
const GOOGLE_ADS_ID = "AW-18381164231";
const ACQUISITION_FIELDS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "gclid", "gbraid", "wbraid", "gad_source", "gad_campaignid"] as const;
const GOOGLE_ADS_PURCHASE_SEND_TO = "AW-18381164231/a-wwCM-S0-YcEMed6bxE";
const GOOGLE_ADS_SIGNUP_SEND_TO = import.meta.env.VITE_GOOGLE_ADS_SIGNUP_SEND_TO?.trim() || "AW-18381164231/JnOpCPzSsMMdEMed6bxE";
const GOOGLE_ADS_SESSION_SEND_TO = import.meta.env.VITE_GOOGLE_ADS_SESSION_SEND_TO?.trim() ?? "";
const META_PIXEL_ID = import.meta.env.VITE_META_PIXEL_ID?.trim() ?? "";
type MetaPixelFunction = ((...args: unknown[]) => void) & { queue?: unknown[] };
declare global { interface Window { gtag?: (...args: unknown[]) => void; fbq?: MetaPixelFunction; _fbq?: unknown; } }
export type Consent = "granted" | "denied" | "pending";
export type FunnelEvent = "landing_viewed" | "cta_clicked" | "communication_check_opened" | "communication_check_started" | "communication_check_completed" | "first_session_started" | "first_value_received" | "payment_page_viewed" | "payment_started" | "payment_submitted" | "payment_pending" | "payment_approved" | "payment_succeeded" | "payment_rejected" | "signup_opened" | "signup_started" | "otp_requested" | "otp_verified" | "account_created" | "signup_completed" | "oauth_failed" | "otp_failed" | "otp_expired" | "validation_failed" | "api_failed";
// Older embedded browsers expose getRandomValues before randomUUID.
export function newActivityId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, value => value.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

let pageVisitor: string | undefined;
export function getAnonId(): string {
  if (getConsent() === "denied") return newActivityId();
  if (pageVisitor) return pageVisitor;
  const id = newActivityId();
  try {
    pageVisitor = localStorage.getItem(ANON_ID_KEY) || id;
    if (pageVisitor === id) localStorage.setItem(ANON_ID_KEY, id);
  } catch {
    pageVisitor = id;
  }
  return pageVisitor;
}
type AcquisitionContext = Partial<Record<(typeof ACQUISITION_FIELDS)[number], string>> & { landingPath?: string };
function readSavedAcquisition(): AcquisitionContext { try { const saved = localStorage.getItem(ACQUISITION_KEY); if (!saved) return {}; const parsed = JSON.parse(saved) as AcquisitionContext; return parsed && typeof parsed === "object" ? parsed : {}; } catch { return {}; } }
export function getAcquisitionContext(): AcquisitionContext { try { const params = new URLSearchParams(window.location.search); const current: AcquisitionContext = {}; for (const field of ACQUISITION_FIELDS) { const value = params.get(field)?.trim(); if (value) current[field] = value.slice(0, 180); } if (Object.keys(current).length) { const saved = readSavedAcquisition(); const merged = { ...saved, ...current, landingPath: saved.landingPath ?? window.location.pathname.slice(0, 240) }; localStorage.setItem(ACQUISITION_KEY, JSON.stringify(merged)); return merged; } return readSavedAcquisition(); } catch { return {}; } }
export function withAcquisition(href: string): string { try { const url = new URL(href, window.location.origin); if (url.origin !== window.location.origin) return href; const acquisition = getAcquisitionContext(); for (const field of ACQUISITION_FIELDS) { const value = acquisition[field]; if (value && !url.searchParams.has(field)) url.searchParams.set(field, value); } return `${url.pathname}${url.search}${url.hash}`; } catch { return href; } }
export function markAdminDevice() {
  try {
    localStorage.setItem(ADMIN_DEVICE_KEY, "1");
    document.cookie = "leadonto_admin_actor=1; path=/; max-age=7776000; samesite=lax";
  } catch { /* ignore */ }
}
export function isAdminDevice(): boolean {
  try {
    if (typeof window !== "undefined" && window.location.pathname.startsWith("/admin")) {
      markAdminDevice();
      return true;
    }
    if (localStorage.getItem(ADMIN_DEVICE_KEY) === "1") return true;
    return typeof document !== "undefined" && document.cookie.includes("leadonto_admin_actor=1");
  } catch {
    return false;
  }
}
export function getConsent(): Consent { try { return (localStorage.getItem(CONSENT_KEY) as Consent) ?? "pending"; } catch { return "denied"; } }
export function setConsent(value: Consent) { try { localStorage.setItem(CONSENT_KEY, value); } catch { /* ignore */ } }
export function canTrack(): boolean { return getConsent() === "granted"; }
let metaLoadStarted = false;
function ensureMetaPixel() { if (!META_PIXEL_ID || !canTrack() || typeof document === "undefined" || typeof window.fbq === "function" || metaLoadStarted) return; metaLoadStarted = true; const w = window; const shim: MetaPixelFunction = (...args: unknown[]) => { shim.queue ??= []; shim.queue.push(args); }; w.fbq = shim; w._fbq = shim; const script = document.createElement("script"); script.async = true; script.src = "https://connect.facebook.net/en_US/fbevents.js"; script.onload = () => { w.fbq?.("init", META_PIXEL_ID); w.fbq?.("track", "PageView"); }; document.head.appendChild(script); }
function trackMeta(event: string, properties?: Record<string, unknown>) { if (!META_PIXEL_ID || !canTrack() || isAdminDevice()) return; ensureMetaPixel(); if (typeof window.fbq === "function") window.fbq("trackCustom", event, properties ?? {}); }
export function track(event: string, properties?: Record<string, unknown>) { sendEvent(event, properties); trackMeta(event, properties); }

let sessionStartMs = typeof performance !== "undefined" ? performance.now() : 0;
let engagementDispatched = false;
let initialPageViewHandled = false;
let engagementInitDone = false;

export function trackGoogleAdsEngagement(reason: string, properties?: Record<string, unknown>): boolean {
  if (isAdminDevice() || typeof window.gtag !== "function") return false;
  try {
    if (sessionStorage.getItem(ENGAGEMENT_SENT_KEY) === "1") return false;
    sessionStorage.setItem(ENGAGEMENT_SENT_KEY, "1");
  } catch {
    if (engagementDispatched) return false;
  }
  engagementDispatched = true;
  const elapsed = typeof performance !== "undefined"
    ? Math.max(1000, Math.round(performance.now() - sessionStartMs))
    : 10_000;
  window.gtag("event", "user_engagement", {
    send_to: GOOGLE_ADS_ID,
    engagement_time_msec: elapsed,
    engagement_reason: reason,
    transport_type: "beacon",
    ...(properties ?? {}),
  });
  if (GOOGLE_ADS_SESSION_SEND_TO) {
    window.gtag("event", "conversion", {
      send_to: GOOGLE_ADS_SESSION_SEND_TO,
      transport_type: "beacon",
      ...(properties ?? {}),
    });
  }
  return true;
}

export function initEngagementTracking() {
  if (typeof window === "undefined" || engagementInitDone) return;
  engagementInitDone = true;
  sessionStartMs = typeof performance !== "undefined" ? performance.now() : 0;
  let interacted = false;

  const markInteracted = () => {
    interacted = true;
  };
  const cleanup = () => {
    window.removeEventListener("pointerdown", markInteracted);
    window.removeEventListener("keydown", markInteracted);
    window.removeEventListener("scroll", markInteracted);
    document.removeEventListener("visibilitychange", onVisibility);
    if (timerId) clearTimeout(timerId);
  };
  const tryFlush = () => {
    if (document.visibilityState !== "visible") return;
    if (interacted) {
      trackGoogleAdsEngagement("engaged_10s", { page_path: window.location.pathname });
      cleanup();
    }
  };
  const onVisibility = () => {
    if (document.visibilityState === "hidden" && interacted) {
      trackGoogleAdsEngagement("page_hide", { page_path: window.location.pathname });
      cleanup();
    }
  };

  window.addEventListener("pointerdown", markInteracted, { passive: true });
  window.addEventListener("keydown", markInteracted, { passive: true });
  window.addEventListener("scroll", markInteracted, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  const timerId = setTimeout(() => {
    if (interacted) {
      tryFlush();
    } else {
      // Wait for first interaction after 10s so passive readers who interact still count.
      const onFirstPostTenSec = () => {
        interacted = true;
        tryFlush();
        window.removeEventListener("pointerdown", onFirstPostTenSec);
        window.removeEventListener("scroll", onFirstPostTenSec);
        window.removeEventListener("keydown", onFirstPostTenSec);
      };
      window.addEventListener("pointerdown", onFirstPostTenSec, { passive: true, once: true });
      window.addEventListener("scroll", onFirstPostTenSec, { passive: true, once: true });
      window.addEventListener("keydown", onFirstPostTenSec, { passive: true, once: true });
    }
  }, 10_000);
}

export function trackGoogleAdsPurchase(transactionId: string, value: number): boolean {
  if (isAdminDevice() || typeof window.gtag !== "function" || !transactionId) return false;
  try {
    if (sessionStorage.getItem(`${PURCHASE_SENT_PREFIX}${transactionId}`) === "1") return false;
    sessionStorage.setItem(`${PURCHASE_SENT_PREFIX}${transactionId}`, "1");
  } catch { /* private browsing may block sessionStorage */ }
  const safeValue = Number.isFinite(value) && value > 0 ? value : 10;
  window.gtag("event", "purchase", {
    send_to: GOOGLE_ADS_ID,
    transaction_id: transactionId,
    value: safeValue,
    currency: "INR",
    transport_type: "beacon",
  });
  window.gtag("event", "conversion", {
    send_to: GOOGLE_ADS_PURCHASE_SEND_TO,
    value: safeValue,
    currency: "INR",
    transaction_id: transactionId,
    transport_type: "beacon",
  });
  return true;
}
export function trackGoogleAdsSignup(method: string): boolean {
  if (isAdminDevice()) return false;
  let sent = false;
  if (typeof window.gtag === "function") {
    // Always emit a standard sign_up event for GA4/Google Ads imported conversions.
    // The optional send_to turns the same event into a direct Google Ads conversion
    // when the account supplies its signup conversion action ID/label.
    window.gtag("event", "sign_up", {
      send_to: GOOGLE_ADS_ID,
      method,
      transport_type: "beacon",
    });
    if (GOOGLE_ADS_SIGNUP_SEND_TO) {
      window.gtag("event", "conversion", {
        send_to: GOOGLE_ADS_SIGNUP_SEND_TO,
        value: 1.0,
        currency: "INR",
        method,
        transport_type: "beacon",
      });
      sent = true;
    }
  }
  if (META_PIXEL_ID && canTrack()) {
    ensureMetaPixel();
    if (typeof window.fbq === "function") window.fbq("track", "CompleteRegistration", { method });
  }
  return sent;
}
const GTAG_FUNNEL_EVENTS = new Set<FunnelEvent>([
  "cta_clicked",
  "communication_check_started",
  "communication_check_completed",
  "first_session_started",
  "first_value_received",
  "payment_page_viewed",
  "payment_started",
  "signup_started",
]);
const GTAG_ENGAGEMENT_EVENTS = new Set<FunnelEvent>([
  "cta_clicked",
  "communication_check_started",
  "communication_check_completed",
  "first_session_started",
  "first_value_received",
]);
export function trackFunnel(event: FunnelEvent, properties?: Record<string, unknown>) {
  sendEvent(`funnel_${event}`, properties);
  if (isAdminDevice()) return;
  trackMeta(`Funnel_${event}`, properties);
  if (typeof window.gtag === "function" && GTAG_FUNNEL_EVENTS.has(event)) {
    window.gtag("event", event, {
      ...(properties ?? {}),
      send_to: GOOGLE_ADS_ID,
      transport_type: "beacon",
    });
    if (event === "payment_page_viewed") {
      window.gtag("event", "view_item", {
        send_to: GOOGLE_ADS_ID,
        currency: "INR",
        value: Number(properties?.amount) || 10,
      });
    } else if (event === "payment_started") {
      window.gtag("event", "begin_checkout", {
        send_to: GOOGLE_ADS_ID,
        currency: "INR",
        value: Number(properties?.amount) || 10,
        transport_type: "beacon",
      });
    }
    if (GTAG_ENGAGEMENT_EVENTS.has(event)) {
      trackGoogleAdsEngagement(event, properties);
    }
  }
}
export function trackFirstValue(feature: string, properties?: Record<string, unknown>): boolean { try { if (localStorage.getItem(FIRST_VALUE_KEY)) return false; localStorage.setItem(FIRST_VALUE_KEY, feature); } catch { /* continue */ } trackFunnel("first_value_received", { feature, ...properties }); return true; }
function sendEvent(event: string, properties?: Record<string, unknown>, path = window.location.pathname + window.location.search) {
  if (getConsent() === "denied") return;
  const adminActor = isAdminDevice();
  const payload = {
    deliveryId: newActivityId(),
    anonymousId: getAnonId(),
    event,
    path: path.slice(0, 512),
    properties: {
      ...(properties ?? {}),
      acquisition: getAcquisitionContext(),
      ...(adminActor ? { adminActor: true } : {}),
    },
  };
  const body = JSON.stringify(payload);
  const endpoint = ANALYTICS_BASE + "/events";
  const deliver = async (attempt = 0) => {
    if (getConsent() === "denied") return;
    if (document.visibilityState === "hidden") {
      try {
        if (navigator.sendBeacon?.(endpoint, new Blob([body], { type: "application/json" }))) return;
      } catch { /* Try keepalive instead. */ }
    }
    try {
      const response = await fetch(endpoint, {
        method: "POST", headers: { "Content-Type": "application/json" }, body,
        credentials: "include", keepalive: true,
      });
      if (response.status === 200 && (await response.json()).ok === true) return;
      if (response.status >= 400 && response.status < 500 && response.status !== 408) return;
    } catch { /* A lost acknowledgement can be retried with this same delivery ID. */ }
    if (attempt < 2) window.setTimeout(() => void deliver(attempt + 1), attempt ? 3500 : 1000);
  };
  void deliver();
}

// Focus time includes passive reading. Keep a separate lower-bound indication of
// recent input. We never store keys, pointer coordinates or speech in analytics.
function measureForegroundTime(path: string) {
  const shouldCount = () => document.visibilityState === "visible" && document.hasFocus() && getConsent() !== "denied";
  let started: number | null = null;
  let activeUntil = 0;
  let activeMs = 0;
  let timer: number | undefined;
  let first = true;
  const account = (now: number) => {
    if (started === null) return;
    activeMs += Math.max(0, Math.min(activeUntil, now) - started);
    started = now;
  };
  let intervalStart = 0;
  const input = (event: Event) => {
    if (!event.isTrusted || started === null || !shouldCount()) return;
    const now = performance.now();
    account(now);
    activeUntil = now + 30_000;
  };
  const pause = () => {
    window.clearTimeout(timer);
    if (started === null) return;
    const now = performance.now();
    account(now);
    started = null;
    const durationMs = Math.round(now - intervalStart);
    if (durationMs > 0 && durationMs <= 120_000 && getConsent() !== "denied") {
      sendEvent("service_time", { durationMs, activeMs: Math.min(durationMs, Math.round(activeMs)) }, path);
    }
    activeMs = 0;
  };
  const resume = () => {
    if (started !== null || !shouldCount()) return;
    intervalStart = started = performance.now();
    timer = window.setTimeout(() => {
      first = false;
      pause();
      resume();
    }, first ? 2000 : 30_000);
  };
  const hide = () => { pause(); activeUntil = 0; };
  const onVisibility = () => shouldCount() ? resume() : hide();
  const signals = ["pointerdown", "keydown", "wheel", "touchstart"];
  for (const type of signals) window.addEventListener(type, input, { passive: true, capture: true });
  window.addEventListener("blur", hide);
  window.addEventListener("focus", resume);
  window.addEventListener("pagehide", hide);
  window.addEventListener("pageshow", resume);
  document.addEventListener("visibilitychange", onVisibility);
  resume();
  return () => {
    for (const type of signals) window.removeEventListener(type, input, true);
    window.removeEventListener("blur", hide);
    window.removeEventListener("focus", resume);
    window.removeEventListener("pagehide", hide);
    window.removeEventListener("pageshow", resume);
    document.removeEventListener("visibilitychange", onVisibility);
    pause();
  };
}

let stopPageTimer: (() => void) | undefined;

export function trackPageView(path?: string) {
  const resolvedPath = path ?? window.location.pathname;
  stopPageTimer?.();
  const route = resolvedPath.split(/[?#]/)[0] || "/";
  stopPageTimer = route.startsWith("/admin") ? undefined : measureForegroundTime(
    route.startsWith("/b2b-interview/") ? "/b2b-interview" : route.slice(0, 512),
  );
  sendEvent("page_view", { path: resolvedPath });
  // index.html fires the initial gtag("config", "AW-18381164231") page_view.
  // Report subsequent SPA route changes so multi-page visits register engagement.
  if (!initialPageViewHandled) {
    initialPageViewHandled = true;
    return;
  }
  if (!isAdminDevice() && typeof window.gtag === "function") {
    window.gtag("config", GOOGLE_ADS_ID, {
      page_path: window.location.pathname + window.location.search,
      page_location: window.location.href,
      page_title: document.title,
    });
    trackGoogleAdsEngagement("spa_navigation", { page_path: resolvedPath });
  }
}
export function trackToolEvent(tool: string, action: string, data?: Record<string, unknown>) { track("tool_event", { tool, action, ...data }); }

export type UserFeedbackPayload = {
  rating?: number;
  sentiment?: "great" | "good" | "okay" | "confused";
  tags?: string[];
  comment?: string;
  kind?: "turn" | "session";
  mode?: "voice" | "typed";
  tutorId?: string;
  language?: string;
  elapsedSeconds?: number;
};

export async function submitUserFeedback(payload: UserFeedbackPayload): Promise<boolean> {
  try {
    const base = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";
    const res = await fetch(`${base}/api/feedback`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      keepalive: true,
      body: JSON.stringify({
        anonymousId: getAnonId(),
        ...payload,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
