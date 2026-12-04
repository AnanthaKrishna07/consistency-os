"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface UseModuleToggleResult {
  enabled: boolean;
  isUpdating: boolean;
  error: string | null;
  toggle: (nextValue: boolean) => Promise<boolean>;
}

/**
 * Optimistically toggles UserSettings.moneyTrackerEnabled via PATCH /api/settings,
 * rolling back state on error and refreshing server components (Sidebar, MobileNav).
 */
export function useModuleToggle(initialEnabled: boolean): UseModuleToggleResult {
  const router = useRouter();
  const [enabled, setEnabled] = useState(initialEnabled);
  const [isUpdating, setIsUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle(nextValue: boolean): Promise<boolean> {
    const previous = enabled;
    setError(null);
    setEnabled(nextValue);
    setIsUpdating(true);

    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ moneyTrackerEnabled: nextValue }),
      });

      const data = (await res.json()) as {
        settings?: { moneyTrackerEnabled: boolean };
        error?: string;
      };

      if (!res.ok || !data.settings) {
        setEnabled(previous);
        setError(data.error ?? "Failed to update module setting.");
        return false;
      }

      setEnabled(data.settings.moneyTrackerEnabled);
      router.refresh();
      return true;
    } catch {
      setEnabled(previous);
      setError("Network error while updating module setting.");
      return false;
    } finally {
      setIsUpdating(false);
    }
  }

  return { enabled, isUpdating, error, toggle };
}
