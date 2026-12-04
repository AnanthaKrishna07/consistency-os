import type { Metadata } from "next";
import { requireAuth } from "@/lib/auth-helpers";
import { db } from "@/lib/db";
import {
  getLocalTodayStr,
  getUserTimezone,
  localDateRangeToUtc,
  storageDateToLocalDateStr,
} from "@/lib/productivity/dates";
import { ScheduleClient } from "@/components/schedule/schedule-client";
import type { ScheduleItemDTO } from "@/types/productivity";

export const metadata: Metadata = {
  title: "Schedule",
};

export default async function SchedulePage() {
  const user = await requireAuth();
  const timezone = await getUserTimezone(user.id);
  const todayStr = getLocalTodayStr(timezone);
  const { utcFrom, utcTo } = localDateRangeToUtc(todayStr, todayStr, timezone);

  const rows = await db.scheduleItem.findMany({
    where: {
      userId: user.id,
      date: { gte: utcFrom, lte: utcTo },
    },
    orderBy: { startTime: "asc" },
  });

  const items: ScheduleItemDTO[] = rows.map((item) => ({
    id: item.id,
    title: item.title,
    description: item.description,
    startTime: item.startTime.toISOString(),
    endTime: item.endTime ? item.endTime.toISOString() : null,
    date: storageDateToLocalDateStr(item.date, timezone),
    isCompleted: item.isCompleted,
    createdAt: item.createdAt.toISOString(),
    updatedAt: item.updatedAt.toISOString(),
  }));

  return (
    <ScheduleClient
      initialDateStr={todayStr}
      todayStr={todayStr}
      timezone={timezone}
      initialItems={items}
    />
  );
}
