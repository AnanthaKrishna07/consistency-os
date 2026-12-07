import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiError, handleUnexpectedError, requireApiUserId } from "@/lib/api-utils";
import { requireMoneyModuleApi } from "@/lib/finance/guard";
import { getUserCategories } from "@/lib/finance/queries";
import { getCategoryAppearance } from "@/lib/finance/category-styles";
import { CreateCategorySchema } from "@/lib/validations/category";
import type { TransactionType } from "@prisma/client";

export async function GET(request: Request) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const moduleGuard = await requireMoneyModuleApi(userId);
    if (moduleGuard) return moduleGuard;

    const { searchParams } = new URL(request.url);
    const typeParam = searchParams.get("type");
    const includeArchived = searchParams.get("includeArchived") === "true";

    const type =
      typeParam === "INCOME" || typeParam === "EXPENSE"
        ? (typeParam as TransactionType)
        : undefined;

    const categories = await getUserCategories(userId, {
      type,
      includeArchived,
    });

    return NextResponse.json({ categories });
  } catch (err) {
    return handleUnexpectedError("GET /api/money/categories", err);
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
    const parsed = CreateCategorySchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        "Validation failed",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const { name, type, icon, color } = parsed.data;

    // Check case-insensitive duplicate for this user and type
    const existing = await db.financialCategory.findFirst({
      where: {
        OR: [{ userId }, { userId: null }],
        type,
        name: { equals: name, mode: "insensitive" },
      },
      select: { id: true, isArchived: true },
    });

    if (existing) {
      return apiError(
        existing.isArchived
          ? "An archived category with this name already exists. Restore it instead."
          : "A category with this name already exists.",
        409
      );
    }

    const appearance = getCategoryAppearance(name, type, icon, color);

    const created = await db.financialCategory.create({
      data: {
        userId,
        name,
        type,
        icon: appearance.icon,
        color: appearance.color,
        isDefault: false,
        isArchived: false,
      },
    });

    return NextResponse.json(
      {
        category: {
          id: created.id,
          name: created.name,
          type: created.type,
          icon: appearance.icon,
          color: appearance.color,
          isDefault: created.isDefault,
          isArchived: created.isArchived,
          transactionCount: 0,
          createdAt: created.createdAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return handleUnexpectedError("POST /api/money/categories", err);
  }
}
