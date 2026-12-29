import { useState } from "react";
import { Outlet, useLocation, Navigate } from "react-router";
import { AdminSidebar } from "./AdminSidebar";
import { AdminNavbar } from "./AdminNavbar";
import { PageTitle } from "../PageTitle";
import { useAuth } from "../../context/AuthContext";
import { AdminSearchProvider } from "../../context/AdminSearchContext";

export function AdminLayout() {
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const { user, canAccessPanel } = useAuth();
  const location = useLocation();

  if (user?.user_role === "INTERVIEWEE") {
    const allowedPaths = ["/admin/recruitments", "/admin/settings"];
    const isAllowed = allowedPaths.some(path => location.pathname === path || location.pathname.startsWith(`${path}/`));
    if (!isAllowed) {
      return <Navigate to="/admin/recruitments" replace />;
    }
  } else if (user) {
    const path = location.pathname;
    // Granular route protection
    if (path.startsWith("/admin/users") && !canAccessPanel("users")) {
      return <Navigate to="/admin" replace />;
    }
    if (path.startsWith("/admin/members") && !canAccessPanel("members")) {
      return <Navigate to="/admin" replace />;
    }
    if ((path.startsWith("/admin/events") || path.startsWith("/admin/gallery")) && !canAccessPanel("events")) {
      return <Navigate to="/admin" replace />;
    }
    if (path.startsWith("/admin/registrations") && !canAccessPanel("registrations")) {
      return <Navigate to="/admin" replace />;
    }
    if (path.startsWith("/admin/submissions") && !canAccessPanel("submissions")) {
      return <Navigate to="/admin" replace />;
    }
    if (path.startsWith("/admin/recruitments") && !canAccessPanel("recruitments")) {
      return <Navigate to="/admin" replace />;
    }
    if (path.startsWith("/admin/vote") && !canAccessPanel("vote")) {
      return <Navigate to="/admin" replace />;
    }
  }

  return (
    <AdminSearchProvider>
      <div className="admin-shell min-h-screen bg-[#f7f8fa] dark:bg-[#090d16] text-slate-950 dark:text-white transition-colors">
        <PageTitle />
        <AdminSidebar isMobileOpen={isMobileOpen} setIsMobileOpen={setIsMobileOpen} />
        <div className="lg:pl-64">
          <AdminNavbar onOpenMobileMenu={() => setIsMobileOpen(true)} />
          <main className="p-4 sm:p-6 lg:p-8 max-w-[1600px] mx-auto">
            <Outlet />
          </main>
        </div>
      </div>
    </AdminSearchProvider>
  );
}
