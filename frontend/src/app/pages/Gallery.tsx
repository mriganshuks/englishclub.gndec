import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { motion } from "motion/react";
import { Calendar, Images, ArrowRight } from "lucide-react";
import {
  galleryService,
  GalleryEventCollection,
} from "../../services/galleryService";
import { supabase } from "../../lib/supabase";
import { formatDisplayDate, isCourtroomEvent } from "../../lib/contentUtils";

export function Gallery() {
  const [collections, setCollections] = useState<GalleryEventCollection[]>([]);
  const [loading, setLoading] = useState(true);

  const loadCollections = useCallback(async (isInitial = false) => {
    if (isInitial) setLoading(true);
    try {
      const data = await galleryService.getPublicCollections();
      setCollections(data);
    } catch (err) {
      console.error("Failed to load event gallery:", err);
    } finally {
      if (isInitial) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCollections(true);

    const channel = supabase
      .channel("public_gallery_live")
      .on("postgres_changes", { event: "*", schema: "public", table: "gallery_events" }, () => {
        loadCollections(false);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "gallery_photos" }, () => {
        loadCollections(false);
      })
      .subscribe();

    const handleLocalUpdate = () => loadCollections(false);
    window.addEventListener("ec-gallery-updated", handleLocalUpdate);

    return () => {
      supabase.removeChannel(channel);
      window.removeEventListener("ec-gallery-updated", handleLocalUpdate);
    };
  }, [loadCollections]);

  const totalPhotos = collections.reduce((acc, col) => acc + col.photos.length, 0);
  const isSingleFeatured = collections.length === 1;

  return (
    <div className="bg-[#f7f8fa] dark:bg-[#090d16] min-h-screen py-8 sm:py-14">
      <div className="max-w-7xl mx-auto px-3 sm:px-6">
        {/* Editorial Header */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 sm:pb-8 border-b border-slate-200 dark:border-white/10">
          <div className="max-w-2xl">
            <h1 className="text-3xl sm:text-5xl lg:text-[3.25rem] font-extrabold text-slate-950 dark:text-white tracking-tight leading-[1.1]">
              Gallery
            </h1>
            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 mt-3 leading-relaxed">
              Explore memorable moments and highlights from our club activities.
            </p>
          </div>
          {!loading && collections.length > 0 && (
            <div className="flex items-center gap-5 text-sm sm:text-base text-slate-600 dark:text-slate-300 shrink-0 tabular-nums">
              <span>
                <strong className="text-slate-950 dark:text-white font-semibold">{collections.length}</strong>{" "}
                {collections.length === 1 ? "Event" : "Events"}
              </span>
              <span className="text-slate-300 dark:text-white/20">·</span>
              <span>
                <strong className="text-slate-950 dark:text-white font-semibold">{totalPhotos}</strong>{" "}
                {totalPhotos === 1 ? "Photograph" : "Photographs"}
              </span>
            </div>
          )}
        </header>

        {/* Collections */}
        {loading ? (
          <div className="mt-10 grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-slate-200 dark:border-white/10 overflow-hidden bg-white dark:bg-[#111827]"
              >
                <div className="aspect-[16/10] bg-slate-200 dark:bg-white/10 animate-pulse" />
                <div className="p-6 space-y-3">
                  <div className="h-6 w-2/3 rounded bg-slate-200 dark:bg-white/10 animate-pulse" />
                  <div className="h-4 w-full rounded bg-slate-100 dark:bg-white/5 animate-pulse" />
                </div>
              </div>
            ))}
          </div>
        ) : collections.length === 0 ? (
          <div className="mt-12 rounded-2xl border border-dashed border-slate-300 dark:border-white/15 bg-white dark:bg-[#0f1523] py-20 px-6 text-center">
            <Images className="w-10 h-10 text-slate-400 dark:text-slate-500 mx-auto mb-4" />
            <h2 className="text-xl font-bold text-slate-950 dark:text-white">No event galleries published yet</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 max-w-md mx-auto">
              Event collections appear here automatically as photographs are uploaded.
            </p>
          </div>
        ) : isSingleFeatured ? (
          /* Featured Editorial Showcase when 1 Event Collection exists */
          <div className="mt-10">
            {collections.map((collection) => {
              const cover = collection.cover_image_url || collection.photos[0]?.image_url;
              const previewThumbs = collection.photos.slice(1, 5);

              return (
                <motion.div
                  key={collection.id}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                >
                  <Link
                    to={`/gallery/${collection.slug}`}
                    className="group block rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111827] hover:border-[#1b36b6]/50 dark:hover:border-[#4f75ff]/60 shadow-xs dark:shadow-none transition-colors overflow-hidden"
                  >
                    <div className="grid lg:grid-cols-12">
                      <div className="lg:col-span-7 aspect-[16/10] lg:aspect-auto lg:min-h-[420px] overflow-hidden bg-slate-100 dark:bg-slate-950">
                        <img
                          src={cover}
                          alt={collection.event_name}
                          loading="eager"
                          decoding="async"
                          className={`w-full h-full object-cover ${
                            isCourtroomEvent(collection.event_name)
                              ? "object-[center_35%]"
                              : "object-center"
                          } group-hover:scale-[1.03] transition-transform duration-500 ease-out`}
                        />
                      </div>

                      <div className="lg:col-span-5 p-4 sm:p-8 lg:p-10 flex flex-col justify-between gap-4 sm:gap-6">
                        <div className="space-y-3 sm:space-y-4">
                          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 text-xs sm:text-sm font-semibold">
                            <span className="inline-flex items-center gap-1.5 text-[#1b36b6] dark:text-[#86a2ff]">
                              <Calendar className="w-4 h-4" />
                              {formatDisplayDate(collection.event_date)}
                            </span>
                            <span className="text-slate-300 dark:text-white/25">·</span>
                            <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                              <Images className="w-4 h-4 text-[#1b36b6] dark:text-[#86a2ff]" />
                              {collection.photos.length} Photographs
                            </span>
                          </div>

                          <h2 className="text-2xl sm:text-4xl font-extrabold text-slate-950 dark:text-white group-hover:text-[#1b36b6] dark:group-hover:text-[#86a2ff] transition-colors tracking-tight leading-tight">
                            {collection.event_name}
                          </h2>

                          {collection.short_description && (
                            <p className="text-sm sm:text-base lg:text-[1.0625rem] text-slate-600 dark:text-slate-300 leading-relaxed">
                              {collection.short_description}
                            </p>
                          )}

                          {previewThumbs.length > 0 && (
                            <div className="pt-3 grid grid-cols-4 gap-2">
                              {previewThumbs.map((thumb) => (
                                <div
                                  key={thumb.id}
                                  className="aspect-square rounded-lg overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-slate-900"
                                >
                                  <img
                                    src={thumb.image_url}
                                    alt={thumb.caption || collection.event_name}
                                    loading="lazy"
                                    decoding="async"
                                    className="w-full h-full object-cover object-top"
                                  />
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="pt-5 border-t border-slate-200 dark:border-white/10 flex items-center justify-between">
                          <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white group-hover:text-[#1b36b6] dark:group-hover:text-[#86a2ff] transition-colors">
                            Open Event Gallery
                            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                          </span>
                        </div>
                      </div>
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        ) : (
          /* Multi-Event Responsive Editorial Grid */
          <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-3 gap-7">
            {collections.map((collection, idx) => {
              const cover = collection.cover_image_url || collection.photos[0]?.image_url;
              return (
                <motion.div
                  key={collection.id}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: Math.min(idx * 0.05, 0.25) }}
                >
                  <Link
                    to={`/gallery/${collection.slug}`}
                    className="group rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111827] hover:border-[#1b36b6]/50 dark:hover:border-[#4f75ff]/60 shadow-xs dark:shadow-none transition-colors overflow-hidden flex flex-col h-full"
                  >
                    <div className="aspect-[16/10] overflow-hidden bg-slate-100 dark:bg-slate-950">
                      <img
                        src={cover}
                        alt={collection.event_name}
                        loading="lazy"
                        decoding="async"
                        className={`w-full h-full object-cover ${
                          isCourtroomEvent(collection.event_name)
                            ? "object-[center_35%]"
                            : "object-center"
                        } group-hover:scale-[1.04] transition-transform duration-500 ease-out`}
                      />
                    </div>

                    <div className="p-6 flex flex-col flex-1 justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2.5 text-xs sm:text-sm font-semibold mb-2">
                          <span className="inline-flex items-center gap-1.5 text-[#1b36b6] dark:text-[#86a2ff]">
                            <Calendar className="w-4 h-4" />
                            {formatDisplayDate(collection.event_date)}
                          </span>
                          <span className="text-slate-300 dark:text-white/25">·</span>
                          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                            <Images className="w-4 h-4 text-[#1b36b6] dark:text-[#86a2ff]" />
                            {collection.photos.length} {collection.photos.length === 1 ? "Photo" : "Photos"}
                          </span>
                        </div>
                        <h2 className="text-xl sm:text-2xl font-bold text-slate-950 dark:text-white group-hover:text-[#1b36b6] dark:group-hover:text-[#86a2ff] transition-colors leading-snug">
                          {collection.event_name}
                        </h2>
                        {collection.short_description && (
                          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-2 line-clamp-2 leading-relaxed">
                            {collection.short_description}
                          </p>
                        )}
                      </div>

                      <div className="pt-4 border-t border-slate-200 dark:border-white/10 flex items-center justify-between text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 group-hover:text-slate-950 dark:group-hover:text-white transition-colors">
                        <span>View Collection</span>
                        <ArrowRight className="w-4 h-4 text-[#1b36b6] dark:text-[#86a2ff] group-hover:translate-x-1 transition-transform" />
                      </div>
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
