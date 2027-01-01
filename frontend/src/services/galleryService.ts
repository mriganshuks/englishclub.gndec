import { supabase } from "../lib/supabase";
import { validateImageFile } from "../lib/fileValidation";
import {
  COURTROOM_MAIN_IMAGE,
  isCourtroomEvent,
} from "../lib/contentUtils";

export interface GalleryPhoto {
  id: string;
  gallery_event_id: string;
  image_url: string;
  caption?: string;
  display_order: number;
  created_at?: string;
}

export interface GalleryEventCollection {
  id: string;
  slug: string;
  event_name: string;
  event_date: string;
  short_description: string;
  cover_image_url: string;
  display_order: number;
  created_at?: string;
  updated_at?: string;
  photos: GalleryPhoto[];
}

export interface GalleryEventInput {
  event_name: string;
  event_date: string;
  short_description: string;
  cover_image_url: string;
}

const LOCAL_STORAGE_KEY = "ec_event_gallery_v1";

const DEFAULT_COURTROOM_COLLECTION: GalleryEventCollection = {
  id: "courtroom-seed",
  slug: "the-courtroom",
  event_name: "The Courtroom",
  event_date: "2026-09-09",
  short_description:
    "A flagship moot-court and parliamentary debate showcase testing advocacy, quick wit, and courtroom persuasion at GNDEC.",
  cover_image_url: COURTROOM_MAIN_IMAGE,
  display_order: 1,
  photos: [
    {
      id: "courtroom-01",
      gallery_event_id: "courtroom-seed",
      image_url: "/gallery/the-courtroom/01-stage-overview.webp",
      caption: "The Courtroom stage proceedings at the auditorium",
      display_order: 1,
    },
    {
      id: "courtroom-02",
      gallery_event_id: "courtroom-seed",
      image_url: "/gallery/the-courtroom/02-trophies.webp",
      caption: "The Quick Wit Advocate, The Legal Eagle, and The Master of Arguments trophies",
      display_order: 2,
    },
    {
      id: "courtroom-03",
      gallery_event_id: "courtroom-seed",
      image_url: "/gallery/the-courtroom/03-closing-argument.webp",
      caption: "Closing argument delivered before the bench",
      display_order: 3,
    },
    {
      id: "courtroom-04",
      gallery_event_id: "courtroom-seed",
      image_url: "/gallery/the-courtroom/04-counsel-address.webp",
      caption: "Counsel presenting case arguments on stage",
      display_order: 4,
    },
    {
      id: "courtroom-05",
      gallery_event_id: "courtroom-seed",
      image_url: "/gallery/the-courtroom/05-podium-speech.webp",
      caption: "Address from the GNDEC podium",
      display_order: 5,
    },
    {
      id: "courtroom-06",
      gallery_event_id: "courtroom-seed",
      image_url: "/gallery/the-courtroom/06-advocate-panel.webp",
      caption: "Advocates reviewing briefs at the counsel table",
      display_order: 6,
    },
    {
      id: "courtroom-07",
      gallery_event_id: "courtroom-seed",
      image_url: "/gallery/the-courtroom/07-bench-deliberation.webp",
      caption: "Judges evaluating arguments and taking notes",
      display_order: 7,
    },
    {
      id: "courtroom-08",
      gallery_event_id: "courtroom-seed",
      image_url: "/gallery/the-courtroom/08-opening-statement.webp",
      caption: "Opening statement during live session",
      display_order: 8,
    },
    {
      id: "courtroom-09",
      gallery_event_id: "courtroom-seed",
      image_url: "/gallery/the-courtroom/09-case-presentation.webp",
      caption: "Speaker presenting case evidence",
      display_order: 9,
    },
    {
      id: "courtroom-10",
      gallery_event_id: "courtroom-seed",
      image_url: "/gallery/the-courtroom/10-panel-applause.webp",
      caption: "Participants applauding during courtroom rounds",
      display_order: 10,
    },
    {
      id: "courtroom-11",
      gallery_event_id: "courtroom-seed",
      image_url: "/gallery/the-courtroom/11-audience-discussion.webp",
      caption: "Audience and coordinators discussing proceedings",
      display_order: 11,
    },
    {
      id: "courtroom-12",
      gallery_event_id: "courtroom-seed",
      image_url: "/gallery/the-courtroom/12-faculty-guests.webp",
      caption: "Faculty mentors and guests observing the session",
      display_order: 12,
    },
    {
      id: "courtroom-13",
      gallery_event_id: "courtroom-seed",
      image_url: "/gallery/the-courtroom/13-courtroom-emblem.webp",
      caption: "Courtroom emblem on the bench",
      display_order: 13,
    },
  ],
};

export function slugifyEventName(name: string): string {
  return (
    name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || `event-${Date.now()}`
  );
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "PGRST205" ||
    error.code === "42P01" ||
    Boolean(error.message?.toLowerCase().includes("gallery_events"))
  );
}

function readLocalStore(): GalleryEventCollection[] {
  if (typeof window === "undefined") return [DEFAULT_COURTROOM_COLLECTION];
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [DEFAULT_COURTROOM_COLLECTION];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
    return [DEFAULT_COURTROOM_COLLECTION];
  } catch {
    return [DEFAULT_COURTROOM_COLLECTION];
  }
}

function writeLocalStore(collections: GalleryEventCollection[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(collections));
    window.dispatchEvent(new Event("ec-gallery-updated"));
  } catch (err) {
    console.error("Failed to persist local gallery store:", err);
  }
}

function sortCollections(collections: GalleryEventCollection[]): GalleryEventCollection[] {
  return [...collections].sort((a, b) => {
    if (a.slug === "the-courtroom" && b.slug !== "the-courtroom") return -1;
    if (b.slug === "the-courtroom" && a.slug !== "the-courtroom") return 1;
    if (a.display_order !== b.display_order) return a.display_order - b.display_order;
    return String(b.event_date || "").localeCompare(String(a.event_date || ""));
  });
}

async function fetchFromSupabase(): Promise<{
  available: boolean;
  collections: GalleryEventCollection[];
}> {
  const { data: eventsData, error: eventsError } = await supabase
    .from("gallery_events")
    .select("*")
    .order("display_order", { ascending: true })
    .order("event_date", { ascending: false });

  if (eventsError) {
    if (isMissingTableError(eventsError)) {
      return { available: false, collections: [] };
    }
    throw eventsError;
  }

  const { data: photosData, error: photosError } = await supabase
    .from("gallery_photos")
    .select("*")
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (photosError) {
    if (isMissingTableError(photosError)) {
      return { available: false, collections: [] };
    }
    throw photosError;
  }

  const photosByEvent = new Map<string, GalleryPhoto[]>();
  (photosData || []).forEach((photo: GalleryPhoto) => {
    const existing = photosByEvent.get(photo.gallery_event_id) || [];
    existing.push(photo);
    photosByEvent.set(photo.gallery_event_id, existing);
  });

  const mapped: GalleryEventCollection[] = (eventsData || []).map((ev: any) => ({
    ...ev,
    photos: photosByEvent.get(ev.id) || [],
  }));

  // Ensure The Courtroom is included first if the table exists but hasn't been seeded yet
  const hasCourtroom = mapped.some((c) => c.slug === "the-courtroom");
  const finalList = hasCourtroom ? mapped : [DEFAULT_COURTROOM_COLLECTION, ...mapped];

  return { available: true, collections: sortCollections(finalList) };
}

function normalizeCourtroomCover(
  collections: GalleryEventCollection[]
): GalleryEventCollection[] {
  return sortCollections(
    collections.map((col) =>
      isCourtroomEvent(col.event_name) &&
      col.cover_image_url === "/gallery/the-courtroom/01-stage-overview.webp"
        ? { ...col, cover_image_url: COURTROOM_MAIN_IMAGE }
        : col
    )
  );
}

export const galleryService = {
  /**
   * Returns all event collections (including empty ones for Admin management)
   * along with whether the Supabase gallery tables are active.
   */
  getAllCollections: async (): Promise<{
    source: "supabase" | "local";
    collections: GalleryEventCollection[];
  }> => {
    try {
      const res = await fetchFromSupabase();
      if (res.available) {
        return {
          source: "supabase",
          collections: normalizeCourtroomCover(res.collections),
        };
      }
    } catch (err) {
      console.warn("Falling back to local gallery store:", err);
    }

    return {
      source: "local",
      collections: normalizeCourtroomCover(readLocalStore()),
    };
  },

  /**
   * Public-facing collections: strictly excludes events that have 0 photographs.
   */
  getPublicCollections: async (): Promise<GalleryEventCollection[]> => {
    const { collections } = await galleryService.getAllCollections();
    return collections.filter((col) => Array.isArray(col.photos) && col.photos.length > 0);
  },

  getCollectionBySlug: async (slug: string): Promise<GalleryEventCollection | null> => {
    const collections = await galleryService.getPublicCollections();
    return collections.find((col) => col.slug === slug || col.id === slug) || null;
  },

  /**
   * Uploads an image to Supabase Storage (`gallery_photos` bucket, falling back
   * to `event_posters` bucket if `gallery_photos` hasn't been created yet).
   */
  uploadImage: async (file: File, eventSlug: string): Promise<string> => {
    const check = await validateImageFile(file);
    if (!check.valid) {
      throw new Error(check.error || "Invalid image file.");
    }
    const ext = check.extension || "webp";
    const safeSlug = slugifyEventName(eventSlug);
    const uniqueName = `gallery/${safeSlug}/${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}.${ext}`;

    for (const bucket of ["gallery_photos", "event_posters"]) {
      const { error } = await supabase.storage.from(bucket).upload(uniqueName, file, {
        upsert: false,
        contentType: file.type || "image/webp",
      });
      if (!error) {
        const { data } = supabase.storage.from(bucket).getPublicUrl(uniqueName);
        return data.publicUrl;
      }
    }

    // Last-resort Data URL fallback if storage upload fails offline
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Failed to read image file"));
      reader.readAsDataURL(file);
    });
  },

  createEvent: async (
    input: GalleryEventInput,
    initialPhotoUrls: string[] = []
  ): Promise<GalleryEventCollection> => {
    const baseSlug = slugifyEventName(input.event_name);
    const { source, collections } = await galleryService.getAllCollections();
    const existingSlugs = new Set(collections.map((c) => c.slug));
    let slug = baseSlug;
    let suffix = 2;
    while (existingSlugs.has(slug)) {
      slug = `${baseSlug}-${suffix++}`;
    }

    const coverUrl = input.cover_image_url || initialPhotoUrls[0] || "";

    if (source === "supabase") {
      const { data: created, error } = await supabase
        .from("gallery_events")
        .insert([
          {
            slug,
            event_name: input.event_name.trim(),
            event_date: input.event_date,
            short_description: input.short_description.trim(),
            cover_image_url: coverUrl,
            display_order: collections.length + 1,
          },
        ])
        .select()
        .single();

      if (error) throw error;

      let insertedPhotos: GalleryPhoto[] = [];
      if (initialPhotoUrls.length > 0) {
        const rows = initialPhotoUrls.map((url, idx) => ({
          gallery_event_id: created.id,
          image_url: url,
          caption: "",
          display_order: idx + 1,
        }));
        const { data: pData, error: pErr } = await supabase
          .from("gallery_photos")
          .insert(rows)
          .select();
        if (pErr) throw pErr;
        insertedPhotos = pData || [];
      }

      return { ...created, photos: insertedPhotos };
    }

    const newId = `local-${Date.now()}`;
    const newCol: GalleryEventCollection = {
      id: newId,
      slug,
      event_name: input.event_name.trim(),
      event_date: input.event_date,
      short_description: input.short_description.trim(),
      cover_image_url: coverUrl,
      display_order: collections.length + 1,
      created_at: new Date().toISOString(),
      photos: initialPhotoUrls.map((url, idx) => ({
        id: `${newId}-p-${idx + 1}`,
        gallery_event_id: newId,
        image_url: url,
        caption: "",
        display_order: idx + 1,
      })),
    };
    writeLocalStore([...collections, newCol]);
    return newCol;
  },

  updateEvent: async (
    eventId: string,
    updates: Partial<GalleryEventInput>
  ): Promise<void> => {
    const { source, collections } = await galleryService.getAllCollections();

    if (source === "supabase" && !eventId.startsWith("local-") && eventId !== "courtroom-seed") {
      const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (updates.event_name !== undefined) payload.event_name = updates.event_name.trim();
      if (updates.event_date !== undefined) payload.event_date = updates.event_date;
      if (updates.short_description !== undefined)
        payload.short_description = updates.short_description.trim();
      if (updates.cover_image_url !== undefined)
        payload.cover_image_url = updates.cover_image_url;

      const { error } = await supabase
        .from("gallery_events")
        .update(payload)
        .eq("id", eventId);
      if (error) throw error;
      return;
    }

    const next = collections.map((col) =>
      col.id === eventId
        ? {
            ...col,
            ...(updates.event_name !== undefined ? { event_name: updates.event_name.trim() } : {}),
            ...(updates.event_date !== undefined ? { event_date: updates.event_date } : {}),
            ...(updates.short_description !== undefined
              ? { short_description: updates.short_description.trim() }
              : {}),
            ...(updates.cover_image_url !== undefined
              ? { cover_image_url: updates.cover_image_url }
              : {}),
            updated_at: new Date().toISOString(),
          }
        : col
    );
    writeLocalStore(next);
  },

  addPhotosToEvent: async (
    eventId: string,
    imageUrls: string[]
  ): Promise<GalleryPhoto[]> => {
    if (imageUrls.length === 0) return [];
    const { source, collections } = await galleryService.getAllCollections();
    const target = collections.find((c) => c.id === eventId);
    const startOrder = (target?.photos.length || 0) + 1;

    if (source === "supabase" && !eventId.startsWith("local-") && eventId !== "courtroom-seed") {
      const rows = imageUrls.map((url, idx) => ({
        gallery_event_id: eventId,
        image_url: url,
        caption: "",
        display_order: startOrder + idx,
      }));
      const { data, error } = await supabase
        .from("gallery_photos")
        .insert(rows)
        .select();
      if (error) throw error;

      // Auto-set cover image if event had none
      if (target && !target.cover_image_url && imageUrls[0]) {
        await supabase
          .from("gallery_events")
          .update({ cover_image_url: imageUrls[0], updated_at: new Date().toISOString() })
          .eq("id", eventId);
      }
      return data || [];
    }

    const newPhotos: GalleryPhoto[] = imageUrls.map((url, idx) => ({
      id: `${eventId}-p-${Date.now()}-${idx}`,
      gallery_event_id: eventId,
      image_url: url,
      caption: "",
      display_order: startOrder + idx,
    }));

    const next = collections.map((col) =>
      col.id === eventId
        ? {
            ...col,
            cover_image_url: col.cover_image_url || imageUrls[0] || "",
            photos: [...col.photos, ...newPhotos],
          }
        : col
    );
    writeLocalStore(next);
    return newPhotos;
  },

  deletePhoto: async (eventId: string, photoId: string): Promise<void> => {
    const { source, collections } = await galleryService.getAllCollections();

    if (source === "supabase" && !photoId.startsWith("local-") && !photoId.startsWith("courtroom-")) {
      const { error } = await supabase.from("gallery_photos").delete().eq("id", photoId);
      if (error) throw error;
      return;
    }

    const next = collections.map((col) =>
      col.id === eventId
        ? { ...col, photos: col.photos.filter((p) => p.id !== photoId) }
        : col
    );
    writeLocalStore(next);
  },

  deleteEvent: async (eventId: string): Promise<void> => {
    const { source, collections } = await galleryService.getAllCollections();

    if (source === "supabase" && !eventId.startsWith("local-") && eventId !== "courtroom-seed") {
      const { error } = await supabase.from("gallery_events").delete().eq("id", eventId);
      if (error) throw error;
      return;
    }

    writeLocalStore(collections.filter((col) => col.id !== eventId));
  },
};
