import type { Metadata } from "next";
import { requireAuth } from "@/lib/auth-helpers";
import { getUserCategories } from "@/lib/finance/queries";
import { CategoriesClient } from "@/components/money/categories-client";

export const metadata: Metadata = {
  title: "Categories",
};

export default async function CategoriesPage() {
  const user = await requireAuth();
  const categories = await getUserCategories(user.id, { includeArchived: true });

  return <CategoriesClient initialCategories={categories} />;
}
