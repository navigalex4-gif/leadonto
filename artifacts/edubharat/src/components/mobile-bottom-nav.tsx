import { Link, useLocation } from "wouter";
import { Home, Mic, Briefcase, BarChart2, GraduationCap } from "lucide-react";

const TABS = [
  { href: "/", label: "होम · Home", Icon: Home },
  { href: "/english-guru/app", label: "Speak", Icon: Mic },
  { href: "/interview-ace", label: "Interview", Icon: GraduationCap },
  { href: "/rozgar-samachar", label: "Jobs", Icon: Briefcase },
  { href: "/progress", label: "Progress", Icon: BarChart2 },
] as const;

const HIDE_PREFIXES = ["/b2b", "/admin", "/login"];

export function MobileBottomNav() {
  const [location] = useLocation();
  const pathOnly = location.split("?")[0] ?? "/";
  if (HIDE_PREFIXES.some((prefix) => pathOnly === prefix || pathOnly.startsWith(`${prefix}/`))) {
    return null;
  }

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm shadow-[0_-4px_16px_rgba(15,23,42,0.06)] md:hidden"
    >
      {TABS.map(({ href, label, Icon }) => {
        const active =
          href === "/"
            ? pathOnly === "/"
            : pathOnly === href || (href === "/english-guru/app" && pathOnly.startsWith("/english-guru"));
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 py-1 text-[10px] font-bold transition-colors active:scale-95 ${
              active ? "text-[#F97316]" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Icon className={`h-4 w-4 shrink-0 ${active ? "text-[#F97316]" : "text-slate-500"}`} aria-hidden="true" />
            <span className="truncate max-w-[60px] leading-tight">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
