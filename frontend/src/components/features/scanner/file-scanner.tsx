"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { FileUp, Loader2, RotateCcw, Save, ShieldAlert, ShieldCheck, ShieldQuestion } from "lucide-react";
import { Panel } from "@/components/ui/panel";
import { Button } from "@/components/ui/button";
import { Badge, SeverityBadge } from "@/components/ui/badge";
import { RiskMeter } from "@/components/ui/risk-meter";
import { EmptyState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { VERDICT_LABEL, type FileAssessment, type Verdict } from "@/types/analysis";
import { extractFile } from "@/lib/file-scan/extract";
import { FileScanError, MAX_SCAN_FILE_BYTES, type Extraction } from "@/lib/file-scan/types";
import { INDICATOR_CATEGORY_LABEL, MAX_SCAN_TEXT_LENGTH, SCAN_DISCLAIMER } from "@/lib/constants";
import { cn } from "@/lib/utils";

const ACCEPT = ".pdf,.docx,.docm,.png,.jpg,.jpeg,.webp,.bmp,.gif";

const VERDICT_STYLE: Record<Verdict, { box: string; Icon: typeof ShieldCheck }> = {
  DANGEROUS: { box: "border-rose-500/50 bg-rose-500/10 text-rose-100", Icon: ShieldAlert },
  SUSPICIOUS: { box: "border-amber-500/50 bg-amber-500/10 text-amber-100", Icon: ShieldAlert },
  NO_INDICATOR: { box: "border-emerald-500/50 bg-emerald-500/10 text-emerald-100", Icon: ShieldCheck },
  UNVERIFIABLE: { box: "border-line bg-ink-700 text-slate-100", Icon: ShieldQuestion },
};

const VERDICT_NOTE: Record<Verdict, string> = {
  DANGEROUS: "Jangan ikuti instruksi, klik tautan, atau kirim uang/data berdasarkan file ini.",
  SUSPICIOUS: "Ada beberapa tanda bahaya. Pastikan dulu pengirimnya lewat kanal resmi.",
  NO_INDICATOR: "Tidak ada aturan penipuan (Bahasa Indonesia) yang cocok pada bagian yang diperiksa. Ini bukan jaminan 100% aman.",
  UNVERIFIABLE: "Isi file tidak terbaca seluruhnya atau bukan berbahasa/beraksara yang didukung, sehingga tidak bisa dinyatakan aman.",
};

interface Done { fileName: string; extraction: Extraction; assessment: FileAssessment }

export function FileScanner() {
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const [dragging, setDragging] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const busy = progress !== null;

  async function scan(file: File) {
    if (busy) return;
    setError(null); setDone(null); setSavedId(null); setProgress("Memulai…");
    try {
      const extraction = await extractFile(file, setProgress);
      setProgress("Menganalisis…");
      // File tidak diunggah; hanya teks, tautan, dan temuan strukturnya yang dikirim.
      const assessment = await apiFetch<FileAssessment>("/api/scan/file", {
        method: "POST",
        json: { text: extraction.text, links: extraction.links.slice(0, 500), findings: extraction.findings.slice(0, 50), complete: extraction.complete },
      });
      setDone({ fileName: file.name, extraction, assessment });
    } catch (e) {
      setError(e instanceof FileScanError || e instanceof ApiClientError ? e.message : "File tidak bisa diperiksa. Pastikan file tidak rusak, lalu coba lagi.");
    } finally {
      setProgress(null);
    }
  }

  function reset() {
    setDone(null); setError(null); setSavedId(null);
    if (input.current) input.current.value = "";
  }

  async function save(d: Done) {
    setSaving(true);
    try {
      const res = await apiFetch<{ id: string; reward: { xpAwarded: number } }>("/api/scan", {
        method: "POST",
        json: {
          title: `File: ${d.fileName}`.slice(0, 120),
          text: d.extraction.text.slice(0, MAX_SCAN_TEXT_LENGTH),
          saveRawText: false,
        },
      });
      setSavedId(res.id);
      toast.push("success", res.reward.xpAwarded > 0 ? `Hasil tersimpan. +${res.reward.xpAwarded} XP` : "Hasil tersimpan.");
    } catch (e) {
      toast.push("error", e instanceof ApiClientError ? e.message : "Gagal menyimpan hasil.");
    } finally {
      setSaving(false);
    }
  }

  const a = done?.assessment;
  const style = a ? VERDICT_STYLE[a.verdict] : null;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
      <div>
        <Panel title="File yang diperiksa" description="File dibaca di perangkatmu dan tidak diunggah. Teks yang terbaca dikirim untuk dianalisis.">
          <label
            htmlFor="scan-file"
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files[0]; if (f) void scan(f); }}
            className={cn("flex cursor-pointer flex-col items-center rounded-lg border border-dashed px-4 py-10 text-center transition-colors focus-within:border-signal", dragging ? "border-signal bg-signal/10" : "border-line hover:border-slate-500", busy && "pointer-events-none opacity-60")}
          >
            <FileUp className="h-8 w-8 text-signal" aria-hidden />
            <span className="mt-3 text-sm font-medium text-white">Pilih file atau tarik ke sini</span>
            <span className="mt-1 text-xs text-slate-500">PDF, Word (.docx), PNG, JPG, WEBP · maksimal {MAX_SCAN_FILE_BYTES / 1024 / 1024} MB</span>
            <input ref={input} id="scan-file" type="file" accept={ACCEPT} disabled={busy} className="sr-only"
              onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void scan(f); }} />
          </label>
          {busy && <p className="mt-4 flex items-center gap-2 text-sm text-slate-300" role="status"><Loader2 className="h-4 w-4 animate-spin" aria-hidden />{progress}</p>}
          {error && <p role="alert" className="mt-4 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">{error}</p>}
          {(done || error) && <Button variant="secondary" className="mt-4" onClick={reset}><RotateCcw className="h-4 w-4" />Reset</Button>}
        </Panel>
      </div>

      <div aria-live="polite">
        {!done || !a || !style ? (
          <Panel><EmptyState title="Belum ada hasil" description="Pilih file yang membuatmu ragu untuk diperiksa." /></Panel>
        ) : (
          <div className="space-y-5">
            <Panel>
              <div className={cn("flex items-start gap-3 rounded-lg border px-4 py-3", style.box)} data-verdict={a.verdict}>
                <style.Icon className="mt-0.5 h-6 w-6 shrink-0" aria-hidden />
                <div className="min-w-0">
                  <p className="font-semibold">{VERDICT_LABEL[a.verdict]}</p>
                  <p className="mt-1 text-sm opacity-90">{VERDICT_NOTE[a.verdict]}</p>
                </div>
              </div>
              <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row">
                {a.verdict !== "UNVERIFIABLE" && <RiskMeter score={a.score} level={a.level} />}
                <div className="min-w-0 flex-1 text-sm text-slate-300">
                  <p className="break-all font-medium text-white">{done.fileName}</p>
                  <p className="mt-1">{done.extraction.pages ? `${done.extraction.pages} halaman · ` : ""}{done.extraction.text.length.toLocaleString("id-ID")} karakter terbaca{done.extraction.usedOcr ? " · OCR" : ""}</p>
                  <p className="mt-1">{a.textResult.indicators.length} indikator teks · {a.findings.length} temuan file · {a.links.length} tautan</p>
                </div>
              </div>
              {done.extraction.limitations.length > 0 && (
                <ul className="mt-4 list-disc space-y-1 rounded-lg bg-ink-900 py-2 pl-7 pr-3 text-xs text-amber-200">
                  {done.extraction.limitations.map((l) => <li key={l}>{l}</li>)}
                </ul>
              )}
              <p className="mt-3 text-xs text-slate-500">{SCAN_DISCLAIMER} Pemeriksaan ini bukan antivirus.</p>
            </Panel>

            {(a.findings.length > 0 || a.textResult.indicators.length > 0) && (
              <Panel title="Tanda bahaya yang ditemukan" padded={false}>
                <ul className="divide-y divide-line">
                  {a.findings.map((f) => (
                    <li key={f.id} className="px-5 py-3">
                      <div className="flex flex-wrap items-center gap-2"><span className="text-sm font-medium text-white">{f.name}</span><SeverityBadge severity={f.severity} /><Badge>Struktur file</Badge><span className="ml-auto text-xs text-slate-500">+{f.weight}</span></div>
                      <p className="mt-1 text-sm text-slate-400">{f.explanation}</p>
                    </li>
                  ))}
                  {a.textResult.indicators.map((i) => (
                    <li key={i.ruleId} className="px-5 py-3">
                      <div className="flex flex-wrap items-center gap-2"><span className="text-sm font-medium text-white">{i.name}</span><SeverityBadge severity={i.severity} /><Badge>{INDICATOR_CATEGORY_LABEL[i.category]}</Badge><span className="ml-auto text-xs text-slate-500">+{i.weight}</span></div>
                      <p className="mt-1 text-sm text-slate-400">{i.explanation}</p>
                    </li>
                  ))}
                </ul>
              </Panel>
            )}

            {a.links.length > 0 && (
              <Panel title="Tautan di dalam file" description="Hanya teks alamatnya yang dianalisis; tautan tidak dibuka." padded={false}>
                <ul className="divide-y divide-line">
                  {a.links.slice(0, 10).map((l) => (
                    <li key={l.url} className="px-5 py-3 text-sm">
                      <div className="flex flex-wrap items-center gap-2"><SeverityBadge severity={l.analysis.riskLevel} /><span className="min-w-0 break-all font-mono text-xs text-slate-200">{l.url}</span></div>
                      {l.analysis.indicators[0] && <p className="mt-1 text-slate-400">{l.analysis.indicators[0].explanation}</p>}
                    </li>
                  ))}
                </ul>
              </Panel>
            )}

            <Panel title="Rekomendasi tindakan">
              <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-300">{a.recommendations.map((r) => <li key={r}>{r}</li>)}</ul>
              <p className="mt-4 text-sm text-slate-400">Sudah terlanjur bertindak? Buka <Link href="/safety-guide" className="text-signal hover:underline">Safety Guide</Link> atau <Link href="/report" className="text-signal hover:underline">laporkan modus ini</Link>.</p>
            </Panel>

            {done.extraction.text && (
              <Panel title="Teks yang terbaca">
                <details>
                  <summary className="cursor-pointer text-sm text-signal">Tampilkan teks</summary>
                  <pre className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-ink-900 p-3 text-xs text-slate-300">{done.extraction.text.slice(0, 5000)}</pre>
                </details>
              </Panel>
            )}

            {done.extraction.text && (
              <Panel title="Simpan ke riwayat (opsional)" description={`Hanya metadata indikator teks dari ${MAX_SCAN_TEXT_LENGTH} karakter pertama yang disimpan. Isi file, temuan struktur file, dan analisis tautan tidak ikut disimpan.`}>
                {savedId ? (
                  <p className="flex items-center gap-2 text-sm text-emerald-300"><ShieldCheck className="h-4 w-4" />Tersimpan. <Link href={`/history/${savedId}`} className="underline">Lihat di riwayat</Link></p>
                ) : (
                  <Button onClick={() => save(done)} loading={saving}><Save className="h-4 w-4" />Simpan metadata</Button>
                )}
              </Panel>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
