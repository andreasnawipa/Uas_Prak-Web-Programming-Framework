"use client";

import { useState } from "react";
import { Plus, Search, Trash2 } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { useDebounce } from "@/hooks/use-debounce";
import { useToast } from "@/components/ui/toast";
import { PageHeader, Panel } from "@/components/ui/panel";
import { Field, Input, Select, Switch, Textarea } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { Badge, SeverityBadge } from "@/components/ui/badge";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import { apiFetch, ApiClientError, qs } from "@/lib/api-client";
import { INDICATOR_CATEGORIES, INDICATOR_CATEGORY_LABEL, RISK_LABEL, RISK_LEVELS, SEVERITY_DEFAULT_WEIGHT, type IndicatorCategory, type RuleType, type Severity } from "@/lib/constants";

interface Rule { id: string; name: string; category: IndicatorCategory; type: RuleType; pattern: string; severity: Severity; weight: number; explanation: string; isActive: boolean }
const EMPTY: Omit<Rule, "id"> = { name: "", category: "URGENCY", type: "KEYWORD", pattern: "", severity: "MEDIUM", weight: SEVERITY_DEFAULT_WEIGHT.MEDIUM, explanation: "", isActive: true };

export function AdminRules() {
  const toast = useToast();
  const [q, setQ] = useState(""); const [category, setCategory] = useState(""); const [active, setActive] = useState("");
  const dq = useDebounce(q);
  const { data, error, loading, reload } = useApi<Rule[]>(`/api/admin/rules${qs({ q: dq, category, active })}`);
  const [edit, setEdit] = useState<(Omit<Rule, "id"> & { id?: string }) | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [del, setDel] = useState<Rule | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function save() {
    if (!edit) return;
    setSaving(true); setErrors({}); setFormError(undefined);
    const { id, ...body } = edit;
    try {
      if (id) await apiFetch(`/api/admin/rules/${id}`, { method: "PATCH", json: body });
      else await apiFetch("/api/admin/rules", { method: "POST", json: body });
      toast.push("success", "Aturan disimpan."); setEdit(null); reload();
    } catch (e) {
      if (e instanceof ApiClientError) {
        setErrors(Object.fromEntries(Object.entries(e.fieldErrors).map(([k, v]) => [k, v[0]])));
        setFormError(e.status === 409 ? "Nama aturan sudah dipakai." : e.message);
      } else setFormError("Gagal menyimpan.");
    } finally { setSaving(false); }
  }

  async function toggle(r: Rule, v: boolean) {
    try { await apiFetch(`/api/admin/rules/${r.id}`, { method: "PATCH", json: { isActive: v } }); reload(); }
    catch (e) { toast.push("error", e instanceof ApiClientError ? e.message : "Gagal mengubah status."); }
  }

  async function remove() {
    if (!del) return;
    setDeleting(true);
    try { await apiFetch(`/api/admin/rules/${del.id}`, { method: "DELETE" }); toast.push("success", "Aturan dihapus."); setDel(null); reload(); }
    catch (e) { toast.push("error", e instanceof ApiClientError ? e.message : "Gagal menghapus."); }
    finally { setDeleting(false); }
  }

  return (
    <div>
      <PageHeader title="Detection Rules" description="Aturan heuristik Scam Scanner. Aturan aktif dipakai server saat menganalisis pesan." actions={<Button onClick={() => { setEdit({ ...EMPTY }); setErrors({}); setFormError(undefined); }}><Plus className="h-4 w-4" />Tambah aturan</Button>} />
      <Panel padded={false}>
        <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-3">
          <div className="relative"><Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" /><Input aria-label="Cari" placeholder="Cari aturan" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" /></div>
          <Select aria-label="Kategori" value={category} onChange={(e) => setCategory(e.target.value)}><option value="">Semua kategori</option>{INDICATOR_CATEGORIES.map((c) => <option key={c} value={c}>{INDICATOR_CATEGORY_LABEL[c]}</option>)}</Select>
          <Select aria-label="Status" value={active} onChange={(e) => setActive(e.target.value)}><option value="">Aktif &amp; nonaktif</option><option value="true">Aktif</option><option value="false">Nonaktif</option></Select>
        </div>
        {error ? <ErrorState message={error} onRetry={reload} /> : loading && !data ? <TableSkeleton /> : !data || data.length === 0 ? <EmptyState title="Tidak ada aturan" description="Tambahkan aturan baru atau ubah filter." /> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[780px] text-left text-sm">
            <thead className="border-b border-line text-xs text-slate-400"><tr><th className="px-5 py-3 font-medium">Aturan</th><th className="px-3 py-3 font-medium">Kategori</th><th className="px-3 py-3 font-medium">Severity</th><th className="px-3 py-3 font-medium">Bobot</th><th className="px-3 py-3 font-medium">Aktif</th><th className="px-5 py-3" /></tr></thead>
            <tbody className={loading ? "opacity-60" : ""}>{data.map((r) => (
              <tr key={r.id} className="border-b border-line/60 hover:bg-ink-700/40">
                <td className="px-5 py-3"><p className="font-medium text-slate-100">{r.name}</p><p className="line-clamp-1 max-w-md text-xs text-slate-500">{r.type === "REGEX" ? "Regex" : "Kata kunci"} · {r.explanation}</p></td>
                <td className="px-3 py-3"><Badge>{INDICATOR_CATEGORY_LABEL[r.category]}</Badge></td>
                <td className="px-3 py-3"><SeverityBadge severity={r.severity} /></td>
                <td className="px-3 py-3 text-slate-200">{r.weight}</td>
                <td className="px-3 py-3"><Switch checked={r.isActive} onChange={(v) => toggle(r, v)} label={`Aktifkan ${r.name}`} /></td>
                <td className="whitespace-nowrap px-5 py-3 text-right"><Button variant="secondary" size="sm" onClick={() => { setEdit(r); setErrors({}); setFormError(undefined); }}>Edit</Button><Button variant="ghost" size="sm" aria-label={`Hapus ${r.name}`} onClick={() => setDel(r)}><Trash2 className="h-4 w-4 text-rose-400" /></Button></td>
              </tr>))}</tbody>
          </table></div>
        )}
      </Panel>

      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? "Edit aturan" : "Tambah aturan"} size="lg">
        {edit && (
          <div className="space-y-4">
            {formError && <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">{formError}</p>}
            <Field label="Nama aturan" htmlFor="rname" error={errors.name}><Input id="rname" maxLength={120} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Kategori" htmlFor="rcat" error={errors.category}><Select id="rcat" value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value as IndicatorCategory })}>{INDICATOR_CATEGORIES.map((c) => <option key={c} value={c}>{INDICATOR_CATEGORY_LABEL[c]}</option>)}</Select></Field>
              <Field label="Severity" htmlFor="rsev"><Select id="rsev" value={edit.severity} onChange={(e) => setEdit({ ...edit, severity: e.target.value as Severity, weight: SEVERITY_DEFAULT_WEIGHT[e.target.value as Severity] })}>{RISK_LEVELS.map((s) => <option key={s} value={s}>{RISK_LABEL[s]}</option>)}</Select></Field>
              <Field label="Bobot (1–40)" htmlFor="rw" error={errors.weight}><Input id="rw" type="number" min={1} max={40} value={edit.weight} onChange={(e) => setEdit({ ...edit, weight: Number(e.target.value) })} /></Field>
            </div>
            <Field label="Tipe pola" htmlFor="rtype"><Select id="rtype" value={edit.type} onChange={(e) => setEdit({ ...edit, type: e.target.value as RuleType })}><option value="KEYWORD">Kata kunci (satu frasa per baris)</option><option value="REGEX">Ekspresi reguler</option></Select></Field>
            <Field label={edit.type === "KEYWORD" ? "Kata kunci" : "Regex (tanpa flag; selalu case-insensitive)"} htmlFor="rpat" error={errors.pattern} hint={edit.type === "KEYWORD" ? "Pencocokan tidak membedakan huruf besar/kecil. Minimal 3 karakter per frasa." : "Pola dengan kuantifier bersarang ditolak untuk mencegah analisis lambat."}>
              <Textarea id="rpat" value={edit.pattern} onChange={(e) => setEdit({ ...edit, pattern: e.target.value })} className="font-mono text-xs" />
            </Field>
            <Field label="Penjelasan untuk pengguna" htmlFor="rexp" error={errors.explanation}><Textarea id="rexp" maxLength={500} value={edit.explanation} onChange={(e) => setEdit({ ...edit, explanation: e.target.value })} className="min-h-[72px]" /></Field>
            <label className="flex items-center gap-3 text-sm text-slate-300"><Switch checked={edit.isActive} onChange={(v) => setEdit({ ...edit, isActive: v })} label="Aktif" />Aturan aktif</label>
            <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setEdit(null)}>Batal</Button><Button onClick={save} loading={saving}>Simpan</Button></div>
          </div>
        )}
      </Modal>
      <ConfirmDialog open={!!del} title="Hapus aturan?" message={`Aturan "${del?.name}" dihapus permanen. Riwayat scan lama tetap menyimpan salinan indikatornya.`} loading={deleting} onConfirm={remove} onClose={() => setDel(null)} />
    </div>
  );
}
