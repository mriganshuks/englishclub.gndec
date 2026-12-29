import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { motion, AnimatePresence } from "motion/react";
import {
  ArrowLeft,
  Calendar,
  Images,
  X,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import {
  galleryService,
  GalleryEventCollection,
} from "../../services/galleryService";
import { supabase } from "../../lib/supabase";
import { formatDisplayDate } from "../../lib/contentUtils";
import { LiquidMetalButton } from "../components/ui/liquid-metal-button";
import { AnimatedText } from "../components/ui/animated-text";

export function GalleryEventDetail() {
  const { slug } = useParams<{ slug: string }>();
  const [collection, setCollection] = useState<GalleryEventCollection | null>(null);
  const [loading, setLoading] = useState(true);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const loadCollection = useCallback(
    async (isInitial = false) => {
      if (!slug) return;
      if (isInitial) setLoading(true);
      try {
        const found = await galleryService.getCollectionBySlug(slug);
        setCollection(found);
        if (found?.event_name) {
          document.title = `${found.event_name} — Gallery | English Club`;
        }
      } catch (err) {
        console.error("Failed to load event gallery collection:", err);
      } finally {
        if (isInitial) setLoading(false);
      }
    },
    [slug]
  );

  useEffect(() => {
    loadCollection(true);

    const channel = supabase
      .channel(`gallery_event_${slug}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "gallery_events" }, () => {
        loadCollection(false);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "gallery_photos" }, () => {
        loadCollection(false);
      })
      .subscribe();

    const handleLocalUpdate = () => loadCollection(false);
    window.addEventListener("ec-gallery-updated", handleLocalUpdate);

    return () => {
      supabase.removeChannel(channel);
      window.removeEventListener("ec-gallery-updated", handleLocalUpdate);
    };
  }, [slug, loadCollection]);

  const photos = collection?.photos || [];

  const goPrev = useCallback(() => {
    setLightboxIndex((prev) =>
      prev === null || photos.length === 0
        ? null
        : (prev - 1 + photos.length) % photos.length
    );
  }, [photos.length]);

  const goNext = useCallback(() => {
    setLightboxIndex((prev) =>
      prev === null || photos.length === 0 ? null : (prev + 1) % photos.length
    );
  }, [photos.length]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxIndex(null);
      else if (e.key === "ArrowLeft") goPrev();
      else if (e.key === "ArrowRight") goNext();
    };
    window.addEventListener("keydown", handleKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", handleKey);
      document.body.style.overflow = "";
    };
  }, [lightboxIndex, goPrev, goNext]);

  if (loading) {
    return (
      <div className="bg-[#f7f8fa] dark:bg-[#090d16] min-h-screen py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="h-5 w-32 rounded bg-slate-200 dark:bg-white/10 animate-pulse" />
          <div className="h-10 w-80 rounded bg-slate-200 dark:bg-white/10 animate-pulse" />
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <div
                key={idx}
                className="aspect-[4/3] rounded-2xl bg-slate-200 dark:bg-white/10 animate-pulse"
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!collection || photos.length === 0) {
    return (
      <div className="bg-[#f7f8fa] dark:bg-[#090d16] min-h-[70vh] flex items-center justify-center px-4">
        <div className="max-w-md text-center space-y-4">
          <h1 className="text-2xl font-bold text-slate-950 dark:text-white">Event gallery not found</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            This event collection either does not exist or has no published photographs yet.
          </p>
          <LiquidMetalButton to="/gallery" size="md" label="Back to Gallery">
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Gallery</span>
          </LiquidMetalButton>
        </div>
      </div>
    );
  }

  const activePhoto = lightboxIndex !== null ? photos[lightboxIndex] : null;

  return (
    <div className="bg-[#f7f8fa] dark:bg-[#090d16] min-h-screen py-10 sm:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <Link
          to="/gallery"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white transition-colors mb-8"
        >
          <ArrowLeft className="w-4 h-4" />
          All Event Galleries
        </Link>

        {/* Event Header */}
        <header className="pb-8 border-b border-slate-200 dark:border-white/10 max-w-3xl space-y-3.5">
          <div className="flex flex-wrap items-center gap-4 text-sm sm:text-base font-semibold text-[#1b36b6] dark:text-[#86a2ff]">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-4 h-4" />
              {formatDisplayDate(collection.event_date)}
            </span>
            <span className="text-slate-300 dark:text-white/20">·</span>
            <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
              <Images className="w-4 h-4 text-[#1b36b6] dark:text-[#86a2ff]" />
              {photos.length} {photos.length === 1 ? "Photograph" : "Photographs"}
            </span>
          </div>

          <AnimatedText
            text={collection.event_name}
            as="h1"
            align="left"
            className="mb-2"
            textClassName="text-3xl sm:text-5xl lg:text-[3.25rem] font-extrabold text-slate-950 dark:text-white tracking-tight leading-[1.1]"
          />

          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed pt-0.5">
            {collection.short_description ||
              "Browse captured moments, stage highlights and candid photographs from this event."}
          </p>
        </header>

        {/* Responsive Masonry Grid preserving natural aspect ratio & original quality */}
        <div className="mt-10 columns-1 sm:columns-2 lg:columns-3 gap-5 space-y-5">
          {photos.map((photo, index) => (
            <motion.button
              key={photo.id}
              type="button"
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.35, delay: Math.min(index * 0.03, 0.2) }}
              onClick={() => setLightboxIndex(index)}
              className="group relative block w-full break-inside-avoid rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111827] hover:border-[#1b36b6]/50 dark:hover:border-[#4f75ff]/60 shadow-xs dark:shadow-none transition-colors cursor-zoom-in focus-visible:outline-2 focus-visible:outline-[#1b36b6] dark:focus-visible:outline-[#4f75ff]"
            >
              <img
                src={photo.image_url}
                alt={photo.caption || `${collection.event_name} photograph ${index + 1}`}
                loading="lazy"
                decoding="async"
                className="w-full h-auto block group-hover:scale-[1.02] transition-transform duration-500 ease-out"
              />
            </motion.button>
          ))}
        </div>
      </div>

      {/* Lightbox Modal */}
      <AnimatePresence>
        {activePhoto && lightboxIndex !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setLightboxIndex(null)}
            className="fixed inset-0 z-50 bg-black/92 backdrop-blur-md flex flex-col items-center justify-center p-4 sm:p-8"
          >
            {/* Top Controls */}
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-6xl flex items-center justify-between text-xs sm:text-sm text-slate-300 mb-4"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="font-semibold text-white truncate">
                  {collection.event_name}
                </span>
                <span className="text-white/30">·</span>
                <span className="tabular-nums shrink-0">
                  {lightboxIndex + 1} / {photos.length}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                aria-label="Close lightbox"
                className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Image Stage (non-overlapping navigation arrows) */}
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-6xl flex-1 flex items-center justify-center gap-4 min-h-0"
            >
              {photos.length > 1 && (
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Previous photograph"
                  className="hidden md:flex shrink-0 p-3 rounded-full bg-white/10 hover:bg-white/20 text-white border border-white/15 transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
              )}

              <div className="flex-1 flex items-center justify-center min-w-0 min-h-0">
                <motion.img
                  key={activePhoto.id}
                  src={activePhoto.image_url}
                  alt={activePhoto.caption || collection.event_name}
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.2 }}
                  className="max-h-[72vh] md:max-h-[78vh] max-w-full w-auto object-contain rounded-xl shadow-2xl"
                />
              </div>

              {photos.length > 1 && (
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Next photograph"
                  className="hidden md:flex shrink-0 p-3 rounded-full bg-white/10 hover:bg-white/20 text-white border border-white/15 transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
              )}
            </div>

            {/* Mobile Prev/Next Bar (zero image overlap) */}
            {photos.length > 1 && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="flex md:hidden items-center justify-center gap-4 mt-4"
              >
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Previous photograph"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-semibold border border-white/15 transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Prev
                </button>
                <span className="text-xs text-slate-300 tabular-nums">
                  {lightboxIndex + 1} / {photos.length}
                </span>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Next photograph"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-semibold border border-white/15 transition-colors cursor-pointer"
                >
                  Next
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}

            {activePhoto.caption && (
              <p
                onClick={(e) => e.stopPropagation()}
                className="mt-4 text-xs sm:text-sm text-slate-300 text-center max-w-2xl"
              >
                {activePhoto.caption}
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
