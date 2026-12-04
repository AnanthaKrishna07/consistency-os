import type { Metadata } from "next";
import { requireAuth } from "@/lib/auth-helpers";
import {
  getLocalTodayStr,
  getUserTimezone,
  listDateStrRange,
  shiftDateStr,
} from "@/lib/productivity/dates";
import { getHabitsWithStats } from "@/lib/productivity/habits";
import { HabitsClient } from "@/components/habits/habits-client";

export const metadata: Metadata = {
  title: "Habits",
};

export default async function HabitsPage() {
  const user = await requireAuth();
  const timezone = await getUserTimezone(user.id);
  const todayStr = getLocalTodayStr(timezone);
  const last7Days = listDateStrRange(shiftDateStr(todayStr, -6), todayStr);

  const habits = await getHabitsWithStats(user.id, timezone, true);

  return (
    <HabitsClient
      initialHabits={habits}
      todayStr={todayStr}
      last7Days={last7Days}
    />
  );
}
