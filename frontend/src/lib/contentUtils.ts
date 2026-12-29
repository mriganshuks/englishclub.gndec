import { supabase } from "./supabase";
import type { Submission } from "../services/submissionService";

export interface PublicationCardItem {
  submission_id: string;
  title: string;
  student_name: string;
  submitted_at: string;
  image_url?: string;
  body?: string;
  description?: string;
  student_class?: string;
  tags?: string[];
}

export function mergePublications(approved: Submission[]): PublicationCardItem[] {
  return [...approved]
    .sort((a, b) => String(b.submitted_at || "").localeCompare(String(a.submitted_at || "")))
    .map((sub) => ({
      submission_id: sub.submission_id,
      title: sub.title,
      student_name: sub.student_name,
      submitted_at: sub.submitted_at,
      image_url: sub.image_url,
      body: sub.body,
      description: sub.description,
      student_class: sub.student_class,
      tags: sub.tags,
    }));
}

export interface ClubEvent {
  event_id: number;
  event_name: string;
  event_short_description: string;
  event_long_description?: string;
  event_date: string;
  event_time: string;
  event_venue: string;
  event_poster_key?: string;
  event_rulebook_pdf_key?: string;
  event_type?: "INDIVIDUAL" | "TEAM";
  min_team_size?: number | null;
  max_team_size?: number | null;
  whatsapp_group_link?: string;
  is_registration_open?: boolean;
  created_by?: number;
  creater_name?: string;
}

const FALLBACK_EVENT_POSTER =
  "https://images.unsplash.com/photo-1501281668745-f7f57925c3b4?auto=format&fit=crop&w=1000&q=80";

export const COURTROOM_MAIN_IMAGE = "/gallery/the-courtroom/03-closing-argument.webp";

export function isCourtroomEvent(eventName?: string): boolean {
  return String(eventName ?? "").trim().toLowerCase().includes("courtroom");
}

export function getEventVenue(venue?: string, eventName?: string): string {
  if (isCourtroomEvent(eventName)) return "Auditorium";
  return String(venue ?? "").trim();
}

export function getEventPosterUrl(key?: string, eventName?: string): string {
  if (isCourtroomEvent(eventName)) return COURTROOM_MAIN_IMAGE;
  if (!key) return FALLBACK_EVENT_POSTER;
  if (key.startsWith("http://") || key.startsWith("https://") || key.startsWith("/")) return key;
  const { data } = supabase.storage.from("event_posters").getPublicUrl(key);
  return data.publicUrl;
}

export function getEventRulebookUrl(key?: string): string {
  if (!key) return "";
  if (key.startsWith("http://") || key.startsWith("https://")) return key;
  const { data } = supabase.storage.from("event_pdfs").getPublicUrl(key);
  return data.publicUrl;
}

export function estimateReadingTime(html: string): number {
  if (!html) return 1;
  const plainText = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  if (!plainText) return 1;
  const words = plainText.split(" ").length;
  return Math.max(1, Math.ceil(words / 200));
}

export function formatDisplayDate(dateStr?: string): string {
  if (!dateStr) return "TBA";
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function getEventStatus(dateStr?: string): "live" | "upcoming" | "past" {
  if (!dateStr) return "upcoming";
  const cleanDate = dateStr.split("T")[0];
  const todayStr = new Date().toISOString().split("T")[0];
  if (cleanDate < todayStr) return "past";
  if (cleanDate > todayStr) return "upcoming";
  return "live";
}

export function isFeedbackEligible(eventDateStr?: string): boolean {
  if (!eventDateStr) return false;
  const cleanDateStr = eventDateStr.split("T")[0];
  const parts = cleanDateStr.split("-");
  if (parts.length !== 3) return false;

  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10);
  const day = parseInt(parts[2], 10);

  const eventStart = new Date(year, month - 1, day, 0, 0, 0);
  const feedbackCutoff = new Date(year, month - 1, day + 1, 23, 59, 59, 999);
  const now = new Date();

  return now >= eventStart && now <= feedbackCutoff;
}
