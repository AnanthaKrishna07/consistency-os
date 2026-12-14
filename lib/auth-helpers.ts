/**
 * CONSISTENCY OS — Server-side Auth Helpers
 *
 * Use these in Server Components and API Route Handlers.
 * Never use these on the client side.
 */

import { auth } from "@/auth";
import { redirect } from "next/navigation";
import type { Session } from "next-auth";
import { perRequestCache } from "@/lib/request-cache";

export type AuthUser = NonNullable<Session["user"]> & { id: string };

const getCachedSession = perRequestCache(async () => auth());

/**
 * Get the current authenticated user from the session.
 * Cached per request via React `cache()` to avoid redundant JWT verification.
 * Returns null if not authenticated.
 * Safe to call in any Server Component.
 */
export async function getCurrentUser(): Promise<AuthUser | null> {
  const session = await getCachedSession();
  if (!session?.user?.id) return null;
  return session.user as AuthUser;
}

/**
 * Require an authenticated user. Redirects to /login if not authenticated.
 * Use in protected Server Components and layouts.
 *
 * @returns The authenticated user (never null — redirects instead)
 */
export async function requireAuth(): Promise<AuthUser> {
  const session = await getCachedSession();
  if (!session?.user?.id) {
    redirect("/login");
  }
  return session.user as AuthUser;
}
