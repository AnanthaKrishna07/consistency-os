"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from "recharts";
import {
  Flame,
  TrendingUp,
  CalendarCheck,
  BookOpen,
  Trophy,
  CheckCircle2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { ConsistencyChart } from "@/components/dashboard/consistency-chart";
import type { ProductivityAnalyticsDTO } from "@/types/productivity";

interface AnalyticsClientProps {
  initialAnalytics: ProductivityAnalyticsDTO;
}

export function AnalyticsClient({ initialAnalytics }: AnalyticsClientProps) {
  const [analytics, setAnalytics] =
    useState<ProductivityAnalyticsDTO>(initialAnalytics);
  const [days, setDays] = useState<string>(String(initialAnalytics.days));
  const [loading, setLoading] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  async function handleRangeChange(nextDays: string) {
    setDays(nextDays);
    setLoading(true);
    try {
      const res = await fetch(`/api/analytics/productivity?days=${nextDays}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as {
          analytics: ProductivityAnalyticsDTO;
        };
        setAnalytics(data.analytics);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#E2E8F0]">
            Productivity Analytics
          </h1>
          <p className="mt-1 text-sm text-[#A0ADB8]">
            Evaluate habit consistency, streak velocity, schedule execution, and reflections.
          </p>
        </div>

        <Tabs value={days} onValueChange={handleRangeChange}>
          <TabsList>
            <TabsTrigger value="7" disabled={loading}>
              7 Days
            </TabsTrigger>
            <TabsTrigger value="30" disabled={loading}>
              30 Days
            </TabsTrigger>
            <TabsTrigger value="90" disabled={loading}>
              90 Days
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs sm:text-sm font-medium text-[#A0ADB8]">
              Consistency Rate
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-[#29D5F2]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-[#E2E8F0]">
              {analytics.overallCompletionRate}%
            </div>
            <p className="mt-1 text-xs text-[#4A5568]">
              {analytics.totalCompletionsInPeriod} habit check-ins ({analytics.days}d)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs sm:text-sm font-medium text-[#A0ADB8]">
              Best Streak
            </CardTitle>
            <Flame className="h-4 w-4 text-[#37D99A]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-[#E2E8F0]">
              {analytics.bestCurrentStreak}d
            </div>
            <p className="mt-1 text-xs text-[#4A5568]">
              All-time record: {analytics.bestLongestStreak}d
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs sm:text-sm font-medium text-[#A0ADB8]">
              Schedule Execution
            </CardTitle>
            <CalendarCheck className="h-4 w-4 text-[#367CF7]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-[#E2E8F0]">
              {analytics.scheduleCompletionRate}%
            </div>
            <p className="mt-1 text-xs text-[#4A5568]">
              {analytics.scheduleCompletedCount} / {analytics.scheduleTotalCount} tasks
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs sm:text-sm font-medium text-[#A0ADB8]">
              Journal Logs
            </CardTitle>
            <BookOpen className="h-4 w-4 text-[#9370FF]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-[#E2E8F0]">
              {analytics.journalCountInPeriod}
            </div>
            <p className="mt-1 text-xs text-[#4A5568]">
              entries in last {analytics.days}d
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              Daily Consistency Trend ({analytics.days}d)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ConsistencyChart data={analytics.dailyTrend} height={260} />
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Habit Comparison (%)</CardTitle>
          </CardHeader>
          <CardContent>
            {!mounted ? (
              <div className="h-[260px] w-full animate-pulse rounded-lg bg-[#11151B]" />
            ) : analytics.habitBreakdown.length === 0 ? (
              <div className="flex h-[260px] items-center justify-center rounded-lg bg-[#11151B] text-sm text-[#4A5568]">
                No active habits to compare
              </div>
            ) : (
              <div style={{ width: "100%", height: 260 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={analytics.habitBreakdown}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#1E2630"
                      horizontal={false}
                    />
                    <XAxis
                      type="number"
                      domain={[0, 100]}
                      stroke="#4A5568"
                      fontSize={11}
                      tickFormatter={(v) => `${v}%`}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={110}
                      stroke="#A0ADB8"
                      fontSize={11}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#11151B",
                        borderColor: "#1E2630",
                        borderRadius: "8px",
                        color: "#E2E8F0",
                        fontSize: "12px",
                      }}
                      formatter={(val) => [`${val ?? 0}%`, "Rate"]}
                    />
                    <Bar dataKey="completionRate" radius={[0, 4, 4, 0]}>
                      {analytics.habitBreakdown.map((entry) => (
                        <Cell key={entry.id} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bottom: Habit Breakdown Table + Goals & Moods */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Habit Leaderboard</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {analytics.habitBreakdown.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#4A5568]">
                Create habits to see per-habit consistency metrics.
              </p>
            ) : (
              analytics.habitBreakdown.map((habit) => (
                <Link
                  key={habit.id}
                  href={`/habits/${habit.id}`}
                  className="block rounded-lg border border-[#1E2630] bg-[#11151B] p-3 hover:border-[#29D5F2]/50 transition-colors"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: habit.color }}
                      />
                      <span className="text-sm font-medium text-[#E2E8F0] truncate">
                        {habit.name}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 text-xs">
                      <span className="text-[#37D99A] font-medium">
                        🔥 {habit.currentStreak}d (best {habit.longestStreak}d)
                      </span>
                      <span className="text-[#A0ADB8]">
                        {habit.completedDaysCount}/{habit.scheduledDaysCount}
                      </span>
                      <Badge variant="default">{habit.completionRate}%</Badge>
                    </div>
                  </div>
                  <Progress value={habit.completionRate} className="mt-2 h-1.5" />
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        <div className="space-y-6 lg:col-span-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Trophy className="h-4 w-4 text-[#F5A623]" />
                Goals Overview
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between rounded-lg bg-[#11151B] px-3 py-2">
                <span className="text-[#A0ADB8]">In Progress</span>
                <Badge variant="default">
                  {analytics.goalsSummary.inProgress}
                </Badge>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-[#11151B] px-3 py-2">
                <span className="text-[#A0ADB8] flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#37D99A]" /> Completed
                </span>
                <Badge variant="success">
                  {analytics.goalsSummary.completed}
                </Badge>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-[#11151B] px-3 py-2">
                <span className="text-[#A0ADB8]">Abandoned</span>
                <Badge variant="secondary">
                  {analytics.goalsSummary.abandoned}
                </Badge>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Journal Moods</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {analytics.moodDistribution.length === 0 ? (
                <p className="text-sm text-[#4A5568]">
                  No journal entries in this period.
                </p>
              ) : (
                analytics.moodDistribution.map((item) => (
                  <div
                    key={item.mood}
                    className="flex items-center justify-between rounded-lg bg-[#11151B] px-3 py-2 text-sm"
                  >
                    <span className="text-[#E2E8F0]">{item.mood}</span>
                    <Badge variant="outline">{item.count}</Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
