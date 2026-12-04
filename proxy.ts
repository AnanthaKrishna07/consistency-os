/**
 * CONSISTENCY OS — Route Protection (Next.js 16)
 *
 * In Next.js 16, middleware.ts is replaced by proxy.ts.
 * The export must be named `proxy` (not `middleware`).
 *
 * This protects all app routes, allowing public access only to:
 * - API routes (handled by their own auth checks)
 * - Next.js internals (_next/static, _next/image)
 * - Public assets (favicon, manifest, sw.js, icons)
 * - Auth pages (login, register — handled by (auth) group layout)
 * - Offline fallback page
 */

export { auth as proxy } from "@/auth";

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|offline|manifest.json|sw.js|workbox|icons|_next/data).*)",
  ],
};
