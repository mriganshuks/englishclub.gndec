import { useCallback, useEffect, useState } from "react";
import { motion } from "motion/react";
import { Link } from "react-router";
import {
  ArrowDown,
  ArrowRight,
  Calendar,
  MapPin,
  PenTool,
  Image as ImageIcon,
} from "lucide-react";
import { eventService } from "../../services/eventService";
import { memberService } from "../../services/memberService";
import { submissionService, Submission } from "../../services/submissionService";
import { settingsServices } from "../../services/settingsServices";
import { supabase } from "../../lib/supabase";
import { LiquidMetalButton } from "../components/ui/liquid-metal-button";
import {
  ClubEvent,
  formatDisplayDate,
  getEventPosterUrl,
  getEventStatus,
  isCourtroomEvent,
  mergePublications,
} from "../../lib/contentUtils";

const DEFAULT_ACTIVE_MEMBERS_FLOOR = (() => {
  const configured = Number(import.meta.env.VITE_ACTIVE_MEMBERS_COUNT);
  return Number.isFinite(configured) && configured > 0 ? Math.floor(configured) : 96;
})();

const MISSION_COMMITMENTS = [
  {
    step: "01",
    title: "Articulate Thinking",
    body: "Develop rigor in public speaking, analytical writing, structured presentation, and interpersonal dialogue.",
  },
  {
    step: "02",
    title: "Composure Under Pressure",
    body: "Build genuine stage presence and conviction for interviews, debates, conferences, and leadership roles.",
  },
  {
    step: "03",
    title: "Principled Leadership",
    body: "Cultivate ethical judgment, critical inquiry, and collaborative execution that carry well beyond graduation.",
  },
];

export function Home() {
  const [events, setEvents] = useState<ClubEvent[]>([]);
  const [articles, setArticles] = useState<Submission[]>([]);
  const [activeMembers, setActiveMembers] = useState<number>(DEFAULT_ACTIVE_MEMBERS_FLOOR);
  const [loadingFeed, setLoadingFeed] = useState(true);

  const loadHomeData = useCallback(async (isInitial = false) => {
    if (isInitial) setLoadingFeed(true);
    try {
      const [eventsRes, articlesRes, membersRes, settingsRes, supabaseSettingsRes] =
        await Promise.allSettled([
          eventService.getAllEvents(),
          submissionService.getApprovedSubmissions(),
          memberService.getAllMembers(),
          settingsServices.getSettings(),
          supabase.from("settings").select("*").eq("id", 1).maybeSingle(),
        ]);

      if (eventsRes.status === "fulfilled" && Array.isArray(eventsRes.value)) {
        const sortedEvents = [...eventsRes.value].sort((a: ClubEvent, b: ClubEvent) =>
          String(b.event_date || "").localeCompare(String(a.event_date || ""))
        );
        setEvents(sortedEvents);
      }

      if (articlesRes.status === "fulfilled" && Array.isArray(articlesRes.value)) {
        const sortedArticles = [...articlesRes.value].sort((a, b) =>
          String(b.submitted_at || "").localeCompare(String(a.submitted_at || ""))
        );
        setArticles(sortedArticles);
      }

      const apiSettingsCount =
        settingsRes.status === "fulfilled" ? Number(settingsRes.value?.activeMembersCount) : NaN;
      const dbSettingsCount =
        supabaseSettingsRes.status === "fulfilled"
          ? Number(
              (supabaseSettingsRes.value?.data as Record<string, unknown> | null)
                ?.active_members_count
            )
          : NaN;
      const dbMembersCount =
        membersRes.status === "fulfilled" && Array.isArray(membersRes.value)
          ? membersRes.value.length
          : 0;

      if (Number.isFinite(apiSettingsCount) && apiSettingsCount > 0) {
        setActiveMembers(Math.floor(apiSettingsCount));
      } else if (Number.isFinite(dbSettingsCount) && dbSettingsCount > 0) {
        setActiveMembers(Math.floor(dbSettingsCount));
      } else {
        setActiveMembers(Math.max(dbMembersCount, DEFAULT_ACTIVE_MEMBERS_FLOOR));
      }
    } finally {
      if (isInitial) setLoadingFeed(false);
    }
  }, []);

  useEffect(() => {
    loadHomeData(true);

    const channel = supabase
      .channel("home_live_updates")
      .on("postgres_changes", { event: "*", schema: "public", table: "events" }, () => {
        loadHomeData(false);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "submissions" }, () => {
        loadHomeData(false);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "members" }, () => {
        loadHomeData(false);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "settings" }, () => {
        loadHomeData(false);
      })
      .subscribe();

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        loadHomeData(false);
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      supabase.removeChannel(channel);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [loadHomeData]);

  const displayedEvents = events.slice(0, 4);
  const displayedPublications = mergePublications(articles);
  const publishedArticlesCount = displayedPublications.length;

  return (
    <div className="bg-background text-foreground">
      {/* Full-Width Immersive Editorial Photographic Hero */}
      <section className="relative w-full min-h-[64vh] sm:min-h-[80vh] lg:min-h-[86vh] flex flex-col justify-between overflow-hidden bg-[#090d16] border-b border-white/10">
        {/* Full-bleed English Club group photograph */}
        <div className="absolute inset-0">
          <img
            src="/images/group-photo.jpg"
            alt="Members of the English Club gathered at Guru Nanak Dev Engineering College"
            className="w-full h-full object-cover object-[center_26%] sm:object-[center_28%] select-none"
            loading="eager"
            decoding="async"
          />

          {/* Subtle deep navy wash (~62% opacity) keeping members clearly recognizable */}
          <div
            className="absolute inset-0 bg-[#090d16]/62"
            aria-hidden="true"
          />

          {/* Soft radial & edge vignette for crisp central text contrast */}
          <div
            className="absolute inset-0"
            aria-hidden="true"
            style={{
              background:
                "radial-gradient(ellipse 68% 56% at 50% 48%, rgba(9, 13, 22, 0.34) 0%, rgba(9, 13, 22, 0.14) 55%, rgba(9, 13, 22, 0.56) 100%)",
            }}
          />
          <div
            className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#090d16]/55 to-transparent"
            aria-hidden="true"
          />
          <div
            className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#090d16]/80 via-[#090d16]/35 to-transparent"
            aria-hidden="true"
          />

          {/* Barely noticeable editorial film-grain texture */}
          <div
            className="absolute inset-0 opacity-[0.03] mix-blend-overlay pointer-events-none"
            aria-hidden="true"
            style={{
              backgroundImage:
                "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
            }}
          />
        </div>

        {/* Top balance spacer */}
        <div className="relative z-10 h-3 sm:h-8" aria-hidden="true" />

        {/* Centrally Aligned Editorial Typography & Actions */}
        <div className="relative z-10 w-full max-w-5xl mx-auto px-4 sm:px-8 py-10 sm:py-20 flex flex-col items-center text-center">
          <motion.div
            className="flex flex-col items-center"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          >
            <p className="text-[10px] sm:text-xs font-semibold uppercase tracking-[0.26em] text-[#9eb5ff] mb-3.5 sm:mb-6">
              THE ENGLISH CLUB
            </p>

            <h1 className="hero-headline-shine font-[var(--font-display)] text-[1.9rem] sm:text-5xl md:text-6xl lg:text-[4.5rem] font-black tracking-[-0.03em] leading-[1.06] max-w-4xl">
              <span className="block">Where Quiet Thoughts</span>
              <span className="block">Learn to Take the Floor</span>
            </h1>

            <p className="mt-3.5 sm:mt-6 text-sm sm:text-lg md:text-[1.2rem] text-slate-200/90 max-w-xl leading-relaxed font-normal drop-shadow-[0_1px_10px_rgba(9,13,22,0.55)]">
              A space for speaking, writing, debating and expressing.
            </p>

            <div className="mt-6 sm:mt-10 flex flex-wrap items-center justify-center gap-3 sm:gap-4">
              <LiquidMetalButton
                to="/events"
                size="lg"
                label="Explore Events"
              >
                <span>Explore Events</span>
                <ArrowRight className="w-4 h-4" />
              </LiquidMetalButton>
              <LiquidMetalButton
                to="/articles"
                size="lg"
                label="Read Publications"
              >
                <span>Read Publications</span>
              </LiquidMetalButton>
            </div>
          </motion.div>
        </div>

        {/* Minimal Scroll Indicator */}
        <div className="relative z-10 pb-6 sm:pb-8 flex justify-center">
          <a
            href="#club-stats"
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-200/75 hover:text-white transition-colors"
          >
            <span>SCROLL TO EXPLORE</span>
            <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      </section>

      {/* Separate Statistics Section — Compact 3-Column Strip Across All Devices */}
      <section
        id="club-stats"
        className="border-b border-white/10 bg-[#0f1523] scroll-mt-24"
      >
        <div className="max-w-7xl mx-auto px-2 sm:px-6">
          <div className="grid grid-cols-3 divide-x divide-white/10 text-center">
            <Link
              to="/team"
              className="py-5 sm:py-9 px-2 sm:px-4 hover:bg-white/[0.02] transition-colors block"
            >
              {loadingFeed ? (
                <div className="h-8 sm:h-14 w-12 sm:w-24 mx-auto rounded-lg bg-white/10 animate-pulse mb-1.5" />
              ) : (
                <div className="font-[var(--font-display)] text-2xl sm:text-5xl lg:text-6xl font-extrabold tabular-nums text-white tracking-tight">
                  {activeMembers}
                </div>
              )}
              <div className="text-[11px] sm:text-base lg:text-lg font-semibold text-slate-300 mt-1 sm:mt-2 leading-snug">
                Active Members
              </div>
            </Link>

            <Link
              to="/events"
              className="py-5 sm:py-9 px-2 sm:px-4 hover:bg-white/[0.02] transition-colors block"
            >
              {loadingFeed ? (
                <div className="h-8 sm:h-14 w-10 sm:w-20 mx-auto rounded-lg bg-white/10 animate-pulse mb-1.5" />
              ) : (
                <div className="font-[var(--font-display)] text-2xl sm:text-5xl lg:text-6xl font-extrabold tabular-nums text-white tracking-tight">
                  {events.length}
                </div>
              )}
              <div className="text-[11px] sm:text-base lg:text-lg font-semibold text-slate-300 mt-1 sm:mt-2 leading-snug">
                Events Hosted
              </div>
            </Link>

            <Link
              to="/articles"
              className="py-5 sm:py-9 px-2 sm:px-4 hover:bg-white/[0.02] transition-colors block"
            >
              {loadingFeed ? (
                <div className="h-8 sm:h-14 w-10 sm:w-20 mx-auto rounded-lg bg-white/10 animate-pulse mb-1.5" />
              ) : (
                <div className="font-[var(--font-display)] text-2xl sm:text-5xl lg:text-6xl font-extrabold tabular-nums text-white tracking-tight">
                  {publishedArticlesCount}
                </div>
              )}
              <div className="text-[11px] sm:text-base lg:text-lg font-semibold text-slate-300 mt-1 sm:mt-2 leading-snug">
                Published Articles
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* Events Hosted Section — Minimal Compact Cards */}
      <section className="py-10 sm:py-16 lg:py-20 bg-[#090d16]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6">
          <div className="flex items-center justify-between gap-3 mb-5 sm:mb-10">
            <h2 className="text-xl sm:text-3xl lg:text-4xl font-bold text-white">
              Events Hosted
            </h2>
            <Link
              to="/events"
              className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#86a2ff] hover:underline shrink-0"
            >
              View all
              <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </Link>
          </div>

          {loadingFeed ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="rounded-xl sm:rounded-2xl border border-white/10 overflow-hidden bg-[#111827]"
                >
                  <div className="aspect-[16/10] bg-white/10 animate-pulse" />
                  <div className="p-3 sm:p-5 space-y-2 sm:space-y-3">
                    <div className="h-4 sm:h-5 w-3/4 rounded bg-white/10 animate-pulse" />
                    <div className="h-3.5 sm:h-4 w-1/2 rounded bg-white/5 animate-pulse" />
                  </div>
                </div>
              ))}
            </div>
          ) : displayedEvents.length > 0 ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
              {displayedEvents.map((event) => {
                const status = getEventStatus(event.event_date);
                return (
                  <Link
                    key={event.event_id}
                    to={`/events/${event.event_id}`}
                    className="group rounded-xl sm:rounded-2xl border border-white/10 bg-[#111827] hover:border-[#4f75ff]/55 transition-colors overflow-hidden flex flex-col"
                  >
                    <div className="aspect-[16/10] overflow-hidden bg-slate-900">
                      <img
                        src={getEventPosterUrl(event.event_poster_key, event.event_name)}
                        alt={event.event_name}
                        loading="lazy"
                        className={`w-full h-full object-cover ${
                          isCourtroomEvent(event.event_name) ? "object-[center_35%]" : "object-center"
                        } group-hover:scale-[1.03] transition-transform duration-300`}
                      />
                    </div>

                    <div className="p-3 sm:p-5 flex flex-col flex-1 justify-between gap-2.5 sm:gap-4">
                      <div className="space-y-1.5 sm:space-y-2">
                        {status !== "past" && (
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[10px] sm:text-[11px] font-semibold ${
                              status === "live"
                                ? "bg-amber-500 text-slate-950"
                                : "bg-[#4f75ff] text-white"
                            }`}
                          >
                            {status === "live" ? "Live Today" : "Upcoming"}
                          </span>
                        )}
                        <h3 className="text-sm sm:text-lg font-bold text-white group-hover:text-[#86a2ff] transition-colors line-clamp-2 leading-snug">
                          {event.event_name}
                        </h3>
                      </div>

                      <div className="pt-2 sm:pt-3 border-t border-white/10 space-y-1 text-[11px] sm:text-xs text-slate-400">
                        <div className="flex items-center gap-1 sm:gap-1.5">
                          <Calendar className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#86a2ff] shrink-0" />
                          <span className="truncate">{formatDisplayDate(event.event_date)}</span>
                        </div>
                        {event.event_venue && (
                          <div className="flex items-center gap-1 sm:gap-1.5">
                            <MapPin className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#86a2ff] shrink-0" />
                            <span className="truncate">{event.event_venue}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-white/10 bg-[#0f1523] p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <h3 className="text-base sm:text-lg font-semibold text-white">
                No events listed yet
              </h3>
              <LiquidMetalButton to="/events" size="md" label="Open Events" className="shrink-0">
                <span>Open Events</span>
                <ArrowRight className="w-4 h-4" />
              </LiquidMetalButton>
            </div>
          )}
        </div>
      </section>

      {/* Published Articles Section — Minimal Compact Showcase + Submit CTA */}
      <section className="py-10 sm:py-16 lg:py-20 bg-[#0f1523] border-y border-white/10">
        <div className="max-w-7xl mx-auto px-3 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 mb-5 sm:mb-10">
            <h2 className="text-xl sm:text-3xl lg:text-4xl font-bold text-white">
              Published Articles
            </h2>
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 shrink-0">
              <LiquidMetalButton
                to="/submit-article"
                size="sm"
                label="Submit Your Own Article"
              >
                <PenTool className="w-3.5 h-3.5" />
                <span>Submit Your Own Article</span>
              </LiquidMetalButton>
              <Link
                to="/articles"
                className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#86a2ff] hover:underline px-1 py-1"
              >
                All publications
                <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </Link>
            </div>
          </div>

          {loadingFeed ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-6 max-w-4xl">
              {[0, 1].map((idx) => (
                <div
                  key={idx}
                  className="rounded-xl sm:rounded-2xl border border-white/10 overflow-hidden bg-[#111827]"
                >
                  <div className="aspect-[16/10] bg-white/10 animate-pulse" />
                  <div className="p-3 sm:p-5 space-y-2 sm:space-y-3">
                    <div className="h-4 sm:h-5 w-4/5 rounded bg-white/10 animate-pulse" />
                    <div className="h-3.5 sm:h-4 w-2/3 rounded bg-white/5 animate-pulse" />
                  </div>
                </div>
              ))}
            </div>
          ) : displayedPublications.length > 0 ? (
            <div
              className={
                displayedPublications.length <= 2
                  ? "grid grid-cols-2 gap-3 sm:gap-6 max-w-4xl"
                  : "grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6"
              }
            >
              {displayedPublications.map((article) => (
                <Link
                  key={article.submission_id}
                  to={`/articles/${article.submission_id}`}
                  className="group rounded-xl sm:rounded-2xl border border-white/10 bg-[#111827] hover:border-[#4f75ff]/55 transition-colors overflow-hidden flex flex-col"
                >
                  <div className="aspect-[16/10] overflow-hidden bg-slate-900">
                    {article.image_url ? (
                      <img
                        src={article.image_url}
                        alt={article.title}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full bg-[#141c2e] flex items-center justify-center">
                        <ImageIcon className="w-7 h-7 sm:w-8 sm:h-8 text-slate-600" />
                      </div>
                    )}
                  </div>

                  <div className="p-3 sm:p-5 flex flex-col flex-1 justify-between gap-2.5 sm:gap-4">
                    <h3 className="text-sm sm:text-lg font-bold text-white group-hover:text-[#86a2ff] transition-colors line-clamp-2 leading-snug">
                      {article.title}
                    </h3>

                    <div className="pt-2 sm:pt-3 border-t border-white/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-2 text-[11px] sm:text-xs text-slate-400">
                      <span className="font-semibold text-slate-200 truncate">
                        {article.student_name}
                      </span>
                      <span className="shrink-0">
                        {formatDisplayDate(article.submitted_at)}
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      {/* Vision & Mission */}
      <section className="py-10 sm:py-16 lg:py-20 bg-[#090d16]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            <div className="lg:col-span-5 space-y-3 sm:space-y-5">
              <h2 className="text-xl sm:text-3xl lg:text-4xl font-bold text-white">
                Our Vision
              </h2>
              <p className="text-base sm:text-xl font-medium text-slate-100 leading-relaxed">
                “To empower students to become confident communicators, principled leaders, and lifelong learners who express their ideas with clarity, lead with integrity, and create meaningful impact in their careers and society.”
              </p>
            </div>

            <div className="lg:col-span-7">
              <h2 className="text-xl sm:text-3xl font-bold text-white mb-4 sm:mb-6">
                Our Mission
              </h2>
              <div className="divide-y divide-white/10 border-y border-white/10">
                {MISSION_COMMITMENTS.map((item) => (
                  <div
                    key={item.step}
                    className="py-3.5 sm:py-5 grid sm:grid-cols-12 gap-1.5 sm:gap-6 items-baseline"
                  >
                    <span className="sm:col-span-1 font-[var(--font-display)] text-xs sm:text-sm font-bold text-[#86a2ff] tabular-nums">
                      {item.step}
                    </span>
                    <div className="sm:col-span-11">
                      <h3 className="text-sm sm:text-lg font-semibold text-white">
                        {item.title}
                      </h3>
                      <p className="text-xs sm:text-base text-slate-400 mt-0.5 sm:mt-1 leading-relaxed">
                        {item.body}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
