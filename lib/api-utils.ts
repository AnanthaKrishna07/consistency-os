/**
 * CONSISTENCY OS — Shared API Route Utilities
 *
 * Ensures consistent authentication checks, error formats, and zero duplication.
 */

import { NextResponse } from "next/server";
import { auth } from "@/auth";

export async function requireApiUserId(): Promise<
  { userId: string; response?: never } | { userId?: never; response: NextResponse }
> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return {
      response: NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      ),
    };
  }
  return { userId };
}

export function apiError(
  message: string,
  status: number,
  details?: unknown
): NextResponse {
  return NextResponse.json(
    details !== undefined ? { error: message, details } : { error: message },
    { status }
  );
}

export function handleUnexpectedError(
  routeLabel: string,
  err: unknown
): NextResponse {
  console.error(`[${routeLabel}]`, err);
  return NextResponse.json(
    { error: "An unexpected error occurred. Please try again." },
    { status: 500 }
  );
}
