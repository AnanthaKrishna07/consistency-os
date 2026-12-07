"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutGrid,
  ArrowLeftRight,
  Wallet,
  MoreHorizontal,
  Tags,
  PiggyBank,
  PieChart,
  FileText,
  SlidersHorizontal,
  ChevronDown,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

const MORE_ITEMS = [
  { href: "/money/categories", label: "Categories", icon: Tags },
  { href: "/money/savings", label: "Savings", icon: PiggyBank },
  { href: "/money/analytics", label: "Analytics", icon: PieChart },
  { href: "/money/reports", label: "Reports", icon: FileText },
  { href: "/settings/modules", label: "Money Settings", icon: SlidersHorizontal },
];

export function MoneyNav() {
  const pathname = usePathname();

  const isHome = pathname === "/money";
  const isTransactions =
    pathname === "/money/transactions" ||
    pathname.startsWith("/money/transactions/");
  const isBudgets =
    pathname === "/money/budgets" || pathname.startsWith("/money/budgets/");
  const isMoreActive = MORE_ITEMS.some(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
  );

  return (
    <nav
      aria-label="Money Tracker navigation"
      className="flex w-full max-w-full items-center justify-between gap-0.5 overflow-x-auto rounded-xl border border-[#26344A] bg-[#0A101C] p-1 sm:inline-flex sm:w-auto sm:justify-start sm:gap-1"
    >
      <Link
        href="/money"
        aria-current={isHome ? "page" : undefined}
        className={cn(
          "flex min-h-[38px] flex-1 items-center justify-center gap-1 rounded-lg px-2 py-2 text-xs font-medium whitespace-nowrap transition-colors sm:flex-initial sm:gap-1.5 sm:px-3 sm:text-sm",
          isHome
            ? "bg-[#1C2A40] text-[#A9C9FF] shadow-sm"
            : "text-[#9AA8BE] hover:text-[#E7EDF8]"
        )}
      >
        <LayoutGrid className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
        <span>Home</span>
      </Link>

      <Link
        href="/money/transactions"
        aria-current={isTransactions ? "page" : undefined}
        className={cn(
          "flex min-h-[38px] flex-1 items-center justify-center gap-1 rounded-lg px-2 py-2 text-xs font-medium whitespace-nowrap transition-colors sm:flex-initial sm:gap-1.5 sm:px-3 sm:text-sm",
          isTransactions
            ? "bg-[#1C2A40] text-[#A9C9FF] shadow-sm"
            : "text-[#9AA8BE] hover:text-[#E7EDF8]"
        )}
      >
        <ArrowLeftRight className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
        <span>Transactions</span>
      </Link>

      <Link
        href="/money/budgets"
        aria-current={isBudgets ? "page" : undefined}
        className={cn(
          "flex min-h-[38px] flex-1 items-center justify-center gap-1 rounded-lg px-2 py-2 text-xs font-medium whitespace-nowrap transition-colors sm:flex-initial sm:gap-1.5 sm:px-3 sm:text-sm",
          isBudgets
            ? "bg-[#1C2A40] text-[#A9C9FF] shadow-sm"
            : "text-[#9AA8BE] hover:text-[#E7EDF8]"
        )}
      >
        <Wallet className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
        <span>Budgets</span>
      </Link>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="More Money Tracker options"
            className={cn(
              "flex min-h-[38px] flex-1 items-center justify-center gap-1 rounded-lg px-2 py-2 text-xs font-medium whitespace-nowrap transition-colors sm:flex-initial sm:px-3 sm:text-sm",
              isMoreActive
                ? "bg-[#1C2A40] text-[#A9C9FF] shadow-sm"
                : "text-[#9AA8BE] hover:text-[#E7EDF8]"
            )}
          >
            <MoreHorizontal className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
            <span>More</span>
            <ChevronDown className="hidden h-3.5 w-3.5 opacity-70 sm:inline" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          {MORE_ITEMS.map(({ href, label, icon: Icon }, idx) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <div key={href}>
                {idx === MORE_ITEMS.length - 1 && <DropdownMenuSeparator />}
                <DropdownMenuItem asChild>
                  <Link
                    href={href}
                    className={cn(
                      "flex items-center gap-2.5",
                      active && "text-[#A9C9FF] font-semibold"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{label}</span>
                  </Link>
                </DropdownMenuItem>
              </div>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
    </nav>
  );
}
