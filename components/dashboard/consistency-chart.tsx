"use client";

import dynamic from "next/dynamic";
import type { DailyCompletionTrendPoint } from "@/types/productivity";

interface ConsistencyChartProps {
  data: DailyCompletionTrendPoint[];
  height?: number;
}

const ConsistencyChartInner = dynamic(() => import("./consistency-chart-inner"), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full animate-pulse rounded-lg bg-[#11151B]" />
  ),
});

export function ConsistencyChart({
  data,
  height = 220,
}: ConsistencyChartProps) {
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
      <ConsistencyChartInner data={data} height={height} />
    </div>
  );
}
