import { getCurrentUser } from "@/lib/auth-helpers";
import { redirect } from "next/navigation";

/**
 * Auth route group layout.
 * If user is already authenticated, redirect to the dashboard.
 * Otherwise render the centered auth UI.
 */
export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (user) {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center bg-[#080A0D] px-4 py-12">
      {/* App wordmark */}
      <div className="mb-8 flex flex-col items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#29D5F2]/10 border border-[#29D5F2]/20">
          <span className="text-sm font-black text-[#29D5F2]">CO</span>
        </div>
        <div className="text-center">
          <p className="text-lg font-black tracking-widest text-[#E2E8F0]">
            CONSISTENCY
          </p>
          <p className="text-xs tracking-[0.3em] text-[#4A5568]">OS</p>
        </div>
      </div>

      {/* Auth card */}
      <div className="w-full max-w-sm">{children}</div>

      {/* Footer */}
      <p className="mt-8 text-xs text-[#4A5568]">
        Your personal life management system
      </p>
    </div>
  );
}
