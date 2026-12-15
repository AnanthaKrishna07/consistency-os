import { db } from "@/lib/db";
import {
  getLocalTodayStr,
  localDateStrToStorageDate,
} from "@/lib/productivity/dates";
import {
  HabitReminderManager,
  type HabitReminderTarget,
} from "@/components/habits/habit-reminder-manager";

interface HabitRemindersLoaderProps {
  userId: string;
  timezone: string;
}

/**
 * Async Server Component that loads active habit reminders inside a Suspense
 * boundary so AppLayout never blocks initial route or skeleton streaming.
 */
export async function HabitRemindersLoader({
  userId,
  timezone,
}: HabitRemindersLoaderProps) {
  const todayStr = getLocalTodayStr(timezone);
  const todayStorage = localDateStrToStorageDate(todayStr, timezone);

  const reminderHabits = await db.habit.findMany({
    where: {
      userId,
      isActive: true,
      isPaused: false,
      reminderEnabled: true,
      reminderTime: { not: null },
    },
    select: {
      id: true,
      name: true,
      reminderTime: true,
      schedules: { select: { dayOfWeek: true } },
      completions: {
        where: { completedOn: todayStorage },
        select: { id: true },
      },
    },
  });

  const reminders: HabitReminderTarget[] = reminderHabits
    .filter((h): h is typeof h & { reminderTime: string } =>
      Boolean(h.reminderTime)
    )
    .map((h) => ({
      id: h.id,
      name: h.name,
      reminderTime: h.reminderTime,
      scheduleDays: h.schedules.map((s) => s.dayOfWeek),
      completedToday: h.completions.length > 0,
    }));

  return <HabitReminderManager timezone={timezone} reminders={reminders} />;
}
