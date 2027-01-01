import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import {
  ArrowLeft,
  Calendar,
  Share2,
  Check,
  ArrowUpRight,
  PenTool,
  User,
} from "lucide-react";
import { toast } from "sonner";
import { submissionService } from "../../services/submissionService";
import {
  formatDisplayDate,
  mergePublications,
  PublicationCardItem,
} from "../../lib/contentUtils";
import { LiquidMetalButton } from "../components/ui/liquid-metal-button";
import { AnimatedText } from "../components/ui/animated-text";
import { GlowCard } from "../components/ui/spotlight-card";
import { sanitizeHtml } from "../../lib/sanitizeHtml";
import { safeCopyText } from "../../lib/clipboard";

export function ArticleDetail() {
  const { submissionId } = useParams<{ submissionId: string }>();
  const [article, setArticle] = useState<PublicationCardItem | null>(null);
  const [related, setRelated] = useState<PublicationCardItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    const loadArticle = async () => {
      try {
        setLoading(true);
        const approved = await submissionService.getApprovedSubmissions();
        if (!active) return;

        const merged = mergePublications(Array.isArray(approved) ? approved : []);
        const found = merged.find((item) => item.submission_id === submissionId);

        setArticle(found || null);
        if (found) {
          document.title = `${found.title} | English Club`;
          setRelated(
            merged.filter((item) => item.submission_id !== found.submission_id).slice(0, 3)
          );
        }
      } catch {
        if (active) {
          toast.error("Failed to load article");
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    loadArticle();
    return () => {
      active = false;
    };
  }, [submissionId]);

  const shareUrl = typeof window !== "undefined" ? window.location.href : "";

  const handleCopyLink = async () => {
    try {
      await safeCopyText(shareUrl);
      setCopied(true);
      toast.success("Article link copied");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy link");
    }
  };

  if (loading) {
    return (
      <div className="bg-[#f7f8fa] dark:bg-[#090d16] min-h-screen py-12">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="h-4 w-32 rounded bg-slate-200 dark:bg-white/10 animate-pulse" />
          <div className="h-12 w-full rounded bg-slate-200 dark:bg-white/10 animate-pulse" />
          <div className="aspect-[16/9] rounded-2xl bg-slate-200 dark:bg-white/10 animate-pulse" />
          <div className="space-y-3 pt-4">
            <div className="h-4 w-full rounded bg-slate-200 dark:bg-white/5 animate-pulse" />
            <div className="h-4 w-5/6 rounded bg-slate-200 dark:bg-white/5 animate-pulse" />
            <div className="h-4 w-4/5 rounded bg-slate-200 dark:bg-white/5 animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (!article) {
    return (
      <div className="bg-[#f7f8fa] dark:bg-[#090d16] min-h-[70vh] flex items-center justify-center px-4">
        <div className="max-w-md text-center space-y-4">
          <h1 className="text-2xl font-bold text-slate-950 dark:text-white">Publication not found</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            This article may not be published yet or the link may be incorrect.
          </p>
          <LiquidMetalButton to="/articles" size="md" label="Back to Publications">
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Publications</span>
          </LiquidMetalButton>
        </div>
      </div>
    );
  }

  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(
    `${article.title}${article.student_name ? ` by ${article.student_name}` : ""} — English Club GNDEC\n${shareUrl}`
  )}`;
  const linkedinShareUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(
    shareUrl
  )}`;

  return (
    <div className="bg-[#f7f8fa] dark:bg-[#090d16] min-h-screen py-10 sm:py-16">
      <article className="max-w-3xl mx-auto px-4 sm:px-6">
        <Link
          to="/articles"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white transition-colors mb-8"
        >
          <ArrowLeft className="w-4 h-4" />
          All Publications
        </Link>

        <header className="space-y-6">
          <AnimatedText
            text={article.title}
            as="h1"
            align="left"
            textClassName="text-3xl sm:text-5xl lg:text-[3.25rem] font-extrabold text-slate-950 dark:text-white tracking-tight leading-[1.1]"
          />

          {article.description && (
            <p className="text-base sm:text-xl text-slate-600 dark:text-slate-300 leading-relaxed">
              {article.description}
            </p>
          )}

          <div className="pt-4 pb-6 border-y border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#eef2ff] dark:bg-[#4f75ff]/20 text-[#1b36b6] dark:text-[#86a2ff] font-bold text-xs flex items-center justify-center shrink-0">
                {(article.student_name || "EC").slice(0, 2).toUpperCase()}
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-950 dark:text-white">
                  {article.student_name || "Author pending publication"}
                </p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                  {article.student_class && <span>{article.student_class}</span>}
                  {article.submitted_at && (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {formatDisplayDate(article.submitted_at)}
                    </span>
                  )}
                </div>
              </div>
            </div>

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
        </header>

        {article.image_url && (
          <div className="my-8 rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-slate-900">
            <img
              src={article.image_url}
              alt={article.title}
              className="w-full max-h-[460px] object-cover"
            />
          </div>
        )}

        {article.body && (
          <div
            className="prose prose-slate dark:prose-invert max-w-[70ch] mx-auto text-base sm:text-[1.125rem] leading-[1.85] mt-8 prose-headings:font-[var(--font-display)] prose-headings:font-bold prose-a:text-[#1b36b6] dark:prose-a:text-[#86a2ff]"
            dangerouslySetInnerHTML={{ __html: sanitizeHtml(article.body) }}
          />
        )}

        <div className="mt-14 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0f1523] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-950 dark:text-white">
              Have a piece you would like to publish?
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-1.5">
              Share your essays, stories or reflections with the English Club editorial desk.
            </p>
          </div>
          <LiquidMetalButton
            to="/submit-article"
            size="md"
            label="Submit Your Own Article"
            className="shrink-0"
          >
            <PenTool className="w-4 h-4" />
            <span>Submit Your Own Article</span>
          </LiquidMetalButton>
        </div>
      </article>

      {related.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 mt-16 pt-12 border-t border-slate-200 dark:border-white/10">
          <div className="mb-7 max-w-2xl">
            <AnimatedText
              text="More Publications"
              as="h2"
              align="left"
              className="mb-3"
              textClassName="text-2xl sm:text-3xl font-extrabold text-slate-950 dark:text-white tracking-tight"
            />
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
              Continue reading recent essays, stories and reflections from student writers.
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {related.map((item) => (
              <Link
                key={item.submission_id}
                to={`/articles/${item.submission_id}`}
                className="group block h-full outline-none focus:outline-none focus-visible:outline-none"
              >
                <GlowCard
                  customSize
                  glowColor="neutral"
                  className="p-5 sm:p-6 flex flex-col justify-between gap-4 h-full"
                >
                  <h3 className="text-lg sm:text-2xl font-extrabold tracking-tight text-slate-950 dark:text-white group-hover:text-[#1b36b6] dark:group-hover:text-[#86a2ff] transition-colors line-clamp-2 leading-snug relative z-[1]">
                    {item.title}
                  </h3>
                  <div className="flex items-center gap-1.5 text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400 pt-3 border-t border-slate-200 dark:border-white/10 relative z-[1]">
                    <User className="w-3.5 h-3.5 text-[#1b36b6] dark:text-[#86a2ff] shrink-0" />
                    <span className="truncate">
                      {item.student_name || "English Club Editorial"}
                    </span>
                  </div>
                </GlowCard>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
