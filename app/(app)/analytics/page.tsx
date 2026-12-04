import type { Metadata } from "next";
import { requireAuth } from "@/lib/auth-helpers";
import { getUserTimezone } from "@/lib/productivity/dates";
import { getProductivityAnalytics } from "@/lib/productivity/analytics";
import { AnalyticsClient } from "@/components/analytics/analytics-client";

export const metadata: Metadata = {
  title: "Analytics",
};

export default async function AnalyticsPage() {
  const user = await requireAuth();
  const timezone = await getUserTimezone(user.id);
  const initialAnalytics = await getProductivityAnalytics(user.id, timezone, 30);

  return <AnalyticsClient initialAnalytics={initialAnalytics} />;
}
