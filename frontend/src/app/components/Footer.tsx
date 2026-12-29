import { useTheme } from "./ThemeProvider";
import DoodleCrewFooter, {
  CrewMember,
  FooterColumn,
} from "./ui/doodle-crew-footer";

const ENGLISH_CLUB_CREW: CrewMember[] = [
  {
    kind: "yeti",
    letter: 0,
    seat: "front",
    offset: -0.28,
    name: "Bruno",
    says: "Stage fright? Not on our watch.",
  },
  {
    kind: "bird",
    letter: 2,
    seat: "top",
    offset: 0.02,
    name: "Pip",
    says: "Read the latest student essays!",
  },
  {
    kind: "mushroom",
    letter: 4,
    seat: "front",
    offset: 0.08,
    scale: 0.95,
    name: "Morel",
    says: "Debate prep starts soon.",
  },
  {
    kind: "kid",
    letter: 6,
    seat: "top",
    offset: 0,
    name: "Juno",
    says: "Best seat in the auditorium.",
  },
  {
    kind: "ghost",
    letter: 9,
    seat: "behind",
    offset: 0,
    name: "Boo",
    says: "Boo! …just proofreading your draft.",
  },
  {
    kind: "cat",
    letter: 11,
    seat: "front",
    offset: 0.36,
    flip: true,
    name: "Patch",
    says: "See you at the next open mic.",
  },
];

const ENGLISH_CLUB_COLUMNS: FooterColumn[] = [
  {
    title: "Society",
    links: [
      { label: "Home", href: "/" },
      { label: "Events", href: "/events" },
      { label: "Gallery", href: "/gallery" },
      { label: "Team", href: "/team" },
      { label: "Publications", href: "/articles" },
    ],
  },
  {
    title: "Participate",
    links: [
      { label: "Join the Club", href: "/join" },
      { label: "Event Registration", href: "/register" },
      { label: "Submit Your Own Article", href: "/submit-article" },
      { label: "People's Choice", href: "/vote" },
    ],
  },
  {
    title: "Institution",
    links: [
      { label: "GNDEC, Ludhiana", href: "https://gndec.ac.in/" },
      { label: "Applied Sciences Dept.", href: "https://appsc.gndec.ac.in/" },
      { label: "Engineering Team", href: "/developers" },
    ],
  },
  {
    title: "Social Links",
    links: [
      { label: "Instagram", href: "https://www.instagram.com/englishclub_gndec/" },
      { label: "LinkedIn", href: "https://in.linkedin.com/company/englishclubgndec" },
      { label: "WhatsApp Community", href: "https://chat.whatsapp.com/DVYzuZhA0mJKE8db3YLH8a" },
    ],
  },
];

export function Footer() {
  const { theme } = useTheme();
  const isLight = theme === "light";

  return (
    <div className="w-full border-t border-slate-200 dark:border-white/10">
      <DoodleCrewFooter
        wordmark="ENGLISH CLUB"
        brand="English Club · GNDEC"
        blurb="Building confident speakers, published student writers, and composed leaders at Guru Nanak Dev Engineering College, Ludhiana."
        tagline=""
        columns={ENGLISH_CLUB_COLUMNS}
        actions={[]}
        copyright={`© ${new Date().getFullYear()} English Club, GNDEC. Built by Genconians.`}
        legal={[]}
        socials={[]}
        crew={ENGLISH_CLUB_CREW}
        doodles={["star", "sparkle", "heart", "bolt", "plane", "spiral"]}
        preset={isLight ? "paper" : "auto"}
        palette={
          isLight
            ? { background: "#ffffff", ink: "#0b1220", accent: "#1b36b6" }
            : { background: "#090d16", ink: "#f8fafc", accent: "#4f75ff" }
        }
        fontFamily="'Bricolage Grotesque', 'Arial Black', sans-serif"
        serifFamily="'Manrope', system-ui, sans-serif"
        height="auto"
      />
    </div>
  );
}
