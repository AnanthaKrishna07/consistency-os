/**
 * CONSISTENCY OS — Goals Query & Derived Progress Service
 */

import { db } from "@/lib/db";
import { getHabitsWithStats } from "@/lib/productivity/habits";
import type { GoalDTO, GoalLinkedHabitDTO } from "@/types/productivity";

/**
 * Fetch all goals for a user, including linked habits and derived 30-day
 * habit consistency progress. Reuses per-request cached habit data so Goals +
 * Habits + Analytics do not query habit schedules/completions redundantly.
 */
export async function getGoalsWithProgress(
  userId: string,
  timezone: string
): Promise<GoalDTO[]> {
  const [goals, allHabits] = await Promise.all([
    db.goal.findMany({
      where: { userId },
      include: {
        goalHabits: {
          select: { habitId: true },
        },
      },
      orderBy: [{ status: "asc" }, { dueDate: "asc" }, { createdAt: "desc" }],
    }),
    getHabitsWithStats(userId, timezone, true),
  ]);

  const habitMap = new Map(allHabits.map((h) => [h.id, h]));

  return goals.map((goal) => {
    const linkedHabits: GoalLinkedHabitDTO[] = [];
    for (const { habitId } of goal.goalHabits) {
      const habit = habitMap.get(habitId);
      if (!habit) continue;
      linkedHabits.push({
        id: habit.id,
        name: habit.name,
        color: habit.color,
        currentStreak: habit.stats.currentStreak,
        completionRate30d: habit.stats.completionRate30d,
      });
    }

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
