import type { Metadata } from "next";
import { requireAuth } from "@/lib/auth-helpers";
import { getCachedUserSettings } from "@/lib/user-settings";
import { getSerializedSavingsGoals } from "@/lib/finance/queries";
import { SavingsClient } from "@/components/money/savings-client";

export const metadata: Metadata = {
  title: "Savings Goals",
};

export default async function SavingsPage() {
  const user = await requireAuth();
  const settings = await getCachedUserSettings(user.id);

  const currency = settings?.currency ?? "INR";
  const timezone = settings?.timezone ?? "Asia/Kolkata";

  const goals = await getSerializedSavingsGoals(user.id);

  return (
    <SavingsClient
      initialGoals={goals}
      currency={currency}
      timezone={timezone}
    />
  );
}
