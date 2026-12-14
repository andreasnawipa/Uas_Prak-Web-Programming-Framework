"use client";

import { useState } from "react";
import { CheckCircle2, Plus, Trash2 } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { useToast } from "@/components/ui/toast";
import { PageHeader, Panel } from "@/components/ui/panel";
import { Field, Input, Select, Switch, Textarea } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { Badge, DifficultyBadge } from "@/components/ui/badge";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { DIFFICULTIES, DIFFICULTY_LABEL, type Difficulty } from "@/lib/constants";

interface Opt { id?: string; text: string; isCorrect: boolean; feedback?: string | null }
interface Scenario { id: string; title: string; description: string; categoryId: string; difficulty: Difficulty; explanation: string; isActive: boolean; category: { id: string; name: string }; options: Opt[]; _count: { attempts: number } }
interface Cat { id: string; name: string; isActive: boolean }
type Form = { id?: string; title: string; description: string; categoryId: string; difficulty: Difficulty; explanation: string; isActive: boolean; options: Opt[] };

const blank = (categoryId: string): Form => ({ title: "", description: "", categoryId, difficulty: "EASY", explanation: "", isActive: true, options: [{ text: "", isCorrect: true, feedback: "" }, { text: "", isCorrect: false, feedback: "" }, { text: "", isCorrect: false, feedback: "" }] });

export function AdminChallenges() {
  const toast = useToast();
  const list = useApi<Scenario[]>("/api/admin/challenges");
  const cats = useApi<Cat[]>("/api/admin/categories");
  const [form, setForm] = useState<Form | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [del, setDel] = useState<Scenario | null>(null);
  const [deleting, setDeleting] = useState(false);

  const setOpt = (i: number, patch: Partial<Opt>) => form && setForm({ ...form, options: form.options.map((o, idx) => idx === i ? { ...o, ...patch } : o) });
  const markCorrect = (i: number) => form && setForm({ ...form, options: form.options.map((o, idx) => ({ ...o, isCorrect: idx === i })) });

  async function save() {
    if (!form) return;
    setSaving(true); setErrors({}); setFormError(undefined);
    const { id, ...body } = form;
    const payload = { ...body, options: body.options.map((o) => ({ id: o.id, text: o.text, isCorrect: o.isCorrect, feedback: o.feedback || undefined })) };
    try {
      if (id) await apiFetch(`/api/admin/challenges/${id}`, { method: "PUT", json: payload });
      else await apiFetch("/api/admin/challenges", { method: "POST", json: payload });
      toast.push("success", "Skenario disimpan."); setForm(null); list.reload();
    } catch (e) {
      if (e instanceof ApiClientError) { setErrors(Object.fromEntries(Object.entries(e.fieldErrors).map(([k, v]) => [k, v[0]]))); setFormError(e.message); }
      else setFormError("Gagal menyimpan.");
    } finally { setSaving(false); }
  }

  async function remove() {
    if (!del) return;
    setDeleting(true);
    try { await apiFetch(`/api/admin/challenges/${del.id}`, { method: "DELETE" }); toast.push("success", "Skenario dihapus."); setDel(null); list.reload(); }
    catch (e) { toast.push("error", e instanceof ApiClientError ? e.message : "Gagal menghapus."); }
    finally { setDeleting(false); }
  }

  async function toggleActive(s: Scenario, v: boolean) {
    try {
      await apiFetch(`/api/admin/challenges/${s.id}`, { method: "PUT", json: { title: s.title, description: s.description, categoryId: s.categoryId, difficulty: s.difficulty, explanation: s.explanation, isActive: v, options: s.options.map((o) => ({ id: o.id, text: o.text, isCorrect: o.isCorrect, feedback: o.feedback || undefined })) } });
      list.reload();
    } catch (e) { toast.push("error", e instanceof ApiClientError ? e.message : "Gagal mengubah status."); }
  }

  const firstCat = cats.data?.[0]?.id ?? "";

  return (
    <div>
      <PageHeader title="Challenge Management" description="Kelola skenario edukasi fiktif, pilihan jawaban, jawaban benar, dan penjelasannya." actions={<Button disabled={!firstCat} onClick={() => { setForm(blank(firstCat)); setErrors({}); setFormError(undefined); }}><Plus className="h-4 w-4" />Tambah skenario</Button>} />
      <Panel padded={false}>
        {list.error ? <ErrorState message={list.error} onRetry={list.reload} /> : list.loading && !list.data ? <TableSkeleton /> : !list.data || list.data.length === 0 ? <EmptyState title="Belum ada skenario" description="Tambahkan skenario pertama, atau jalankan seed database." /> : (
          <ul className="divide-y divide-line">{list.data.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2"><p className="font-medium text-slate-100">{s.title}</p><Badge>{s.category.name}</Badge><DifficultyBadge difficulty={s.difficulty} /></div>
                <p className="mt-1 line-clamp-1 text-xs text-slate-500">{s.options.length} pilihan · {s._count.attempts} jawaban masuk</p>
              </div>
              <Switch checked={s.isActive} onChange={(v) => toggleActive(s, v)} label={`Aktifkan ${s.title}`} />
              <Button variant="secondary" size="sm" onClick={() => { setForm({ id: s.id, title: s.title, description: s.description, categoryId: s.categoryId, difficulty: s.difficulty, explanation: s.explanation, isActive: s.isActive, options: s.options.map((o) => ({ ...o })) }); setErrors({}); setFormError(undefined); }}>Edit</Button>
              <Button variant="ghost" size="sm" aria-label={`Hapus ${s.title}`} onClick={() => setDel(s)}><Trash2 className="h-4 w-4 text-rose-400" /></Button>
            </li>))}</ul>
        )}
      </Panel>

      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? "Edit skenario" : "Tambah skenario"} size="lg">
        {form && (
          <div className="space-y-4">
            {formError && <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">{formError}</p>}
            <Field label="Judul" htmlFor="stitle" error={errors.title}><Input id="stitle" maxLength={150} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
            <Field label="Deskripsi skenario" htmlFor="sdesc" error={errors.description}><Textarea id="sdesc" maxLength={3000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Kategori" htmlFor="scat" error={errors.categoryId}><Select id="scat" value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>{cats.data?.map((c) => <option key={c.id} value={c.id}>{c.name}{c.isActive ? "" : " (nonaktif)"}</option>)}</Select></Field>
              <Field label="Kesulitan" htmlFor="sdiff"><Select id="sdiff" value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value as Difficulty })}>{DIFFICULTIES.map((d) => <option key={d} value={d}>{DIFFICULTY_LABEL[d]}</option>)}</Select></Field>
            </div>
            <fieldset className="space-y-3">
              <legend className="text-sm font-medium text-slate-200">Pilihan jawaban <span className="font-normal text-slate-500">(pilih satu yang benar)</span></legend>
              {errors.options && <p role="alert" className="text-xs text-rose-400">{errors.options}</p>}
              {form.options.map((o, i) => (
                <div key={i} className="rounded-lg border border-line bg-ink-900/50 p-3">
                  <div className="flex items-start gap-3">
                    <button type="button" onClick={() => markCorrect(i)} aria-pressed={o.isCorrect} aria-label={`Tandai pilihan ${i + 1} sebagai benar`} className={o.isCorrect ? "mt-2 text-emerald-400" : "mt-2 text-slate-600 hover:text-slate-400"}><CheckCircle2 className="h-5 w-5" /></button>
                    <div className="flex-1 space-y-2">
                      <Input aria-label={`Teks pilihan ${i + 1}`} maxLength={500} value={o.text} onChange={(e) => setOpt(i, { text: e.target.value })} placeholder={`Pilihan ${i + 1}`} />
                      <Input aria-label={`Umpan balik pilihan ${i + 1}`} maxLength={500} value={o.feedback ?? ""} onChange={(e) => setOpt(i, { feedback: e.target.value })} placeholder="Umpan balik bila dipilih (opsional)" className="text-xs" />
                    </div>
                    <Button variant="ghost" size="sm" aria-label={`Hapus pilihan ${i + 1}`} disabled={form.options.length <= 2} onClick={() => setForm({ ...form, options: form.options.filter((_, idx) => idx !== i) })}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </div>
              ))}
              {form.options.length < 6 && <Button variant="secondary" size="sm" onClick={() => setForm({ ...form, options: [...form.options, { text: "", isCorrect: false, feedback: "" }] })}><Plus className="h-4 w-4" />Tambah pilihan</Button>}
            </fieldset>
            <Field label="Penjelasan jawaban benar" htmlFor="sexp" error={errors.explanation}><Textarea id="sexp" maxLength={2000} value={form.explanation} onChange={(e) => setForm({ ...form, explanation: e.target.value })} /></Field>
            <label className="flex items-center gap-3 text-sm text-slate-300"><Switch checked={form.isActive} onChange={(v) => setForm({ ...form, isActive: v })} label="Aktif" />Skenario aktif</label>
            <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setForm(null)}>Batal</Button><Button onClick={save} loading={saving}>Simpan</Button></div>
          </div>
        )}
      </Modal>
      <ConfirmDialog open={!!del} title="Hapus skenario?" message={`Skenario "${del?.title}" beserta riwayat pengerjaannya dihapus permanen. Untuk menyembunyikan sementara, nonaktifkan saja.`} loading={deleting} onConfirm={remove} onClose={() => setDel(null)} />
    </div>
  );
}
