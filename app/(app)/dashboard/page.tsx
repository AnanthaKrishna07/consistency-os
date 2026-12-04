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
  parseLocalDateStr,
  shiftDateStr,
  storageDateToLocalDateStr,
} from "@/lib/productivity/dates";
import { getHabitsWithStats } from "@/lib/productivity/habits";
import { getGoalsWithProgress } from "@/lib/productivity/goals";
import { getProductivityAnalytics } from "@/lib/productivity/analytics";
import {
  getDailySpendingTrend,
  getFinancialDashboardSummary,
} from "@/lib/finance/service";
import { addDecimals, serializeDecimal, toDecimal } from "@/lib/finance/decimal";
import { DashboardClient } from "@/components/dashboard/dashboard-client";
import type { JournalEntryDTO, ScheduleItemDTO } from "@/types/productivity";
import type { DashboardFinanceSummaryDTO } from "@/types/money";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default async function DashboardPage() {
  const user = await requireAuth();

  const settings = await db.userSettings.findUnique({
    where: { userId: user.id },
    select: {
      timezone: true,
      currency: true,
      moneyTrackerEnabled: true,
      dashboardFinanceWidgets: true,
    },
  });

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

  const [habits, scheduleRows, goals, journalRow, analytics] = await Promise.all([
    getHabitsWithStats(user.id, timezone, false),
    db.scheduleItem.findMany({
      where: { userId: user.id, date: { gte: utcFrom, lte: utcTo } },
      orderBy: { startTime: "asc" },
    }),
    getGoalsWithProgress(user.id, timezone),
    db.journalEntry.findUnique({
      where: { userId_date: { userId: user.id, date: todayStorage } },
    }),
    getProductivityAnalytics(user.id, timezone, 7),
  ]);

  let financeSummary: DashboardFinanceSummaryDTO | null = null;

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

    const [finDashboard, spending14d] = await Promise.all([
      getFinancialDashboardSummary(user.id, timezone),
      widgets.miniChart
        ? getDailySpendingTrend(
            user.id,
            {
              from: parseLocalDateStr(shiftDateStr(todayStr, -13)),
              to: parseLocalDateStr(todayStr),
            },
            timezone
          )
        : Promise.resolve([]),
    ]);

    const totalSaved = finDashboard.savingsGoals.reduce(
      (acc, g) => addDecimals(acc, g.currentAmount),
      toDecimal(0)
    );

    financeSummary = {
      currency,
      widgets,
      income: serializeDecimal(finDashboard.currentMonth.income),
      expenses: serializeDecimal(finDashboard.currentMonth.expenses),
      balance: serializeDecimal(finDashboard.currentMonth.balance),
      savingsRate: finDashboard.currentMonth.savingsRate,
      totalSaved: serializeDecimal(totalSaved),
      savingsGoalCount: finDashboard.savingsGoals.length,
      miniChart: spending14d.map((d) => ({
        date: d.date,
        label: format(parseLocalDateStr(d.date), "MMM d"),
        amount: serializeDecimal(d.amount),
        numericAmount: d.amount.toNumber(),
        transactionCount: d.transactionCount,
      })),
    };
  }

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
      trend7d={analytics.dailyTrend}
      financeSummary={financeSummary}
    />
  );
}
