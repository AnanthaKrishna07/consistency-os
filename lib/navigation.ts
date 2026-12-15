import type { NavIconName } from "@/components/layout/nav-item";

export interface NavItemConfig {
  href: string;
  iconName: NavIconName;
  label: string;
  exact?: boolean;
}

export const HOME_NAV: NavItemConfig[] = [
  { href: "/dashboard", iconName: "LayoutDashboard", label: "Home", exact: true },
];

export const DAILY_ACTIVITIES_NAV: NavItemConfig[] = [
  { href: "/habits", iconName: "Target", label: "Habits" },
  { href: "/schedule", iconName: "CalendarDays", label: "Schedule" },
];

export const GOALS_PROGRESS_NAV: NavItemConfig[] = [
  { href: "/goals", iconName: "Trophy", label: "Goals" },
  { href: "/calendar", iconName: "Calendar", label: "Calendar" },
  { href: "/journal", iconName: "BookOpen", label: "Journal" },
  { href: "/analytics", iconName: "BarChart3", label: "Analytics" },
];

export const MONEY_MANAGEMENT_NAV: NavItemConfig[] = [
  { href: "/money", iconName: "LayoutGrid", label: "Money Overview", exact: true },
  { href: "/money/transactions", iconName: "ArrowLeftRight", label: "Transactions" },
  { href: "/money/categories", iconName: "Tags", label: "Categories" },
  { href: "/money/budgets", iconName: "Wallet", label: "Budgets" },
  { href: "/money/savings", iconName: "PiggyBank", label: "Savings Goals" },
  { href: "/money/analytics", iconName: "BarChart3", label: "Financial Analytics" },
  { href: "/money/reports", iconName: "FileText", label: "Reports & Export" },
];

export function isNavRouteActive(
  pathname: string,
  href: string,
  exact = false
): boolean {
  return exact
    ? pathname === href
    : pathname === href || pathname.startsWith(`${href}/`);
}

export function getMobileBottomNav(moneyEnabled: boolean): NavItemConfig[] {
  return [
    { href: "/dashboard", iconName: "LayoutDashboard", label: "Home", exact: true },
    { href: "/habits", iconName: "Target", label: "Habit" },
    ...(moneyEnabled
      ? [{ href: "/money", iconName: "Wallet" as NavIconName, label: "Money" }]
      : []),
    { href: "/goals", iconName: "Trophy", label: "Goal" },
    { href: "/settings", iconName: "Settings", label: "Settings" },
  ];
}
