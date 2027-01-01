import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import {
  ArrowLeft,
  Calendar,
  Clock,
  MapPin,
  Users,
  FileText,
  MessageCircle,
  MessageSquareHeart,
  Share2,
  Check,
  ArrowUpRight,
} from "lucide-react";
import { toast } from "sonner";
import { eventService } from "../../services/eventService";
import { FeedbackModal } from "../components/FeedbackModal";
import { LiquidMetalButton } from "../components/ui/liquid-metal-button";
import { AnimatedText } from "../components/ui/animated-text";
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

export function EventDetail() {
  const { eventId } = useParams<{ eventId: string }>();
  const navigate = useNavigate();
  const [event, setEvent] = useState<ClubEvent | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);

  useEffect(() => {
    let active = true;
    const loadEvent = async () => {
      try {
        setLoading(true);
        const allEvents = await eventService.getAllEvents();
        if (!active) return;
        const found = Array.isArray(allEvents)
          ? allEvents.find((ev: ClubEvent) => String(ev.event_id) === String(eventId))
          : null;
        setEvent(found || null);
        if (found?.event_name) {
          document.title = `${found.event_name} | English Club`;
        }
      } catch {
        toast.error("Failed to load event details");
      } finally {
        if (active) setLoading(false);
      }
    };
    loadEvent();
    return () => {
      active = false;
    };
  }, [eventId]);

  const shareUrl = typeof window !== "undefined" ? window.location.href : "";

  const handleCopyLink = async () => {
    try {
      await safeCopyText(shareUrl);
      setCopied(true);
      toast.success("Event link copied");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy link");
    }
  };

  if (loading) {
    return (
      <div className="bg-background min-h-screen py-12">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="h-5 w-32 rounded bg-slate-200 dark:bg-white/10 animate-pulse" />
          <div className="aspect-[16/9] rounded-2xl bg-slate-200 dark:bg-white/10 animate-pulse" />
          <div className="h-10 w-2/3 rounded bg-slate-200 dark:bg-white/10 animate-pulse" />
          <div className="h-24 w-full rounded bg-slate-100 dark:bg-white/5 animate-pulse" />
        </div>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="bg-background min-h-[70vh] flex items-center justify-center px-4">
        <div className="max-w-md text-center space-y-4">
          <h1 className="text-2xl font-bold text-slate-950 dark:text-white">
            Event not found
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            This event may have been removed or the link may be incorrect.
          </p>
          <LiquidMetalButton to="/events" size="md" label="Back to Events">
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Events</span>
          </LiquidMetalButton>
        </div>
      </div>
    );
  }

  const status = getEventStatus(event.event_date);
  const venue = getEventVenue(event.event_venue, event.event_name);
  const canRegister = status !== "past" && event.is_registration_open !== false;
  const feedbackAllowed = isFeedbackEligible(event.event_date);
  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(
    `${event.event_name} — English Club GNDEC\n${shareUrl}`
  )}`;
  const linkedinShareUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(
    shareUrl
  )}`;

  return (
    <div className="bg-background min-h-screen py-10 sm:py-14">
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <Link
          to="/events"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white transition-colors mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          All Events
        </Link>

        <div className="grid lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Main Content */}
          <div className="lg:col-span-8 space-y-6">
            <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-slate-900">
              <div className="aspect-[16/10] w-full overflow-hidden">
                <img
                  src={getEventPosterUrl(event.event_poster_key, event.event_name)}
                  alt={event.event_name}
                  className={`w-full h-full object-cover ${
                    isCourtroomEvent(event.event_name) ? "object-[center_35%]" : "object-center"
                  }`}
                />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold ${
                    status === "live"
                      ? "bg-amber-500 text-slate-950"
                      : status === "upcoming"
                      ? "bg-[#1b36b6] text-white"
                      : "bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-300"
                  }`}
                >
                  {status === "live"
                    ? "Live Today"
                    : status === "upcoming"
                    ? "Upcoming"
                    : "Past Event"}
                </span>
                {event.event_type && (
                  <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-[#eef2ff] dark:bg-[#4f75ff]/15 text-[#1b36b6] dark:text-[#86a2ff]">
                    {event.event_type === "TEAM"
                      ? `Team (${event.min_team_size ?? 2}–${event.max_team_size ?? 4} members)`
                      : "Individual Entry"}
                  </span>
                )}
              </div>

              <AnimatedText
                text={event.event_name}
                as="h1"
                align="left"
                className="mb-2"
                textClassName="text-3xl sm:text-4xl lg:text-[2.75rem] font-extrabold text-slate-950 dark:text-white tracking-tight leading-[1.12]"
              />
              <p className="text-base sm:text-lg lg:text-[1.125rem] text-slate-600 dark:text-slate-300 leading-relaxed">
                {event.event_short_description}
              </p>
            </div>

            {event.event_long_description && (
              <div className="pt-7 border-t border-slate-200 dark:border-white/10 space-y-3">
                <div>
                  <AnimatedText
                    text="About this Event"
                    as="h2"
                    align="left"
                    className="mb-2.5"
                    textClassName="text-xl sm:text-2xl font-bold text-slate-950 dark:text-white"
                  />
                  <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400 mt-1">
                    Format, overview and key details for participants.
                  </p>
                </div>
                <p className="text-base sm:text-[1.0625rem] text-slate-700 dark:text-slate-300 leading-[1.8] whitespace-pre-line max-w-[68ch] pt-1">
                  {event.event_long_description}
                </p>
              </div>
            )}
          </div>

          {/* Action Sidebar */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-[#f7f8fa] dark:bg-[#0f1523] p-5 sm:p-6 space-y-5">
              <div className="pb-3 border-b border-slate-200 dark:border-white/10">
                <AnimatedText
                  text="Event Details"
                  as="h2"
                  align="left"
                  className="mb-2.5"
                  underlineHeight="h-[2px]"
                  textClassName="text-base sm:text-lg font-bold text-slate-950 dark:text-white"
                />
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                  Schedule, location and participation links.
                </p>
              </div>
              <div className="space-y-4 text-sm sm:text-[15px]">
                <div className="flex items-start gap-3">
                  <Calendar className="w-4 h-4 text-[#1b36b6] dark:text-[#86a2ff] mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">Date</div>
                    <div className="font-semibold text-slate-950 dark:text-white">
                      {formatDisplayDate(event.event_date)}
                    </div>
                  </div>
                </div>

                {event.event_time && (
                  <div className="flex items-start gap-3">
                    <Clock className="w-4 h-4 text-[#1b36b6] dark:text-[#86a2ff] mt-0.5 shrink-0" />
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">Time</div>
                      <div className="font-semibold text-slate-950 dark:text-white">
                        {event.event_time}
                      </div>
                    </div>
                  </div>
                )}

                {venue && (
                  <div className="flex items-start gap-3">
                    <MapPin className="w-4 h-4 text-[#1b36b6] dark:text-[#86a2ff] mt-0.5 shrink-0" />
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">Venue</div>
                      <div className="font-semibold text-slate-950 dark:text-white">
                        {venue}
                      </div>
                    </div>
                  </div>
                )}

                {event.event_type === "TEAM" && (
                  <div className="flex items-start gap-3">
                    <Users className="w-4 h-4 text-[#1b36b6] dark:text-[#86a2ff] mt-0.5 shrink-0" />
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">Team Size</div>
                      <div className="font-semibold text-slate-950 dark:text-white">
                        {event.min_team_size ?? 2} to {event.max_team_size ?? 4} participants
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-white/10 space-y-2.5">
                {canRegister ? (
                  <LiquidMetalButton
                    onClick={() =>
                      navigate("/register", { state: { selectedEventId: event.event_id } })
                    }
                    fullWidth
                    size="md"
                    label="Register Now"
                  >
                    Register Now
                  </LiquidMetalButton>
                ) : (
                  <LiquidMetalButton
                    disabled
                    fullWidth
                    size="md"
                    label={status === "past" ? "Event Concluded" : "Registration Closed"}
                  >
                    {status === "past" ? "Event Concluded" : "Registration Closed"}
                  </LiquidMetalButton>
                )}

                {event.event_rulebook_pdf_key && (
                  <LiquidMetalButton
                    href={getEventRulebookUrl(event.event_rulebook_pdf_key)}
                    target="_blank"
                    rel="noopener noreferrer"
                    fullWidth
                    size="md"
                    label="View Rulebook (PDF)"
                  >
                    <FileText className="w-4 h-4" />
                    <span>View Rulebook (PDF)</span>
                  </LiquidMetalButton>
                )}

                {event.whatsapp_group_link && (
                  <LiquidMetalButton
                    href={event.whatsapp_group_link}
                    target="_blank"
                    rel="noopener noreferrer"
                    fullWidth
                    size="md"
                    label="Join WhatsApp Group"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Join WhatsApp Group</span>
                  </LiquidMetalButton>
                )}

                {feedbackAllowed && (
                  <LiquidMetalButton
                    onClick={() => setShowFeedback(true)}
                    fullWidth
                    size="md"
                    label="Submit Feedback"
                  >
                    <MessageSquareHeart className="w-4 h-4" />
                    <span>Submit Feedback</span>
                  </LiquidMetalButton>
                )}
              </div>
            </div>

            {/* Share Box */}
            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111827] p-4 space-y-3">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                Share this event
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <LiquidMetalButton
                  onClick={handleCopyLink}
                  size="sm"
                  label={copied ? "Copied" : "Copy link"}
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Share2 className="w-3.5 h-3.5" />
                  )}
                  <span>{copied ? "Copied" : "Copy link"}</span>
                </LiquidMetalButton>
                <LiquidMetalButton
                  href={whatsappShareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  size="sm"
                  label="WhatsApp"
                >
                  <span>WhatsApp</span>
                  <ArrowUpRight className="w-3 h-3" />
                </LiquidMetalButton>
                <LiquidMetalButton
                  href={linkedinShareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  size="sm"
                  label="LinkedIn"
                >
                  <span>LinkedIn</span>
                  <ArrowUpRight className="w-3 h-3" />
                </LiquidMetalButton>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {showFeedback && (
        <FeedbackModal
          eventId={event.event_id}
          eventName={event.event_name}
          onClose={() => setShowFeedback(false)}
        />
      )}
    </div>
  );
}
