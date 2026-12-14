"use client";

import { useApi } from "@/hooks/use-api";
import { PageHeader, Panel } from "@/components/ui/panel";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { StatusBadge } from "@/components/ui/badge";
import { TrendChart, RiskDonut } from "@/components/charts/lazy";
import { formatDateTime } from "@/lib/utils";
import type { ReportStatus, RiskLevel } from "@/lib/constants";

interface Data {
  totals: { users: number; active: number; suspended: number; admins: number; scans: number; attempts: number; reports: number; rules: number; scenarios: number };
  distribution: { level: RiskLevel; count: number }[];
  reportStatus: { status: ReportStatus; count: number }[];
  activity: { date: string; scans: number; users: number; reports: number }[];
  recentLogs: { id: string; action: string; targetType: string; createdAt: string; admin: { name: string } }[];
}

export function AdminOverview() {
  const { data, error, reload } = useApi<Data>("/api/admin/overview");
  const t = data?.totals;
  return (
    <div>
      <PageHeader title="Admin Overview" description="Statistik global TRUSTGUARD." />
      {error ? <Panel><ErrorState message={error} onRetry={reload} /></Panel> : !data || !t ? <div className="space-y-4"><Skeleton className="h-24" /><Skeleton className="h-72" /></div> : (
        <>
          <div className="grid grid-cols-2 divide-x divide-y divide-line overflow-hidden rounded-xl border border-line bg-ink-800/70 lg:grid-cols-6 lg:divide-y-0">
            {[["Pengguna", t.users, `${t.active} aktif · ${t.suspended} diblokir`], ["Admin", t.admins, ""], ["Total analisis", t.scans, ""], ["Jawaban challenge", t.attempts, `${t.scenarios} skenario aktif`], ["Laporan", t.reports, ""], ["Aturan aktif", t.rules, ""]].map(([l, v, s]) => (
              <div key={l as string} className="px-5 py-4"><p className="text-xs text-slate-400">{l}</p><p className="mt-1 text-2xl font-semibold text-white">{v}</p>{s && <p className="mt-0.5 text-[11px] text-slate-500">{s}</p>}</div>
            ))}
          </div>
          <div className="mt-6 grid gap-6 lg:grid-cols-[1.7fr_1fr]">
            <Panel title="Aktivitas 14 hari terakhir"><TrendChart data={data.activity as unknown as Record<string, string | number>[]} series={[{ key: "scans", label: "Analisis", color: "#22d3ee" }, { key: "users", label: "Pengguna baru", color: "#3b82f6" }, { key: "reports", label: "Laporan", color: "#fbbf24" }]} /></Panel>
            <Panel title="Distribusi risiko (semua pengguna)"><RiskDonut data={data.distribution} /></Panel>
          </div>
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <Panel title="Laporan menurut status">
              {data.reportStatus.length === 0 ? <p className="text-sm text-slate-500">Belum ada laporan.</p> : <ul className="space-y-2">{data.reportStatus.map((r) => <li key={r.status} className="flex items-center justify-between text-sm"><StatusBadge status={r.status} /><span className="font-medium text-white">{r.count}</span></li>)}</ul>}
            </Panel>
            <Panel title="Aktivitas admin terbaru" padded={false}>
              {data.recentLogs.length === 0 ? <EmptyState title="Belum ada aktivitas admin" /> : <ul className="divide-y divide-line">{data.recentLogs.map((l) => <li key={l.id} className="flex justify-between gap-3 px-5 py-2.5 text-sm"><span className="text-slate-200">{l.admin.name} · <span className="text-slate-400">{l.action}</span></span><span className="whitespace-nowrap text-xs text-slate-500">{formatDateTime(l.createdAt)}</span></li>)}</ul>}
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
