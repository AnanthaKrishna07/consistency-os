/**
 * CONSISTENCY OS — Habit Streak & Consistency Calculation Engine
 *
 * Pure functions — zero DB side effects, fully unit-tested.
 * Supports daily habits (scheduleDays includes -1), custom day-of-week
 * schedules (0 = Sunday .. 6 = Saturday), and paused date ranges.
 */

import {
  getLocalDayOfWeek,
  listDateStrRange,
  shiftDateStr,
} from "@/lib/productivity/dates";
import type { HabitPauseRange, HabitStreakStats } from "@/types/productivity";

/**
 * Return true if the habit is scheduled on a given day of week (0–6).
 */
export function isHabitScheduledOnDay(
  scheduleDays: number[],
  dayOfWeek: number
): boolean {
  if (scheduleDays.length === 0) return false;
  return scheduleDays.includes(-1) || scheduleDays.includes(dayOfWeek);
}

/**
 * Return true if the habit is scheduled on a given YYYY-MM-DD local date.
 */
export function isHabitScheduledOnDateStr(
  scheduleDays: number[],
  dateStr: string
): boolean {
  return isHabitScheduledOnDay(scheduleDays, getLocalDayOfWeek(dateStr));
}

/**
 * Return true if `dateStr` falls inside any pause range (or is today while paused).
 */
export function isHabitPausedOnDateStr(
  dateStr: string,
  pausedRanges: HabitPauseRange[] = [],
  isPaused = false,
  todayStr?: string
): boolean {
  if (isPaused && todayStr && dateStr === todayStr) {
    return true;
  }
  for (const range of pausedRanges) {
    const end = range.to ?? todayStr ?? dateStr;
    if (dateStr >= range.from && dateStr <= end) {
      return true;
    }
  }
  return false;
}

/**
 * Parse raw JSON pausedRanges defensively from DB.
 */
export function normalizePausedRanges(raw: unknown): HabitPauseRange[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (item): item is HabitPauseRange =>
      !!item &&
      typeof item === "object" &&
      typeof (item as HabitPauseRange).from === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test((item as HabitPauseRange).from) &&
      ((item as HabitPauseRange).to === null ||
        (typeof (item as HabitPauseRange).to === "string" &&
          /^\d{4}-\d{2}-\d{2}$/.test((item as HabitPauseRange).to!)))
  );
}

export interface StreakCalculationInput {
  scheduleDays: number[];
  completedDateStrs: string[];
  todayStr: string;
  lookbackDaysForLongest?: number;
  pausedRanges?: HabitPauseRange[];
  isPaused?: boolean;
}

/**
 * Calculate current streak, longest streak, total completions, and 30-day
 * scheduled completion rate for a habit.
 *
 * Streak & accuracy rules:
 * - Future dates (> todayStr) are never counted.
 * - Unscheduled rest days and paused days neither advance nor break a streak.
 * - If today IS scheduled, active (not paused), and NOT yet completed, the streak
 *   up through yesterday remains alive until day end.
 * - Completion rate denominator excludes future, unscheduled, and paused dates.
 */
export function calculateHabitStreaks({
  scheduleDays,
  completedDateStrs,
  todayStr,
  lookbackDaysForLongest = 365,
  pausedRanges = [],
  isPaused = false,
}: StreakCalculationInput): HabitStreakStats {
  // Ignore any future dates beyond todayStr
  const eligibleCompletions = completedDateStrs.filter((d) => d <= todayStr);
  const completedSet = new Set(eligibleCompletions);
  const totalCompletions = completedSet.size;
  const completedToday = completedSet.has(todayStr);

  // 1. Current streak (walking backwards from todayStr)
  let currentStreak = completedToday ? 1 : 0;
  let cursor = shiftDateStr(todayStr, -1);
  const earliestCompleted =
    eligibleCompletions.length > 0
      ? [...eligibleCompletions].sort()[0]
      : todayStr;
  const minBound =
    earliestCompleted < shiftDateStr(todayStr, -lookbackDaysForLongest)
      ? earliestCompleted
      : shiftDateStr(todayStr, -lookbackDaysForLongest);

  let safety = 0;
  while (cursor >= minBound && safety < 2000) {
    safety++;
    const scheduled = isHabitScheduledOnDateStr(scheduleDays, cursor);
    const paused = isHabitPausedOnDateStr(cursor, pausedRanges, isPaused, todayStr);
    const done = completedSet.has(cursor);

    if (done) {
      currentStreak++;
    } else if (scheduled && !paused) {
      // Missed an active scheduled day -> streak ends
      break;
    }
    cursor = shiftDateStr(cursor, -1);
  }

  // 2. Longest streak across history (earliest completion or lookback start -> todayStr)
  const historyStart =
    eligibleCompletions.length > 0
      ? earliestCompleted
      : shiftDateStr(todayStr, -30);
  const allDays = listDateStrRange(historyStart, todayStr);
  let longestStreak = 0;
  let running = 0;

  for (const day of allDays) {
    const scheduled = isHabitScheduledOnDateStr(scheduleDays, day);
    const paused = isHabitPausedOnDateStr(day, pausedRanges, isPaused, todayStr);
    const done = completedSet.has(day);

    if (done) {
      running++;
      if (running > longestStreak) longestStreak = running;
    } else if (scheduled && !paused && day !== todayStr) {
      running = 0;
    }
  }

  if (currentStreak > longestStreak) {
    longestStreak = currentStreak;
  }

  // 3. 30-day completion rate (eligible active scheduled days in last 30 days ending today)
  const start30 = shiftDateStr(todayStr, -29);
  const last30 = listDateStrRange(start30, todayStr);
  let scheduled30 = 0;
  let completed30 = 0;

  for (const day of last30) {
    const scheduled = isHabitScheduledOnDateStr(scheduleDays, day);
    const paused = isHabitPausedOnDateStr(day, pausedRanges, isPaused, todayStr);
    if (scheduled && !paused) {
      scheduled30++;
      if (completedSet.has(day)) {
        completed30++;
      }
    }
  }

  const completionRate30d =
    scheduled30 === 0 ? 0 : Math.round((completed30 / scheduled30) * 100);

  return {
    currentStreak,
    longestStreak,
    totalCompletions,
    completionRate30d,
    completedToday,
  };
}

/**
 * Format schedule days into human-readable summary, e.g. "Daily" or "Mon, Wed, Fri".
 */
const SHORT_DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function formatScheduleDays(scheduleDays: number[]): string {
  if (scheduleDays.includes(-1)) return "Daily";
  const sorted = [...new Set(scheduleDays)]
    .filter((d) => d >= 0 && d <= 6)
    .sort((a, b) => a - b);
  if (sorted.length === 7) return "Daily";
  if (sorted.length === 5 && sorted.join(",") === "1,2,3,4,5") {
    return "Weekdays";
  }
  if (sorted.length === 2 && sorted.join(",") === "0,6") {
    return "Weekends";
  }
  return sorted.map((d) => SHORT_DAY_NAMES[d]).join(", ");
}

/**
 * Check if a streak equals one of the standard habit milestone thresholds.
 */
export const HABIT_MILESTONES = [7, 30, 100] as const;

export function getHabitMilestone(streak: number): number | null {
  if (streak >= 100) return 100;
  if (streak >= 30) return 30;
  if (streak >= 7) return 7;
  return null;
}

export function isExactMilestone(streak: number): boolean {
  return (HABIT_MILESTONES as readonly number[]).includes(streak);
}
