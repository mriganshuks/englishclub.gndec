import { useMemo, useState } from "react";
import { Link } from "react-router";
import {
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
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const { loading: settingsLoading, recruitmentsActive, resultsActive } = usePublicSettings();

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
          {/* Primary Row: Logo + Desktop Tubelight Bar + Join CTA */}
          <div className="h-[52px] sm:h-[68px] flex items-center justify-between gap-2.5 sm:gap-3">
            <Link to="/" className="flex items-center gap-2 sm:gap-3 group shrink-0 min-w-0">
              <img
                src="/images/logo-emblem.png"
                alt="English Club Logo"
                className="h-7 sm:h-10 w-auto object-contain shrink-0 transition-transform duration-200 group-hover:scale-[1.03]"
              />
              <div className="flex flex-col leading-none min-w-0">
                <span className="font-[var(--font-display)] text-sm sm:text-xl font-bold tracking-tight text-white truncate">
                  English Club
                </span>
                <span className="text-[11px] font-medium text-slate-400 hidden sm:block mt-0.5">
                  GNDEC, Ludhiana
                </span>
              </div>
            </Link>

            {/* Inline on desktop (lg+) where there is ample horizontal space */}
            <div className="hidden lg:flex items-center justify-center flex-1 min-w-0">
              <NavBar items={navItems} />
            </div>

            <LiquidMetalButton
              to="/join"
              size="sm"
              label="Join the Club"
              className="shrink-0"
            >
              <span>Join the Club</span>
              <ArrowUpRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </LiquidMetalButton>
          </div>

          {/* Dedicated non-overlapping Tubelight Nav row for mobile & tablet (< lg) */}
          <div className="lg:hidden pb-2 pt-1 border-t border-white/5">
            <NavBar items={navItems} />
          </div>
        </div>
      </nav>
    </header>
  );
}
