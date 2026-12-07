import type { Metadata } from "next";
import { endOfMonth, format, startOfMonth } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import { requireAuth } from "@/lib/auth-helpers";
import { db } from "@/lib/db";
import {
  getFilteredTransactions,
  getUserCategories,
} from "@/lib/finance/queries";
import { TransactionsClient } from "@/components/money/transactions-client";
import type { PaymentMethod, TransactionType } from "@prisma/client";

export const metadata: Metadata = {
  title: "Transactions",
};

interface TransactionsPageProps {
  searchParams: Promise<{
    categoryId?: string;
    account?: string;
    type?: string;
    fromDate?: string;
    toDate?: string;
    period?: string;
  }>;
}

export default async function TransactionsPage({
  searchParams,
}: TransactionsPageProps) {
  const user = await requireAuth();
  const qp = await searchParams;

  const settings = await db.userSettings.findUnique({
    where: { userId: user.id },
    select: { currency: true, timezone: true },
  });

  const currency = settings?.currency ?? "INR";
  const timezone = settings?.timezone ?? "Asia/Kolkata";
  const nowZoned = toZonedTime(new Date(), timezone);
  const currentPeriod = format(nowZoned, "yyyy-MM");

  let initialFrom = qp.fromDate ?? "";
  let initialTo = qp.toDate ?? "";
  let initialPeriod = qp.period ?? "ALL";

  if (!initialFrom && !initialTo && qp.period && /^\d{4}-\d{2}$/.test(qp.period)) {
    const [y, m] = qp.period.split("-").map(Number);
    const dt = new Date(y, m - 1, 1);
    initialFrom = format(startOfMonth(dt), "yyyy-MM-dd");
    initialTo = format(endOfMonth(dt), "yyyy-MM-dd");
    initialPeriod = qp.period;
  }

  const validAccount =
    qp.account &&
    ["CASH", "UPI", "BANK_TRANSFER", "DEBIT_CARD", "CREDIT_CARD", "OTHER"].includes(
      qp.account
    )
      ? (qp.account as PaymentMethod)
      : undefined;

  const validType =
    qp.type === "INCOME" || qp.type === "EXPENSE"
      ? (qp.type as TransactionType)
      : undefined;

  const [initialData, categories] = await Promise.all([
    getFilteredTransactions(user.id, timezone, {
      page: 1,
      limit: 20,
      ...(validType ? { type: validType } : {}),
      ...(qp.categoryId ? { categoryId: qp.categoryId } : {}),
      ...(validAccount ? { paymentMethod: validAccount } : {}),
      ...(initialFrom ? { fromDate: initialFrom } : {}),
      ...(initialTo ? { toDate: initialTo } : {}),
    }),
    getUserCategories(user.id, { includeArchived: false }),
  ]);

  return (
    <TransactionsClient
      initialData={initialData}
      categories={categories}
      currency={currency}
      timezone={timezone}
      currentPeriod={currentPeriod}
      initialFilters={{
        type: validType ?? "ALL",
        categoryId: qp.categoryId ?? "ALL",
        paymentMethod: validAccount ?? "ALL",
        fromDate: initialFrom,
        toDate: initialTo,
        period: initialPeriod,
      }}
    />
  );
}
