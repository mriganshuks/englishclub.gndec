import { useEffect } from "react";
import { Outlet, useLocation } from "react-router";
import { Toaster } from "sonner";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { PageTitle } from "./PageTitle";
import { useTheme } from "./ThemeProvider";

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}

export function Layout() {
  const { theme } = useTheme();

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground overflow-x-clip transition-colors">
      <ScrollToTop />
      <PageTitle />
      <Navbar />
      <main className="flex-1 w-full">
        <Outlet />
      </main>
      <Footer />
      <Toaster position="bottom-right" theme={theme} richColors />
    </div>
  );
}
