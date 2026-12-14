"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { RISK_LABEL, type RiskLevel } from "@/lib/constants";

const COLORS: Record<RiskLevel, string> = { HIGH: "#fb7185", MEDIUM: "#fbbf24", LOW: "#34d399" };

export function RiskDonut({ data }: { data: { level: RiskLevel; count: number }[] }) {
  const total = data.reduce((s, d) => s + d.count, 0);
  return (
    <div>
      <div className="relative h-48 w-full" role="img" aria-label="Distribusi tingkat risiko">
        <ResponsiveContainer>
          <PieChart>
            <Pie data={total ? data : [{ level: "LOW", count: 1 }]} dataKey="count" nameKey="level" innerRadius={56} outerRadius={80} stroke="#0e1b35" strokeWidth={3}>
              {(total ? data : [{ level: "LOW" as RiskLevel, count: 1 }]).map((d) => <Cell key={d.level} fill={total ? COLORS[d.level] : "#1b3260"} />)}
            </Pie>
            {total > 0 && <Tooltip formatter={(v: number, _n, item) => [v, RISK_LABEL[(item.payload as { level: RiskLevel }).level]]} contentStyle={{ background: "#0e1b35", border: "1px solid #1d2f55", borderRadius: 8, fontSize: 12 }} />}
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-semibold text-white">{total}</span>
          <span className="text-xs text-slate-400">analisis</span>
        </div>
      </div>
      <ul className="mt-3 flex justify-center gap-4 text-xs text-slate-300">
        {data.map((d) => (
          <li key={d.level} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: COLORS[d.level] }} />{RISK_LABEL[d.level]} ({d.count})</li>
        ))}
      </ul>
    </div>
  );
}
