import { getCurrentUser } from "@/lib/auth-helpers";
import { redirect } from "next/navigation";
import { ExactaLogo } from "@/components/brand/exacta-logo";

/**
 * Auth route group layout.
 * Renders the two-tone peaked Exacta authentication card shell.
 * Redirects authenticated users to /dashboard.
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
    <div className="min-h-dvh flex flex-col items-center justify-center bg-[#080A0D] px-4 py-8">
      <div className="w-full max-w-[390px] overflow-hidden rounded-3xl border border-[#1E2630] bg-[#060911] shadow-2xl">
        {/* Upper slate header with Exacta logo, name, and bold tagline */}
        <div className="relative bg-[#1C2736] px-6 pt-10 pb-2">
          <div className="flex items-center justify-center gap-3.5">
            <ExactaLogo className="h-12 w-12" />
            <div>
              <p className="text-xl font-bold tracking-tight text-white leading-tight">
                Exacta
              </p>
              <p className="text-xs font-bold text-[#CBD5E1] mt-0.5">
                Be consistent.
              </p>
            </div>
          </div>
        </div>

        {/* Peaked chevron transition into deep dark form body */}
        <div className="relative bg-[#1C2736] leading-none">
          <svg
            viewBox="0 0 400 76"
            className="block h-16 w-full"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M0 76 L180 12 Q200 2 220 12 L400 76 Z"
              fill="#060911"
            />
          </svg>
        </div>

        {/* Lower dark form container */}
        <div className="bg-[#060911] px-7 pb-8 pt-1">{children}</div>
      </div>
    </div>
  );
}
