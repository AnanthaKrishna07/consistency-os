import type { Metadata } from "next";
import { requireAuth } from "@/lib/auth-helpers";
import { db } from "@/lib/db";
import {
  getFilteredTransactions,
  getUserCategories,
} from "@/lib/finance/queries";
import { TransactionsClient } from "@/components/money/transactions-client";

export const metadata: Metadata = {
  title: "Transactions",
};

export default async function TransactionsPage() {
  const user = await requireAuth();

  const settings = await db.userSettings.findUnique({
    where: { userId: user.id },
    select: { currency: true, timezone: true },
  });

  const currency = settings?.currency ?? "INR";
  const timezone = settings?.timezone ?? "Asia/Kolkata";

  const [initialData, categories] = await Promise.all([
    getFilteredTransactions(user.id, timezone, {
      page: 1,
      limit: 15,
    }),
    getUserCategories(user.id, { includeArchived: false }),
  ]);

  return (
    <TransactionsClient
      initialData={initialData}
      categories={categories}
      currency={currency}
      timezone={timezone}
    />
  );
}
