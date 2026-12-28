import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { Image as ImageIcon, PenTool, Search, RotateCcw, Share2 } from "lucide-react";
import { toast } from "sonner";
import { submissionService, Submission } from "../../services/submissionService";
import { supabase } from "../../lib/supabase";
import { formatDisplayDate, mergePublications } from "../../lib/contentUtils";
import { LiquidMetalButton } from "../components/ui/liquid-metal-button";

export function Articles() {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  const fetchSubmissions = useCallback(async (isInitial = false) => {
    if (isInitial) setLoadingSubmissions(true);
    try {
      const data = await submissionService.getApprovedSubmissions();
      if (Array.isArray(data)) {
        const sorted = [...data].sort((a, b) =>
          String(b.submitted_at || "").localeCompare(String(a.submitted_at || ""))
        );
        setSubmissions(sorted);
      }
    } catch (err) {
      console.error("Failed to load submissions:", err);
    } finally {
      if (isInitial) setLoadingSubmissions(false);
    }
  }, []);

  useEffect(() => {
    fetchSubmissions(true);

    const channel = supabase
      .channel("articles_page_live")
      .on("postgres_changes", { event: "*", schema: "public", table: "submissions" }, () => {
        fetchSubmissions(false);
      })
      .subscribe();

    const handleVisibility = () => {
      if (document.visibilityState === "visible") fetchSubmissions(false);
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      supabase.removeChannel(channel);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [fetchSubmissions]);

  const allPublications = useMemo(() => mergePublications(submissions), [submissions]);

  const filteredArticles = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return allPublications;
    return allPublications.filter(
      (art) =>
        art.title.toLowerCase().includes(q) ||
        art.student_name.toLowerCase().includes(q)
    );
  }, [allPublications, searchTerm]);

  const handleCopyArticleLink = async (e: React.MouseEvent, articleId: string) => {
    e.preventDefault();
    e.stopPropagation();
    const url = `${window.location.origin}/articles/${articleId}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Article link copied");
    } catch {
      toast.error("Could not copy link");
    }
  };

  return (
    <div className="bg-[#090d16] min-h-screen py-8 sm:py-14">
      <div className="max-w-7xl mx-auto px-3 sm:px-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 sm:gap-6 pb-6 sm:pb-8 border-b border-white/10">
          <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight">
            Published Articles
          </h1>

          <LiquidMetalButton
            to="/submit-article"
            size="sm"
            label="Submit Your Own Article"
            className="shrink-0 self-start sm:self-auto"
          >
            <PenTool className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span>Submit Your Own Article</span>
          </LiquidMetalButton>
        </div>

        {/* Search */}
        <div className="mt-5 mb-6 sm:mt-6 sm:mb-10 flex items-center justify-between gap-4">
          <div className="relative w-full sm:max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search articles or authors..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 sm:py-2.5 rounded-xl border border-white/10 bg-[#0f1523] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#4f75ff]"
            />
          </div>
        </div>

        {/* Grid */}
        {loadingSubmissions ? (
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
        ) : filteredArticles.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 bg-[#0f1523] py-12 sm:py-16 px-6 text-center">
            <h2 className="text-lg sm:text-xl font-bold text-white">No matching publications</h2>
            <p className="text-sm text-slate-400 mt-2 max-w-md mx-auto">
              Nothing matched &ldquo;{searchTerm}&rdquo;.
            </p>
            <div className="mt-5">
              <LiquidMetalButton
                onClick={() => setSearchTerm("")}
                size="sm"
                label="Reset search"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reset search</span>
              </LiquidMetalButton>
            </div>
          </div>
        ) : (
          <div
            className={
              filteredArticles.length <= 2
                ? "grid grid-cols-2 gap-3 sm:gap-6 max-w-4xl"
                : "grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6"
            }
          >
            {filteredArticles.map((article) => (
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
                      <ImageIcon className="w-7 h-7 sm:w-9 sm:h-9 text-slate-600" />
                    </div>
                  )}
                </div>

                <div className="p-3 sm:p-5 flex flex-col flex-1 justify-between gap-2.5 sm:gap-4">
                  <h2 className="text-sm sm:text-lg font-bold text-white group-hover:text-[#86a2ff] transition-colors line-clamp-2 leading-snug">
                    {article.title}
                  </h2>

                  <div className="pt-2 sm:pt-3 border-t border-white/10 flex items-end sm:items-center justify-between gap-2 text-[11px] sm:text-xs text-slate-400">
                    <div className="min-w-0 flex flex-col sm:flex-row sm:items-center sm:gap-2">
                      <span className="font-semibold text-slate-200 truncate">
                        {article.student_name}
                      </span>
                      <span className="hidden sm:inline text-white/25">·</span>
                      <span className="shrink-0">
                        {formatDisplayDate(article.submitted_at)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => handleCopyArticleLink(e, article.submission_id)}
                      aria-label={`Copy share link for ${article.title}`}
                      className="p-1.5 rounded-md bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white border border-white/10 transition-colors cursor-pointer shrink-0"
                    >
                      <Share2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                    </button>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
