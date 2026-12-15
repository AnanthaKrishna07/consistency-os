"use client";

import { useSyncExternalStore } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_STORAGE_KEY = "consistency_pwa_install_dismissed_v1";

interface PwaInstallSnapshot {
  canNativeInstall: boolean;
  isIosSafari: boolean;
  isStandalone: boolean;
  dismissed: boolean;
}

const SERVER_SNAPSHOT: PwaInstallSnapshot = {
  canNativeInstall: false,
  isIosSafari: false,
  isStandalone: false,
  dismissed: true,
};

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let snapshot: PwaInstallSnapshot = SERVER_SNAPSHOT;
let initialized = false;
const listeners = new Set<() => void>();

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

function initStore() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;

  const standaloneMatch =
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone ===
      true;

  const ua = window.navigator.userAgent;
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);

  let dismissed = false;
  try {
    dismissed = window.localStorage.getItem(DISMISS_STORAGE_KEY) === "1";
  } catch {
    // Keep default false when storage is unavailable
  }

  snapshot = {
    canNativeInstall: !!deferredPrompt,
    isIosSafari: isIos && isSafari && !standaloneMatch,
    isStandalone: standaloneMatch,
    dismissed,
  };

  window.addEventListener("beforeinstallprompt", (event: Event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    snapshot = { ...snapshot, canNativeInstall: true };
    emitChange();
  });

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    snapshot = { ...snapshot, canNativeInstall: false, isStandalone: true };
    emitChange();
  });
}

function subscribe(listener: () => void) {
  initStore();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): PwaInstallSnapshot {
  initStore();
  return snapshot;
}

function getServerSnapshot(): PwaInstallSnapshot {
  return SERVER_SNAPSHOT;
}

async function promptInstall(): Promise<void> {
  if (!deferredPrompt) return;
  await deferredPrompt.prompt();
  const choice = await deferredPrompt.userChoice;
  if (choice.outcome === "accepted") {
    deferredPrompt = null;
    snapshot = { ...snapshot, canNativeInstall: false };
    emitChange();
  }
}

function dismiss(): void {
  snapshot = { ...snapshot, dismissed: true };
  try {
    window.localStorage.setItem(DISMISS_STORAGE_KEY, "1");
  } catch {
    // Ignore storage failures in private browsing
  }
  emitChange();
}

export function usePwaInstall() {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const showInstallBanner =
    !state.isStandalone &&
    !state.dismissed &&
    (state.canNativeInstall || state.isIosSafari);

  return {
    canNativeInstall: state.canNativeInstall,
    isIosSafari: state.isIosSafari,
    isStandalone: state.isStandalone,
    showInstallBanner,
    promptInstall,
    dismiss,
  };
}
