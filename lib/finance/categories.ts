/**
 * Default financial category seeding for CONSISTENCY OS.
 *
 * Rules:
 * - Seeding is idempotent — safe to call multiple times.
 * - System categories have userId = null.
 * - User categories are created with the user's ID.
 * - Uses createMany with skipDuplicates to avoid errors on re-seed.
 * - Called when Money Tracker is enabled for the first time.
 */

import { db } from "@/lib/db";
import type { TransactionType } from "@prisma/client";

// ============================================================
// DEFAULT CATEGORIES
// ============================================================

const DEFAULT_INCOME_CATEGORIES: string[] = [
  "Salary",
  "Freelance",
  "Business",
  "Investment",
  "Rental Income",
  "Gift",
  "Bonus",
  "Other Income",
];

const DEFAULT_EXPENSE_CATEGORIES: string[] = [
  "Food & Dining",
  "Transportation",
  "Housing & Rent",
  "Utilities",
  "Healthcare",
  "Entertainment",
  "Shopping",
  "Education",
  "Travel",
  "Personal Care",
  "Insurance",
  "Savings Transfer",
  "Subscriptions",
  "Groceries",
  "Other",
];

// ============================================================
// SEEDING FUNCTIONS
// ============================================================

/**
 * Seed default financial categories for a specific user.
 * Creates user-scoped copies of all default categories.
 * Idempotent — skips categories that already exist for this user.
 *
 * @param userId - The authenticated user's ID
 */
export async function seedDefaultCategories(userId: string): Promise<void> {
  const incomeData = DEFAULT_INCOME_CATEGORIES.map((name) => ({
    userId,
    name,
    type: "INCOME" as TransactionType,
    isDefault: true,
    isArchived: false,
  }));

  const expenseData = DEFAULT_EXPENSE_CATEGORIES.map((name) => ({
    userId,
    name,
    type: "EXPENSE" as TransactionType,
    isDefault: true,
    isArchived: false,
  }));

  await db.financialCategory.createMany({
    data: [...incomeData, ...expenseData],
    skipDuplicates: true,
  });
}

/**
 * Check whether a user has had their default categories seeded.
 * Returns true if at least one default category exists for the user.
 */
export async function hasDefaultCategories(userId: string): Promise<boolean> {
  const count = await db.financialCategory.count({
    where: {
      userId,
      isDefault: true,
    },
  });
  return count > 0;
}

/**
 * Seed default categories only if they haven't been seeded yet.
 * Safe to call on every Money Tracker enable — only seeds once.
 *
 * @param userId - The authenticated user's ID
 */
export async function seedDefaultCategoriesIfNeeded(
  userId: string
): Promise<void> {
  const alreadySeeded = await hasDefaultCategories(userId);
  if (!alreadySeeded) {
    await seedDefaultCategories(userId);
  }
}

/**
 * Get a user's default "Other" or "Other Income" category ID.
 * Used as a fallback when a category is deleted.
 */
export async function getDefaultFallbackCategory(
  userId: string,
  type: TransactionType
): Promise<string | null> {
  const fallbackName = type === "INCOME" ? "Other Income" : "Other";
  const category = await db.financialCategory.findFirst({
    where: {
      userId,
      name: fallbackName,
      type,
      isArchived: false,
    },
    select: { id: true },
  });
  return category?.id ?? null;
}

// ============================================================
// CATEGORY NAMES (exported for use in seed script and tests)
// ============================================================

export { DEFAULT_INCOME_CATEGORIES, DEFAULT_EXPENSE_CATEGORIES };
