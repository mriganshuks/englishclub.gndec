import { useNavigate } from "react-router";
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
      { label: "WhatsApp Community (Coming Soon)" },
    ],
  },
];

export function Footer() {
  const navigate = useNavigate();

  return (
    <div className="w-full border-t border-white/10">
      <DoodleCrewFooter
        wordmark="ENGLISH CLUB"
        brand="English Club · GNDEC"
        blurb="Building confident speakers, published student writers, and composed leaders at Guru Nanak Dev Engineering College, Ludhiana."
        tagline="Where words build confidence, leadership, and community across campus."
        columns={ENGLISH_CLUB_COLUMNS}
        actions={[
          {
            label: "Submit Your Own Article",
            icon: "sparkle",
            variant: "outline",
            onClick: () => navigate("/submit-article"),
          },
          {
            label: "Join the Club",
            icon: "bolt",
            variant: "solid",
            onClick: () => navigate("/join"),
          },
        ]}
        copyright={`© ${new Date().getFullYear()} English Club, GNDEC. Built by Genconians.`}
        legal={[
          { label: "GNDEC", href: "https://gndec.ac.in/" },
          { label: "Applied Sciences", href: "https://appsc.gndec.ac.in/" },
          { label: "Developers", href: "/developers" },
        ]}
        socials={[
          { label: "Instagram", href: "https://www.instagram.com/englishclub_gndec/" },
          { label: "LinkedIn", href: "https://in.linkedin.com/company/englishclubgndec" },
          { label: "WhatsApp Community (Coming Soon)" },
        ]}
        crew={ENGLISH_CLUB_CREW}
        doodles={["star", "sparkle", "heart", "bolt", "plane", "spiral"]}
        preset="auto"
        palette={{ accent: "var(--primary)" }}
        fontFamily="'Bricolage Grotesque', 'Arial Black', sans-serif"
        serifFamily="'Manrope', system-ui, sans-serif"
        height="auto"
      />
    </div>
  );
}
