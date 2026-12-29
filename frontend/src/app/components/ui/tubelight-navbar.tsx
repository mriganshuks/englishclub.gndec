import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Link, useLocation } from "react-router";
import { LucideIcon } from "lucide-react";
import { cn } from "./utils";

export interface TubelightNavItem {
  name: string;
  url: string;
  icon: LucideIcon;
  matchPrefixes?: string[];
}

interface NavBarProps {
  items: TubelightNavItem[];
  className?: string;
}

export function NavBar({ items, className }: NavBarProps) {
  const location = useLocation();

  const resolveActiveTab = (pathname: string) => {
    const matched = items.find((item) => {
      if (item.url === "/") return pathname === "/";
      if (pathname === item.url || pathname.startsWith(`${item.url}/`)) return true;
      return item.matchPrefixes?.some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
      );
    });
    return matched?.name || items[0]?.name || "";
  };

  const [activeTab, setActiveTab] = useState(() => resolveActiveTab(location.pathname));

  useEffect(() => {
    setActiveTab(resolveActiveTab(location.pathname));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, items]);

  return (
    <div className={cn("w-full lg:w-auto flex justify-center", className)}>
      <div className="w-full sm:w-auto inline-flex max-w-full items-center justify-between sm:justify-center gap-0.5 sm:gap-1 bg-slate-100/90 dark:bg-[#0f1523]/95 border border-slate-200 dark:border-white/10 backdrop-blur-lg py-1 px-1 rounded-2xl sm:rounded-full shadow-sm dark:shadow-md dark:shadow-black/25">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.name;

          return (
            <Link
              key={item.name}
              to={item.url}
              onClick={() => setActiveTab(item.name)}
              aria-label={item.name}
              className={cn(
                "relative cursor-pointer flex-1 sm:flex-none flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 rounded-xl sm:rounded-full transition-colors whitespace-nowrap",
                "text-[10px] sm:text-sm font-semibold px-1.5 sm:px-4 xl:px-5 py-1.5 sm:py-2",
                "text-slate-600 dark:text-slate-300 hover:text-[#1b36b6] dark:hover:text-[#6b8cff]",
                isActive && "bg-white dark:bg-white/10 text-[#1b36b6] dark:text-[#6b8cff] shadow-xs dark:shadow-none"
              )}
            >
              <Icon className="w-3.5 h-3.5 sm:hidden shrink-0" strokeWidth={2.2} />
              <span className="leading-none sm:leading-normal">{item.name}</span>
              {isActive && (
                <motion.div
                  layoutId="lamp"
                  className="absolute inset-0 w-full bg-[#1b36b6]/5 dark:bg-[#4f75ff]/10 rounded-xl sm:rounded-full -z-10"
                  initial={false}
                  transition={{
                    type: "spring",
                    stiffness: 300,
                    damping: 30,
                  }}
                >
                  <div className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-6 sm:w-8 h-0.5 sm:h-1 bg-[#1b36b6] dark:bg-[#4f75ff] rounded-t-full">
                    <div className="absolute w-9 h-3.5 bg-[#1b36b6]/20 dark:bg-[#4f75ff]/25 rounded-full blur-md -top-1.5 -left-1.5" />
                    <div className="absolute w-5 h-3.5 bg-[#1b36b6]/20 dark:bg-[#4f75ff]/25 rounded-full blur-sm -top-1 left-0.5" />
                  </div>
                </motion.div>
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
