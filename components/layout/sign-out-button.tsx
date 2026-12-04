"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import { LogOut, Loader2 } from "lucide-react";

interface SignOutButtonProps {
  className?: string;
}

/**
 * Client sign-out button that purges Cache Storage and notifies any active
 * Service Worker before clearing the NextAuth session.
 */
export function SignOutButton({ className }: SignOutButtonProps) {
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
      title="Sign out"
      aria-label="Sign out"
      className={
        className ??
        "flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#4A5568] transition-colors hover:bg-[#1E2630] hover:text-[#EF4444] disabled:opacity-50"
      }
    >
      {signingOut ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <LogOut className="h-4 w-4" />
      )}
    </button>
  );
}
