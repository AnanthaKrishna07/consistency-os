import type { Metadata } from "next";
import { requireAuth } from "@/lib/auth-helpers";
import { getUserTimezone } from "@/lib/productivity/dates";
import { getGoalsWithProgress } from "@/lib/productivity/goals";
import { getHabitsWithStats } from "@/lib/productivity/habits";
import { GoalsClient } from "@/components/goals/goals-client";

export const metadata: Metadata = {
  title: "Goals",
};

export default async function GoalsPage() {
  const user = await requireAuth();
  const timezone = await getUserTimezone(user.id);

  const [goals, habits] = await Promise.all([
    getGoalsWithProgress(user.id, timezone),
    getHabitsWithStats(user.id, timezone, false),
  ]);

  return (
    <GoalsClient initialGoals={goals} habits={habits} timezone={timezone} />
  );
}
