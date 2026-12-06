"use client";

import { useEffect, useState } from "react";
import { Download, RefreshCw, WifiOff, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { usePwaInstall } from "@/hooks/use-pwa-install";

export function PwaStatusBanner() {
  const isOnline = useOnlineStatus();
  const {
    canNativeInstall,
    isIosSafari,
    showInstallBanner,
    promptInstall,
    dismiss,
  } = usePwaInstall();

  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(
    null
  );

  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }

    let cancelled = false;

    navigator.serviceWorker
      .getRegistration()
      .then((reg) => {
        if (!reg || cancelled) return;
        if (reg.waiting) {
          setWaitingWorker(reg.waiting);
        }
        reg.addEventListener("updatefound", () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener("statechange", () => {
            if (
              installing.state === "installed" &&
              navigator.serviceWorker.controller
            ) {
              setWaitingWorker(installing);
            }
          });
        });
      })
      .catch(() => {
        // SW not registered (e.g. dev mode)
      });

    return () => {
      cancelled = true;
    };
  }, []);

  function handleApplyUpdate() {
    if (!waitingWorker) {
      window.location.reload();
      return;
    }
    waitingWorker.postMessage({ type: "SKIP_WAITING" });
    navigator.serviceWorker.addEventListener(
      "controllerchange",
      () => {
        window.location.reload();
      },
      { once: true }
    );
  }

  return (
    <div className="w-full max-w-full space-y-2 overflow-hidden">
      {!isOnline && (
        <div className="flex items-center gap-2.5 border-b border-[#F5A623]/30 bg-[#F5A623]/10 px-4 py-2 text-xs text-[#F5A623]">
          <WifiOff className="h-4 w-4 shrink-0" />
          <span className="min-w-0 flex-1 break-words">
            You are offline. Financial actions and account changes require an
            active internet connection.
          </span>
        </div>
      )}

      {waitingWorker && (
        <div className="flex items-center justify-between gap-3 border-b border-[#29D5F2]/30 bg-[#29D5F2]/10 px-4 py-2 text-xs text-[#E2E8F0]">
          <span className="min-w-0 flex-1">A new version of Exacta is ready.</span>
          <Button size="sm" onClick={handleApplyUpdate} className="h-7 shrink-0 px-2.5 text-xs">
            <RefreshCw className="h-3 w-3" />
            Update
          </Button>
        </div>
      )}

      {showInstallBanner && (
        <div className="flex w-full items-center justify-between gap-2 border-b border-[#1E2630] bg-[#11151B] px-4 py-2 text-xs text-[#A0ADB8]">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <Download className="h-4 w-4 shrink-0 text-[#29D5F2]" />
            {canNativeInstall ? (
              <span className="min-w-0 flex-1 truncate">
                Install <strong className="text-[#E2E8F0]">Exacta</strong>{" "}
                for quick launch &amp; standalone mode.
              </span>
            ) : isIosSafari ? (
              <span className="min-w-0 flex-1 break-words leading-snug">
                Install on iOS: tap <strong className="text-[#E2E8F0]">Share</strong>{" "}
                then <strong className="text-[#E2E8F0]">Add to Home Screen</strong>.
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {canNativeInstall && (
              <Button
                size="sm"
                onClick={() => void promptInstall()}
                className="h-7 px-2.5 text-xs"
              >
                Install
              </Button>
            )}
            <button
              type="button"
              onClick={dismiss}
              aria-label="Dismiss install banner"
              className="rounded p-1 text-[#4A5568] hover:bg-[#1E2630] hover:text-[#E2E8F0]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
