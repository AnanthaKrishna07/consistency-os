import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAuth } from "@/lib/auth-helpers";
import {
  getLocalTodayStr,
  listDateStrRange,
  shiftDateStr,
} from "@/lib/productivity/dates";
import { getCachedUserTimezone } from "@/lib/user-settings";
import { getHabitDetail } from "@/lib/productivity/habits";
import { HabitDetailClient } from "@/components/habits/habit-detail-client";

export const metadata: Metadata = {
  title: "Habit Detail",
};

interface HabitDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function HabitDetailPage({ params }: HabitDetailPageProps) {
  const user = await requireAuth();
  const { id } = await params;
  const timezone = await getCachedUserTimezone(user.id);
  const habit = await getHabitDetail(user.id, id, timezone);

  if (!habit) {
    notFound();
  }

  const todayStr = getLocalTodayStr(timezone);
  const heatmapDays = listDateStrRange(shiftDateStr(todayStr, -89), todayStr);

  return (
    <HabitDetailClient
      initialHabit={habit}
      todayStr={todayStr}
      heatmapDays={heatmapDays}
    />
  );
}
