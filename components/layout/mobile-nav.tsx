"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Target,
  Wallet,
  Trophy,
  Settings,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface MobileNavProps {
  moneyEnabled: boolean;
}

interface MobileNavItem {
  href: string;
  icon: LucideIcon;
  label: string;
  exact?: boolean;
}

export function MobileNav({ moneyEnabled }: MobileNavProps) {
  const pathname = usePathname();

  const items: MobileNavItem[] = [
    { href: "/dashboard", icon: LayoutDashboard, label: "Home", exact: true },
    { href: "/habits", icon: Target, label: "Habit" },
    ...(moneyEnabled
      ? [{ href: "/money", icon: Wallet, label: "Money" }]
      : []),
    { href: "/goals", icon: Trophy, label: "Goal" },
    { href: "/settings", icon: Settings, label: "Settings" },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed bottom-0 left-0 right-0 z-50 flex border-t border-[#1E2630] bg-[#11151B]/95 backdrop-blur-md md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      {items.map(({ href, icon: Icon, label, exact }) => {
        const isActive = exact
          ? pathname === href
          : pathname === href || pathname.startsWith(`${href}/`);

        return (
          <Link
            key={href}
            href={href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "relative flex min-h-[58px] flex-1 flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium transition-colors",
              isActive
                ? "text-[#29D5F2]"
                : "text-[#64748B] hover:text-[#A0ADB8]"
            )}
          >
            {isActive && (
              <span
                aria-hidden="true"
                className="absolute top-0 h-0.5 w-8 rounded-b-full bg-[#29D5F2]"
              />
            )}
            <Icon
              className={cn(
                "h-5 w-5 transition-colors",
                isActive ? "text-[#29D5F2]" : "text-[#64748B]"
              )}
            />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
