import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  Calendar,
  Clock,
  MapPin,
  FileText,
  MessageSquareHeart,
  Search,
  Share2,
  ArrowUpRight,
  RotateCcw,
} from "lucide-react";
import { toast } from "sonner";
import { eventService } from "../../services/eventService";
import { supabase } from "../../lib/supabase";
import { FeedbackModal } from "../components/FeedbackModal";
import { LiquidMetalButton } from "../components/ui/liquid-metal-button";
import { AnimatedText } from "../components/ui/animated-text";
import { GlowCard } from "../components/ui/spotlight-card";
import { safeCopyText } from "../../lib/clipboard";
import {
  ClubEvent,
  formatDisplayDate,
  getEventPosterUrl,
  getEventRulebookUrl,
  getEventStatus,
  getEventVenue,
  isCourtroomEvent,
  isFeedbackEligible,
} from "../../lib/contentUtils";

type EventFilter = "all" | "active";

export function Events() {
  const [events, setEvents] = useState<ClubEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<EventFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [feedbackEvent, setFeedbackEvent] = useState<{ id: number; name: string } | null>(null);
  const navigate = useNavigate();

  const fetchEvents = useCallback(async (isInitial = false) => {
    try {
      if (isInitial) setLoading(true);
      const data = await eventService.getAllEvents();
      if (Array.isArray(data)) {
        const sorted = [...data].sort((a: ClubEvent, b: ClubEvent) =>
          String(b.event_date || "").localeCompare(String(a.event_date || ""))
        );
        setEvents(sorted);
      }
    } catch {
      if (isInitial) toast.error("Failed to load events");
    } finally {
      if (isInitial) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEvents(true);

    const channel = supabase
      .channel("events_page_live")
      .on("postgres_changes", { event: "*", schema: "public", table: "events" }, () => {
        fetchEvents(false);
      })
      .subscribe();

    const handleVisibility = () => {
      if (document.visibilityState === "visible") fetchEvents(false);
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      supabase.removeChannel(channel);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [fetchEvents]);

  const handleRegister = (e: React.MouseEvent, eventId: number) => {
    e.preventDefault();
    e.stopPropagation();
    navigate("/register", { state: { selectedEventId: eventId } });
  };

  const handleOpenFeedback = (e: React.MouseEvent, event: ClubEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setFeedbackEvent({ id: event.event_id, name: event.event_name });
  };

  const handleShare = async (e: React.MouseEvent, event: ClubEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const shareUrl = `${window.location.origin}/events/${event.event_id}`;
    try {
      await safeCopyText(shareUrl);
      toast.success("Event link copied to clipboard");
    } catch {
      toast.error("Could not copy link");
    }
  };

  const counts = useMemo(() => {
    let activeCount = 0;
    events.forEach((ev) => {
      if (getEventStatus(ev.event_date) !== "past") activeCount += 1;
    });
    return { all: events.length, active: activeCount };
  }, [events]);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return events.filter((ev) => {
      const status = getEventStatus(ev.event_date);
      const matchesTab = filter === "all" || (filter === "active" && status !== "past");

      const venue = getEventVenue(ev.event_venue, ev.event_name);
      const matchesQuery =
        !q ||
        ev.event_name.toLowerCase().includes(q) ||
        ev.event_short_description?.toLowerCase().includes(q) ||
        venue.toLowerCase().includes(q);

      return matchesTab && matchesQuery;
    });
  }, [events, filter, searchQuery]);

  const tabs: Array<{ id: EventFilter; label: string; count: number }> = [
    { id: "all", label: "All Events", count: counts.all },
    { id: "active", label: "Live & Upcoming", count: counts.active },
  ];

  return (
    <div className="bg-background min-h-screen py-8 sm:py-14">
      <div className="max-w-7xl mx-auto px-3 sm:px-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 sm:gap-6 pb-6 sm:pb-8 border-b border-slate-200 dark:border-white/10">
          <AnimatedText
            text="Events Hosted"
            as="h1"
            align="left"
            textClassName="text-3xl sm:text-5xl lg:text-[3.25rem] font-extrabold text-slate-950 dark:text-white tracking-tight leading-[1.1]"
          />
          <LiquidMetalButton
            to="/register"
            size="md"
            label="Register for an Event"
            className="shrink-0 self-start sm:self-auto"
          >
            <span>Register for an Event</span>
            <ArrowUpRight className="w-4 h-4" />
          </LiquidMetalButton>
        </div>

        {/* Filter & Search Bar */}
        <div className="mt-5 mb-6 sm:mt-6 sm:mb-10 flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#f7f8fa] dark:bg-[#0f1523] border border-slate-200/80 dark:border-white/10 self-start">
            {tabs.map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setFilter(tab.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                    active
                      ? "bg-white dark:bg-[#1a2234] text-slate-950 dark:text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  {tab.label}
                  <span className="ml-1.5 text-xs tabular-nums text-slate-400 dark:text-slate-500">
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search events or venues..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0f1523] text-sm text-slate-900 dark:text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#1b36b6] dark:focus:ring-[#4f75ff]"
            />
          </div>
        </div>

        {/* Grid */}
        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <div
                key={idx}
                className="rounded-xl sm:rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111827] overflow-hidden"
              >
                <div className="aspect-[16/10] bg-slate-200 dark:bg-white/10 animate-pulse" />
                <div className="p-3 sm:p-5 space-y-2 sm:space-y-3">
                  <div className="h-4 sm:h-5 w-3/4 rounded bg-slate-200 dark:bg-white/10 animate-pulse" />
                  <div className="h-3.5 sm:h-4 w-2/3 rounded bg-slate-100 dark:bg-white/5 animate-pulse" />
                  <div className="pt-2 h-8 sm:h-10 w-full rounded-lg bg-slate-100 dark:bg-white/5 animate-pulse" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 bg-[#f7f8fa] dark:bg-[#0f1523] py-20 sm:py-24 px-6 text-center">
            <h2 className="font-[var(--font-display)] text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              No events found
            </h2>
            {searchQuery && (
              <div className="mt-5">
                <LiquidMetalButton
                  onClick={() => setSearchQuery("")}
                  size="sm"
                  label="Clear search"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Clear search</span>
                </LiquidMetalButton>
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
            {filteredEvents.map((event) => {
              const status = getEventStatus(event.event_date);
              const feedbackAllowed = isFeedbackEligible(event.event_date);
              const canRegister = status !== "past" && event.is_registration_open !== false;
              const venue = getEventVenue(event.event_venue, event.event_name);

              return (
                <article key={event.event_id} className="group h-full">
                  <GlowCard
                    customSize
                    glowColor="neutral"
                    className="overflow-hidden flex flex-col h-full"
                  >
                    <Link
                      to={`/events/${event.event_id}`}
                      className="aspect-[16/10] overflow-hidden bg-slate-100 dark:bg-slate-900 block outline-none focus:outline-none"
                    >
                      <img
                        src={getEventPosterUrl(event.event_poster_key, event.event_name)}
                        alt={event.event_name}
                        loading="lazy"
                        className={`w-full h-full object-cover ${
                          isCourtroomEvent(event.event_name) ? "object-[center_35%]" : "object-center"
                        } group-hover:scale-[1.03] transition-transform duration-300`}
                      />
                    </Link>

                    <div className="p-3.5 sm:p-5 flex flex-col flex-1 relative z-[1]">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1 space-y-1.5 sm:space-y-2">
                          {(status !== "past" || event.event_type === "TEAM") && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {status !== "past" && (
                                <span
                                  className={`px-2 py-0.5 rounded text-[11px] sm:text-xs font-semibold ${
                                    status === "live"
                                      ? "bg-amber-500 text-slate-950"
                                      : "bg-[#1b36b6] dark:bg-[#4f75ff] text-white"
                                  }`}
                                >
                                  {status === "live" ? "Live Today" : "Upcoming"}
                                </span>
                              )}
                              {event.event_type === "TEAM" && (
                                <span className="px-2 py-0.5 rounded text-[11px] sm:text-xs font-semibold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200">
                                  Team
                                </span>
                              )}
                            </div>
                          )}
                          <Link to={`/events/${event.event_id}`} className="block outline-none focus:outline-none">
                            <h2 className="text-base sm:text-xl font-bold text-slate-950 dark:text-white group-hover:text-[#1b36b6] dark:group-hover:text-[#86a2ff] transition-colors line-clamp-2 leading-snug">
                              {event.event_name}
                            </h2>
                          </Link>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => handleShare(e, event)}
                          aria-label={`Copy share link for ${event.event_name}`}
                          className="p-1.5 sm:p-2 rounded-lg bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10 hover:text-slate-950 dark:hover:text-white border border-slate-200 dark:border-white/10 transition-colors cursor-pointer shrink-0"
                        >
                          <Share2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        </button>
                      </div>

                      <div className="mt-3 sm:mt-4 space-y-1.5 sm:space-y-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300 flex-1">
                        <div className="flex items-center gap-1.5 sm:gap-2">
                          <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#1b36b6] dark:text-[#86a2ff] shrink-0" />
                          <span className="truncate">{formatDisplayDate(event.event_date)}</span>
                        </div>
                        {event.event_time && (
                          <div className="flex items-center gap-1.5 sm:gap-2">
                            <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#1b36b6] dark:text-[#86a2ff] shrink-0" />
                            <span className="truncate">{event.event_time}</span>
                          </div>
                        )}
                        {venue && (
                          <div className="flex items-center gap-1.5 sm:gap-2">
                            <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#1b36b6] dark:text-[#86a2ff] shrink-0" />
                            <span className="truncate">{venue}</span>
                          </div>
                        )}
                      </div>

                      <div className="mt-3 sm:mt-5 pt-3 sm:pt-4 border-t border-slate-100 dark:border-white/10 flex flex-col gap-2">
                        <div className="flex items-center gap-2">
                          {canRegister ? (
                            <LiquidMetalButton
                              onClick={(e) => handleRegister(e, event.event_id)}
                              fullWidth
                              size="sm"
                              label="Register Now"
                              className="flex-1"
                            >
                              Register Now
                            </LiquidMetalButton>
                          ) : (
                            <LiquidMetalButton
                              to={`/events/${event.event_id}`}
                              fullWidth
                              size="sm"
                              label={status === "past" ? "View Summary" : "Registration Closed"}
                              className="flex-1"
                            >
                              {status === "past" ? "View Summary" : "Registration Closed"}
                            </LiquidMetalButton>
                          )}

                          {event.event_rulebook_pdf_key && (
                            <LiquidMetalButton
                              href={getEventRulebookUrl(event.event_rulebook_pdf_key)}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              viewMode="icon"
                              size="sm"
                              ariaLabel="Open Rulebook PDF"
                            >
                              <FileText className="w-4 h-4" />
                            </LiquidMetalButton>
                          )}
                        </div>

                        {feedbackAllowed && (
                          <LiquidMetalButton
                            onClick={(e) => handleOpenFeedback(e, event)}
                            fullWidth
                            size="sm"
                            label="Submit Event Feedback"
                          >
                            <MessageSquareHeart className="w-3.5 h-3.5" />
                            <span>Submit Event Feedback</span>
                          </LiquidMetalButton>
                        )}
                      </div>
                    </div>
                  </GlowCard>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {feedbackEvent && (
        <FeedbackModal
          eventId={feedbackEvent.id}
          eventName={feedbackEvent.name}
          onClose={() => setFeedbackEvent(null)}
        />
      )}
    </div>
  );
}
