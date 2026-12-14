"use client";

import Link from "next/link";
import { ArrowLeft, Download } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { PageHeader, Panel } from "@/components/ui/panel";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { ErrorState, Skeleton } from "@/components/ui/states";
import { formatBytes, formatDate, formatDateTime } from "@/lib/utils";
import { REPORT_DISCLAIMER, type ReportStatus } from "@/lib/constants";

interface Detail {
  id: string; title: string; description: string; status: ReportStatus; incidentDate: string; createdAt: string; reviewedAt: string | null;
  adminNote: string | null; hasEvidence: boolean; evidenceName: string | null; evidenceMime: string | null; evidenceSize: number | null; category: { name: string };
}

export function ReportDetailView({ id }: { id: string }) {
  const { data, error, loading, reload } = useApi<Detail>(`/api/reports/${id}`);
  return (
    <div>
      <Link href="/report" className="mb-4 inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white"><ArrowLeft className="h-4 w-4" />Kembali ke laporan</Link>
      {error ? <Panel><ErrorState message={error} onRetry={reload} /></Panel> : loading || !data ? <div className="space-y-4"><Skeleton className="h-10 w-72" /><Skeleton className="h-48" /></div> : (
        <>
          <PageHeader title={data.title} description={`Dikirim ${formatDateTime(data.createdAt)}`} actions={<StatusBadge status={data.status} />} />
          <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
            <div className="space-y-6">
              <Panel title="Deskripsi"><p className="whitespace-pre-wrap break-words text-sm text-slate-300">{data.description}</p></Panel>
              <Panel title="Catatan admin">
                {data.adminNote ? <p className="whitespace-pre-wrap break-words text-sm text-slate-300">{data.adminNote}</p> : <p className="text-sm text-slate-500">Belum ada catatan dari admin.</p>}
                {data.reviewedAt && <p className="mt-2 text-xs text-slate-500">Terakhir ditinjau {formatDateTime(data.reviewedAt)}</p>}
              </Panel>
            </div>
            <div className="space-y-6">
              <Panel title="Informasi">
                <dl className="space-y-2 text-sm">
                  <div className="flex justify-between gap-3"><dt className="text-slate-400">Kategori</dt><dd><Badge>{data.category.name}</Badge></dd></div>
                  <div className="flex justify-between gap-3"><dt className="text-slate-400">Tanggal kejadian</dt><dd className="text-slate-100">{formatDate(data.incidentDate)}</dd></div>
                </dl>
              </Panel>
              <Panel title="Bukti">
                {data.hasEvidence ? (
                  <a href={`/api/reports/${data.id}/evidence`} className="flex items-center gap-2 text-sm text-signal hover:underline"><Download className="h-4 w-4" />{data.evidenceName}{data.evidenceSize ? ` (${formatBytes(data.evidenceSize)})` : ""}</a>
                ) : <p className="text-sm text-slate-500">Tidak ada bukti dilampirkan.</p>}
              </Panel>
              <p className="text-xs text-slate-500">{REPORT_DISCLAIMER}</p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
