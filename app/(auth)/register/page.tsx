"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signIn } from "next-auth/react";
import { RegisterSchema, type RegisterInput } from "@/lib/validations/auth";
import { Eye, EyeOff, Loader2 } from "lucide-react";

export default function RegisterPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
    resolver: zodResolver(RegisterSchema),
  });

  async function onSubmit(data: RegisterInput) {
    setServerError(null);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      const json = (await res.json()) as { error?: string };

      if (!res.ok) {
        setServerError(json.error ?? "Registration failed. Please try again.");
        return;
      }

      const result = await signIn("credentials", {
        email: data.email,
        password: data.password,
        redirect: false,
      });

      if (result?.error) {
        setServerError("Account created but sign-in failed. Please go to login.");
        return;
      }

      window.location.href = "/dashboard";
    } catch {
      setServerError("Something went wrong. Please try again.");
    }
  }

  return (
    <div className="space-y-5">
      {/* Heading */}
      <div className="text-center">
        <h1 className="text-2xl font-bold tracking-tight text-white">
          Create Account
        </h1>
        <p className="mt-1 text-xs text-[#94A3B8]">
          Sign up for your Exacta account
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {serverError && (
          <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#EF4444]">
            {serverError}
          </div>
        )}

        {/* Full Name */}
        <div className="space-y-1">
          <label
            htmlFor="name"
            className="block text-xs font-medium text-[#94A3B8]"
          >
            Full Name
          </label>
          <input
            id="name"
            type="text"
            autoComplete="name"
            placeholder="Your name"
            className="w-full border-0 border-b border-[#2A3544] bg-transparent px-0 py-2 text-sm text-white placeholder:text-[#475569] focus:border-[#CBD5E1] focus:outline-none transition-colors"
            {...register("name")}
            aria-invalid={!!errors.name}
          />
          {errors.name && (
            <p className="text-xs text-[#EF4444]">{errors.name.message}</p>
          )}
        </div>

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
              autoComplete="new-password"
              placeholder="Min 8 chars, upper, lower, symbol"
              className="w-full border-0 bg-transparent px-0 py-2 pr-8 text-sm text-white placeholder:text-[#475569] focus:outline-none"
              {...register("password")}
              aria-invalid={!!errors.password}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-0 text-[#64748B] hover:text-[#CBD5E1] transition-colors"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? (
                <EyeOff className="h-3.5 w-3.5" />
              ) : (
                <Eye className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
          {errors.password && (
            <p className="text-xs text-[#EF4444]">{errors.password.message}</p>
          )}
        </div>

        {/* Confirm Password */}
        <div className="space-y-1">
          <label
            htmlFor="confirmPassword"
            className="block text-xs font-medium text-[#94A3B8]"
          >
            Confirm Password
          </label>
          <div className="relative flex items-center border-b border-[#2A3544] focus-within:border-[#CBD5E1] transition-colors">
            <input
              id="confirmPassword"
              type={showConfirm ? "text" : "password"}
              autoComplete="new-password"
              placeholder="••••••••"
              className="w-full border-0 bg-transparent px-0 py-2 pr-8 text-sm text-white placeholder:text-[#475569] focus:outline-none"
              {...register("confirmPassword")}
              aria-invalid={!!errors.confirmPassword}
            />
            <button
              type="button"
              onClick={() => setShowConfirm((v) => !v)}
              className="absolute right-0 text-[#64748B] hover:text-[#CBD5E1] transition-colors"
              aria-label={showConfirm ? "Hide password" : "Show password"}
            >
              {showConfirm ? (
                <EyeOff className="h-3.5 w-3.5" />
              ) : (
                <Eye className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
          {errors.confirmPassword && (
            <p className="text-xs text-[#EF4444]">
              {errors.confirmPassword.message}
            </p>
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
              Creating account…
            </>
          ) : (
            "Create Account"
          )}
        </button>
      </form>

      {/* Bottom link */}
      <p className="pt-1 text-center text-xs text-[#94A3B8]">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-bold text-white hover:text-[#29D5F2] transition-colors"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
