"use client";

import { useEffect, useState } from "react";
import {
  ResponsiveContainer,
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
  ArrowUpRight,
  ArrowDownRight,
  Wallet,
  TrendingUp,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MoneyNav } from "./money-nav";
import {
  currencyLocale,
  formatCompactCurrency,
  formatCurrency,
} from "@/lib/finance/decimal";
import { shiftDateStr } from "@/lib/productivity/dates";
import type { FinancialAnalyticsDTO } from "@/types/money";

const CATEGORY_COLORS = [
  "#29D5F2",
  "#37D99A",
  "#9370FF",
  "#367CF7",
  "#F5A623",
  "#F97316",
  "#EF4444",
];

interface MoneyAnalyticsClientProps {
  initialAnalytics: FinancialAnalyticsDTO;
  todayStr: string;
  monthStartStr: string;
  monthEndStr: string;
  currency: string;
}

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
  const [fromDate, setFromDate] = useState(initialAnalytics.fromDate);
  const [toDate, setToDate] = useState(initialAnalytics.toDate);
  const [months, setMonths] = useState(String(initialAnalytics.months));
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
    } catch {
      setErrorMsg("Network error while loading financial analytics.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#E2E8F0]">
            Financial Analytics
          </h1>
          <p className="mt-1 text-sm text-[#A0ADB8]">
            Cash flow trends, daily spending, and category distribution.
          </p>
        </div>

        <MoneyNav />
      </div>

      {/* Filters Bar */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={loading}
              onClick={() =>
                void refreshAnalytics(monthStartStr, monthEndStr, months)
              }
            >
              This Month
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={loading}
              onClick={() =>
                void refreshAnalytics(
                  shiftDateStr(todayStr, -29),
                  todayStr,
                  months
                )
              }
            >
              Last 30 Days
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={loading}
              onClick={() =>
                void refreshAnalytics(
                  shiftDateStr(todayStr, -89),
                  todayStr,
                  months
                )
              }
            >
              Last 90 Days
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 text-xs text-[#A0ADB8]">
              <span>From</span>
              <Input
                type="date"
                value={fromDate}
                onChange={(e) => {
                  if (e.target.value) {
                    void refreshAnalytics(e.target.value, toDate, months);
                  }
                }}
                className="h-8 w-auto text-xs"
              />
              <span>To</span>
              <Input
                type="date"
                value={toDate}
                onChange={(e) => {
                  if (e.target.value) {
                    void refreshAnalytics(fromDate, e.target.value, months);
                  }
                }}
                className="h-8 w-auto text-xs"
              />
            </div>

            <Tabs
              value={months}
              onValueChange={(v) => void refreshAnalytics(fromDate, toDate, v)}
            >
              <TabsList className="h-8">
                <TabsTrigger value="3" className="text-xs px-2.5 py-1">
                  3M
                </TabsTrigger>
                <TabsTrigger value="6" className="text-xs px-2.5 py-1">
                  6M
                </TabsTrigger>
                <TabsTrigger value="12" className="text-xs px-2.5 py-1">
                  12M
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </CardContent>
      </Card>

      {errorMsg && (
        <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-2.5 text-sm text-[#EF4444]">
          {errorMsg}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs sm:text-sm font-medium text-[#A0ADB8]">
              Income
            </CardTitle>
            <ArrowUpRight className="h-4 w-4 text-[#37D99A]" />
          </CardHeader>
          <CardContent>
            <div className="text-xl sm:text-2xl font-bold text-[#37D99A]">
              {formatCurrency(analytics.summary.income, currency, locale)}
            </div>
            <p className="mt-1 text-xs text-[#4A5568]">
              {analytics.summary.incomeCount} entries
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs sm:text-sm font-medium text-[#A0ADB8]">
              Expenses
            </CardTitle>
            <ArrowDownRight className="h-4 w-4 text-[#EF4444]" />
          </CardHeader>
          <CardContent>
            <div className="text-xl sm:text-2xl font-bold text-[#EF4444]">
              {formatCurrency(analytics.summary.expenses, currency, locale)}
            </div>
            <p className="mt-1 text-xs text-[#4A5568]">
              {analytics.summary.expenseCount} entries
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs sm:text-sm font-medium text-[#A0ADB8]">
              Net Balance
            </CardTitle>
            <Wallet className="h-4 w-4 text-[#29D5F2]" />
          </CardHeader>
          <CardContent>
            <div className="text-xl sm:text-2xl font-bold text-[#E2E8F0]">
              {formatCurrency(analytics.summary.balance, currency, locale)}
            </div>
            <p className="mt-1 text-xs text-[#4A5568]">selected range</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs sm:text-sm font-medium text-[#A0ADB8]">
              Savings Rate
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-[#9370FF]" />
          </CardHeader>
          <CardContent>
            <div className="text-xl sm:text-2xl font-bold text-[#E2E8F0]">
              {analytics.summary.savingsRate.toFixed(1)}%
            </div>
            <p className="mt-1 text-xs text-[#4A5568]">of total income</p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              Income vs Expenses ({analytics.months} Months)
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!mounted ? (
              <div className="h-[260px] w-full animate-pulse rounded-lg bg-[#11151B]" />
            ) : (
              <div style={{ width: "100%", height: 260 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={analytics.monthlyTrend}
                    margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#1E2630"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="label"
                      stroke="#4A5568"
                      fontSize={11}
                      tickLine={false}
                    />
                    <YAxis
                      stroke="#4A5568"
                      fontSize={11}
                      tickLine={false}
                      width={56}
                      tickFormatter={(v) =>
                        formatCompactCurrency(Number(v ?? 0), currency, locale)
                      }
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#11151B",
                        borderColor: "#1E2630",
                        borderRadius: "8px",
                        color: "#E2E8F0",
                        fontSize: "12px",
                      }}
                      formatter={(val) =>
                        formatCurrency(Number(val ?? 0), currency, locale)
                      }
                    />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Bar
                      dataKey="numericIncome"
                      name="Income"
                      fill="#37D99A"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="numericExpenses"
                      name="Expenses"
                      fill="#EF4444"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Daily Spending Trend</CardTitle>
          </CardHeader>
          <CardContent>
            {!mounted ? (
              <div className="h-[260px] w-full animate-pulse rounded-lg bg-[#11151B]" />
            ) : (
              <div style={{ width: "100%", height: 260 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={analytics.dailySpending}
                    margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="spendCyan" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#29D5F2" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#29D5F2" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#1E2630"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="label"
                      stroke="#4A5568"
                      fontSize={11}
                      tickLine={false}
                    />
                    <YAxis
                      stroke="#4A5568"
                      fontSize={11}
                      tickLine={false}
                      width={56}
                      tickFormatter={(v) =>
                        formatCompactCurrency(Number(v ?? 0), currency, locale)
                      }
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#11151B",
                        borderColor: "#1E2630",
                        borderRadius: "8px",
                        color: "#E2E8F0",
                        fontSize: "12px",
                      }}
                      formatter={(val) => [
                        formatCurrency(Number(val ?? 0), currency, locale),
                        "Spent",
                      ]}
                    />
                    <Area
                      type="monotone"
                      dataKey="numericAmount"
                      stroke="#29D5F2"
                      strokeWidth={2}
                      fill="url(#spendCyan)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Category Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              Expense Breakdown by Category
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {analytics.expenseBreakdown.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#4A5568]">
                No expense transactions in this date range.
              </p>
            ) : (
              <>
                {mounted && (
                  <div style={{ width: "100%", height: 220 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={analytics.expenseBreakdown.slice(0, 7)}
                        layout="vertical"
                        margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="#1E2630"
                          horizontal={false}
                        />
                        <XAxis
                          type="number"
                          stroke="#4A5568"
                          fontSize={11}
                          tickFormatter={(v) =>
                            formatCompactCurrency(
                              Number(v ?? 0),
                              currency,
                              locale
                            )
                          }
                        />
                        <YAxis
                          type="category"
                          dataKey="categoryName"
                          width={120}
                          stroke="#A0ADB8"
                          fontSize={11}
                          tickLine={false}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "#11151B",
                            borderColor: "#1E2630",
                            borderRadius: "8px",
                            color: "#E2E8F0",
                            fontSize: "12px",
                          }}
                          formatter={(val) => [
                            formatCurrency(Number(val ?? 0), currency, locale),
                            "Total",
                          ]}
                        />
                        <Bar dataKey="numericTotal" radius={[0, 4, 4, 0]}>
                          {analytics.expenseBreakdown
                            .slice(0, 7)
                            .map((entry, idx) => (
                              <Cell
                                key={entry.categoryId}
                                fill={
                                  CATEGORY_COLORS[idx % CATEGORY_COLORS.length]
                                }
                              />
                            ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}

                <div className="space-y-2.5 pt-2">
                  {analytics.expenseBreakdown.map((item, idx) => (
                    <div key={item.categoryId} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#E2E8F0]">
                          {item.categoryName}{" "}
                          <span className="text-[#4A5568]">
                            ({item.transactionCount})
                          </span>
                        </span>
                        <span className="text-[#A0ADB8] tabular-nums">
                          {formatCurrency(item.total, currency, locale)} •{" "}
                          {item.percentage.toFixed(1)}%
                        </span>
                      </div>
                      <Progress
                        value={item.percentage}
                        className="h-1.5"
                        indicatorClassName={
                          idx === 0 ? "bg-[#29D5F2]" : "bg-[#367CF7]"
                        }
                      />
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Income Sources</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {analytics.incomeBreakdown.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#4A5568]">
                No income transactions in this date range.
              </p>
            ) : (
              analytics.incomeBreakdown.map((item) => (
                <div
                  key={item.categoryId}
                  className="rounded-lg border border-[#1E2630] bg-[#11151B] p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-[#E2E8F0]">
                      {item.categoryName}
                    </span>
                    <span className="font-semibold text-[#37D99A] tabular-nums">
                      {formatCurrency(item.total, currency, locale)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-[#4A5568]">
                    <span>{item.transactionCount} entries</span>
                    <span>{item.percentage.toFixed(1)}%</span>
                  </div>
                  <Progress
                    value={item.percentage}
                    className="h-1.5"
                    indicatorClassName="bg-[#37D99A]"
                  />
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
