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
} from "@/lib/productivity/dates";
import {
  isHabitPausedOnDateStr,
  isHabitScheduledOnDateStr,
} from "@/lib/productivity/streaks";
import { getHabitsWithStats } from "@/lib/productivity/habits";
import { DEFAULT_HABIT_COLOR } from "@/lib/productivity/habit-colors";
import type {
  DailyCompletionTrendPoint,
  HabitAnalyticsRow,
  HabitDTO,
  MoodCount,
  ProductivityAnalyticsDTO,
} from "@/types/productivity";

/**
 * Pure computation of the daily habit completion trend over the last `days`
 * calendar days using pre-fetched HabitDTOs (avoids redundant DB queries).
 */
export function computeHabitDailyTrend(
  habits: HabitDTO[],
  timezone: string,
  days = 7
): DailyCompletionTrendPoint[] {
  const clampedDays = Math.max(7, Math.min(days, 90));
  const todayStr = getLocalTodayStr(timezone);
  const startStr = shiftDateStr(todayStr, -(clampedDays - 1));
  const dateRange = listDateStrRange(startStr, todayStr);

  const habitSets = habits.map((habit) => ({
    scheduleDays: habit.scheduleDays,
    pausedRanges: habit.pausedRanges,
    isPaused: habit.isPaused,
    completedSet: new Set(habit.completedDates),
  }));

  return dateRange.map((dayStr) => {
    let scheduled = 0;
    let completed = 0;

    for (const h of habitSets) {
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

    return {
      date: dayStr,
      label: format(parseLocalDateStr(dayStr), "MMM d"),
      completed,
      scheduled,
      rate: scheduled === 0 ? 0 : Math.round((completed / scheduled) * 100),
    };
  });
}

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
    getHabitsWithStats(userId, timezone, false),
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

  // Precompute per-habit date sets using cached HabitDTOs
  const habitData = habits.map((habit) => ({
    id: habit.id,
    name: habit.name,
    color: habit.color ?? DEFAULT_HABIT_COLOR,
    scheduleDays: habit.scheduleDays,
    pausedRanges: habit.pausedRanges,
    isPaused: habit.isPaused,
    completedSet: new Set(habit.completedDates),
    stats: habit.stats,
  }));

  const dailyTrend = computeHabitDailyTrend(habits, timezone, clampedDays);
  const totalCompletedInPeriod = dailyTrend.reduce((acc, d) => acc + d.completed, 0);
  const totalScheduledInPeriod = dailyTrend.reduce((acc, d) => acc + d.scheduled, 0);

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
