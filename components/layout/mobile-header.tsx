"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronDown,
  ChevronRight,
  Download,
  Menu,
  Wallet,
  X,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { ExactaLogo } from "@/components/brand/exacta-logo";
import { NavItem } from "./nav-item";
import { SignOutButton } from "./sign-out-button";
import {
  DAILY_ACTIVITIES_NAV,
  GOALS_PROGRESS_NAV,
  HOME_NAV,
  MONEY_MANAGEMENT_NAV,
} from "@/lib/navigation";
import { usePwaInstall } from "@/hooks/use-pwa-install";

interface MobileHeaderProps {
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

export function MobileHeader({
  userName,
  userEmail,
  userImage,
  moneyEnabled,
}: MobileHeaderProps) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [moneyOpen, setMoneyOpen] = useState(true);
  const { canNativeInstall, isIosSafari, isStandalone, promptInstall } =
    usePwaInstall();

  // Automatically close drawer on route change
  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  // Prevent background scrolling & support Escape key while drawer is open
  useEffect(() => {
    if (!drawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [drawerOpen]);

  return (
    <>
      <header
        className="flex items-center justify-between border-b border-[#1E2630] bg-[#11151B] px-3 py-2 md:hidden"
        style={{ paddingTop: "max(0.5rem, env(safe-area-inset-top))" }}
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={drawerOpen}
            aria-controls="mobile-navigation-drawer"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#A0ADB8] transition-colors hover:bg-[#1E2630]/80 hover:text-[#E2E8F0] active:bg-[#1E2630]"
          >
            <Menu className="h-5 w-5" />
          </button>

          <Link href="/dashboard" className="flex items-center gap-2">
            <ExactaLogo className="h-7 w-7" />
            <span className="text-sm font-bold tracking-tight text-white">
              Exacta
            </span>
          </Link>
        </div>

        <SignOutButton />
      </header>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          {/* Subtle backdrop overlay — closes on outside tap */}
          <div
            aria-hidden="true"
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-black/65 backdrop-blur-[2px]"
          />

          {/* Slide-out navigation drawer */}
          <aside
            id="mobile-navigation-drawer"
            className="relative z-10 flex h-full w-[82vw] max-w-[290px] flex-col border-r border-[#1E2630] bg-[#11151B] shadow-2xl"
            style={{
              paddingTop: "env(safe-area-inset-top)",
              paddingBottom: "env(safe-area-inset-bottom)",
            }}
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between px-4 py-3.5">
              <Link
                href="/dashboard"
                onClick={() => setDrawerOpen(false)}
                className="flex items-center gap-2.5"
              >
                <ExactaLogo className="h-8 w-8" />
                <div>
                  <p className="text-base font-bold leading-none tracking-tight text-white">
                    Exacta
                  </p>
                  <p className="mt-1 text-[11px] font-bold leading-none text-[#94A3B8]">
                    Be consistent.
                  </p>
                </div>
              </Link>

              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="flex h-10 w-10 items-center justify-center rounded-lg text-[#A0ADB8] transition-colors hover:bg-[#1E2630] hover:text-[#E2E8F0]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <Separator />

            {/* Scrollable Navigation Sections */}
            <nav
              aria-label="Mobile drawer navigation"
              className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4"
            >
              {/* HOME */}
              <div>
                <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-widest text-[#64748B]">
                  Home
                </p>
                <div className="space-y-0.5" onClick={() => setDrawerOpen(false)}>
                  {HOME_NAV.map((item) => (
                    <NavItem key={item.href} {...item} />
                  ))}
                </div>
              </div>

              {/* DAILY ACTIVITIES */}
              <div>
                <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-widest text-[#64748B]">
                  Daily Activities
                </p>
                <div className="space-y-0.5" onClick={() => setDrawerOpen(false)}>
                  {DAILY_ACTIVITIES_NAV.map((item) => (
                    <NavItem key={item.href} {...item} />
                  ))}
                </div>
              </div>

              {/* GOALS & PROGRESS */}
              <div>
                <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-widest text-[#64748B]">
                  Goals &amp; Progress
                </p>
                <div className="space-y-0.5" onClick={() => setDrawerOpen(false)}>
                  {GOALS_PROGRESS_NAV.map((item) => (
                    <NavItem key={item.href} {...item} />
                  ))}
                </div>
              </div>

              {/* MONEY MANAGEMENT */}
              {moneyEnabled && (
                <div>
                  <button
                    type="button"
                    onClick={() => setMoneyOpen((prev) => !prev)}
                    aria-expanded={moneyOpen}
                    className="mb-1.5 flex min-h-[36px] w-full items-center justify-between rounded-md px-3 py-1 text-left text-[10px] font-semibold uppercase tracking-widest text-[#64748B] transition-colors hover:text-[#A0ADB8]"
                  >
                    <span>Money Management</span>
                    {moneyOpen ? (
                      <ChevronDown className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5" />
                    )}
                  </button>
                  {moneyOpen && (
                    <div
                      className="space-y-0.5"
                      onClick={() => setDrawerOpen(false)}
                    >
                      {MONEY_MANAGEMENT_NAV.map((item) => (
                        <NavItem key={item.href} {...item} />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ACCOUNT */}
              <div>
                <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-widest text-[#64748B]">
                  Account
                </p>
                <div className="space-y-0.5">
                  <div onClick={() => setDrawerOpen(false)}>
                    <NavItem
                      href="/settings"
                      iconName="Settings"
                      label="Settings"
                    />
                  </div>
                  <SignOutButton showLabel label="Sign Out" />
                </div>
              </div>

              {/* Install App Quick Action (when installable and not yet standalone) */}
              {!isStandalone && canNativeInstall && (
                <button
                  type="button"
                  onClick={() => {
                    void promptInstall();
                    setDrawerOpen(false);
                  }}
                  className="flex min-h-[44px] w-full items-center gap-3 rounded-lg border border-[#29D5F2]/30 bg-[#29D5F2]/10 px-3 py-2 text-sm font-medium text-[#29D5F2] transition-colors hover:bg-[#29D5F2]/15"
                >
                  <Download className="h-4 w-4 shrink-0" />
                  <span>Install Exacta App</span>
                </button>
              )}

              {!isStandalone && !canNativeInstall && isIosSafari && (
                <div className="rounded-lg border border-[#1E2630] bg-[#151B23] p-3 text-xs text-[#A0ADB8]">
                  <p className="font-semibold text-[#E2E8F0]">
                    Install Exacta on iPhone
                  </p>
                  <p className="mt-1 leading-relaxed">
                    Tap <strong className="text-[#E2E8F0]">Share</strong> in Safari,
                    then choose{" "}
                    <strong className="text-[#E2E8F0]">
                      Add to Home Screen
                    </strong>
                    .
                  </p>
                </div>
              )}
            </nav>

            <Separator />

            {/* User Profile Footer */}
            <div className="p-3">
              <Link
                href="/settings"
                onClick={() => setDrawerOpen(false)}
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
                  <p className="truncate text-xs text-[#64748B]">{userEmail}</p>
                </div>
              </Link>

              {!moneyEnabled && (
                <Link
                  href="/settings/modules"
                  onClick={() => setDrawerOpen(false)}
                  className="mt-1 flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-[#64748B] transition-colors hover:text-[#29D5F2]"
                >
                  <Wallet className="h-3 w-3 shrink-0" />
                  <span className="truncate">Enable Money Tracker</span>
                </Link>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
