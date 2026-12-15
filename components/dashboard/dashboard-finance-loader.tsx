import { format } from "date-fns";
import { db } from "@/lib/db";
import {
  getCurrentMonthRange,
  getDailySpendingTrend,
  getTransactionSummary,
} from "@/lib/finance/service";
import {
  addDecimals,
  serializeDecimal,
  toDecimal,
} from "@/lib/finance/decimal";
import { parseLocalDateStr, shiftDateStr } from "@/lib/productivity/dates";
import { DashboardFinanceSection } from "./dashboard-finance-section";
import type { DashboardFinanceSummaryDTO } from "@/types/money";

interface DashboardFinanceLoaderProps {
  userId: string;
  timezone: string;
  currency: string;
  todayStr: string;
  widgets: {
    monthlyIncome: boolean;
    monthlyExpenses: boolean;
    balance: boolean;
    savings: boolean;
    miniChart: boolean;
  };
}

export function DashboardFinanceSkeleton() {
  return (
    <section
      aria-label="Loading Money Snapshot"
      className="space-y-4 border-t border-[#1E2630] pt-6 animate-pulse"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-1.5">
          <div className="h-5 w-32 rounded bg-[#11151B]" />
          <div className="h-3.5 w-48 rounded bg-[#11151B]" />
        </div>
        <div className="h-4 w-28 rounded bg-[#11151B]" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-24 rounded-xl border border-[#1E2630] bg-[#11151B]"
          />
        ))}
      </div>
    </section>
  );
}

/**
 * Streams Dashboard Money Snapshot asynchronously inside Suspense so primary
 * productivity cards render without waiting for financial queries.
 * Fetches only the summary metrics, savings total, and optional 14-day chart
 * actually displayed by DashboardFinanceSection.
 */
export async function DashboardFinanceLoader({
  userId,
  timezone,
  currency,
  todayStr,
  widgets,
}: DashboardFinanceLoaderProps) {
  const anyCard =
    widgets.monthlyIncome ||
    widgets.monthlyExpenses ||
    widgets.balance ||
    widgets.savings;
  if (!anyCard && !widgets.miniChart) {
    return (
      <DashboardFinanceSection
        financeSummary={{
          currency,
          widgets,
          income: "0.00",
          expenses: "0.00",
          balance: "0.00",
          savingsRate: 0,
          totalSaved: "0.00",
          savingsGoalCount: 0,
          miniChart: [],
        }}
      />
    );
  }

  const monthRange = getCurrentMonthRange(timezone);
  const needsSummary =
    widgets.monthlyIncome || widgets.monthlyExpenses || widgets.balance;

  const [monthSummary, savingsGoals, spending14d] = await Promise.all([
    needsSummary
      ? getTransactionSummary(userId, monthRange, timezone)
      : Promise.resolve(null),
    widgets.savings
      ? db.savingsGoal.findMany({
          where: { userId },
          select: { currentAmount: true },
        })
      : Promise.resolve([]),
    widgets.miniChart
      ? getDailySpendingTrend(
          userId,
          {
            from: parseLocalDateStr(shiftDateStr(todayStr, -13)),
            to: parseLocalDateStr(todayStr),
          },
          timezone
        )
      : Promise.resolve([]),
  ]);

  const totalSaved = savingsGoals.reduce(
    (acc, g) => addDecimals(acc, g.currentAmount),
    toDecimal(0)
  );

  const financeSummary: DashboardFinanceSummaryDTO = {
    currency,
    widgets,
    income: monthSummary ? serializeDecimal(monthSummary.income) : "0.00",
    expenses: monthSummary ? serializeDecimal(monthSummary.expenses) : "0.00",
    balance: monthSummary ? serializeDecimal(monthSummary.balance) : "0.00",
    savingsRate: monthSummary ? monthSummary.savingsRate : 0,
    totalSaved: serializeDecimal(totalSaved),
    savingsGoalCount: savingsGoals.length,
    miniChart: spending14d.map((d) => ({
      date: d.date,
      label: format(parseLocalDateStr(d.date), "MMM d"),
      amount: serializeDecimal(d.amount),
      numericAmount: d.amount.toNumber(),
      transactionCount: d.transactionCount,
    })),
  };

  return <DashboardFinanceSection financeSummary={financeSummary} />;
}
