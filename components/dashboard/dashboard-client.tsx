"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import {
  Target,
  Flame,
  CalendarDays,
  Trophy,
  BookOpen,
  Check,
  ArrowRight,
  Clock,
  Sparkles,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ConsistencyChart } from "./consistency-chart";
import { DashboardFinanceSection } from "./dashboard-finance-section";
import { formatScheduleDays } from "@/lib/productivity/streaks";
import { cn } from "@/lib/utils";
import type {
  DailyCompletionTrendPoint,
  GoalDTO,
  HabitDTO,
  JournalEntryDTO,
  ScheduleItemDTO,
} from "@/types/productivity";
import type { DashboardFinanceSummaryDTO } from "@/types/money";

interface DashboardClientProps {
  userName: string;
  todayStr: string;
  todayDisplay: string;
  timezone: string;
  initialHabits: HabitDTO[];
  initialSchedule: ScheduleItemDTO[];
  initialGoals: GoalDTO[];
  todayJournal: JournalEntryDTO | null;
  trend7d: DailyCompletionTrendPoint[];
  financeSummary?: DashboardFinanceSummaryDTO | null;
  financeSlot?: React.ReactNode;
}

export function DashboardClient({
  userName,
  todayStr,
  todayDisplay,
  timezone,
  initialHabits,
  initialSchedule,
  initialGoals,
  todayJournal,
  trend7d,
  financeSummary = null,
  financeSlot,
}: DashboardClientProps) {
  const router = useRouter();
  const [habits, setHabits] = useState<HabitDTO[]>(initialHabits);
  const [schedule, setSchedule] = useState<ScheduleItemDTO[]>(initialSchedule);
  const [busyHabitId, setBusyHabitId] = useState<string | null>(null);
  const [busyScheduleId, setBusyScheduleId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const scheduledToday = habits.filter((h) => !h.isPaused && h.isScheduledToday);
  const completedTodayCount = scheduledToday.filter(
    (h) => h.stats.completedToday
  ).length;
  const bestStreak = habits.reduce(
    (max, h) => Math.max(max, h.stats.currentStreak),
    0
  );
  const scheduleDoneCount = schedule.filter((s) => s.isCompleted).length;
  const activeGoals = initialGoals.filter((g) => g.status === "IN_PROGRESS");

  async function handleToggleHabit(habit: HabitDTO) {
    setErrorMsg(null);
    setBusyHabitId(habit.id);
    const nextDone = !habit.stats.completedToday;

    // Optimistic update
    setHabits((prev) =>
      prev.map((h) =>
        h.id === habit.id
          ? {
              ...h,
              stats: {
                ...h.stats,
                completedToday: nextDone,
                currentStreak: nextDone
                  ? h.stats.currentStreak + 1
                  : Math.max(0, h.stats.currentStreak - 1),
              },
            }
          : h
      )
    );

    try {
      const res = await fetch(`/api/habits/${habit.id}/complete`, {
        method: nextDone ? "POST" : "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: todayStr }),
      });

      if (!res.ok) {
        throw new Error("Failed to update habit");
      }

      const data = (await res.json()) as { habit?: HabitDTO };
      if (data.habit) {
        setHabits((prev) =>
          prev.map((h) => (h.id === habit.id ? { ...h, stats: data.habit!.stats } : h))
        );
      }
      router.refresh();
    } catch {
      // Rollback
      setHabits((prev) => prev.map((h) => (h.id === habit.id ? habit : h)));
      setErrorMsg("Could not update habit check-in. Please try again.");
    } finally {
      setBusyHabitId(null);
    }
  }

  async function handleToggleSchedule(item: ScheduleItemDTO) {
    setErrorMsg(null);
    setBusyScheduleId(item.id);
    const nextDone = !item.isCompleted;

    setSchedule((prev) =>
      prev.map((s) =>
        s.id === item.id ? { ...s, isCompleted: nextDone } : s
      )
    );

    try {
      const res = await fetch(`/api/schedule/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isCompleted: nextDone }),
      });
      if (!res.ok) throw new Error("Failed to update schedule item");
      router.refresh();
    } catch {
      setSchedule((prev) => prev.map((s) => (s.id === item.id ? item : s)));
      setErrorMsg("Could not update schedule item. Please try again.");
    } finally {
      setBusyScheduleId(null);
    }
  }

  function formatLocalTime(iso: string): string {
    return format(toZonedTime(new Date(iso), timezone), "h:mm a");
  }

  const habitPct =
    scheduledToday.length === 0
      ? 0
      : Math.round((completedTodayCount / scheduledToday.length) * 100);

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[#4A5568]">
            {todayDisplay}
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[#E2E8F0]">
            Welcome back, {userName}
          </h1>
          <p className="mt-0.5 text-sm text-[#A0ADB8]">
            {scheduledToday.length > 0
              ? `${completedTodayCount} of ${scheduledToday.length} scheduled habits completed today (${habitPct}%).`
              : "No habits scheduled today. Create one to start building consistency."}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm" variant="outline">
            <Link href="/habits">Manage Habits</Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/journal">
              <BookOpen className="h-4 w-4" />
              {todayJournal ? "Today's Journal" : "Write Journal"}
            </Link>
          </Button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-2.5 text-sm text-[#EF4444]">
          {errorMsg}
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs sm:text-sm font-medium text-[#A0ADB8]">
              Habits Today
            </CardTitle>
            <div className="rounded-lg bg-[#29D5F2]/10 p-2">
              <Target className="h-4 w-4 text-[#29D5F2]" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-[#E2E8F0]">
              {completedTodayCount} / {scheduledToday.length}
            </div>
            <Progress value={habitPct} className="mt-2 h-1.5" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs sm:text-sm font-medium text-[#A0ADB8]">
              Best Streak
            </CardTitle>
            <div className="rounded-lg bg-[#37D99A]/10 p-2">
              <Flame className="h-4 w-4 text-[#37D99A]" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-[#E2E8F0]">
              {bestStreak} {bestStreak === 1 ? "day" : "days"}
            </div>
            <p className="mt-1 text-xs text-[#4A5568]">active streak leader</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs sm:text-sm font-medium text-[#A0ADB8]">
              Today&apos;s Schedule
            </CardTitle>
            <div className="rounded-lg bg-[#367CF7]/10 p-2">
              <CalendarDays className="h-4 w-4 text-[#367CF7]" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-[#E2E8F0]">
              {scheduleDoneCount} / {schedule.length}
            </div>
            <p className="mt-1 text-xs text-[#4A5568]">tasks completed</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs sm:text-sm font-medium text-[#A0ADB8]">
              Active Goals
            </CardTitle>
            <div className="rounded-lg bg-[#F5A623]/10 p-2">
              <Trophy className="h-4 w-4 text-[#F5A623]" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-[#E2E8F0]">
              {activeGoals.length}
            </div>
            <p className="mt-1 text-xs text-[#4A5568]">goals in progress</p>
          </CardContent>
        </Card>
      </div>

      {/* Main Grid: Today's Habits + 7-Day Consistency Chart */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Today's Habits checklist */}
        <Card className="min-w-0 lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-base">Today&apos;s Habits</CardTitle>
              <p className="text-xs text-[#4A5568]">
                Tap to log completion for {todayStr}
              </p>
            </div>
            <Link
              href="/habits"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#29D5F2] hover:underline"
            >
              All habits <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {habits.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#1E2630] p-6 text-center">
                <p className="text-sm text-[#A0ADB8]">No active habits yet.</p>
                <Button asChild size="sm" className="mt-3">
                  <Link href="/habits">Create First Habit</Link>
                </Button>
              </div>
            ) : (
              habits.map((habit) => {
                const done = habit.stats.completedToday;
                const color = habit.color ?? "#29D5F2";
                return (
                  <div
                    key={habit.id}
                    className={cn(
                      "flex items-center gap-3 rounded-lg border p-3 transition-colors",
                      done
                        ? "border-[#37D99A]/30 bg-[#37D99A]/5"
                        : "border-[#1E2630] bg-[#11151B]"
                    )}
                  >
                    <button
                      type="button"
                      disabled={busyHabitId === habit.id}
                      onClick={() => handleToggleHabit(habit)}
                      aria-label={`Toggle ${habit.name}`}
                      className={cn(
                        "flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-all",
                        done
                          ? "border-[#37D99A] bg-[#37D99A] text-[#080A0D]"
                          : "border-[#4A5568] hover:border-[#29D5F2]"
                      )}
                    >
                      {done && <Check className="h-4 w-4 stroke-[3]" />}
                    </button>

                    <Link
                      href={`/habits/${habit.id}`}
                      className="min-w-0 flex-1"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: color }}
                        />
                        <p
                          className={cn(
                            "truncate text-sm font-medium",
                            done
                              ? "text-[#A0ADB8] line-through"
                              : "text-[#E2E8F0]"
                          )}
                        >
                          {habit.name}
                        </p>
                      </div>
                      <p className="mt-0.5 text-xs text-[#4A5568]">
                        {formatScheduleDays(habit.scheduleDays)}
                        {!habit.isScheduledToday && " • Optional today"}
                      </p>
                    </Link>

                    <Badge
                      variant={
                        habit.stats.currentStreak > 0 ? "success" : "secondary"
                      }
                      className="shrink-0"
                    >
                      🔥 {habit.stats.currentStreak}d
                    </Badge>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        {/* 7-Day Consistency Chart */}
        <Card className="min-w-0 lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-base">7-Day Consistency</CardTitle>
              <p className="text-xs text-[#4A5568]">
                Daily scheduled habit completion rate
              </p>
            </div>
            <Link
              href="/analytics"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#29D5F2] hover:underline"
            >
              Deep analytics <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent>
            <ConsistencyChart data={trend7d} height={240} />
          </CardContent>
        </Card>
      </div>

      {/* Bottom Grid: Today's Schedule + Active Goals + Today's Journal */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Today's Schedule */}
        <Card className="min-w-0">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base">Today&apos;s Schedule</CardTitle>
            <Link
              href="/schedule"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#29D5F2] hover:underline"
            >
              Open <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {schedule.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#4A5568]">
                No blocks scheduled for today.
              </p>
            ) : (
              schedule.slice(0, 5).map((item) => (
                <div
                  key={item.id}
                  className="flex items-start gap-3 rounded-lg border border-[#1E2630] bg-[#11151B] p-3"
                >
                  <button
                    type="button"
                    disabled={busyScheduleId === item.id}
                    onClick={() => handleToggleSchedule(item)}
                    aria-label={`Toggle ${item.title}`}
                    className={cn(
                      "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors",
                      item.isCompleted
                        ? "border-[#29D5F2] bg-[#29D5F2] text-[#080A0D]"
                        : "border-[#4A5568] hover:border-[#29D5F2]"
                    )}
                  >
                    {item.isCompleted && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        "truncate text-sm font-medium",
                        item.isCompleted
                          ? "text-[#4A5568] line-through"
                          : "text-[#E2E8F0]"
                      )}
                    >
                      {item.title}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-[#4A5568]">
                      <Clock className="h-3 w-3" />
                      {formatLocalTime(item.startTime)}
                      {item.endTime ? ` – ${formatLocalTime(item.endTime)}` : ""}
                    </p>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Active Goals */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base">Active Goals</CardTitle>
            <Link
              href="/goals"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#29D5F2] hover:underline"
            >
              All goals <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {activeGoals.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#4A5568]">
                No active goals right now.
              </p>
            ) : (
              activeGoals.slice(0, 4).map((goal) => (
                <div
                  key={goal.id}
                  className="rounded-lg border border-[#1E2630] bg-[#11151B] p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium text-[#E2E8F0] line-clamp-1">
                      {goal.title}
                    </p>
                    <Badge variant="outline" className="shrink-0 text-[10px]">
                      {goal.type}
                    </Badge>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs text-[#4A5568]">
                    <span>
                      {goal.habits.length}{" "}
                      {goal.habits.length === 1 ? "linked habit" : "linked habits"}
                    </span>
                    <span className="text-[#29D5F2]">{goal.consistencyRate}%</span>
                  </div>
                  <Progress value={goal.consistencyRate} className="mt-1.5 h-1.5" />
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Today's Journal */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base">Daily Journal</CardTitle>
            <Link
              href="/journal"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#29D5F2] hover:underline"
            >
              Open <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent>
            {todayJournal ? (
              <div className="space-y-3 rounded-lg border border-[#1E2630] bg-[#11151B] p-4">
                <div className="flex items-center justify-between">
                  {todayJournal.mood && (
                    <Badge variant="default" className="gap-1">
                      <Sparkles className="h-3 w-3" />
                      {todayJournal.mood}
                    </Badge>
                  )}
                  <span className="text-xs text-[#4A5568]">
                    {todayJournal.wordCount} words
                  </span>
                </div>
                <p className="text-sm text-[#A0ADB8] line-clamp-4">
                  {todayJournal.content}
                </p>
                <Button asChild size="sm" variant="outline" className="w-full">
                  <Link href={`/journal/${todayJournal.id}`}>
                    Edit Today&apos;s Entry
                  </Link>
                </Button>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[#1E2630] p-6 text-center">
                <BookOpen className="h-8 w-8 text-[#4A5568]" />
                <p className="mt-2 text-sm font-medium text-[#E2E8F0]">
                  Capture today&apos;s reflection
                </p>
                <p className="mt-1 text-xs text-[#4A5568]">
                  You haven&apos;t logged a journal entry for today yet.
                </p>
                <Button asChild size="sm" className="mt-4">
                  <Link href="/journal?compose=today">Write Entry</Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Optional Money Tracker Summary (streamed via Suspense when enabled) */}
      {financeSlot !== undefined ? (
        financeSlot
      ) : (
        <DashboardFinanceSection financeSummary={financeSummary} />
      )}
    </div>
  );
}
