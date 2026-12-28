import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router";
import { AnimatePresence, motion } from "motion/react";
import {
  Menu,
  X,
  ArrowUpRight,
  Home,
  Calendar,
  Images,
  Users,
  BookOpen,
  Award,
} from "lucide-react";
import { usePublicSettings } from "../hooks/usePublicSettings";
import { NavBar, TubelightNavItem } from "./ui/tubelight-navbar";
import { LiquidMetalButton } from "./ui/liquid-metal-button";

export function Navbar() {
  const location = useLocation();
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { loading: settingsLoading, recruitmentsActive, resultsActive } = usePublicSettings();

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const navItems: TubelightNavItem[] = useMemo(
    () => [
      { name: "Home", url: "/", icon: Home },
      { name: "Events", url: "/events", icon: Calendar, matchPrefixes: ["/register"] },
      { name: "Gallery", url: "/gallery", icon: Images },
      { name: "Team", url: "/team", icon: Users },
      {
        name: "Publications",
        url: "/articles",
        icon: BookOpen,
        matchPrefixes: ["/submit", "/submit-article", "/edit-submission"],
      },
      ...(settingsLoading || !resultsActive
        ? []
        : [
            {
              name: "Results",
              url: "/results",
              icon: Award,
              matchPrefixes: ["/recruitment-results"],
            },
          ]),
    ],
    [settingsLoading, resultsActive]
  );

  const isItemActive = (item: TubelightNavItem) => {
    const pathname = location.pathname;
    if (item.url === "/") return pathname === "/";
    if (pathname === item.url || pathname.startsWith(`${item.url}/`)) return true;
    return Boolean(
      item.matchPrefixes?.some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
      )
    );
  };

  const showAnnouncement =
    !settingsLoading && !bannerDismissed && (recruitmentsActive || resultsActive);

  return (
    <header className="sticky top-0 z-40 w-full">
      {showAnnouncement && (
        <div className="bg-[#141c2e] text-white border-b border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex items-center justify-between gap-3 text-xs sm:text-sm">
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-block w-2 h-2 rounded-full bg-amber-400 shrink-0" />
              <p className="truncate font-medium text-slate-200">
                {resultsActive
                  ? "Recruitment results are now live — check your application status."
                  : "Applications for the English Club GNDEC cohort are open."}
              </p>
              <Link
                to={resultsActive ? "/results" : "/join"}
                className="inline-flex items-center gap-1 font-semibold text-amber-300 hover:text-amber-200 whitespace-nowrap transition-colors shrink-0"
              >
                {resultsActive ? "View results" : "Apply now"}
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <button
              onClick={() => setBannerDismissed(true)}
              aria-label="Dismiss announcement"
              className="p-1 rounded text-slate-400 hover:text-white transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <nav className="bg-[#090d16]/80 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-3 sm:px-6">
          {/* Primary Row: Logo + Desktop Tubelight Bar + Desktop Join CTA / Mobile 3-Line Menu */}
          <div className="h-[56px] sm:h-[68px] flex items-center justify-between gap-2.5 sm:gap-3">
            <Link to="/" className="flex items-center gap-2 sm:gap-3 group shrink-0 min-w-0">
              <img
                src="/images/logo-emblem.png"
                alt="English Club Logo"
                className="h-8 sm:h-10 w-auto object-contain shrink-0 transition-transform duration-200 group-hover:scale-[1.03]"
              />
              <div className="flex flex-col leading-none min-w-0">
                <span className="font-[var(--font-display)] text-base sm:text-xl font-bold tracking-tight text-white truncate">
                  English Club
                </span>
                <span className="text-[11px] font-medium text-slate-400 hidden sm:block mt-0.5">
                  GNDEC, Ludhiana
                </span>
              </div>
            </Link>

            {/* Inline Tubelight bar on desktop (lg+) */}
            <div className="hidden lg:flex items-center justify-center flex-1 min-w-0">
              <NavBar items={navItems} />
            </div>

            {/* Join CTA on desktop (lg+) */}
            <div className="hidden lg:flex shrink-0">
              <LiquidMetalButton
                to="/join"
                size="sm"
                label="Join the Club"
                className="shrink-0"
              >
                <span>Join the Club</span>
                <ArrowUpRight className="w-4 h-4" />
              </LiquidMetalButton>
            </div>

            {/* 3-line Menu Toggle for smaller devices (< lg) */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden w-10 h-10 rounded-xl border border-white/15 bg-[#0f1523]/90 text-slate-100 hover:text-white hover:border-[#4f75ff]/60 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Clean Dropdown Menu Panel for smaller devices (< lg) */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="lg:hidden overflow-hidden border-t border-white/10 bg-[#090d16]/98 backdrop-blur-xl"
            >
              <div className="px-4 py-4 space-y-1.5">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = isItemActive(item);
                  return (
                    <Link
                      key={item.name}
                      to={item.url}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                        active
                          ? "bg-[#4f75ff]/15 text-[#86a2ff] border border-[#4f75ff]/30"
                          : "text-slate-200 hover:bg-white/5 hover:text-white border border-transparent"
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.name}</span>
                    </Link>
                  );
                })}

                <div className="pt-3 mt-2 border-t border-white/10">
                  <LiquidMetalButton
                    to="/join"
                    onClick={() => setMobileMenuOpen(false)}
                    fullWidth
                    size="md"
                    label="Join the Club"
                  >
                    <span>Join the Club</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </LiquidMetalButton>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>
    </header>
  );
}
