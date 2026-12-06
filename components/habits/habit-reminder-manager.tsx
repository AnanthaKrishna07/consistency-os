"use client";

import { useEffect } from "react";
import { format } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import { isHabitScheduledOnDateStr } from "@/lib/productivity/streaks";

export interface HabitReminderTarget {
  id: string;
  name: string;
  reminderTime: string;
  scheduleDays: number[];
  completedToday: boolean;
}

interface HabitReminderManagerProps {
  timezone: string;
  reminders: HabitReminderTarget[];
}

/**
 * Fires browser/PWA local notifications when an active, unpaused, scheduled,
 * and uncompleted habit reaches its configured HH:mm reminder in the user's timezone.
 */
export function HabitReminderManager({
  timezone,
  reminders,
}: HabitReminderManagerProps) {
  useEffect(() => {
    if (
      reminders.length === 0 ||
      typeof window === "undefined" ||
      !("Notification" in window) ||
      Notification.permission !== "granted"
    ) {
      return;
    }

    async function checkReminders() {
      const zonedNow = toZonedTime(new Date(), timezone);
      const todayStr = format(zonedNow, "yyyy-MM-dd");
      const currentHHmm = format(zonedNow, "HH:mm");

      for (const item of reminders) {
        if (item.completedToday) continue;
        if (!isHabitScheduledOnDateStr(item.scheduleDays, todayStr)) continue;
        if (currentHHmm < item.reminderTime) continue;

        const dedupKey = `exacta_reminded_${item.id}_${todayStr}`;
        try {
          if (window.localStorage.getItem(dedupKey) === item.reminderTime) {
            continue;
          }
          window.localStorage.setItem(dedupKey, item.reminderTime);
        } catch {
          // Proceed carefully if localStorage is unavailable
        }

        const title = `Habit Reminder: ${item.name}`;
        const body = `Time to complete "${item.name}" and keep your streak going.`;

        try {
          if ("serviceWorker" in navigator) {
            const reg = await navigator.serviceWorker.getRegistration();
            if (reg) {
              await reg.showNotification(title, {
                body,
                icon: "/icons/icon-192.png",
                tag: `habit-${item.id}-${todayStr}`,
              });
              continue;
            }
          }
          new Notification(title, { body, icon: "/icons/icon-192.png" });
        } catch {
          // Never interrupt the user if notification dispatch fails
        }
      }
    }

    void checkReminders();
    const timer = window.setInterval(() => {
      void checkReminders();
    }, 30_000);

    return () => window.clearInterval(timer);
  }, [timezone, reminders]);

  return null;
}
