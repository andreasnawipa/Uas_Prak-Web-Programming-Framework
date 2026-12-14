"use client";

import { useState } from "react";
import Link from "next/link";
import { Target, ScanSearch } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { useCurrentUser } from "@/components/layout/app-shell";
import { PageHeader, Panel } from "@/components/ui/panel";
import { RiskBadge } from "@/components/ui/badge";
import { Select } from "@/components/ui/form";
import { ProgressBar } from "@/components/ui/progress";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { TrendChart, RiskDonut } from "@/components/charts/lazy";
import { formatDateTime } from "@/lib/utils";
import type { RiskLevel } from "@/lib/constants";

interface Overview {
  totals: { scans: number; high: number; medium: number; low: number };
  distribution: { level: RiskLevel; count: number }[];
  challenge: { attempts: number; correct: number; solved: number; totalScenarios: number; accuracy: number };
  progress: { level: number; xp: number; xpIntoLevel: number; xpForNext: number; percent: number; guidesCompleted: number; guidesTotal: number; badges: number };
  recent: { type: "scan" | "challenge"; id: string; title: string; level: RiskLevel | null; score: number | null; correct: boolean | null; createdAt: string }[];
}
interface ActivityPoint { date: string; scans: number; challenges: number }

function Stat({ label, value, tone }: { label: string; value: number | string; tone?: string }) {
  return (
    <div className="px-5 py-4">
      <p className="text-xs text-slate-400">{label}</p>
      <p className={`mt-1 text-2xl font-semibold ${tone ?? "text-white"}`}>{value}</p>
    </div>
  );
}

export function OverviewView() {
  const user = useCurrentUser();
  const [days, setDays] = useState("14");
  const overview = useApi<Overview>("/api/dashboard/overview");
  const activity = useApi<ActivityPoint[]>(`/api/dashboard/activity?days=${days}`);
  const o = overview.data;

  return (
    <div>
      <PageHeader title={`Halo, ${user.name.split(" ")[0]}`} description="Ringkasan aktivitas keamananmu." actions={
        <Link href="/scanner" className="inline-flex items-center gap-2 rounded-lg bg-signal px-4 py-2 text-sm font-semibold text-ink-950 hover:bg-signal-strong"><ScanSearch className="h-4 w-4" />Analisis pesan</Link>
      } />

      {overview.error ? <Panel><ErrorState message={overview.error} onRetry={overview.reload} /></Panel> : (
        <>
          <div className="grid grid-cols-2 divide-x divide-y divide-line overflow-hidden rounded-xl border border-line bg-ink-800/70 lg:grid-cols-4 lg:divide-y-0">
            {!o ? Array.from({ length: 4 }).map((_, i) => <div key={i} className="px-5 py-4"><Skeleton className="h-12" /></div>) : (
              <>
                <Stat label="Total analisis" value={o.totals.scans} />
                <Stat label="Risiko tinggi" value={o.totals.high} tone="text-rose-300" />
                <Stat label="Risiko sedang" value={o.totals.medium} tone="text-amber-300" />
                <Stat label="Risiko rendah" value={o.totals.low} tone="text-emerald-300" />
              </>
            )}
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-[1.7fr_1fr]">
            <Panel title="Aktivitas" description="Analisis tersimpan dan jawaban challenge per hari" actions={
              <Select aria-label="Rentang hari" value={days} onChange={(e) => setDays(e.target.value)} className="w-32 py-1.5 text-xs">
                <option value="7">7 hari</option><option value="14">14 hari</option><option value="30">30 hari</option>
              </Select>
            }>
              {activity.error ? <ErrorState message={activity.error} onRetry={activity.reload} /> : !activity.data ? <Skeleton className="h-64" /> : (
                <TrendChart data={activity.data as unknown as Record<string, string | number>[]} series={[{ key: "scans", label: "Analisis", color: "#22d3ee" }, { key: "challenges", label: "Challenge", color: "#3b82f6" }]} />
              )}
            </Panel>
            <Panel title="Distribusi risiko" description="Dari analisis yang kamu simpan">
              {!o ? <Skeleton className="h-56" /> : <RiskDonut data={o.distribution} />}
            </Panel>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-[1.7fr_1fr]">
            <Panel title="Aktivitas terbaru" padded={false}>
              {!o ? <div className="space-y-3 p-5"><Skeleton className="h-10" /><Skeleton className="h-10" /></div> : o.recent.length === 0 ? (
                <EmptyState title="Belum ada aktivitas" description="Simpan hasil analisis pesan atau jawab skenario challenge untuk melihatnya di sini." action={<Link href="/challenge" className="text-sm font-medium text-signal hover:underline">Mulai challenge</Link>} />
              ) : (
                <ul className="divide-y divide-line">
                  {o.recent.map((r) => (
                    <li key={`${r.type}-${r.id}`} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                      <div className="min-w-0">
                        <p className="truncate text-slate-100">{r.type === "scan" ? <Link href={`/history/${r.id}`} className="hover:text-signal">{r.title}</Link> : r.title}</p>
                        <p className="text-xs text-slate-500">{r.type === "scan" ? "Analisis pesan" : "Challenge"} · {formatDateTime(r.createdAt)}</p>
                      </div>
                      {r.type === "scan" && r.level ? <RiskBadge level={r.level} /> : <span className={r.correct ? "text-xs text-emerald-300" : "text-xs text-rose-300"}>{r.correct ? "Benar" : "Kurang tepat"}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <div className="space-y-6">
              <Panel title="Progres belajar">
                {!o ? <Skeleton className="h-24" /> : (
                  <div className="space-y-4">
                    <div>
                      <div className="mb-1.5 flex items-baseline justify-between text-sm"><span className="font-medium text-white">Level {o.progress.level}</span><span className="text-xs text-slate-400">{o.progress.xpIntoLevel}/{o.progress.xpForNext} XP</span></div>
                      <ProgressBar value={o.progress.percent} label="Progres level" />
                    </div>
                    <div>
                      <div className="mb-1.5 flex justify-between text-xs text-slate-400"><span>Safety Guide selesai</span><span>{o.progress.guidesCompleted}/{o.progress.guidesTotal}</span></div>
                      <ProgressBar value={(o.progress.guidesCompleted / o.progress.guidesTotal) * 100} label="Safety Guide" />
                    </div>
                    <p className="text-xs text-slate-400">{o.progress.badges} badge terbuka · {o.progress.xp} XP total</p>
                  </div>
                )}
              </Panel>
              <Panel title="Statistik challenge" actions={<Link href="/challenge" className="inline-flex items-center gap-1 text-xs text-signal hover:underline"><Target className="h-3.5 w-3.5" />Main</Link>}>
                {!o ? <Skeleton className="h-16" /> : (
                  <dl className="grid grid-cols-3 gap-3 text-center">
                    <div><dd className="text-xl font-semibold text-white">{o.challenge.solved}/{o.challenge.totalScenarios}</dd><dt className="text-xs text-slate-400">Skenario tuntas</dt></div>
                    <div><dd className="text-xl font-semibold text-white">{o.challenge.attempts}</dd><dt className="text-xs text-slate-400">Jawaban</dt></div>
                    <div><dd className="text-xl font-semibold text-white">{o.challenge.accuracy}%</dd><dt className="text-xs text-slate-400">Akurasi</dt></div>
                  </dl>
                )}
              </Panel>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
