import type { Metadata } from "next";
import { requireAuth } from "@/lib/auth-helpers";
import { getLocalTodayStr, getUserTimezone } from "@/lib/productivity/dates";
import { getMonthlyCalendarData } from "@/lib/productivity/calendar";
import { CalendarClient } from "@/components/calendar/calendar-client";

export const metadata: Metadata = {
  title: "Calendar",
};

export default async function CalendarPage() {
  const user = await requireAuth();
  const timezone = await getUserTimezone(user.id);
  const todayStr = getLocalTodayStr(timezone);
  const month = todayStr.slice(0, 7);

  const initialCalendar = await getMonthlyCalendarData(
    user.id,
    month,
    timezone
  );

  return (
    <CalendarClient initialCalendar={initialCalendar} todayStr={todayStr} />
  );
}
