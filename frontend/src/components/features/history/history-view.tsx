"use client";

import { useState } from "react";
import Link from "next/link";
import { Trash2, Search } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { useDebounce } from "@/hooks/use-debounce";
import { useToast } from "@/components/ui/toast";
import { PageHeader, Panel } from "@/components/ui/panel";
import { Input, Select } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { RiskBadge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ui/modal";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import { apiFetch, ApiClientError, qs } from "@/lib/api-client";
import { formatDateTime } from "@/lib/utils";
import { type IndicatorCategory, type RiskLevel } from "@/lib/constants";
import type { Paginated } from "@/types";

interface Row { id: string; title: string | null; riskScore: number; riskLevel: RiskLevel; indicatorCount: number; textLength: number; rawTextConsent: boolean; createdAt: string; indicators: { name: string; category: IndicatorCategory }[] }

export function HistoryView() {
  const toast = useToast();
  const [q, setQ] = useState("");
  const [risk, setRisk] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const dq = useDebounce(q);
  const [toDelete, setToDelete] = useState<Row | null>(null);
  const [deleting, setDeleting] = useState(false);

  const { data, error, loading, reload } = useApi<Paginated<Row>>(`/api/scan/history${qs({ q: dq, risk, from, to, sort, page, pageSize: 10 })}`);
  const filtered = !!(dq || risk || from || to);
  const upd = (fn: () => void) => { fn(); setPage(1); };

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/scan/history/${toDelete.id}`, { method: "DELETE" });
      toast.push("success", "Riwayat dihapus.");
      setToDelete(null);
      if (data && data.items.length === 1 && page > 1) setPage(page - 1); else reload();
    } catch (e) {
      toast.push("error", e instanceof ApiClientError ? e.message : "Gagal menghapus.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div>
      <PageHeader title="Scan History" description="Hasil analisis yang kamu simpan. Teks asli hanya ada bila kamu menyetujuinya saat menyimpan." />
      <Panel padded={false}>
        <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1fr]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <Input aria-label="Cari" placeholder="Cari judul atau indikator" value={q} onChange={(e) => upd(() => setQ(e.target.value))} className="pl-9" />
          </div>
          <Select aria-label="Filter risiko" value={risk} onChange={(e) => upd(() => setRisk(e.target.value))}>
            <option value="">Semua risiko</option><option value="HIGH">Tinggi</option><option value="MEDIUM">Sedang</option><option value="LOW">Rendah</option>
          </Select>
          <Input aria-label="Dari tanggal" type="date" value={from} onChange={(e) => upd(() => setFrom(e.target.value))} />
          <Input aria-label="Sampai tanggal" type="date" value={to} onChange={(e) => upd(() => setTo(e.target.value))} />
          <Select aria-label="Urutkan" value={sort} onChange={(e) => upd(() => setSort(e.target.value))}>
            <option value="newest">Terbaru</option><option value="oldest">Terlama</option><option value="score_desc">Skor tertinggi</option><option value="score_asc">Skor terendah</option>
          </Select>
        </div>

        {error ? <ErrorState message={error} onRetry={reload} /> : loading && !data ? <TableSkeleton /> : !data || data.items.length === 0 ? (
          <EmptyState title={filtered ? "Tidak ada hasil yang cocok" : "Belum ada riwayat"} description={filtered ? "Ubah atau hapus filter untuk melihat lebih banyak." : "Simpan hasil dari Scam Scanner agar muncul di sini."} action={!filtered && <Link href="/scanner" className="text-sm font-medium text-signal hover:underline">Buka Scam Scanner</Link>} />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="border-b border-line text-xs text-slate-400"><tr><th className="px-5 py-3 font-medium">Analisis</th><th className="px-3 py-3 font-medium">Skor</th><th className="px-3 py-3 font-medium">Risiko</th><th className="px-3 py-3 font-medium">Indikator utama</th><th className="px-3 py-3 font-medium">Waktu</th><th className="px-5 py-3" /></tr></thead>
                <tbody className={loading ? "opacity-60" : ""}>
                  {data.items.map((r) => (
                    <tr key={r.id} className="border-b border-line/60 hover:bg-ink-700/40">
                      <td className="px-5 py-3"><Link href={`/history/${r.id}`} className="font-medium text-slate-100 hover:text-signal">{r.title || "Analisis pesan"}</Link><p className="text-xs text-slate-500">{r.textLength} karakter{r.rawTextConsent ? " · teks tersimpan" : ""}</p></td>
                      <td className="px-3 py-3 font-semibold text-white">{r.riskScore}</td>
                      <td className="px-3 py-3"><RiskBadge level={r.riskLevel} /></td>
                      <td className="max-w-[260px] px-3 py-3 text-xs text-slate-400">{r.indicators.length ? r.indicators.map((i) => i.name).join(", ") + (r.indicatorCount > r.indicators.length ? ` +${r.indicatorCount - r.indicators.length}` : "") : "—"}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-xs text-slate-400">{formatDateTime(r.createdAt)}</td>
                      <td className="px-5 py-3 text-right"><Button variant="ghost" size="sm" aria-label={`Hapus ${r.title || "analisis"}`} onClick={() => setToDelete(r)}><Trash2 className="h-4 w-4 text-rose-400" /></Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onPage={setPage} />
          </>
        )}
      </Panel>
      <ConfirmDialog open={!!toDelete} title="Hapus riwayat analisis?" message="Riwayat ini beserta indikatornya (dan teks asli bila tersimpan) akan dihapus permanen." loading={deleting} onConfirm={confirmDelete} onClose={() => setToDelete(null)} />
    </div>
  );
}
