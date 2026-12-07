"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { addMonths, format, subMonths } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Landmark,
  PiggyBank,
  Plus,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { MoneyNav } from "./money-nav";
import { CategoryIcon } from "./category-badge";
import { MonthlyBudgetCard } from "./monthly-budget-card";
import { BudgetFormDialog } from "./budget-form-dialog";
import {
  PAYMENT_METHOD_LABELS,
  TransactionFormDialog,
} from "./transaction-form-dialog";
import {
  currencyLocale,
  formatCompactCurrency,
  formatCurrency,
  toDecimal,
} from "@/lib/finance/decimal";
import { cn } from "@/lib/utils";
import type {
  CategoryDTO,
  MoneyOverviewDTO,
  TransactionDTO,
} from "@/types/money";
import type { PaymentMethod } from "@prisma/client";

interface MoneyOverviewClientProps {
  initialOverview: MoneyOverviewDTO;
  categories: CategoryDTO[];
  defaultThreshold: number;
  currency: string;
  timezone: string;
}

function formatMonthLabel(period: string): string {
  const [y, m] = period.split("-").map(Number);
  return format(new Date(y, m - 1, 1), "MMMM yyyy");
}

function shiftPeriod(period: string, delta: number): string {
  const [y, m] = period.split("-").map(Number);
  const dt = new Date(y, m - 1, 1);
  return format(
    delta >= 0 ? addMonths(dt, delta) : subMonths(dt, -delta),
    "yyyy-MM"
  );
}

const TREND_OPTIONS = [
  { id: "7d", label: "7 Days" },
  { id: "month", label: "This Month" },
  { id: "3m", label: "3 Months" },
  { id: "6m", label: "6 Months" },
] as const;

export function MoneyOverviewClient({
  initialOverview,
  categories,
  defaultThreshold,
  currency,
  timezone,
}: MoneyOverviewClientProps) {
  const router = useRouter();
  const locale = currencyLocale(currency);

  const [overview, setOverview] = useState<MoneyOverviewDTO>(initialOverview);
  const [loading, setLoading] = useState(false);
  const [accountsExpanded, setAccountsExpanded] = useState(true);
  const [txDialogOpen, setTxDialogOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<TransactionDTO | null>(null);
  const [budgetDialogOpen, setBudgetDialogOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  async function refreshOverview(overrides?: {
    period?: string;
    account?: PaymentMethod | "ALL";
    range?: "7d" | "month" | "3m" | "6m";
  }) {
    const nextPeriod = overrides?.period ?? overview.period;
    const nextAccount = overrides?.account ?? overview.selectedAccount;
    const nextRange = overrides?.range ?? overview.trendRange;

    setLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams({
        period: nextPeriod,
        account: nextAccount,
        range: nextRange,
      });
      const res = await fetch(`/api/money/overview?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Failed");
      const data = (await res.json()) as { overview: MoneyOverviewDTO };
      setOverview(data.overview);
    } catch {
      setErrorMsg("Could not refresh money overview. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const budget = overview.overallBudget;
  const hasAnyTrendSpend = overview.spendingTrend.some(
    (p) => p.numericAmount > 0
  );

  return (
    <div className="mx-auto max-w-6xl min-w-0 space-y-6 overflow-x-hidden p-4 pb-24 sm:p-6 sm:pb-24 lg:p-8 lg:pb-12">
      {/* A. Header (Zero greetings / username) */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#E7EDF8]">
            Money Tracker
          </h1>
          <p className="mt-1 text-sm text-[#9AA8BE]">
            Your personal money overview.
          </p>
        </div>

        <MoneyNav />
      </div>

      {/* Month & Account Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#26344A] bg-[#0A101C] px-3.5 py-2.5">
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={loading}
            onClick={() =>
              void refreshOverview({
                period: shiftPeriod(overview.period, -1),
              })
            }
            aria-label="Previous month"
            className="h-8 w-8 text-[#9AA8BE] hover:bg-[#142033] hover:text-[#E7EDF8]"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="min-w-[130px] text-center text-sm font-semibold text-[#E7EDF8]">
            {formatMonthLabel(overview.period)}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={loading}
            onClick={() =>
              void refreshOverview({
                period: shiftPeriod(overview.period, 1),
              })
            }
            aria-label="Next month"
            className="h-8 w-8 text-[#9AA8BE] hover:bg-[#142033] hover:text-[#E7EDF8]"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        {overview.accounts.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => void refreshOverview({ account: "ALL" })}
              className={cn(
                "rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
                overview.selectedAccount === "ALL"
                  ? "bg-[#1C2A40] text-[#A9C9FF]"
                  : "text-[#9AA8BE] hover:text-[#E7EDF8]"
              )}
            >
              All Accounts
            </button>
            {overview.accounts.map((acc) => (
              <button
                key={acc.paymentMethod}
                type="button"
                onClick={() =>
                  void refreshOverview({ account: acc.paymentMethod })
                }
                className={cn(
                  "rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
                  overview.selectedAccount === acc.paymentMethod
                    ? "bg-[#1C2A40] text-[#A9C9FF]"
                    : "text-[#9AA8BE] hover:text-[#E7EDF8]"
                )}
              >
                {acc.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-[#F08080]/40 bg-[#F08080]/10 px-4 py-2.5 text-sm text-[#F08080]">
          {errorMsg}
        </div>
      )}

      {/* B. Four Clear Financial Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#26344A] bg-[#142033] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#9AA8BE]">
              Money Received
            </span>
            <ArrowUpRight className="h-4 w-4 text-[#55D99A]" />
          </div>
          <p className="mt-2 text-lg sm:text-2xl font-bold text-[#55D99A]">
            {formatCurrency(overview.summary.income, currency, locale)}
          </p>
          <p className="mt-1 text-xs text-[#9AA8BE]">
            This month • {overview.summary.incomeCount}{" "}
            {overview.summary.incomeCount === 1 ? "entry" : "entries"}
          </p>
        </div>

        <div className="rounded-2xl border border-[#26344A] bg-[#142033] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#9AA8BE]">
              Money Spent
            </span>
            <ArrowDownRight className="h-4 w-4 text-[#F08080]" />
          </div>
          <p className="mt-2 text-lg sm:text-2xl font-bold text-[#F08080]">
            {formatCurrency(overview.summary.expenses, currency, locale)}
          </p>
          <p className="mt-1 text-xs text-[#9AA8BE]">
            This month • {overview.summary.expenseCount}{" "}
            {overview.summary.expenseCount === 1 ? "entry" : "entries"}
          </p>
        </div>

        <div className="rounded-2xl border border-[#26344A] bg-[#142033] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#9AA8BE]">
              Remaining Budget
            </span>
            <Wallet className="h-4 w-4 text-[#A9C9FF]" />
          </div>
          {budget ? (
            <>
              <p
                className={cn(
                  "mt-2 text-lg sm:text-2xl font-bold",
                  budget.isOverspent ? "text-[#F08080]" : "text-[#E7EDF8]"
                )}
              >
                {budget.isOverspent
                  ? `-${formatCurrency(budget.remaining.replace("-", ""), currency, locale)}`
                  : formatCurrency(budget.remaining, currency, locale)}
              </p>
              <p className="mt-1 text-xs text-[#9AA8BE]">
                {budget.isOverspent
                  ? "Exceeded monthly limit"
                  : `Left of ${formatCurrency(budget.limitAmount, currency, locale)}`}
              </p>
            </>
          ) : (
            <>
              <p className="mt-2 text-lg sm:text-2xl font-bold text-[#E7EDF8]">
                Not set
              </p>
              <button
                type="button"
                onClick={() => setBudgetDialogOpen(true)}
                className="mt-1 text-xs font-medium text-[#A9C9FF] hover:underline"
              >
                Set monthly limit
              </button>
            </>
          )}
        </div>

        <Link
          href="/money/savings"
          className="rounded-2xl border border-[#26344A] bg-[#142033] p-4 transition-colors hover:border-[#80ABF5]/60"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#9AA8BE]">
              Total Savings
            </span>
            <PiggyBank className="h-4 w-4 text-[#A9C9FF]" />
          </div>
          <p className="mt-2 text-lg sm:text-2xl font-bold text-[#E7EDF8]">
            {formatCurrency(overview.totalSaved, currency, locale)}
          </p>
          <p className="mt-1 text-xs text-[#9AA8BE]">
            {overview.savingsGoalCount === 0
              ? "Create a savings goal"
              : `Across ${overview.savingsGoalCount} ${overview.savingsGoalCount === 1 ? "goal" : "goals"}`}
          </p>
        </Link>
      </div>

      {/* C. Compact Account Overview (Backed by actual PaymentMethod records) */}
      <section className="rounded-2xl border border-[#26344A] bg-[#0A101C] p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Landmark className="h-4 w-4 text-[#A9C9FF]" />
            <h2 className="text-sm font-semibold text-[#E7EDF8]">
              Your Accounts
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setAccountsExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1 text-xs text-[#9AA8BE] hover:text-[#E7EDF8]"
          >
            {accountsExpanded ? (
              <>
                Hide <ChevronUp className="h-3.5 w-3.5" />
              </>
            ) : (
              <>
                Show <ChevronDown className="h-3.5 w-3.5" />
              </>
            )}
          </button>
        </div>

        {accountsExpanded && (
          <div className="mt-3">
            {overview.accounts.length === 0 ? (
              <p className="text-xs text-[#9AA8BE]">
                Accounts like Bank, UPI, and Cash appear automatically as soon
                as you record transactions.
              </p>
            ) : (
              <div className="flex gap-3 overflow-x-auto pb-1 sm:grid sm:grid-cols-3 lg:grid-cols-4">
                {overview.accounts.map((acc) => {
                  const balDec = toDecimal(acc.balance);
                  const isNeg = balDec.lessThan(0);
                  return (
                    <Link
                      key={acc.paymentMethod}
                      href={`/money/transactions?account=${acc.paymentMethod}`}
                      className="min-w-[165px] shrink-0 rounded-xl border border-[#26344A] bg-[#142033] p-3.5 transition-colors hover:border-[#80ABF5]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-[#E7EDF8]">
                          {acc.label}
                        </span>
                        <span className="h-2 w-2 rounded-full bg-[#A9C9FF]" />
                      </div>
                      <p
                        className={cn(
                          "mt-1.5 text-base font-bold",
                          isNeg
                            ? "text-[#F08080]"
                            : balDec.greaterThan(0)
                              ? "text-[#55D99A]"
                              : "text-[#E7EDF8]"
                        )}
                      >
                        {formatCurrency(acc.balance, currency, locale)}
                      </p>
                      <p className="mt-0.5 text-xs text-[#9AA8BE]">
                        {acc.transactionCount}{" "}
                        {acc.transactionCount === 1
                          ? "transaction"
                          : "transactions"}
                      </p>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* D. Prominent Blue-Gradient Monthly Budget Card */}
      <MonthlyBudgetCard
        budget={budget}
        todayStr={overview.todayStr}
        currency={currency}
        onEditBudget={() => setBudgetDialogOpen(true)}
        onCreateBudget={() => setBudgetDialogOpen(true)}
      />

      {/* E. Simple Spending Trend + F. Recent Transactions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Spending Trend */}
        <section className="rounded-2xl border border-[#26344A] bg-[#0A101C] p-4 sm:p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#E7EDF8]">
                Spending Trend
              </h2>
              <p className="text-xs text-[#9AA8BE]">
                Money spent over time
              </p>
            </div>

            <div className="inline-flex rounded-xl border border-[#26344A] bg-[#142033] p-1">
              {TREND_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={loading}
                  onClick={() => void refreshOverview({ range: opt.id })}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
                    overview.trendRange === opt.id
                      ? "bg-[#1C2A40] text-[#A9C9FF]"
                      : "text-[#9AA8BE] hover:text-[#E7EDF8]"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4">
            {!mounted ? (
              <div className="h-[220px] w-full animate-pulse rounded-xl bg-[#142033]/50" />
            ) : !hasAnyTrendSpend ? (
              <div className="flex h-[220px] flex-col items-center justify-center rounded-xl border border-dashed border-[#26344A] p-6 text-center">
                <p className="text-sm font-medium text-[#E7EDF8]">
                  No spending recorded in this period
                </p>
                <p className="mt-1 text-xs text-[#9AA8BE]">
                  Your spending chart will appear after you record some
                  expenses.
                </p>
              </div>
            ) : (
              <div style={{ width: "100%", height: 220 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={overview.spendingTrend}
                    margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="overviewSpend" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#80ABF5" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#80ABF5" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#26344A"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="label"
                      stroke="#9AA8BE"
                      fontSize={11}
                      tickLine={false}
                    />
                    <YAxis
                      stroke="#9AA8BE"
                      fontSize={11}
                      tickLine={false}
                      width={56}
                      tickFormatter={(v) =>
                        formatCompactCurrency(Number(v ?? 0), currency, locale)
                      }
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0A101C",
                        borderColor: "#26344A",
                        borderRadius: "10px",
                        color: "#E7EDF8",
                        fontSize: "12px",
                      }}
                      formatter={(val) => [
                        formatCurrency(Number(val ?? 0), currency, locale),
                        "Money Spent",
                      ]}
                    />
                    <Area
                      type="monotone"
                      dataKey="numericAmount"
                      stroke="#A9C9FF"
                      strokeWidth={2}
                      fill="url(#overviewSpend)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </section>

        {/* Recent Transactions */}
        <section className="rounded-2xl border border-[#26344A] bg-[#0A101C] p-4 sm:p-5 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[#E7EDF8]">
                Recent Transactions
              </h2>
              <p className="text-xs text-[#9AA8BE]">Latest entries</p>
            </div>
            <Link
              href="/money/transactions"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#A9C9FF] hover:underline"
            >
              See All <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-4 space-y-2.5">
            {overview.recentTransactions.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#26344A] p-6 text-center">
                <p className="text-sm font-medium text-[#E7EDF8]">
                  No transactions yet
                </p>
                <p className="mt-1 text-xs text-[#9AA8BE]">
                  Add your first transaction to see where your money goes.
                </p>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    setEditingTx(null);
                    setTxDialogOpen(true);
                  }}
                  className="mt-3 bg-[#A9C9FF] text-[#05060B] hover:bg-[#80ABF5]"
                >
                  <Plus className="h-4 w-4" />
                  Add Transaction
                </Button>
              </div>
            ) : (
              overview.recentTransactions.map((tx) => {
                const isIncome = tx.type === "INCOME";
                const zoned = toZonedTime(new Date(tx.occurredAt), timezone);
                const dateLabel = format(zoned, "d MMM");
                return (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => {
                      setEditingTx(tx);
                      setTxDialogOpen(true);
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#26344A] bg-[#142033]/70 p-3 text-left transition-colors hover:border-[#80ABF5]/60"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <CategoryIcon
                        icon={tx.categoryIcon}
                        color={tx.categoryColor}
                        size="md"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-[#E7EDF8]">
                          {tx.title}
                        </p>
                        <p className="truncate text-xs text-[#9AA8BE]">
                          {tx.categoryName} •{" "}
                          {PAYMENT_METHOD_LABELS[tx.paymentMethod]} • {dateLabel}
                        </p>
                      </div>
                    </div>

                    <span
                      className={cn(
                        "shrink-0 text-sm font-bold tabular-nums",
                        isIncome ? "text-[#55D99A]" : "text-[#F08080]"
                      )}
                    >
                      {isIncome ? "+" : "-"}
                      {formatCurrency(tx.amount, currency, locale)}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* G. Prominent Floating '+' Add Transaction Button */}
      <button
        type="button"
        onClick={() => {
          setEditingTx(null);
          setTxDialogOpen(true);
        }}
        aria-label="Add transaction"
        title="Add Transaction"
        className="fixed bottom-20 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#A9C9FF] text-[#05060B] shadow-xl shadow-black/40 transition-transform hover:scale-105 hover:bg-[#80ABF5] active:scale-95 md:bottom-8 md:right-8"
      >
        <Plus className="h-6 w-6 stroke-[2.5]" />
      </button>

      {/* Modals */}
      <TransactionFormDialog
        open={txDialogOpen}
        onOpenChange={setTxDialogOpen}
        transaction={editingTx}
        categories={categories}
        timezone={timezone}
        currency={currency}
        defaultPaymentMethod={
          overview.selectedAccount === "ALL"
            ? "UPI"
            : overview.selectedAccount
        }
        onSaved={() => {
          void refreshOverview();
          router.refresh();
        }}
      />

      <BudgetFormDialog
        open={budgetDialogOpen}
        onOpenChange={setBudgetDialogOpen}
        period={overview.period}
        budget={budget}
        hasOverallBudget={!!budget}
        expenseCategories={categories.filter(
          (c) => !c.isArchived && c.type === "EXPENSE"
        )}
        existingCategoryIds={overview.categoryBudgets
          .map((b) => b.categoryId)
          .filter((id): id is string => !!id)}
        defaultThreshold={defaultThreshold}
        currency={currency}
        onSaved={() => {
          void refreshOverview();
          router.refresh();
        }}
      />
    </div>
  );
}
