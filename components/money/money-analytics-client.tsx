"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { endOfMonth, format, startOfMonth, subMonths } from "date-fns";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  Cell,
} from "recharts";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  PieChart as PieChartIcon,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MoneyNav } from "./money-nav";
import { CategoryIcon } from "./category-badge";
import {
  currencyLocale,
  formatCompactCurrency,
  formatCurrency,
  toDecimal,
} from "@/lib/finance/decimal";
import { parseLocalDateStr, shiftDateStr } from "@/lib/productivity/dates";
import { cn } from "@/lib/utils";
import type {
  FinancialAnalyticsDTO,
  SerializedCategoryBreakdown,
} from "@/types/money";

interface MoneyAnalyticsClientProps {
  initialAnalytics: FinancialAnalyticsDTO;
  todayStr: string;
  monthStartStr: string;
  monthEndStr: string;
  currency: string;
}

type DatePreset = "this_month" | "last_month" | "3m" | "custom";

export function MoneyAnalyticsClient({
  initialAnalytics,
  todayStr,
  monthStartStr,
  monthEndStr,
  currency,
}: MoneyAnalyticsClientProps) {
  const locale = currencyLocale(currency);
  const [analytics, setAnalytics] =
    useState<FinancialAnalyticsDTO>(initialAnalytics);
  const [preset, setPreset] = useState<DatePreset>("this_month");
  const [fromDate, setFromDate] = useState(initialAnalytics.fromDate);
  const [toDate, setToDate] = useState(initialAnalytics.toDate);
  const [months, setMonths] = useState(String(initialAnalytics.months));
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(
    null
  );
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  async function refreshAnalytics(
    nextFrom: string,
    nextTo: string,
    nextMonths: string
  ) {
    if (nextFrom > nextTo) {
      setErrorMsg("Start date must be on or before end date.");
      return;
    }

    setFromDate(nextFrom);
    setToDate(nextTo);
    setMonths(nextMonths);
    setLoading(true);
    setErrorMsg(null);

    try {
      const params = new URLSearchParams({
        fromDate: nextFrom,
        toDate: nextTo,
        months: nextMonths,
      });
      const res = await fetch(`/api/money/analytics?${params.toString()}`, {
        cache: "no-store",
      });
      const data = (await res.json()) as {
        analytics?: FinancialAnalyticsDTO;
        error?: string;
      };
      if (!res.ok || !data.analytics) {
        setErrorMsg(data.error ?? "Failed to load financial analytics.");
        return;
      }
      setAnalytics(data.analytics);
      setSelectedCategoryId(null);
    } catch {
      setErrorMsg("Network error while loading financial analytics.");
    } finally {
      setLoading(false);
    }
  }

  function applyLastMonth() {
    setPreset("last_month");
    const dt = subMonths(parseLocalDateStr(monthStartStr), 1);
    const f = format(startOfMonth(dt), "yyyy-MM-dd");
    const t = format(endOfMonth(dt), "yyyy-MM-dd");
    void refreshAnalytics(f, t, months);
  }

  function applyLast3Months() {
    setPreset("3m");
    const f = shiftDateStr(todayStr, -89);
    void refreshAnalytics(f, todayStr, months);
  }

  const selectedCategory: SerializedCategoryBreakdown | null =
    analytics.expenseBreakdown.find(
      (c) => c.categoryId === selectedCategoryId
    ) ?? null;

  const hasIncome = toDecimal(analytics.summary.income).greaterThan(0);

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 pb-24 sm:p-6 sm:pb-24 lg:p-8 lg:pb-12">
      {/* 1. Analytics Heading */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#E7EDF8]">
            Financial Analytics
          </h1>
          <p className="mt-1 text-sm text-[#9AA8BE]">
            Understand where your money goes with simple charts.
          </p>
        </div>

        <MoneyNav />
      </div>

      {/* 2. Date Filter */}
      <div className="rounded-2xl border border-[#26344A] bg-[#0A101C] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant={preset === "this_month" ? "default" : "outline"}
              disabled={loading}
              onClick={() => {
                setPreset("this_month");
                void refreshAnalytics(monthStartStr, monthEndStr, months);
              }}
              className={
                preset === "this_month"
                  ? "bg-[#A9C9FF] text-[#05060B] hover:bg-[#80ABF5]"
                  : "border-[#26344A] bg-[#142033]"
              }
            >
              This Month
            </Button>
            <Button
              type="button"
              size="sm"
              variant={preset === "last_month" ? "default" : "outline"}
              disabled={loading}
              onClick={applyLastMonth}
              className={
                preset === "last_month"
                  ? "bg-[#A9C9FF] text-[#05060B] hover:bg-[#80ABF5]"
                  : "border-[#26344A] bg-[#142033]"
              }
            >
              Last Month
            </Button>
            <Button
              type="button"
              size="sm"
              variant={preset === "3m" ? "default" : "outline"}
              disabled={loading}
              onClick={applyLast3Months}
              className={
                preset === "3m"
                  ? "bg-[#A9C9FF] text-[#05060B] hover:bg-[#80ABF5]"
                  : "border-[#26344A] bg-[#142033]"
              }
            >
              Last 3 Months
            </Button>
            <Button
              type="button"
              size="sm"
              variant={preset === "custom" ? "default" : "outline"}
              onClick={() => setPreset("custom")}
              className={
                preset === "custom"
                  ? "bg-[#A9C9FF] text-[#05060B] hover:bg-[#80ABF5]"
                  : "border-[#26344A] bg-[#142033]"
              }
            >
              Custom Date Range
            </Button>
          </div>
        </div>

        {preset === "custom" && (
          <div className="flex flex-wrap items-center gap-3 border-t border-[#26344A] pt-3 text-xs text-[#9AA8BE]">
            <div className="flex items-center gap-2">
              <span>From</span>
              <Input
                type="date"
                value={fromDate}
                aria-label="From date"
                onChange={(e) => {
                  if (e.target.value) {
                    void refreshAnalytics(e.target.value, toDate, months);
                  }
                }}
                className="h-8 w-auto border-[#26344A] bg-[#142033] text-xs"
              />
            </div>
            <div className="flex items-center gap-2">
              <span>To</span>
              <Input
                type="date"
                value={toDate}
                aria-label="To date"
                onChange={(e) => {
                  if (e.target.value) {
                    void refreshAnalytics(fromDate, e.target.value, months);
                  }
                }}
                className="h-8 w-auto border-[#26344A] bg-[#142033] text-xs"
              />
            </div>
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-[#F08080]/40 bg-[#F08080]/10 px-4 py-2.5 text-sm text-[#F08080]">
          {errorMsg}
        </div>
      )}

      {/* 3. Money Received & Money Spent Summary */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#26344A] bg-[#142033] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#9AA8BE]">
              Money Received
            </span>
            <ArrowUpRight className="h-4 w-4 text-[#55D99A]" />
          </div>
          <p className="mt-2 text-lg sm:text-2xl font-bold text-[#55D99A]">
            {formatCurrency(analytics.summary.income, currency, locale)}
          </p>
          <p className="mt-1 text-xs text-[#9AA8BE]">
            {analytics.summary.incomeCount}{" "}
            {analytics.summary.incomeCount === 1 ? "entry" : "entries"}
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
            {formatCurrency(analytics.summary.expenses, currency, locale)}
          </p>
          <p className="mt-1 text-xs text-[#9AA8BE]">
            {analytics.summary.expenseCount}{" "}
            {analytics.summary.expenseCount === 1 ? "entry" : "entries"}
          </p>
        </div>

        <div className="rounded-2xl border border-[#26344A] bg-[#142033] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#9AA8BE]">
              Difference
            </span>
            <Wallet className="h-4 w-4 text-[#A9C9FF]" />
          </div>
          <p className="mt-2 text-lg sm:text-2xl font-bold text-[#E7EDF8]">
            {formatCurrency(analytics.summary.balance, currency, locale)}
          </p>
          <p className="mt-1 text-xs text-[#9AA8BE]">Money in minus out</p>
        </div>

        <div className="rounded-2xl border border-[#26344A] bg-[#142033] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#9AA8BE]">
              Savings Rate
            </span>
            <TrendingUp className="h-4 w-4 text-[#A9C9FF]" />
          </div>
          <p className="mt-2 text-lg sm:text-2xl font-bold text-[#E7EDF8]">
            {hasIncome ? `${analytics.summary.savingsRate.toFixed(1)}%` : "—"}
          </p>
          <p className="mt-1 text-xs text-[#9AA8BE]">
            {hasIncome
              ? "Share of income kept"
              : "Record income to see rate"}
          </p>
        </div>
      </div>

      {/* 4. Interactive Expense Breakdown Donut Pie Chart */}
      <section className="rounded-2xl border border-[#26344A] bg-[#0A101C] p-5 sm:p-6">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <PieChartIcon className="h-5 w-5 text-[#A9C9FF]" />
            <h2 className="text-lg font-semibold text-[#E7EDF8]">
              Where Your Money Goes
            </h2>
          </div>
          <p className="text-xs text-[#9AA8BE]">
            This chart shows which categories use most of your money. Tap or
            click a slice to inspect it.
          </p>
        </div>

        {analytics.expenseBreakdown.length === 0 ? (
          <div className="mt-6 flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#26344A] px-6 py-12 text-center">
            <PieChartIcon className="h-10 w-10 text-[#9AA8BE]" />
            <p className="mt-3 text-sm font-semibold text-[#E7EDF8]">
              No expense data in this date range
            </p>
            <p className="mt-1 text-xs text-[#9AA8BE]">
              Your spending charts will appear after you record some
              transactions.
            </p>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
            {/* Interactive Donut Chart with Center Total */}
            <div className="relative flex flex-col items-center justify-center lg:col-span-6">
              {!mounted ? (
                <div className="h-[260px] w-full animate-pulse rounded-xl bg-[#142033]/50" />
              ) : (
                <div className="relative h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={analytics.expenseBreakdown}
                        dataKey="numericTotal"
                        nameKey="categoryName"
                        cx="50%"
                        cy="50%"
                        innerRadius={68}
                        outerRadius={104}
                        paddingAngle={2}
                        stroke="#0A101C"
                        strokeWidth={2}
                        onClick={(_data, index) => {
                          const clicked = analytics.expenseBreakdown[index];
                          if (!clicked) return;
                          setSelectedCategoryId((prev) =>
                            prev === clicked.categoryId
                              ? null
                              : clicked.categoryId
                          );
                        }}
                      >
                        {analytics.expenseBreakdown.map((item) => {
                          const isSelected =
                            selectedCategoryId === item.categoryId;
                          const isDimmed =
                            selectedCategoryId !== null && !isSelected;
                          return (
                            <Cell
                              key={item.categoryId}
                              fill={item.categoryColor}
                              fillOpacity={isDimmed ? 0.35 : 1}
                              style={{ cursor: "pointer" }}
                            />
                          );
                        })}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0A101C",
                          borderColor: "#26344A",
                          borderRadius: "10px",
                          color: "#E7EDF8",
                          fontSize: "12px",
                        }}
                        formatter={(val, _name, item) => {
                          const pct =
                            (item?.payload as SerializedCategoryBreakdown | undefined)
                              ?.percentage ?? 0;
                          return [
                            `${formatCurrency(Number(val ?? 0), currency, locale)} (${pct.toFixed(0)}%)`,
                            "Spent",
                          ];
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>

                  {/* Center Readout */}
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
                    <span className="text-[11px] font-medium uppercase tracking-wider text-[#9AA8BE]">
                      {selectedCategory
                        ? selectedCategory.categoryName
                        : "Total Spent"}
                    </span>
                    <span className="mt-0.5 text-base sm:text-lg font-bold text-[#E7EDF8]">
                      {formatCurrency(
                        selectedCategory
                          ? selectedCategory.total
                          : analytics.summary.expenses,
                        currency,
                        locale
                      )}
                    </span>
                    {selectedCategory && (
                      <span className="text-xs font-semibold text-[#A9C9FF]">
                        {selectedCategory.percentage.toFixed(0)}% of spending
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Interactive Selected Category Callout + Legend */}
            <div className="space-y-3 lg:col-span-6">
              {selectedCategory ? (
                <div className="rounded-2xl border border-[#A9C9FF]/50 bg-[#142033] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <CategoryIcon
                        icon={selectedCategory.categoryIcon}
                        color={selectedCategory.categoryColor}
                        size="lg"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-base font-bold text-[#E7EDF8]">
                          {selectedCategory.categoryName}
                        </p>
                        <p className="text-xs text-[#9AA8BE]">
                          {selectedCategory.transactionCount}{" "}
                          {selectedCategory.transactionCount === 1
                            ? "transaction"
                            : "transactions"}{" "}
                          • {selectedCategory.percentage.toFixed(1)}% of total
                          spending
                        </p>
                      </div>
                    </div>
                    <span className="text-lg font-bold text-[#E7EDF8] shrink-0">
                      {formatCurrency(selectedCategory.total, currency, locale)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      asChild
                      size="sm"
                      className="bg-[#A9C9FF] text-[#05060B] hover:bg-[#80ABF5] font-semibold"
                    >
                      <Link
                        href={`/money/transactions?categoryId=${selectedCategory.categoryId}&fromDate=${fromDate}&toDate=${toDate}`}
                      >
                        View Transactions
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedCategoryId(null)}
                      className="text-xs text-[#9AA8BE]"
                    >
                      Show All Categories
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-[#26344A] bg-[#142033]/50 px-3.5 py-2.5 text-xs text-[#9AA8BE]">
                  Tap any slice on the chart or category below to inspect details
                  and open its transactions.
                </div>
              )}

              {/* Compact Legend Pills */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {analytics.expenseBreakdown.map((item) => {
                  const active = selectedCategoryId === item.categoryId;
                  return (
                    <button
                      key={item.categoryId}
                      type="button"
                      onClick={() =>
                        setSelectedCategoryId((prev) =>
                          prev === item.categoryId ? null : item.categoryId
                        )
                      }
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors",
                        active
                          ? "border-[#A9C9FF] bg-[#1C2A40]"
                          : "border-[#26344A] bg-[#142033]/60 hover:border-[#80ABF5]/50"
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: item.categoryColor }}
                        />
                        <span className="truncate text-xs font-medium text-[#E7EDF8]">
                          {item.categoryName}
                        </span>
                      </div>
                      <span className="shrink-0 text-xs font-semibold text-[#9AA8BE]">
                        {item.percentage.toFixed(0)}%
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 5. Ordered Category Spending List */}
      {analytics.expenseBreakdown.length > 0 && (
        <section className="rounded-2xl border border-[#26344A] bg-[#0A101C] p-5 space-y-3">
          <h2 className="text-base font-semibold text-[#E7EDF8]">
            Category Spending Details
          </h2>
          <div className="space-y-2.5">
            {analytics.expenseBreakdown.map((item) => (
              <div
                key={item.categoryId}
                className="flex flex-col gap-2 rounded-xl border border-[#26344A] bg-[#142033]/70 p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <CategoryIcon
                    icon={item.categoryIcon}
                    color={item.categoryColor}
                    size="md"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-[#E7EDF8]">
                        {item.categoryName}
                      </span>
                      <span className="text-sm font-bold text-[#E7EDF8] sm:hidden">
                        {formatCurrency(item.total, currency, locale)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#0A101C]">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, item.percentage)}%`,
                          backgroundColor: item.categoryColor,
                        }}
                      />
                    </div>
                    <p className="mt-1 text-xs text-[#9AA8BE]">
                      {item.percentage.toFixed(0)}% of outgoing •{" "}
                      {item.transactionCount}{" "}
                      {item.transactionCount === 1
                        ? "transaction"
                        : "transactions"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 sm:justify-end shrink-0">
                  <span className="hidden text-sm font-bold text-[#E7EDF8] sm:inline">
                    {formatCurrency(item.total, currency, locale)}
                  </span>
                  <Link
                    href={`/money/transactions?categoryId=${item.categoryId}&fromDate=${fromDate}&toDate=${toDate}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#A9C9FF] hover:underline"
                  >
                    View Transactions <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 6. Money Received vs Money Spent */}
      <section className="rounded-2xl border border-[#26344A] bg-[#0A101C] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#E7EDF8]">
              Money Received vs Money Spent
            </h2>
            <p className="text-xs text-[#9AA8BE]">
              Monthly comparison over the last {months} months
            </p>
          </div>
          <Tabs
            value={months}
            onValueChange={(m) => void refreshAnalytics(fromDate, toDate, m)}
          >
            <TabsList>
              <TabsTrigger value="3">3 Months</TabsTrigger>
              <TabsTrigger value="6">6 Months</TabsTrigger>
              <TabsTrigger value="12">12 Months</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {!mounted ? (
          <div className="h-[250px] w-full animate-pulse rounded-xl bg-[#142033]/50" />
        ) : (
          <div style={{ width: "100%", height: 250 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={analytics.monthlyTrend}
                margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
              >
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
                  formatter={(val) =>
                    formatCurrency(Number(val ?? 0), currency, locale)
                  }
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Bar
                  dataKey="numericIncome"
                  name="Money Received"
                  fill="#55D99A"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="numericExpenses"
                  name="Money Spent"
                  fill="#F08080"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* 7. Daily Spending Trend */}
      <section className="rounded-2xl border border-[#26344A] bg-[#0A101C] p-5 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-[#E7EDF8]">
            Daily Spending Trend
          </h2>
          <p className="text-xs text-[#9AA8BE]">
            See which days you spend the most
          </p>
        </div>

        {!mounted ? (
          <div className="h-[220px] w-full animate-pulse rounded-xl bg-[#142033]/50" />
        ) : (
          <div style={{ width: "100%", height: 220 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={analytics.dailySpending}
                margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="spendBlue" x1="0" y1="0" x2="0" y2="1">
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
                  fill="url(#spendBlue)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>
    </div>
  );
}
