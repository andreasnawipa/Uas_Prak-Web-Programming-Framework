"use client";

import { useEffect, useState } from "react";
import { Download, Search, Plus, Trash2 } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { useDebounce } from "@/hooks/use-debounce";
import { useToast } from "@/components/ui/toast";
import { PageHeader, Panel } from "@/components/ui/panel";
import { Field, Input, Select, Textarea, Switch } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState, ErrorState, Skeleton, TableSkeleton } from "@/components/ui/states";
import { apiFetch, ApiClientError, qs } from "@/lib/api-client";
import { formatBytes, formatDate, formatDateTime, cn } from "@/lib/utils";
import { REPORT_STATUSES, REPORT_STATUS_LABEL, REPORT_DISCLAIMER, type ReportStatus } from "@/lib/constants";
import type { Paginated } from "@/types";

interface Row { id: string; title: string; status: ReportStatus; createdAt: string; incidentDate: string; evidenceName: string | null; category: { id: string; name: string }; user: { id: string; name: string; email: string } }
interface Detail extends Row { description: string; adminNote: string | null; reviewedAt: string | null; hasEvidence: boolean; evidenceSize: number | null; reviewer: { name: string } | null }
interface Cat { id: string; name: string; slug: string; description: string | null; isActive: boolean; _count: { reports: number; scenarios: number } }

function ReportsTab() {
  const toast = useToast();
  const [q, setQ] = useState(""); const [status, setStatus] = useState(""); const [category, setCategory] = useState(""); const [page, setPage] = useState(1);
  const dq = useDebounce(q);
  const cats = useApi<Cat[]>("/api/admin/categories");
  const { data, error, loading, reload } = useApi<Paginated<Row>>(`/api/admin/reports${qs({ q: dq, status, category, page, pageSize: 10 })}`);
  const [openId, setOpenId] = useState<string | null>(null);
  const detail = useApi<Detail>(openId ? `/api/admin/reports/${openId}` : null);
  const [newStatus, setNewStatus] = useState<ReportStatus>("PENDING");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (detail.data) { setNewStatus(detail.data.status); setNote(detail.data.adminNote ?? ""); } }, [detail.data]);

  async function save() {
    if (!openId) return;
    setSaving(true);
    try {
      await apiFetch(`/api/admin/reports/${openId}`, { method: "PATCH", json: { status: newStatus, adminNote: note } });
      toast.push("success", "Laporan diperbarui."); setOpenId(null); reload();
    } catch (e) { toast.push("error", e instanceof ApiClientError ? e.message : "Gagal menyimpan."); }
    finally { setSaving(false); }
  }

  return (
    <>
      <Panel padded={false}>
        <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-3">
          <div className="relative"><Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" /><Input aria-label="Cari" placeholder="Cari judul atau pelapor" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} className="pl-9" /></div>
          <Select aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="">Semua status</option>{REPORT_STATUSES.map((s) => <option key={s} value={s}>{REPORT_STATUS_LABEL[s]}</option>)}</Select>
          <Select aria-label="Kategori" value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }}><option value="">Semua kategori</option>{cats.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
        </div>
        {error ? <ErrorState message={error} onRetry={reload} /> : loading && !data ? <TableSkeleton /> : !data || data.items.length === 0 ? <EmptyState title="Tidak ada laporan" description="Ubah filter atau tunggu laporan baru." /> : (
          <>
            <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-line text-xs text-slate-400"><tr><th className="px-5 py-3 font-medium">Laporan</th><th className="px-3 py-3 font-medium">Pelapor</th><th className="px-3 py-3 font-medium">Status</th><th className="px-3 py-3 font-medium">Dikirim</th><th className="px-5 py-3" /></tr></thead>
              <tbody className={loading ? "opacity-60" : ""}>{data.items.map((r) => (
                <tr key={r.id} className="border-b border-line/60 hover:bg-ink-700/40">
                  <td className="px-5 py-3"><p className="font-medium text-slate-100">{r.title}</p><p className="text-xs text-slate-500">{r.category.name}{r.evidenceName ? " · ada bukti" : ""}</p></td>
                  <td className="px-3 py-3 text-xs text-slate-400">{r.user.name}<br />{r.user.email}</td>
                  <td className="px-3 py-3"><StatusBadge status={r.status} /></td>
                  <td className="whitespace-nowrap px-3 py-3 text-xs text-slate-400">{formatDateTime(r.createdAt)}</td>
                  <td className="px-5 py-3 text-right"><Button variant="secondary" size="sm" onClick={() => setOpenId(r.id)}>Tinjau</Button></td>
                </tr>))}</tbody>
            </table></div>
            <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onPage={setPage} />
          </>
        )}
      </Panel>

      <Modal open={!!openId} onClose={() => setOpenId(null)} title="Tinjau laporan" size="lg">
        {detail.error ? <ErrorState message={detail.error} onRetry={detail.reload} /> : !detail.data ? <Skeleton className="h-40" /> : (
          <div className="space-y-4">
            <div><p className="font-medium text-white">{detail.data.title}</p><p className="mt-0.5 text-xs text-slate-500">{detail.data.user.name} ({detail.data.user.email}) · {detail.data.category.name} · kejadian {formatDate(detail.data.incidentDate)}</p></div>
            <p className="whitespace-pre-wrap break-words rounded-lg bg-ink-900 p-4 text-sm text-slate-300">{detail.data.description}</p>
            {detail.data.hasEvidence && <a href={`/api/reports/${detail.data.id}/evidence`} className="inline-flex items-center gap-2 text-sm text-signal hover:underline"><Download className="h-4 w-4" />{detail.data.evidenceName}{detail.data.evidenceSize ? ` (${formatBytes(detail.data.evidenceSize)})` : ""}</a>}
            <Field label="Status" htmlFor="rstatus"><Select id="rstatus" value={newStatus} onChange={(e) => setNewStatus(e.target.value as ReportStatus)}>{REPORT_STATUSES.map((s) => <option key={s} value={s}>{REPORT_STATUS_LABEL[s]}</option>)}</Select></Field>
            <Field label="Catatan admin" htmlFor="note" hint="Terlihat oleh pelapor."><Textarea id="note" maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
            <p className="text-xs text-slate-500">{REPORT_DISCLAIMER}{detail.data.reviewer && ` Terakhir ditinjau oleh ${detail.data.reviewer.name}.`}</p>
            <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setOpenId(null)}>Batal</Button><Button onClick={save} loading={saving}>Simpan</Button></div>
          </div>
        )}
      </Modal>
    </>
  );
}

function CategoriesTab() {
  const toast = useToast();
  const { data, error, loading, reload } = useApi<Cat[]>("/api/admin/categories");
  const [edit, setEdit] = useState<Partial<Cat> | null>(null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string>();
  const [del, setDel] = useState<Cat | null>(null);

  async function save() {
    if (!edit) return;
    setSaving(true); setErr(undefined);
    try {
      const body = { name: edit.name ?? "", description: edit.description ?? "", isActive: edit.isActive ?? true };
      if (edit.id) await apiFetch(`/api/admin/categories/${edit.id}`, { method: "PATCH", json: body });
      else await apiFetch("/api/admin/categories", { method: "POST", json: body });
      toast.push("success", "Kategori disimpan."); setEdit(null); reload();
    } catch (e) { setErr(e instanceof ApiClientError ? (e.fieldErrors.name?.[0] ?? e.message) : "Gagal menyimpan."); }
    finally { setSaving(false); }
  }
  async function toggle(c: Cat, v: boolean) {
    try { await apiFetch(`/api/admin/categories/${c.id}`, { method: "PATCH", json: { isActive: v } }); reload(); }
    catch (e) { toast.push("error", e instanceof ApiClientError ? e.message : "Gagal mengubah."); }
  }
  async function remove() {
    if (!del) return;
    try { await apiFetch(`/api/admin/categories/${del.id}`, { method: "DELETE" }); toast.push("success", "Kategori dihapus."); setDel(null); reload(); }
    catch (e) { toast.push("error", e instanceof ApiClientError ? e.message : "Gagal menghapus."); setDel(null); }
  }

  return (
    <>
      <Panel padded={false} title="Kategori penipuan" description="Dipakai oleh laporan dan skenario challenge." actions={<Button size="sm" onClick={() => { setEdit({ isActive: true }); setErr(undefined); }}><Plus className="h-4 w-4" />Tambah</Button>}>
        {error ? <ErrorState message={error} onRetry={reload} /> : loading && !data ? <TableSkeleton rows={4} /> : !data || data.length === 0 ? <EmptyState title="Belum ada kategori" /> : (
          <ul className="divide-y divide-line">{data.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
              <div className="min-w-0 flex-1"><p className="text-sm font-medium text-slate-100">{c.name}</p><p className="text-xs text-slate-500">{c._count.reports} laporan · {c._count.scenarios} skenario{c.description ? ` · ${c.description}` : ""}</p></div>
              <Switch checked={c.isActive} onChange={(v) => toggle(c, v)} label={`Aktifkan ${c.name}`} />
              <Button variant="secondary" size="sm" onClick={() => { setEdit(c); setErr(undefined); }}>Edit</Button>
              <Button variant="ghost" size="sm" aria-label={`Hapus ${c.name}`} onClick={() => setDel(c)}><Trash2 className="h-4 w-4 text-rose-400" /></Button>
            </li>))}</ul>
        )}
      </Panel>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? "Edit kategori" : "Tambah kategori"}>
        {edit && (<div className="space-y-4">
          <Field label="Nama" htmlFor="cname" error={err}><Input id="cname" maxLength={100} value={edit.name ?? ""} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
          <Field label="Deskripsi" htmlFor="cdesc"><Input id="cdesc" maxLength={300} value={edit.description ?? ""} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></Field>
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setEdit(null)}>Batal</Button><Button onClick={save} loading={saving}>Simpan</Button></div>
        </div>)}
      </Modal>
      <ConfirmDialog open={!!del} title="Hapus kategori?" message={`Kategori "${del?.name}" akan dihapus. Kategori yang masih dipakai laporan atau skenario tidak dapat dihapus; nonaktifkan saja.`} onConfirm={remove} onClose={() => setDel(null)} />
    </>
  );
}

export function AdminReports() {
  const [tab, setTab] = useState<"reports" | "categories">("reports");
  return (
    <div>
      <PageHeader title="Report Management" description="Tinjau laporan pengguna, ubah status, dan kelola kategori." />
      <div className="mb-5 flex gap-1 border-b border-line" role="tablist">
        {([["reports", "Laporan"], ["categories", "Kategori"]] as const).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cn("-mb-px border-b-2 px-4 py-2 text-sm", tab === k ? "border-signal font-medium text-white" : "border-transparent text-slate-400 hover:text-slate-200")}>{l}</button>
        ))}
      </div>
      {tab === "reports" ? <ReportsTab /> : <CategoriesTab />}
    </div>
  );
}
