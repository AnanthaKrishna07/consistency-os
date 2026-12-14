"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Loader2,
  User,
  Lock,
  Globe,
  SlidersHorizontal,
  ArrowRight,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SettingsNav } from "./settings-nav";
import { InstallAppCard } from "@/components/pwa/install-app-card";

const CURRENCIES = [
  { code: "INR", label: "INR — Indian Rupee (₹)" },
  { code: "USD", label: "USD — US Dollar ($)" },
  { code: "EUR", label: "EUR — Euro (€)" },
  { code: "GBP", label: "GBP — British Pound (£)" },
  { code: "AUD", label: "AUD — Australian Dollar (A$)" },
  { code: "CAD", label: "CAD — Canadian Dollar (C$)" },
  { code: "SGD", label: "SGD — Singapore Dollar (S$)" },
  { code: "JPY", label: "JPY — Japanese Yen (¥)" },
];

const TIMEZONES = [
  "Asia/Kolkata",
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Dubai",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
];

const WIDGET_LABELS: { key: string; label: string }[] = [
  { key: "monthlyIncome", label: "Monthly Income card" },
  { key: "monthlyExpenses", label: "Monthly Expenses card" },
  { key: "balance", label: "Net Balance card" },
  { key: "savings", label: "Savings Progress card" },
  { key: "miniChart", label: "Mini Spending Chart" },
];

interface SettingsClientProps {
  initialUser: {
    id: string;
    name: string;
    email: string;
  };
  initialSettings: {
    moneyTrackerEnabled: boolean;
    currency: string;
    timezone: string;
    budgetWarningThreshold: number;
    dashboardFinanceWidgets: Record<string, boolean>;
  };
}

export function SettingsClient({
  initialUser,
  initialSettings,
}: SettingsClientProps) {
  const router = useRouter();

  // Profile state
  const [name, setName] = useState(initialUser.name);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileStatus, setProfileStatus] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordStatus, setPasswordStatus] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  // Preferences state
  const [currency, setCurrency] = useState(initialSettings.currency);
  const [timezone, setTimezone] = useState(initialSettings.timezone);
  const [threshold, setThreshold] = useState(
    String(initialSettings.budgetWarningThreshold)
  );
  const [widgets, setWidgets] = useState<Record<string, boolean>>(
    initialSettings.dashboardFinanceWidgets
  );
  const [prefsSaving, setPrefsSaving] = useState(false);
  const [prefsStatus, setPrefsStatus] = useState<string | null>(null);
  const [prefsError, setPrefsError] = useState<string | null>(null);

  const timezoneOptions = TIMEZONES.includes(timezone)
    ? TIMEZONES
    : [timezone, ...TIMEZONES];

  async function handleProfileSubmit(e: React.FormEvent) {
    e.preventDefault();
    setProfileStatus(null);
    setProfileError(null);
    setProfileSaving(true);

    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setProfileError(data.error ?? "Failed to update profile.");
        return;
      }
      setProfileStatus("Profile updated.");
      router.refresh();
    } catch {
      setProfileError("Network error while saving profile.");
    } finally {
      setProfileSaving(false);
    }
  }

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPasswordStatus(null);
    setPasswordError(null);

    if (newPassword !== confirmNewPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }

    setPasswordSaving(true);
    try {
      const res = await fetch("/api/profile/password", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmNewPassword,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setPasswordError(data.error ?? "Failed to update password.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      setPasswordStatus("Password updated successfully.");
    } catch {
      setPasswordError("Network error while updating password.");
    } finally {
      setPasswordSaving(false);
    }
  }

  async function handlePreferencesSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPrefsStatus(null);
    setPrefsError(null);

    const parsedThreshold = Number(threshold);
    if (
      !Number.isInteger(parsedThreshold) ||
      parsedThreshold < 0 ||
      parsedThreshold > 100
    ) {
      setPrefsError("Budget warning threshold must be an integer from 0 to 100.");
      return;
    }

    setPrefsSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currency,
          timezone,
          budgetWarningThreshold: parsedThreshold,
          dashboardFinanceWidgets: widgets,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setPrefsError(data.error ?? "Failed to save preferences.");
        return;
      }
      setPrefsStatus("Preferences saved.");
      router.refresh();
    } catch {
      setPrefsError("Network error while saving preferences.");
    } finally {
      setPrefsSaving(false);
    }
  }

  function detectBrowserTimezone() {
    const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (detected) {
      setTimezone(detected);
      setPrefsStatus(null);
    }
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-4xl mx-auto">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#E2E8F0]">Settings</h1>
          <p className="mt-1 text-sm text-[#A0ADB8]">
            Manage your account, regional preferences, and active modules.
          </p>
        </div>
        <SettingsNav />
      </div>

      {/* Quick Modules Banner */}
      <Card>
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-[#29D5F2]/10 p-2.5">
              <SlidersHorizontal className="h-5 w-5 text-[#29D5F2]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-[#E2E8F0]">
                  Module Configuration
                </h2>
                <Badge
                  variant={
                    initialSettings.moneyTrackerEnabled ? "success" : "secondary"
                  }
                >
                  Money Tracker:{" "}
                  {initialSettings.moneyTrackerEnabled ? "Enabled" : "Disabled"}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-[#A0ADB8]">
                Enable or disable optional modules without losing your saved data.
              </p>
            </div>
          </div>

          <Button asChild size="sm" variant="outline">
            <Link href="/settings/modules">
              Manage Modules <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </CardContent>
      </Card>

      {/* Profile */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <User className="h-4 w-4 text-[#29D5F2]" />
            Profile
          </CardTitle>
          <CardDescription>
            Update your display name across Exacta.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleProfileSubmit} className="space-y-4 max-w-md">
            {profileError && (
              <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-3 py-2 text-sm text-[#EF4444]">
                {profileError}
              </div>
            )}
            {profileStatus && (
              <div className="flex items-center gap-2 rounded-lg border border-[#37D99A]/30 bg-[#37D99A]/10 px-3 py-2 text-sm text-[#37D99A]">
                <Check className="h-4 w-4" />
                {profileStatus}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="profile-email">Email</Label>
              <Input id="profile-email" value={initialUser.email} disabled />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="profile-name">Display Name</Label>
              <Input
                id="profile-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                minLength={2}
                maxLength={100}
              />
            </div>

            <Button type="submit" disabled={profileSaving}>
              {profileSaving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save Profile"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Regional & Finance Preferences */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Globe className="h-4 w-4 text-[#37D99A]" />
            Preferences
          </CardTitle>
          <CardDescription>
            Configure your timezone for daily resets and currency for Money Tracker.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handlePreferencesSubmit} className="space-y-5">
            {prefsError && (
              <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-3 py-2 text-sm text-[#EF4444]">
                {prefsError}
              </div>
            )}
            {prefsStatus && (
              <div className="flex items-center gap-2 rounded-lg border border-[#37D99A]/30 bg-[#37D99A]/10 px-3 py-2 text-sm text-[#37D99A]">
                <Check className="h-4 w-4" />
                {prefsStatus}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Timezone</Label>
                <div className="flex gap-2">
                  <Select value={timezone} onValueChange={setTimezone}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {timezoneOptions.map((tz) => (
                        <SelectItem key={tz} value={tz}>
                          {tz}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={detectBrowserTimezone}
                  >
                    Detect
                  </Button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Currency</Label>
                <Select value={currency} onValueChange={setCurrency}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CURRENCIES.map((c) => (
                      <SelectItem key={c.code} value={c.code}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5 max-w-xs">
              <Label htmlFor="budget-threshold">
                Budget Warning Threshold (%)
              </Label>
              <Input
                id="budget-threshold"
                type="number"
                min={0}
                max={100}
                value={threshold}
                onChange={(e) => setThreshold(e.target.value)}
              />
              <p className="text-xs text-[#4A5568]">
                Show warning indicators when spending reaches this percentage of a budget.
              </p>
            </div>

            {initialSettings.moneyTrackerEnabled && (
              <div className="space-y-2.5 pt-2">
                <Label>Dashboard Finance Widgets</Label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {WIDGET_LABELS.map((w) => (
                    <div
                      key={w.key}
                      className="flex items-center justify-between rounded-lg border border-[#1E2630] bg-[#11151B] px-3 py-2.5"
                    >
                      <span className="text-sm text-[#E2E8F0]">{w.label}</span>
                      <Switch
                        checked={widgets[w.key] ?? true}
                        onCheckedChange={(checked) =>
                          setWidgets((prev) => ({ ...prev, [w.key]: checked }))
                        }
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            <Button type="submit" disabled={prefsSaving}>
              {prefsSaving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save Preferences"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Password */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Lock className="h-4 w-4 text-[#9370FF]" />
            Security & Password
          </CardTitle>
          <CardDescription>
            Change your account password. Requires at least 8 characters with
            upper, lower, number, and symbol.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handlePasswordSubmit} className="space-y-4 max-w-md">
            {passwordError && (
              <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-3 py-2 text-sm text-[#EF4444]">
                {passwordError}
              </div>
            )}
            {passwordStatus && (
              <div className="flex items-center gap-2 rounded-lg border border-[#37D99A]/30 bg-[#37D99A]/10 px-3 py-2 text-sm text-[#37D99A]">
                <Check className="h-4 w-4" />
                {passwordStatus}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="current-password">Current Password</Label>
              <Input
                id="current-password"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="new-password">New Password</Label>
              <Input
                id="new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="confirm-new-password">Confirm New Password</Label>
              <Input
                id="confirm-new-password"
                type="password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                required
              />
            </div>

            <Button type="submit" disabled={passwordSaving}>
              {passwordSaving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Updating...
                </>
              ) : (
                "Update Password"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* PWA Install Card */}
      <InstallAppCard />
    </div>
  );
}
