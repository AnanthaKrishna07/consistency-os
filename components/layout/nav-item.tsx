"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Target,
  CalendarDays,
  Trophy,
  Calendar,
  BookOpen,
  BarChart3,
  ArrowLeftRight,
  PiggyBank,
  Wallet,
  FileText,
  Settings,
  type LucideIcon,
} from "lucide-react";

export type NavIconName =
  | "LayoutDashboard"
  | "Target"
  | "CalendarDays"
  | "Trophy"
  | "Calendar"
  | "BookOpen"
  | "BarChart3"
  | "ArrowLeftRight"
  | "PiggyBank"
  | "Wallet"
  | "FileText"
  | "Settings";

const ICON_MAP: Record<NavIconName, LucideIcon> = {
  LayoutDashboard,
  Target,
  CalendarDays,
  Trophy,
  Calendar,
  BookOpen,
  BarChart3,
  ArrowLeftRight,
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
}

export function NavItem({
  href,
  iconName,
  label,
  collapsed = false,
}: NavItemProps) {
  const pathname = usePathname();
  const isActive = pathname === href || pathname.startsWith(`${href}/`);
  const Icon = ICON_MAP[iconName];

  return (
    <Link
      href={href}
      title={collapsed ? label : undefined}
      className={cn(
        "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-150",
        isActive
          ? "bg-[#29D5F2]/10 text-[#29D5F2]"
          : "text-[#A0ADB8] hover:bg-[#1E2630] hover:text-[#E2E8F0]",
        collapsed && "justify-center px-2"
      )}
    >
      <Icon
        className={cn(
          "shrink-0 transition-colors",
          isActive
            ? "text-[#29D5F2]"
            : "text-[#4A5568] group-hover:text-[#A0ADB8]",
          collapsed ? "h-5 w-5" : "h-4 w-4"
        )}
      />
      {!collapsed && <span className="truncate">{label}</span>}
      {isActive && !collapsed && (
        <span className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-[#29D5F2]" />
      )}
    </Link>
  );
}
