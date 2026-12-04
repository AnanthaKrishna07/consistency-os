import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiError, handleUnexpectedError, requireApiUserId } from "@/lib/api-utils";
import { requireMoneyModuleApi } from "@/lib/finance/guard";
import { serializeDecimal, toDecimal } from "@/lib/finance/decimal";
import { getSerializedSavingsGoals } from "@/lib/finance/queries";
import { UpdateSavingsGoalSchema } from "@/lib/validations/savings";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const moduleGuard = await requireMoneyModuleApi(userId);
    if (moduleGuard) return moduleGuard;

    const { id } = await context.params;
    const goals = await getSerializedSavingsGoals(userId);
    const goal = goals.find((g) => g.goalId === id);

    if (!goal) {
      return apiError("Savings goal not found", 404);
    }

    return NextResponse.json({ goal });
  } catch (err) {
    return handleUnexpectedError("GET /api/money/savings/[id]", err);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const moduleGuard = await requireMoneyModuleApi(userId);
    if (moduleGuard) return moduleGuard;

    const { id } = await context.params;
    const existing = await db.savingsGoal.findFirst({
      where: { id, userId },
    });

    if (!existing) {
      return apiError("Savings goal not found", 404);
    }

    const body = (await request.json()) as unknown;
    const parsed = UpdateSavingsGoalSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        "Validation failed",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const nextTarget =
      parsed.data.targetAmount !== undefined
        ? toDecimal(parsed.data.targetAmount)
        : toDecimal(existing.targetAmount);
    const current = toDecimal(existing.currentAmount);

    const nextCompleted =
      parsed.data.isCompleted !== undefined
        ? parsed.data.isCompleted
        : current.gte(nextTarget);

    await db.savingsGoal.update({
      where: { id },
      data: {
        ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
        ...(parsed.data.targetAmount !== undefined
          ? { targetAmount: serializeDecimal(nextTarget) }
          : {}),
        ...(parsed.data.targetDate !== undefined
          ? {
              targetDate: parsed.data.targetDate
                ? new Date(parsed.data.targetDate)
                : null,
            }
          : {}),
        ...(parsed.data.description !== undefined
          ? { description: parsed.data.description }
          : {}),
        isCompleted: nextCompleted,
      },
    });

    const goals = await getSerializedSavingsGoals(userId);
    const goal = goals.find((g) => g.goalId === id) ?? null;

    return NextResponse.json({ goal });
  } catch (err) {
    return handleUnexpectedError("PATCH /api/money/savings/[id]", err);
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
    const existing = await db.savingsGoal.findFirst({
      where: { id, userId },
      select: { id: true },
    });

    if (!existing) {
      return apiError("Savings goal not found", 404);
    }

    await db.savingsGoal.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (err) {
    return handleUnexpectedError("DELETE /api/money/savings/[id]", err);
  }
}
