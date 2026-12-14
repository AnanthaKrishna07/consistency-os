"use client";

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
import type { HabitAnalyticsRow } from "@/types/productivity";

interface HabitBreakdownChartProps {
  data: HabitAnalyticsRow[];
}

export default function HabitBreakdownChart({ data }: HabitBreakdownChartProps) {
  return (
    <div style={{ width: "100%", height: 260 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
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
            {data.map((entry) => (
              <Cell key={entry.id} fill={entry.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
