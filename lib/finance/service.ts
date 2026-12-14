/**
 * CONSISTENCY OS — Central Financial Calculation Service
 *
 * This is the SINGLE source of truth for all financial calculations.
 * Every dashboard card, chart, report, CSV export, and analytics page
 * must call functions from this module. Never duplicate calculation
 * logic in UI components or API route handlers.
 *
 * Rules enforced throughout:
 * - All arithmetic uses decimal.js — never native JS number arithmetic.
 * - All queries are scoped to the authenticated userId.
 * - Timezone boundaries use date-fns-tz with the user's configured timezone.
 * - Division by zero returns 0 — never throws.
 * - All returned Decimal values are Prisma.Decimal compatible.
 * - Serialisation to strings happens at the API boundary, not here.
 */

import { db } from "@/lib/db";
import Decimal from "decimal.js";
import {
  addDecimals,
  toDecimal,
  subtractDecimals,
  calculatePercentage,
  serializeDecimal,
} from "@/lib/finance/decimal";
import { getCategoryAppearance } from "@/lib/finance/category-styles";
import { toZonedTime, fromZonedTime } from "date-fns-tz";
import {
  startOfDay,
  endOfDay,
  startOfMonth,
  endOfMonth,
  format,
  subMonths,
  eachDayOfInterval,
  differenceInCalendarDays,
} from "date-fns";
import type {
  DateRange,
  TransactionSummary,
  CategoryBreakdown,
  BudgetUtilisation,
  MonthlyTrend,
  DailySpendingEntry,
  TopCategory,
  SavingsGoalProgress,
  FinancialDashboardSummary,
  RecentTransaction,
  ReportTransactionType,
} from "@/types/finance";
import type { PaymentMethod, TransactionType } from "@prisma/client";

// ============================================================
// TIMEZONE UTILITIES (internal)
// ============================================================

/**
 * Convert a local date in the user's timezone to UTC Date range boundaries.
 * All database queries use UTC; this ensures "today in IST" maps correctly.
 */
function toUtcRange(
  localFrom: Date,
  localTo: Date,
  timezone: string
): { utcFrom: Date; utcTo: Date } {
  // Start of localFrom day in user's timezone → UTC
  const utcFrom = fromZonedTime(startOfDay(localFrom), timezone);
  // End of localTo day in user's timezone → UTC
  const utcTo = fromZonedTime(endOfDay(localTo), timezone);
  return { utcFrom, utcTo };
}

/**
 * Get the UTC boundaries for a YYYY-MM period in the user's timezone.
 */
function periodToUtcRange(
  period: string,
  timezone: string
): { utcFrom: Date; utcTo: Date } {
  const [year, month] = period.split("-").map(Number);
  // First day of month at 00:00 in user timezone
  const localFirst = new Date(year, month - 1, 1);
  // Last day of month at 23:59:59.999 in user timezone
  const localLast = endOfMonth(new Date(year, month - 1, 1));
  return toUtcRange(localFirst, localLast, timezone);
}

// ============================================================
// 1. TRANSACTION SUMMARY
// ============================================================

/**
 * Get total income, expenses, balance, savings and savings rate
 * for the given date range (interpreted in the user's timezone).
 */
export async function getTransactionSummary(
  userId: string,
  dateRange: DateRange,
  timezone: string
): Promise<TransactionSummary> {
  const { utcFrom, utcTo } = toUtcRange(dateRange.from, dateRange.to, timezone);

  const rows = await db.financialTransaction.groupBy({
    by: ["type"],
    where: {
      userId,
      occurredAt: { gte: utcFrom, lte: utcTo },
    },
    _sum: { amount: true },
    _count: { id: true },
  });

  let income = new Decimal(0);
  let expenses = new Decimal(0);
  let incomeCount = 0;
  let expenseCount = 0;

  for (const row of rows) {
    const amount = toDecimal(row._sum.amount ?? 0);
    if (row.type === "INCOME") {
      income = amount;
      incomeCount = row._count.id;
    } else {
      expenses = amount;
      expenseCount = row._count.id;
    }
  }

  const balance = subtractDecimals(income, expenses);
  const savings = balance;
  const savingsRate = calculatePercentage(savings, income);

  return {
    income,
    expenses,
    balance,
    savings,
    savingsRate,
    incomeCount,
    expenseCount,
  };
}

// ============================================================
// 2. CATEGORY BREAKDOWN
// ============================================================

/**
 * Get per-category totals for the given transaction type and date range.
 * Returns categories sorted by total descending, with percentage of grand total.
 */
export async function getCategoryBreakdown(
  userId: string,
  dateRange: DateRange,
  type: TransactionType,
  timezone: string
): Promise<CategoryBreakdown[]> {
  const { utcFrom, utcTo } = toUtcRange(dateRange.from, dateRange.to, timezone);

  const rows = await db.financialTransaction.groupBy({
    by: ["categoryId"],
    where: {
      userId,
      type,
      occurredAt: { gte: utcFrom, lte: utcTo },
    },
    _sum: { amount: true },
    _count: { id: true },
    orderBy: { _sum: { amount: "desc" } },
  });

  if (rows.length === 0) return [];

  // Fetch category metadata in one query
  const categoryIds = rows.map((r) => r.categoryId);
  const categories = await db.financialCategory.findMany({
    where: { id: { in: categoryIds } },
    select: { id: true, name: true, icon: true, color: true },
  });
  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  // Calculate grand total for percentage computation
  const grandTotal = rows.reduce(
    (acc, r) => acc.plus(toDecimal(r._sum.amount ?? 0)),
    new Decimal(0)
  );

  return rows.map((row) => {
    const total = toDecimal(row._sum.amount ?? 0);
    const cat = categoryMap.get(row.categoryId);
    const name = cat?.name ?? "Other";
    const appearance = getCategoryAppearance(name, type, cat?.icon, cat?.color);
    return {
      categoryId: row.categoryId,
      categoryName: name,
      categoryIcon: appearance.icon,
      categoryColor: appearance.color,
      transactionType: type,
      total,
      percentage: calculatePercentage(total, grandTotal),
      transactionCount: row._count.id,
    };
  });
}

// ============================================================
// 3. BUDGET UTILISATION
// ============================================================

/**
 * Get budget utilisation for all budgets in a given YYYY-MM period.
 * Fetches both overall and category-specific budgets.
 * Calculates actual spend from transactions in the same period.
 */
export async function getBudgetUtilisation(
  userId: string,
  period: string,
  timezone: string
): Promise<BudgetUtilisation[]> {
  const { utcFrom: periodUtcFrom, utcTo: periodUtcTo } = periodToUtcRange(
    period,
    timezone
  );
  const [pYear, pMonth] = period.split("-").map(Number);
  const defaultStartStr = format(new Date(pYear, pMonth - 1, 1), "yyyy-MM-dd");
  const defaultEndStr = format(
    endOfMonth(new Date(pYear, pMonth - 1, 1)),
    "yyyy-MM-dd"
  );

  // Fetch all budgets for this user and period
  const budgets = await db.budget.findMany({
    where: { userId, period },
    include: {
      category: {
        select: { id: true, name: true, type: true, icon: true, color: true },
      },
    },
  });

  if (budgets.length === 0) return [];

  // Fetch user's default warning threshold
  const settings = await db.userSettings.findUnique({
    where: { userId },
    select: { budgetWarningThreshold: true },
  });
  const defaultThreshold = settings?.budgetWarningThreshold ?? 80;

  // Fetch all EXPENSE transactions for this period grouped by category (fast path)
  const expenseRows = await db.financialTransaction.groupBy({
    by: ["categoryId"],
    where: {
      userId,
      type: "EXPENSE",
      occurredAt: { gte: periodUtcFrom, lte: periodUtcTo },
    },
    _sum: { amount: true },
  });

  const spendByCategory = new Map<string, Decimal>(
    expenseRows.map((r) => [r.categoryId, toDecimal(r._sum.amount ?? 0)])
  );

  const totalExpenses = Array.from(spendByCategory.values()).reduce(
    (acc, val) => acc.plus(val),
    new Decimal(0)
  );

  return Promise.all(
    budgets.map(async (budget) => {
      const startStr = budget.startDate
        ? format(toZonedTime(budget.startDate, timezone), "yyyy-MM-dd")
        : defaultStartStr;
      const endStr = budget.endDate
        ? format(toZonedTime(budget.endDate, timezone), "yyyy-MM-dd")
        : defaultEndStr;

      let spent: Decimal;
      if (budget.startDate || budget.endDate) {
        const [sy, sm, sd] = startStr.split("-").map(Number);
        const [ey, em, ed] = endStr.split("-").map(Number);
        const { utcFrom, utcTo } = toUtcRange(
          new Date(sy, sm - 1, sd),
          new Date(ey, em - 1, ed),
          timezone
        );
        const agg = await db.financialTransaction.aggregate({
          where: {
            userId,
            type: "EXPENSE",
            ...(budget.categoryId ? { categoryId: budget.categoryId } : {}),
            occurredAt: { gte: utcFrom, lte: utcTo },
          },
          _sum: { amount: true },
        });
        spent = toDecimal(agg._sum.amount ?? 0);
      } else {
        spent =
          budget.categoryId === null
            ? totalExpenses
            : (spendByCategory.get(budget.categoryId) ?? new Decimal(0));
      }

      const limitAmount = toDecimal(budget.limitAmount);
      const remaining = subtractDecimals(limitAmount, spent);
      const utilisation = calculatePercentage(spent, limitAmount);
      const threshold = budget.warningThreshold ?? defaultThreshold;
      const catStyle = budget.category
        ? getCategoryAppearance(
            budget.category.name,
            budget.category.type,
            budget.category.icon,
            budget.category.color
          )
        : null;

      return {
        budgetId: budget.id,
        period: budget.period,
        name: budget.name ?? null,
        startDate: startStr,
        endDate: endStr,
        categoryId: budget.categoryId,
        categoryName: budget.category?.name ?? null,
        categoryIcon: catStyle?.icon ?? null,
        categoryColor: catStyle?.color ?? null,
        limitAmount,
        spent,
        remaining,
        utilisation,
        warningThreshold: threshold,
        isWarning: utilisation >= threshold && utilisation < 100,
        isOverspent: utilisation >= 100,
      };
    })
  );
}

// ============================================================
// 4. MONTHLY TREND
// ============================================================

/**
 * Get income, expenses, and savings for each of the last N months.
 * Months are ordered from oldest to newest (left-to-right for charts).
 */
export async function getMonthlyTrend(
  userId: string,
  months: number,
  timezone: string
): Promise<MonthlyTrend[]> {
  if (months <= 0) return [];

  const now = toZonedTime(new Date(), timezone);
  const buckets: Array<{
    period: string;
    label: string;
    income: Decimal;
    expenses: Decimal;
  }> = [];
  const bucketMap = new Map<
    string,
    { period: string; label: string; income: Decimal; expenses: Decimal }
  >();

  for (let i = months - 1; i >= 0; i--) {
    const monthDate = subMonths(now, i);
    const period = format(monthDate, "yyyy-MM");
    const bucket = {
      period,
      label: format(monthDate, "MMM yyyy"),
      income: new Decimal(0),
      expenses: new Decimal(0),
    };
    buckets.push(bucket);
    bucketMap.set(period, bucket);
  }

  const { utcFrom } = periodToUtcRange(buckets[0].period, timezone);
  const { utcTo } = periodToUtcRange(
    buckets[buckets.length - 1].period,
    timezone
  );

  // Single bounded query across all requested months instead of N sequential groupBys
  const rows = await db.financialTransaction.findMany({
    where: {
      userId,
      occurredAt: { gte: utcFrom, lte: utcTo },
    },
    select: {
      type: true,
      amount: true,
      occurredAt: true,
    },
  });

  for (const row of rows) {
    const period = format(toZonedTime(row.occurredAt, timezone), "yyyy-MM");
    const bucket = bucketMap.get(period);
    if (!bucket) continue;
    const amt = toDecimal(row.amount);
    if (row.type === "INCOME") {
      bucket.income = addDecimals(bucket.income, amt);
    } else {
      bucket.expenses = addDecimals(bucket.expenses, amt);
    }
  }

  return buckets.map((b) => {
    const savings = subtractDecimals(b.income, b.expenses);
    const savingsRate = calculatePercentage(savings, b.income);
    return {
      month: b.period,
      label: b.label,
      income: b.income,
      expenses: b.expenses,
      savings,
      savingsRate,
    };
  });
}

// ============================================================
// 5. DAILY SPENDING TREND
// ============================================================

/**
 * Get total EXPENSE amount per calendar day in the date range.
 * Days with no transactions are included with amount = 0.
 */
export async function getDailySpendingTrend(
  userId: string,
  dateRange: DateRange,
  timezone: string
): Promise<DailySpendingEntry[]> {
  const { utcFrom, utcTo } = toUtcRange(dateRange.from, dateRange.to, timezone);

  const transactions = await db.financialTransaction.findMany({
    where: {
      userId,
      type: "EXPENSE",
      occurredAt: { gte: utcFrom, lte: utcTo },
    },
    select: { occurredAt: true, amount: true },
  });

  // Group by local day (in user's timezone)
  const spendByDay = new Map<string, { amount: Decimal; count: number }>();

  for (const tx of transactions) {
    const localDate = toZonedTime(tx.occurredAt, timezone);
    const dayKey = format(localDate, "yyyy-MM-dd");
    const existing = spendByDay.get(dayKey);
    if (existing) {
      existing.amount = existing.amount.plus(toDecimal(tx.amount));
      existing.count += 1;
    } else {
      spendByDay.set(dayKey, { amount: toDecimal(tx.amount), count: 1 });
    }
  }

  // Build a complete day-by-day array including days with zero spend
  const localFrom = toZonedTime(utcFrom, timezone);
  const localTo = toZonedTime(utcTo, timezone);
  const days = eachDayOfInterval({ start: localFrom, end: localTo });

  return days.map((day) => {
    const dayKey = format(day, "yyyy-MM-dd");
    const data = spendByDay.get(dayKey);
    return {
      date: dayKey,
      amount: data?.amount ?? new Decimal(0),
      transactionCount: data?.count ?? 0,
    };
  });
}

// ============================================================
// 6. TOP CATEGORIES
// ============================================================

/**
 * Get the top N categories by total amount for the given transaction type.
 * Returns categories sorted by total descending with rank and percentage.
 */
export async function getTopCategories(
  userId: string,
  dateRange: DateRange,
  type: TransactionType,
  timezone: string,
  limit: number = 5
): Promise<TopCategory[]> {
  const breakdown = await getCategoryBreakdown(userId, dateRange, type, timezone);
  return breakdown.slice(0, limit).map((item, index) => ({
    categoryId: item.categoryId,
    categoryName: item.categoryName,
    total: item.total,
    percentage: item.percentage,
    transactionCount: item.transactionCount,
    rank: index + 1,
  }));
}

// ============================================================
// 7. SAVINGS GOAL PROGRESS
// ============================================================

/**
 * Get progress information for all savings goals belonging to the user.
 * Sorted by completion percentage descending.
 */
export async function getSavingsGoalProgress(
  userId: string
): Promise<SavingsGoalProgress[]> {
  const goals = await db.savingsGoal.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
  });

  const now = new Date();

  return goals.map((goal) => {
    const targetAmount = toDecimal(goal.targetAmount);
    const currentAmount = toDecimal(goal.currentAmount);
    const remaining = subtractDecimals(targetAmount, currentAmount);
    const percentage = Math.min(
      calculatePercentage(currentAmount, targetAmount),
      100
    );

    let daysRemaining: number | null = null;
    let isOverdue = false;

    if (goal.targetDate) {
      daysRemaining = differenceInCalendarDays(goal.targetDate, now);
      isOverdue = daysRemaining < 0 && !goal.isCompleted;
    }

    return {
      goalId: goal.id,
      name: goal.name,
      targetAmount,
      currentAmount,
      remaining,
      percentage,
      targetDate: goal.targetDate,
      daysRemaining,
      isCompleted: goal.isCompleted,
      isOverdue,
    };
  });
}

// ============================================================
// 8. DASHBOARD FINANCIAL SUMMARY
// ============================================================

/**
 * Get a combined financial summary for the dashboard.
 * Fetches current month's summary, budget utilisation, savings goals,
 * and recent transactions in a single call.
 */
export async function getFinancialDashboardSummary(
  userId: string,
  timezone: string
): Promise<FinancialDashboardSummary> {
  const now = toZonedTime(new Date(), timezone);
  const currentPeriod = format(now, "yyyy-MM");
  const monthStart = startOfMonth(now);
  const monthEnd = endOfMonth(now);

  const [currentMonth, budgetUtilisation, savingsGoals, recentTransactions] =
    await Promise.all([
      getTransactionSummary(
        userId,
        { from: monthStart, to: monthEnd },
        timezone
      ),
      getBudgetUtilisation(userId, currentPeriod, timezone),
      getSavingsGoalProgress(userId),
      db.financialTransaction.findMany({
        where: { userId },
        orderBy: { occurredAt: "desc" },
        take: 5,
        include: {
          category: { select: { name: true } },
        },
      }),
    ]);

  const recent: RecentTransaction[] = recentTransactions.map((tx) => ({
    id: tx.id,
    title: tx.title,
    amount: toDecimal(tx.amount),
    type: tx.type,
    categoryName: tx.category.name,
    paymentMethod: tx.paymentMethod,
    occurredAt: tx.occurredAt,
  }));

  return {
    currentMonth,
    budgetUtilisation,
    savingsGoals,
    recentTransactions: recent,
  };
}

// ============================================================
// 9. CSV REPORT GENERATION
// ============================================================

/**
 * Generate a CSV report string for the given date range and transaction type.
 * Generated server-side — never expose raw data to the client before auth check.
 * Returns the CSV as a string; the API route streams it as a file download.
 *
 * CSV format:
 * Date,Title,Type,Category,Amount,Currency,Payment Method,Description,Notes
 */
export async function generateCSVReport(
  userId: string,
  dateRange: DateRange,
  type: ReportTransactionType,
  timezone: string,
  currency: string = "INR"
): Promise<string> {
  const { utcFrom, utcTo } = toUtcRange(dateRange.from, dateRange.to, timezone);

  const whereType =
    type === "ALL"
      ? undefined
      : ({ type } as { type: TransactionType });

  const transactions = await db.financialTransaction.findMany({
    where: {
      userId,
      occurredAt: { gte: utcFrom, lte: utcTo },
      ...whereType,
    },
    include: {
      category: { select: { name: true } },
    },
    orderBy: { occurredAt: "asc" },
  });

  // CSV header
  const header = [
    "Date",
    "Title",
    "Type",
    "Category",
    `Amount (${currency})`,
    "Payment Method",
    "Description",
    "Notes",
  ].join(",");

  const rows = transactions.map((tx) => {
    const localDate = toZonedTime(tx.occurredAt, timezone);
    return [
      csvEscape(format(localDate, "yyyy-MM-dd")),
      csvEscape(tx.title),
      csvEscape(tx.type),
      csvEscape(tx.category.name),
      csvEscape(serializeDecimal(tx.amount)),
      csvEscape(tx.paymentMethod),
      csvEscape(tx.description ?? ""),
      csvEscape(tx.notes ?? ""),
    ].join(",");
  });

  return [header, ...rows].join("\r\n");
}

/** Escape a value for CSV — wrap in quotes if it contains commas, quotes, or newlines. */
function csvEscape(value: string): string {
  if (value.includes(",") || value.includes('"') || value.includes("\n") || value.includes("\r")) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

// ============================================================
// 10. INCOME SOURCES BREAKDOWN
// ============================================================

/**
 * Get income broken down by category for a date range.
 * Convenience wrapper around getCategoryBreakdown for income.
 */
export async function getIncomeSources(
  userId: string,
  dateRange: DateRange,
  timezone: string
): Promise<CategoryBreakdown[]> {
  return getCategoryBreakdown(userId, dateRange, "INCOME", timezone);
}

/**
 * Get expenses broken down by category for a date range.
 * Convenience wrapper around getCategoryBreakdown for expenses.
 */
export async function getExpenseBreakdown(
  userId: string,
  dateRange: DateRange,
  timezone: string
): Promise<CategoryBreakdown[]> {
  return getCategoryBreakdown(userId, dateRange, "EXPENSE", timezone);
}

// ============================================================
// 11. CURRENT MONTH HELPERS
// ============================================================

/**
 * Get the current YYYY-MM period string in the user's timezone.
 */
export function getCurrentPeriod(timezone: string): string {
  return format(toZonedTime(new Date(), timezone), "yyyy-MM");
}

/**
 * Get the DateRange for the current calendar month in the user's timezone.
 */
export function getCurrentMonthRange(timezone: string): DateRange {
  const now = toZonedTime(new Date(), timezone);
  return {
    from: startOfMonth(now),
    to: endOfMonth(now),
  };
}

/**
 * Parse a YYYY-MM period string into a DateRange in the user's timezone.
 */
export function periodToDateRange(period: string, _timezone: string): DateRange {
  const [year, month] = period.split("-").map(Number);
  const localFirst = new Date(year, month - 1, 1);
  return {
    from: startOfMonth(localFirst),
    to: endOfMonth(localFirst),
  };
}

// ============================================================
// 12. ACCOUNT SUMMARIES (BY PAYMENT METHOD)
// ============================================================

export const ACCOUNT_LABELS: Record<PaymentMethod, string> = {
  BANK_TRANSFER: "Bank",
  UPI: "UPI",
  CASH: "Cash",
  DEBIT_CARD: "Debit Card",
  CREDIT_CARD: "Credit Card",
  OTHER: "Other",
};

export interface AccountSummaryRow {
  paymentMethod: PaymentMethod;
  label: string;
  income: Decimal;
  expenses: Decimal;
  balance: Decimal;
  transactionCount: number;
}

/**
 * Aggregate income, expenses, net balance, and transaction count by payment method (account)
 * for all transactions or within an optional DateRange.
 */
export async function getAccountSummaries(
  userId: string,
  timezone: string,
  dateRange?: DateRange
): Promise<AccountSummaryRow[]> {
  const occurredFilter = dateRange
    ? (() => {
        const { utcFrom, utcTo } = toUtcRange(
          dateRange.from,
          dateRange.to,
          timezone
        );
        return { occurredAt: { gte: utcFrom, lte: utcTo } };
      })()
    : {};

  const rows = await db.financialTransaction.groupBy({
    by: ["paymentMethod", "type"],
    where: {
      userId,
      ...occurredFilter,
    },
    _sum: { amount: true },
    _count: { id: true },
  });

  const accMap = new Map<
    PaymentMethod,
    { income: Decimal; expenses: Decimal; count: number }
  >();

  for (const row of rows) {
    const cur = accMap.get(row.paymentMethod) ?? {
      income: new Decimal(0),
      expenses: new Decimal(0),
      count: 0,
    };
    const amt = toDecimal(row._sum.amount ?? 0);
    if (row.type === "INCOME") {
      cur.income = addDecimals(cur.income, amt);
    } else {
      cur.expenses = addDecimals(cur.expenses, amt);
    }
    cur.count += row._count.id;
    accMap.set(row.paymentMethod, cur);
  }

  const orderedMethods: PaymentMethod[] = [
    "BANK_TRANSFER",
    "UPI",
    "CASH",
    "DEBIT_CARD",
    "CREDIT_CARD",
    "OTHER",
  ];

  return orderedMethods
    .filter((pm) => accMap.has(pm))
    .map((pm) => {
      const entry = accMap.get(pm)!;
      return {
        paymentMethod: pm,
        label: ACCOUNT_LABELS[pm],
        income: entry.income,
        expenses: entry.expenses,
        balance: subtractDecimals(entry.income, entry.expenses),
        transactionCount: entry.count,
      };
    });
}
