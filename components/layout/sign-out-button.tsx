"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import { LogOut, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface SignOutButtonProps {
  className?: string;
  label?: string;
  showLabel?: boolean;
}

/**
 * Client sign-out button that purges Cache Storage and notifies any active
 * Service Worker before clearing the NextAuth session.
 */
export function SignOutButton({
  className,
  label = "Sign Out",
  showLabel = false,
}: SignOutButtonProps) {
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
        navigator.serviceWorker.controller?.postMessage({
          type: "CLEAR_CACHES",
        });
      }
      if (typeof caches !== "undefined") {
        const keys = await caches.keys();
        await Promise.all(keys.map((key) => caches.delete(key)));
      }
    } catch {
      // Never block sign-out if cache API fails
    }

    await signOut({ callbackUrl: "/login" });
  }

  return (
    <button
      type="button"
      disabled={signingOut}
      onClick={() => void handleSignOut()}
      title={showLabel ? undefined : label}
      aria-label={label}
      className={cn(
        showLabel
          ? "group flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-[#A0ADB8] transition-all duration-150 hover:bg-[#1E2630]/80 hover:text-[#EF4444] disabled:opacity-50"
          : "flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#64748B] transition-colors hover:bg-[#1E2630] hover:text-[#EF4444] disabled:opacity-50",
        className
      )}
    >
      {signingOut ? (
        <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
      ) : (
        <LogOut
          className={cn(
            "shrink-0 transition-colors",
            showLabel
              ? "h-4 w-4 text-[#64748B] group-hover:text-[#EF4444]"
              : "h-4 w-4"
          )}
        />
      )}
      {showLabel && <span className="truncate">{label}</span>}
    </button>
  );
}
