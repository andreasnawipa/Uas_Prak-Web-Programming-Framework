"use client";

/* Library grafik (recharts) cukup besar: dimuat terpisah setelah halaman tampil. */
import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/states";

export const TrendChart = dynamic(() => import("./trend-chart").then((m) => m.TrendChart), {
  ssr: false,
  loading: () => <Skeleton className="h-64" />,
});

export const RiskDonut = dynamic(() => import("./risk-donut").then((m) => m.RiskDonut), {
  ssr: false,
  loading: () => <Skeleton className="h-56" />,
});
