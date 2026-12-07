import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiError, handleUnexpectedError, requireApiUserId } from "@/lib/api-utils";
import { requireMoneyModuleApi } from "@/lib/finance/guard";
import { getDefaultFallbackCategory } from "@/lib/finance/categories";
import { getCategoryAppearance } from "@/lib/finance/category-styles";
import { UpdateCategorySchema } from "@/lib/validations/category";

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
    const existing = await db.financialCategory.findFirst({
      where: { id, userId },
    });

    if (!existing) {
      return apiError("Category not found or cannot be modified", 404);
    }

    const body = (await request.json()) as unknown;
    const parsed = UpdateCategorySchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        "Validation failed",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const { name, icon, color, isArchived } = parsed.data;

    if (
      existing.isDefault &&
      (existing.name === "Other" || existing.name === "Other Income") &&
      isArchived === true
    ) {
      return apiError(
        "Fallback category cannot be archived.",
        400
      );
    }

    if (name && name.toLowerCase() !== existing.name.toLowerCase()) {
      const dup = await db.financialCategory.findFirst({
        where: {
          OR: [{ userId }, { userId: null }],
          type: existing.type,
          name: { equals: name, mode: "insensitive" },
          NOT: { id },
        },
        select: { id: true },
      });
      if (dup) {
        return apiError("A category with this name already exists.", 409);
      }
    }

    const updated = await db.financialCategory.update({
      where: { id },
      data: {
        ...(name !== undefined ? { name } : {}),
        ...(icon !== undefined ? { icon } : {}),
        ...(color !== undefined ? { color } : {}),
        ...(isArchived !== undefined ? { isArchived } : {}),
      },
      include: {
        _count: {
          select: {
            transactions: { where: { userId } },
          },
        },
      },
    });

    const appearance = getCategoryAppearance(
      updated.name,
      updated.type,
      updated.icon,
      updated.color
    );

    return NextResponse.json({
      category: {
        id: updated.id,
        name: updated.name,
        type: updated.type,
        icon: appearance.icon,
        color: appearance.color,
        isDefault: updated.isDefault,
        isArchived: updated.isArchived,
        transactionCount: updated._count.transactions,
        createdAt: updated.createdAt.toISOString(),
      },
    });
  } catch (err) {
    return handleUnexpectedError("PATCH /api/money/categories/[id]", err);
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
    const existing = await db.financialCategory.findFirst({
      where: { id, userId },
    });

    if (!existing) {
      return apiError("Category not found or cannot be deleted", 404);
    }

    if (
      existing.isDefault &&
      (existing.name === "Other" || existing.name === "Other Income")
    ) {
      return apiError(
        "The default fallback category cannot be deleted.",
        400
      );
    }

    const budgetCount = await db.budget.count({
      where: { userId, categoryId: id },
    });
    if (budgetCount > 0) {
      return apiError(
        "This category is linked to one or more budgets. Archive it instead or delete its budgets first.",
        409
      );
    }

    const fallbackId = await getDefaultFallbackCategory(userId, existing.type);

    await db.$transaction(async (tx) => {
      const txCount = await tx.financialTransaction.count({
        where: { userId, categoryId: id },
      });

      if (txCount > 0) {
        if (!fallbackId) {
          throw new Error("FALLBACK_MISSING");
        }
        await tx.financialTransaction.updateMany({
          where: { userId, categoryId: id },
          data: { categoryId: fallbackId },
        });
      }

      await tx.financialCategory.delete({ where: { id } });
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    if (err instanceof Error && err.message === "FALLBACK_MISSING") {
      return apiError(
        "Cannot delete category with existing transactions because no fallback category exists. Archive it instead.",
        409
      );
    }
    return handleUnexpectedError("DELETE /api/money/categories/[id]", err);
  }
}
