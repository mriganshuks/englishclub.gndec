import { useState, useEffect, useMemo } from "react";
import { motion } from "motion/react";
import { Users, Calendar, ClipboardList, TrendingUp, UserPlus, FileText, Loader2 } from "lucide-react";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { AnimatePresence } from "motion/react";
import { supabase } from "../../../lib/supabase";

import { useAuth } from "../../context/AuthContext";

import { userService } from "../../../services/userService";

import { useAdminSearch } from "../../context/AdminSearchContext";
import { AnimatedText } from "../../components/ui/animated-text";
import { GlowCard } from "../../components/ui/spotlight-card";

export function AdminDashboard() {
  const { userId } = useAuth();
  const { setSearchPlaceholder } = useAdminSearch();

  useEffect(() => {
    setSearchPlaceholder("Search admin dashboard...");
  }, [setSearchPlaceholder]);
  const [adminName, setAdminName] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [statsData, setStatsData] = useState({
    totalMembers: 0,
    totalEvents: 0,
    avgParticipants: 0,
    membersChange: "+0%",
    eventsChange: "+0%",
    participantsChange: "+0%",
  });
  const [engagementData, setEngagementData] = useState<{ name: string; users: number }[]>([]);

  useEffect(() => {
    async function fetchStats() {
      if (userId) {
        try {
          const userData = await userService.getUserById(userId);
          if (userData && userData.members?.member_name) {
            setAdminName(userData.members.member_name);
          } else if (userData && userData.user_name) {
            setAdminName(userData.user_name);
          }
        } catch (err) {
          console.error("Failed to fetch admin name:", err);
        }
      }

      const now = new Date();

      const firstDayOfYear = new Date(now.getFullYear(), 0, 1).toISOString();
      const firstDayOfLastYear = new Date(now.getFullYear() - 1, 0, 1).toISOString();
      const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
      const sixtyDaysAgo = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000).toISOString();

      // 1. Total Members & Year-over-Year Growth
      const { count: totalMembers } = await supabase.from("members").select("*", { count: "exact", head: true });
      const { count: membersThisYear } = await supabase.from("members").select("*", { count: "exact", head: true }).gte("created_at", firstDayOfYear);
      const { count: membersLastYear } = await supabase.from("members").select("*", { count: "exact", head: true }).gte("created_at", firstDayOfLastYear).lt("created_at", firstDayOfYear);
      
      const membersPct = membersLastYear && membersLastYear > 0 
        ? ((membersThisYear! / membersLastYear) * 100).toFixed(0) 
        : membersThisYear && membersThisYear > 0 ? "100" : "0";

      // 2. Total Events & Month-over-Month Growth
      const { count: totalEvents } = await supabase.from("events").select("*", { count: "exact", head: true });
      const { count: eventsThisMonth } = await supabase.from("events").select("*", { count: "exact", head: true }).gte("created_at", thirtyDaysAgo);
      const { count: eventsLastMonth } = await supabase.from("events").select("*", { count: "exact", head: true }).gte("created_at", sixtyDaysAgo).lt("created_at", thirtyDaysAgo);

      const eventsPct = eventsLastMonth && eventsLastMonth > 0
        ? (((eventsThisMonth! - eventsLastMonth) / eventsLastMonth) * 100).toFixed(0)
        : eventsThisMonth && eventsThisMonth > 0 ? "100" : "0";

      // 3. Avg Participants & Latest Event Growth
      const { data: participantsData } = await supabase.from("participants").select("registered_event");
      const totalParticipants = participantsData?.length || 0;
      const uniqueEventsWithParticipants = new Set(participantsData?.map(p => p.registered_event)).size || 1;
      const avg = totalParticipants / uniqueEventsWithParticipants;

      // Get latest 2 events to compare participation
      const { data: latestEvents } = await supabase
        .from("events")
        .select(`event_id, participants:participants(count)`)
        .order("created_at", { ascending: false })
        .limit(2);

      let participantsPct = "0";
      if (latestEvents && latestEvents.length >= 2) {
        const currentCount = latestEvents[0].participants[0]?.count || 0;
        const prevCount = latestEvents[1].participants[0]?.count || 0;
        if (prevCount > 0) {
          participantsPct = (((currentCount - prevCount) / prevCount) * 100).toFixed(0);
        } else if (currentCount > 0) {
          participantsPct = "100";
        }
      }

      // 4. Engagement Data for Chart
      const { data: eventsWithParticipants } = await supabase
        .from("events")
        .select(`event_name, participants:participants(count)`)
        .order("created_at", { ascending: false })
        .limit(7);

      if (eventsWithParticipants) {
        const chartData = eventsWithParticipants.map((event: any) => ({
          name: event.event_name.length > 10 ? event.event_name.substring(0, 10) + "..." : event.event_name,
          users: event.participants[0]?.count || 0
        })).reverse();
        setEngagementData(chartData);
      }

      setStatsData({
        totalMembers: totalMembers || 0,
        totalEvents: totalEvents || 0,
        avgParticipants: parseFloat(avg.toFixed(1)),
        membersChange: `${parseInt(membersPct) >= 0 ? "+" : ""}${membersPct}%`,
        eventsChange: `${parseInt(eventsPct) >= 0 ? "+" : ""}${eventsPct}%`,
        participantsChange: `${parseInt(participantsPct) >= 0 ? "+" : ""}${participantsPct}%`,
      });
      setIsLoading(false);
    }

    fetchStats();
  }, []);

  const stats = [
    { label: "Total Members", value: statsData.totalMembers.toString(), change: statsData.membersChange, icon: Users },
    { label: "Total Events", value: statsData.totalEvents.toString(), change: statsData.eventsChange, icon: Calendar },
    { label: "Avg Participants", value: statsData.avgParticipants.toString(), change: statsData.participantsChange, icon: ClipboardList },
  ];



  const eventData = [
    { name: "Jan", events: 3 },
    { name: "Feb", events: 5 },
    { name: "Mar", events: 4 },
    { name: "Apr", events: 6 },
    { name: "May", events: 5 },
    { name: "Jun", events: 7 },
  ];


  const container = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.1 }
    }
  };

  const item = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0 }
  };

  const typewriterContainer = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
    },
  };

  const typewriterChar = {
    hidden: { opacity: 0, display: "none" },
    visible: { opacity: 1, display: "inline-block" },
  };

  const welcomeText = `Welcome back, ${adminName} 👋`;

  const characterDelays = useMemo(() => {
    let currentDelay = 0;
    return Array.from(welcomeText).map((char) => {
      // Base typing speed (0.03s - 0.08s)
      const jitter = Math.random() * 0.05 + 0.03;
      
      // Add extra pause for punctuation or spaces
      let pause = 0;
      if (char === ",") pause = 0.4;
      else if (char === " ") pause = 0.15;
      
      currentDelay += jitter + pause;
      return currentDelay;
    });
  }, [welcomeText]);

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
      >
        <AnimatedText
          text={adminName ? `Welcome back, ${adminName}` : "Admin Dashboard"}
          as="h1"
          align="left"
          className="mb-3"
          textClassName="font-[var(--font-display)] text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-950 dark:text-white"
        />
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
          Here's what's happening with your English Club today.
        </p>
      </motion.div>

      <motion.div
        className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6"
        variants={container}
        initial="hidden"
        animate="show"
      >
        {stats.map((stat, index) => (
          <motion.div key={index} variants={item}>
            <GlowCard
              customSize
              glowColor="neutral"
              className="overflow-hidden p-6 h-full"
            >
              <div className="flex items-start justify-between mb-4 relative z-[1]">
                <div className="p-3 rounded-xl bg-[#eef2ff] dark:bg-[#4f75ff]/15 text-[#1b36b6] dark:text-[#86a2ff]">
                  <stat.icon className="w-5 h-5" />
                </div>
              </div>
              <div className="font-[var(--font-display)] text-3xl sm:text-4xl font-extrabold tabular-nums text-slate-950 dark:text-white mb-1 relative z-[1]">
                {stat.value}
              </div>
              <div className="text-sm font-medium text-slate-600 dark:text-slate-400 relative z-[1]">
                {stat.label}
              </div>
            </GlowCard>
          </motion.div>
        ))}
      </motion.div>

      <div className="grid grid-cols-1 gap-6">
        <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-white/10 p-6 min-h-[450px] flex flex-col shadow-xs dark:shadow-none">
          <AnimatedText
            text="Event Engagement"
            as="h2"
            align="left"
            className="mb-7"
            underlineHeight="h-[2px]"
            textClassName="font-[var(--font-display)] text-xl sm:text-2xl font-extrabold tracking-tight text-slate-950 dark:text-white"
          />
          <div className="flex-1 flex items-center justify-center relative">
            <AnimatePresence mode="wait">
              {isLoading ? (
                <motion.div
                  key="loader"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex flex-col items-center gap-4"
                >
                  <div className="relative">
                    <motion.div
                      animate={{ rotate: 360 }}
                      transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                      className="w-16 h-16 rounded-full border-4 border-[#4f75ff]/20 border-t-[#1b36b6] dark:border-t-[#4f75ff]"
                    />
                    <Loader2 className="w-8 h-8 text-[#1b36b6] dark:text-[#4f75ff] absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-spin" />
                  </div>
                  <p className="text-slate-500 dark:text-slate-400 text-sm animate-pulse">
                    Gathering engagement insights...
                  </p>
                </motion.div>
              ) : (
                <motion.div
                  key="chart"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.6 }}
                  className="w-full h-full"
                >
                  <ResponsiveContainer width="100%" height={350}>
                    <LineChart data={engagementData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#64748b" opacity={0.15} />
                      <XAxis dataKey="name" stroke="#94a3b8" style={{ fontSize: '12px' }} />
                      <YAxis stroke="#94a3b8" style={{ fontSize: '12px' }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0f1523',
                          border: '1px solid rgba(255,255,255,0.12)',
                          borderRadius: '12px',
                          color: '#fff',
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="users"
                        stroke="#4f75ff"
                        strokeWidth={3}
                        dot={{ fill: '#4f75ff', r: 5, strokeWidth: 2, stroke: '#fff' }}
                        activeDot={{ r: 7, strokeWidth: 0, fill: '#1b36b6' }}
                        isAnimationActive={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      <motion.div
        className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-white/10 p-6 shadow-xs dark:shadow-none"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.2 }}
      >
        <AnimatedText
          text="Recent Activity"
          as="h2"
          align="left"
          className="mb-7"
          underlineHeight="h-[2px]"
          textClassName="font-[var(--font-display)] text-xl sm:text-2xl font-extrabold tracking-tight text-slate-950 dark:text-white"
        />
        <div className="relative overflow-hidden rounded-xl bg-[#f7f8fa] dark:bg-[#0f1523] p-12 flex flex-col items-center justify-center text-center border border-dashed border-slate-300 dark:border-white/15">
          <div className="w-16 h-16 bg-[#eef2ff] dark:bg-[#4f75ff]/15 rounded-2xl flex items-center justify-center mb-5">
            <TrendingUp className="w-7 h-7 text-[#1b36b6] dark:text-[#86a2ff]" />
          </div>

          <h3 className="text-xl font-bold text-slate-950 dark:text-white mb-2">
            Real-time Activity Feed
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-sm">
            We're currently building a live synchronization system to track every club activity as it happens.
          </p>

          <div className="mt-6 flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#eef2ff] dark:bg-[#4f75ff]/15 text-[#1b36b6] dark:text-[#86a2ff] text-xs font-bold uppercase tracking-wider">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#4f75ff] opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#1b36b6] dark:bg-[#4f75ff]"></span>
            </span>
            Coming Soon
          </div>
        </div>
      </motion.div>
    </div>
  );
}
