import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiError, handleUnexpectedError, requireApiUserId } from "@/lib/api-utils";
import { requireMoneyModuleApi } from "@/lib/finance/guard";
import { serializeDecimal } from "@/lib/finance/decimal";
import { getSerializedBudgets } from "@/lib/finance/queries";
import { getUserTimezone } from "@/lib/productivity/dates";
import { UpdateBudgetSchema } from "@/lib/validations/budget";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const moduleGuard = await requireMoneyModuleApi(userId);
    if (moduleGuard) return moduleGuard;

    const { id } = await context.params;
    const existing = await db.budget.findFirst({
      where: { id, userId },
      select: { id: true, period: true },
    });
    if (!existing) {
      return apiError("Budget not found", 404);
    }

    const body = (await request.json()) as unknown;
    const parsed = UpdateBudgetSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        "Validation failed",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    await db.budget.update({
      where: { id },
      data: {
        ...(parsed.data.limitAmount !== undefined
          ? { limitAmount: serializeDecimal(parsed.data.limitAmount) }
          : {}),
        ...(parsed.data.warningThreshold !== undefined
          ? { warningThreshold: parsed.data.warningThreshold }
          : {}),
      },
    });

    const timezone = await getUserTimezone(userId);
    const budgets = await getSerializedBudgets(userId, existing.period, timezone);
    const budget = budgets.find((b) => b.budgetId === id) ?? null;

    return NextResponse.json({ budget });
  } catch (err) {
    return handleUnexpectedError("PATCH /api/money/budgets/[id]", err);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const moduleGuard = await requireMoneyModuleApi(userId);
    if (moduleGuard) return moduleGuard;

    const { id } = await context.params;
    const existing = await db.budget.findFirst({
      where: { id, userId },
      select: { id: true },
    });
    if (!existing) {
      return apiError("Budget not found", 404);
    }

    await db.budget.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (err) {
    return handleUnexpectedError("DELETE /api/money/budgets/[id]", err);
  }
}
