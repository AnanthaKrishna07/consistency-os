"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { ExactaLogo } from "@/components/brand/exacta-logo";
import { SignOutButton } from "./sign-out-button";

const MobileDrawer = dynamic(() => import("./mobile-drawer"), {
  ssr: false,
});

interface MobileHeaderProps {
  userName: string | null;
  userEmail: string;
  userImage: string | null;
  moneyEnabled: boolean;
}

export function MobileHeader({
  userName,
  userEmail,
  userImage,
  moneyEnabled,
}: MobileHeaderProps) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const handleClose = useCallback(() => {
    setDrawerOpen(false);
  }, []);

  // Automatically close drawer on route change
  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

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
        <MobileDrawer
          onClose={handleClose}
          userName={userName}
          userEmail={userEmail}
          userImage={userImage}
          moneyEnabled={moneyEnabled}
        />
      )}
    </>
  );
}
