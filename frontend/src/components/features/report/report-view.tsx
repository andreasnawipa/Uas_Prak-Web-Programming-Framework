"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Paperclip, Send } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { useToast } from "@/components/ui/toast";
import { PageHeader, Panel } from "@/components/ui/panel";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { StatusBadge } from "@/components/ui/badge";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import { apiFetch, ApiClientError, qs } from "@/lib/api-client";
import { createReportSchema } from "@/lib/validation/report";
import { ALLOWED_EVIDENCE_MIME, MAX_EVIDENCE_BYTES, REPORT_DISCLAIMER, REPORT_STATUSES, REPORT_STATUS_LABEL, type ReportStatus } from "@/lib/constants";
import { formatBytes, formatDate } from "@/lib/utils";
import type { Paginated } from "@/types";

interface Category { id: string; name: string }
interface Row { id: string; title: string; status: ReportStatus; incidentDate: string; createdAt: string; evidenceName: string | null; category: Category }
type Errors = Partial<Record<"categoryId" | "title" | "description" | "incidentDate" | "evidence", string>>;

export function ReportView() {
  const toast = useToast();
  const cats = useApi<Category[]>("/api/categories");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const list = useApi<Paginated<Row>>(`/api/reports${qs({ status, page, pageSize: 8 })}`);

  const today = new Date().toISOString().slice(0, 10);
  const [values, setValues] = useState({ categoryId: "", title: "", description: "", incidentDate: today });
  const [file, setFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const set = (k: keyof typeof values) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setValues((v) => ({ ...v, [k]: e.target.value }));

  function pickFile(f: File | null) {
    if (f && !(ALLOWED_EVIDENCE_MIME as readonly string[]).includes(f.type)) { setErrors((e) => ({ ...e, evidence: "Gunakan file PNG, JPG, atau PDF." })); return; }
    if (f && f.size > MAX_EVIDENCE_BYTES) { setErrors((e) => ({ ...e, evidence: `Ukuran maksimal ${formatBytes(MAX_EVIDENCE_BYTES)}.` })); return; }
    setErrors((e) => ({ ...e, evidence: undefined }));
    setFile(f);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const parsed = createReportSchema.safeParse(values);
    if (!parsed.success) {
      const f = parsed.error.flatten().fieldErrors;
      setErrors({ categoryId: f.categoryId?.[0], title: f.title?.[0], description: f.description?.[0], incidentDate: f.incidentDate?.[0] });
      return;
    }
    setErrors({});
    const fd = new FormData();
    Object.entries(parsed.data).forEach(([k, v]) => fd.append(k, v));
    if (file) fd.append("evidence", file);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ reward: { xpAwarded: number } }>("/api/reports", { method: "POST", body: fd });
      toast.push("success", `Laporan terkirim dengan status Menunggu.${res.reward.xpAwarded ? ` +${res.reward.xpAwarded} XP` : ""}`);
      setValues({ categoryId: "", title: "", description: "", incidentDate: today });
      setFile(null);
      if (fileRef.current) fileRef.current.value = "";
      setPage(1);
      list.reload();
    } catch (err) {
      if (err instanceof ApiClientError) {
        const f = err.fieldErrors;
        setErrors({ categoryId: f.categoryId?.[0], title: f.title?.[0], description: f.description?.[0], incidentDate: f.incidentDate?.[0] });
        setFormError(err.message);
      } else setFormError("Gagal mengirim laporan.");
    } finally { setSubmitting(false); }
  }

  return (
    <div>
      <PageHeader title="Report Scam" description="Laporkan dugaan penipuan yang kamu alami atau temui." />
      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <Panel title="Buat laporan baru">
          <form onSubmit={submit} noValidate className="space-y-4">
            {formError && <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">{formError}</p>}
            <Field label="Kategori" htmlFor="categoryId" error={errors.categoryId}>
              <Select id="categoryId" value={values.categoryId} onChange={set("categoryId")}><option value="">Pilih kategori</option>{cats.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
            </Field>
            <Field label="Judul" htmlFor="title" error={errors.title}><Input id="title" maxLength={150} value={values.title} onChange={set("title")} placeholder="mis. SMS undian atas nama bank" /></Field>
            <Field label="Deskripsi kejadian" htmlFor="description" error={errors.description} hint="Ceritakan kronologi, modus, dan kerugian (bila ada). Jangan sertakan password atau OTP."><Textarea id="description" maxLength={4000} value={values.description} onChange={set("description")} className="min-h-[130px]" /></Field>
            <Field label="Tanggal kejadian" htmlFor="incidentDate" error={errors.incidentDate}><Input id="incidentDate" type="date" max={today} value={values.incidentDate} onChange={set("incidentDate")} /></Field>
            <Field label="Bukti (opsional)" htmlFor="evidence" error={errors.evidence} hint={`PNG, JPG, atau PDF, maksimal ${formatBytes(MAX_EVIDENCE_BYTES)}.`}>
              <input ref={fileRef} id="evidence" type="file" accept="image/png,image/jpeg,application/pdf" onChange={(e) => pickFile(e.target.files?.[0] ?? null)} className="block w-full text-sm text-slate-400 file:mr-3 file:rounded-lg file:border-0 file:bg-ink-700 file:px-3 file:py-2 file:text-sm file:text-slate-200 hover:file:bg-ink-600" />
              {file && <p className="mt-1 flex items-center gap-1 text-xs text-slate-400"><Paperclip className="h-3 w-3" />{file.name} ({formatBytes(file.size)})</p>}
            </Field>
            <p className="text-xs text-slate-500">{REPORT_DISCLAIMER}</p>
            <Button type="submit" loading={submitting}><Send className="h-4 w-4" />Kirim laporan</Button>
          </form>
        </Panel>

        <Panel title="Laporan saya" padded={false} actions={
          <Select aria-label="Filter status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="w-40 py-1.5 text-xs">
            <option value="">Semua status</option>{REPORT_STATUSES.map((s) => <option key={s} value={s}>{REPORT_STATUS_LABEL[s]}</option>)}
          </Select>
        }>
          {list.error ? <ErrorState message={list.error} onRetry={list.reload} /> : list.loading && !list.data ? <TableSkeleton rows={4} /> : !list.data || list.data.items.length === 0 ? (
            <EmptyState title={status ? "Tidak ada laporan dengan status ini" : "Belum ada laporan"} description="Laporan yang kamu kirim akan muncul di sini beserta statusnya." />
          ) : (
            <>
              <ul className="divide-y divide-line">
                {list.data.items.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                    <div className="min-w-0"><Link href={`/report/${r.id}`} className="block truncate text-sm font-medium text-slate-100 hover:text-signal">{r.title}</Link><p className="text-xs text-slate-500">{r.category.name} · kejadian {formatDate(r.incidentDate)}{r.evidenceName ? " · ada bukti" : ""}</p></div>
                    <StatusBadge status={r.status} />
                  </li>
                ))}
              </ul>
              <Pagination page={list.data.page} totalPages={list.data.totalPages} total={list.data.total} onPage={setPage} />
            </>
          )}
        </Panel>
      </div>
    </div>
  );
}
