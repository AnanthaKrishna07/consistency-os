import { redirect } from "next/navigation";

/**
 * Root page — redirect to dashboard (protected) or login.
 * The (app) layout and proxy.ts handle auth gating.
 */
export default function RootPage() {
  redirect("/dashboard");
}
