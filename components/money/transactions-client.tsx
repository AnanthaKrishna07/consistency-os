"use client";

import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { addMonths, endOfMonth, format, startOfMonth, subMonths } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  SlidersHorizontal,
  Wallet,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MoneyNav } from "./money-nav";
import { CategoryIcon } from "./category-badge";
import {
  PAYMENT_METHOD_LABELS,
  TransactionFormDialog,
} from "./transaction-form-dialog";
import { currencyLocale, formatCurrency } from "@/lib/finance/decimal";
import { getLocalTodayStr, shiftDateStr } from "@/lib/productivity/dates";
import { cn } from "@/lib/utils";
import type {
  CategoryDTO,
  TransactionDTO,
  TransactionListResponse,
} from "@/types/money";
import type { PaymentMethod } from "@prisma/client";

interface TransactionsClientProps {
  initialData: TransactionListResponse;
  categories: CategoryDTO[];
  currency: string;
  timezone: string;
  currentPeriod: string;
  initialFilters?: {
    type: string;
    categoryId: string;
    paymentMethod: string;
    fromDate: string;
    toDate: string;
    period: string;
  };
}

function buildMonthOptions(centerPeriod: string): {
  period: string;
  label: string;
  from: string;
  to: string;
}[] {
  const [y, m] = centerPeriod.split("-").map(Number);
  const center = new Date(y, m - 1, 1);
  return [-3, -2, -1, 0, 1].map((offset) => {
    const dt = offset >= 0 ? addMonths(center, offset) : subMonths(center, -offset);
    return {
      period: format(dt, "yyyy-MM"),
      label: format(dt, "MMM yyyy"),
      from: format(startOfMonth(dt), "yyyy-MM-dd"),
      to: format(endOfMonth(dt), "yyyy-MM-dd"),
    };
  });
}

export function TransactionsClient({
  initialData,
  categories,
  currency,
  timezone,
  currentPeriod,
  initialFilters,
}: TransactionsClientProps) {
  const router = useRouter();
  const locale = currencyLocale(currency);
  const todayStr = getLocalTodayStr(timezone);
  const yesterdayStr = shiftDateStr(todayStr, -1);

  const [data, setData] = useState<TransactionListResponse>(initialData);
  const [loading, setLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<TransactionDTO | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filters (basic visible, advanced behind toggle)
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState(initialFilters?.type ?? "ALL");
  const [categoryFilter, setCategoryFilter] = useState(
    initialFilters?.categoryId ?? "ALL"
  );
  const [methodFilter, setMethodFilter] = useState(
    initialFilters?.paymentMethod ?? "ALL"
  );
  const [fromDate, setFromDate] = useState(initialFilters?.fromDate ?? "");
  const [toDate, setToDate] = useState(initialFilters?.toDate ?? "");
  const [activePeriod, setActivePeriod] = useState(
    initialFilters?.period ?? "ALL"
  );
  const [showMoreFilters, setShowMoreFilters] = useState(
    Boolean(
      (initialFilters?.categoryId && initialFilters.categoryId !== "ALL") ||
        (initialFilters?.paymentMethod &&
          initialFilters.paymentMethod !== "ALL") ||
        initialFilters?.fromDate ||
        initialFilters?.toDate
    )
  );
  const [page, setPage] = useState(1);

  const monthOptions = useMemo(
    () => buildMonthOptions(currentPeriod),
    [currentPeriod]
  );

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
      params.set("limit", "20");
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
        setErrorMsg("Could not load transactions. Please try again.");
      } finally {
        setLoading(false);
      }
    },
    [page, search, typeFilter, categoryFilter, methodFilter, fromDate, toDate]
  );

  function selectMonth(period: string, from: string, to: string) {
    setActivePeriod(period);
    setFromDate(from);
    setToDate(to);
    void fetchTransactions({ page: 1, fromDate: from, toDate: to });
  }

  function clearFilters() {
    setSearch("");
    setTypeFilter("ALL");
    setCategoryFilter("ALL");
    setMethodFilter("ALL");
    setFromDate("");
    setToDate("");
    setActivePeriod("ALL");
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

  const hasActiveFilters =
    !!search.trim() ||
    typeFilter !== "ALL" ||
    categoryFilter !== "ALL" ||
    methodFilter !== "ALL" ||
    !!fromDate ||
    !!toDate;

  // Group transactions by local calendar date
  const groupedTransactions = useMemo(() => {
    const groups: { dateKey: string; label: string; items: TransactionDTO[] }[] =
      [];
    const indexByDate = new Map<string, number>();

    for (const tx of data.transactions) {
      const zoned = toZonedTime(new Date(tx.occurredAt), timezone);
      const dateKey = format(zoned, "yyyy-MM-dd");
      let label = format(zoned, "EEE, d MMMM");
      if (dateKey === todayStr) {
        label = `Today, ${format(zoned, "d MMMM")}`;
      } else if (dateKey === yesterdayStr) {
        label = `Yesterday, ${format(zoned, "d MMMM")}`;
      }

      const existingIdx = indexByDate.get(dateKey);
      if (existingIdx !== undefined) {
        groups[existingIdx].items.push(tx);
      } else {
        indexByDate.set(dateKey, groups.length);
        groups.push({ dateKey, label, items: [tx] });
      }
    }

    return groups;
  }, [data.transactions, timezone, todayStr, yesterdayStr]);

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 pb-24 sm:p-6 sm:pb-24 lg:p-8 lg:pb-12">
      {/* A. Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#E7EDF8]">
            Transactions
          </h1>
          <p className="mt-1 text-sm text-[#9AA8BE]">
            Track your money in and out.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <MoneyNav />
          <Button
            type="button"
            onClick={() => {
              setEditingTx(null);
              setDialogOpen(true);
            }}
            className="hidden sm:inline-flex bg-[#A9C9FF] text-[#05060B] hover:bg-[#80ABF5] font-semibold"
          >
            <Plus className="h-4 w-4" />
            Add Transaction
          </Button>
        </div>
      </div>

      {/* Scrollable Month Strip (model.pdf Page 2) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => selectMonth("ALL", "", "")}
          className={cn(
            "shrink-0 rounded-xl px-3 py-1.5 text-xs sm:text-sm font-medium transition-colors",
            activePeriod === "ALL" && !fromDate && !toDate
              ? "border-b-2 border-[#E7EDF8] bg-[#142033] text-[#E7EDF8]"
              : "text-[#9AA8BE] hover:text-[#E7EDF8]"
          )}
        >
          All Months
        </button>
        {monthOptions.map((m) => (
          <button
            key={m.period}
            type="button"
            onClick={() => selectMonth(m.period, m.from, m.to)}
            className={cn(
              "shrink-0 rounded-xl px-3 py-1.5 text-xs sm:text-sm font-medium transition-colors",
              activePeriod === m.period
                ? "border-b-2 border-[#E7EDF8] bg-[#142033] text-[#E7EDF8]"
                : "text-[#9AA8BE] hover:text-[#E7EDF8]"
            )}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* B. Compact Money In / Money Out / Difference Summary Bar */}
      <div className="grid grid-cols-3 gap-2 rounded-2xl border border-[#26344A] bg-[#0A101C] p-3.5 text-center sm:text-left sm:p-4">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1 text-[11px] font-medium text-[#9AA8BE]">
            <ArrowUpRight className="h-3.5 w-3.5 text-[#55D99A]" />
            Money Received
          </p>
          <p className="mt-1 truncate text-sm sm:text-lg font-bold text-[#55D99A]">
            {formatCurrency(data.summary.income, currency, locale)}
          </p>
        </div>

        <div className="min-w-0 border-x border-[#26344A] px-2 sm:px-4">
          <p className="inline-flex items-center gap-1 text-[11px] font-medium text-[#9AA8BE]">
            <ArrowDownRight className="h-3.5 w-3.5 text-[#F08080]" />
            Money Spent
          </p>
          <p className="mt-1 truncate text-sm sm:text-lg font-bold text-[#F08080]">
            {formatCurrency(data.summary.expenses, currency, locale)}
          </p>
        </div>

        <div className="min-w-0 pl-1 sm:pl-3">
          <p className="text-[11px] font-medium text-[#9AA8BE]">Difference</p>
          <p className="mt-1 truncate text-sm sm:text-lg font-bold text-[#E7EDF8]">
            {formatCurrency(data.summary.balance, currency, locale)}
          </p>
        </div>
      </div>

      {/* D. Clean Search + Basic Filters + More Filters Disclosure */}
      <div className="space-y-3 rounded-2xl border border-[#26344A] bg-[#0A101C] p-3.5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9AA8BE]" />
            <Input
              placeholder="Search by name or note..."
              value={search}
              onChange={(e) => {
                const val = e.target.value;
                setSearch(val);
                void fetchTransactions({ page: 1, search: val });
              }}
              className="border-[#26344A] bg-[#142033] pl-9"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-[#26344A] bg-[#142033] p-1">
              {(
                [
                  { id: "ALL", label: "All" },
                  { id: "INCOME", label: "Received" },
                  { id: "EXPENSE", label: "Spent" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setTypeFilter(tab.id);
                    void fetchTransactions({ page: 1, type: tab.id });
                  }}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
                    typeFilter === tab.id
                      ? "bg-[#1C2A40] text-[#A9C9FF]"
                      : "text-[#9AA8BE] hover:text-[#E7EDF8]"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowMoreFilters((prev) => !prev)}
              className="border-[#26344A] bg-[#142033] text-xs"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filters
            </Button>

            {hasActiveFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={clearFilters}
                className="text-xs text-[#A9C9FF]"
              >
                <X className="h-3.5 w-3.5" />
                Clear Filters
              </Button>
            )}
          </div>
        </div>

        {showMoreFilters && (
          <div className="grid grid-cols-1 gap-3 border-t border-[#26344A] pt-3 sm:grid-cols-2 lg:grid-cols-4">
            <Select
              value={categoryFilter}
              onValueChange={(v) => {
                setCategoryFilter(v);
                void fetchTransactions({ page: 1, categoryId: v });
              }}
            >
              <SelectTrigger className="border-[#26344A] bg-[#142033]">
                <SelectValue placeholder="All Categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Categories</SelectItem>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name} ({c.type === "INCOME" ? "In" : "Spent"})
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
              <SelectTrigger className="border-[#26344A] bg-[#142033]">
                <SelectValue placeholder="All Accounts" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Accounts</SelectItem>
                {Object.entries(PAYMENT_METHOD_LABELS).map(([k, label]) => (
                  <SelectItem key={k} value={k}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Input
              type="date"
              value={fromDate}
              aria-label="From date"
              onChange={(e) => {
                setActivePeriod("CUSTOM");
                setFromDate(e.target.value);
                void fetchTransactions({ page: 1, fromDate: e.target.value });
              }}
              className="border-[#26344A] bg-[#142033] text-xs"
            />

            <Input
              type="date"
              value={toDate}
              aria-label="To date"
              onChange={(e) => {
                setActivePeriod("CUSTOM");
                setToDate(e.target.value);
                void fetchTransactions({ page: 1, toDate: e.target.value });
              }}
              className="border-[#26344A] bg-[#142033] text-xs"
            />
          </div>
        )}

        <p className="text-xs text-[#9AA8BE]">
          {data.pagination.total} matching transactions
        </p>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-[#F08080]/40 bg-[#F08080]/10 px-4 py-2.5 text-sm text-[#F08080]">
          {errorMsg}
        </div>
      )}

      {/* C. Grouped Transactions List */}
      {loading ? (
        <div className="space-y-2.5">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-16 animate-pulse rounded-2xl border border-[#26344A] bg-[#142033]/50"
            />
          ))}
        </div>
      ) : data.transactions.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-[#26344A] bg-[#0A101C] px-6 py-12 text-center">
          <Wallet className="h-10 w-10 text-[#9AA8BE]" />
          <p className="mt-3 text-base font-semibold text-[#E7EDF8]">
            {hasActiveFilters
              ? "No matching transactions."
              : "No transactions yet."}
          </p>
          <p className="mt-1 text-sm text-[#9AA8BE]">
            {hasActiveFilters
              ? "Try clearing or changing your search filters."
              : "Add your first income or expense to start tracking your money."}
          </p>
          <Button
            type="button"
            onClick={() => {
              if (hasActiveFilters) {
                clearFilters();
              } else {
                setEditingTx(null);
                setDialogOpen(true);
              }
            }}
            className="mt-4 bg-[#A9C9FF] text-[#05060B] hover:bg-[#80ABF5] font-semibold"
          >
            <Plus className="h-4 w-4" />
            {hasActiveFilters ? "Clear Filters" : "Add Transaction"}
          </Button>
        </div>
      ) : (
        <div className="space-y-5">
          {groupedTransactions.map((group) => (
            <section key={group.dateKey} className="space-y-2">
              <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-[#9AA8BE]">
                {group.label}
              </h2>
              <div className="overflow-hidden rounded-2xl border border-[#26344A] bg-[#0A101C] divide-y divide-[#26344A]">
                {group.items.map((tx) => {
                  const isIncome = tx.type === "INCOME";
                  const zoned = toZonedTime(new Date(tx.occurredAt), timezone);
                  const timeLabel = format(zoned, "h:mm a");
                  return (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => {
                        setEditingTx(tx);
                        setDialogOpen(true);
                      }}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#142033]/80"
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
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[#9AA8BE]">
                            <span>{tx.categoryName}</span>
                            <span>•</span>
                            <span className="rounded bg-[#142033] px-1.5 py-0.5 text-[11px]">
                              {PAYMENT_METHOD_LABELS[tx.paymentMethod]}
                            </span>
                            <span>•</span>
                            <span>{timeLabel}</span>
                          </div>
                        </div>
                      </div>

                      <span
                        className={cn(
                          "shrink-0 text-sm sm:text-base font-bold tabular-nums",
                          isIncome ? "text-[#55D99A]" : "text-[#F08080]"
                        )}
                      >
                        {isIncome ? "+" : "-"}
                        {formatCurrency(tx.amount, currency, locale)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Pagination */}
      {data.pagination.totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <p className="text-xs text-[#9AA8BE]">
            Page {data.pagination.page} of {data.pagination.totalPages}
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1 || loading}
              onClick={() => void fetchTransactions({ page: page - 1 })}
              className="border-[#26344A]"
            >
              <ChevronLeft className="h-4 w-4" />
              Prev
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= data.pagination.totalPages || loading}
              onClick={() => void fetchTransactions({ page: page + 1 })}
              className="border-[#26344A]"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Floating '+' Add Transaction Button */}
      <button
        type="button"
        onClick={() => {
          setEditingTx(null);
          setDialogOpen(true);
        }}
        aria-label="Add transaction"
        title="Add Transaction"
        className="fixed bottom-20 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#A9C9FF] text-[#05060B] shadow-xl shadow-black/40 transition-transform hover:scale-105 hover:bg-[#80ABF5] active:scale-95 md:bottom-8 md:right-8"
      >
        <Plus className="h-6 w-6 stroke-[2.5]" />
      </button>

      <TransactionFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        transaction={editingTx}
        categories={categories}
        timezone={timezone}
        currency={currency}
        defaultPaymentMethod={
          methodFilter !== "ALL" ? (methodFilter as PaymentMethod) : "UPI"
        }
        onSaved={() => {
          void fetchTransactions();
          router.refresh();
        }}
      />
    </div>
  );
}
