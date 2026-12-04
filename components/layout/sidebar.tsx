import Link from "next/link";
import { Wallet } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { NavItem, type NavIconName } from "./nav-item";
import { SignOutButton } from "./sign-out-button";
import type { UserSettings } from "@prisma/client";
import type { AuthUser } from "@/lib/auth-helpers";

interface SidebarProps {
  user: AuthUser;
  settings: UserSettings | null;
}

const productivityNav: { href: string; iconName: NavIconName; label: string }[] = [
  { href: "/dashboard", iconName: "LayoutDashboard", label: "Dashboard" },
  { href: "/habits", iconName: "Target", label: "Habits" },
  { href: "/schedule", iconName: "CalendarDays", label: "Schedule" },
  { href: "/goals", iconName: "Trophy", label: "Goals" },
  { href: "/calendar", iconName: "Calendar", label: "Calendar" },
  { href: "/journal", iconName: "BookOpen", label: "Journal" },
  { href: "/analytics", iconName: "BarChart3", label: "Analytics" },
];

const moneyNav: { href: string; iconName: NavIconName; label: string }[] = [
  { href: "/money/transactions", iconName: "ArrowLeftRight", label: "Transactions" },
  { href: "/money/budgets", iconName: "Wallet", label: "Budgets" },
  { href: "/money/savings", iconName: "PiggyBank", label: "Savings" },
  { href: "/money/analytics", iconName: "BarChart3", label: "Money Analytics" },
  { href: "/money/reports", iconName: "FileText", label: "Reports" },
];

function getInitials(name: string | null | undefined): string {
  if (!name) return "?";
  return name
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function Sidebar({ user, settings }: SidebarProps) {
  const moneyEnabled = settings?.moneyTrackerEnabled ?? false;

  return (
    <aside className="flex h-full w-64 flex-col bg-[#11151B] border-r border-[#1E2630]">
      {/* Logo */}
      <div className="flex items-center gap-2.5 px-4 py-5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#29D5F2]/10 border border-[#29D5F2]/20">
          <span className="text-xs font-black text-[#29D5F2]">CO</span>
        </div>
        <div>
          <p className="text-xs font-black tracking-widest text-[#E2E8F0] leading-none">
            CONSISTENCY
          </p>
          <p className="text-[10px] tracking-widest text-[#4A5568] leading-none mt-0.5">
            OS
          </p>
        </div>
      </div>

      <Separator />

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-2 py-4 space-y-6">
        {/* Productivity section */}
        <div>
          <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-widest text-[#4A5568]">
            Productivity
          </p>
          <div className="space-y-0.5">
            {productivityNav.map((item) => (
              <NavItem key={item.href} {...item} />
            ))}
          </div>
        </div>

        {/* Money Tracker section — only when enabled */}
        {moneyEnabled && (
          <div>
            <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-widest text-[#4A5568]">
              Money Tracker
            </p>
            <div className="space-y-0.5">
              {moneyNav.map((item) => (
                <NavItem key={item.href} {...item} />
              ))}
            </div>
          </div>
        )}

        {/* System section */}
        <div>
          <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-widest text-[#4A5568]">
            System
          </p>
          <div className="space-y-0.5">
            <NavItem href="/settings" iconName="Settings" label="Settings" />
          </div>
        </div>
      </nav>

      <Separator />

      {/* User footer */}
      <div className="p-3">
        <div className="flex items-center gap-3 rounded-lg p-2">
          <Avatar className="h-8 w-8 shrink-0">
            <AvatarImage src={user.image ?? undefined} alt={user.name ?? "User"} />
            <AvatarFallback className="text-xs">
              {getInitials(user.name)}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 overflow-hidden">
            <p className="truncate text-sm font-medium text-[#E2E8F0]">
              {user.name ?? "User"}
            </p>
            <p className="truncate text-xs text-[#4A5568]">{user.email}</p>
          </div>
          {/* Sign-out button with PWA cache purge */}
          <SignOutButton />
        </div>

        {/* Money Tracker toggle hint when disabled */}
        {!moneyEnabled && (
          <Link
            href="/settings/modules"
            className="mt-1 flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-[#4A5568] hover:text-[#29D5F2] transition-colors"
          >
            <Wallet className="h-3 w-3" />
            <span>Enable Money Tracker</span>
          </Link>
        )}
      </div>
    </aside>
  );
}
