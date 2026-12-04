"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutGrid,
  ArrowLeftRight,
  Tags,
  Wallet,
  PiggyBank,
  BarChart3,
  FileText,
} from "lucide-react";
import { cn } from "@/lib/utils";

const MONEY_TABS = [
  { href: "/money", label: "Overview", icon: LayoutGrid, exact: true },
  {
    href: "/money/transactions",
    label: "Transactions",
    icon: ArrowLeftRight,
    exact: false,
  },
  {
    href: "/money/categories",
    label: "Categories",
    icon: Tags,
    exact: false,
  },
  {
    href: "/money/budgets",
    label: "Budgets",
    icon: Wallet,
    exact: false,
  },
  {
    href: "/money/savings",
    label: "Savings",
    icon: PiggyBank,
    exact: false,
  },
  {
    href: "/money/analytics",
    label: "Analytics",
    icon: BarChart3,
    exact: false,
  },
  {
    href: "/money/reports",
    label: "Reports",
    icon: FileText,
    exact: false,
  },
];

export function MoneyNav() {
  const pathname = usePathname();

  return (
    <div className="inline-flex flex-wrap rounded-lg border border-[#1E2630] bg-[#11151B] p-1">
      {MONEY_TABS.map(({ href, label, icon: Icon, exact }) => {
        const active = exact ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs sm:text-sm font-medium transition-colors",
              active
                ? "bg-[#151B23] text-[#29D5F2] shadow-sm"
                : "text-[#A0ADB8] hover:text-[#E2E8F0]"
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </Link>
        );
      })}
    </div>
  );
}
