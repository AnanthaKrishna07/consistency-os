/**
 * CONSISTENCY OS — Habits Query & Transformation Service
 */

import { db } from "@/lib/db";
import {
  getLocalTodayStr,
  listDateStrRange,
  shiftDateStr,
  storageDateToLocalDateStr,
} from "@/lib/productivity/dates";
import {
  calculateHabitStreaks,
  isHabitScheduledOnDateStr,
} from "@/lib/productivity/streaks";
import type { HabitDetailDTO, HabitDTO } from "@/types/productivity";

/**
 * Fetch all habits for a user with schedules, streak stats, and last-7-day completion map.
 */
export async function getHabitsWithStats(
  userId: string,
  timezone: string,
  includeInactive = false
): Promise<HabitDTO[]> {
  const todayStr = getLocalTodayStr(timezone);
  const last7Start = shiftDateStr(todayStr, -6);
  const last7Days = listDateStrRange(last7Start, todayStr);

  const habits = await db.habit.findMany({
    where: {
      userId,
      ...(includeInactive ? {} : { isActive: true }),
    },
    include: {
      schedules: {
        select: { dayOfWeek: true },
        orderBy: { dayOfWeek: "asc" },
      },
      completions: {
        select: { completedOn: true },
        orderBy: { completedOn: "desc" },
      },
    },
    orderBy: [{ isActive: "desc" }, { createdAt: "asc" }],
  });

  return habits.map((habit) => {
    const scheduleDays = habit.schedules.map((s) => s.dayOfWeek);
    const completedDateStrs = habit.completions.map((c) =>
      storageDateToLocalDateStr(c.completedOn, timezone)
    );
    const completedSet = new Set(completedDateStrs);
    const stats = calculateHabitStreaks({
      scheduleDays,
      completedDateStrs,
      todayStr,
    });

    const recentCompletions: Record<string, boolean> = {};
    for (const dayStr of last7Days) {
      recentCompletions[dayStr] = completedSet.has(dayStr);
    }

    return {
      id: habit.id,
      name: habit.name,
      description: habit.description,
      color: habit.color,
      icon: habit.icon,
      isActive: habit.isActive,
      scheduleDays,
      isScheduledToday: isHabitScheduledOnDateStr(scheduleDays, todayStr),
      stats,
      recentCompletions,
      createdAt: habit.createdAt.toISOString(),
      updatedAt: habit.updatedAt.toISOString(),
    };
  });
}

/**
 * Fetch a single habit owned by userId with full completion log and linked goals.
 * Returns null if not found or not owned by userId.
 */
export async function getHabitDetail(
  userId: string,
  habitId: string,
  timezone: string
): Promise<HabitDetailDTO | null> {
  const todayStr = getLocalTodayStr(timezone);
  const last7Start = shiftDateStr(todayStr, -6);
  const last7Days = listDateStrRange(last7Start, todayStr);

  const habit = await db.habit.findFirst({
    where: { id: habitId, userId },
    include: {
      schedules: {
        select: { dayOfWeek: true },
        orderBy: { dayOfWeek: "asc" },
      },
      completions: {
        orderBy: { completedOn: "desc" },
      },
      goalHabits: {
        include: {
          goal: {
            select: {
              id: true,
              title: true,
              type: true,
              status: true,
            },
          },
        },
      },
    },
  });

  if (!habit) return null;

  const scheduleDays = habit.schedules.map((s) => s.dayOfWeek);
  const completions = habit.completions.map((c) => ({
    id: c.id,
    date: storageDateToLocalDateStr(c.completedOn, timezone),
    note: c.note,
    createdAt: c.createdAt.toISOString(),
  }));

  const completedDateStrs = completions.map((c) => c.date);
  const completedSet = new Set(completedDateStrs);
  const stats = calculateHabitStreaks({
    scheduleDays,
    completedDateStrs,
    todayStr,
  });

  const recentCompletions: Record<string, boolean> = {};
  for (const dayStr of last7Days) {
    recentCompletions[dayStr] = completedSet.has(dayStr);
  }

  return {
    id: habit.id,
    name: habit.name,
    description: habit.description,
    color: habit.color,
    icon: habit.icon,
    isActive: habit.isActive,
    scheduleDays,
    isScheduledToday: isHabitScheduledOnDateStr(scheduleDays, todayStr),
    stats,
    recentCompletions,
    completions,
    linkedGoals: habit.goalHabits.map((gh) => gh.goal),
    createdAt: habit.createdAt.toISOString(),
    updatedAt: habit.updatedAt.toISOString(),
  };
}
