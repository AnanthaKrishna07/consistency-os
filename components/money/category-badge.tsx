"use client";

import {
  Utensils,
  ShoppingCart,
  Car,
  Home,
  Zap,
  HeartPulse,
  Film,
  ShoppingBag,
  GraduationCap,
  Plane,
  Sparkles,
  Shield,
  PiggyBank,
  Repeat,
  Coffee,
  Smartphone,
  Briefcase,
  Laptop,
  Building2,
  TrendingUp,
  Gift,
  Award,
  Wallet,
  Tag,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ICON_COMPONENTS: Record<string, LucideIcon> = {
  Utensils,
  ShoppingCart,
  Car,
  Home,
  Zap,
  HeartPulse,
  Film,
  ShoppingBag,
  GraduationCap,
  Plane,
  Sparkles,
  Shield,
  PiggyBank,
  Repeat,
  Coffee,
  Smartphone,
  Briefcase,
  Laptop,
  Building2,
  TrendingUp,
  Gift,
  Award,
  Wallet,
  Tag,
};

interface CategoryBadgeProps {
  icon?: string | null;
  color?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function CategoryIcon({
  icon,
  color,
  size = "md",
  className,
}: CategoryBadgeProps) {
  const Icon = (icon && ICON_COMPONENTS[icon]) || Tag;
  const resolvedColor = color ?? "#80ABF5";

  const dims =
    size === "sm"
      ? "h-8 w-8 rounded-lg"
      : size === "lg"
        ? "h-11 w-11 rounded-xl"
        : "h-10 w-10 rounded-xl";
  const iconDims =
    size === "sm" ? "h-4 w-4" : size === "lg" ? "h-5 w-5" : "h-4 w-4";

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center border",
        dims,
        className
      )}
      style={{
        backgroundColor: `${resolvedColor}20`,
        borderColor: `${resolvedColor}40`,
        color: resolvedColor,
      }}
    >
      <Icon className={iconDims} />
    </span>
  );
}
