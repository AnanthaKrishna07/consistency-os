import { NextResponse } from "next/server";
import { handleUnexpectedError, requireApiUserId } from "@/lib/api-utils";
import { getUserTimezone } from "@/lib/productivity/dates";
import { getProductivityAnalytics } from "@/lib/productivity/analytics";

export async function GET(request: Request) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const { searchParams } = new URL(request.url);
    const daysParam = Number(searchParams.get("days") ?? "30");
    const days = Number.isFinite(daysParam) ? daysParam : 30;

    const timezone = await getUserTimezone(userId);
    const analytics = await getProductivityAnalytics(userId, timezone, days);

    return NextResponse.json({ analytics });
  } catch (err) {
    return handleUnexpectedError("GET /api/analytics/productivity", err);
  }
}
