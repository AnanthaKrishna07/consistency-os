import * as React from "react";

/**
 * Per-request memoization wrapper around React `cache()`.
 * Falls back to identity in non-RSC environments (e.g., Vitest).
 * Strict per-request isolation — never caches across users or HTTP requests.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function perRequestCache<T extends (...args: any[]) => any>(fn: T): T {
  return typeof React.cache === "function" ? React.cache(fn) : fn;
}
