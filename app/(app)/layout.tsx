import { requireAuth } from "@/lib/auth-helpers";
import { db } from "@/lib/db";
import { Sidebar } from "@/components/layout/sidebar";
import { MobileHeader } from "@/components/layout/mobile-header";
import { MobileNav } from "@/components/layout/mobile-nav";
import { PwaStatusBanner } from "@/components/pwa/pwa-status-banner";
import {
  HabitReminderManager,
  type HabitReminderTarget,
} from "@/components/habits/habit-reminder-manager";
import {
  DEFAULT_TIMEZONE,
  getLocalTodayStr,
  localDateStrToStorageDate,
} from "@/lib/productivity/dates";

import { getCachedUserSettings } from "@/lib/user-settings";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Redirect to /login if not authenticated
  const user = await requireAuth();

  // Fetch user settings (cached per-request across layout + child pages)
  const settings = await getCachedUserSettings(user.id);

  const moneyEnabled = settings?.moneyTrackerEnabled ?? false;
  const timezone = settings?.timezone || DEFAULT_TIMEZONE;
  const todayStr = getLocalTodayStr(timezone);
  const todayStorage = localDateStrToStorageDate(todayStr, timezone);

  const reminderHabits = await db.habit.findMany({
    where: {
      userId: user.id,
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
    .filter((h): h is typeof h & { reminderTime: string } => Boolean(h.reminderTime))
    .map((h) => ({
      id: h.id,
      name: h.name,
      reminderTime: h.reminderTime,
      scheduleDays: h.schedules.map((s) => s.dayOfWeek),
      completedToday: h.completions.length > 0,
    }));

  return (
    <div className="flex h-dvh w-full max-w-full overflow-hidden bg-[#080A0D]">
      {/* Desktop & tablet collapsible sidebar — hidden on mobile */}
      <div className="hidden md:flex md:shrink-0">
        <Sidebar user={user} settings={settings} />
      </div>

      {/* Main content area */}
      <div className="flex w-full min-w-0 flex-1 flex-col overflow-hidden">
        {/* Compact mobile top header with hamburger drawer trigger */}
        <MobileHeader
          userName={user.name ?? null}
          userEmail={user.email ?? ""}
          userImage={user.image ?? null}
          moneyEnabled={moneyEnabled}
        />

        {/* PWA offline / update / install banner */}
        <PwaStatusBanner />

        <main className="flex-1 overflow-y-auto overflow-x-hidden pb-[calc(4.75rem+env(safe-area-inset-bottom))] md:pb-0">
          {children}
        </main>
      </div>

      {/* Mobile bottom nav — hidden on tablet & desktop */}
      <MobileNav moneyEnabled={moneyEnabled} />
      <HabitReminderManager timezone={timezone} reminders={reminders} />
    </div>
  );
}
