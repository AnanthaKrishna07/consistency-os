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
import { getCachedUserSettings } from "@/lib/user-settings";

/**
 * Check whether Money Tracker is enabled for a given user.
 */
export async function isMoneyTrackerEnabled(userId: string): Promise<boolean> {
  const settings = await getCachedUserSettings(userId);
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

/**
 * Single-query API guard that verifies Money Tracker is enabled and returns
 * the user's configured timezone, currency, and budget warning threshold.
 */
export async function requireMoneyModuleContext(userId: string): Promise<
  | { response: NextResponse; timezone?: never; currency?: never; budgetWarningThreshold?: never }
  | { response?: never; timezone: string; currency: string; budgetWarningThreshold: number }
> {
  const settings = await getCachedUserSettings(userId);
  if (!settings?.moneyTrackerEnabled) {
    return {
      response: NextResponse.json(
        {
          error:
            "Money Tracker module is currently disabled. Enable it in Settings → Modules.",
        },
        { status: 403 }
      ),
    };
  }
  return {
    timezone: settings.timezone || "Asia/Kolkata",
    currency: settings.currency || "INR",
    budgetWarningThreshold: settings.budgetWarningThreshold ?? 80,
  };
}
