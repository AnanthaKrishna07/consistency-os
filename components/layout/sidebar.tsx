import type { UserSettings } from "@prisma/client";
import type { AuthUser } from "@/lib/auth-helpers";
import { SidebarClient } from "./sidebar-client";

interface SidebarProps {
  user: AuthUser;
  settings: UserSettings | null;
}

export function Sidebar({ user, settings }: SidebarProps) {
  const moneyEnabled = settings?.moneyTrackerEnabled ?? false;

  return (
    <SidebarClient
      userName={user.name ?? null}
      userEmail={user.email ?? ""}
      userImage={user.image ?? null}
      moneyEnabled={moneyEnabled}
    />
  );
}
