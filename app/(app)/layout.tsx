import { Suspense } from "react";
import { requireAuth } from "@/lib/auth-helpers";
import { Sidebar } from "@/components/layout/sidebar";
import { MobileHeader } from "@/components/layout/mobile-header";
import { MobileNav } from "@/components/layout/mobile-nav";
import { PwaStatusBanner } from "@/components/pwa/pwa-status-banner";
import { HabitRemindersLoader } from "@/components/habits/habit-reminders-loader";
import { DEFAULT_TIMEZONE } from "@/lib/productivity/dates";
import { getCachedUserSettings } from "@/lib/user-settings";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Redirect to /login if not authenticated
  const user = await requireAuth();

  // Fetch user settings (cached per-request across layout + child pages)
  const settings = await getCachedUserSettings(user.id);

  const moneyEnabled = settings?.moneyTrackerEnabled ?? false;
  const timezone = settings?.timezone || DEFAULT_TIMEZONE;

  return (
    <div className="flex h-dvh w-full max-w-full overflow-hidden bg-[#080A0D]">
      {/* Desktop & tablet collapsible sidebar — hidden on mobile */}
      <div className="hidden md:flex md:shrink-0">
        <Sidebar user={user} settings={settings} />
      </div>

      {/* Main content area */}
      <div className="flex w-full min-w-0 flex-1 flex-col overflow-hidden">
        {/* Compact mobile top header with lazy hamburger drawer */}
        <MobileHeader
          userName={user.name ?? null}
          userEmail={user.email ?? ""}
          userImage={user.image ?? null}
          moneyEnabled={moneyEnabled}
        />

        {/* PWA offline / update / install banner */}
        <PwaStatusBanner />

        <main className="flex-1 overflow-y-auto overflow-x-hidden pb-[calc(4.75rem+env(safe-area-inset-bottom))] md:pb-0">
          {children}
        </main>
      </div>

      {/* Mobile bottom nav — hidden on tablet & desktop */}
      <MobileNav moneyEnabled={moneyEnabled} />
      <Suspense fallback={null}>
        <HabitRemindersLoader userId={user.id} timezone={timezone} />
      </Suspense>
    </div>
  );
}
