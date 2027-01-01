import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { Link } from "react-router";
import {
  ArrowDown,
  ArrowRight,
  Instagram,
  PenTool,
  Image as ImageIcon,
  User,
} from "lucide-react";
import { eventService } from "../../services/eventService";
import { memberService } from "../../services/memberService";
import { submissionService, Submission } from "../../services/submissionService";
import { settingsServices } from "../../services/settingsServices";
import { supabase } from "../../lib/supabase";
import { LiquidMetalButton } from "../components/ui/liquid-metal-button";
import { MorphingText } from "../components/ui/morphing-text";
import { AnimatedText } from "../components/ui/animated-text";
import { GlowCard } from "../components/ui/spotlight-card";
import {
  ClubEvent,
  getEventPosterUrl,
  getEventStatus,
  isCourtroomEvent,
  mergePublications,
} from "../../lib/contentUtils";

const FALLBACK_ACTIVE_MEMBERS = (() => {
  const configured = Number(import.meta.env.VITE_ACTIVE_MEMBERS_COUNT);
  return Number.isFinite(configured) && configured > 0 ? Math.floor(configured) : 0;
})();

function AnimatedStatNumber({
  target,
  ready,
  inView,
  duration = 1100,
}: {
  target: number;
  ready: boolean;
  inView: boolean;
  duration?: number;
}) {
  const [display, setDisplay] = useState(0);
  const hasAnimatedRef = useRef(false);

  useEffect(() => {
    if (!ready) return;

    if (hasAnimatedRef.current) {
      setDisplay(target);
      return;
    }

    if (!inView) return;

    hasAnimatedRef.current = true;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced || target <= 0) {
      setDisplay(target);
      return;
    }

    let rafId = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(eased * target));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setDisplay(target);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, ready, inView, duration]);

  return <>{display}</>;
}

const HERO_HEADLINES = [
  "The English Club",
  "Where Quiet Thoughts\nLearn to Take the Floor",
];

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
  const [activeMembers, setActiveMembers] = useState<number>(FALLBACK_ACTIVE_MEMBERS);
  const [loadingFeed, setLoadingFeed] = useState(true);
  const [statsInView, setStatsInView] = useState(false);
  const statsRef = useRef<HTMLElement | null>(null);

  const loadHomeData = useCallback(async (isInitial = false) => {
    if (isInitial) setLoadingFeed(true);
    try {
      const [eventsRes, articlesRes, membersRes, supabaseMembersCountRes, settingsRes, supabaseSettingsRes] =
        await Promise.allSettled([
          eventService.getAllEvents(),
          submissionService.getApprovedSubmissions(),
          memberService.getAllMembers(),
          supabase.from("members").select("*", { count: "exact", head: true }),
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

      const apiMembersCount =
        membersRes.status === "fulfilled" && Array.isArray(membersRes.value)
          ? membersRes.value.length
          : NaN;
      const directSupabaseCount =
        supabaseMembersCountRes.status === "fulfilled" &&
        typeof supabaseMembersCountRes.value?.count === "number"
          ? supabaseMembersCountRes.value.count
          : NaN;
      const apiSettingsCount =
        settingsRes.status === "fulfilled" ? Number(settingsRes.value?.activeMembersCount) : NaN;
      const dbSettingsCount =
        supabaseSettingsRes.status === "fulfilled"
          ? Number(
              (supabaseSettingsRes.value?.data as Record<string, unknown> | null)
                ?.active_members_count
            )
          : NaN;

      if (Number.isFinite(apiMembersCount)) {
        setActiveMembers(apiMembersCount);
      } else if (Number.isFinite(directSupabaseCount)) {
        setActiveMembers(directSupabaseCount);
      } else if (Number.isFinite(apiSettingsCount) && apiSettingsCount > 0) {
        setActiveMembers(Math.floor(apiSettingsCount));
      } else if (Number.isFinite(dbSettingsCount) && dbSettingsCount > 0) {
        setActiveMembers(Math.floor(dbSettingsCount));
      } else {
        setActiveMembers(FALLBACK_ACTIVE_MEMBERS);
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

  useEffect(() => {
    const el = statsRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setStatsInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setStatsInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.25 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const displayedEvents = events.slice(0, 4);
  const displayedPublications = mergePublications(articles);
  const publishedArticlesCount = displayedPublications.length;

  return (
    <div className="bg-background text-foreground">
      {/* Full-Screen First-Impression Photographic Hero */}
      <section className="relative w-full min-h-[540px] h-[calc(100svh-57px)] sm:h-[calc(100svh-69px)] flex flex-col justify-between overflow-hidden bg-[#090d16] border-b border-white/10">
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
            className="absolute inset-x-0 top-0 h-24 sm:h-28 bg-gradient-to-b from-[#090d16]/55 to-transparent"
            aria-hidden="true"
          />
          <div
            className="absolute inset-x-0 bottom-0 h-28 sm:h-32 bg-gradient-to-t from-[#090d16]/80 via-[#090d16]/35 to-transparent"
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

        {/* Centrally Aligned Editorial Typography & Actions */}
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center w-full max-w-5xl mx-auto px-4 sm:px-8 py-8 sm:py-12 text-center">
          <motion.div
            className="flex flex-col items-center w-full"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          >
            <h1 className="hero-headline-shadow w-full max-w-4xl">
              <MorphingText
                texts={HERO_HEADLINES}
                morphTime={1.5}
                cooldownTime={2.2}
                className="font-[var(--font-display)] text-[2rem] sm:text-5xl md:text-6xl lg:text-[4.5rem] font-black tracking-[-0.03em] leading-[1.08]"
                textClassName="hero-headline-shine-fill"
              />
            </h1>

            <p className="mt-4 sm:mt-6 text-sm sm:text-lg md:text-[1.2rem] text-slate-200/90 max-w-xl leading-relaxed font-normal drop-shadow-[0_1px_10px_rgba(9,13,22,0.55)]">
              A space for speaking, debating and expressing.
            </p>

            <div className="mt-6 sm:mt-8 flex flex-col items-center gap-3 sm:gap-4">
              <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
                <LiquidMetalButton
                  to="/events"
                  size="lg"
                  label="Explore Events"
                >
                  <span>Explore Events</span>
                  <ArrowRight className="w-4 h-4" />
                </LiquidMetalButton>
                <LiquidMetalButton
                  href="https://chat.whatsapp.com/DVYzuZhA0mJKE8db3YLH8a"
                  target="_blank"
                  rel="noopener noreferrer"
                  size="lg"
                  label="Join Community"
                >
                  <span>Join Community</span>
                </LiquidMetalButton>
              </div>
              <LiquidMetalButton
                href="https://www.instagram.com/englishclub_gndec/"
                target="_blank"
                rel="noopener noreferrer"
                size="md"
                label="Instagram"
              >
                <Instagram className="w-4 h-4" />
                <span>Instagram</span>
              </LiquidMetalButton>
            </div>
          </motion.div>
        </div>

        {/* Minimal Scroll Indicator */}
        <div className="relative z-10 pb-6 sm:pb-8 flex justify-center shrink-0">
          <a
            href="#club-stats"
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-200/75 hover:text-white transition-colors"
          >
            <span>SCROLL TO EXPLORE</span>
            <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      </section>

      {/* Statistics Section — Revealed Below the Fold on Scroll */}
      <section
        id="club-stats"
        ref={statsRef}
        className="border-b border-slate-200 dark:border-white/10 bg-white dark:bg-[#0f1523] scroll-mt-20"
      >
        <div className="max-w-7xl mx-auto px-2 sm:px-6">
          <div className="grid grid-cols-3 divide-x divide-slate-200 dark:divide-white/10 text-center">
            <Link
              to="/team"
              className="py-7 sm:py-11 px-2 sm:px-4 hover:bg-slate-50 dark:hover:bg-white/[0.02] transition-colors block"
            >
              {loadingFeed ? (
                <div className="h-9 sm:h-14 w-12 sm:w-24 mx-auto rounded-lg bg-slate-200 dark:bg-white/10 animate-pulse mb-1.5" />
              ) : (
                <div className="font-[var(--font-display)] text-3xl sm:text-5xl lg:text-6xl font-extrabold tabular-nums text-slate-950 dark:text-white tracking-tight">
                  <AnimatedStatNumber
                    target={activeMembers}
                    ready={!loadingFeed}
                    inView={statsInView}
                  />
                </div>
              )}
              <div className="text-xs sm:text-base lg:text-lg font-semibold text-slate-600 dark:text-slate-300 mt-1.5 sm:mt-2.5 leading-snug">
                Active Members
              </div>
            </Link>

            <Link
              to="/events"
              className="py-7 sm:py-11 px-2 sm:px-4 hover:bg-slate-50 dark:hover:bg-white/[0.02] transition-colors block"
            >
              {loadingFeed ? (
                <div className="h-9 sm:h-14 w-10 sm:w-20 mx-auto rounded-lg bg-slate-200 dark:bg-white/10 animate-pulse mb-1.5" />
              ) : (
                <div className="font-[var(--font-display)] text-3xl sm:text-5xl lg:text-6xl font-extrabold tabular-nums text-slate-950 dark:text-white tracking-tight">
                  <AnimatedStatNumber
                    target={events.length}
                    ready={!loadingFeed}
                    inView={statsInView}
                    duration={900}
                  />
                </div>
              )}
              <div className="text-xs sm:text-base lg:text-lg font-semibold text-slate-600 dark:text-slate-300 mt-1.5 sm:mt-2.5 leading-snug">
                Events Hosted
              </div>
            </Link>

            <Link
              to="/articles"
              className="py-7 sm:py-11 px-2 sm:px-4 hover:bg-slate-50 dark:hover:bg-white/[0.02] transition-colors block"
            >
              {loadingFeed ? (
                <div className="h-9 sm:h-14 w-10 sm:w-20 mx-auto rounded-lg bg-slate-200 dark:bg-white/10 animate-pulse mb-1.5" />
              ) : (
                <div className="font-[var(--font-display)] text-3xl sm:text-5xl lg:text-6xl font-extrabold tabular-nums text-slate-950 dark:text-white tracking-tight">
                  <AnimatedStatNumber
                    target={publishedArticlesCount}
                    ready={!loadingFeed}
                    inView={statsInView}
                    duration={800}
                  />
                </div>
              )}
              <div className="text-xs sm:text-base lg:text-lg font-semibold text-slate-600 dark:text-slate-300 mt-1.5 sm:mt-2.5 leading-snug">
                Published Articles
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* Events Hosted Section — Minimal Compact Cards */}
      <section id="events-hosted" className="py-12 sm:py-18 lg:py-22 bg-[#f7f8fa] dark:bg-[#090d16] scroll-mt-20">
        <div className="max-w-7xl mx-auto px-3 sm:px-6">
          <div className="flex items-center justify-between gap-4 mb-8 sm:mb-11">
            <AnimatedText
              text="Events Hosted"
              as="h2"
              align="left"
              textClassName="text-2xl sm:text-4xl lg:text-[2.5rem] font-extrabold tracking-tight leading-[1.15] text-slate-950 dark:text-white"
            />
            <Link
              to="/events"
              className="inline-flex items-center gap-1.5 text-sm sm:text-base font-semibold text-[#1b36b6] dark:text-[#86a2ff] hover:underline shrink-0"
            >
              View all events
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {loadingFeed ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="rounded-xl sm:rounded-2xl border border-slate-200 dark:border-white/10 overflow-hidden bg-white dark:bg-[#111827]"
                >
                  <div className="aspect-[16/10] bg-slate-200 dark:bg-white/10 animate-pulse" />
                  <div className="p-3.5 sm:p-5 space-y-2.5 sm:space-y-3">
                    <div className="h-5 w-3/4 rounded bg-slate-200 dark:bg-white/10 animate-pulse" />
                    <div className="h-4 w-1/2 rounded bg-slate-100 dark:bg-white/5 animate-pulse" />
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
                    className="group block h-full outline-none focus:outline-none focus-visible:outline-none"
                  >
                    <GlowCard
                      customSize
                      glowColor="neutral"
                      className="overflow-hidden flex flex-col h-full"
                    >
                      <div className="aspect-[16/10] overflow-hidden bg-slate-100 dark:bg-slate-900">
                        <img
                          src={getEventPosterUrl(event.event_poster_key, event.event_name)}
                          alt={event.event_name}
                          loading="lazy"
                          className={`w-full h-full object-cover ${
                            isCourtroomEvent(event.event_name) ? "object-[center_35%]" : "object-center"
                          } group-hover:scale-[1.03] transition-transform duration-300`}
                        />
                      </div>

                      <div className="p-3.5 sm:p-5 flex flex-col flex-1 justify-center space-y-1.5 sm:space-y-2 relative z-[1]">
                        {status !== "past" && (
                          <span
                            className={`inline-block self-start px-2 py-0.5 rounded text-[11px] sm:text-xs font-semibold ${
                              status === "live"
                                ? "bg-amber-500 text-slate-950"
                                : "bg-[#1b36b6] dark:bg-[#4f75ff] text-white"
                            }`}
                          >
                            {status === "live" ? "Live Today" : "Upcoming"}
                          </span>
                        )}
                        <h3 className="text-base sm:text-xl font-bold text-slate-950 dark:text-white group-hover:text-[#1b36b6] dark:group-hover:text-[#86a2ff] transition-colors line-clamp-2 leading-snug">
                          {event.event_name}
                        </h3>
                      </div>
                    </GlowCard>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0f1523] p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <h3 className="text-lg sm:text-xl font-semibold text-slate-950 dark:text-white">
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

      {/* Published Articles Section — Title-Focused Showcase + Submit CTA */}
      <section className="py-12 sm:py-18 lg:py-22 bg-white dark:bg-[#0f1523] border-y border-slate-200 dark:border-white/10">
        <div className="max-w-7xl mx-auto px-3 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-6 mb-8 sm:mb-11">
            <AnimatedText
              text="Published Articles"
              as="h2"
              align="left"
              textClassName="text-2xl sm:text-4xl lg:text-[2.5rem] font-extrabold tracking-tight leading-[1.15] text-slate-950 dark:text-white"
            />
            <div className="flex flex-wrap items-center gap-3 sm:gap-4 shrink-0">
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
                className="inline-flex items-center gap-1.5 text-sm sm:text-base font-semibold text-[#1b36b6] dark:text-[#86a2ff] hover:underline px-1 py-1"
              >
                All publications
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {loadingFeed ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-6 max-w-4xl">
              {[0, 1].map((idx) => (
                <div
                  key={idx}
                  className="rounded-xl sm:rounded-2xl border border-slate-200 dark:border-white/10 overflow-hidden bg-white dark:bg-[#111827]"
                >
                  <div className="aspect-[16/10] bg-slate-200 dark:bg-white/10 animate-pulse" />
                  <div className="p-4 sm:p-6 space-y-2.5 sm:space-y-3">
                    <div className="h-6 w-4/5 rounded bg-slate-200 dark:bg-white/10 animate-pulse" />
                    <div className="h-4 w-1/3 rounded bg-slate-100 dark:bg-white/5 animate-pulse" />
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
                  className="group block h-full outline-none focus:outline-none focus-visible:outline-none"
                >
                  <GlowCard
                    customSize
                    glowColor="neutral"
                    className="overflow-hidden flex flex-col h-full"
                  >
                    <div className="aspect-[16/10] overflow-hidden bg-slate-100 dark:bg-slate-900">
                      {article.image_url ? (
                        <img
                          src={article.image_url}
                          alt={article.title}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full bg-slate-100 dark:bg-[#141c2e] flex items-center justify-center">
                          <ImageIcon className="w-7 h-7 sm:w-8 sm:h-8 text-slate-400 dark:text-slate-600" />
                        </div>
                      )}
                    </div>

                    <div className="p-4 sm:p-6 flex flex-col flex-1 justify-between gap-4 sm:gap-5 relative z-[1]">
                      <h3 className="text-lg sm:text-2xl font-extrabold tracking-tight text-slate-950 dark:text-white group-hover:text-[#1b36b6] dark:group-hover:text-[#86a2ff] transition-colors line-clamp-2 leading-snug">
                        {article.title}
                      </h3>

                      <div className="pt-3 border-t border-slate-200/80 dark:border-white/10 flex items-center gap-1.5 text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
                        <User className="w-3.5 h-3.5 text-[#1b36b6] dark:text-[#86a2ff] shrink-0" />
                        <span className="truncate">{article.student_name || "English Club Editorial"}</span>
                      </div>
                    </div>
                  </GlowCard>
                </Link>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      {/* Vision & Mission */}
      <section className="py-12 sm:py-18 lg:py-22 bg-[#f7f8fa] dark:bg-[#090d16]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            <div className="lg:col-span-5 space-y-5 sm:space-y-6">
              <AnimatedText
                text="Our Vision"
                as="h2"
                align="left"
                textClassName="text-2xl sm:text-4xl lg:text-[2.5rem] font-extrabold tracking-tight leading-[1.15] text-slate-950 dark:text-white"
              />
              <p className="text-lg sm:text-xl lg:text-[1.35rem] font-medium text-slate-800 dark:text-slate-100 leading-relaxed">
                To empower students to become confident communicators, principled leaders, and lifelong learners who express their ideas with clarity, lead with integrity, and create meaningful impact in their careers and society.
              </p>
            </div>

            <div className="lg:col-span-7">
              <AnimatedText
                text="Our Mission"
                as="h2"
                align="left"
                className="mb-7"
                textClassName="text-2xl sm:text-4xl lg:text-[2.5rem] font-extrabold tracking-tight leading-[1.15] text-slate-950 dark:text-white"
              />
              <div className="divide-y divide-slate-200 dark:divide-white/10 border-y border-slate-200 dark:border-white/10">
                {MISSION_COMMITMENTS.map((item) => (
                  <div
                    key={item.step}
                    className="py-4 sm:py-6 grid sm:grid-cols-12 gap-1.5 sm:gap-6 items-baseline"
                  >
                    <span className="sm:col-span-1 font-[var(--font-display)] text-sm sm:text-base font-bold text-[#1b36b6] dark:text-[#86a2ff] tabular-nums">
                      {item.step}
                    </span>
                    <div className="sm:col-span-11">
                      <h3 className="text-base sm:text-xl font-bold text-slate-950 dark:text-white">
                        {item.title}
                      </h3>
                      <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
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
