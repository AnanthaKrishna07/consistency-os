/**
 * CONSISTENCY OS — Money Tracker Query & Serialization Helpers
 *
 * Shared between Server Components and API Route Handlers.
 * All financial amounts are serialized as fixed-2 decimal strings via decimal.js.
 */

import { db } from "@/lib/db";
import type { Prisma, TransactionType } from "@prisma/client";
import {
  serializeDecimal,
  subtractDecimals,
  toDecimal,
} from "@/lib/finance/decimal";
import {
  getBudgetUtilisation,
  getDailySpendingTrend,
  getExpenseBreakdown,
  getIncomeSources,
  getMonthlyTrend,
  getSavingsGoalProgress,
  getTransactionSummary,
} from "@/lib/finance/service";
import { seedDefaultCategoriesIfNeeded } from "@/lib/finance/categories";
import {
  localDateRangeToUtc,
  parseLocalDateStr,
} from "@/lib/productivity/dates";
import { format } from "date-fns";
import type { TransactionFiltersInput } from "@/lib/validations/transaction";
import type {
  BudgetDTO,
  CategoryDTO,
  FinancialAnalyticsDTO,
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
  category: { name: string };
  paymentMethod: TransactionDTO["paymentMethod"];
  occurredAt: Date;
  description: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}): TransactionDTO {
  return {
    id: tx.id,
    title: tx.title,
    amount: serializeDecimal(tx.amount),
    type: tx.type,
    categoryId: tx.categoryId,
    categoryName: tx.category.name,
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
  await seedDefaultCategoriesIfNeeded(userId);

  const rows = await db.financialCategory.findMany({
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

  return rows.map((c) => ({
    id: c.id,
    name: c.name,
    type: c.type,
    isDefault: c.isDefault,
    isArchived: c.isArchived,
    transactionCount: c._count.transactions,
    createdAt: c.createdAt.toISOString(),
  }));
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
        category: { select: { name: true } },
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
      categoryId: b.categoryId,
      categoryName: b.categoryName,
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
    expenseBreakdown: expenseBreakdown.map((c) => ({
      categoryId: c.categoryId,
      categoryName: c.categoryName,
      total: serializeDecimal(c.total),
      numericTotal: c.total.toNumber(),
      percentage: c.percentage,
      transactionCount: c.transactionCount,
    })),
    incomeBreakdown: incomeBreakdown.map((c) => ({
      categoryId: c.categoryId,
      categoryName: c.categoryName,
      total: serializeDecimal(c.total),
      numericTotal: c.total.toNumber(),
      percentage: c.percentage,
      transactionCount: c.transactionCount,
    })),
  };
}
