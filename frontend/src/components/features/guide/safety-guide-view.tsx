"use client";

import { useState } from "react";
import { AlertOctagon, ChevronDown, CheckCircle2 } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { useToast } from "@/components/ui/toast";
import { PageHeader, Panel } from "@/components/ui/panel";
import { Badge } from "@/components/ui/badge";
import { ProgressBar } from "@/components/ui/progress";
import { ErrorState, Skeleton } from "@/components/ui/states";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { SAFETY_GUIDES } from "@/lib/safety-guides";
import { cn } from "@/lib/utils";

interface ProgressData { progress: Record<string, string[]>; xpClaimed: string[] }
interface ToggleRes extends ProgressData { completed: boolean; reward: { xpAwarded: number; newBadges: { name: string }[] } }

export function SafetyGuideView() {
  const toast = useToast();
  const { data, error, reload, setData } = useApi<ProgressData>("/api/safety-guides/progress");
  const [open, setOpen] = useState<string | null>(SAFETY_GUIDES[0].id);
  const [busy, setBusy] = useState<string | null>(null);

  async function toggle(guideId: string, itemId: string, checked: boolean) {
    const key = `${guideId}:${itemId}`;
    setBusy(key);
    const prev = data;
    // optimistik
    if (data) setData({ ...data, progress: { ...data.progress, [guideId]: checked ? [...(data.progress[guideId] ?? []), itemId] : (data.progress[guideId] ?? []).filter((x) => x !== itemId) } });
    try {
      const res = await apiFetch<ToggleRes>("/api/safety-guides/progress", { method: "PUT", json: { guideId, itemId, checked } });
      setData({ progress: res.progress, xpClaimed: res.xpClaimed });
      if (res.reward.xpAwarded > 0) toast.push("success", `Checklist selesai! +${res.reward.xpAwarded} XP`);
      if (res.reward.newBadges.length) toast.push("success", `Badge baru: ${res.reward.newBadges.map((b) => b.name).join(", ")}`);
    } catch (e) {
      setData(prev);
      toast.push("error", e instanceof ApiClientError ? e.message : "Gagal menyimpan checklist.");
    } finally { setBusy(null); }
  }

  const done = (id: string) => data?.progress[id]?.length ?? 0;

  return (
    <div>
      <PageHeader title="Safety Action Guide" description="Pilih situasi yang kamu hadapi, lalu ikuti checklist. Progres tersimpan di akunmu." />
      {error ? <Panel><ErrorState message={error} onRetry={reload} /></Panel> : !data ? <div className="space-y-3"><Skeleton className="h-20" /><Skeleton className="h-20" /></div> : (
        <div className="space-y-4">
          {SAFETY_GUIDES.map((g) => {
            const count = done(g.id);
            const pct = Math.round((count / g.items.length) * 100);
            const isOpen = open === g.id;
            return (
              <section key={g.id} className="overflow-hidden rounded-xl border border-line bg-ink-800/70">
                <button onClick={() => setOpen(isOpen ? null : g.id)} aria-expanded={isOpen} className="flex w-full items-center gap-4 px-5 py-4 text-left hover:bg-ink-700/40">
                  <AlertOctagon className={cn("h-5 w-5 shrink-0", g.urgency === "Segera" ? "text-rose-400" : g.urgency === "Penting" ? "text-amber-300" : "text-cyan-300")} aria-hidden />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2"><h2 className="font-medium text-white">{g.title}</h2><Badge tone={g.urgency === "Segera" ? "high" : g.urgency === "Penting" ? "medium" : "info"}>{g.urgency}</Badge>{pct === 100 && <Badge tone="low"><CheckCircle2 className="h-3 w-3" />Selesai</Badge>}</div>
                    <p className="mt-0.5 text-sm text-slate-400">{g.summary}</p>
                    <div className="mt-2 flex items-center gap-3"><ProgressBar value={pct} className="max-w-xs" label={`Progres ${g.title}`} /><span className="text-xs text-slate-400">{count}/{g.items.length}</span></div>
                  </div>
                  <ChevronDown className={cn("h-5 w-5 shrink-0 text-slate-500 transition-transform", isOpen && "rotate-180")} aria-hidden />
                </button>
                {isOpen && (
                  <div className="border-t border-line px-5 py-4">
                    <ul className="space-y-1">
                      {g.items.map((it) => {
                        const checked = data.progress[g.id]?.includes(it.id) ?? false;
                        return (
                          <li key={it.id}>
                            <label className="flex cursor-pointer items-start gap-3 rounded-lg px-2 py-2 hover:bg-ink-700/40">
                              <input type="checkbox" checked={checked} disabled={busy === `${g.id}:${it.id}`} onChange={(e) => toggle(g.id, it.id, e.target.checked)} className="mt-1 h-4 w-4 accent-cyan-400" />
                              <span><span className={cn("text-sm", checked ? "text-slate-500 line-through" : "text-slate-200")}>{it.text}</span>{it.detail && <span className="mt-0.5 block text-xs text-slate-500">{it.detail}</span>}</span>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                    <div className="mt-4 rounded-lg bg-ink-900 p-4"><p className="mb-1.5 text-sm font-medium text-white">Rekomendasi tindakan</p><ul className="list-disc space-y-1 pl-5 text-sm text-slate-400">{g.recommendations.map((r) => <li key={r}>{r}</li>)}</ul></div>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
