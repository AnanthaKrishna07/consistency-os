"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Settings, SlidersHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";

export function SettingsNav() {
  const pathname = usePathname();

  const links = [
    { href: "/settings", label: "General & Account", icon: Settings, exact: true },
    {
      href: "/settings/modules",
      label: "Modules",
      icon: SlidersHorizontal,
      exact: false,
    },
  ];

  return (
    <div className="inline-flex rounded-lg border border-[#1E2630] bg-[#11151B] p-1">
      {links.map(({ href, label, icon: Icon, exact }) => {
        const active = exact ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              "inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              active
                ? "bg-[#151B23] text-[#29D5F2] shadow-sm"
                : "text-[#A0ADB8] hover:text-[#E2E8F0]"
            )}
          >
            <Icon className="h-4 w-4" />
            {label}
          </Link>
        );
      })}
    </div>
  );
}
