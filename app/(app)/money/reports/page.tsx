import type { Metadata } from "next";
import { endOfMonth, format, startOfMonth } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import { requireAuth } from "@/lib/auth-helpers";
import { db } from "@/lib/db";
import {
  getFilteredTransactions,
  getSerializedFinancialAnalytics,
} from "@/lib/finance/queries";
import { ReportsClient } from "@/components/money/reports-client";

export const metadata: Metadata = {
  title: "Financial Reports",
};

export default async function ReportsPage() {
  const user = await requireAuth();

  const settings = await db.userSettings.findUnique({
    where: { userId: user.id },
    select: { currency: true, timezone: true },
  });

  const currency = settings?.currency ?? "INR";
  const timezone = settings?.timezone ?? "Asia/Kolkata";
  const nowZoned = toZonedTime(new Date(), timezone);
  const monthStartStr = format(startOfMonth(nowZoned), "yyyy-MM-dd");
  const monthEndStr = format(endOfMonth(nowZoned), "yyyy-MM-dd");

  const [initialAnalytics, txPage] = await Promise.all([
    getSerializedFinancialAnalytics(user.id, timezone, {
      fromDate: monthStartStr,
      toDate: monthEndStr,
      months: 6,
    }),
    getFilteredTransactions(user.id, timezone, {
      fromDate: monthStartStr,
      toDate: monthEndStr,
      page: 1,
      limit: 50,
    }),
  ]);

  return (
    <ReportsClient
      initialAnalytics={initialAnalytics}
      initialTransactions={txPage.transactions}
      initialTotalCount={txPage.pagination.total}
      monthStartStr={monthStartStr}
      monthEndStr={monthEndStr}
      currency={currency}
      timezone={timezone}
    />
  );
}
