import { useEffect } from "react";
import { useLocation } from "react-router";

const routeTitles: Record<string, string> = {
  "/": "English Club — GNDEC",
  "/events": "Events",
  "/register": "Event Registration",
  "/join": "Join the Club",
  "/gallery": "Gallery",
  "/team": "Leadership & Team",
  "/developers": "Engineering Team",
  "/articles": "Student Publications",
  "/submit": "Student Publications",
  "/submit-article": "Submit an Article",
  "/vote": "People's Choice Voting",
  "/recruitment-results": "Recruitment Results",
  "/results": "Recruitment Results",
  "/admin/login": "Admin Login",
  "/admin": "Admin Dashboard",
  "/admin/users": "Admin Users",
  "/admin/members": "Admin Members",
  "/admin/events": "Admin Events",
  "/admin/gallery": "Admin Gallery",
  "/admin/registrations": "Admin Registrations",
  "/admin/submissions": "Admin Submissions",
  "/admin/vote": "Admin Voting",
  "/admin/recruitments": "Admin Recruitments",
  "/admin/settings": "Admin Settings",
};

export function PageTitle() {
  const location = useLocation();

  useEffect(() => {
    const { pathname } = location;

    // Detail pages set their own specific document.title once data loads
    if (
      pathname.startsWith("/events/") ||
      pathname.startsWith("/articles/") ||
      pathname.startsWith("/gallery/")
    ) {
      return;
    }

    let title = routeTitles[pathname];

    if (!title) {
      if (pathname.startsWith("/admin/")) {
        title = "Admin";
      } else {
        const cleanName = pathname.slice(1).replace(/-/g, " ");
        title = cleanName
          ? cleanName.charAt(0).toUpperCase() + cleanName.slice(1)
          : "English Club — GNDEC";
      }
    }

    document.title = title === "English Club — GNDEC" ? title : `${title} | English Club`;
  }, [location]);

  return null;
}
