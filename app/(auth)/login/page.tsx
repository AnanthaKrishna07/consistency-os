"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signIn } from "next-auth/react";
import { LoginSchema, type LoginInput } from "@/lib/validations/auth";
import { Eye, EyeOff, Loader2 } from "lucide-react";

export default function LoginPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(LoginSchema),
  });

  async function onSubmit(data: LoginInput) {
    setAuthError(null);
    try {
      const result = await signIn("credentials", {
        email: data.email,
        password: data.password,
        redirect: false,
      });

      if (result?.error) {
        setAuthError("Invalid email or password. Please try again.");
        return;
      }

      window.location.href = "/dashboard";
    } catch {
      setAuthError("Something went wrong. Please try again.");
    }
  }

  return (
    <div className="space-y-6">
      {/* Welcome Heading */}
      <div className="text-center">
        <h1 className="text-2xl font-bold tracking-tight text-white">
          Welcome back
        </h1>
        <p className="mt-1 text-xs text-[#94A3B8]">
          Sign in to your Exacta account
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        {authError && (
          <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#EF4444]">
            {authError}
          </div>
        )}

        {/* Email */}
        <div className="space-y-1">
          <label
            htmlFor="email"
            className="block text-xs font-medium text-[#94A3B8]"
          >
            Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            className="w-full border-0 border-b border-[#2A3544] bg-transparent px-0 py-2 text-sm text-white placeholder:text-[#475569] focus:border-[#CBD5E1] focus:outline-none transition-colors"
            {...register("email")}
            aria-invalid={!!errors.email}
          />
          {errors.email && (
            <p className="text-xs text-[#EF4444]">{errors.email.message}</p>
          )}
        </div>

        {/* Password */}
        <div className="space-y-1">
          <label
            htmlFor="password"
            className="block text-xs font-medium text-[#94A3B8]"
          >
            Password
          </label>
          <div className="relative flex items-center border-b border-[#2A3544] focus-within:border-[#CBD5E1] transition-colors">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="••••••••"
              className="w-full border-0 bg-transparent px-0 py-2 pr-24 text-sm text-white placeholder:text-[#475569] focus:outline-none"
              {...register("password")}
              aria-invalid={!!errors.password}
            />
            <div className="absolute right-0 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="text-[#64748B] hover:text-[#CBD5E1] transition-colors"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <EyeOff className="h-3.5 w-3.5" />
                ) : (
                  <Eye className="h-3.5 w-3.5" />
                )}
              </button>
              <button
                type="button"
                className="text-xs font-semibold text-[#E2E8F0] hover:text-[#29D5F2] transition-colors"
                onClick={() =>
                  alert("Password reset is coming in a future update.")
                }
              >
                Forgot?
              </button>
            </div>
          </div>
          {errors.password && (
            <p className="text-xs text-[#EF4444]">{errors.password.message}</p>
          )}
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={isSubmitting}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-md bg-[#2A384B] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#35465D] active:scale-[0.99] disabled:opacity-50"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Signing in…
            </>
          ) : (
            "Log In"
          )}
        </button>
      </form>

      {/* Bottom link */}
      <p className="pt-1 text-center text-xs text-[#94A3B8]">
        Don&apos;t have account?{" "}
        <Link
          href="/register"
          className="font-bold text-white hover:text-[#29D5F2] transition-colors"
        >
          Create now
        </Link>
      </p>
    </div>
  );
}
