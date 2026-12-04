import { requireAuth } from "@/lib/auth-helpers";
import { requireMoneyModulePage } from "@/lib/finance/guard";

/**
 * Money Tracker layout guard.
 * Server-side enforces that Money Tracker is enabled in UserSettings.
 * Redirects to /settings/modules?from=money when disabled.
 */
export default async function MoneyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireAuth();
  await requireMoneyModulePage(user.id);

  return <>{children}</>;
}
