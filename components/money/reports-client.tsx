"use client";

import { useState } from "react";
import { format, startOfMonth, endOfMonth, subMonths } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import { Download, FileText, Loader2, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MoneyNav } from "./money-nav";
import { PAYMENT_METHOD_LABELS } from "./transaction-form-dialog";
import { currencyLocale, formatCurrency } from "@/lib/finance/decimal";
import type {
  BudgetDTO,
  FinancialAnalyticsDTO,
  SavingsGoalDTO,
  TransactionDTO,
  TransactionListResponse,
} from "@/types/money";
import type { ReportTransactionType } from "@/types/finance";

interface ReportsClientProps {
  initialAnalytics: FinancialAnalyticsDTO;
  initialTransactions: TransactionDTO[];
  initialTotalCount: number;
  budgets: BudgetDTO[];
  savingsGoals: SavingsGoalDTO[];
  monthStartStr: string;
  monthEndStr: string;
  currency: string;
  timezone: string;
}

export function ReportsClient({
  initialAnalytics,
  initialTransactions,
  initialTotalCount,
  budgets,
  savingsGoals,
  monthStartStr,
  monthEndStr,
  currency,
  timezone,
}: ReportsClientProps) {
  const locale = currencyLocale(currency);

  const [fromDate, setFromDate] = useState(monthStartStr);
  const [toDate, setToDate] = useState(monthEndStr);
  const [reportType, setReportType] = useState<ReportTransactionType>("ALL");
  const [analytics, setAnalytics] =
    useState<FinancialAnalyticsDTO>(initialAnalytics);
  const [transactions, setTransactions] =
    useState<TransactionDTO[]>(initialTransactions);
  const [totalCount, setTotalCount] = useState(initialTotalCount);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function refreshPreview(
    nextFrom: string,
    nextTo: string,
    nextType: ReportTransactionType
  ) {
    if (nextFrom > nextTo) {
      setErrorMsg("From date must be on or before To date.");
      return;
    }

    setFromDate(nextFrom);
    setToDate(nextTo);
    setReportType(nextType);
    setLoading(true);
    setErrorMsg(null);

    try {
      const txParams = new URLSearchParams({
        fromDate: nextFrom,
        toDate: nextTo,
        limit: "50",
        page: "1",
      });
      if (nextType !== "ALL") txParams.set("type", nextType);

      const anaParams = new URLSearchParams({
        fromDate: nextFrom,
        toDate: nextTo,
        months: "6",
      });

      const [txRes, anaRes] = await Promise.all([
        fetch(`/api/money/transactions?${txParams.toString()}`, {
          cache: "no-store",
        }),
        fetch(`/api/money/analytics?${anaParams.toString()}`, {
          cache: "no-store",
        }),
      ]);

      if (!txRes.ok || !anaRes.ok) {
        throw new Error("Failed");
      }

      const txJson = (await txRes.json()) as TransactionListResponse;
      const anaJson = (await anaRes.json()) as {
        analytics: FinancialAnalyticsDTO;
      };

      setTransactions(txJson.transactions);
      setTotalCount(txJson.pagination.total);
      setAnalytics(anaJson.analytics);
    } catch {
      setErrorMsg("Could not refresh report preview.");
    } finally {
      setLoading(false);
    }
  }

  async function handleExportCSV() {
    if (fromDate > toDate) {
      setErrorMsg("From date must be on or before To date.");
      return;
    }

    setExporting(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams({
        fromDate,
        toDate,
        type: reportType,
      });
      const res = await fetch(
        `/api/money/reports/export?${params.toString()}`,
        {
          cache: "no-store",
        }
      );

      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error ?? "Export failed");
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `exacta-money-${reportType.toLowerCase()}-${fromDate}-to-${toDate}.csv`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to export CSV report."
      );
    } finally {
      setExporting(false);
    }
  }

  function applyLastMonth() {
    const [y, m] = monthStartStr.split("-").map(Number);
    const prev = subMonths(new Date(y, m - 1, 1), 1);
    void refreshPreview(
      format(startOfMonth(prev), "yyyy-MM-dd"),
      format(endOfMonth(prev), "yyyy-MM-dd"),
      reportType
    );
  }

  function applyYearToDate() {
    const year = monthStartStr.slice(0, 4);
    void refreshPreview(`${year}-01-01`, monthEndStr, reportType);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 pb-24 sm:p-6 sm:pb-24 lg:p-8 lg:pb-12">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between print:hidden">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#E7EDF8]">
            Financial Reports &amp; Exports
          </h1>
          <p className="mt-1 text-sm text-[#9AA8BE]">
            Download your money statement or print a clean summary.
          </p>
        </div>

        <MoneyNav />
      </div>

      {/* Controls */}
      <div className="rounded-2xl border border-[#26344A] bg-[#0A101C] p-4 space-y-4 print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={loading}
            onClick={() =>
              void refreshPreview(monthStartStr, monthEndStr, reportType)
            }
            className="border-[#26344A] bg-[#142033]"
          >
            This Month
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={loading}
            onClick={applyLastMonth}
            className="border-[#26344A] bg-[#142033]"
          >
            Last Month
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={loading}
            onClick={applyYearToDate}
            className="border-[#26344A] bg-[#142033]"
          >
            Year to Date
          </Button>
        </div>

        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-1.5">
            <Label htmlFor="rep-from" className="text-[#E7EDF8]">
              From Date
            </Label>
            <Input
              id="rep-from"
              type="date"
              value={fromDate}
              onChange={(e) => {
                if (e.target.value) {
                  void refreshPreview(e.target.value, toDate, reportType);
                }
              }}
              className="border-[#26344A] bg-[#142033]"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="rep-to" className="text-[#E7EDF8]">
              To Date
            </Label>
            <Input
              id="rep-to"
              type="date"
              value={toDate}
              onChange={(e) => {
                if (e.target.value) {
                  void refreshPreview(fromDate, e.target.value, reportType);
                }
              }}
              className="border-[#26344A] bg-[#142033]"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-[#E7EDF8]">Include</Label>
            <Select
              value={reportType}
              onValueChange={(v) =>
                void refreshPreview(fromDate, toDate, v as ReportTransactionType)
              }
            >
              <SelectTrigger className="border-[#26344A] bg-[#142033]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Transactions</SelectItem>
                <SelectItem value="INCOME">Money Received Only</SelectItem>
                <SelectItem value="EXPENSE">Money Spent Only</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Button
            type="button"
            onClick={() => void handleExportCSV()}
            disabled={exporting || loading}
            className="bg-[#A9C9FF] text-[#05060B] hover:bg-[#80ABF5] font-semibold"
          >
            {exporting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            Download CSV
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={() => window.print()}
            className="border-[#26344A] bg-[#142033]"
          >
            <Printer className="h-4 w-4" />
            Print Report
          </Button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-[#F08080]/40 bg-[#F08080]/10 px-4 py-2.5 text-sm text-[#F08080]">
          {errorMsg}
        </div>
      )}

      {/* Statement Header */}
      <div className="space-y-6 rounded-2xl border border-[#26344A] bg-[#0A101C] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#26344A] pb-4">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-[#A9C9FF]" />
            <div>
              <h2 className="text-base font-bold text-[#E7EDF8]">
                Money Report
              </h2>
              <p className="text-xs text-[#9AA8BE]">
                Period: {fromDate} to {toDate} • {currency}
              </p>
            </div>
          </div>
          <Badge variant="outline">{totalCount} entries</Badge>
        </div>

        {/* Summary */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-[#26344A] bg-[#142033] p-4">
            <p className="text-xs text-[#9AA8BE]">Money Received</p>
            <p className="mt-1 text-xl font-bold text-[#55D99A]">
              {formatCurrency(analytics.summary.income, currency, locale)}
            </p>
          </div>
          <div className="rounded-xl border border-[#26344A] bg-[#142033] p-4">
            <p className="text-xs text-[#9AA8BE]">Money Spent</p>
            <p className="mt-1 text-xl font-bold text-[#F08080]">
              {formatCurrency(analytics.summary.expenses, currency, locale)}
            </p>
          </div>
          <div className="rounded-xl border border-[#26344A] bg-[#142033] p-4">
            <p className="text-xs text-[#9AA8BE]">Difference</p>
            <p className="mt-1 text-xl font-bold text-[#E7EDF8]">
              {formatCurrency(analytics.summary.balance, currency, locale)}
            </p>
          </div>
        </div>

        {/* Category-wise Spending */}
        {analytics.expenseBreakdown.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-[#E7EDF8]">
              Where Your Money Goes
            </h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {analytics.expenseBreakdown.map((c) => (
                <div
                  key={c.categoryId}
                  className="flex items-center justify-between rounded-xl border border-[#26344A] bg-[#142033]/60 px-3 py-2 text-xs"
                >
                  <span className="truncate font-medium text-[#E7EDF8]">
                    {c.categoryName} ({c.percentage.toFixed(0)}%)
                  </span>
                  <span className="shrink-0 font-bold text-[#E7EDF8]">
                    {formatCurrency(c.total, currency, locale)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Budget & Savings Summaries */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-[#E7EDF8]">
              Budget Summary (This Month)
            </h3>
            {budgets.length === 0 ? (
              <p className="text-xs text-[#9AA8BE]">
                No budgets configured for this month.
              </p>
            ) : (
              <div className="space-y-1.5">
                {budgets.map((b) => (
                  <div
                    key={b.budgetId}
                    className="flex items-center justify-between rounded-xl border border-[#26344A] bg-[#142033]/60 px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-[#E7EDF8]">
                      {b.name || b.categoryName || "Monthly Budget"}
                    </span>
                    <span className="text-[#9AA8BE]">
                      {formatCurrency(b.spent, currency, locale)} /{" "}
                      {formatCurrency(b.limitAmount, currency, locale)} (
                      {Math.round(b.utilisation)}%)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-[#E7EDF8]">
              Savings Summary
            </h3>
            {savingsGoals.length === 0 ? (
              <p className="text-xs text-[#9AA8BE]">No savings goals yet.</p>
            ) : (
              <div className="space-y-1.5">
                {savingsGoals.map((g) => (
                  <div
                    key={g.goalId}
                    className="flex items-center justify-between rounded-xl border border-[#26344A] bg-[#142033]/60 px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-[#E7EDF8]">{g.name}</span>
                    <span className="text-[#9AA8BE]">
                      {formatCurrency(g.currentAmount, currency, locale)} of{" "}
                      {formatCurrency(g.targetAmount, currency, locale)} (
                      {g.percentage.toFixed(0)}%)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Transaction History Table */}
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-[#E7EDF8]">
            Your Transactions ({Math.min(transactions.length, 50)} of{" "}
            {totalCount})
          </h3>
          {transactions.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#9AA8BE]">
              No transactions match this period.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#26344A] text-left text-xs text-[#9AA8BE]">
                    <th className="py-2 pr-4">Date</th>
                    <th className="py-2 pr-4">Title</th>
                    <th className="py-2 pr-4">Category</th>
                    <th className="py-2 pr-4">Account</th>
                    <th className="py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#26344A]">
                  {transactions.map((tx) => {
                    const zoned = toZonedTime(
                      new Date(tx.occurredAt),
                      timezone
                    );
                    return (
                      <tr key={tx.id}>
                        <td className="whitespace-nowrap py-2.5 pr-4 text-xs text-[#9AA8BE]">
                          {format(zoned, "MMM d, yyyy")}
                        </td>
                        <td className="py-2.5 pr-4 font-medium text-[#E7EDF8]">
                          {tx.title}
                        </td>
                        <td className="py-2.5 pr-4 text-xs text-[#9AA8BE]">
                          {tx.categoryName}
                        </td>
                        <td className="py-2.5 pr-4 text-xs text-[#9AA8BE]">
                          {PAYMENT_METHOD_LABELS[tx.paymentMethod]}
                        </td>
                        <td
                          className={`whitespace-nowrap py-2.5 text-right font-semibold tabular-nums ${
                            tx.type === "INCOME"
                              ? "text-[#55D99A]"
                              : "text-[#F08080]"
                          }`}
                        >
                          {tx.type === "INCOME" ? "+" : "-"}
                          {formatCurrency(tx.amount, currency, locale)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
