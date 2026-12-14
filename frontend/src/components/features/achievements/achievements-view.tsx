"use client";

import { Award, Eye, Flag, Lock, Puzzle, ScanSearch, Search, Shield, Star, Target, TrendingUp, type LucideIcon } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { PageHeader, Panel } from "@/components/ui/panel";
import { ProgressBar } from "@/components/ui/progress";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { cn, formatDate } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = { eye: Eye, scan: ScanSearch, target: Target, puzzle: Puzzle, search: Search, flag: Flag, shield: Shield, award: Award, trending: TrendingUp, star: Star };

interface Data {
  xp: number; level: number; xpIntoLevel: number; xpForNext: number; percent: number;
  stats: { scans: number; challengesSolved: number; totalScenarios: number; attempts: number; correct: number; reports: number; guidesCompleted: number; guidesTotal: number };
  badges: { key: string; name: string; description: string; icon: string; unlocked: boolean; unlockedAt: string | null; value: number; target: number }[];
  history: { key: string; name: string; unlockedAt: string | null }[];
}

export function AchievementsView() {
  const { data, error, reload } = useApi<Data>("/api/achievements");
  return (
    <div>
      <PageHeader title="Achievements" description="XP, level, dan badge dari aktivitas belajarmu. XP diberikan hanya untuk aktivitas valid dan dibatasi per hari." />
      {error ? <Panel><ErrorState message={error} onRetry={reload} /></Panel> : !data ? <div className="space-y-4"><Skeleton className="h-28" /><Skeleton className="h-64" /></div> : (
        <div className="space-y-6">
          <Panel>
            <div className="flex flex-wrap items-center gap-6">
              <div className="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-full border-2 border-signal text-white"><span className="text-xs text-slate-400">Level</span><span className="text-3xl font-semibold leading-none">{data.level}</span></div>
              <div className="min-w-[220px] flex-1">
                <div className="mb-1.5 flex justify-between text-sm"><span className="font-medium text-white">{data.xp} XP</span><span className="text-xs text-slate-400">{data.xpIntoLevel}/{data.xpForNext} menuju level {data.level + 1}</span></div>
                <ProgressBar value={data.percent} label="Progres level" />
              </div>
            </div>
          </Panel>

          <Panel title="Progres belajar">
            <div className="grid gap-5 sm:grid-cols-3">
              {[
                ["Skenario challenge tuntas", data.stats.challengesSolved, data.stats.totalScenarios],
                ["Safety Guide selesai", data.stats.guidesCompleted, data.stats.guidesTotal],
                ["Akurasi jawaban", data.stats.correct, Math.max(data.stats.attempts, 1)],
              ].map(([label, v, t]) => (
                <div key={label as string}>
                  <div className="mb-1.5 flex justify-between text-xs text-slate-400"><span>{label}</span><span>{label === "Akurasi jawaban" ? `${data.stats.attempts ? Math.round(((v as number) / (t as number)) * 100) : 0}%` : `${v}/${t}`}</span></div>
                  <ProgressBar value={((v as number) / Math.max(t as number, 1)) * 100} label={label as string} />
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs text-slate-500">{data.stats.scans} analisis tersimpan · {data.stats.reports} laporan terkirim</p>
          </Panel>

          <Panel title="Badge">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {data.badges.map((b) => {
                const Icon = ICONS[b.icon] ?? Award;
                return (
                  <div key={b.key} className={cn("flex gap-3 rounded-lg border p-4", b.unlocked ? "border-signal/40 bg-signal/5" : "border-line bg-ink-900/50")}>
                    <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-lg", b.unlocked ? "bg-signal/15 text-signal" : "bg-ink-700 text-slate-500")}>{b.unlocked ? <Icon className="h-5 w-5" /> : <Lock className="h-4 w-4" />}</div>
                    <div className="min-w-0 flex-1">
                      <p className={cn("text-sm font-medium", b.unlocked ? "text-white" : "text-slate-400")}>{b.name}</p>
                      <p className="text-xs text-slate-500">{b.description}</p>
                      {!b.unlocked && <div className="mt-2 flex items-center gap-2"><ProgressBar value={(b.value / b.target) * 100} className="h-1.5" label={`Progres ${b.name}`} /><span className="text-[11px] text-slate-500">{b.value}/{b.target}</span></div>}
                    </div>
                  </div>
                );
              })}
            </div>
          </Panel>

          <Panel title="Riwayat pencapaian" padded={false}>
            {data.history.length === 0 ? <EmptyState title="Belum ada pencapaian" description="Simpan analisis, jawab challenge, atau selesaikan Safety Guide untuk membuka badge pertama." /> : (
              <ul className="divide-y divide-line">{data.history.map((h) => <li key={h.key} className="flex justify-between px-5 py-3 text-sm"><span className="text-slate-200">{h.name}</span><span className="text-xs text-slate-500">{h.unlockedAt ? formatDate(h.unlockedAt) : ""}</span></li>)}</ul>
            )}
          </Panel>
        </div>
      )}
    </div>
  );
}
