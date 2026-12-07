import type { Metadata } from "next";
import { requireAuth } from "@/lib/auth-helpers";
import { db } from "@/lib/db";
import {
  getMoneyOverviewData,
  getUserCategories,
} from "@/lib/finance/queries";
import { MoneyOverviewClient } from "@/components/money/money-overview-client";

export const metadata: Metadata = {
  title: "Money Tracker",
};

export default async function MoneyOverviewPage() {
  const user = await requireAuth();

  const settings = await db.userSettings.findUnique({
    where: { userId: user.id },
    select: {
      currency: true,
      timezone: true,
      budgetWarningThreshold: true,
    },
  });

  const currency = settings?.currency ?? "INR";
  const timezone = settings?.timezone ?? "Asia/Kolkata";
  const defaultThreshold = settings?.budgetWarningThreshold ?? 80;

  const [overview, categories] = await Promise.all([
    getMoneyOverviewData(user.id, timezone),
    getUserCategories(user.id, { includeArchived: false }),
  ]);

  return (
    <MoneyOverviewClient
      initialOverview={overview}
      categories={categories}
      defaultThreshold={defaultThreshold}
      currency={currency}
      timezone={timezone}
    />
  );
}
