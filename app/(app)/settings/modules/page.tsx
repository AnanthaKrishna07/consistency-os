import type { Metadata } from "next";
import { requireAuth } from "@/lib/auth-helpers";
import { db } from "@/lib/db";
import { ModulesClient } from "@/components/settings/modules-client";

export const metadata: Metadata = {
  title: "Modules",
};

interface ModulesPageProps {
  searchParams: Promise<{ from?: string }>;
}

export default async function ModulesPage({ searchParams }: ModulesPageProps) {
  const user = await requireAuth();
  const { from } = await searchParams;

  const settings = await db.userSettings.findUnique({
    where: { userId: user.id },
    select: { moneyTrackerEnabled: true },
  });

  return (
    <ModulesClient
      initialMoneyEnabled={settings?.moneyTrackerEnabled ?? false}
      redirectedFromMoney={from === "money"}
    />
  );
}
