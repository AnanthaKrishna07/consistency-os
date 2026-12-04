/**
 * CONSISTENCY OS — Money Tracker Module Guard Helpers
 *
 * Enforces server-side gating for the optional Money Tracker module:
 * - Page layouts redirect to /settings/modules when disabled.
 * - API routes return 403 Forbidden when disabled.
 * - Disabling the module NEVER deletes existing financial records.
 */

import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";

/**
 * Check whether Money Tracker is enabled for a given user.
 */
export async function isMoneyTrackerEnabled(userId: string): Promise<boolean> {
  const settings = await db.userSettings.findUnique({
    where: { userId },
    select: { moneyTrackerEnabled: true },
  });
  return settings?.moneyTrackerEnabled ?? false;
}

/**
 * Guard for Server Component pages/layouts under /money/*.
 * Redirects to /settings/modules?from=money when disabled.
 */
export async function requireMoneyModulePage(userId: string): Promise<void> {
  const enabled = await isMoneyTrackerEnabled(userId);
  if (!enabled) {
    redirect("/settings/modules?from=money");
  }
}

/**
 * Guard for API routes under /api/money/*.
 * Returns null if allowed, or a 403 NextResponse if disabled.
 */
export async function requireMoneyModuleApi(
  userId: string
): Promise<NextResponse | null> {
  const enabled = await isMoneyTrackerEnabled(userId);
  if (!enabled) {
    return NextResponse.json(
      {
        error:
          "Money Tracker module is currently disabled. Enable it in Settings → Modules.",
      },
      { status: 403 }
    );
  }
  return null;
}
