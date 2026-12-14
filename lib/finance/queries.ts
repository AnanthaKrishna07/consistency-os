/**
 * CONSISTENCY OS — Money Tracker Query & Serialization Helpers
 *
 * Shared between Server Components and API Route Handlers.
 * All financial amounts are serialized as fixed-2 decimal strings via decimal.js.
 */

import { db } from "@/lib/db";
import type { PaymentMethod, Prisma, TransactionType } from "@prisma/client";
import {
  addDecimals,
  serializeDecimal,
  subtractDecimals,
  toDecimal,
} from "@/lib/finance/decimal";
import {
  getAccountSummaries,
  getBudgetUtilisation,
  getDailySpendingTrend,
  getExpenseBreakdown,
  getIncomeSources,
  getMonthlyTrend,
  getSavingsGoalProgress,
  getTransactionSummary,
  periodToDateRange,
} from "@/lib/finance/service";
import { getCategoryAppearance } from "@/lib/finance/category-styles";
import { seedDefaultCategoriesIfNeeded } from "@/lib/finance/categories";
import {
  getLocalTodayStr,
  localDateRangeToUtc,
  parseLocalDateStr,
  shiftDateStr,
} from "@/lib/productivity/dates";
import { format, startOfMonth, subMonths } from "date-fns";
import type { TransactionFiltersInput } from "@/lib/validations/transaction";
import type {
  BudgetDTO,
  CategoryDTO,
  FinancialAnalyticsDTO,
  MoneyOverviewDTO,
  SavingsGoalDTO,
  TransactionDTO,
  TransactionListResponse,
} from "@/types/money";

export function serializeTransaction(tx: {
  id: string;
  title: string;
  amount: Prisma.Decimal;
  type: TransactionType;
  categoryId: string;
  category: { name: string; icon?: string | null; color?: string | null };
  paymentMethod: TransactionDTO["paymentMethod"];
  occurredAt: Date;
  description: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}): TransactionDTO {
  const appearance = getCategoryAppearance(
    tx.category.name,
    tx.type,
    tx.category.icon,
    tx.category.color
  );
  return {
    id: tx.id,
    title: tx.title,
    amount: serializeDecimal(tx.amount),
    type: tx.type,
    categoryId: tx.categoryId,
    categoryName: tx.category.name,
    categoryIcon: appearance.icon,
    categoryColor: appearance.color,
    paymentMethod: tx.paymentMethod,
    occurredAt: tx.occurredAt.toISOString(),
    description: tx.description,
    notes: tx.notes,
    createdAt: tx.createdAt.toISOString(),
    updatedAt: tx.updatedAt.toISOString(),
  };
}

export async function getUserCategories(
  userId: string,
  options: { type?: TransactionType; includeArchived?: boolean } = {}
): Promise<CategoryDTO[]> {
  const fetchRows = () =>
    db.financialCategory.findMany({
      where: {
        OR: [{ userId }, { userId: null }],
        ...(options.type ? { type: options.type } : {}),
        ...(options.includeArchived ? {} : { isArchived: false }),
      },
      include: {
        _count: {
          select: {
            transactions: {
              where: { userId },
            },
          },
        },
      },
      orderBy: [{ type: "asc" }, { isDefault: "desc" }, { name: "asc" }],
    });

  let rows = await fetchRows();
  if (!rows.some((c) => c.userId === userId && c.isDefault)) {
    await seedDefaultCategoriesIfNeeded(userId);
    rows = await fetchRows();
  }

  return rows.map((c) => {
    const appearance = getCategoryAppearance(c.name, c.type, c.icon, c.color);
    return {
      id: c.id,
      name: c.name,
      type: c.type,
      icon: appearance.icon,
      color: appearance.color,
      isDefault: c.isDefault,
      isArchived: c.isArchived,
      transactionCount: c._count.transactions,
      createdAt: c.createdAt.toISOString(),
    };
  });
}

export async function getFilteredTransactions(
  userId: string,
  timezone: string,
  filters: TransactionFiltersInput
): Promise<TransactionListResponse> {
  const {
    type,
    categoryId,
    paymentMethod,
    fromDate,
    toDate,
    minAmount,
    maxAmount,
    search,
    page,
    limit,
  } = filters;

  const where: Prisma.FinancialTransactionWhereInput = {
    userId,
    ...(type ? { type } : {}),
    ...(categoryId ? { categoryId } : {}),
    ...(paymentMethod ? { paymentMethod } : {}),
  };

  if (fromDate || toDate) {
    const effectiveFrom = fromDate ?? "1970-01-01";
    const effectiveTo = toDate ?? "2099-12-31";
    const { utcFrom, utcTo } = localDateRangeToUtc(
      effectiveFrom,
      effectiveTo,
      timezone
    );
    where.occurredAt = {
      ...(fromDate ? { gte: utcFrom } : {}),
      ...(toDate ? { lte: utcTo } : {}),
    };
  }

  if (minAmount || maxAmount) {
    where.amount = {
      ...(minAmount ? { gte: serializeDecimal(minAmount) } : {}),
      ...(maxAmount ? { lte: serializeDecimal(maxAmount) } : {}),
    };
  }

  if (search) {
    where.OR = [
      { title: { contains: search, mode: "insensitive" } },
      { description: { contains: search, mode: "insensitive" } },
      { notes: { contains: search, mode: "insensitive" } },
    ];
  }

  const skip = (page - 1) * limit;

  const [total, rows, grouped] = await Promise.all([
    db.financialTransaction.count({ where }),
    db.financialTransaction.findMany({
      where,
      include: {
        category: { select: { name: true, icon: true, color: true } },
      },
      orderBy: [{ occurredAt: "desc" }, { createdAt: "desc" }],
      skip,
      take: limit,
    }),
    db.financialTransaction.groupBy({
      by: ["type"],
      where,
      _sum: { amount: true },
    }),
  ]);

  let incomeDec = toDecimal(0);
  let expensesDec = toDecimal(0);
  for (const row of grouped) {
    const val = toDecimal(row._sum.amount ?? 0);
    if (row.type === "INCOME") incomeDec = val;
    if (row.type === "EXPENSE") expensesDec = val;
  }
  const balanceDec = subtractDecimals(incomeDec, expensesDec);

  return {
    transactions: rows.map(serializeTransaction),
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
    summary: {
      income: serializeDecimal(incomeDec),
      expenses: serializeDecimal(expensesDec),
      balance: serializeDecimal(balanceDec),
    },
  };
}

export async function getSerializedBudgets(
  userId: string,
  period: string,
  timezone: string
): Promise<BudgetDTO[]> {
  const rows = await getBudgetUtilisation(userId, period, timezone);
  return rows
    .map((b) => ({
      budgetId: b.budgetId,
      period: b.period,
      name: b.name,
      startDate: b.startDate,
      endDate: b.endDate,
      categoryId: b.categoryId,
      categoryName: b.categoryName,
      categoryIcon: b.categoryIcon ?? null,
      categoryColor: b.categoryColor ?? null,
      limitAmount: serializeDecimal(b.limitAmount),
      spent: serializeDecimal(b.spent),
      remaining: serializeDecimal(b.remaining),
      utilisation: b.utilisation,
      warningThreshold: b.warningThreshold,
      isWarning: b.isWarning,
      isOverspent: b.isOverspent,
    }))
    .sort((a, b) => {
      if (a.categoryId === null && b.categoryId !== null) return -1;
      if (a.categoryId !== null && b.categoryId === null) return 1;
      return b.utilisation - a.utilisation;
    });
}

export async function getSerializedSavingsGoals(
  userId: string
): Promise<SavingsGoalDTO[]> {
  const [progressRows, goalMetaRows] = await Promise.all([
    getSavingsGoalProgress(userId),
    db.savingsGoal.findMany({
      where: { userId },
      select: {
        id: true,
        description: true,
        contributions: {
          orderBy: [{ date: "desc" }, { createdAt: "desc" }],
          take: 25,
        },
      },
    }),
  ]);

  const metaMap = new Map(goalMetaRows.map((g) => [g.id, g]));

  return progressRows.map((g) => {
    const meta = metaMap.get(g.goalId);
    return {
      goalId: g.goalId,
      name: g.name,
      description: meta?.description ?? null,
      targetAmount: serializeDecimal(g.targetAmount),
      currentAmount: serializeDecimal(g.currentAmount),
      remaining: serializeDecimal(g.remaining),
      percentage: g.percentage,
      targetDate: g.targetDate ? g.targetDate.toISOString() : null,
      daysRemaining: g.daysRemaining,
      isCompleted: g.isCompleted,
      isOverdue: g.isOverdue,
      contributions: (meta?.contributions ?? []).map((c) => ({
        id: c.id,
        type: c.type,
        amount: serializeDecimal(c.amount),
        date: c.date.toISOString(),
        note: c.note,
        createdAt: c.createdAt.toISOString(),
      })),
    };
  });
}

export async function getSerializedFinancialAnalytics(
  userId: string,
  timezone: string,
  options: { fromDate: string; toDate: string; months?: number }
): Promise<FinancialAnalyticsDTO> {
  const { fromDate, toDate } = options;
  const months = Math.max(3, Math.min(options.months ?? 6, 12));
  const dateRange = {
    from: parseLocalDateStr(fromDate),
    to: parseLocalDateStr(toDate),
  };

  const [
    summary,
    monthlyTrend,
    dailySpending,
    expenseBreakdown,
    incomeBreakdown,
  ] = await Promise.all([
    getTransactionSummary(userId, dateRange, timezone),
    getMonthlyTrend(userId, months, timezone),
    getDailySpendingTrend(userId, dateRange, timezone),
    getExpenseBreakdown(userId, dateRange, timezone),
    getIncomeSources(userId, dateRange, timezone),
  ]);

  return {
    fromDate,
    toDate,
    months,
    summary: {
      income: serializeDecimal(summary.income),
      expenses: serializeDecimal(summary.expenses),
      balance: serializeDecimal(summary.balance),
      savings: serializeDecimal(summary.savings),
      savingsRate: summary.savingsRate,
      incomeCount: summary.incomeCount,
      expenseCount: summary.expenseCount,
    },
    monthlyTrend: monthlyTrend.map((m) => ({
      month: m.month,
      label: m.label,
      income: serializeDecimal(m.income),
      expenses: serializeDecimal(m.expenses),
      savings: serializeDecimal(m.savings),
      numericIncome: m.income.toNumber(),
      numericExpenses: m.expenses.toNumber(),
      numericSavings: m.savings.toNumber(),
      savingsRate: m.savingsRate,
    })),
    dailySpending: dailySpending.map((d) => ({
      date: d.date,
      label: format(parseLocalDateStr(d.date), "MMM d"),
      amount: serializeDecimal(d.amount),
      numericAmount: d.amount.toNumber(),
      transactionCount: d.transactionCount,
    })),
    expenseBreakdown: expenseBreakdown.map((c) => {
      const appearance = getCategoryAppearance(
        c.categoryName,
        "EXPENSE",
        c.categoryIcon,
        c.categoryColor
      );
      return {
        categoryId: c.categoryId,
        categoryName: c.categoryName,
        categoryIcon: appearance.icon,
        categoryColor: appearance.color,
        total: serializeDecimal(c.total),
        numericTotal: c.total.toNumber(),
        percentage: c.percentage,
        transactionCount: c.transactionCount,
      };
    }),
    incomeBreakdown: incomeBreakdown.map((c) => {
      const appearance = getCategoryAppearance(
        c.categoryName,
        "INCOME",
        c.categoryIcon,
        c.categoryColor
      );
      return {
        categoryId: c.categoryId,
        categoryName: c.categoryName,
        categoryIcon: appearance.icon,
        categoryColor: appearance.color,
        total: serializeDecimal(c.total),
        numericTotal: c.total.toNumber(),
        percentage: c.percentage,
        transactionCount: c.transactionCount,
      };
    }),
  };
}

export async function getMoneyOverviewData(
  userId: string,
  timezone: string,
  options: {
    period?: string;
    account?: PaymentMethod | "ALL";
    trendRange?: "7d" | "month" | "3m" | "6m";
  } = {}
): Promise<MoneyOverviewDTO> {
  const todayStr = getLocalTodayStr(timezone);
  const period = options.period ?? todayStr.slice(0, 7);
  const selectedAccount = options.account ?? "ALL";
  const trendRange = options.trendRange ?? "month";

  const periodRange = periodToDateRange(period, timezone);
  const monthStartStr = format(periodRange.from, "yyyy-MM-dd");
  const monthEndStr = format(periodRange.to, "yyyy-MM-dd");

  // Compute trend window
  let trendFromStr = monthStartStr;
  let trendToStr = monthEndStr;
  if (trendRange === "7d") {
    trendToStr = todayStr;
    trendFromStr = shiftDateStr(todayStr, -6);
  } else if (trendRange === "3m") {
    trendToStr = todayStr;
    trendFromStr = format(
      startOfMonth(subMonths(parseLocalDateStr(todayStr), 2)),
      "yyyy-MM-dd"
    );
  } else if (trendRange === "6m") {
    trendToStr = todayStr;
    trendFromStr = format(
      startOfMonth(subMonths(parseLocalDateStr(todayStr), 5)),
      "yyyy-MM-dd"
    );
  }

  const [
    budgets,
    savingsGoals,
    accounts,
    recentTxList,
    spendingTrendRaw,
    periodTxSummary,
  ] = await Promise.all([
    getSerializedBudgets(userId, period, timezone),
    getSavingsGoalProgress(userId),
    getAccountSummaries(userId, timezone),
    getFilteredTransactions(userId, timezone, {
      page: 1,
      limit: 5,
      fromDate: monthStartStr,
      toDate: monthEndStr,
      ...(selectedAccount !== "ALL" ? { paymentMethod: selectedAccount } : {}),
    }),
    trendRange === "3m" || trendRange === "6m"
      ? getMonthlyTrend(userId, trendRange === "3m" ? 3 : 6, timezone)
      : getDailySpendingTrend(
          userId,
          {
            from: parseLocalDateStr(trendFromStr),
            to: parseLocalDateStr(trendToStr),
          },
          timezone
        ),
    selectedAccount === "ALL"
      ? getTransactionSummary(userId, periodRange, timezone)
      : null,
  ]);

  const overallBudget = budgets.find((b) => b.categoryId === null) ?? null;
  const categoryBudgets = budgets.filter((b) => b.categoryId !== null);

  const totalSavedDec = savingsGoals.reduce(
    (acc, g) => addDecimals(acc, g.currentAmount),
    toDecimal(0)
  );

  // Summary respects selectedAccount if filtered, else uses exact full period summary
  let summaryBlock: MoneyOverviewDTO["summary"];
  if (periodTxSummary) {
    summaryBlock = {
      income: serializeDecimal(periodTxSummary.income),
      expenses: serializeDecimal(periodTxSummary.expenses),
      balance: serializeDecimal(periodTxSummary.balance),
      savingsRate: periodTxSummary.savingsRate,
      incomeCount: periodTxSummary.incomeCount,
      expenseCount: periodTxSummary.expenseCount,
    };
  } else {
    const { utcFrom, utcTo } = localDateRangeToUtc(
      monthStartStr,
      monthEndStr,
      timezone
    );
    const filteredCounts = await db.financialTransaction.groupBy({
      by: ["type"],
      where: {
        userId,
        paymentMethod: selectedAccount as PaymentMethod,
        occurredAt: { gte: utcFrom, lte: utcTo },
      },
      _count: { _all: true },
    });
    const incomeCount =
      filteredCounts.find((r) => r.type === "INCOME")?._count._all ?? 0;
    const expenseCount =
      filteredCounts.find((r) => r.type === "EXPENSE")?._count._all ?? 0;

    summaryBlock = {
      income: recentTxList.summary.income,
      expenses: recentTxList.summary.expenses,
      balance: recentTxList.summary.balance,
      savingsRate: 0,
      incomeCount,
      expenseCount,
    };
  }

  const spendingTrend =
    trendRange === "3m" || trendRange === "6m"
      ? (spendingTrendRaw as Awaited<ReturnType<typeof getMonthlyTrend>>).map(
          (m) => ({
            date: m.month,
            label: m.label,
            amount: serializeDecimal(m.expenses),
            numericAmount: m.expenses.toNumber(),
            transactionCount: 0,
          })
        )
      : (
          spendingTrendRaw as Awaited<
            ReturnType<typeof getDailySpendingTrend>
          >
        ).map((d) => ({
          date: d.date,
          label: format(parseLocalDateStr(d.date), "d MMM"),
          amount: serializeDecimal(d.amount),
          numericAmount: d.amount.toNumber(),
          transactionCount: d.transactionCount,
        }));

  return {
    period,
    todayStr,
    monthStartStr,
    monthEndStr,
    trendRange,
    selectedAccount,
    summary: summaryBlock,
    overallBudget,
    categoryBudgets,
    totalSaved: serializeDecimal(totalSavedDec),
    savingsGoalCount: savingsGoals.length,
    accounts: accounts.map((a) => ({
      paymentMethod: a.paymentMethod,
      label: a.label,
      income: serializeDecimal(a.income),
      expenses: serializeDecimal(a.expenses),
      balance: serializeDecimal(a.balance),
      transactionCount: a.transactionCount,
    })),
    recentTransactions: recentTxList.transactions,
    spendingTrend,
  };
}
