"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import {
  Plus,
  Search,
  ArrowUpRight,
  ArrowDownRight,
  Wallet,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Tags,
  X,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MoneyNav } from "./money-nav";
import {
  PAYMENT_METHOD_LABELS,
  TransactionFormDialog,
} from "./transaction-form-dialog";
import { currencyLocale, formatCurrency } from "@/lib/finance/decimal";
import type {
  CategoryDTO,
  TransactionDTO,
  TransactionListResponse,
} from "@/types/money";

interface TransactionsClientProps {
  initialData: TransactionListResponse;
  categories: CategoryDTO[];
  currency: string;
  timezone: string;
}

export function TransactionsClient({
  initialData,
  categories,
  currency,
  timezone,
}: TransactionsClientProps) {
  const router = useRouter();
  const locale = currencyLocale(currency);

  const [data, setData] = useState<TransactionListResponse>(initialData);
  const [loading, setLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<TransactionDTO | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [methodFilter, setMethodFilter] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);

  const fetchTransactions = useCallback(
    async (overrides?: {
      page?: number;
      search?: string;
      type?: string;
      categoryId?: string;
      paymentMethod?: string;
      fromDate?: string;
      toDate?: string;
    }) => {
      const nextPage = overrides?.page ?? page;
      const qSearch = overrides?.search ?? search;
      const qType = overrides?.type ?? typeFilter;
      const qCat = overrides?.categoryId ?? categoryFilter;
      const qMethod = overrides?.paymentMethod ?? methodFilter;
      const qFrom = overrides?.fromDate ?? fromDate;
      const qTo = overrides?.toDate ?? toDate;

      const params = new URLSearchParams();
      params.set("page", String(nextPage));
      params.set("limit", "15");
      if (qSearch.trim()) params.set("search", qSearch.trim());
      if (qType !== "ALL") params.set("type", qType);
      if (qCat !== "ALL") params.set("categoryId", qCat);
      if (qMethod !== "ALL") params.set("paymentMethod", qMethod);
      if (qFrom) params.set("fromDate", qFrom);
      if (qTo) params.set("toDate", qTo);

      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetch(`/api/money/transactions?${params.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) throw new Error("Failed");
        const nextData = (await res.json()) as TransactionListResponse;
        setData(nextData);
        setPage(nextPage);
      } catch {
        setErrorMsg("Failed to fetch transactions.");
      } finally {
        setLoading(false);
      }
    },
    [page, search, typeFilter, categoryFilter, methodFilter, fromDate, toDate]
  );

  function clearFilters() {
    setSearch("");
    setTypeFilter("ALL");
    setCategoryFilter("ALL");
    setMethodFilter("ALL");
    setFromDate("");
    setToDate("");
    void fetchTransactions({
      page: 1,
      search: "",
      type: "ALL",
      categoryId: "ALL",
      paymentMethod: "ALL",
      fromDate: "",
      toDate: "",
    });
  }

  async function handleDelete(tx: TransactionDTO) {
    if (!window.confirm(`Delete transaction "${tx.title}"?`)) return;
    setBusyId(tx.id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/money/transactions/${tx.id}`, {
        method: "DELETE",
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Failed");
      await fetchTransactions();
      router.refresh();
    } catch {
      setErrorMsg("Could not delete transaction.");
    } finally {
      setBusyId(null);
    }
  }

  const hasActiveFilters =
    !!search.trim() ||
    typeFilter !== "ALL" ||
    categoryFilter !== "ALL" ||
    methodFilter !== "ALL" ||
    !!fromDate ||
    !!toDate;

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#E2E8F0]">Transactions</h1>
          <p className="mt-1 text-sm text-[#A0ADB8]">
            Log income and expenses with precision decimal tracking.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <MoneyNav />
          <Button asChild variant="outline" size="sm">
            <Link href="/money/categories">
              <Tags className="h-4 w-4" />
              Categories
            </Link>
          </Button>
          <Button
            onClick={() => {
              setEditingTx(null);
              setDialogOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add Transaction
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-medium text-[#A0ADB8]">
              Filtered Income
            </CardTitle>
            <ArrowUpRight className="h-4 w-4 text-[#37D99A]" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold text-[#37D99A]">
              {formatCurrency(data.summary.income, currency, locale)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-medium text-[#A0ADB8]">
              Filtered Expenses
            </CardTitle>
            <ArrowDownRight className="h-4 w-4 text-[#EF4444]" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold text-[#EF4444]">
              {formatCurrency(data.summary.expenses, currency, locale)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-medium text-[#A0ADB8]">
              Net Balance
            </CardTitle>
            <Wallet className="h-4 w-4 text-[#29D5F2]" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold text-[#E2E8F0]">
              {formatCurrency(data.summary.balance, currency, locale)}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <div className="relative lg:col-span-2">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4A5568]" />
              <Input
                placeholder="Search title, description, notes..."
                value={search}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearch(val);
                  void fetchTransactions({ page: 1, search: val });
                }}
                className="pl-9"
              />
            </div>

            <Select
              value={typeFilter}
              onValueChange={(v) => {
                setTypeFilter(v);
                void fetchTransactions({ page: 1, type: v });
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Types</SelectItem>
                <SelectItem value="EXPENSE">Expenses</SelectItem>
                <SelectItem value="INCOME">Income</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={categoryFilter}
              onValueChange={(v) => {
                setCategoryFilter(v);
                void fetchTransactions({ page: 1, categoryId: v });
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Categories</SelectItem>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name} ({c.type === "INCOME" ? "In" : "Ex"})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={methodFilter}
              onValueChange={(v) => {
                setMethodFilter(v);
                void fetchTransactions({ page: 1, paymentMethod: v });
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Payment Method" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Methods</SelectItem>
                {Object.entries(PAYMENT_METHOD_LABELS).map(([k, label]) => (
                  <SelectItem key={k} value={k}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="flex gap-2">
              {hasActiveFilters && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={clearFilters}
                  className="w-full"
                >
                  <X className="h-4 w-4" />
                  Clear
                </Button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-[#A0ADB8]">
            <div className="flex items-center gap-2">
              <span>From:</span>
              <Input
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  void fetchTransactions({ page: 1, fromDate: e.target.value });
                }}
                className="h-8 w-auto text-xs"
              />
            </div>
            <div className="flex items-center gap-2">
              <span>To:</span>
              <Input
                type="date"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value);
                  void fetchTransactions({ page: 1, toDate: e.target.value });
                }}
                className="h-8 w-auto text-xs"
              />
            </div>
            <span className="ml-auto text-[#4A5568]">
              {data.pagination.total} matching transactions
            </span>
          </div>
        </CardContent>
      </Card>

      {errorMsg && (
        <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-2.5 text-sm text-[#EF4444]">
          {errorMsg}
        </div>
      )}

      {/* Transactions List */}
      {loading ? (
        <div className="space-y-2.5">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-16 animate-pulse rounded-xl border border-[#1E2630] bg-[#151B23]"
            />
          ))}
        </div>
      ) : data.transactions.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Wallet className="h-10 w-10 text-[#4A5568]" />
            <p className="mt-3 text-base font-medium text-[#E2E8F0]">
              No transactions found
            </p>
            <p className="mt-1 text-sm text-[#4A5568]">
              {hasActiveFilters
                ? "Try clearing or widening your filters."
                : "Add your first income or expense transaction."}
            </p>
            {!hasActiveFilters && (
              <Button
                className="mt-4"
                onClick={() => {
                  setEditingTx(null);
                  setDialogOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Add Transaction
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {data.transactions.map((tx) => {
            const zoned = toZonedTime(new Date(tx.occurredAt), timezone);
            const dateLabel = format(zoned, "MMM d, yyyy • h:mm a");
            const isIncome = tx.type === "INCOME";

            return (
              <Card key={tx.id}>
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[#E2E8F0] truncate">
                        {tx.title}
                      </span>
                      <Badge variant="outline" className="text-[11px]">
                        {tx.categoryName}
                      </Badge>
                      <Badge variant="secondary" className="text-[11px]">
                        {PAYMENT_METHOD_LABELS[tx.paymentMethod]}
                      </Badge>
                    </div>
                    <p className="text-xs text-[#4A5568]">
                      {dateLabel}
                      {tx.description ? ` — ${tx.description}` : ""}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <span
                      className={`text-base font-bold tabular-nums ${
                        isIncome ? "text-[#37D99A]" : "text-[#EF4444]"
                      }`}
                    >
                      {isIncome ? "+" : "−"}
                      {formatCurrency(tx.amount, currency, locale)}
                    </span>

                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          setEditingTx(tx);
                          setDialogOpen(true);
                        }}
                        title="Edit transaction"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={busyId === tx.id}
                        onClick={() => handleDelete(tx)}
                        title="Delete transaction"
                        className="hover:text-[#EF4444]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {data.pagination.totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <p className="text-xs text-[#4A5568]">
            Page {data.pagination.page} of {data.pagination.totalPages}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1 || loading}
              onClick={() => void fetchTransactions({ page: page - 1 })}
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= data.pagination.totalPages || loading}
              onClick={() => void fetchTransactions({ page: page + 1 })}
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      <TransactionFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        transaction={editingTx}
        categories={categories}
        timezone={timezone}
        currency={currency}
        onSaved={() => {
          void fetchTransactions();
          router.refresh();
        }}
      />
    </div>
  );
}
