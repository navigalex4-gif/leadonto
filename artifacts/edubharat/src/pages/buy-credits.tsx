import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import {
  Coins, Sparkles, Check, Loader2, Mic, MessageCircle, GraduationCap,
  LogIn, ShieldCheck, Infinity as InfinityIcon, Clock, CheckCircle2,
  XCircle, ArrowLeft, CreditCard, RefreshCw, Copy,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { track, trackFunnel, trackGoogleAdsPurchase, withAcquisition } from "@/lib/analytics";
import { PageMeta } from "@/components/page-meta";
import {
  useCredits, createCashfreeOrder, getCashfreeStatus, fetchTransactions,
  refreshCredits, CREDIT_MIN_PURCHASE, CREDIT_QUICK_PICKS, type CreditTx,
} from "@/lib/use-credits";
import { useContent } from "@/lib/use-content";

type Stage = "pick" | "pending" | "delayed" | "paid" | "failed";
type CashfreeMode = "sandbox" | "production";

const CASHFREE_MODE_KEY = "leadonto_cashfree_mode";
const PENDING_ORDER_KEY = "leadonto_pending_cashfree_order";
const PENDING_ORDER_TTL_MS = 30 * 60 * 1000;
const MAX_PAYMENT_POLLS = 15;

function readPendingOrder(): { orderId: string; credits: number } | null {
  try {
    const raw = sessionStorage.getItem(PENDING_ORDER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { orderId?: string; credits?: number; at?: number };
    if (!parsed?.orderId || typeof parsed.at !== "number" || Date.now() - parsed.at > PENDING_ORDER_TTL_MS) {
      sessionStorage.removeItem(PENDING_ORDER_KEY);
      return null;
    }
    return { orderId: parsed.orderId, credits: typeof parsed.credits === "number" ? parsed.credits : 10 };
  } catch {
    return null;
  }
}
function savePendingOrder(orderId: string, credits: number) {
  try {
    sessionStorage.setItem(PENDING_ORDER_KEY, JSON.stringify({ orderId, credits, at: Date.now() }));
  } catch { /* ignore */ }
}
function clearPendingOrder() {
  try { sessionStorage.removeItem(PENDING_ORDER_KEY); } catch { /* ignore */ }
}

const TX_LABEL: Record<string, string> = {
  signup_grant: "Welcome bonus", purchase: "Top-up", spend_interview: "Interview",
  spend_live: "Live conversation", refund: "Refund", adjustment: "Adjustment",
};

function formatDate(iso: string): string {
  try { return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }); }
  catch { return ""; }
}

function loadCashfree(mode: "sandbox" | "production" = "sandbox"): Promise<(args: { paymentSessionId: string; redirectTarget: "_self" | "_modal" }) => Promise<unknown>> {
  const existing = (window as Window & { Cashfree?: (options: { mode: "sandbox" | "production" }) => { checkout: (args: { paymentSessionId: string; redirectTarget: "_self" | "_modal" }) => Promise<unknown> } }).Cashfree;
  if (existing) return Promise.resolve((args) => existing({ mode }).checkout(args));
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://sdk.cashfree.com/js/v3/cashfree.js";
    script.async = true;
    script.onload = () => {
      const cashfree = (window as Window & { Cashfree?: (options: { mode: "sandbox" | "production" }) => { checkout: (args: { paymentSessionId: string; redirectTarget: "_self" | "_modal" }) => Promise<unknown> } }).Cashfree;
      if (!cashfree) reject(new Error("Cashfree checkout could not load"));
      else resolve((args) => cashfree({ mode }).checkout(args));
    };
    script.onerror = () => reject(new Error("Cashfree checkout could not load"));
    document.head.appendChild(script);
  });
}

function getStoredCashfreeMode(): CashfreeMode {
  try {
    const stored = sessionStorage.getItem(CASHFREE_MODE_KEY);
    if (stored === "production" || stored === "sandbox") return stored;
  } catch {
    // Private browsing can block sessionStorage; build mode is still reliable.
  }
  return import.meta.env.PROD ? "production" : "sandbox";
}

export default function BuyCredits() {
  const { balance, authenticated, loaded } = useCredits();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const search = useSearch();
  const params = useMemo(() => new URLSearchParams(search), [search]);
  const returnTo = useMemo(() => {
    const value = params.get("returnTo");
    return value && value.startsWith("/") && !value.startsWith("//") ? value : null;
  }, [params]);
  const returnedOrder = params.get("cashfreeOrder");
  const returnedSession = params.get("cashfreeSession");
  const heroTitle = useContent("credits.hero.title", "Lead Onto Credits");
  const heroSubtitle = useContent("credits.hero.subtitle", "1 credit = ₹1. Pay securely with UPI, cards, or net banking. Credits never expire.");
  const billingEmail = useContent("contact.billing.email", "email@leadonto.com");
  const [stage, setStage] = useState<Stage>(() => (returnedOrder ? "pending" : "pick"));
  const initialAmount = useMemo(() => {
    const raw = Number(params.get("amount"));
    return Number.isFinite(raw) && raw >= CREDIT_MIN_PURCHASE && raw <= 100_000 ? Math.floor(raw) : 10;
  }, [params]);
  const [amount, setAmount] = useState(initialAmount);
  const [orderId, setOrderId] = useState<string | null>(() => returnedOrder ?? readPendingOrder()?.orderId ?? null);
  const [orderCredits, setOrderCredits] = useState(() => returnedOrder ? initialAmount : (readPendingOrder()?.credits ?? initialAmount));
  const [submitting, setSubmitting] = useState(false);
  const [manualChecking, setManualChecking] = useState(false);
  const [pollCount, setPollCount] = useState(0);
  const [txns, setTxns] = useState<CreditTx[]>([]);
  const trackedPurchaseRef = useRef<string | null>(null);

  const valid = Number.isFinite(amount) && amount >= CREDIT_MIN_PURCHASE && amount <= 100_000;
  const loginReturnTo = returnTo ?? `/credits?amount=${valid ? amount : 10}`;

  useEffect(() => { if (authenticated) void fetchTransactions().then(setTxns); }, [authenticated, balance]);
  useEffect(() => { trackFunnel("payment_page_viewed", { returnTo: returnTo ?? undefined }); }, [returnTo]);
  useEffect(() => {
    // Payment status is polled and the component can rerender several times.
    // Report one Google Ads conversion per server-confirmed order only.
    if (stage !== "paid" || !orderId || trackedPurchaseRef.current === orderId) return;
    trackedPurchaseRef.current = orderId;
    clearPendingOrder();
    trackGoogleAdsPurchase(orderId, orderCredits);
    track("payment_success", { orderId, amount: orderCredits, method: "cashfree" });
    track("payment_approved", { orderId, amount: orderCredits, method: "cashfree" });
    trackFunnel("payment_approved", { amount: orderCredits });
    trackFunnel("payment_succeeded", { orderId, amount: orderCredits, method: "cashfree" });
  }, [orderCredits, orderId, stage]);

  useEffect(() => {
    if (stage !== "failed" || !orderId) return;
    clearPendingOrder();
    track("payment_rejected", { orderId, amount: orderCredits, method: "cashfree" });
    trackFunnel("payment_rejected", { amount: orderCredits });
  }, [orderCredits, orderId, stage]);

  const reconcile = useCallback(async (id: string) => {
    const result = await getCashfreeStatus(id);
    if (!result) return false;
    if (typeof result.credits === "number") setOrderCredits(result.credits);
    if (result.status === "paid") {
      setStage("paid");
      void refreshCredits();
      return true;
    }
    if (["failed", "cancelled", "expired"].includes(result.status)) { setStage("failed"); return true; }
    return false;
  }, []);

  useEffect(() => {
    if (returnedOrder && !returnedSession) {
      setOrderId(returnedOrder);
      setStage("pending");
      return;
    }
    if (!returnedOrder && !returnedSession && orderId && stage === "pick") {
      setStage("pending");
    }
  }, [returnedOrder, returnedSession, orderId, stage]);

  useEffect(() => {
    if (!returnedOrder || !returnedSession) return;
    setOrderId(returnedOrder);
    setStage("pending");
    let cancelled = false;
    void (async () => {
      try {
        const checkout = await loadCashfree(getStoredCashfreeMode());
        if (!cancelled) await checkout({ paymentSessionId: returnedSession, redirectTarget: "_self" });
      } catch {
        if (!cancelled) toast({ title: "Checkout could not open", description: "Please return to the app and try again.", variant: "destructive" });
      }
    })();
    return () => { cancelled = true; };
  }, [returnedOrder, returnedSession, toast]);

  const orderCreditsRef = useRef(orderCredits);
  orderCreditsRef.current = orderCredits;

  useEffect(() => {
    if (stage !== "pending" || !orderId) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempts = 0;
    const poll = async () => {
      const done = await reconcile(orderId);
      if (done || cancelled) return;
      attempts += 1;
      setPollCount(attempts);
      if (attempts >= MAX_PAYMENT_POLLS) {
        setStage("delayed");
        track("payment_pending_timeout", { orderId, amount: orderCreditsRef.current, method: "cashfree" });
        trackFunnel("payment_pending", { orderId, amount: orderCreditsRef.current, method: "cashfree" });
        return;
      }
      timer = setTimeout(() => void poll(), 4000);
    };
    void poll();
    return () => { cancelled = true; if (timer) clearTimeout(timer); };
  }, [stage, orderId, reconcile]);

  const retryReconcile = useCallback(async () => {
    if (!orderId) return;
    setManualChecking(true);
    try {
      const done = await reconcile(orderId);
      if (!done) {
        setStage("delayed");
        toast({
          title: "Still processing",
          description: "Do not pay again. Use the same order reference when you check later.",
        });
      }
    } finally {
      setManualChecking(false);
    }
  }, [orderId, reconcile, toast]);

  const copyOrderId = useCallback(() => {
    if (!orderId) return;
    void navigator.clipboard?.writeText(orderId);
    toast({ title: "Order reference copied" });
  }, [orderId, toast]);

  const startCheckout = useCallback(async () => {
    if (!valid) return;
    setSubmitting(true);
    track("payment_started", { amount, method: "cashfree" });
    trackFunnel("payment_started", { amount, method: "cashfree" });
    const result = await createCashfreeOrder(amount);
    if (!result.ok || !result.orderId || !result.paymentSessionId) {
      setSubmitting(false);
      toast({ title: "Could not start payment", description: result.error ?? "Please try again.", variant: "destructive" });
      return;
    }
    setOrderId(result.orderId);
    setOrderCredits(result.credits ?? amount);
    savePendingOrder(result.orderId, result.credits ?? amount);
    setStage("pending");
    setSubmitting(false);
    try {
       const mode = result.mode ?? (import.meta.env.PROD ? "production" : "sandbox");
       try { sessionStorage.setItem(CASHFREE_MODE_KEY, mode); } catch { /* private browsing */ }
       const checkout = await loadCashfree(mode);
      await checkout({ paymentSessionId: result.paymentSessionId, redirectTarget: "_self" });
       // Checkout opened — the closest client-side signal to "submitted".
       track("payment_submitted", { orderId: result.orderId, amount: result.credits ?? amount, method: "cashfree" });
       trackFunnel("payment_submitted", { amount: result.credits ?? amount });
    } catch {
      toast({ title: "Checkout could not open", description: "Your order is saved. You can retry from this page.", variant: "destructive" });
      setStage("pending");
    }
  }, [amount, toast, valid]);

  const reset = () => { clearPendingOrder(); setStage("pick"); setOrderId(null); setPollCount(0); };
  const uses = useMemo(() => [
    { icon: MessageCircle, title: "Live Conversation", cost: "1 credit / 12 min", note: "5 credits covers 60 minutes" },
    { icon: Mic, title: "Mock Interviews", cost: "Up to 5 credits", note: "Pay only for blocks you enter" },
    { icon: GraduationCap, title: "Everything else", cost: "Free", note: "Lessons, grammar, writing, jobs & news" },
  ], []);

  return (
    <div className="container mx-auto px-4 max-w-3xl py-8">
      <PageMeta title="Buy Credits · Lead Onto" description="Top up Lead Onto credits securely with Cashfree. 1 credit = ₹1. Credits never expire." />
      <div className="text-center mb-8">
        <div className="w-16 h-16 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center mx-auto mb-4 shadow-sm"><Coins className="w-8 h-8" /></div>
        <h1 className="text-3xl sm:text-4xl font-display font-bold text-secondary mb-2">{heroTitle}</h1>
        <p className="text-muted-foreground max-w-xl mx-auto">{heroSubtitle}</p>
      </div>
      {loaded && authenticated ? (
        <Card className="mb-6 border-none shadow-lg bg-gradient-to-br from-amber-50 to-white"><CardContent className="py-6 flex items-center justify-between">
          <div><p className="text-xs font-bold uppercase tracking-widest text-amber-600/80 mb-1">Your balance</p><p className="text-4xl font-display font-extrabold text-secondary flex items-center gap-2"><Coins className="w-7 h-7 text-amber-500" />{balance ?? "…"}<span className="text-lg font-semibold text-muted-foreground">credits</span></p></div>
          <div className="hidden sm:flex flex-col items-end gap-1 text-xs text-muted-foreground"><span className="inline-flex items-center gap-1"><InfinityIcon className="w-3.5 h-3.5" /> Never expire</span><span className="inline-flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5" /> Cashfree secured</span></div>
        </CardContent></Card>
      ) : loaded ? (
        <Card className="mb-6 border-none shadow-lg bg-gradient-to-br from-primary/5 to-white"><CardContent className="py-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"><div className="flex items-start gap-3"><Sparkles className="w-6 h-6 text-primary shrink-0 mt-0.5" /><div><p className="font-bold text-secondary">Get 20 free credits</p><p className="text-sm text-muted-foreground">Create your free account to add 20 credits—enough for about 4 hours of live conversation.</p></div></div><Link href={withAcquisition(`/login?returnTo=${encodeURIComponent(loginReturnTo)}`)}><Button className="font-bold shrink-0"><LogIn className="w-4 h-4 mr-1.5" />Create free account</Button></Link></CardContent></Card>
      ) : <div className="mb-6 flex items-center justify-center gap-2 text-sm text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" /> Loading…</div>}
      {loaded && stage === "pick" && <Card className="mb-6 border shadow-sm"><CardContent className="py-6">
        <h2 className="font-bold text-secondary mb-4">Choose an amount</h2>
         <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 mb-5">{CREDIT_QUICK_PICKS.map((c) => <button key={c} type="button" onClick={() => setAmount(c)} className={`relative rounded-xl border-2 px-4 py-3 text-left transition-all hover:shadow-sm ${amount === c ? "border-amber-400 bg-amber-50" : "border-border bg-card hover:border-amber-200"}`}><span className="block text-lg font-extrabold text-secondary flex items-center gap-1"><Coins className="w-4 h-4 text-amber-500" />{c}</span><span className="block text-xs text-muted-foreground">₹{c}</span>{c === 99 && <span className="absolute -top-2 right-2 bg-amber-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">Popular</span>}</button>)}<div className={`rounded-xl border-2 px-3 py-2 flex flex-col justify-center ${!CREDIT_QUICK_PICKS.includes(amount) ? "border-amber-400 bg-amber-50" : "border-border"}`}><label htmlFor="custom-credit-amount" className="text-[11px] font-semibold text-muted-foreground mb-1">Custom</label><input id="custom-credit-amount" type="number" min={CREDIT_MIN_PURCHASE} max={100000} value={amount} onChange={(e) => setAmount(Math.floor(Number(e.target.value)))} className="w-full bg-transparent text-lg font-extrabold text-secondary outline-none" /></div></div>
        <div className="flex items-center justify-between rounded-xl bg-muted/50 px-4 py-3 mb-5"><span className="text-sm text-muted-foreground">You'll get</span><span className="font-bold text-secondary">{valid ? amount : "—"} credits <span className="text-muted-foreground font-normal">for ₹{valid ? amount : "—"}</span></span></div>
        {authenticated ? (
          <Button className="w-full h-12 font-bold text-base bg-amber-500 hover:bg-amber-600 text-white" onClick={() => void startCheckout()} disabled={!valid || submitting}><CreditCard className="w-5 h-5 mr-2" />{submitting ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Opening secure checkout…</> : `Pay ₹${valid ? amount : "—"} securely`}</Button>
        ) : (
          <Link href={withAcquisition(`/login?returnTo=${encodeURIComponent(loginReturnTo)}`)}>
            <Button className="w-full h-12 font-bold text-base bg-amber-500 hover:bg-amber-600 text-white" disabled={!valid}>
              <LogIn className="w-5 h-5 mr-2" />Continue to sign in &amp; pay ₹{valid ? amount : "—"}
            </Button>
          </Link>
        )}
        {!valid && <p className="text-xs text-center text-destructive mt-2">Choose between {CREDIT_MIN_PURCHASE} and 100,000 credits.</p>}
      </CardContent></Card>}
      {stage === "pending" && <Card className="mb-6 border-amber-200 bg-amber-50/60 shadow-sm"><CardContent className="py-8 text-center"><Clock className="w-10 h-10 text-amber-600 animate-pulse mx-auto mb-4" /><h2 className="font-bold text-secondary text-xl mb-2">Confirming your payment</h2><p className="text-sm text-muted-foreground">Cashfree is confirming ₹{orderCredits}. Credits appear automatically after successful confirmation.</p><p className="text-xs text-muted-foreground mt-2">{pollCount ? `Checked ${pollCount} time${pollCount > 1 ? "s" : ""}.` : "Please keep this page open."}</p></CardContent></Card>}
      {stage === "delayed" && <Card className="mb-6 border-blue-200 bg-blue-50/70 shadow-sm"><CardContent className="py-7 text-center"><Clock className="mx-auto mb-3 h-10 w-10 text-blue-600" /><h2 className="mb-2 text-xl font-bold text-secondary">Payment is still processing</h2><p className="mx-auto max-w-lg text-sm text-muted-foreground">Do not pay again. Your order is saved and can still be confirmed safely.</p>{orderId && <button type="button" onClick={copyOrderId} className="mx-auto mt-3 inline-flex items-center gap-1.5 rounded-md bg-white px-3 py-1.5 font-mono text-xs text-secondary shadow-sm"><Copy className="h-3.5 w-3.5" />{orderId}</button>}<div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row"><Button onClick={() => void retryReconcile()} disabled={manualChecking}><RefreshCw className={`mr-2 h-4 w-4 ${manualChecking ? "animate-spin" : ""}`} />{manualChecking ? "Checking…" : "Check payment again"}</Button><a href={`mailto:${billingEmail}?subject=${encodeURIComponent(`Payment status: ${orderId ?? "unknown order"}`)}`}><Button variant="outline" className="w-full">Contact payment support</Button></a></div></CardContent></Card>}
      {stage === "paid" && <Card className="mb-6 border-green-200 bg-green-50/60 shadow-sm"><CardContent className="py-8 text-center"><CheckCircle2 className="w-12 h-12 text-green-600 mx-auto mb-4" /><h2 className="font-bold text-secondary text-xl mb-2">Payment successful</h2><p className="text-sm text-muted-foreground mb-6"><strong className="text-secondary">{orderCredits} credits</strong> have been added to your account.</p><div className="flex flex-col sm:flex-row gap-3 justify-center"><Button className="bg-primary hover:bg-primary/90 font-bold" onClick={() => navigate(returnTo ?? "/")}>{returnTo ? "Continue practising" : "Go to dashboard"}</Button><Button variant="outline" onClick={reset}>Buy more credits</Button></div></CardContent></Card>}
      {stage === "failed" && <Card className="mb-6 border-destructive/30 bg-destructive/5 shadow-sm"><CardContent className="py-8 text-center"><XCircle className="w-12 h-12 text-red-500 mx-auto mb-4" /><h2 className="font-bold text-secondary text-xl mb-2">Payment not completed</h2><p className="text-sm text-muted-foreground mb-6">No credits were added. You can safely try again.</p><Button variant="outline" onClick={reset}><ArrowLeft className="w-4 h-4 mr-1.5" />Try again</Button></CardContent></Card>}
      {(stage === "pick" || stage === "paid") && <Card className="mb-6 border shadow-sm"><CardContent className="py-6"><h2 className="font-bold text-secondary mb-4">How credits work</h2><div className="space-y-3">{uses.map(({ icon: Icon, title, cost, note }) => <div key={title} className="flex items-center gap-3"><div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center shrink-0"><Icon className="w-5 h-5 text-secondary" /></div><div className="min-w-0 flex-1"><p className="font-semibold text-secondary text-sm">{title}</p><p className="text-xs text-muted-foreground">{note}</p></div><span className="text-sm font-bold shrink-0 text-secondary">{cost}</span></div>)}</div><div className="mt-4 flex flex-wrap gap-3 text-xs text-muted-foreground"><span className="inline-flex items-center gap-1"><InfinityIcon className="w-3.5 h-3.5" /> Credits never expire</span><span className="inline-flex items-center gap-1"><Check className="w-3.5 h-3.5 text-green-600" /> No subscription</span><span className="inline-flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5 text-green-600" /> Secure Cashfree checkout</span></div></CardContent></Card>}
      {authenticated && txns.length > 0 && (stage === "pick" || stage === "paid") && <Card className="border shadow-sm"><CardContent className="py-6"><h2 className="font-bold text-secondary mb-4">Recent activity</h2><div className="divide-y">{txns.map((tx) => <div key={tx.id} className="flex items-center justify-between py-2.5"><div className="min-w-0"><p className="text-sm font-semibold text-secondary truncate">{tx.description || TX_LABEL[tx.type] || tx.type}</p><p className="text-xs text-muted-foreground">{formatDate(tx.createdAt)}</p></div><div className="text-right shrink-0 ml-3"><span className={`text-sm font-bold ${tx.amount >= 0 ? "text-green-600" : "text-secondary"}`}>{tx.amount >= 0 ? "+" : ""}{tx.amount}</span><p className="text-[11px] text-muted-foreground">bal {tx.balanceAfter}</p></div></div>)}</div></CardContent></Card>}
    </div>
  );
}