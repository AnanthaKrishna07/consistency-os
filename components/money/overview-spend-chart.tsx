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

interface OverviewSpendPoint {
  date: string;
  label: string;
  numericAmount: number;
}

interface OverviewSpendChartProps {
  data: OverviewSpendPoint[];
  currency: string;
  locale: string;
}

export default function OverviewSpendChart({
  data,
  currency,
  locale,
}: OverviewSpendChartProps) {
  return (
    <div style={{ width: "100%", height: 220 }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
        >
          <defs>
            <linearGradient id="overviewSpend" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#80ABF5" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#80ABF5" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="#26344A"
            vertical={false}
          />
          <XAxis
            dataKey="label"
            stroke="#9AA8BE"
            fontSize={11}
            tickLine={false}
          />
          <YAxis
            stroke="#9AA8BE"
            fontSize={11}
            tickLine={false}
            width={56}
            tickFormatter={(v) =>
              formatCompactCurrency(Number(v ?? 0), currency, locale)
            }
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "#0A101C",
              borderColor: "#26344A",
              borderRadius: "10px",
              color: "#E7EDF8",
              fontSize: "12px",
            }}
            formatter={(val) => [
              formatCurrency(Number(val ?? 0), currency, locale),
              "Money Spent",
            ]}
          />
          <Area
            type="monotone"
            dataKey="numericAmount"
            stroke="#A9C9FF"
            strokeWidth={2}
            fill="url(#overviewSpend)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
