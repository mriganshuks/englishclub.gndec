import { useState } from "react";
import { Link, useLocation } from "react-router";
import {
  LayoutDashboard,
  Users,
  Calendar,
  ClipboardList,
  BookOpen,
  FileText,
  Settings,
  X,
  Menu,
  Trophy,
  ShieldCheck,
  UserCircle,
  Images
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useAuth } from "../../context/AuthContext";
import { LiquidMetalButton } from "../ui/liquid-metal-button";

interface AdminSidebarProps {
  isMobileOpen?: boolean;
  setIsMobileOpen?: (open: boolean) => void;
}

export function AdminSidebar({ isMobileOpen: propMobileOpen, setIsMobileOpen: propSetMobileOpen }: AdminSidebarProps) {
  const { user, canAccessPanel } = useAuth();
  const [internalMobileOpen, setInternalMobileOpen] = useState(false);
  const isMobileOpen = propMobileOpen !== undefined ? propMobileOpen : internalMobileOpen;
  const setIsMobileOpen = propSetMobileOpen || setInternalMobileOpen;
  const location = useLocation();

  const isInterviewee = user?.user_role === "INTERVIEWEE";

  const allMenuItems = [
    { path: "/admin", label: "Dashboard", icon: LayoutDashboard, panel: "dashboard" as const },
    { path: "/admin/members", label: "Members", icon: Users, panel: "members" as const },
    { path: "/admin/users", label: "User Accounts", icon: ShieldCheck, panel: "users" as const },
    { path: "/admin/events", label: "Events", icon: Calendar, panel: "events" as const },
    { path: "/admin/gallery", label: "Gallery", icon: Images, panel: "events" as const },
    { path: "/admin/registrations", label: "Registrations", icon: ClipboardList, panel: "registrations" as const },
    { path: "/admin/vote", label: "People's Choice", icon: Trophy, panel: "vote" as const },
    { path: "/admin/recruitments", label: "Recruitments", icon: UserCircle, panel: "recruitments" as const },
    { path: "/admin/submissions", label: "Submissions", icon: FileText, panel: "submissions" as const },
    { path: "/admin/settings", label: "Settings", icon: Settings, panel: "settings" as const },
  ];

  const menuItems = allMenuItems.filter((item) => {
    if (item.panel === "dashboard") {
      return !isInterviewee;
    }
    return canAccessPanel(item.panel);
  });

  const isActive = (path: string) => {
    if (path === "/admin") {
      return location.pathname === "/admin";
    }
    return location.pathname.startsWith(path);
  };

  return (
    <>

      <AnimatePresence>
        {isMobileOpen && (
          <motion.div
            className="lg:hidden fixed inset-0 bg-black/50 backdrop-blur-sm z-50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsMobileOpen(false)}
          />
        )}
      </AnimatePresence>

      <aside
        className={`fixed top-0 left-0 h-screen w-64 bg-white dark:bg-[#0f1523] border-r border-slate-200 dark:border-white/10 z-50 transition-transform lg:translate-x-0 ${isMobileOpen ? "translate-x-0" : "-translate-x-full"
          }`}
      >
        <div className="flex flex-col h-full">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-white/10 flex items-center justify-between">
            <Link to="/" className="flex items-center gap-2.5 group">
              <img
                src="/images/logo-emblem.png"
                alt="English Club Logo"
                className="h-9 w-auto object-contain shrink-0 transition-transform duration-200 group-hover:scale-[1.03]"
              />
              <div>
                <div className="font-[var(--font-display)] text-base font-bold tracking-tight text-slate-950 dark:text-white leading-tight">
                  English Club
                </div>
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Admin Panel
                </div>
              </div>
            </Link>
            <button
              onClick={() => setIsMobileOpen(false)}
              className="lg:hidden p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10"
            >
              <X className="w-5 h-5 text-slate-600 dark:text-slate-300" />
            </button>
          </div>

          <nav className="flex-1 p-3.5 space-y-1.5 overflow-y-auto custom-scrollbar">
            {menuItems.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setIsMobileOpen(false)}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${isActive(item.path)
                    ? "bg-[#1b36b6] dark:bg-[#4f75ff] text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] hover:text-slate-950 dark:hover:text-white"
                  }`}
              >
                <item.icon className="w-[18px] h-[18px] shrink-0" />
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="p-4 border-t border-slate-200 dark:border-white/10">
            <LiquidMetalButton
              to="/"
              size="sm"
              fullWidth
              label="Back to Website"
            >
              <span>Back to Website</span>
            </LiquidMetalButton>
          </div>
        </div>
      </aside>
    </>
  );
}
