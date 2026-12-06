"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronDown,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
  Wallet,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ExactaLogo } from "@/components/brand/exacta-logo";
import { NavItem, type NavIconName } from "./nav-item";
import { SignOutButton } from "./sign-out-button";
import { cn } from "@/lib/utils";

const SIDEBAR_STORAGE_KEY = "exacta_sidebar_collapsed";
const MONEY_SECTION_STORAGE_KEY = "exacta_money_nav_open";

interface SidebarNavItemConfig {
  href: string;
  iconName: NavIconName;
  label: string;
  exact?: boolean;
}

const HOME_NAV: SidebarNavItemConfig[] = [
  { href: "/dashboard", iconName: "LayoutDashboard", label: "Home", exact: true },
];

const DAILY_ACTIVITIES_NAV: SidebarNavItemConfig[] = [
  { href: "/habits", iconName: "Target", label: "Habits" },
  { href: "/schedule", iconName: "CalendarDays", label: "Schedule" },
];

const GOALS_PROGRESS_NAV: SidebarNavItemConfig[] = [
  { href: "/goals", iconName: "Trophy", label: "Goals" },
  { href: "/calendar", iconName: "Calendar", label: "Calendar" },
  { href: "/journal", iconName: "BookOpen", label: "Journal" },
  { href: "/analytics", iconName: "BarChart3", label: "Analytics" },
];

const MONEY_MANAGEMENT_NAV: SidebarNavItemConfig[] = [
  { href: "/money", iconName: "LayoutGrid", label: "Money Overview", exact: true },
  { href: "/money/transactions", iconName: "ArrowLeftRight", label: "Transactions" },
  { href: "/money/categories", iconName: "Tags", label: "Categories" },
  { href: "/money/budgets", iconName: "Wallet", label: "Budgets" },
  { href: "/money/savings", iconName: "PiggyBank", label: "Savings Goals" },
  { href: "/money/analytics", iconName: "BarChart3", label: "Financial Analytics" },
  { href: "/money/reports", iconName: "FileText", label: "Reports & Export" },
];

export interface SidebarClientProps {
  userName: string | null;
  userEmail: string;
  userImage: string | null;
  moneyEnabled: boolean;
}

function getInitials(name: string | null | undefined): string {
  if (!name) return "?";
  return name
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function SidebarClient({
  userName,
  userEmail,
  userImage,
  moneyEnabled,
}: SidebarClientProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [moneyOpen, setMoneyOpen] = useState(true);

  useEffect(() => {
    try {
      const savedCollapsed = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
      if (savedCollapsed !== null) {
        setCollapsed(savedCollapsed === "true");
      } else if (window.innerWidth >= 768 && window.innerWidth < 1024) {
        // Default to icon-only compact sidebar on tablet viewports
        setCollapsed(true);
      }

      const savedMoney = window.localStorage.getItem(MONEY_SECTION_STORAGE_KEY);
      if (savedMoney !== null) {
        setMoneyOpen(savedMoney === "true");
      }
    } catch {
      // Ignore storage access errors in restricted browsers
    }
  }, []);

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  }

  function toggleMoneySection() {
    setMoneyOpen((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(MONEY_SECTION_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  }

  const isMoneyRoute =
    pathname === "/money" || pathname.startsWith("/money/");

  return (
    <TooltipProvider delayDuration={120}>
      <aside
        aria-label="Primary sidebar"
        className={cn(
          "flex h-full flex-col border-r border-[#1E2630] bg-[#11151B] transition-[width] duration-200 ease-out",
          collapsed ? "w-[72px]" : "w-64"
        )}
      >
        {/* Header: Exacta Logo, Name & Collapse Control */}
        <div
          className={cn(
            "flex items-center px-3 py-4",
            collapsed ? "flex-col gap-3" : "justify-between px-4"
          )}
        >
          <Link
            href="/dashboard"
            className="flex items-center gap-2.5 overflow-hidden"
            title={collapsed ? "Exacta" : undefined}
          >
            <ExactaLogo
              className={cn("shrink-0", collapsed ? "h-8 w-8" : "h-9 w-9")}
            />
            {!collapsed && (
              <div className="min-w-0">
                <p className="truncate text-base font-bold leading-none tracking-tight text-white">
                  Exacta
                </p>
                <p className="mt-1 truncate text-[11px] font-bold leading-none text-[#94A3B8]">
                  Be consistent.
                </p>
              </div>
            )}
          </Link>

          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={toggleCollapsed}
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                aria-expanded={!collapsed}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-transparent text-[#64748B] transition-colors hover:border-[#1E2630] hover:bg-[#151B23] hover:text-[#E2E8F0]"
              >
                {collapsed ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">
              {collapsed ? "Expand sidebar" : "Collapse sidebar"}
            </TooltipContent>
          </Tooltip>
        </div>

        <Separator />

        {/* Navigation Groups */}
        <nav
          aria-label="Sidebar navigation"
          className="flex-1 space-y-5 overflow-y-auto px-2 py-4"
        >
          {/* SECTION 1: HOME */}
          <div>
            {!collapsed && (
              <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-widest text-[#64748B]">
                Home
              </p>
            )}
            <div className="space-y-0.5">
              {HOME_NAV.map((item) => (
                <NavItem key={item.href} {...item} collapsed={collapsed} />
              ))}
            </div>
          </div>

          {/* SECTION 2: DAILY ACTIVITIES */}
          <div>
            {!collapsed ? (
              <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-widest text-[#64748B]">
                Daily Activities
              </p>
            ) : (
              <Separator className="my-2 opacity-60" />
            )}
            <div className="space-y-0.5">
              {DAILY_ACTIVITIES_NAV.map((item) => (
                <NavItem key={item.href} {...item} collapsed={collapsed} />
              ))}
            </div>
          </div>

          {/* SECTION 3: GOALS & PROGRESS */}
          <div>
            {!collapsed ? (
              <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-widest text-[#64748B]">
                Goals &amp; Progress
              </p>
            ) : (
              <Separator className="my-2 opacity-60" />
            )}
            <div className="space-y-0.5">
              {GOALS_PROGRESS_NAV.map((item) => (
                <NavItem key={item.href} {...item} collapsed={collapsed} />
              ))}
            </div>
          </div>

          {/* SECTION 4: MONEY MANAGEMENT (gated by Money Tracker setting) */}
          {moneyEnabled && (
            <div>
              {!collapsed ? (
                <>
                  <button
                    type="button"
                    onClick={toggleMoneySection}
                    aria-expanded={moneyOpen}
                    className="mb-1.5 flex w-full items-center justify-between rounded-md px-3 py-1 text-left text-[10px] font-semibold uppercase tracking-widest text-[#64748B] transition-colors hover:text-[#A0ADB8]"
                  >
                    <span>Money Management</span>
                    {moneyOpen ? (
                      <ChevronDown className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5" />
                    )}
                  </button>
                  {moneyOpen && (
                    <div className="space-y-0.5">
                      {MONEY_MANAGEMENT_NAV.map((item) => (
                        <NavItem
                          key={item.href}
                          {...item}
                          collapsed={collapsed}
                        />
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <>
                  <Separator className="my-2 opacity-60" />
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onClick={toggleMoneySection}
                        aria-expanded={moneyOpen}
                        aria-label="Toggle Money Management section"
                        className={cn(
                          "relative mb-1 flex w-full items-center justify-center rounded-lg px-2 py-2.5 transition-colors",
                          isMoneyRoute && !moneyOpen
                            ? "bg-[#29D5F2]/10 text-[#29D5F2]"
                            : "text-[#64748B] hover:bg-[#1E2630]/80 hover:text-[#E2E8F0]"
                        )}
                      >
                        <Wallet className="h-5 w-5" />
                        {isMoneyRoute && !moneyOpen && (
                          <span
                            aria-hidden="true"
                            className="absolute left-0 top-2 bottom-2 w-0.5 rounded-r-full bg-[#29D5F2]"
                          />
                        )}
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="right">
                      {moneyOpen
                        ? "Money Management (collapse)"
                        : "Money Management (expand)"}
                    </TooltipContent>
                  </Tooltip>
                  {moneyOpen && (
                    <div className="space-y-0.5">
                      {MONEY_MANAGEMENT_NAV.map((item) => (
                        <NavItem
                          key={item.href}
                          {...item}
                          collapsed={collapsed}
                        />
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* SECTION 5: ACCOUNT */}
          <div>
            {!collapsed ? (
              <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-widest text-[#64748B]">
                Account
              </p>
            ) : (
              <Separator className="my-2 opacity-60" />
            )}
            <div className="space-y-0.5">
              <NavItem
                href="/settings"
                iconName="Settings"
                label="Settings"
                collapsed={collapsed}
              />
              {collapsed ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="flex justify-center">
                      <SignOutButton className="flex h-10 w-full items-center justify-center rounded-lg text-[#64748B] transition-colors hover:bg-[#1E2630]/80 hover:text-[#EF4444]" />
                    </div>
                  </TooltipTrigger>
                  <TooltipContent side="right">Sign Out</TooltipContent>
                </Tooltip>
              ) : (
                <SignOutButton showLabel label="Sign Out" />
              )}
            </div>
          </div>
        </nav>

        <Separator />

        {/* User Profile Footer */}
        <div className="p-3">
          {collapsed ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Link
                  href="/settings"
                  aria-label={userName ?? userEmail}
                  className="flex justify-center rounded-lg p-1.5 transition-colors hover:bg-[#151B23]"
                >
                  <Avatar className="h-8 w-8 shrink-0">
                    <AvatarImage
                      src={userImage ?? undefined}
                      alt={userName ?? "User"}
                    />
                    <AvatarFallback className="text-xs">
                      {getInitials(userName)}
                    </AvatarFallback>
                  </Avatar>
                </Link>
              </TooltipTrigger>
              <TooltipContent side="right">
                <p className="font-semibold text-[#E2E8F0]">
                  {userName ?? "User"}
                </p>
                <p className="text-[11px] text-[#94A3B8]">{userEmail}</p>
              </TooltipContent>
            </Tooltip>
          ) : (
            <>
              <Link
                href="/settings"
                className="flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-[#151B23]"
              >
                <Avatar className="h-8 w-8 shrink-0">
                  <AvatarImage
                    src={userImage ?? undefined}
                    alt={userName ?? "User"}
                  />
                  <AvatarFallback className="text-xs">
                    {getInitials(userName)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1 overflow-hidden">
                  <p className="truncate text-sm font-medium text-[#E2E8F0]">
                    {userName ?? "User"}
                  </p>
                  <p className="truncate text-xs text-[#64748B]">
                    {userEmail}
                  </p>
                </div>
              </Link>

              {!moneyEnabled && (
                <Link
                  href="/settings/modules"
                  className="mt-1 flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-[#64748B] transition-colors hover:text-[#29D5F2]"
                >
                  <Wallet className="h-3 w-3 shrink-0" />
                  <span className="truncate">Enable Money Tracker</span>
                </Link>
              )}
            </>
          )}
        </div>
      </aside>
    </TooltipProvider>
  );
}
