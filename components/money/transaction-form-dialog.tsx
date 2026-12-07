"use client";

import { useEffect, useState } from "react";
import { format } from "date-fns";
import { fromZonedTime, toZonedTime } from "date-fns-tz";
import {
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  ChevronDown,
  ChevronUp,
  Loader2,
  Trash2,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CategoryIcon } from "./category-badge";
import { currencyLocale } from "@/lib/finance/decimal";
import { cn } from "@/lib/utils";
import type { CategoryDTO, TransactionDTO } from "@/types/money";
import type { PaymentMethod, TransactionType } from "@prisma/client";

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  BANK_TRANSFER: "Bank",
  UPI: "UPI",
  CASH: "Cash",
  DEBIT_CARD: "Debit Card",
  CREDIT_CARD: "Credit Card",
  OTHER: "Other",
};

function getCurrencySymbol(currency: string): string {
  try {
    const parts = new Intl.NumberFormat(currencyLocale(currency), {
      style: "currency",
      currency,
    }).formatToParts(0);
    return parts.find((p) => p.type === "currency")?.value ?? currency;
  } catch {
    return currency;
  }
}

interface TransactionFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transaction?: TransactionDTO | null;
  categories: CategoryDTO[];
  timezone: string;
  currency: string;
  defaultType?: TransactionType;
  defaultPaymentMethod?: PaymentMethod;
  onSaved: () => void;
}

export function TransactionFormDialog({
  open,
  onOpenChange,
  transaction,
  categories,
  timezone,
  currency,
  defaultType = "EXPENSE",
  defaultPaymentMethod = "UPI",
  onSaved,
}: TransactionFormDialogProps) {
  const isEditing = !!transaction;
  const symbol = getCurrencySymbol(currency);

  const [type, setType] = useState<TransactionType>(defaultType);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>(defaultPaymentMethod);
  const [dateStr, setDateStr] = useState("");
  const [timeStr, setTimeStr] = useState("");
  const [description, setDescription] = useState("");
  const [notes, setNotes] = useState("");
  const [showMore, setShowMore] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeCategoriesForType = categories.filter(
    (c) => !c.isArchived && c.type === type
  );

  const selectedCategory =
    activeCategoriesForType.find((c) => c.id === categoryId) ??
    categories.find((c) => c.id === categoryId) ??
    null;

  useEffect(() => {
    if (!open) return;
    setError(null);
    setConfirmDelete(false);
    setIdempotencyKey(crypto.randomUUID());

    if (transaction) {
      setType(transaction.type);
      setTitle(transaction.title);
      setAmount(transaction.amount);
      setCategoryId(transaction.categoryId);
      setPaymentMethod(transaction.paymentMethod);
      const zoned = toZonedTime(new Date(transaction.occurredAt), timezone);
      setDateStr(format(zoned, "yyyy-MM-dd"));
      setTimeStr(format(zoned, "HH:mm"));
      setDescription(transaction.description ?? "");
      setNotes(transaction.notes ?? "");
      setShowMore(Boolean(transaction.description || transaction.notes));
    } else {
      const nextType = defaultType;
      setType(nextType);
      setTitle("");
      setAmount("");
      const firstCat = categories.find(
        (c) => !c.isArchived && c.type === nextType
      );
      setCategoryId(firstCat?.id ?? "");
      setPaymentMethod(defaultPaymentMethod);
      const nowZoned = toZonedTime(new Date(), timezone);
      setDateStr(format(nowZoned, "yyyy-MM-dd"));
      setTimeStr(format(nowZoned, "HH:mm"));
      setDescription("");
      setNotes("");
      setShowMore(false);
    }
  }, [
    open,
    transaction,
    categories,
    timezone,
    defaultType,
    defaultPaymentMethod,
  ]);

  function handleTypeChange(nextType: TransactionType) {
    setType(nextType);
    const matching = categories.filter(
      (c) => !c.isArchived && c.type === nextType
    );
    if (!matching.some((c) => c.id === categoryId)) {
      setCategoryId(matching[0]?.id ?? "");
    }
  }

  async function handleDelete() {
    if (!transaction) return;
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch(`/api/money/transactions/${transaction.id}`, {
        method: "DELETE",
        cache: "no-store",
      });
      if (!res.ok) {
        setError("Could not delete transaction.");
        return;
      }
      onOpenChange(false);
      onSaved();
    } catch {
      setError("Network error while deleting transaction.");
    } finally {
      setDeleting(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const normalizedAmount = amount.trim();
    if (
      !/^\d+(\.\d{1,2})?$/.test(normalizedAmount) ||
      parseFloat(normalizedAmount) <= 0
    ) {
      setError("Enter a valid positive amount (e.g., 250 or 1250.50).");
      return;
    }

    if (!categoryId) {
      setError("Please select a category.");
      return;
    }

    if (!title.trim()) {
      setError("Please enter a short name for this transaction.");
      return;
    }

    if (!dateStr || !timeStr) {
      setError("Please select a valid date.");
      return;
    }

    const [year, month, day] = dateStr.split("-").map(Number);
    const [hour, minute] = timeStr.split(":").map(Number);
    const localDt = new Date(year, month - 1, day, hour, minute, 0, 0);
    const occurredIso = fromZonedTime(localDt, timezone).toISOString();

    setSubmitting(true);
    try {
      const url = isEditing
        ? `/api/money/transactions/${transaction.id}`
        : "/api/money/transactions";
      const method = isEditing ? "PATCH" : "POST";

      const payload = isEditing
        ? {
            title: title.trim(),
            amount: normalizedAmount,
            type,
            categoryId,
            paymentMethod,
            occurredAt: occurredIso,
            description: description.trim() || null,
            notes: notes.trim() || null,
          }
        : {
            title: title.trim(),
            amount: normalizedAmount,
            type,
            categoryId,
            paymentMethod,
            occurredAt: occurredIso,
            description: description.trim() || null,
            notes: notes.trim() || null,
            idempotencyKey,
          };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Failed to save transaction.");
        return;
      }

      onOpenChange(false);
      onSaved();
    } catch {
      setError(
        "Network error while saving transaction. Your entry was not duplicated."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto border-[#26344A] bg-[#0A101C] sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-[#E7EDF8]">
            {isEditing ? "Edit Transaction" : "Add Transaction"}
          </DialogTitle>
          <DialogDescription className="text-[#9AA8BE]">
            Record money coming in or going out in seconds.
          </DialogDescription>
        </DialogHeader>

        {confirmDelete ? (
          <div className="space-y-4 rounded-xl border border-[#F08080]/40 bg-[#F08080]/10 p-4">
            <p className="text-sm font-medium text-[#E7EDF8]">
              Delete &ldquo;{transaction?.title}&rdquo;?
            </p>
            <p className="text-xs text-[#9AA8BE]">
              This will permanently remove the entry and recalculate your totals
              and budgets.
            </p>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={deleting}
                onClick={() => setConfirmDelete(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={deleting}
                onClick={() => void handleDelete()}
              >
                {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
                Delete Transaction
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-lg border border-[#F08080]/40 bg-[#F08080]/10 px-3 py-2 text-sm text-[#F08080]">
                {error}
              </div>
            )}

            {/* 1. Large Money Spent / Money Received Buttons */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleTypeChange("EXPENSE")}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-semibold transition-all",
                  type === "EXPENSE"
                    ? "border-[#F08080] bg-[#F08080]/15 text-[#F08080]"
                    : "border-[#26344A] bg-[#142033]/60 text-[#9AA8BE] hover:text-[#E7EDF8]"
                )}
              >
                <ArrowDownRight className="h-4 w-4" />
                Money Spent
              </button>
              <button
                type="button"
                onClick={() => handleTypeChange("INCOME")}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-semibold transition-all",
                  type === "INCOME"
                    ? "border-[#55D99A] bg-[#55D99A]/15 text-[#55D99A]"
                    : "border-[#26344A] bg-[#142033]/60 text-[#9AA8BE] hover:text-[#E7EDF8]"
                )}
              >
                <ArrowUpRight className="h-4 w-4" />
                Money Received
              </button>
            </div>

            {/* 2. Prominent Hero Amount + Selected Category Header (modeled on model.pdf p3/4) */}
            <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#26344A] bg-[#142033] px-4 py-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <CategoryIcon
                  icon={selectedCategory?.icon}
                  color={selectedCategory?.color}
                  size="lg"
                />
                <div className="min-w-0">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-[#9AA8BE]">
                    Category
                  </p>
                  <p className="truncate text-sm font-semibold text-[#E7EDF8]">
                    {selectedCategory?.name ?? "Choose below"}
                  </p>
                </div>
              </div>

              <div className="flex items-baseline justify-end gap-1 min-w-0">
                <span
                  className={cn(
                    "text-2xl font-bold",
                    type === "INCOME" ? "text-[#55D99A]" : "text-[#E7EDF8]"
                  )}
                >
                  {symbol}
                </span>
                <input
                  id="tx-amount"
                  aria-label={`Amount (${currency})`}
                  type="text"
                  inputMode="decimal"
                  placeholder="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                  className="w-28 sm:w-36 bg-transparent text-right text-3xl sm:text-4xl font-bold text-[#E7EDF8] placeholder:text-[#4A5568] focus:outline-none"
                />
              </div>
            </div>

            {/* 3. Visual Category Picker */}
            <div className="space-y-2">
              <Label className="text-xs font-medium text-[#9AA8BE]">
                Choose a Category
              </Label>
              <div className="grid max-h-40 grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
                {activeCategoriesForType.map((cat) => {
                  const selected = cat.id === categoryId;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategoryId(cat.id)}
                      className={cn(
                        "flex flex-col items-center gap-1.5 rounded-xl border px-2 py-2 text-center transition-all",
                        selected
                          ? "border-[#A9C9FF] bg-[#1C2A40] text-[#E7EDF8]"
                          : "border-[#26344A] bg-[#142033]/50 text-[#9AA8BE] hover:border-[#80ABF5]/50 hover:text-[#E7EDF8]"
                      )}
                    >
                      <CategoryIcon
                        icon={cat.icon}
                        color={cat.color}
                        size="sm"
                      />
                      <span className="line-clamp-1 text-[11px] font-medium">
                        {cat.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4. Transaction Name */}
            <div className="space-y-1.5">
              <Label htmlFor="tx-title" className="text-[#E7EDF8]">
                Transaction Name
              </Label>
              <Input
                id="tx-title"
                placeholder="e.g., Lunch, Bus Ticket, Monthly Salary"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                maxLength={200}
                className="border-[#26344A] bg-[#142033]"
              />
            </div>

            {/* 5. Date & Account */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="tx-date" className="text-[#E7EDF8]">
                  Date
                </Label>
                <div className="relative">
                  <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9AA8BE]" />
                  <Input
                    id="tx-date"
                    type="date"
                    value={dateStr}
                    onChange={(e) => setDateStr(e.target.value)}
                    required
                    className="border-[#26344A] bg-[#142033] pl-9"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-[#E7EDF8]">Account</Label>
                <Select
                  value={paymentMethod}
                  onValueChange={(v) => setPaymentMethod(v as PaymentMethod)}
                >
                  <SelectTrigger className="border-[#26344A] bg-[#142033]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(PAYMENT_METHOD_LABELS).map(([val, label]) => (
                      <SelectItem key={val} value={val}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* 6. Progressive Disclosure: More Options */}
            <div>
              <button
                type="button"
                onClick={() => setShowMore((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A9C9FF] hover:underline"
              >
                {showMore ? (
                  <>
                    <ChevronUp className="h-3.5 w-3.5" />
                    Hide More Options
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-3.5 w-3.5" />
                    More Options (time, notes)
                  </>
                )}
              </button>

              {showMore && (
                <div className="mt-3 space-y-3 rounded-xl border border-[#26344A] bg-[#142033]/50 p-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="tx-time" className="text-xs text-[#9AA8BE]">
                        Time
                      </Label>
                      <Input
                        id="tx-time"
                        type="time"
                        value={timeStr}
                        onChange={(e) => setTimeStr(e.target.value)}
                        className="border-[#26344A] bg-[#142033]"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="tx-desc" className="text-xs text-[#9AA8BE]">
                        Short Summary (optional)
                      </Label>
                      <Input
                        id="tx-desc"
                        placeholder="Merchant or place..."
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        maxLength={1000}
                        className="border-[#26344A] bg-[#142033]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="tx-notes" className="text-xs text-[#9AA8BE]">
                      Notes (optional)
                    </Label>
                    <Textarea
                      id="tx-notes"
                      placeholder="Add extra notes..."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      rows={2}
                      maxLength={2000}
                      className="border-[#26344A] bg-[#142033]"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* 7. Primary Save & Optional Delete Actions */}
            <div className="flex flex-wrap items-center gap-2 pt-2">
              {isEditing && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setConfirmDelete(true)}
                  aria-label="Delete transaction"
                  className="border-[#F08080]/40 text-[#F08080] hover:bg-[#F08080]/10 hover:text-[#F08080]"
                >
                  <Trash2 className="h-4 w-4" />
                  Delete
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="border-[#26344A]"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submitting}
                className="flex-1 bg-[#A9C9FF] text-[#05060B] hover:bg-[#80ABF5] font-semibold"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : isEditing ? (
                  "Save Changes"
                ) : (
                  "Save Transaction"
                )}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
