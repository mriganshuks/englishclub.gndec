import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { Image as ImageIcon, PenTool, Search, RotateCcw, Share2, User } from "lucide-react";
import { toast } from "sonner";
import { submissionService, Submission } from "../../services/submissionService";
import { supabase } from "../../lib/supabase";
import { mergePublications } from "../../lib/contentUtils";
import { LiquidMetalButton } from "../components/ui/liquid-metal-button";
import { AnimatedText } from "../components/ui/animated-text";
import { GlowCard } from "../components/ui/spotlight-card";
import { safeCopyText } from "../../lib/clipboard";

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
      await safeCopyText(url);
      toast.success("Article link copied");
    } catch {
      toast.error("Could not copy link");
    }
  };

  return (
    <div className="bg-[#f7f8fa] dark:bg-[#090d16] min-h-screen py-8 sm:py-14">
      <div className="max-w-7xl mx-auto px-3 sm:px-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 sm:gap-6 pb-6 sm:pb-8 border-b border-slate-200 dark:border-white/10">
          <AnimatedText
            text="Published Articles"
            as="h1"
            align="left"
            textClassName="text-3xl sm:text-5xl lg:text-[3.25rem] font-extrabold text-slate-950 dark:text-white tracking-tight leading-[1.1]"
          />

          <LiquidMetalButton
            to="/submit-article"
            size="md"
            label="Submit Your Own Article"
            className="shrink-0 self-start sm:self-auto"
          >
            <PenTool className="w-4 h-4" />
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
              className="w-full pl-10 pr-4 py-2 sm:py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0f1523] text-sm text-slate-950 dark:text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#1b36b6] dark:focus:ring-[#4f75ff]"
            />
          </div>
        </div>

        {/* Grid */}
        {loadingSubmissions ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-6 max-w-4xl">
            {[0, 1].map((idx) => (
              <div
                key={idx}
                className="rounded-xl sm:rounded-2xl border border-slate-200 dark:border-white/10 overflow-hidden bg-white dark:bg-[#111827]"
              >
                <div className="aspect-[16/10] bg-slate-200 dark:bg-white/10 animate-pulse" />
                <div className="p-3 sm:p-5 space-y-2 sm:space-y-3">
                  <div className="h-4 sm:h-5 w-4/5 rounded bg-slate-200 dark:bg-white/10 animate-pulse" />
                  <div className="h-3.5 sm:h-4 w-2/3 rounded bg-slate-100 dark:bg-white/5 animate-pulse" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredArticles.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 bg-white dark:bg-[#0f1523] py-12 sm:py-16 px-6 text-center">
            <h2 className="text-lg sm:text-xl font-bold text-slate-950 dark:text-white">No matching publications</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 max-w-md mx-auto">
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
                        <ImageIcon className="w-7 h-7 sm:w-9 sm:h-9 text-slate-400 dark:text-slate-600" />
                      </div>
                    )}
                  </div>

                  <div className="p-4 sm:p-6 flex flex-col flex-1 justify-between gap-4 sm:gap-5 relative z-[1]">
                    <h2 className="text-lg sm:text-2xl font-extrabold tracking-tight text-slate-950 dark:text-white group-hover:text-[#1b36b6] dark:group-hover:text-[#86a2ff] transition-colors line-clamp-2 leading-snug">
                      {article.title}
                    </h2>

                    <div className="pt-3 border-t border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-2 text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        <User className="w-3.5 h-3.5 text-[#1b36b6] dark:text-[#86a2ff] shrink-0" />
                        <span className="truncate">{article.student_name || "English Club Editorial"}</span>
                      </span>
                      <button
                        type="button"
                        onClick={(e) => handleCopyArticleLink(e, article.submission_id)}
                        aria-label={`Copy share link for ${article.title}`}
                        className="p-1.5 rounded-md bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10 hover:text-slate-950 dark:hover:text-white border border-slate-200 dark:border-white/10 transition-colors cursor-pointer shrink-0"
                      >
                        <Share2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                      </button>
                    </div>
                  </div>
                </GlowCard>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
