/**
 * CONSISTENCY OS — Habit Streak & Consistency Calculation Engine
 *
 * Pure functions — zero DB side effects, fully unit-tested.
 * Supports both daily habits (scheduleDays includes -1) and custom
 * day-of-week schedules (0 = Sunday .. 6 = Saturday).
 */

import {
  getLocalDayOfWeek,
  listDateStrRange,
  shiftDateStr,
} from "@/lib/productivity/dates";
import type { HabitStreakStats } from "@/types/productivity";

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

export interface StreakCalculationInput {
  scheduleDays: number[];
  completedDateStrs: string[];
  todayStr: string;
  lookbackDaysForLongest?: number;
}

/**
 * Calculate current streak, longest streak, total completions, and 30-day
 * scheduled completion rate for a habit.
 *
 * Streak rules:
 * - Only scheduled days can advance or break a streak.
 * - Unscheduled rest days neither advance nor break a streak.
 * - If today IS scheduled and NOT yet completed, the streak up through yesterday
 *   remains alive (so streaks aren't lost at 00:01 AM before today's check-in).
 * - If today IS completed (even on a rest day), it counts toward the streak.
 */
export function calculateHabitStreaks({
  scheduleDays,
  completedDateStrs,
  todayStr,
  lookbackDaysForLongest = 365,
}: StreakCalculationInput): HabitStreakStats {
  const completedSet = new Set(completedDateStrs);
  const totalCompletions = completedSet.size;
  const completedToday = completedSet.has(todayStr);

  // 1. Current streak (walking backwards from todayStr)
  let currentStreak = completedToday ? 1 : 0;
  let cursor = shiftDateStr(todayStr, -1);
  // Walk back at most lookbackDaysForLongest + earliest completion span
  const earliestCompleted =
    completedDateStrs.length > 0
      ? [...completedDateStrs].sort()[0]
      : todayStr;
  const minBound =
    earliestCompleted < shiftDateStr(todayStr, -lookbackDaysForLongest)
      ? earliestCompleted
      : shiftDateStr(todayStr, -lookbackDaysForLongest);

  let safety = 0;
  while (cursor >= minBound && safety < 2000) {
    safety++;
    const scheduled = isHabitScheduledOnDateStr(scheduleDays, cursor);
    const done = completedSet.has(cursor);

    if (done) {
      currentStreak++;
    } else if (scheduled) {
      // Missed a scheduled day -> streak ends
      break;
    }
    cursor = shiftDateStr(cursor, -1);
  }

  // 2. Longest streak across history (earliest completion or lookback start -> todayStr)
  const historyStart =
    completedDateStrs.length > 0
      ? earliestCompleted
      : shiftDateStr(todayStr, -30);
  const allDays = listDateStrRange(historyStart, todayStr);
  let longestStreak = 0;
  let running = 0;

  for (const day of allDays) {
    const scheduled = isHabitScheduledOnDateStr(scheduleDays, day);
    const done = completedSet.has(day);

    if (done) {
      running++;
      if (running > longestStreak) longestStreak = running;
    } else if (scheduled && day !== todayStr) {
      // Missing today shouldn't wipe running streak prematurely, though running already peaked
      running = 0;
    }
  }

  if (currentStreak > longestStreak) {
    longestStreak = currentStreak;
  }

  // 3. 30-day completion rate (scheduled days in last 30 days ending today)
  const start30 = shiftDateStr(todayStr, -29);
  const last30 = listDateStrRange(start30, todayStr);
  let scheduled30 = 0;
  let completed30 = 0;

  for (const day of last30) {
    if (isHabitScheduledOnDateStr(scheduleDays, day)) {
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
