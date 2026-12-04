import type { Metadata } from "next";
import { endOfMonth, format, startOfMonth } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import { requireAuth } from "@/lib/auth-helpers";
import { db } from "@/lib/db";
import { getLocalTodayStr } from "@/lib/productivity/dates";
import { getSerializedFinancialAnalytics } from "@/lib/finance/queries";
import { MoneyAnalyticsClient } from "@/components/money/money-analytics-client";

export const metadata: Metadata = {
  title: "Financial Analytics",
};

export default async function MoneyAnalyticsPage() {
  const user = await requireAuth();

  const settings = await db.userSettings.findUnique({
    where: { userId: user.id },
    select: { currency: true, timezone: true },
  });

  const currency = settings?.currency ?? "INR";
  const timezone = settings?.timezone ?? "Asia/Kolkata";
  const todayStr = getLocalTodayStr(timezone);
  const nowZoned = toZonedTime(new Date(), timezone);
  const monthStartStr = format(startOfMonth(nowZoned), "yyyy-MM-dd");
  const monthEndStr = format(endOfMonth(nowZoned), "yyyy-MM-dd");

  const initialAnalytics = await getSerializedFinancialAnalytics(
    user.id,
    timezone,
    {
      fromDate: monthStartStr,
      toDate: monthEndStr,
      months: 6,
    }
  );

  return (
    <MoneyAnalyticsClient
      initialAnalytics={initialAnalytics}
      todayStr={todayStr}
      monthStartStr={monthStartStr}
      monthEndStr={monthEndStr}
      currency={currency}
    />
  );
}
