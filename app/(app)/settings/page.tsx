import type { Metadata } from "next";
import { requireAuth } from "@/lib/auth-helpers";
import { db } from "@/lib/db";
import { getCachedUserSettings } from "@/lib/user-settings";
import { SettingsClient } from "@/components/settings/settings-client";

export const metadata: Metadata = {
  title: "Settings",
};

export default async function SettingsPage() {
  const user = await requireAuth();

  const [dbUser, existingSettings] = await Promise.all([
    db.user.findUnique({
      where: { id: user.id },
      select: { id: true, name: true, email: true },
    }),
    getCachedUserSettings(user.id),
  ]);

  const settings =
    existingSettings ??
    (await db.userSettings.create({
      data: { userId: user.id },
    }));

  const rawWidgets =
    settings.dashboardFinanceWidgets &&
    typeof settings.dashboardFinanceWidgets === "object" &&
    !Array.isArray(settings.dashboardFinanceWidgets)
      ? (settings.dashboardFinanceWidgets as Record<string, boolean>)
      : {};

  return (
    <SettingsClient
      initialUser={{
        id: user.id,
        name: dbUser?.name ?? user.name ?? "",
        email: dbUser?.email ?? user.email ?? "",
      }}
      initialSettings={{
        moneyTrackerEnabled: settings.moneyTrackerEnabled,
        currency: settings.currency,
        timezone: settings.timezone,
        budgetWarningThreshold: settings.budgetWarningThreshold,
        dashboardFinanceWidgets: {
          monthlyIncome: rawWidgets.monthlyIncome ?? true,
          monthlyExpenses: rawWidgets.monthlyExpenses ?? true,
          balance: rawWidgets.balance ?? true,
          savings: rawWidgets.savings ?? true,
          miniChart: rawWidgets.miniChart ?? true,
        },
      }}
    />
  );
}
