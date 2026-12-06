"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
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
  ArrowUpRight,
  ArrowDownRight,
  Wallet,
  PiggyBank,
  ArrowRight,
  SlidersHorizontal,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  currencyLocale,
  formatCompactCurrency,
  formatCurrency,
} from "@/lib/finance/decimal";
import type { DashboardFinanceSummaryDTO } from "@/types/money";

interface DashboardFinanceSectionProps {
  financeSummary: DashboardFinanceSummaryDTO | null;
}

export function DashboardFinanceSection({
  financeSummary,
}: DashboardFinanceSectionProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!financeSummary) return null;

  const { widgets, currency } = financeSummary;
  const anyCardEnabled =
    widgets.monthlyIncome ||
    widgets.monthlyExpenses ||
    widgets.balance ||
    widgets.savings;
  const anyWidgetEnabled = anyCardEnabled || widgets.miniChart;

  if (!anyWidgetEnabled) {
    return (
      <div className="rounded-xl border border-[#1E2630] bg-[#11151B] p-4 flex items-center justify-between gap-4">
        <p className="text-xs text-[#A0ADB8]">
          All dashboard finance widgets are hidden in your preferences.
        </p>
        <Button asChild size="sm" variant="outline">
          <Link href="/settings">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Customize
          </Link>
        </Button>
      </div>
    );
  }

  const locale = currencyLocale(currency);

  return (
    <section className="space-y-4 border-t border-[#1E2630] pt-6">
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#E2E8F0]">
            Money Snapshot
          </h2>
          <p className="text-xs text-[#4A5568]">
            Current month financial highlights ({currency})
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/settings"
            className="text-xs text-[#4A5568] hover:text-[#A0ADB8] transition-colors"
          >
            Customize widgets
          </Link>
          <Link
            href="/money"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#29D5F2] hover:underline"
          >
            Open Money Tracker <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </div>

      {/* Stat Cards */}
      {anyCardEnabled && (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {widgets.monthlyIncome && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-xs sm:text-sm font-medium text-[#A0ADB8]">
                  Monthly Income
                </CardTitle>
                <div className="rounded-lg bg-[#37D99A]/10 p-2">
                  <ArrowUpRight className="h-4 w-4 text-[#37D99A]" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-xl sm:text-2xl font-bold text-[#37D99A]">
                  {formatCurrency(financeSummary.income, currency, locale)}
                </div>
              </CardContent>
            </Card>
          )}

          {widgets.monthlyExpenses && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-xs sm:text-sm font-medium text-[#A0ADB8]">
                  Monthly Expenses
                </CardTitle>
                <div className="rounded-lg bg-[#EF4444]/10 p-2">
                  <ArrowDownRight className="h-4 w-4 text-[#EF4444]" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-xl sm:text-2xl font-bold text-[#EF4444]">
                  {formatCurrency(financeSummary.expenses, currency, locale)}
                </div>
              </CardContent>
            </Card>
          )}

          {widgets.balance && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-xs sm:text-sm font-medium text-[#A0ADB8]">
                  Net Balance
                </CardTitle>
                <div className="rounded-lg bg-[#29D5F2]/10 p-2">
                  <Wallet className="h-4 w-4 text-[#29D5F2]" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-xl sm:text-2xl font-bold text-[#E2E8F0]">
                  {formatCurrency(financeSummary.balance, currency, locale)}
                </div>
                <p className="mt-1 text-xs text-[#4A5568]">
                  Savings rate: {financeSummary.savingsRate.toFixed(0)}%
                </p>
              </CardContent>
            </Card>
          )}

          {widgets.savings && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-xs sm:text-sm font-medium text-[#A0ADB8]">
                  Total Saved
                </CardTitle>
                <div className="rounded-lg bg-[#9370FF]/10 p-2">
                  <PiggyBank className="h-4 w-4 text-[#9370FF]" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-xl sm:text-2xl font-bold text-[#E2E8F0]">
                  {formatCurrency(financeSummary.totalSaved, currency, locale)}
                </div>
                <p className="mt-1 text-xs text-[#4A5568]">
                  across {financeSummary.savingsGoalCount} goals
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Mini Spending Chart */}
      {widgets.miniChart && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="text-sm font-medium text-[#E2E8F0]">
                14-Day Spending Pulse
              </CardTitle>
              <p className="text-xs text-[#4A5568]">
                Daily expense totals
              </p>
            </div>
            <Link
              href="/money/analytics"
              className="text-xs font-medium text-[#29D5F2] hover:underline"
            >
              Full Analytics
            </Link>
          </CardHeader>
          <CardContent>
            {!mounted ? (
              <div className="h-[180px] w-full animate-pulse rounded-lg bg-[#11151B]" />
            ) : (
              <div style={{ width: "100%", height: 180 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={financeSummary.miniChart}
                    margin={{ top: 6, right: 8, left: 0, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="dashSpend" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#9370FF" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#9370FF" stopOpacity={0} />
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
                      fontSize={10}
                      tickLine={false}
                    />
                    <YAxis
                      stroke="#4A5568"
                      fontSize={10}
                      tickLine={false}
                      width={52}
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
                      stroke="#9370FF"
                      strokeWidth={2}
                      fill="url(#dashSpend)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </section>
  );
}
