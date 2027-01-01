import { useState, useEffect } from "react";
import { useNavigate, useLocation, Link } from "react-router";
import { useAuth } from "../../context/AuthContext";
import { motion } from "motion/react";
import { LogIn, User, Lock, AlertCircle, Loader2, Eye, EyeOff, Sun, Moon, ArrowLeft } from "lucide-react";
import { userService } from "../../../services/userService";
import { setSessionTokens } from "../../../lib/apiClient";
import { PageTitle } from "../../components/PageTitle";
import { useTheme } from "../../components/ThemeProvider";
import { AnimatedText } from "../../components/ui/animated-text";
import { LiquidMetalButton } from "../../components/ui/liquid-metal-button";

export function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const { login, isAuthenticated } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  // If already authenticated, redirect automatically
  useEffect(() => {
    if (isAuthenticated) {
      const from = (location.state as any)?.from?.pathname || "/admin";
      navigate(from, { replace: true });
    }
  }, [isAuthenticated, navigate, location]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      const data = await userService.login({ username, password });
      
      if (data.token || data.refreshToken) {
        setSessionTokens(data.token, data.refreshToken);
      }

      login(data.user);
      
      // Redirect to original destination or dashboard
      const from = (location.state as any)?.from?.pathname || "/admin";
      navigate(from, { replace: true });
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred. Please try again.");
      console.error("Login error:", err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f7f8fa] dark:bg-[#090d16] text-slate-950 dark:text-white flex flex-col items-center justify-center p-6 relative transition-colors">
      <PageTitle />

      <div className="fixed top-4 inset-x-4 sm:top-6 sm:inset-x-6 flex items-center justify-between pointer-events-none">
        <Link
          to="/"
          className="pointer-events-auto inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-white/90 dark:bg-[#0f1523]/90 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:text-[#1b36b6] dark:hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Website</span>
        </Link>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
          className="pointer-events-auto w-10 h-10 rounded-xl border border-slate-200 dark:border-white/15 bg-white/90 dark:bg-[#0f1523]/90 text-slate-700 dark:text-slate-200 hover:text-[#1b36b6] dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer"
        >
          {theme === "dark" ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
        </button>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="max-w-md w-full"
      >
        <div className="bg-white dark:bg-[#111827] rounded-2xl shadow-sm dark:shadow-none border border-slate-200 dark:border-white/10 p-8 sm:p-9">
          <div className="flex flex-col items-center mb-8 text-center">
            <img
              src="/images/logo-emblem.png"
              alt="English Club Logo"
              className="h-14 w-auto object-contain mb-4"
            />
            <AnimatedText
              text="Admin Login"
              as="h1"
              align="center"
              className="mb-3"
              textClassName="font-[var(--font-display)] text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white"
            />
            <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
              Sign in with your English Club admin credentials
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5 ml-0.5">
                Username
              </label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  maxLength={64}
                  autoComplete="username"
                  className="w-full pl-11 pr-4 py-3 rounded-xl border border-slate-200 dark:border-white/15 bg-[#f7f8fa] dark:bg-[#0f1523] text-slate-950 dark:text-white focus:ring-2 focus:ring-[#1b36b6] dark:focus:ring-[#4f75ff] focus:border-transparent transition-all outline-none"
                  placeholder="admin_user"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5 ml-0.5">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  maxLength={128}
                  autoComplete="current-password"
                  className="w-full pl-11 pr-12 py-3 rounded-xl border border-slate-200 dark:border-white/15 bg-[#f7f8fa] dark:bg-[#0f1523] text-slate-950 dark:text-white focus:ring-2 focus:ring-[#1b36b6] dark:focus:ring-[#4f75ff] focus:border-transparent transition-all outline-none"
                  placeholder="••••••••"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                className="flex items-center gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 text-sm"
              >
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </motion.div>
            )}

            <div className="pt-1">
              <LiquidMetalButton
                type="submit"
                disabled={isLoading}
                fullWidth
                size="lg"
                label="Sign In"
              >
                {isLoading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    <LogIn className="w-4 h-4" />
                    <span>Sign In</span>
                  </>
                )}
              </LiquidMetalButton>
            </div>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
