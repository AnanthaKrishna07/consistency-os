import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { apiError, handleUnexpectedError, requireApiUserId } from "@/lib/api-utils";
import { requireMoneyModuleApi } from "@/lib/finance/guard";
import { serializeDecimal } from "@/lib/finance/decimal";
import { getSerializedBudgets } from "@/lib/finance/queries";
import {
  getLocalTodayStr,
  getUserTimezone,
  localDateStrToStorageDate,
} from "@/lib/productivity/dates";
import { CreateBudgetSchema } from "@/lib/validations/budget";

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

    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) {
      return apiError("Invalid period format. Expected YYYY-MM.", 400);
    }

    const budgets = await getSerializedBudgets(userId, period, timezone);
    return NextResponse.json({ period, budgets });
  } catch (err) {
    return handleUnexpectedError("GET /api/money/budgets", err);
  }
}

export async function POST(request: Request) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const moduleGuard = await requireMoneyModuleApi(userId);
    if (moduleGuard) return moduleGuard;

    const body = (await request.json()) as unknown;
    const parsed = CreateBudgetSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        "Validation failed",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const {
      period,
      name,
      startDate,
      endDate,
      categoryId,
      limitAmount,
      warningThreshold,
    } = parsed.data;
    if (startDate && endDate && startDate > endDate) {
      return apiError("Start date must be on or before end date.", 400);
    }
    const normalizedCategoryId = categoryId ?? null;

    // Validate category if specified (must belong to user/system, be active, and be EXPENSE)
    if (normalizedCategoryId) {
      const category = await db.financialCategory.findFirst({
        where: {
          id: normalizedCategoryId,
          OR: [{ userId }, { userId: null }],
          isArchived: false,
        },
        select: { id: true, type: true },
      });

      if (!category) {
        return apiError("Selected category was not found or is archived", 400);
      }
      if (category.type !== "EXPENSE") {
        return apiError("Budgets can only be set for EXPENSE categories", 400);
      }
    }

    // Explicit uniqueness check (important for null categoryId overall budget in PostgreSQL)
    const existing = await db.budget.findFirst({
      where: {
        userId,
        period,
        categoryId: normalizedCategoryId,
      },
      select: { id: true },
    });

    if (existing) {
      return apiError(
        normalizedCategoryId
          ? "A budget for this category already exists in this period."
          : "An overall monthly budget already exists for this period.",
        409
      );
    }

    const timezone = await getUserTimezone(userId);
    const created = await db.budget.create({
      data: {
        userId,
        period,
        name: name?.trim() || null,
        startDate: startDate ? localDateStrToStorageDate(startDate, timezone) : null,
        endDate: endDate ? localDateStrToStorageDate(endDate, timezone) : null,
        categoryId: normalizedCategoryId,
        limitAmount: serializeDecimal(limitAmount),
        warningThreshold: warningThreshold ?? null,
      },
      select: { id: true },
    });

    const budgets = await getSerializedBudgets(userId, period, timezone);
    const budget = budgets.find((b) => b.budgetId === created.id) ?? null;

    return NextResponse.json({ budget }, { status: 201 });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      return apiError("A budget for this period and category already exists", 409);
    }
    return handleUnexpectedError("POST /api/money/budgets", err);
  }
}
