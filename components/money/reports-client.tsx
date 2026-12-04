"use client";

import { useState } from "react";
import { format, startOfMonth, endOfMonth, subMonths } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import {
  Download,
  Printer,
  FileText,
  Loader2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  FinancialAnalyticsDTO,
  TransactionDTO,
  TransactionListResponse,
} from "@/types/money";
import type { ReportTransactionType } from "@/types/finance";

interface ReportsClientProps {
  initialAnalytics: FinancialAnalyticsDTO;
  initialTransactions: TransactionDTO[];
  initialTotalCount: number;
  monthStartStr: string;
  monthEndStr: string;
  currency: string;
  timezone: string;
}

export function ReportsClient({
  initialAnalytics,
  initialTransactions,
  initialTotalCount,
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
      const res = await fetch(`/api/money/reports/export?${params.toString()}`, {
        cache: "no-store",
      });

      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error ?? "Export failed");
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `consistency-money-${reportType.toLowerCase()}-${fromDate}-to-${toDate}.csv`;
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
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-[#E2E8F0]">
            Financial Reports &amp; Exports
          </h1>
          <p className="mt-1 text-sm text-[#A0ADB8]">
            Generate statement previews and export RFC-4180 CSV reports.
          </p>
        </div>

        <MoneyNav />
      </div>

      {/* Controls */}
      <Card className="print:hidden">
        <CardContent className="p-4 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={loading}
              onClick={() =>
                void refreshPreview(monthStartStr, monthEndStr, reportType)
              }
            >
              This Month
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={loading}
              onClick={applyLastMonth}
            >
              Last Month
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={loading}
              onClick={applyYearToDate}
            >
              Year to Date
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5 items-end">
            <div className="space-y-1.5">
              <Label htmlFor="rep-from">From Date</Label>
              <Input
                id="rep-from"
                type="date"
                value={fromDate}
                onChange={(e) => {
                  if (e.target.value) {
                    void refreshPreview(e.target.value, toDate, reportType);
                  }
                }}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rep-to">To Date</Label>
              <Input
                id="rep-to"
                type="date"
                value={toDate}
                onChange={(e) => {
                  if (e.target.value) {
                    void refreshPreview(fromDate, e.target.value, reportType);
                  }
                }}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Transaction Type</Label>
              <Select
                value={reportType}
                onValueChange={(v) =>
                  void refreshPreview(
                    fromDate,
                    toDate,
                    v as ReportTransactionType
                  )
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Transactions</SelectItem>
                  <SelectItem value="INCOME">Income Only</SelectItem>
                  <SelectItem value="EXPENSE">Expenses Only</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Button
              type="button"
              disabled={exporting}
              onClick={() => void handleExportCSV()}
              className="w-full"
            >
              {exporting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Exporting...
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  Download CSV
                </>
              )}
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={() => window.print()}
              className="w-full"
            >
              <Printer className="h-4 w-4" />
              Print Report
            </Button>
          </div>
        </CardContent>
      </Card>

      {errorMsg && (
        <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-2.5 text-sm text-[#EF4444]">
          {errorMsg}
        </div>
      )}

      {/* Statement Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-[#A0ADB8]">
              Period Income
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold text-[#37D99A]">
              {formatCurrency(analytics.summary.income, currency, locale)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-[#A0ADB8]">
              Period Expenses
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold text-[#EF4444]">
              {formatCurrency(analytics.summary.expenses, currency, locale)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-[#A0ADB8]">
              Net Savings
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold text-[#E2E8F0]">
              {formatCurrency(analytics.summary.balance, currency, locale)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-[#A0ADB8]">
              Matching Records
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold text-[#29D5F2]">
              {totalCount}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Ledger Preview */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileText className="h-4 w-4 text-[#29D5F2]" />
              Report Ledger Preview ({fromDate} to {toDate})
            </CardTitle>
            <p className="mt-0.5 text-xs text-[#4A5568]">
              Showing up to 50 rows; CSV download includes every matching record.
            </p>
          </div>
          <Badge variant="outline">{reportType}</Badge>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="h-40 animate-pulse rounded-lg bg-[#11151B]" />
          ) : transactions.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#4A5568]">
              No matching transactions in this range.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#1E2630] text-xs uppercase text-[#4A5568]">
                    <th className="py-2.5 pr-4">Date</th>
                    <th className="py-2.5 pr-4">Title</th>
                    <th className="py-2.5 pr-4">Category</th>
                    <th className="py-2.5 pr-4">Method</th>
                    <th className="py-2.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E2630]">
                  {transactions.map((tx) => {
                    const isIncome = tx.type === "INCOME";
                    return (
                      <tr key={tx.id}>
                        <td className="py-2.5 pr-4 text-xs text-[#A0ADB8] whitespace-nowrap">
                          {format(
                            toZonedTime(new Date(tx.occurredAt), timezone),
                            "yyyy-MM-dd"
                          )}
                        </td>
                        <td className="py-2.5 pr-4 font-medium text-[#E2E8F0]">
                          {tx.title}
                        </td>
                        <td className="py-2.5 pr-4 text-xs text-[#A0ADB8]">
                          {tx.categoryName}
                        </td>
                        <td className="py-2.5 pr-4 text-xs text-[#4A5568]">
                          {PAYMENT_METHOD_LABELS[tx.paymentMethod]}
                        </td>
                        <td
                          className={`py-2.5 text-right font-semibold tabular-nums whitespace-nowrap ${
                            isIncome ? "text-[#37D99A]" : "text-[#EF4444]"
                          }`}
                        >
                          {isIncome ? "+" : "−"}
                          {formatCurrency(tx.amount, currency, locale)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
