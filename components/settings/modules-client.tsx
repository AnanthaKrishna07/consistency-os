"use client";

import Link from "next/link";
import {
  Target,
  Wallet,
  Lock,
  ShieldCheck,
  AlertTriangle,
  ArrowRight,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SettingsNav } from "./settings-nav";
import { useModuleToggle } from "@/hooks/use-module-toggle";

interface ModulesClientProps {
  initialMoneyEnabled: boolean;
  redirectedFromMoney: boolean;
}

export function ModulesClient({
  initialMoneyEnabled,
  redirectedFromMoney,
}: ModulesClientProps) {
  const { enabled, isUpdating, error, toggle } =
    useModuleToggle(initialMoneyEnabled);

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-4xl mx-auto">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#E2E8F0]">Modules</h1>
          <p className="mt-1 text-sm text-[#A0ADB8]">
            Customize which capabilities appear across CONSISTENCY OS.
          </p>
        </div>
        <SettingsNav />
      </div>

      {redirectedFromMoney && !enabled && (
        <div className="flex items-start gap-3 rounded-xl border border-[#F5A623]/30 bg-[#F5A623]/10 p-4 text-sm text-[#F5A623]">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">Money Tracker is disabled</p>
            <p className="mt-0.5 text-xs text-[#A0ADB8]">
              Enable the Money Tracker module below to access financial pages,
              transactions, budgets, and reports.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-2.5 text-sm text-[#EF4444]">
          {error}
        </div>
      )}

      <div className="space-y-4">
        {/* Productivity Module (Always Enabled) */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="rounded-lg bg-[#29D5F2]/10 p-2.5">
                  <Target className="h-5 w-5 text-[#29D5F2]" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-base">
                      Productivity Module
                    </CardTitle>
                    <Badge variant="default" className="gap-1">
                      <Lock className="h-3 w-3" />
                      Core Module • Always Enabled
                    </Badge>
                  </div>
                  <CardDescription className="mt-1">
                    Dashboard, habits, streaks, schedule, weekly &amp; personal
                    goals, calendar, personal journal, and productivity analytics.
                  </CardDescription>
                </div>
              </div>

              <Switch checked disabled aria-label="Productivity always enabled" />
            </div>
          </CardHeader>
        </Card>

        {/* Money Tracker Module (Optional) */}
        <Card
          className={
            enabled ? "border-[#37D99A]/40" : "border-[#1E2630]"
          }
        >
          <CardHeader className="pb-3">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="rounded-lg bg-[#37D99A]/10 p-2.5">
                  <Wallet className="h-5 w-5 text-[#37D99A]" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-base">
                      Money Tracker Module
                    </CardTitle>
                    <Badge variant={enabled ? "success" : "secondary"}>
                      {enabled ? "Enabled" : "Disabled"}
                    </Badge>
                  </div>
                  <CardDescription className="mt-1">
                    Income &amp; expense tracking, financial categories, monthly
                    budgets, savings goals, analytics, and CSV exports.
                  </CardDescription>
                </div>
              </div>

              <Switch
                checked={enabled}
                disabled={isUpdating}
                onCheckedChange={(checked) => {
                  void toggle(checked);
                }}
                aria-label="Toggle Money Tracker module"
              />
            </div>
          </CardHeader>

          <CardContent className="space-y-3 pt-0">
            <div className="flex items-start gap-2.5 rounded-lg border border-[#1E2630] bg-[#11151B] p-3 text-xs text-[#A0ADB8]">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#37D99A]" />
              <span>
                <strong className="text-[#E2E8F0]">Non-destructive toggle:</strong>{" "}
                Disabling Money Tracker only hides financial navigation and blocks
                finance routes. All existing transactions, categories, budgets,
                and savings goals remain safely stored and reappear if you
                re-enable the module later.
              </span>
            </div>

            {enabled && (
              <div className="flex justify-end">
                <Button asChild size="sm" variant="outline">
                  <Link href="/money">
                    Open Money Tracker <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
