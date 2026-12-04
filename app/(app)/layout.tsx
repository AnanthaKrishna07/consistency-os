import Link from "next/link";
import { requireAuth } from "@/lib/auth-helpers";
import { db } from "@/lib/db";
import { Sidebar } from "@/components/layout/sidebar";
import { MobileNav } from "@/components/layout/mobile-nav";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { PwaStatusBanner } from "@/components/pwa/pwa-status-banner";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Redirect to /login if not authenticated
  const user = await requireAuth();

  // Fetch user settings for sidebar and module visibility
  const settings = await db.userSettings.findUnique({
    where: { userId: user.id },
  });

  const moneyEnabled = settings?.moneyTrackerEnabled ?? false;

  return (
    <div className="flex h-dvh overflow-hidden bg-[#080A0D]">
      {/* Desktop sidebar — hidden on mobile */}
      <div className="hidden lg:flex lg:shrink-0">
        <Sidebar user={user} settings={settings} />
      </div>

      {/* Main content area */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Compact mobile top header */}
        <header className="flex items-center justify-between border-b border-[#1E2630] bg-[#11151B] px-4 py-2.5 lg:hidden">
          <Link href="/dashboard" className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#29D5F2]/10 border border-[#29D5F2]/20">
              <span className="text-[11px] font-black text-[#29D5F2]">CO</span>
            </div>
            <span className="text-xs font-black tracking-widest text-[#E2E8F0]">
              CONSISTENCY OS
            </span>
          </Link>
          <SignOutButton />
        </header>

        {/* PWA offline / update / install banner */}
        <PwaStatusBanner />

        <main className="flex-1 overflow-y-auto pb-16 lg:pb-0">
          {children}
        </main>
      </div>

      {/* Mobile bottom nav — hidden on desktop */}
      <MobileNav moneyEnabled={moneyEnabled} />
    </div>
  );
}
