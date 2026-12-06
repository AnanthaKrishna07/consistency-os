/**
 * CONSISTENCY OS — Productivity Analytics Service
 */

import { db } from "@/lib/db";
import { format } from "date-fns";
import {
  getLocalTodayStr,
  listDateStrRange,
  localDateRangeToUtc,
  parseLocalDateStr,
  shiftDateStr,
  storageDateToLocalDateStr,
} from "@/lib/productivity/dates";
import {
  calculateHabitStreaks,
  isHabitPausedOnDateStr,
  isHabitScheduledOnDateStr,
  normalizePausedRanges,
} from "@/lib/productivity/streaks";
import { DEFAULT_HABIT_COLOR } from "@/lib/productivity/habit-colors";
import type {
  DailyCompletionTrendPoint,
  HabitAnalyticsRow,
  MoodCount,
  ProductivityAnalyticsDTO,
} from "@/types/productivity";

/**
 * Compute comprehensive productivity analytics over the last `days` calendar days
 * ending today in the user's configured timezone.
 */
export async function getProductivityAnalytics(
  userId: string,
  timezone: string,
  days = 30
): Promise<ProductivityAnalyticsDTO> {
  const clampedDays = Math.max(7, Math.min(days, 90));
  const todayStr = getLocalTodayStr(timezone);
  const startStr = shiftDateStr(todayStr, -(clampedDays - 1));
  const dateRange = listDateStrRange(startStr, todayStr);
  const { utcFrom, utcTo } = localDateRangeToUtc(startStr, todayStr, timezone);

  const [habits, scheduleItems, journalEntries, goals] = await Promise.all([
    db.habit.findMany({
      where: { userId, isActive: true },
      include: {
        schedules: { select: { dayOfWeek: true } },
        completions: { select: { completedOn: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
    db.scheduleItem.findMany({
      where: {
        userId,
        date: { gte: utcFrom, lte: utcTo },
      },
      select: { isCompleted: true },
    }),
    db.journalEntry.findMany({
      where: {
        userId,
        date: { gte: utcFrom, lte: utcTo },
      },
      select: { mood: true },
    }),
    db.goal.findMany({
      where: { userId },
      select: { status: true },
    }),
  ]);

  // Precompute per-habit date sets and streaks
  const habitData = habits.map((habit) => {
    const scheduleDays = habit.schedules.map((s) => s.dayOfWeek);
    const pausedRanges = normalizePausedRanges(habit.pausedRanges);
    const completedDateStrs = habit.completions.map((c) =>
      storageDateToLocalDateStr(c.completedOn, timezone)
    );
    const completedSet = new Set(completedDateStrs);
    const stats = calculateHabitStreaks({
      scheduleDays,
      completedDateStrs,
      todayStr,
      pausedRanges,
      isPaused: habit.isPaused,
    });
    return {
      id: habit.id,
      name: habit.name,
      color: habit.color ?? DEFAULT_HABIT_COLOR,
      scheduleDays,
      pausedRanges,
      isPaused: habit.isPaused,
      completedSet,
      stats,
    };
  });

  // Daily trend
  let totalScheduledInPeriod = 0;
  let totalCompletedInPeriod = 0;

  const dailyTrend: DailyCompletionTrendPoint[] = dateRange.map((dayStr) => {
    let scheduled = 0;
    let completed = 0;

    for (const h of habitData) {
      const paused = isHabitPausedOnDateStr(
        dayStr,
        h.pausedRanges,
        h.isPaused,
        todayStr
      );
      if (isHabitScheduledOnDateStr(h.scheduleDays, dayStr) && !paused) {
        scheduled++;
        if (h.completedSet.has(dayStr)) {
          completed++;
        }
      }
    }

    totalScheduledInPeriod += scheduled;
    totalCompletedInPeriod += completed;

    return {
      date: dayStr,
      label: format(parseLocalDateStr(dayStr), "MMM d"),
      completed,
      scheduled,
      rate: scheduled === 0 ? 0 : Math.round((completed / scheduled) * 100),
    };
  });

  // Per-habit breakdown for the selected period
  const habitBreakdown: HabitAnalyticsRow[] = habitData
    .map((h) => {
      let scheduledDaysCount = 0;
      let completedDaysCount = 0;
      for (const dayStr of dateRange) {
        const paused = isHabitPausedOnDateStr(
          dayStr,
          h.pausedRanges,
          h.isPaused,
          todayStr
        );
        if (isHabitScheduledOnDateStr(h.scheduleDays, dayStr) && !paused) {
          scheduledDaysCount++;
          if (h.completedSet.has(dayStr)) {
            completedDaysCount++;
          }
        }
      }
      return {
        id: h.id,
        name: h.name,
        color: h.color,
        currentStreak: h.stats.currentStreak,
        longestStreak: h.stats.longestStreak,
        totalCompletions: h.stats.totalCompletions,
        completionRate:
          scheduledDaysCount === 0
            ? 0
            : Math.round((completedDaysCount / scheduledDaysCount) * 100),
        scheduledDaysCount,
        completedDaysCount,
      };
    })
    .sort((a, b) => b.completionRate - a.completionRate);

  const overallCompletionRate =
    totalScheduledInPeriod === 0
      ? 0
      : Math.round((totalCompletedInPeriod / totalScheduledInPeriod) * 100);

  const bestCurrentStreak = habitData.reduce(
    (max, h) => Math.max(max, h.stats.currentStreak),
    0
  );
  const bestLongestStreak = habitData.reduce(
    (max, h) => Math.max(max, h.stats.longestStreak),
    0
  );

  // Schedule stats
  const scheduleTotalCount = scheduleItems.length;
  const scheduleCompletedCount = scheduleItems.filter(
    (s) => s.isCompleted
  ).length;
  const scheduleCompletionRate =
    scheduleTotalCount === 0
      ? 0
      : Math.round((scheduleCompletedCount / scheduleTotalCount) * 100);

  // Mood distribution
  const moodMap = new Map<string, number>();
  for (const entry of journalEntries) {
    const label = entry.mood?.trim() || "Unspecified";
    moodMap.set(label, (moodMap.get(label) ?? 0) + 1);
  }
  const moodDistribution: MoodCount[] = Array.from(moodMap.entries())
    .map(([mood, count]) => ({ mood, count }))
    .sort((a, b) => b.count - a.count);

  // Goals summary
  const goalsSummary = {
    inProgress: goals.filter((g) => g.status === "IN_PROGRESS").length,
    completed: goals.filter((g) => g.status === "COMPLETED").length,
    abandoned: goals.filter((g) => g.status === "ABANDONED").length,
  };

  return {
    days: clampedDays,
    overallCompletionRate,
    totalCompletionsInPeriod: totalCompletedInPeriod,
    activeHabitsCount: habits.length,
    bestCurrentStreak,
    bestLongestStreak,
    scheduleCompletedCount,
    scheduleTotalCount,
    scheduleCompletionRate,
    journalCountInPeriod: journalEntries.length,
    goalsSummary,
    dailyTrend,
    habitBreakdown,
    moodDistribution,
  };
}
