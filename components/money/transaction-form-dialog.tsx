"use client";

import { useEffect, useState } from "react";
import { format } from "date-fns";
import { fromZonedTime, toZonedTime } from "date-fns-tz";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
import { cn } from "@/lib/utils";
import type { CategoryDTO, TransactionDTO } from "@/types/money";
import type { PaymentMethod, TransactionType } from "@prisma/client";

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: "Cash",
  UPI: "UPI",
  BANK_TRANSFER: "Bank Transfer",
  DEBIT_CARD: "Debit Card",
  CREDIT_CARD: "Credit Card",
  OTHER: "Other",
};

interface TransactionFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transaction?: TransactionDTO | null;
  categories: CategoryDTO[];
  timezone: string;
  currency: string;
  onSaved: () => void;
}

export function TransactionFormDialog({
  open,
  onOpenChange,
  transaction,
  categories,
  timezone,
  currency,
  onSaved,
}: TransactionFormDialogProps) {
  const isEditing = !!transaction;

  const [type, setType] = useState<TransactionType>("EXPENSE");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("UPI");
  const [dateStr, setDateStr] = useState("");
  const [timeStr, setTimeStr] = useState("");
  const [description, setDescription] = useState("");
  const [notes, setNotes] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeCategoriesForType = categories.filter(
    (c) => !c.isArchived && c.type === type
  );

  useEffect(() => {
    if (!open) return;
    setError(null);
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
    } else {
      const defaultType: TransactionType = "EXPENSE";
      setType(defaultType);
      setTitle("");
      setAmount("");
      const firstCat = categories.find(
        (c) => !c.isArchived && c.type === defaultType
      );
      setCategoryId(firstCat?.id ?? "");
      setPaymentMethod("UPI");
      const nowZoned = toZonedTime(new Date(), timezone);
      setDateStr(format(nowZoned, "yyyy-MM-dd"));
      setTimeStr(format(nowZoned, "HH:mm"));
      setDescription("");
      setNotes("");
    }
  }, [open, transaction, categories, timezone]);

  function handleTypeChange(nextType: TransactionType) {
    setType(nextType);
    const matching = categories.filter(
      (c) => !c.isArchived && c.type === nextType
    );
    if (!matching.some((c) => c.id === categoryId)) {
      setCategoryId(matching[0]?.id ?? "");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const normalizedAmount = amount.trim();
    if (!/^\d+(\.\d{1,2})?$/.test(normalizedAmount) || parseFloat(normalizedAmount) <= 0) {
      setError("Enter a valid positive amount with up to 2 decimal places.");
      return;
    }

    if (!categoryId) {
      setError("Please select a category.");
      return;
    }

    const [y, m, d] = dateStr.split("-").map(Number);
    const [hh, mm] = (timeStr || "12:00").split(":").map(Number);
    const occurredIso = fromZonedTime(
      new Date(y, m - 1, d, hh, mm, 0, 0),
      timezone
    ).toISOString();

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
      setError("Network error while saving transaction. Your entry was not duplicated.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Edit Transaction" : "Add Transaction"}
          </DialogTitle>
          <DialogDescription>
            Record income or expense in {currency} ({timezone}).
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-3 py-2 text-sm text-[#EF4444]">
              {error}
            </div>
          )}

          {/* Type switch */}
          <div className="grid grid-cols-2 gap-2">
            {(["EXPENSE", "INCOME"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => handleTypeChange(t)}
                className={cn(
                  "rounded-lg border py-2 text-sm font-semibold transition-colors",
                  type === t
                    ? t === "EXPENSE"
                      ? "border-[#EF4444] bg-[#EF4444]/15 text-[#EF4444]"
                      : "border-[#37D99A] bg-[#37D99A]/15 text-[#37D99A]"
                    : "border-[#1E2630] bg-[#11151B] text-[#A0ADB8]"
                )}
              >
                {t === "EXPENSE" ? "Expense" : "Income"}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="tx-title">Title</Label>
              <Input
                id="tx-title"
                placeholder="e.g., Grocery shopping"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                maxLength={200}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="tx-amount">Amount ({currency})</Label>
              <Input
                id="tx-amount"
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select value={categoryId} onValueChange={setCategoryId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {activeCategoriesForType.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Payment Method</Label>
              <Select
                value={paymentMethod}
                onValueChange={(v) => setPaymentMethod(v as PaymentMethod)}
              >
                <SelectTrigger>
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

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="tx-date">Date</Label>
              <Input
                id="tx-date"
                type="date"
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tx-time">Time</Label>
              <Input
                id="tx-time"
                type="time"
                value={timeStr}
                onChange={(e) => setTimeStr(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tx-desc">Description (optional)</Label>
            <Input
              id="tx-desc"
              placeholder="Merchant or short summary..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={1000}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tx-notes">Notes (optional)</Label>
            <Textarea
              id="tx-notes"
              placeholder="Additional notes..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              maxLength={2000}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : isEditing ? (
                "Save Changes"
              ) : (
                "Add Transaction"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
