import { useState, useEffect } from "react";
import { Link } from "react-router";
import { Search, Bell, User, LogOut, Settings as SettingsIcon, Moon, Sun, Menu, X } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useTheme } from "../ThemeProvider";
import { useAuth } from "../../context/AuthContext";
import { userService } from "../../../services/userService";
import { supabase } from "../../../lib/supabase";
import { useAdminSearch } from "../../context/AdminSearchContext";

interface AdminNavbarProps {
  onOpenMobileMenu?: () => void;
}

export function AdminNavbar({ onOpenMobileMenu }: AdminNavbarProps) {
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [adminName, setAdminName] = useState("Admin User");
  const [adminEmail, setAdminEmail] = useState("admin@englishclub.edu");
  const [adminProfilePic, setAdminProfilePic] = useState<string | null>(null);
  const { theme, toggleTheme } = useTheme();
  const { logout, userId, user } = useAuth();
  const { searchQuery, setSearchQuery, searchPlaceholder, clearSearch } = useAdminSearch();

  useEffect(() => {
    async function fetchAdminDetails() {
      let current = user;

      if (!current?.members && userId) {
        try {
          const userData = await userService.getUserById(userId);
          if (userData) {
            current = userData;
          }
        } catch (err: any) {
          console.error("Failed to fetch admin details:", err);
          if (err.message && err.message.includes("404")) {
            logout();
          }
        }
      }

      if (current) {
        if (current.members?.member_name) {
          setAdminName(current.members.member_name);
        } else if (current.user_name) {
          setAdminName(current.user_name);
        }

        if (current.members) {
          if (current.members.member_email) {
            setAdminEmail(current.members.member_email);
          }
          if (current.members.member_profile_picture_key) {
            setAdminProfilePic(current.members.member_profile_picture_key);
          }
        }
      }
    }
    fetchAdminDetails();
  }, [user, userId]);


  return (
    <header className="sticky top-0 z-30 bg-white/90 dark:bg-[#090d16]/85 backdrop-blur-md border-b border-slate-200 dark:border-white/10">
      <div className="px-4 sm:px-6 py-3.5">
        <div className="flex items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-3 flex-1 max-w-2xl">
            {onOpenMobileMenu && (
              <button
                onClick={onOpenMobileMenu}
                className="lg:hidden p-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-100/80 dark:bg-[#0f1523]/90 text-slate-700 dark:text-slate-200 hover:text-[#1b36b6] dark:hover:text-white transition-colors shrink-0"
                aria-label="Open Mobile Menu"
              >
                <Menu className="w-5 h-5" />
              </button>
            )}
            <Link to="/" className="lg:hidden flex items-center shrink-0">
              <img src="/images/logo-emblem.png" alt="English Club Logo" className="h-8 w-auto object-contain" />
            </Link>
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-[#f7f8fa] dark:bg-[#0f1523] text-slate-900 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-[#1b36b6] dark:focus:ring-[#4f75ff] focus:border-transparent transition-all text-sm outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={clearSearch}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white p-1 rounded-lg transition-colors"
                  aria-label="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={toggleTheme}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-100/80 dark:bg-[#0f1523]/90 text-slate-700 dark:text-slate-200 hover:text-[#1b36b6] dark:hover:text-white hover:border-[#1b36b6]/50 dark:hover:border-[#4f75ff]/60 flex items-center justify-center transition-colors cursor-pointer shrink-0"
              aria-label={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
              title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
            >
              {theme === "dark" ? (
                <Sun className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
              ) : (
                <Moon className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
              )}
            </button>

            <div className="relative">
              <button
                onClick={() => setIsProfileOpen(!isProfileOpen)}
                className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                <div className="w-9 h-9 rounded-full bg-[#1b36b6] dark:bg-[#4f75ff] flex items-center justify-center overflow-hidden border border-slate-200 dark:border-white/15 shrink-0">
                  {adminProfilePic ? (
                    <img 
                      src={supabase.storage.from('profile_pictures').getPublicUrl(adminProfilePic).data.publicUrl} 
                      className="w-full h-full object-cover" 
                    />
                  ) : (
                    <User className="w-4 h-4 text-white" />
                  )}
                </div>
                <div className="hidden md:block text-left">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white leading-tight">
                    {adminName}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {adminEmail}
                  </div>
                </div>
              </button>

              <AnimatePresence>
                {isProfileOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setIsProfileOpen(false)}
                    />
                    <motion.div
                      className="absolute right-0 top-full mt-2 w-56 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-white/10 shadow-xl z-50"
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                    >
                      <div className="p-2">
                        <Link
                          to="/admin/settings"
                          onClick={() => setIsProfileOpen(false)}
                          className="w-full flex items-center gap-3 px-3.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/[0.06] text-left transition-colors"
                        >
                          <SettingsIcon className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                          <span className="text-sm font-medium text-slate-700 dark:text-slate-200">Settings</span>
                        </Link>
                        <button
                          onClick={logout}
                          className="w-full flex items-center gap-3 px-3.5 py-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 text-left transition-colors cursor-pointer"
                        >
                          <LogOut className="w-4 h-4 text-red-600 dark:text-red-400" />
                          <span className="text-sm font-medium text-red-600 dark:text-red-400">Logout</span>
                        </button>
                      </div>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
