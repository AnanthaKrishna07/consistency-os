"use client";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { formatCompactCurrency, formatCurrency } from "@/lib/finance/decimal";

interface DashboardSpendPoint {
  date: string;
  label: string;
  numericAmount: number;
}

interface DashboardSpendChartProps {
  data: DashboardSpendPoint[];
  currency: string;
  locale: string;
}

export default function DashboardSpendChart({
  data,
  currency,
  locale,
}: DashboardSpendChartProps) {
  return (
    <div style={{ width: "100%", height: 180 }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 6, right: 8, left: 0, bottom: 0 }}
        >
          <defs>
            <linearGradient id="dashSpend" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#9370FF" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#9370FF" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="#1E2630"
            vertical={false}
          />
          <XAxis
            dataKey="label"
            stroke="#4A5568"
            fontSize={10}
            tickLine={false}
          />
          <YAxis
            stroke="#4A5568"
            fontSize={10}
            tickLine={false}
            width={52}
            tickFormatter={(v) =>
              formatCompactCurrency(Number(v ?? 0), currency, locale)
            }
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "#11151B",
              borderColor: "#1E2630",
              borderRadius: "8px",
              color: "#E2E8F0",
              fontSize: "12px",
            }}
            formatter={(val) => [
              formatCurrency(Number(val ?? 0), currency, locale),
              "Spent",
            ]}
          />
          <Area
            type="monotone"
            dataKey="numericAmount"
            stroke="#9370FF"
            strokeWidth={2}
            fill="url(#dashSpend)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
