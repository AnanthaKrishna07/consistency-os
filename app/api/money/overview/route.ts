import { NextResponse } from "next/server";
import type { PaymentMethod } from "@prisma/client";
import {
  apiError,
  handleUnexpectedError,
  requireApiUserId,
} from "@/lib/api-utils";
import { requireMoneyModuleApi } from "@/lib/finance/guard";
import { getMoneyOverviewData } from "@/lib/finance/queries";
import { getLocalTodayStr, getUserTimezone } from "@/lib/productivity/dates";

const VALID_METHODS = new Set<string>([
  "ALL",
  "CASH",
  "UPI",
  "BANK_TRANSFER",
  "DEBIT_CARD",
  "CREDIT_CARD",
  "OTHER",
]);

const VALID_RANGES = new Set<string>(["7d", "month", "3m", "6m"]);

export async function GET(request: Request) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const moduleGuard = await requireMoneyModuleApi(userId);
    if (moduleGuard) return moduleGuard;

    const timezone = await getUserTimezone(userId);
    const { searchParams } = new URL(request.url);
    const period =
      searchParams.get("period") ?? getLocalTodayStr(timezone).slice(0, 7);
    const account = searchParams.get("account") ?? "ALL";
    const trendRange = searchParams.get("range") ?? "month";

    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) {
      return apiError("Invalid period format. Expected YYYY-MM.", 400);
    }
    if (!VALID_METHODS.has(account)) {
      return apiError("Invalid account filter.", 400);
    }
    if (!VALID_RANGES.has(trendRange)) {
      return apiError("Invalid trend range.", 400);
    }

    const overview = await getMoneyOverviewData(userId, timezone, {
      period,
      account: account as PaymentMethod | "ALL",
      trendRange: trendRange as "7d" | "month" | "3m" | "6m",
    });

    return NextResponse.json({ overview });
  } catch (err) {
    return handleUnexpectedError("GET /api/money/overview", err);
  }
}
