import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import {
  Plus,
  Upload,
  Trash2,
  Edit3,
  Star,
  Images,
  Calendar,
  ExternalLink,
  X,
  Loader2,
  Database,
} from "lucide-react";
import { toast, Toaster } from "sonner";
import {
  galleryService,
  GalleryEventCollection,
} from "../../../services/galleryService";
import { AnimatedText } from "../../components/ui/animated-text";
import { LiquidMetalButton } from "../../components/ui/liquid-metal-button";
import { useAdminSearch } from "../../context/AdminSearchContext";
import { formatDisplayDate } from "../../../lib/contentUtils";

export function AdminGallery() {
  const { searchQuery, setSearchPlaceholder } = useAdminSearch();
  const [collections, setCollections] = useState<GalleryEventCollection[]>([]);
  const [source, setSource] = useState<"supabase" | "local">("local");
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Create / Edit modal state
  const [modalMode, setModalMode] = useState<"create" | "edit" | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [eventName, setEventName] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [shortDescription, setShortDescription] = useState("");
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [initialPhotoFiles, setInitialPhotoFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);

  // Multi-photo upload state for active collection
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [replacingCover, setReplacingCover] = useState(false);

  useEffect(() => {
    setSearchPlaceholder("Search gallery events...");
  }, [setSearchPlaceholder]);

  const loadCollections = useCallback(async () => {
    setLoading(true);
    try {
      const res = await galleryService.getAllCollections();
      setSource(res.source);
      setCollections(res.collections);
      setSelectedId((prev) => {
        if (prev && res.collections.some((c) => c.id === prev)) return prev;
        return res.collections[0]?.id || null;
      });
    } catch {
      toast.error("Failed to load gallery collections");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCollections();
  }, [loadCollections]);

  const filteredCollections = collections.filter((c) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      c.event_name.toLowerCase().includes(q) ||
      c.short_description.toLowerCase().includes(q)
    );
  });

  const activeCollection =
    collections.find((c) => c.id === selectedId) || filteredCollections[0] || null;

  const openCreateModal = () => {
    setModalMode("create");
    setEditingId(null);
    setEventName("");
    setEventDate(new Date().toISOString().split("T")[0]);
    setShortDescription("");
    setCoverFile(null);
    setInitialPhotoFiles([]);
  };

  const openEditModal = (col: GalleryEventCollection) => {
    setModalMode("edit");
    setEditingId(col.id);
    setEventName(col.event_name);
    setEventDate(col.event_date?.split("T")[0] || "");
    setShortDescription(col.short_description || "");
    setCoverFile(null);
    setInitialPhotoFiles([]);
  };

  const closeModal = () => {
    setModalMode(null);
    setEditingId(null);
    setCoverFile(null);
    setInitialPhotoFiles([]);
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventName.trim() || !eventDate) {
      toast.error("Event name and date are required");
      return;
    }

    setSaving(true);
    try {
      if (modalMode === "create") {
        let coverUrl = "";
        if (coverFile) {
          coverUrl = await galleryService.uploadImage(coverFile, eventName);
        }

        const photoUrls: string[] = [];
        for (const file of initialPhotoFiles) {
          const url = await galleryService.uploadImage(file, eventName);
          photoUrls.push(url);
        }

        if (!coverUrl && photoUrls[0]) {
          coverUrl = photoUrls[0];
        }

        const created = await galleryService.createEvent(
          {
            event_name: eventName,
            event_date: eventDate,
            short_description: shortDescription,
            cover_image_url: coverUrl,
          },
          photoUrls
        );

        toast.success(`Created "${created.event_name}" gallery`);
        setSelectedId(created.id);
      } else if (modalMode === "edit" && editingId) {
        let coverUrl: string | undefined;
        if (coverFile) {
          coverUrl = await galleryService.uploadImage(coverFile, eventName);
        }

        await galleryService.updateEvent(editingId, {
          event_name: eventName,
          event_date: eventDate,
          short_description: shortDescription,
          ...(coverUrl ? { cover_image_url: coverUrl } : {}),
        });

        toast.success("Event gallery details updated");
      }

      closeModal();
      await loadCollections();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save event gallery");
    } finally {
      setSaving(false);
    }
  };

  const handleUploadMultiplePhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!activeCollection || files.length === 0) return;

    setUploadingPhotos(true);
    try {
      const urls: string[] = [];
      for (const file of files) {
        const url = await galleryService.uploadImage(file, activeCollection.slug);
        urls.push(url);
      }
      await galleryService.addPhotosToEvent(activeCollection.id, urls);
      toast.success(`Uploaded ${urls.length} photograph${urls.length > 1 ? "s" : ""}`);
      await loadCollections();
    } catch (err: any) {
      toast.error(err?.message || "Failed to upload photographs");
    } finally {
      setUploadingPhotos(false);
    }
  };

  const handleReplaceCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!activeCollection || !file) return;

    setReplacingCover(true);
    try {
      const url = await galleryService.uploadImage(file, activeCollection.slug);
      await galleryService.updateEvent(activeCollection.id, { cover_image_url: url });
      toast.success("Cover image updated");
      await loadCollections();
    } catch (err: any) {
      toast.error(err?.message || "Failed to replace cover image");
    } finally {
      setReplacingCover(false);
    }
  };

  const handleSetAsCover = async (photoUrl: string) => {
    if (!activeCollection) return;
    try {
      await galleryService.updateEvent(activeCollection.id, { cover_image_url: photoUrl });
      toast.success("Cover image updated");
      await loadCollections();
    } catch {
      toast.error("Failed to set cover image");
    }
  };

  const handleDeletePhoto = async (photoId: string) => {
    if (!activeCollection) return;
    try {
      await galleryService.deletePhoto(activeCollection.id, photoId);
      toast.success("Photograph removed");
      await loadCollections();
    } catch {
      toast.error("Failed to delete photograph");
    }
  };

  const handleDeleteEvent = async (col: GalleryEventCollection) => {
    if (!window.confirm(`Delete "${col.event_name}" and all ${col.photos.length} photos?`)) {
      return;
    }
    try {
      await galleryService.deleteEvent(col.id);
      toast.success(`Deleted "${col.event_name}"`);
      await loadCollections();
    } catch {
      toast.error("Failed to delete event gallery");
    }
  };

  return (
    <div className="space-y-6">
      <Toaster position="top-right" richColors />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <AnimatedText
            text="Event Gallery"
            as="h1"
            align="left"
            className="mb-3"
            textClassName="font-[var(--font-display)] text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white"
          />
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Add event collections, upload multiple photos, replace covers, and manage the public visual archive.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <Link
            to="/gallery"
            target="_blank"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 hover:bg-slate-50 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 text-sm font-semibold transition-colors"
          >
            View Public Gallery
            <ExternalLink className="w-4 h-4" />
          </Link>
          <LiquidMetalButton
            onClick={openCreateModal}
            size="sm"
            label="New Event Gallery"
          >
            <Plus className="w-4 h-4" />
            <span>New Event Gallery</span>
          </LiquidMetalButton>
        </div>
      </div>

      {/* Sync Status Notice */}
      {source === "local" && (
        <div className="rounded-xl border border-amber-300 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 px-4 py-3 flex items-start gap-3 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
          <Database className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
          <p>
            Running in local browser storage mode. Run{" "}
            <code className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-black/30 text-amber-950 dark:text-amber-100">
              backend/database/09_event_gallery.sql
            </code>{" "}
            in your Supabase SQL Editor once to enable live cloud sync across all visitors.
          </p>
        </div>
      )}

      {loading ? (
        <div className="py-20 flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-[#1b36b6] dark:text-[#4f75ff] animate-spin" />
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Event Collections List */}
          <div className="lg:col-span-4 space-y-3">
            {filteredCollections.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 bg-white dark:bg-[#111827] p-8 text-center text-sm text-slate-600 dark:text-slate-400">
                No event galleries found. Click &ldquo;New Event Gallery&rdquo; to create one.
              </div>
            ) : (
              filteredCollections.map((col) => {
                const isSelected = activeCollection?.id === col.id;
                const cover = col.cover_image_url || col.photos[0]?.image_url;
                return (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() => setSelectedId(col.id)}
                    className={`w-full text-left rounded-2xl border p-3.5 transition-colors flex items-center gap-3.5 cursor-pointer ${
                      isSelected
                        ? "border-[#1b36b6] dark:border-[#4f75ff] bg-[#eef2ff] dark:bg-[#4f75ff]/10"
                        : "border-slate-200 dark:border-white/10 bg-white dark:bg-[#111827] hover:border-[#1b36b6]/40 dark:hover:border-white/25"
                    }`}
                  >
                    <div className="w-16 h-14 rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/10 shrink-0 flex items-center justify-center">
                      {cover ? (
                        <img
                          src={cover}
                          alt={col.event_name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Images className="w-5 h-5 text-slate-400 dark:text-slate-600" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-950 dark:text-white truncate">{col.event_name}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 flex items-center gap-2">
                        <span>{formatDisplayDate(col.event_date)}</span>
                        <span>·</span>
                        <span>{col.photos.length} photos</span>
                      </p>
                      {col.photos.length === 0 && (
                        <span className="inline-block mt-1 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                          Hidden publicly until photos are added
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Active Collection Editor */}
          <div className="lg:col-span-8">
            {activeCollection ? (
              <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111827] p-5 sm:p-6 space-y-6">
                {/* Event Meta Header */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-200 dark:border-white/10">
                  <div className="space-y-1.5">
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1b36b6] dark:text-[#86a2ff]">
                      <Calendar className="w-3.5 h-3.5" />
                      {formatDisplayDate(activeCollection.event_date)}
                    </div>
                    <h2 className="text-2xl font-bold text-slate-950 dark:text-white">
                      {activeCollection.event_name}
                    </h2>
                    {activeCollection.short_description && (
                      <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
                        {activeCollection.short_description}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(activeCollection)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-xs font-semibold text-slate-700 dark:text-white transition-colors cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit Details
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteEvent(activeCollection)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 hover:bg-red-100 dark:hover:bg-red-500/20 text-xs font-semibold text-red-600 dark:text-red-300 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete Event
                    </button>
                  </div>
                </div>

                {/* Actions: Upload Multiple Photos & Replace Cover */}
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1b36b6] hover:bg-[#162d99] dark:bg-[#4f75ff] dark:hover:bg-[#3b63f5] text-white text-sm font-semibold transition-colors cursor-pointer">
                    {uploadingPhotos ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Upload className="w-4 h-4" />
                    )}
                    {uploadingPhotos ? "Uploading..." : "Upload Multiple Photos"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/jpg,image/webp"
                      multiple
                      disabled={uploadingPhotos}
                      onChange={handleUploadMultiplePhotos}
                      className="hidden"
                    />
                  </label>

                  <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 text-sm font-semibold transition-colors cursor-pointer">
                    {replacingCover ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Star className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                    )}
                    {replacingCover ? "Updating Cover..." : "Replace Cover Image"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/jpg,image/webp"
                      disabled={replacingCover}
                      onChange={handleReplaceCover}
                      className="hidden"
                    />
                  </label>
                </div>

                {/* Photos Grid */}
                {activeCollection.photos.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 dark:border-white/15 bg-[#f7f8fa] dark:bg-[#0f1523] py-12 px-4 text-center text-sm text-slate-600 dark:text-slate-400">
                    No photographs uploaded for this event yet. Use &ldquo;Upload Multiple Photos&rdquo; above.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                    {activeCollection.photos.map((photo) => {
                      const isCover = activeCollection.cover_image_url === photo.image_url;
                      return (
                        <div
                          key={photo.id}
                          className="group relative rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 bg-[#f7f8fa] dark:bg-[#0f1523]"
                        >
                          <div className="aspect-[4/3] overflow-hidden bg-slate-100 dark:bg-slate-950">
                            <img
                              src={photo.image_url}
                              alt={photo.caption || activeCollection.event_name}
                              loading="lazy"
                              className="w-full h-full object-cover"
                            />
                          </div>

                          {isCover && (
                            <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-amber-500 text-slate-950 text-[10px] font-bold uppercase tracking-wide">
                              Cover
                            </span>
                          )}

                          <div className="p-2 flex items-center justify-between gap-1 bg-white dark:bg-[#0f1523] border-t border-slate-200 dark:border-white/10">
                            {!isCover ? (
                              <button
                                type="button"
                                onClick={() => handleSetAsCover(photo.image_url)}
                                className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-[#1b36b6] dark:hover:text-[#86a2ff] transition-colors cursor-pointer"
                              >
                                Set as cover
                              </button>
                            ) : (
                              <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                                Active cover
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDeletePhoto(photo.id)}
                              aria-label="Delete photo"
                              className="p-1.5 rounded-md text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalMode && (
        <div
          onClick={closeModal}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-white/15 p-6 space-y-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-950 dark:text-white">
                {modalMode === "create" ? "New Event Gallery" : "Edit Event Details"}
              </h2>
              <button
                type="button"
                onClick={closeModal}
                className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEvent} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Event Name *
                </label>
                <input
                  type="text"
                  required
                  value={eventName}
                  onChange={(e) => setEventName(e.target.value)}
                  placeholder="e.g. Voices Unplugged"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f7f8fa] dark:bg-[#0f1523] border border-slate-200 dark:border-white/10 text-sm text-slate-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1b36b6] dark:focus:ring-[#4f75ff]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Event Date *
                </label>
                <input
                  type="date"
                  required
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f7f8fa] dark:bg-[#0f1523] border border-slate-200 dark:border-white/10 text-sm text-slate-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1b36b6] dark:focus:ring-[#4f75ff]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Short Description
                </label>
                <textarea
                  rows={3}
                  value={shortDescription}
                  onChange={(e) => setShortDescription(e.target.value)}
                  placeholder="A brief summary of the event for the gallery card..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f7f8fa] dark:bg-[#0f1523] border border-slate-200 dark:border-white/10 text-sm text-slate-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1b36b6] dark:focus:ring-[#4f75ff]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  {modalMode === "create" ? "Cover Image" : "Replace Cover Image (optional)"}
                </label>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/jpg,image/webp"
                  onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 dark:file:bg-white/10 file:text-slate-900 dark:file:text-white hover:file:bg-slate-200 dark:hover:file:bg-white/20"
                />
              </div>

              {modalMode === "create" && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Event Photographs (select multiple)
                  </label>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/jpg,image/webp"
                    multiple
                    onChange={(e) => setInitialPhotoFiles(Array.from(e.target.files || []))}
                    className="w-full text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-[#1b36b6] dark:file:bg-[#4f75ff] file:text-white hover:file:bg-[#162d99] dark:hover:file:bg-[#3b63f5]"
                  />
                  {initialPhotoFiles.length > 0 && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                      {initialPhotoFiles.length} file{initialPhotoFiles.length > 1 ? "s" : ""} selected
                    </p>
                  )}
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-sm font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1b36b6] hover:bg-[#162d99] dark:bg-[#4f75ff] dark:hover:bg-[#3b63f5] disabled:opacity-60 text-sm font-semibold text-white cursor-pointer"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {saving ? "Saving..." : modalMode === "create" ? "Create Gallery" : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
