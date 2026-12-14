import type { Metadata } from "next";
import { requireAuth } from "@/lib/auth-helpers";
import { getLocalTodayStr } from "@/lib/productivity/dates";
import { getCachedUserTimezone } from "@/lib/user-settings";
import { getHabitsWithStats } from "@/lib/productivity/habits";
import { HabitsClient } from "@/components/habits/habits-client";

export const metadata: Metadata = {
  title: "Habits",
};

export default async function HabitsPage() {
  const user = await requireAuth();
  const timezone = await getCachedUserTimezone(user.id);
  const todayStr = getLocalTodayStr(timezone);
  const habits = await getHabitsWithStats(user.id, timezone, true);

  return <HabitsClient initialHabits={habits} todayStr={todayStr} />;
}
