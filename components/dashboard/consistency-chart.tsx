"use client";

import { useEffect, useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import type { DailyCompletionTrendPoint } from "@/types/productivity";

interface ConsistencyChartProps {
  data: DailyCompletionTrendPoint[];
  height?: number;
}

export function ConsistencyChart({
  data,
  height = 220,
}: ConsistencyChartProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div
        className="w-full animate-pulse rounded-lg bg-[#11151B]"
        style={{ height }}
      />
    );
  }

  if (data.length === 0) {
    return (
      <div
        className="flex w-full items-center justify-center rounded-lg bg-[#11151B] text-sm text-[#4A5568]"
        style={{ height }}
      >
        No habit activity yet
      </div>
    );
  }

  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
        >
          <defs>
            <linearGradient id="consistencyCyan" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#29D5F2" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#29D5F2" stopOpacity={0.0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#1E2630" vertical={false} />
          <XAxis
            dataKey="label"
            stroke="#4A5568"
            fontSize={11}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            domain={[0, 100]}
            stroke="#4A5568"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v) => `${v}%`}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "#11151B",
              borderColor: "#1E2630",
              borderRadius: "8px",
              color: "#E2E8F0",
              fontSize: "12px",
            }}
            formatter={(value) => [`${value ?? 0}%`, "Consistency"]}
            labelStyle={{ color: "#A0ADB8", marginBottom: "4px" }}
          />
          <Area
            type="monotone"
            dataKey="rate"
            stroke="#29D5F2"
            strokeWidth={2}
            fill="url(#consistencyCyan)"
            activeDot={{ r: 5, fill: "#29D5F2", stroke: "#080A0D", strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
