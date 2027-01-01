import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { motion } from "motion/react";
import { Images } from "lucide-react";
import {
  galleryService,
  GalleryEventCollection,
} from "../../services/galleryService";
import { supabase } from "../../lib/supabase";
import { isCourtroomEvent } from "../../lib/contentUtils";
import { AnimatedText } from "../components/ui/animated-text";
import { GlowCard } from "../components/ui/spotlight-card";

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

  return (
    <div className="bg-[#f7f8fa] dark:bg-[#090d16] min-h-screen py-8 sm:py-14">
      <div className="max-w-7xl mx-auto px-3 sm:px-6">
        {/* Editorial Header */}
        <header className="pb-6 sm:pb-8 border-b border-slate-200 dark:border-white/10">
          <AnimatedText
            text="Gallery"
            as="h1"
            align="left"
            textClassName="text-3xl sm:text-5xl lg:text-[3.25rem] font-extrabold text-slate-950 dark:text-white tracking-tight leading-[1.1]"
          />
        </header>

        {/* Collections */}
        {loading ? (
          <div className="mt-8 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="rounded-xl sm:rounded-2xl border border-slate-200 dark:border-white/10 overflow-hidden bg-white dark:bg-[#111827]"
              >
                <div className="aspect-[16/10] bg-slate-200 dark:bg-white/10 animate-pulse" />
                <div className="p-3.5 sm:p-5">
                  <div className="h-5 w-2/3 rounded bg-slate-200 dark:bg-white/10 animate-pulse" />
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
        ) : (
          /* Compact Clickable Event Cards */
          <div className="mt-8 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {collections.map((collection, idx) => {
              const cover = collection.cover_image_url || collection.photos[0]?.image_url;
              return (
                <motion.div
                  key={collection.id}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: Math.min(idx * 0.05, 0.25) }}
                >
                  <Link
                    to={`/gallery/${collection.slug}`}
                    className="group block h-full outline-none focus:outline-none focus-visible:outline-none"
                  >
                    <GlowCard
                      customSize
                      glowColor="neutral"
                      className="overflow-hidden flex flex-col h-full"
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
                          } group-hover:scale-[1.04] transition-transform duration-300 ease-out`}
                        />
                      </div>

                      <div className="p-3.5 sm:p-5 flex items-center justify-between gap-2 relative z-[1]">
                        <h2 className="text-base sm:text-xl font-bold text-slate-950 dark:text-white group-hover:text-[#1b36b6] dark:group-hover:text-[#86a2ff] transition-colors line-clamp-2 leading-snug">
                          {collection.event_name}
                        </h2>
                      </div>
                    </GlowCard>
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
