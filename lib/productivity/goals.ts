/**
 * CONSISTENCY OS — Goals Query & Derived Progress Service
 */

import { db } from "@/lib/db";
import {
  getLocalTodayStr,
  storageDateToLocalDateStr,
} from "@/lib/productivity/dates";
import {
  calculateHabitStreaks,
  normalizePausedRanges,
} from "@/lib/productivity/streaks";
import type { GoalDTO, GoalLinkedHabitDTO } from "@/types/productivity";

/**
 * Fetch all goals for a user, including linked habits and derived 30-day
 * habit consistency progress.
 */
export async function getGoalsWithProgress(
  userId: string,
  timezone: string
): Promise<GoalDTO[]> {
  const todayStr = getLocalTodayStr(timezone);

  const goals = await db.goal.findMany({
    where: { userId },
    include: {
      goalHabits: {
        include: {
          habit: {
            include: {
              schedules: { select: { dayOfWeek: true } },
              completions: { select: { completedOn: true } },
            },
          },
        },
      },
    },
    orderBy: [{ status: "asc" }, { dueDate: "asc" }, { createdAt: "desc" }],
  });

  return goals.map((goal) => {
    const linkedHabits: GoalLinkedHabitDTO[] = goal.goalHabits.map(
      ({ habit }) => {
        const scheduleDays = habit.schedules.map((s) => s.dayOfWeek);
        const pausedRanges = normalizePausedRanges(habit.pausedRanges);
        const completedDateStrs = habit.completions.map((c) =>
          storageDateToLocalDateStr(c.completedOn, timezone)
        );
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
          color: habit.color,
          currentStreak: stats.currentStreak,
          completionRate30d: stats.completionRate30d,
        };
      }
    );

    const consistencyRate =
      goal.status === "COMPLETED"
        ? 100
        : linkedHabits.length === 0
          ? 0
          : Math.round(
              linkedHabits.reduce((sum, h) => sum + h.completionRate30d, 0) /
                linkedHabits.length
            );

    return {
      id: goal.id,
      title: goal.title,
      description: goal.description,
      type: goal.type,
      status: goal.status,
      dueDate: goal.dueDate ? goal.dueDate.toISOString() : null,
      habits: linkedHabits,
      consistencyRate,
      createdAt: goal.createdAt.toISOString(),
      updatedAt: goal.updatedAt.toISOString(),
    };
  });
}
