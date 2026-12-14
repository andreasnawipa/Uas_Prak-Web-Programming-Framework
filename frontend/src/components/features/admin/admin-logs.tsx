"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { useDebounce } from "@/hooks/use-debounce";
import { PageHeader, Panel } from "@/components/ui/panel";
import { Input, Select } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import { qs } from "@/lib/api-client";
import { formatDateTime } from "@/lib/utils";
import type { Paginated } from "@/types";

interface Row { id: string; action: string; targetType: string; targetId: string | null; details: Record<string, unknown> | null; ipAddress: string | null; createdAt: string; admin: { id: string; name: string; email: string } }
type Data = Paginated<Row> & { actions: string[] };

function summarize(d: Record<string, unknown> | null): string {
  if (!d) return "—";
  return Object.entries(d).map(([k, v]) => `${k}: ${String(v)}`).join(" · ");
}

export function AdminLogs() {
  const [q, setQ] = useState(""); const [action, setAction] = useState(""); const [page, setPage] = useState(1);
  const dq = useDebounce(q);
  const { data, error, loading, reload } = useApi<Data>(`/api/admin/logs${qs({ q: dq, action, page, pageSize: 15 })}`);
  return (
    <div>
      <PageHeader title="Activity Logs" description="Catatan tindakan administratif: siapa melakukan apa, dan kapan." />
      <Panel padded={false}>
        <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-2">
          <div className="relative"><Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" /><Input aria-label="Cari" placeholder="Cari admin atau objek" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} className="pl-9" /></div>
          <Select aria-label="Filter tindakan" value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }}><option value="">Semua tindakan</option>{data?.actions.map((a) => <option key={a} value={a}>{a}</option>)}</Select>
        </div>
        {error ? <ErrorState message={error} onRetry={reload} /> : loading && !data ? <TableSkeleton /> : !data || data.items.length === 0 ? <EmptyState title="Belum ada catatan" description="Tindakan admin seperti mengubah status laporan atau aturan akan tercatat di sini." /> : (
          <>
            <div className="overflow-x-auto"><table className="w-full min-w-[800px] text-left text-sm">
              <thead className="border-b border-line text-xs text-slate-400"><tr><th className="px-5 py-3 font-medium">Waktu</th><th className="px-3 py-3 font-medium">Pelaku</th><th className="px-3 py-3 font-medium">Tindakan</th><th className="px-3 py-3 font-medium">Objek</th><th className="px-3 py-3 font-medium">Rincian</th></tr></thead>
              <tbody className={loading ? "opacity-60" : ""}>{data.items.map((l) => (
                <tr key={l.id} className="border-b border-line/60 align-top">
                  <td className="whitespace-nowrap px-5 py-3 text-xs text-slate-400">{formatDateTime(l.createdAt)}</td>
                  <td className="px-3 py-3"><p className="text-slate-100">{l.admin.name}</p><p className="text-xs text-slate-500">{l.admin.email}</p></td>
                  <td className="px-3 py-3"><Badge tone="info">{l.action}</Badge></td>
                  <td className="px-3 py-3 text-xs text-slate-400">{l.targetType}{l.targetId ? <span className="block font-mono text-[11px] text-slate-600">{l.targetId}</span> : null}</td>
                  <td className="max-w-xs break-words px-3 py-3 text-xs text-slate-400">{summarize(l.details)}{l.ipAddress ? <span className="block text-[11px] text-slate-600">IP {l.ipAddress}</span> : null}</td>
                </tr>))}</tbody>
            </table></div>
            <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onPage={setPage} />
          </>
        )}
      </Panel>
    </div>
  );
}
