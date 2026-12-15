import { useState, useEffect, useRef } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/lib/use-auth";
import { Loader2, Mail, ArrowRight, ShieldCheck, ExternalLink } from "lucide-react";
import { PageMeta } from "@/components/page-meta";
import { browserLinks, consumeGoogleResult, googleMessages } from "@/lib/google-sign-in";
import { newActivityId, track, trackFunnel, trackGoogleAdsSignup, withAcquisition } from "@/lib/analytics";

type AuthConfig = { embeddedBrowser?: string | null; googleConfigured: boolean; googleCallbackUrl: string; otpEmailConfigured: boolean; otpDevMode: boolean };
const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";
function getGuestIdSafely(): string | undefined {
  // Embedded browsers/private modes may deny localStorage; OTP sign-in must still work.
  try { return window.localStorage.getItem("edubharat_guest_id") ?? undefined; } catch { return undefined; }
}
function getContextualCopy(returnTo: string | null): { title: string; description: string } {
  const path = returnTo ?? "";
  if (path.startsWith("/interview-ace")) return { title: "Keep your interview practice going", description: "Create your free account to unlock more mock interviews, save your history, and get 20 free credits." };
  if (path.startsWith("/english-guru")) return { title: "Don't lose your speaking streak", description: "Create your free account to keep practising with your coach and get 20 free credits." };
  if (path.startsWith("/resume-intelligence")) return { title: "Save your resume feedback", description: "Create your free account to keep your ATS scan results and get 20 free credits." };
  return { title: "Create your free account", description: "Save your progress and get 20 free credits to keep practising" };
}
export default function Login() { return <><PageMeta title="Create Your Free Account" description="Create a free Lead Onto account to save your progress and receive 20 credits." noindex /><LoginContent /></>; }
function LoginContent() {
  const [, navigate] = useLocation(); const search = useSearch(); const { loginWithGoogle, sendOtp, verifyOtp } = useAuth();
  const [step, setStep] = useState<"email" | "otp">("email"); const [email, setEmail] = useState(""); const [otp, setOtp] = useState(""); const [loading, setLoading] = useState(false);
  const [flowId] = useState(() => newActivityId());
  const [retryIn, setRetryIn] = useState(0);
  const handoffCleanup = useRef<(() => void) | null>(null);
  useEffect(() => () => handoffCleanup.current?.(), []);
  useEffect(() => {
    if (!retryIn) return;
    const timer = window.setTimeout(() => setRetryIn(n => Math.max(n - 1, 0)), 1000);
    return () => window.clearTimeout(timer);
  }, [retryIn]);
  const otpInput = useRef<HTMLInputElement>(null);
  useEffect(() => { if (step === "otp") otpInput.current?.focus(); }, [step]);
  const [initialResult] = useState(() => new URLSearchParams(search).get("error") ?? "");
  const [error, setError] = useState(() => googleMessages.get(initialResult) ?? "");
  const [showHelp, setShowHelp] = useState(() => new URLSearchParams(search).get("openBrowser") === "1");
  const [manualCopy, setManualCopy] = useState(false);
  const [devCode, setDevCode] = useState<string | undefined>(); const [otpSentAt, setOtpSentAt] = useState<number | null>(null); const [config, setConfig] = useState<AuthConfig | null>(null); const [configLoaded, setConfigLoaded] = useState(false); const [configError, setConfigError] = useState(false); const [copied, setCopied] = useState(false);
  const isEmbeddedWebView = Boolean(config?.embeddedBrowser) || initialResult === "google_webview_rejected";
  useEffect(() => {
    const code = consumeGoogleResult();
    if (code === "google_access_denied") track("oauth_access_denied", { code });
    else if (code) trackFunnel("oauth_failed", { code });

    const controller = new AbortController();
    fetch(BASE + "/api/auth/config", { credentials: "include", signal: controller.signal, cache: "no-store" })
      .then(async r => {
        if (!r.ok) throw new Error("Sign-in configuration unavailable");
        const d: AuthConfig = await r.json();
        if (controller.signal.aborted) return;
        setConfig(d);
        setConfigLoaded(true);
        const webview = Boolean(d.embeddedBrowser);
        track("signup_form_viewed", { webview });
        trackFunnel("signup_opened", { webview });
      }).catch(() => {
        if (controller.signal.aborted) return;
        trackFunnel("api_failed", { stage: "auth_config" });
        setConfigError(true);
        setConfigLoaded(true);
      });
    return () => controller.abort();
  }, []);
  const handleSendOtp = async () => {
    if (loading || retryIn > 0) return;
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { trackFunnel("validation_failed", { stage: "otp_request", field: "email" }); setError("Please enter a valid email address"); return; }
    if (step === "email") trackFunnel("signup_started", { method: "email_otp" });
    setLoading(true); setError(""); const result = await sendOtp(email.trim()); setLoading(false);
    if (result.error) { trackFunnel("otp_failed", { stage: "request", reason: result.error.slice(0, 120) }); if (/send|delivery|email/i.test(result.error)) trackFunnel("api_failed", { stage: "otp_request" }); setError(result.error); track("otp_requested", { success: false, email_domain: email.trim().toLowerCase().split("@")[1] ?? "unknown", error_reason: result.error.slice(0, 120) }); trackFunnel("otp_requested", { method: "email", success: false }); }
    else { setOtp(""); setRetryIn(30); setStep("otp"); setDevCode(result.dev); setOtpSentAt(Date.now()); track("otp_requested", { success: true, email_domain: email.trim().toLowerCase().split("@")[1] ?? "unknown" }); trackFunnel("otp_requested", { method: "email", success: true }); }
  };
  const handleVerifyOtp = async () => {
    if (loading) return;
    if (!otp.trim() || otp.trim().length !== 6) { trackFunnel("validation_failed", { stage: "otp_verify", field: "code" }); setError("Please enter the 6-digit OTP"); return; }
    setLoading(true); setError(""); const guestId = getGuestIdSafely(); const result = await verifyOtp(email, otp, guestId); setLoading(false);
    if (result.error) { const genericExpiredMessage = /expired/i.test(result.error); const secondsSinceSent = otpSentAt ? (Date.now() - otpSentAt) / 1000 : Infinity; const likelyTypo = genericExpiredMessage && secondsSinceSent < 120; const expired = genericExpiredMessage && !likelyTypo; trackFunnel(expired ? "otp_expired" : "otp_failed", { stage: "verify", reason: result.error.slice(0, 120) }); setError(likelyTypo ? "That code doesn't match. Double-check the 6 digits from your email and try again." : result.error); track("otp_verify_attempted", { success: false, error_reason: result.error.slice(0, 120) }); track("otp_verify_failed", { error_reason: result.error.slice(0, 120) }); }
    else {
      track("otp_verify_attempted", { success: true }); track("otp_verify_success"); trackFunnel("otp_verified", { method: "email" }); if (result.isNewUser) trackGoogleAdsSignup("email_otp");
      navigate(destination);
    }
  };
  const googleReady = configLoaded && config?.googleConfigured === true;
  const returnToParam = new URLSearchParams(search).get("returnTo");
  const contextualCopy = getContextualCopy(returnToParam);
  const safePath = returnToParam && /^\/(?![/\\])/.test(returnToParam) && !/[\r\n\t]/.test(returnToParam)
    ? returnToParam : "/";
  const localPath = withAcquisition(safePath);
  const destination = localPath.startsWith("//") ? "/" : localPath;
  const googleUrl = new URL(`${BASE}/api/auth/google`, window.location.origin);
  googleUrl.searchParams.set("returnTo", destination);
  googleUrl.searchParams.set("flow", flowId);
  const guestId = getGuestIdSafely();
  if (guestId) googleUrl.searchParams.set("guestId", guestId);
  const external = browserLinks(googleUrl, navigator.userAgent, BASE);
  const startGoogle = () => {
    if (!isEmbeddedWebView) {
      track("oauth_google_clicked", { flowId });
      loginWithGoogle(guestId, destination, flowId);
      return;
    }
    // Keep the navigation synchronous with the gesture. Some hosts silently
    // swallow intents. Only report what the page could actually observe.
    handoffCleanup.current?.();
    track("oauth_external_browser_clicked", { flowId });
    const cancel = () => {
      window.clearTimeout(timeout);
      document.removeEventListener("visibilitychange", onChange);
      window.removeEventListener("pagehide", cancel);
    };
    const onChange = () => { if (document.hidden) cancel(); };
    const timeout = window.setTimeout(() => {
      cancel();
      if (!document.hidden) {
        setShowHelp(true);
        track("oauth_handoff_still_visible", { flowId });
      }
    }, 1800);
    handoffCleanup.current = cancel;
    document.addEventListener("visibilitychange", onChange);
    window.addEventListener("pagehide", cancel);
  };
  const copyBrowserLink = async () => {
    try {
      await navigator.clipboard.writeText(googleUrl.href);
      track("oauth_link_copied", { flowId });
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setManualCopy(true);
    }
  };
  const emailReady = !config || config.otpEmailConfigured !== false || (import.meta.env.DEV && config.otpDevMode);
  const emailForm = emailReady ? (
    <form onSubmit={e => { e.preventDefault(); void handleSendOtp(); }} className="space-y-3">
      <label htmlFor="login-email" className="text-sm font-semibold">
        {isEmbeddedWebView ? "Stay here and sign in by email" : "Email address"}
      </label>
      <Input id="login-email" name="email" type="email" autoComplete="email" value={email}
        onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required />
      <Button type="submit" className="w-full h-12" disabled={loading}>
        {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Mail className="mr-2 h-4 w-4" />}
        Email me a 6-digit code
      </Button>
    </form>
  ) : <p role="status" className="text-sm">Email codes are temporarily unavailable.</p>;
  const isAndroidWebView = /Android/i.test(navigator.userAgent);
  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4 py-4"><div className="w-full max-w-md space-y-4">
      {config && !googleReady && <p role="status" className="text-sm">Google Sign-In is temporarily unavailable.</p>}
      {configError && <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">Sign-in configuration could not be checked. Email OTP remains available.</div>}
      <Card><CardHeader><CardTitle>{contextualCopy.title}</CardTitle><CardDescription>{contextualCopy.description}</CardDescription></CardHeader><CardContent>
        {error && <div role="status" className={initialResult === "google_access_denied" && error === googleMessages.get(initialResult)
          ? "mb-4 rounded-lg border bg-muted p-3 text-sm"
          : "mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"}>{error}</div>}
        {step === "email" ? <div className="space-y-4">
          {isEmbeddedWebView && emailForm}
          {googleReady && (
            <>
              {isEmbeddedWebView ? (
                <div className="space-y-2">
                  {emailReady && <div className="text-center text-xs text-muted-foreground">or use Google in a browser</div>}
                  <Button asChild variant="outline" className="w-full h-12">
                    <a href={external.href} target={isAndroidWebView ? undefined : "_blank"}
                      rel="noopener noreferrer" onClick={startGoogle}>
                      <ExternalLink className="mr-2 h-4 w-4" />{external.label}
                    </a>
                  </Button>
                  <div className="space-y-1 text-sm text-muted-foreground" role="status">
                    {showHelp && (
                      <div className="rounded-lg bg-amber-50 p-3 text-amber-950">
                        <p>Browser didn’t open? Copy the link into Chrome or Safari.</p>
                        {external.alternate && <a className="block pt-2 font-semibold underline"
                          href={external.alternate} onClick={startGoogle}>Try another browser</a>}
                      </div>
                    )}
                    <button type="button" className="py-1 font-semibold text-primary underline" onClick={() => void copyBrowserLink()}>
                      {copied ? "Link copied" : "Copy Google sign-in link"}
                    </button>
                    {manualCopy && (
                      <label className="block">
                        Select and copy this link
                        <Input readOnly value={googleUrl.href} onFocus={event => event.currentTarget.select()} />
                      </label>
                    )}
                  </div>
                </div>
              ) : (
                <Button type="button" className="w-full h-12" disabled={loading} onClick={startGoogle}>
                  <ShieldCheck className="mr-2 h-4 w-4" />Continue with Google
                </Button>
              )}
              {!isEmbeddedWebView && emailReady && <div className="text-center text-xs text-muted-foreground">or continue with email</div>}
            </>
          )}
          {!isEmbeddedWebView && emailForm}
        </div> : (
          <form onSubmit={e => { e.preventDefault(); void handleVerifyOtp(); }} className="space-y-4">
            <label htmlFor="login-code" className="block break-words text-sm font-medium">Enter the 6-digit code sent to {email}</label>
            <Input id="login-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp}
              onChange={e => setOtp(e.target.value.replace(/\D/g, ""))} placeholder="123456" ref={otpInput} />
            <Button type="submit" className="w-full h-12" disabled={loading || otp.length !== 6}>
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ArrowRight className="mr-2 h-4 w-4" />}
              Verify and continue
            </Button>
            <button type="button" className="w-full text-sm font-medium disabled:text-muted-foreground"
              disabled={loading || retryIn > 0} onClick={() => void handleSendOtp()}>
              {retryIn ? "Resend in " + retryIn + "s" : "Resend code"}
            </button>
            <button type="button" className="w-full text-sm text-muted-foreground" disabled={loading}
              onClick={() => { setStep("email"); setError(""); setOtp(""); setRetryIn(0); }}>Use a different email</button>
            {devCode && import.meta.env.DEV && <div className="rounded-lg bg-muted p-3 text-xs">Development OTP: <strong>{devCode}</strong></div>}
          </form>
        )}
      </CardContent></Card>
      <p className="text-center text-xs text-muted-foreground">By continuing, you agree to Lead Onto's terms and privacy policy.</p>
      <Link href={withAcquisition("/")}><span className="block text-center text-sm text-muted-foreground hover:text-foreground">Back to Lead Onto</span></Link>
    </div></div>
  );
}
