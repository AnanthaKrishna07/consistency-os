"use client";

import { WifiOff } from "lucide-react";

export default function OfflinePage() {
  return (
    <div className="min-h-dvh flex flex-col items-center justify-center bg-[#080A0D] px-6 text-center">
      {/* Icon */}
      <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-2xl bg-[#151B23] border border-[#1E2630]">
        <WifiOff className="h-9 w-9 text-[#4A5568]" />
      </div>

      {/* App name */}
      <p className="mb-2 text-sm font-semibold tracking-widest text-[#29D5F2] uppercase">
        CONSISTENCY OS
      </p>

      {/* Heading */}
      <h1 className="mb-3 text-2xl font-bold text-[#E2E8F0]">
        You&apos;re Offline
      </h1>

      {/* Body */}
      <p className="mb-8 max-w-sm text-sm text-[#A0ADB8]">
        No internet connection detected. Check your network and try again. Your
        data is safe and will sync when you reconnect.
      </p>

      {/* Reload button */}
      <button
        onClick={() => window.location.reload()}
        className="rounded-lg bg-[#29D5F2] px-6 py-2.5 text-sm font-semibold text-[#080A0D] transition-opacity hover:opacity-90 active:opacity-80"
      >
        Try Again
      </button>
    </div>
  );
}
