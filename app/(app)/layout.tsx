import Link from "next/link";
import { requireAuth } from "@/lib/auth-helpers";
import { db } from "@/lib/db";
import { Sidebar } from "@/components/layout/sidebar";
import { MobileNav } from "@/components/layout/mobile-nav";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { PwaStatusBanner } from "@/components/pwa/pwa-status-banner";
import { ExactaLogo } from "@/components/brand/exacta-logo";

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
    <div className="flex h-dvh w-full max-w-full overflow-hidden bg-[#080A0D]">
      {/* Desktop & tablet collapsible sidebar — hidden on mobile */}
      <div className="hidden md:flex md:shrink-0">
        <Sidebar user={user} settings={settings} />
      </div>

      {/* Main content area */}
      <div className="flex w-full min-w-0 flex-1 flex-col overflow-hidden">
        {/* Compact mobile top header */}
        <header className="flex items-center justify-between border-b border-[#1E2630] bg-[#11151B] px-4 py-2.5 md:hidden">
          <Link href="/dashboard" className="flex items-center gap-2">
            <ExactaLogo className="h-7 w-7" />
            <span className="text-sm font-bold tracking-tight text-white">
              Exacta
            </span>
          </Link>
          <SignOutButton />
        </header>

        {/* PWA offline / update / install banner */}
        <PwaStatusBanner />

        <main className="flex-1 overflow-y-auto overflow-x-hidden pb-[calc(4.75rem+env(safe-area-inset-bottom))] md:pb-0">
          {children}
        </main>
      </div>

      {/* Mobile bottom nav — hidden on tablet & desktop */}
      <MobileNav moneyEnabled={moneyEnabled} />
    </div>
  );
}
