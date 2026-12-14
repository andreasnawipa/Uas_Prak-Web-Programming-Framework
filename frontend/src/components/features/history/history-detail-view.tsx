"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Trash2 } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { useToast } from "@/components/ui/toast";
import { PageHeader, Panel } from "@/components/ui/panel";
import { Button } from "@/components/ui/button";
import { Badge, RiskBadge, SeverityBadge } from "@/components/ui/badge";
import { RiskMeter } from "@/components/ui/risk-meter";
import { ConfirmDialog } from "@/components/ui/modal";
import { ErrorState, Skeleton } from "@/components/ui/states";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { formatDateTime } from "@/lib/utils";
import { INDICATOR_CATEGORY_LABEL, SCAN_DISCLAIMER, type IndicatorCategory, type RiskLevel } from "@/lib/constants";

interface Detail {
  id: string; title: string | null; riskScore: number; riskLevel: RiskLevel; textLength: number; indicatorCount: number;
  originalText: string | null; rawTextConsent: boolean; createdAt: string; recommendations: string[];
  indicators: { id: string; name: string; category: IndicatorCategory; severity: RiskLevel; weight: number; explanation: string }[];
}

export function HistoryDetailView({ id }: { id: string }) {
  const router = useRouter();
  const toast = useToast();
  const { data, error, loading, reload } = useApi<Detail>(`/api/scan/history/${id}`);
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function remove() {
    setDeleting(true);
    try {
      await apiFetch(`/api/scan/history/${id}`, { method: "DELETE" });
      toast.push("success", "Riwayat dihapus.");
      router.push("/history");
    } catch (e) {
      toast.push("error", e instanceof ApiClientError ? e.message : "Gagal menghapus.");
      setDeleting(false);
    }
  }

  return (
    <div>
      <Link href="/history" className="mb-4 inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white"><ArrowLeft className="h-4 w-4" />Kembali ke riwayat</Link>
      {error ? <Panel><ErrorState message={error} onRetry={reload} /></Panel> : loading || !data ? <div className="space-y-4"><Skeleton className="h-10 w-72" /><Skeleton className="h-48" /></div> : (
        <>
          <PageHeader title={data.title || "Analisis pesan"} description={`Disimpan ${formatDateTime(data.createdAt)} · ${data.textLength} karakter`} actions={<Button variant="danger" size="sm" onClick={() => setConfirm(true)}><Trash2 className="h-4 w-4" />Hapus</Button>} />
          <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
            <Panel>
              <RiskMeter score={data.riskScore} level={data.riskLevel} />
              <div className="mt-4 text-center"><RiskBadge level={data.riskLevel} /></div>
              <p className="mt-4 text-xs text-slate-500">{SCAN_DISCLAIMER}</p>
            </Panel>
            <div className="space-y-6">
              <Panel title={`Indikator (${data.indicatorCount})`} padded={false}>
                {data.indicators.length === 0 ? <p className="px-5 py-6 text-sm text-slate-400">Tidak ada indikator yang cocok saat analisis.</p> : (
                  <ul className="divide-y divide-line">
                    {data.indicators.map((i) => (
                      <li key={i.id} className="px-5 py-3">
                        <div className="flex flex-wrap items-center gap-2"><span className="text-sm font-medium text-white">{i.name}</span><SeverityBadge severity={i.severity} /><Badge>{INDICATOR_CATEGORY_LABEL[i.category]}</Badge><span className="ml-auto text-xs text-slate-500">+{i.weight}</span></div>
                        <p className="mt-1 text-sm text-slate-400">{i.explanation}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
              <Panel title="Rekomendasi"><ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-300">{data.recommendations.map((r) => <li key={r}>{r}</li>)}</ul></Panel>
              <Panel title="Teks asli">
                {data.originalText ? (
                  <>
                    <p className="mb-2 text-xs text-slate-500">Disimpan dengan persetujuanmu. Password, OTP, dan nomor kartu telah disamarkan.</p>
                    <pre className="whitespace-pre-wrap break-words rounded-lg bg-ink-900 p-4 text-sm text-slate-300">{data.originalText}</pre>
                  </>
                ) : <p className="text-sm text-slate-400">Teks asli tidak disimpan. Hanya metadata hasil analisis yang tercatat.</p>}
              </Panel>
            </div>
          </div>
        </>
      )}
      <ConfirmDialog open={confirm} title="Hapus riwayat analisis?" message="Riwayat ini akan dihapus permanen." loading={deleting} onConfirm={remove} onClose={() => setConfirm(false)} />
    </div>
  );
}
