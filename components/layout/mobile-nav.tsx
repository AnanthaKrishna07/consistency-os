"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Target,
  BookOpen,
  ArrowLeftRight,
  Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface MobileNavProps {
  moneyEnabled: boolean;
}

export function MobileNav({ moneyEnabled }: MobileNavProps) {
  const pathname = usePathname();

  const baseItems = [
    { href: "/dashboard", icon: LayoutDashboard, label: "Home" },
    { href: "/habits", icon: Target, label: "Habits" },
    { href: "/journal", icon: BookOpen, label: "Journal" },
  ];

  const moneyItem = { href: "/money/transactions", icon: ArrowLeftRight, label: "Money" };
  const settingsItem = { href: "/settings", icon: Settings, label: "Settings" };

  const items = moneyEnabled
    ? [...baseItems, moneyItem, settingsItem]
    : [...baseItems, settingsItem];

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-50 flex border-t border-[#1E2630] bg-[#11151B] lg:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      {items.map(({ href, icon: Icon, label }) => {
        const isActive = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              "flex flex-1 flex-col items-center justify-center gap-1 py-2.5 text-xs font-medium transition-colors",
              isActive ? "text-[#29D5F2]" : "text-[#4A5568] hover:text-[#A0ADB8]"
            )}
          >
            <Icon
              className={cn(
                "h-5 w-5 transition-colors",
                isActive ? "text-[#29D5F2]" : "text-[#4A5568]"
              )}
            />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
