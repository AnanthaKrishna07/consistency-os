/**
 * CONSISTENCY OS — Per-Request Cached User Settings Helpers
 *
 * Uses React `cache()` via perRequestCache so Server Components
 * (AppLayout, MoneyLayout, page.tsx) share a single UserSettings lookup within
 * the same HTTP request without caching private user data across users.
 */

import { db } from "@/lib/db";
import { perRequestCache } from "@/lib/request-cache";

export const getCachedUserSettings = perRequestCache(async (userId: string) => {
  return db.userSettings.findUnique({
    where: { userId },
  });
});

export async function getCachedUserTimezone(userId: string): Promise<string> {
  const settings = await getCachedUserSettings(userId);
  return settings?.timezone || "Asia/Kolkata";
}
