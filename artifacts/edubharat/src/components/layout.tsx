import { Link, useLocation } from "wouter";
import { Sparkles, FileText, MessageCircle, Route } from "lucide-react";
import { Navbar } from "./navbar";
import { MobileBottomNav } from "./mobile-bottom-nav";
import { MobileStickyCTA, shouldShowMobileStickyCTA } from "./mobile-sticky-cta";
import { useContent } from "@/lib/use-content";
import { withAcquisition } from "@/lib/analytics";

const PRODUCT_LINKS = [
  { href: "/english-guru/app", label: "English Guru Live" },
  { href: "/interview-ace", label: "Mock Interview" },
  { href: "/rozgar-samachar", label: "Jobs (Rozgar Samachar)" },
  { href: "/tools-pro", label: "Pro English tools" },
  { href: "/resume-intelligence", label: "Resume Intelligence" },
  { href: "/communication-check", label: "Communication Check" },
  { href: "/learning-journey", label: "Self learning journey" },
] as const;

// The primary three products remain in the existing header. Expose the
// remaining four directly below it, without changing the Navbar.
const DISCOVERY_LINKS = [
  { ...PRODUCT_LINKS[3], icon: Sparkles },
  { ...PRODUCT_LINKS[4], icon: FileText },
  { ...PRODUCT_LINKS[5], icon: MessageCircle },
  { ...PRODUCT_LINKS[6], icon: Route },
] as const;

function ProductDiscovery({ path }: { path: string }) {
  return (
    <nav aria-label="More learning and career products" className="w-full shrink-0 border-b border-orange-200/70 bg-orange-50/70">
      <div className="container mx-auto px-3 py-2 sm:px-4">
        <div className="flex flex-col gap-1.5 lg:flex-row lg:items-center lg:gap-4">
          <span className="text-[11px] font-bold uppercase tracking-wide text-orange-800 lg:shrink-0">Explore more</span>
          <div className="grid min-w-0 flex-1 grid-cols-2 gap-1.5 md:grid-cols-4">
            {DISCOVERY_LINKS.map(({ href, label, icon: Icon }) => {
              const active = path === href || path.startsWith(href + "/");
              return (
                <Link key={href} href={withAcquisition(href)} aria-current={active ? "page" : undefined}
                  className={`flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-center text-xs font-semibold leading-tight transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary md:text-sm ${active ? "border-orange-400 bg-orange-100 text-orange-950" : "border-orange-200 bg-white text-secondary hover:border-orange-400 hover:bg-orange-100"}`}>
                  <Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-orange-600" />
                  <span>{label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </nav>
  );
}

const FOR_LINKS = [
  { href: "/for-colleges", label: "For Colleges" },
  { href: "/business-services", label: "Business Services" },
  { href: "/pricing", label: "Pricing" },
  { href: "/credits", label: "Buy credits" },
] as const;

function Footer() {
  const [, navigate] = useLocation();
  const tagline = useContent(
    "footer.brandStatement",
    "Helping India's next generation know what to say, how to say it, and how to prepare for the opportunities ahead.",
  );
  const contactEmail = useContent("footer.contact.email", "email@leadonto.com");
  const contactPhone = useContent("footer.contact.phone", "8009785785");
  const legalOwner = useContent("legal.owner.name", "LeadOnto.com");

  return (
    <footer className="mt-auto bg-secondary text-secondary-foreground">
      <div className="container mx-auto px-4 pt-8 pb-24 md:pb-8">
        <div className="mb-6 grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-4">
          {/* Brand */}
          <div className="sm:col-span-2 md:col-span-1">
            <Link
              href="/"
              className="mb-3 block font-display text-xl font-bold text-primary transition-opacity hover:opacity-80"
            >
              Lead Onto
            </Link>
            <p className="max-w-xs text-sm leading-relaxed text-secondary-foreground/60">{tagline}</p>
          </div>

          {/* Products */}
          <div>
            <h3 className="mb-3 text-xs font-bold uppercase tracking-widest text-secondary-foreground/40">Products</h3>
            <ul className="space-y-0.5 md:space-y-1.5">
              {PRODUCT_LINKS.map(({ href, label }) => (
                <li key={href}>
                  <Link href={href} className="inline-flex min-h-10 md:min-h-0 items-center py-1 md:py-0 text-sm text-secondary-foreground/70 transition-colors hover:text-primary">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* For */}
          <div>
            <h3 className="mb-3 text-xs font-bold uppercase tracking-widest text-secondary-foreground/40">For</h3>
            <ul className="space-y-0.5 md:space-y-1.5">
              {FOR_LINKS.map(({ href, label }) => (
                <li key={href}>
                  <Link
                    href={href}
                    onClick={(e) => {
                      // Match old behaviour for /credits — always fire a navigate so
                      // wouter can attach ?returnTo params on inner pages.
                      if (href === "/credits") {
                        e.preventDefault();
                        navigate(withAcquisition("/credits"));
                      }
                    }}
                    className="inline-flex min-h-10 md:min-h-0 items-center py-1 md:py-0 text-sm text-secondary-foreground/70 transition-colors hover:text-primary"
                  >
                    {label}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  href="/b2b/login"
                  className="inline-flex min-h-10 md:min-h-0 items-center py-1 md:py-0 text-sm text-secondary-foreground/70 transition-colors hover:text-primary"
                >
                  B2B Portal
                </Link>
              </li>
            </ul>
          </div>

          {/* Company */}
          <div>
            <h3 className="mb-3 text-xs font-bold uppercase tracking-widest text-secondary-foreground/40">Company</h3>
            <ul className="space-y-0.5 md:space-y-1.5">
              <li>
                <Link href="/about-us" className="inline-flex min-h-10 md:min-h-0 items-center py-1 md:py-0 text-sm text-secondary-foreground/70 transition-colors hover:text-primary">
                  About Us
                </Link>
              </li>
              <li>
                <Link href="/contact-us" className="inline-flex min-h-10 md:min-h-0 items-center py-1 md:py-0 text-sm text-secondary-foreground/70 transition-colors hover:text-primary">
                  Contact Us
                </Link>
              </li>
              <li>
                <a href={`mailto:${contactEmail}`} className="inline-flex min-h-10 md:min-h-0 items-center py-1 md:py-0 text-sm text-secondary-foreground/70 transition-colors hover:text-primary">
                  {contactEmail}
                </a>
              </li>
              <li>
                <a href={`tel:+91${contactPhone}`} className="inline-flex min-h-10 md:min-h-0 items-center py-1 md:py-0 text-sm text-secondary-foreground/70 transition-colors hover:text-primary">
                  {contactPhone}
                </a>
              </li>
              <li>
                <Link href="/terms" className="inline-flex min-h-10 md:min-h-0 items-center py-1 md:py-0 text-sm text-secondary-foreground/70 transition-colors hover:text-primary">
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link href="/privacy-policy" className="inline-flex min-h-10 md:min-h-0 items-center py-1 md:py-0 text-sm text-secondary-foreground/70 transition-colors hover:text-primary">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/shipping-refund" className="inline-flex min-h-10 md:min-h-0 items-center py-1 md:py-0 text-sm text-secondary-foreground/70 transition-colors hover:text-primary">
                  Shipping &amp; Refund
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="flex flex-col items-center justify-between gap-2 border-t border-secondary-foreground/10 pt-4 text-xs text-secondary-foreground/40 sm:flex-row">
          <p>© {new Date().getFullYear()} Lead Onto · Legal owner: {legalOwner}. All rights reserved.</p>
          <p>Built for learners across India</p>
        </div>
      </div>
    </footer>
  );
}

export function Layout({
  children,
  compact = false,
  showFooter = true,
}: {
  children: React.ReactNode;
  compact?: boolean;
  showFooter?: boolean;
}) {
  const [location] = useLocation();
  const pathOnly = location.split("?")[0] ?? "/";
  const hasBottomNav = !["/b2b", "/admin", "/login"].some((p) => pathOnly === p || pathOnly.startsWith(`${p}/`));
  const showMobileCtaSpace = !compact && (shouldShowMobileStickyCTA(location) || hasBottomNav);
  return (
    <div className={compact ? "flex h-[100dvh] flex-col overflow-hidden bg-background" : "flex min-h-[100dvh] flex-col"}>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground focus:outline-hidden focus:ring-2 focus:ring-ring"
      >
        Skip to main content
      </a>
      <Navbar />
      {!compact && hasBottomNav && <ProductDiscovery path={pathOnly} />}
      <main
        id="main-content"
        className={
          compact
            ? "leadonto-main leadonto-main--compact flex min-h-0 min-w-0 flex-1 animate-in flex-col overflow-x-hidden overflow-y-auto pb-20 md:pb-0 fade-in duration-300"
            : `leadonto-main flex flex-1 animate-in flex-col fade-in duration-300${showMobileCtaSpace ? " pb-6 md:pb-0" : ""}`
        }
      >
        {children}
      </main>
      {showFooter && <Footer />}
      {/* Persistent mobile bottom navigation bar for primary learner journey */}
      <MobileBottomNav />
      {/* Global mobile sticky CTA — kept for compatibility */}
      <MobileStickyCTA />
    </div>
  );
}
