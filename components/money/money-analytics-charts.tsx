"use client";

import {
  ResponsiveContainer,
  PieChart,
  Pie,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  Cell,
} from "recharts";
import { formatCompactCurrency, formatCurrency } from "@/lib/finance/decimal";
import type {
  FinancialAnalyticsDTO,
  SerializedCategoryBreakdown,
} from "@/types/money";

export function ExpenseDonutChart({
  data,
  selectedCategoryId,
  onSelectCategory,
  currency,
  locale,
}: {
  data: SerializedCategoryBreakdown[];
  selectedCategoryId: string | null;
  onSelectCategory: (categoryId: string) => void;
  currency: string;
  locale: string;
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie
          data={data}
          dataKey="numericTotal"
          nameKey="categoryName"
          cx="50%"
          cy="50%"
          innerRadius={68}
          outerRadius={104}
          paddingAngle={2}
          stroke="#0A101C"
          strokeWidth={2}
          onClick={(_data, index) => {
            const clicked = data[index];
            if (!clicked) return;
            onSelectCategory(clicked.categoryId);
          }}
        >
          {data.map((item) => {
            const isSelected = selectedCategoryId === item.categoryId;
            const isDimmed = selectedCategoryId !== null && !isSelected;
            return (
              <Cell
                key={item.categoryId}
                fill={item.categoryColor}
                fillOpacity={isDimmed ? 0.35 : 1}
                style={{ cursor: "pointer" }}
              />
            );
          })}
        </Pie>
        <Tooltip
          contentStyle={{
            backgroundColor: "#0A101C",
            borderColor: "#26344A",
            borderRadius: "10px",
            color: "#E7EDF8",
            fontSize: "12px",
          }}
          formatter={(val, _name, item) => {
            const pct =
              (item?.payload as SerializedCategoryBreakdown | undefined)
                ?.percentage ?? 0;
            return [
              `${formatCurrency(Number(val ?? 0), currency, locale)} (${pct.toFixed(0)}%)`,
              "Spent",
            ];
          }}
        />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function IncomeExpenseBarChart({
  data,
  currency,
  locale,
}: {
  data: FinancialAnalyticsDTO["monthlyTrend"];
  currency: string;
  locale: string;
}) {
  return (
    <div style={{ width: "100%", height: 250 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
        >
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
            formatter={(val) =>
              formatCurrency(Number(val ?? 0), currency, locale)
            }
          />
          <Legend wrapperStyle={{ fontSize: "12px" }} />
          <Bar
            dataKey="numericIncome"
            name="Money Received"
            fill="#55D99A"
            radius={[4, 4, 0, 0]}
          />
          <Bar
            dataKey="numericExpenses"
            name="Money Spent"
            fill="#F08080"
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DailySpendAreaChart({
  data,
  currency,
  locale,
}: {
  data: FinancialAnalyticsDTO["dailySpending"];
  currency: string;
  locale: string;
}) {
  return (
    <div style={{ width: "100%", height: 220 }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
        >
          <defs>
            <linearGradient id="spendBlue" x1="0" y1="0" x2="0" y2="1">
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
            fill="url(#spendBlue)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
