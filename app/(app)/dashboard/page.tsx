import { Suspense } from "react";
import type { Metadata } from "next";
import { format } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import { requireAuth } from "@/lib/auth-helpers";
import { db } from "@/lib/db";
import {
  DEFAULT_TIMEZONE,
  getLocalTodayStr,
  localDateRangeToUtc,
  localDateStrToStorageDate,
  storageDateToLocalDateStr,
} from "@/lib/productivity/dates";
import { getHabitsWithStats } from "@/lib/productivity/habits";
import { getGoalsWithProgress } from "@/lib/productivity/goals";
import { computeHabitDailyTrend } from "@/lib/productivity/analytics";
import { getCachedUserSettings } from "@/lib/user-settings";
import { DashboardClient } from "@/components/dashboard/dashboard-client";
import {
  DashboardFinanceLoader,
  DashboardFinanceSkeleton,
} from "@/components/dashboard/dashboard-finance-loader";
import type { JournalEntryDTO, ScheduleItemDTO } from "@/types/productivity";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default async function DashboardPage() {
  const user = await requireAuth();
  const settings = await getCachedUserSettings(user.id);

  const timezone = settings?.timezone || DEFAULT_TIMEZONE;
  const currency = settings?.currency || "INR";
  const moneyEnabled = settings?.moneyTrackerEnabled ?? false;

  const todayStr = getLocalTodayStr(timezone);
  const todayDisplay = format(
    toZonedTime(new Date(), timezone),
    "EEEE, MMMM d, yyyy"
  );
  const { utcFrom, utcTo } = localDateRangeToUtc(todayStr, todayStr, timezone);
  const todayStorage = localDateStrToStorageDate(todayStr, timezone);

  // Run primary productivity queries in a single parallel batch.
  // 7-day trend is derived directly from `habits` with zero extra DB queries.
  const [habits, scheduleRows, goals, journalRow] = await Promise.all([
    getHabitsWithStats(user.id, timezone, false),
    db.scheduleItem.findMany({
      where: { userId: user.id, date: { gte: utcFrom, lte: utcTo } },
      orderBy: { startTime: "asc" },
    }),
    getGoalsWithProgress(user.id, timezone),
    db.journalEntry.findUnique({
      where: { userId_date: { userId: user.id, date: todayStorage } },
    }),
  ]);

  const trend7d = computeHabitDailyTrend(habits, timezone, 7);

  const schedule: ScheduleItemDTO[] = scheduleRows.map((item) => ({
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

  const todayJournal: JournalEntryDTO | null = journalRow
    ? {
        id: journalRow.id,
        date: storageDateToLocalDateStr(journalRow.date, timezone),
        content: journalRow.content,
        mood: journalRow.mood,
        wordCount: journalRow.content.trim()
          ? journalRow.content.trim().split(/\s+/).length
          : 0,
        createdAt: journalRow.createdAt.toISOString(),
        updatedAt: journalRow.updatedAt.toISOString(),
      }
    : null;

  let financeSlot: React.ReactNode = null;
  if (moneyEnabled) {
    const rawWidgets =
      settings?.dashboardFinanceWidgets &&
      typeof settings.dashboardFinanceWidgets === "object" &&
      !Array.isArray(settings.dashboardFinanceWidgets)
        ? (settings.dashboardFinanceWidgets as Record<string, boolean>)
        : {};

    const widgets = {
      monthlyIncome: rawWidgets.monthlyIncome ?? true,
      monthlyExpenses: rawWidgets.monthlyExpenses ?? true,
      balance: rawWidgets.balance ?? true,
      savings: rawWidgets.savings ?? true,
      miniChart: rawWidgets.miniChart ?? true,
    };

    financeSlot = (
      <Suspense fallback={<DashboardFinanceSkeleton />}>
        <DashboardFinanceLoader
          userId={user.id}
          timezone={timezone}
          currency={currency}
          todayStr={todayStr}
          widgets={widgets}
        />
      </Suspense>
    );
  }

  return (
    <DashboardClient
      userName={user.name?.split(" ")[0] ?? "there"}
      todayStr={todayStr}
      todayDisplay={todayDisplay}
      timezone={timezone}
      initialHabits={habits}
      initialSchedule={schedule}
      initialGoals={goals}
      todayJournal={todayJournal}
      trend7d={trend7d}
      financeSlot={financeSlot}
    />
  );
}
