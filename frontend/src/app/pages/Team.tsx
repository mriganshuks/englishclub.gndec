import { useState, useEffect } from "react";
import { motion } from "motion/react";
import {
  Linkedin,
  Mail,
  Github,
  Instagram,
  ArrowUpRight,
} from "lucide-react";
import { memberService } from "../../services/memberService";
import { supabase } from "../../lib/supabase";
import { LiquidMetalButton } from "../components/ui/liquid-metal-button";

interface ApiMember {
  member_id: string;
  member_name: string;
  member_postion: string;
  member_profile_picture_key?: string | null;
  member_email?: string | null;
  socials?: {
    linkedin?: string;
    github?: string;
    instagram?: string;
  };
}

interface CoreMemberSpec {
  id: string;
  designation: string;
  subtitle?: string;
  name?: string;
  contact?: string;
  /** Match existing DB records to retain existing photo & socials */
  matchNames?: string[];
  /** Local photo asset path (takes precedence over remote storage photo) */
  localPhotoUrl?: string;
  /** Custom object-position class for portrait framing */
  photoPositionClass?: string;
  /** Fallback Supabase storage key for existing photo */
  fallbackPhotoKey?: string | null;
  /** Force photograph space to remain blank */
  blankPhoto?: boolean;
}

interface FacultyMember {
  name: string;
  image: string;
  email?: string;
  role?: string;
  zoomScale?: number;
  originX?: number;
  originY?: number;
}

const CONVENER: CoreMemberSpec = {
  id: "convener",
  designation: "CONVENER",
  name: "Mriganshu Kumar Singh",
  matchNames: ["mriganshu kumar singh", "mriganshu"],
  fallbackPhotoKey: "mriganshu_kumar_singh-anchoring_head-1786942190569-nve88.jpeg",
};

const CO_CONVENERS: CoreMemberSpec[] = [
  {
    id: "co-convener-randeep",
    designation: "CO-CONVENER",
    name: "Randeep Aulakh",
    localPhotoUrl: "/team/randeep.jpg",
    photoPositionClass: "object-top",
  },
  {
    id: "co-convener-anshul",
    designation: "CO-CONVENER",
    name: "Anshul Janghu",
    matchNames: ["anshul janghu", "anshul jhanghu"],
    fallbackPhotoKey: "anshul_jhanghu-promotion_head-1786906607558-m0b50.jpeg",
  },
];

const DEPARTMENT_HEADS: CoreMemberSpec[] = [
  {
    id: "creative-head",
    designation: "Creative Head",
    name: "Pranjal",
    matchNames: ["pranjal", "prangel"],
    fallbackPhotoKey: "prangel-active_member-1788526849207-2296w.jpg",
  },
  {
    id: "anchoring-head",
    designation: "Anchoring Head",
    blankPhoto: true,
  },
  {
    id: "discipline-head",
    designation: "Discipline Head",
    name: "Dhananjay Sharma",
    matchNames: ["dhananjay sharma", "dhananjay"],
    fallbackPhotoKey: "dhananjay_sharma-active_member-1788525696384-l4165.jpeg",
  },
  {
    id: "technical-head",
    designation: "Technical Head",
    name: "Ekampreet Kaur",
    matchNames: ["ekampreet kaur", "ekampreet"],
    fallbackPhotoKey: "ekampreet_kaur-co_technical_head-1788531001430-xyd2l.png",
  },
  {
    id: "documentation-head",
    designation: "Documentation Head",
    name: "Tajeshwar Singh",
    matchNames: ["tajeshwar singh", "tajeshwar"],
    fallbackPhotoKey: "tajeshwar_singh-active_member-1788525969840-c5w0g.jpg",
  },
  {
    id: "event-management-head",
    designation: "Event Management Head",
    name: "Amreen Kaur Grewal",
    matchNames: ["amreen kaur grewal", "amreen"],
    fallbackPhotoKey: "amreen_grewal_executive_member_photo.jpeg",
  },
];

const FACULTY_MENTORS: FacultyMember[] = [
  {
    name: "Prof. Nisha Masson",
    role: "Faculty Mentor",
    image: "/faculty/nisha.jpg",
    email: "nishamasson93@gmail.com",
    zoomScale: 4,
    originX: 0.45,
    originY: 0.25,
  },
  {
    name: "Prof. Jasmine Kaur",
    role: "Faculty Mentor",
    image: "/faculty/jasmine.jpg",
    email: "harjasbms19@gmail.com",
    zoomScale: 3.6,
    originX: 0.5,
    originY: 0.53,
  },
];

const getPublicUrl = (key?: string | null) => {
  if (!key) return "";
  if (key.startsWith("http://") || key.startsWith("https://")) return key;
  const { data } = supabase.storage.from("profile_pictures").getPublicUrl(key);
  return data.publicUrl;
};

const getSafeExternalUrl = (url?: string) => {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return ["http:", "https:"].includes(parsed.protocol) ? parsed.href : null;
  } catch {
    return null;
  }
};

export function Team() {
  const [apiMembers, setApiMembers] = useState<ApiMember[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(true);

  useEffect(() => {
    let active = true;
    memberService
      .getAllMembers()
      .then((data) => {
        if (active && Array.isArray(data)) {
          setApiMembers(data);
        }
      })
      .catch(() => {
        // Fallback photo keys remain intact if API is unreachable
      })
      .finally(() => {
        if (active) setLoadingMembers(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const executiveMembers = apiMembers
    .filter((m) => {
      if (m.member_id === "afe4a300-6124-4ec0-be57-7f380f6e2379") return false;
      const pos = String(m.member_postion ?? "")
        .toUpperCase()
        .replace(/[_-]+/g, " ")
        .trim();
      return pos === "EXECUTIVE MEMBER" || pos === "EXECUTIVE";
    })
    .sort((a, b) => String(a.member_name || "").localeCompare(String(b.member_name || "")));

  const findApiMatch = (spec: CoreMemberSpec): ApiMember | undefined => {
    if (!spec.matchNames?.length) return undefined;
    return apiMembers.find((m) => {
      const normalized = String(m.member_name ?? "").trim().toLowerCase();
      return spec.matchNames!.some(
        (candidate) => normalized === candidate || normalized.includes(candidate)
      );
    });
  };

  function CoreMemberCard({
    spec,
    tier,
    directMember,
  }: {
    spec: CoreMemberSpec;
    tier: "convener" | "co-convener" | "head" | "executive";
    directMember?: ApiMember;
  }) {
    const matched = directMember || findApiMatch(spec);

    const photoKey = spec.blankPhoto
      ? null
      : matched?.member_profile_picture_key || spec.fallbackPhotoKey || null;
    const photoUrl = spec.blankPhoto
      ? ""
      : spec.localPhotoUrl || (photoKey ? getPublicUrl(photoKey) : "");

    const linkedinUrl = spec.blankPhoto ? null : getSafeExternalUrl(matched?.socials?.linkedin);
    const githubUrl = spec.blankPhoto ? null : getSafeExternalUrl(matched?.socials?.github);
    const instagramUrl = spec.blankPhoto ? null : getSafeExternalUrl(matched?.socials?.instagram);
    const email = spec.blankPhoto ? null : matched?.member_email || null;
    const hasSocials = Boolean(linkedinUrl || githubUrl || instagramUrl || email);

    const isConvener = tier === "convener";
    const isCoConvener = tier === "co-convener";
    const isExecutive = tier === "executive";

    return (
      <div
        className={`group rounded-2xl overflow-hidden bg-white dark:bg-[#111827] border transition-colors flex flex-col items-center text-center w-full h-full ${
          isConvener
            ? "border-[#1b36b6]/35 dark:border-[#4f75ff]/40 shadow-sm"
            : "border-slate-200/90 dark:border-white/10 hover:border-[#1b36b6]/45 dark:hover:border-[#4f75ff]/45"
        }`}
      >
        {/* Photograph Container (No Overlays) */}
        <div
          className={`w-full aspect-[4/5] overflow-hidden ${
            spec.localPhotoUrl
              ? "bg-gradient-to-b from-slate-100 to-slate-200/80 dark:from-[#162033] dark:to-[#0f1523]"
              : "bg-[#f7f8fa] dark:bg-[#0f1523]"
          } border-b border-slate-200/70 dark:border-white/10 flex items-center justify-center`}
        >
          {photoUrl ? (
            <img
              src={photoUrl}
              alt={spec.name || spec.designation}
              className={`w-full h-full object-cover ${
                spec.photoPositionClass || "object-center"
              } group-hover:scale-[1.03] transition-transform duration-300`}
              loading="lazy"
            />
          ) : (
            <div
              className="w-full h-full bg-[#f7f8fa] dark:bg-[#0f1523]"
              aria-label="Photograph space reserved"
            />
          )}
        </div>

        {/* Details (Strictly Centre-Aligned) */}
        <div className="p-3.5 sm:p-5 w-full flex flex-col items-center text-center flex-1 justify-center gap-2 sm:gap-2.5">
          {(spec.designation || spec.subtitle) && (
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {spec.designation && (
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 sm:py-1 rounded-md text-[11px] sm:text-xs font-semibold tracking-wide uppercase ${
                    isConvener
                      ? "bg-[#1b36b6] dark:bg-[#4f75ff] text-white"
                      : isCoConvener
                      ? "bg-[#eef2ff] dark:bg-[#4f75ff]/20 text-[#1b36b6] dark:text-[#86a2ff]"
                      : "bg-slate-100 dark:bg-white/10 text-slate-800 dark:text-slate-200"
                  }`}
                >
                  {spec.designation}
                </span>
              )}

              {spec.subtitle && (
                <span className="inline-flex items-center px-2.5 py-0.5 sm:py-1 rounded-md text-[11px] sm:text-xs font-semibold bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300">
                  {spec.subtitle}
                </span>
              )}
            </div>
          )}

          <h3
            className={`${
              isConvener
                ? "text-lg sm:text-2xl"
                : isExecutive
                ? "text-base sm:text-xl"
                : "text-base sm:text-xl"
            } font-bold text-slate-950 dark:text-white min-h-[1.5rem] sm:min-h-[1.75rem] leading-snug`}
          >
            {spec.name || "\u00A0"}
          </h3>

          {hasSocials && (
            <div className="flex flex-wrap justify-center gap-1.5 sm:gap-2 pt-0.5 sm:pt-1">
              {linkedinUrl && (
                <a
                  href={linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-[#1b36b6] dark:hover:bg-[#4f75ff] border border-slate-200 dark:border-white/15 flex items-center justify-center transition-colors text-slate-600 dark:text-slate-300 hover:text-white"
                  title="LinkedIn"
                  aria-label={`${spec.name || spec.designation} LinkedIn`}
                >
                  <Linkedin className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                </a>
              )}
              {githubUrl && (
                <a
                  href={githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-[#1b36b6] dark:hover:bg-[#4f75ff] border border-slate-200 dark:border-white/15 flex items-center justify-center transition-colors text-slate-600 dark:text-slate-300 hover:text-white"
                  title="GitHub"
                  aria-label={`${spec.name || spec.designation} GitHub`}
                >
                  <Github className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                </a>
              )}
              {instagramUrl && (
                <a
                  href={instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-[#1b36b6] dark:hover:bg-[#4f75ff] border border-slate-200 dark:border-white/15 flex items-center justify-center transition-colors text-slate-600 dark:text-slate-300 hover:text-white"
                  title="Instagram"
                  aria-label={`${spec.name || spec.designation} Instagram`}
                >
                  <Instagram className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                </a>
              )}
              {email && (
                <a
                  href={`mailto:${email}`}
                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-[#1b36b6] dark:hover:bg-[#4f75ff] border border-slate-200 dark:border-white/15 flex items-center justify-center transition-colors text-slate-600 dark:text-slate-300 hover:text-white"
                  title="Email"
                  aria-label={`Email ${spec.name || spec.designation}`}
                >
                  <Mail className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-background min-h-screen py-8 sm:py-14">
      <div className="max-w-6xl mx-auto px-3 sm:px-6 text-center">
        {/* Page Header */}
        <header className="max-w-2xl mx-auto pb-8 sm:pb-10 border-b border-slate-200 dark:border-white/10 mb-12 sm:mb-16 text-center">
          <h1 className="text-3xl sm:text-5xl lg:text-[3.25rem] font-extrabold text-slate-950 dark:text-white tracking-tight leading-[1.1]">
            Our Team
          </h1>
          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 mt-3 mx-auto leading-relaxed">
            Meet the people behind the English Club and its activities at Guru Nanak Dev Engineering College, Ludhiana.
          </p>
        </header>

        {/* Faculty Mentors */}
        <section className="mb-12 sm:mb-16 flex flex-col items-center">
          <div className="mb-6 sm:mb-8 text-center max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-950 dark:text-white tracking-tight">
              Faculty Mentors
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
              Faculty advisors from the Department of Applied Sciences guiding the society.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-8 w-full max-w-[680px] mx-auto justify-items-center">
            {FACULTY_MENTORS.map((mentor) => (
              <div
                key={mentor.name}
                className="w-full max-w-[320px] rounded-xl sm:rounded-2xl bg-[#f7f8fa] dark:bg-[#0f1523] border border-slate-200/90 dark:border-white/10 p-4 sm:p-6 flex flex-col items-center text-center"
              >
                <div className="w-20 h-20 sm:w-32 sm:h-32 rounded-xl sm:rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 mb-3 sm:mb-4">
                  <motion.img
                    src={mentor.image}
                    alt={mentor.name}
                    className="w-full h-full object-cover"
                    style={{
                      originX: mentor.originX ?? 0.5,
                      originY: mentor.originY ?? 0.5,
                      scale: mentor.zoomScale ?? 1.0,
                    }}
                    loading="lazy"
                  />
                </div>

                <span className="inline-block px-2.5 py-0.5 sm:py-1 rounded-md text-[11px] sm:text-xs font-semibold bg-[#eef2ff] dark:bg-[#4f75ff]/15 text-[#1b36b6] dark:text-[#86a2ff] mb-2">
                  {mentor.role || "Faculty Mentor"}
                </span>

                <h3 className="text-base sm:text-xl font-bold text-slate-950 dark:text-white mb-3.5 sm:mb-4 leading-snug">
                  {mentor.name}
                </h3>

                {mentor.email && (
                  <LiquidMetalButton
                    href={`mailto:${mentor.email}`}
                    size="sm"
                    label="Contact Mentor"
                  >
                    <Mail className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                    <span className="hidden sm:inline">Contact Mentor</span>
                    <span className="sm:hidden">Email</span>
                    <ArrowUpRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-slate-400" />
                  </LiquidMetalButton>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* 1. Top Leadership — Convener */}
        <section className="mb-12 sm:mb-16 pt-10 sm:pt-12 border-t border-slate-200/80 dark:border-white/10 flex flex-col items-center">
          <div className="mb-6 sm:mb-8 text-center max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-950 dark:text-white tracking-tight">
              Convener
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
              Leading the vision, planning and overall direction of the English Club.
            </p>
          </div>

          <div className="w-full max-w-[220px] sm:max-w-[300px] mx-auto">
            <CoreMemberCard spec={CONVENER} tier="convener" />
          </div>
        </section>

        {/* 1b. Top Leadership — Co-Conveners */}
        <section className="mb-12 sm:mb-20 pt-10 sm:pt-12 border-t border-slate-200/80 dark:border-white/10 flex flex-col items-center">
          <div className="mb-6 sm:mb-8 text-center max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-950 dark:text-white tracking-tight">
              Co-Conveners
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
              Coordinating operations, outreach and society-wide initiatives.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-8 w-full max-w-[632px] mx-auto justify-items-center">
            {CO_CONVENERS.map((member) => (
              <div key={member.id} className="w-full max-w-[300px]">
                <CoreMemberCard spec={member} tier="co-convener" />
              </div>
            ))}
          </div>
        </section>

        {/* 2. Department Heads */}
        <section className="mb-12 sm:mb-20 pt-10 sm:pt-12 border-t border-slate-200/80 dark:border-white/10 flex flex-col items-center">
          <div className="mb-6 sm:mb-8 text-center max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-950 dark:text-white tracking-tight">
              Department Heads
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
              Driving creative, technical, documentation, discipline and event execution across teams.
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-8 w-full max-w-[960px] mx-auto justify-items-center">
            {DEPARTMENT_HEADS.map((head) => (
              <div key={head.id} className="w-full max-w-[300px]">
                <CoreMemberCard spec={head} tier="head" />
              </div>
            ))}
          </div>
        </section>

        {/* 3. Executive Members */}
        {(loadingMembers || executiveMembers.length > 0) && (
          <section className="pt-10 sm:pt-12 border-t border-slate-200/80 dark:border-white/10 flex flex-col items-center">
            <div className="mb-6 sm:mb-8 text-center max-w-xl">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-950 dark:text-white tracking-tight">
                Executive Members
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                Active organisers supporting club events, publications and campus community initiatives.
              </p>
            </div>

            {loadingMembers ? (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6 w-full max-w-[1040px] mx-auto justify-items-center">
                {[0, 1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className="w-full max-w-[260px] rounded-xl sm:rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111827]"
                  >
                    <div className="aspect-[4/5] bg-slate-200 dark:bg-white/10 animate-pulse" />
                    <div className="p-3 sm:p-4 space-y-2 flex flex-col items-center">
                      <div className="h-4 sm:h-5 w-24 sm:w-32 rounded bg-slate-200 dark:bg-white/10 animate-pulse" />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6 w-full max-w-[1040px] mx-auto justify-items-center">
                {executiveMembers.map((member) => (
                  <div
                    key={member.member_id}
                    className="w-full max-w-[260px]"
                  >
                    <CoreMemberCard
                      spec={{
                        id: member.member_id,
                        designation: "",
                        name: String(member.member_name ?? "").trim(),
                      }}
                      tier="executive"
                      directMember={member}
                    />
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
