/**
 * Deterministic category icon and colour resolution for Exacta Money.
 * Ensures every default and custom category has an intuitive icon & colour
 * across Transaction rows, Quick-pick category grids, Budgets, and Pie Charts.
 */

import type { TransactionType } from "@prisma/client";

export const CATEGORY_ICON_OPTIONS = [
  "Utensils",
  "ShoppingCart",
  "Car",
  "Home",
  "Zap",
  "HeartPulse",
  "Film",
  "ShoppingBag",
  "GraduationCap",
  "Plane",
  "Sparkles",
  "Shield",
  "PiggyBank",
  "Repeat",
  "Coffee",
  "Smartphone",
  "Briefcase",
  "Laptop",
  "Building2",
  "TrendingUp",
  "Gift",
  "Award",
  "Wallet",
  "Tag",
] as const;

export type CategoryIconName = (typeof CATEGORY_ICON_OPTIONS)[number];

export const CATEGORY_COLOR_OPTIONS = [
  "#80ABF5", // Soft Sky Blue
  "#55D99A", // Emerald Mint
  "#F08080", // Soft Coral
  "#FBBF24", // Warm Amber
  "#A78BFA", // Soft Violet
  "#2DD4BF", // Teal
  "#FB923C", // Tangerine
  "#F472B6", // Rose
  "#38BDF8", // Ocean Blue
  "#818CF8", // Indigo
  "#A3E635", // Lime
  "#94A3B8", // Slate
] as const;

const DEFAULT_CATEGORY_STYLE_MAP: Record<
  string,
  { icon: CategoryIconName; color: string }
> = {
  // Expenses
  "food & dining": { icon: "Utensils", color: "#80ABF5" },
  food: { icon: "Utensils", color: "#80ABF5" },
  dining: { icon: "Utensils", color: "#80ABF5" },
  groceries: { icon: "ShoppingCart", color: "#55D99A" },
  transportation: { icon: "Car", color: "#38BDF8" },
  transport: { icon: "Car", color: "#38BDF8" },
  "housing & rent": { icon: "Home", color: "#A78BFA" },
  rent: { icon: "Home", color: "#A78BFA" },
  utilities: { icon: "Zap", color: "#FBBF24" },
  bills: { icon: "Zap", color: "#FBBF24" },
  healthcare: { icon: "HeartPulse", color: "#F08080" },
  health: { icon: "HeartPulse", color: "#F08080" },
  entertainment: { icon: "Film", color: "#F472B6" },
  shopping: { icon: "ShoppingBag", color: "#FB923C" },
  education: { icon: "GraduationCap", color: "#818CF8" },
  travel: { icon: "Plane", color: "#2DD4BF" },
  "personal care": { icon: "Sparkles", color: "#F472B6" },
  insurance: { icon: "Shield", color: "#94A3B8" },
  "savings transfer": { icon: "PiggyBank", color: "#55D99A" },
  subscriptions: { icon: "Repeat", color: "#A78BFA" },
  other: { icon: "Tag", color: "#94A3B8" },

  // Income
  salary: { icon: "Briefcase", color: "#55D99A" },
  freelance: { icon: "Laptop", color: "#38BDF8" },
  business: { icon: "Building2", color: "#80ABF5" },
  investment: { icon: "TrendingUp", color: "#2DD4BF" },
  "rental income": { icon: "Home", color: "#A78BFA" },
  gift: { icon: "Gift", color: "#F472B6" },
  bonus: { icon: "Award", color: "#FBBF24" },
  "other income": { icon: "Wallet", color: "#94A3B8" },
};

export function getCategoryAppearance(
  name: string,
  type: TransactionType,
  savedIcon?: string | null,
  savedColor?: string | null
): { icon: CategoryIconName; color: string } {
  const key = name.trim().toLowerCase();
  const fallback = DEFAULT_CATEGORY_STYLE_MAP[key] ?? {
    icon: type === "INCOME" ? ("Wallet" as CategoryIconName) : ("Tag" as CategoryIconName),
    color: type === "INCOME" ? "#55D99A" : "#80ABF5",
  };

  const icon =
    savedIcon &&
    (CATEGORY_ICON_OPTIONS as readonly string[]).includes(savedIcon)
      ? (savedIcon as CategoryIconName)
      : fallback.icon;

  const color =
    savedColor && /^#[0-9A-Fa-f]{6}$/.test(savedColor)
      ? savedColor
      : fallback.color;

  return { icon, color };
}
