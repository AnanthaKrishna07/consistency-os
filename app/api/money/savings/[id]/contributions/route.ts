import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiError, handleUnexpectedError, requireApiUserId } from "@/lib/api-utils";
import { requireMoneyModuleApi } from "@/lib/finance/guard";
import {
  addDecimals,
  serializeDecimal,
  subtractDecimals,
  toDecimal,
} from "@/lib/finance/decimal";
import { getSerializedSavingsGoals } from "@/lib/finance/queries";
import { AddContributionSchema } from "@/lib/validations/savings";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const moduleGuard = await requireMoneyModuleApi(userId);
    if (moduleGuard) return moduleGuard;

    const { id: savingsGoalId } = await context.params;

    const body = (await request.json()) as unknown;
    const parsed = AddContributionSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        "Validation failed",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const { type, amount, date, note } = parsed.data;
    const delta = toDecimal(amount);

    await db.$transaction(async (tx) => {
      const goal = await tx.savingsGoal.findFirst({
        where: { id: savingsGoalId, userId },
      });

      if (!goal) {
        throw new Error("NOT_FOUND");
      }

      const current = toDecimal(goal.currentAmount);
      if (type === "WITHDRAWAL" && current.lt(delta)) {
        throw new Error("INSUFFICIENT_BALANCE");
      }

      const nextAmount =
        type === "CONTRIBUTION"
          ? addDecimals(current, delta)
          : subtractDecimals(current, delta);

      const target = toDecimal(goal.targetAmount);

      await tx.savingsContribution.create({
        data: {
          savingsGoalId,
          type,
          amount: serializeDecimal(delta),
          date: new Date(date),
          note: note ?? null,
        },
      });

      await tx.savingsGoal.update({
        where: { id: savingsGoalId },
        data: {
          currentAmount: serializeDecimal(nextAmount),
          isCompleted: nextAmount.gte(target),
        },
      });
    });

    const goals = await getSerializedSavingsGoals(userId);
    const goal = goals.find((g) => g.goalId === savingsGoalId) ?? null;

    return NextResponse.json({ goal }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return apiError("Savings goal not found", 404);
    }
    if (err instanceof Error && err.message === "INSUFFICIENT_BALANCE") {
      return apiError(
        "Withdrawal amount exceeds current saved balance.",
        400
      );
    }
    return handleUnexpectedError(
      "POST /api/money/savings/[id]/contributions",
      err
    );
  }
}
