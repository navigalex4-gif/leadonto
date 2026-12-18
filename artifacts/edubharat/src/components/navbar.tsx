import { useState, useEffect, useRef } from "react";
import { Link, useLocation } from "wouter";
import * as Popover from "@radix-ui/react-popover";
import {
  Bookmark,
  LogIn,
  LogOut,
  User,
  BarChart2,
  Menu,
  X,
  BookOpen,
  Mic,
  Newspaper,
  Settings,
  FileText,
  Route,
  Coins,
  Sparkles,
  Shield,
  CreditCard,
  Users as UsersIcon,
  Building2,
  BriefcaseBusiness,
  Tag,
  ChevronDown,
  MessageCircle,
} from "lucide-react";
import { useHistory } from "@/lib/use-history";
import { useAuth } from "@/lib/use-auth";
import { useCredits } from "@/lib/use-credits";
import { withAcquisition } from "@/lib/analytics";
import { Button } from "@/components/ui/button";

/** Main learner-facing tabs kept uncluttered in desktop navbar; full product suite lives in Footer & mobile drawer. */
const NAV_TABS = [
  { href: "/english-guru/app", label: "Speak English", shortLabel: "Speak", icon: Mic },
  { href: "/interview-ace", label: "Interview Practice", shortLabel: "Interview", icon: MessageCircle },
  { href: "/rozgar-samachar", label: "Jobs", shortLabel: "Jobs", icon: Newspaper },
  { href: "/progress", label: "My Progress", shortLabel: "Progress", icon: BarChart2 },
] as const;

export const PRO_LINKS = [
  { href: "/tools-pro", label: "Pro English tools", icon: Sparkles },
  { href: "/resume-intelligence", label: "Resume Intelligence", icon: FileText },
  { href: "/communication-check", label: "Communication Check", icon: MessageCircle },
  { href: "/learning-journey", label: "Self learning journey", icon: Route },
] as const;

const PRODUCT_LINKS = [
  { href: "/english-guru/app", label: "English Guru Live", icon: Mic },
  { href: "/english-guru/roadmap", label: "Lessons & 7 Activities", icon: BookOpen },
  { href: "/interview-ace", label: "Interview Ace", icon: MessageCircle },
  { href: "/rozgar-samachar", label: "Rozgar Samachar (Jobs)", icon: Newspaper },
  ...PRO_LINKS,
] as const;

const SECONDARY_LINKS = [
  { href: "/for-colleges", label: "For Colleges", icon: Building2 },
  { href: "/business-services", label: "Business Services", icon: BriefcaseBusiness },
  { href: "/pricing", label: "Pricing", icon: Tag },
] as const;

export function Navbar({ showExplorePro = false }: { showExplorePro?: boolean }) {
  const [location] = useLocation();
  const { items } = useHistory();
  const { user, logout } = useAuth();
  const { balance, authenticated, refetch: refetchCredits } = useCredits();
  const [open, setOpen] = useState(false);
  const [productsOpen, setProductsOpen] = useState(false);
  const drawerRef = useRef<HTMLDivElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  const isB2BRoute = location.startsWith("/b2b");

  useEffect(() => {
    void refetchCredits();
  }, [user?.id, refetchCredits]);
  useEffect(() => {
    setOpen(false);
    setProductsOpen(false);
  }, [location]);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    previouslyFocusedRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const drawer = drawerRef.current;
    const firstFocusable = drawer?.querySelector<HTMLElement>("button, a[href], input, select, textarea, [tabindex]:not([tabindex='-1'])");
    firstFocusable?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        return;
      }
      if (event.key !== "Tab" || !drawer) return;
      const focusable = Array.from(drawer.querySelectorAll<HTMLElement>("button, a[href], input, select, textarea, [tabindex]:not([tabindex='-1'])"))
        .filter((element) => !element.hasAttribute("disabled"));
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      previouslyFocusedRef.current?.focus();
      previouslyFocusedRef.current = null;
    };
  }, [open]);
  const isActive = (href: string) => location === href;
  const pathOnly = location.split("?")[0] ?? "/";

  // Interview Ace is a stateful route. From its feedback screen, a second tap
  // on the nav item must deliberately request the setup screen instead of
  // leaving the user on the completed report.
  const linkFor = (href: string) => {
    if (href === "/interview-ace" && pathOnly === "/interview-ace") {
      return "/interview-ace?begin=1";
    }
    return href;
  };

  return (
    <>
      <nav className="leadonto-navbar w-full max-w-full border-b sticky top-0 z-50 overflow-visible bg-white text-[#17204d]">
        <div className="container @container relative mx-auto flex w-full min-w-0 max-w-6xl items-center gap-1.5 px-3 sm:gap-2.5 sm:px-4 h-12 md:h-13 overflow-visible">
          {/* Logo */}
          <Link
            href="/"
            className="font-display inline-flex min-h-10 items-center font-extrabold text-base sm:text-lg text-primary tracking-tight shrink-0"
          >
            Lead Onto
          </Link>

          {/* Clean beginner-friendly tablet & desktop navigation */}
          {!isB2BRoute && (
            <div className="hidden md:flex items-center gap-0.5 lg:gap-1 ml-1 lg:ml-3 min-w-0">
              {NAV_TABS.map(({ href, label, shortLabel, icon: Icon }) => {
                const active =
                  href === "/english-guru/app"
                    ? pathOnly.startsWith("/english-guru")
                    : pathOnly === href;
                return (
                  <Link
                    key={href}
                    href={linkFor(href)}
                    className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg px-1.5 @min-[880px]:px-2 py-1.5 text-xs font-bold whitespace-nowrap transition-colors ${
                      active
                        ? "bg-primary/10 text-primary"
                        : "text-secondary/85 hover:bg-muted/60 hover:text-secondary"
                    }`}
                  >
                    <Icon className="hidden h-3.5 w-3.5 shrink-0 @min-[880px]:inline" />
                    <span className="@min-[1100px]:hidden">{shortLabel}</span>
                    <span className="hidden @min-[1100px]:inline">{label}</span>
                  </Link>
                );
              })}
            </div>
          )}

          {/* Spacer */}
          <div className="flex-1" />

          {showExplorePro && (
            <Popover.Root open={productsOpen} onOpenChange={setProductsOpen}>
              <Popover.Trigger
                type="button"
                className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-full border border-orange-200/45 bg-orange-100/10 px-2 text-xs font-bold !text-orange-100 hover:bg-orange-100/20 focus-visible:outline-2 focus-visible:outline-orange-200 data-[state=open]:bg-orange-100/20 sm:px-3"
              >
                <Sparkles aria-hidden="true" className="hidden h-3.5 w-3.5 text-orange-300 min-[400px]:block md:max-lg:hidden" />
                Explore Pro
                <ChevronDown aria-hidden="true" className={`h-3.5 w-3.5 transition-transform ${productsOpen ? "rotate-180" : ""}`} />
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content
                  aria-label="Explore Pro"
                  sideOffset={8}
                  collisionPadding={10}
                  className="z-[60] grid max-h-[var(--radix-popover-content-available-height)] w-[min(18rem,calc(100vw-20px))] gap-1 overflow-y-auto rounded-2xl border border-orange-200 bg-white p-1.5 text-secondary shadow-xl"
                >
                  {PRO_LINKS.map(({ href, label, icon: Icon }) => {
                    const active = pathOnly === href || pathOnly.startsWith(href + "/");
                    return (
                      <Link
                        key={href}
                        href={withAcquisition(href)}
                        aria-current={active ? "page" : undefined}
                        onClick={() => setProductsOpen(false)}
                        className="flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold hover:bg-orange-50 focus-visible:outline-2 focus-visible:outline-orange-500 aria-[current=page]:bg-orange-100"
                      >
                        <Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-orange-600" />
                        {label}
                      </Link>
                    );
                  })}
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>
          )}

          {/* Right actions (tablet & desktop) */}
          {!isB2BRoute && (
            <div className="hidden md:flex items-center gap-1.5 lg:gap-2 shrink-0">
              {user?.isAdmin && (
                <Link
                  href="/admin"
                  title="Admin Panel"
                  className="inline-flex min-h-10 items-center gap-1 rounded-full border border-violet-200 bg-violet-50 px-2 py-1 text-xs font-bold !text-violet-800 hover:bg-violet-100 whitespace-nowrap"
                >
                  <Shield className="hidden h-3 w-3 @min-[880px]:inline" />
                  Admin
                </Link>
              )}

              {authenticated && (
                <Link
                  href={withAcquisition("/buy-credits")}
                  title="Your credits"
                  className="leadonto-credit inline-flex min-h-10 items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700 hover:bg-amber-100 whitespace-nowrap"
                >
                  <Coins className="h-3.5 w-3.5" />
                  {balance ?? "…"}
                </Link>
              )}

              <Link
                href={withAcquisition("/english-guru/app")}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#F97316] px-3 lg:px-3.5 py-1.5 text-xs font-extrabold text-white shadow-xs hover:bg-[#C2410C] whitespace-nowrap"
              >
                Start Free
              </Link>

              {user ? (
                <div className="flex items-center gap-1.5">
                  <Link href="/profile" className="flex min-h-10 items-center gap-1.5 transition-opacity hover:opacity-80">
                    {user.picture ? (
                      <img
                        src={user.picture}
                        alt={user.name ?? user.email}
                        width={26}
                        height={26}
                        className="h-6 w-6 rounded-full border border-primary/20"
                      />
                    ) : (
                      <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10">
                        <User className="h-3 w-3 text-primary" />
                      </div>
                    )}
                    <span className="hidden @min-[1060px]:inline max-w-[60px] truncate text-xs font-semibold text-white">
                      {user.name ?? user.email}
                    </span>
                  </Link>
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label="Sign out"
                    className="h-10 px-2.5 text-xs font-semibold text-muted-foreground hover:text-destructive whitespace-nowrap"
                    onClick={logout}
                  >
                    <LogOut className="mr-1 h-3.5 w-3.5" />
                    <span className="hidden @min-[950px]:inline">Sign out</span>
                  </Button>
                </div>
              ) : (
                <Link href={withAcquisition(`/login?returnTo=${encodeURIComponent(location)}`)}>
                  <Button variant="outline" size="sm" className="leadonto-sign-in h-10 px-3 text-xs font-semibold whitespace-nowrap">
                    <LogIn className="mr-1 h-3.5 w-3.5" />
                    Sign in
                  </Button>
                </Link>
              )}
            </div>
          )}

          {/* Mobile right side */}
          <div className="flex items-center gap-1.5 ml-auto md:hidden">
            {!isB2BRoute && authenticated && (
              <Link
                href={withAcquisition("/credits")}
                className="leadonto-credit inline-flex min-h-10 items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700"
                title="Your credits"
              >
                <Coins className="h-3.5 w-3.5" />
                {balance ?? "…"}
              </Link>
            )}
            {!isB2BRoute && !user && (
              <Link
                href={withAcquisition(`/login?returnTo=${encodeURIComponent(location)}`)}
                className="inline-flex min-h-10 min-w-10 items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold !text-[#17204d] shadow-xs transition-colors hover:bg-slate-100"
                aria-label="Sign in"
                title="Sign in"
              >
                <LogIn className="h-3.5 w-3.5 shrink-0 !text-[#17204d]" />
                <span className="hidden min-[360px]:inline !text-[#17204d] whitespace-nowrap">Sign in</span>
              </Link>
            )}
            <button
              onClick={() => setOpen((o) => !o)}
              className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-[#17204d] shadow-sm transition-colors hover:bg-slate-100"
              aria-label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
              aria-controls="mobile-navigation-drawer"
            >
              {open ? <X className="h-5 w-5 text-[#17204d]" /> : <Menu className="h-5 w-5 text-[#17204d]" />}
            </button>
          </div>
        </div>
      </nav>

      {/* Mobile drawer overlay */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/40 md:hidden"
          onClick={() => setOpen(false)}
          aria-hidden
        />
      )}

      {/* Mobile drawer */}
      <div
        id="mobile-navigation-drawer"
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-hidden={!open}
        aria-label="Mobile navigation"
        className={`fixed right-0 top-0 z-50 flex h-full w-72 max-w-[85vw] flex-col bg-white shadow-2xl transition-transform duration-300 ease-in-out md:hidden ${
          open ? "translate-x-0 pointer-events-auto visible" : "translate-x-full pointer-events-none invisible"
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b px-5">
          <span className="font-display text-lg font-extrabold text-primary">Lead Onto</span>
          <button
            onClick={() => setOpen(false)}
            className="flex min-h-11 min-w-11 items-center justify-center rounded-lg p-2 hover:bg-muted"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5 text-secondary" />
          </button>
        </div>

        <div className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Products</p>
          {PRODUCT_LINKS.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={linkFor(href)}
              className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition-colors ${
                pathOnly === href ? "bg-primary/10 text-primary" : "text-secondary hover:bg-muted"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {label}
              {pathOnly === href && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-primary" />}
            </Link>
          ))}

          <div className="mx-3 my-3 h-px bg-border" />
          <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">For business</p>
          {SECONDARY_LINKS.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition-colors ${
                isActive(href) ? "bg-primary/10 text-primary" : "text-secondary hover:bg-muted"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {label}
            </Link>
          ))}
          <Link
            href="/b2b/login"
            className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition-colors ${
              location.startsWith("/b2b") ? "bg-violet-50 text-violet-700" : "text-secondary hover:bg-muted"
            }`}
          >
            <Building2 className="h-4 w-4 shrink-0" />
            B2B Portal
          </Link>

          {user?.isAdmin && (
            <>
              <div className="mx-3 my-3 h-px bg-border" />
              <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Admin Panel</p>
              <Link
                href="/admin-payments"
                className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition-colors ${
                  isActive("/admin-payments") || isActive("/admin")
                    ? "bg-violet-50 text-violet-700"
                    : "text-secondary hover:bg-muted"
                }`}
              >
                <CreditCard className="h-4 w-4 shrink-0" />
                Payments
              </Link>
              <Link
                href="/admin-users"
                className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition-colors ${
                  isActive("/admin-users") ? "bg-violet-50 text-violet-700" : "text-secondary hover:bg-muted"
                }`}
              >
                <UsersIcon className="h-4 w-4 shrink-0" />
                Users
              </Link>
              <Link
                href="/admin-content"
                className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition-colors ${
                  isActive("/admin-content") ? "bg-violet-50 text-violet-700" : "text-secondary hover:bg-muted"
                }`}
              >
                <FileText className="h-4 w-4 shrink-0" />
                Content
              </Link>
            </>
          )}

          <div className="mx-3 my-3 h-px bg-border" />
          <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">My Account</p>

          <Link
            href="/progress"
            className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition-colors ${
              isActive("/progress") ? "bg-primary/10 text-primary" : "text-secondary hover:bg-muted"
            }`}
          >
            <BarChart2 className="h-4 w-4 shrink-0" />
            Progress
          </Link>

          <Link
            href="/history"
            className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition-colors ${
              isActive("/history") ? "bg-primary/10 text-primary" : "text-secondary hover:bg-muted"
            }`}
          >
            <Bookmark className="h-4 w-4 shrink-0" />
            Saved
            {items.length > 0 && (
              <span className="ml-auto flex h-5 w-5 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                {items.length}
              </span>
            )}
          </Link>

          <Link
            href="/profile"
            className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition-colors ${
              isActive("/profile") ? "bg-primary/10 text-primary" : "text-secondary hover:bg-muted"
            }`}
          >
            <Settings className="h-4 w-4 shrink-0" />
            My Profile
          </Link>

          <Link
            href={withAcquisition("/credits")}
            className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition-colors ${
              isActive("/credits") ? "bg-primary/10 text-primary" : "text-secondary hover:bg-muted"
            }`}
          >
            <Coins className="h-4 w-4 shrink-0" />
            Credits
            {authenticated && (
              <span className="ml-auto inline-flex items-center gap-1 text-xs font-bold text-amber-600">
                <Coins className="h-3.5 w-3.5" />
                {balance ?? "â€¦"}
              </span>
            )}
          </Link>
        </div>

        <div className="border-t px-4 py-4">
          {isB2BRoute ? (
            <Link href="/" onClick={() => setOpen(false)} className="block">
              <Button variant="outline" className="w-full font-semibold">
                â† Back to Lead Onto
              </Button>
            </Link>
          ) : user ? (
            <div className="flex items-center gap-3">
              {user.picture ? (
                <img
                  src={user.picture}
                  alt=""
                  width={36}
                  height={36}
                  className="h-9 w-9 shrink-0 rounded-full border-2 border-primary/20"
                />
              ) : (
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10">
                  <User className="h-5 w-5 text-primary" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-secondary">{user.name ?? "User"}</p>
                <p className="truncate text-xs text-muted-foreground">{user.email}</p>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="min-h-11 shrink-0 px-3 text-sm font-semibold text-muted-foreground hover:text-destructive"
                onClick={() => {
                  void logout();
                  setOpen(false);
                }}
              >
                <LogOut className="mr-2 h-4 w-4" />
                Sign out
              </Button>
            </div>
          ) : (
            <Link href={withAcquisition(`/login?returnTo=${encodeURIComponent(location)}`)} className="block">
              <Button className="w-full min-h-11 font-bold">
                <LogIn className="mr-2 h-4 w-4" />
                Sign In
              </Button>
            </Link>
          )}
        </div>
      </div>
    </>
  );
}

