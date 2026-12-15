"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  LayoutGrid,
  Target,
  CalendarDays,
  Trophy,
  Calendar,
  BookOpen,
  BarChart3,
  ArrowLeftRight,
  Tags,
  PiggyBank,
  Wallet,
  FileText,
  Settings,
  type LucideIcon,
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export type NavIconName =
  | "LayoutDashboard"
  | "LayoutGrid"
  | "Target"
  | "CalendarDays"
  | "Trophy"
  | "Calendar"
  | "BookOpen"
  | "BarChart3"
  | "ArrowLeftRight"
  | "Tags"
  | "PiggyBank"
  | "Wallet"
  | "FileText"
  | "Settings";

const ICON_MAP: Record<NavIconName, LucideIcon> = {
  LayoutDashboard,
  LayoutGrid,
  Target,
  CalendarDays,
  Trophy,
  Calendar,
  BookOpen,
  BarChart3,
  ArrowLeftRight,
  Tags,
  PiggyBank,
  Wallet,
  FileText,
  Settings,
};

interface NavItemProps {
  href: string;
  iconName: NavIconName;
  label: string;
  collapsed?: boolean;
  exact?: boolean;
  isActive?: boolean;
}

export function NavItem({
  href,
  iconName,
  label,
  collapsed = false,
  exact = false,
  isActive: isActiveProp,
}: NavItemProps) {
  const pathname = usePathname();
  const isActive =
    isActiveProp ??
    (exact
      ? pathname === href
      : pathname === href || pathname.startsWith(`${href}/`));
  const Icon = ICON_MAP[iconName];

  const link = (
    <Link
      href={href}
      aria-label={collapsed ? label : undefined}
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "group relative flex min-h-[42px] md:min-h-0 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-150",
        isActive
          ? "bg-[#29D5F2]/10 text-[#29D5F2]"
          : "text-[#A0ADB8] hover:bg-[#1E2630]/80 hover:text-[#E2E8F0]",
        collapsed && "justify-center px-2 py-2.5"
      )}
    >
      <Icon
        className={cn(
          "shrink-0 transition-colors",
          isActive
            ? "text-[#29D5F2]"
            : "text-[#64748B] group-hover:text-[#A0ADB8]",
          collapsed ? "h-5 w-5" : "h-4 w-4"
        )}
      />
      {!collapsed && <span className="truncate">{label}</span>}
      {isActive && !collapsed && (
        <span className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-[#29D5F2]" />
      )}
      {isActive && collapsed && (
        <span
          aria-hidden="true"
          className="absolute left-0 top-2 bottom-2 w-0.5 rounded-r-full bg-[#29D5F2]"
        />
      )}
    </Link>
  );

  if (!collapsed) {
    return link;
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );
}
