/**
 * CONSISTENCY OS — Serwist Service Worker
 *
 * Security & data-safety rules enforced BEFORE defaultCache:
 * 1. Auth endpoints (/api/auth/*) are ALWAYS NetworkOnly (session/CSRF safety).
 * 2. Financial endpoints & pages (/api/money/*, /money/*) are ALWAYS NetworkOnly
 *    (sensitive financial data is never cached; mutations require live network).
 * 3. Settings & profile endpoints (/api/settings, /api/profile*) are ALWAYS NetworkOnly.
 * 4. Offline document fallback serves /offline.
 * 5. Supports SKIP_WAITING and CLEAR_CACHES messages for controlled updates and logout purge.
 */

import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry, RuntimeCaching, SerwistGlobalConfig } from "serwist";
import { NetworkOnly, Serwist } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
    skipWaiting?: () => Promise<void>;
  }
}

interface SwMessageEvent {
  data?: { type?: string };
  waitUntil?: (promise: Promise<unknown>) => void;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const swSelf = self as any as WorkerGlobalScope & {
  __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  skipWaiting: () => Promise<void>;
  addEventListener: (
    type: string,
    listener: (event: SwMessageEvent) => void
  ) => void;
};

const securityRules: RuntimeCaching[] = [
  {
    matcher: ({ url }) =>
      url.pathname.startsWith("/api/auth/") ||
      url.pathname.startsWith("/api/money/") ||
      url.pathname.startsWith("/api/settings") ||
      url.pathname.startsWith("/api/profile") ||
      url.pathname === "/money" ||
      url.pathname.startsWith("/money/"),
    handler: new NetworkOnly(),
  },
  {
    matcher: ({ request, url }) =>
      url.pathname.startsWith("/api/") && request.method !== "GET",
    handler: new NetworkOnly(),
  },
];

const serwist = new Serwist({
  precacheEntries: (self as unknown as WorkerGlobalScope).__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [...securityRules, ...defaultCache],
  fallbacks: {
    entries: [
      {
        url: "/offline",
        matcher({ request }) {
          return request.destination === "document";
        },
      },
    ],
  },
});

swSelf.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") {
    void swSelf.skipWaiting();
  }
  if (event.data?.type === "CLEAR_CACHES" && typeof caches !== "undefined") {
    const purge = caches
      .keys()
      .then((keys) => Promise.all(keys.map((key) => caches.delete(key))));
    event.waitUntil?.(purge);
  }
});

serwist.addEventListeners();
