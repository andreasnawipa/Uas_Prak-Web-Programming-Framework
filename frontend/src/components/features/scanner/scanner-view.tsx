"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Copy, RotateCcw, ScanSearch, ShieldCheck, Save } from "lucide-react";
import { useCurrentUser } from "@/components/layout/app-shell";
import { useToast } from "@/components/ui/toast";
import { PageHeader, Panel } from "@/components/ui/panel";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/form";
import { RiskBadge, SeverityBadge, Badge } from "@/components/ui/badge";
import { RiskMeter } from "@/components/ui/risk-meter";
import { EmptyState, Skeleton } from "@/components/ui/states";
import type { AnalysisResult } from "@/types/analysis";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { INDICATOR_CATEGORY_LABEL, MAX_SCAN_TEXT_LENGTH, RISK_LABEL, RISK_RANGES, SCAN_DISCLAIMER } from "@/lib/constants";
import { EXAMPLE_MESSAGES } from "./examples";

// Pemindai file dimuat hanya saat tabnya dibuka, agar halaman scanner tetap ringan.
const FileScanner = dynamic(() => import("./file-scanner").then((m) => m.FileScanner), {
  loading: () => <Skeleton className="h-64" />,
});

interface SaveResponse { id: string; reward: { xpAwarded: number; newBadges: { name: string }[]; leveledUp: boolean; level: number } }

export function ScannerView() {
  const user = useCurrentUser();
  const toast = useToast();
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [tab, setTab] = useState<"text" | "file">("text");
  const [text, setText] = useState("");
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [title, setTitle] = useState("");
  const [consentRaw, setConsentRaw] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  function afterSave(res: SaveResponse) {
    setSavedId(res.id);
    const bits = [res.reward.xpAwarded > 0 ? `+${res.reward.xpAwarded} XP` : "Batas XP harian tercapai atau teks terlalu pendek untuk XP"];
    if (res.reward.leveledUp) bits.push(`naik ke level ${res.reward.level}`);
    if (res.reward.newBadges.length) bits.push(`badge: ${res.reward.newBadges.map((b) => b.name).join(", ")}`);
    toast.push("success", `Hasil tersimpan. ${bits.join(" · ")}`);
  }

  async function save(raw: boolean, sourceText: string) {
    setSaving(true);
    setSaveError(null);
    try {
      const res = await apiFetch<SaveResponse>("/api/scan", {
        method: "POST",
        json: { title: title.trim() || undefined, text: sourceText, saveRawText: raw },
      });
      afterSave(res);
    } catch (e) {
      setSaveError(e instanceof ApiClientError ? e.message : "Gagal menyimpan hasil.");
    } finally {
      setSaving(false);
    }
  }

  async function analyze() {
    if (!text.trim()) return;
    setAnalyzing(true);
    setAnalyzeError(null);
    try {
      const r = await apiFetch<AnalysisResult>("/api/scan/analyze", { method: "POST", json: { text } });
      setResult(r);
      setSavedId(null);
      setSaveError(null);
      setConsentRaw(false);
      // Pengaturan "simpan otomatis" hanya menyimpan METADATA (tanpa teks asli).
      if (user.autoSaveScans) await save(false, text);
    } catch (e) {
      setAnalyzeError(e instanceof ApiClientError ? e.message : "Analisis gagal. Coba lagi.");
    } finally {
      setAnalyzing(false);
    }
  }

  function reset() {
    setText(""); setResult(null); setTitle(""); setConsentRaw(false); setSavedId(null); setSaveError(null);
  }

  async function copyResult() {
    if (!result) return;
    const lines = [
      "Hasil analisis TRUSTGUARD (indikator heuristik, bukan bukti pasti)",
      `Skor: ${result.score}/100 · Risiko ${RISK_LABEL[result.level]}`,
      result.indicators.length ? "Indikator:" : "Indikator: tidak ada yang cocok",
      ...result.indicators.map((i) => `- ${i.name} (${INDICATOR_CATEGORY_LABEL[i.category]}, ${RISK_LABEL[i.severity]}): ${i.explanation}`),
      "Rekomendasi:",
      ...result.recommendations.map((r) => `- ${r}`),
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      toast.push("success", "Hasil disalin (tanpa isi pesan).");
    } catch {
      toast.push("error", "Gagal menyalin. Izinkan akses clipboard di browser.");
    }
  }

  const tooLong = text.length > MAX_SCAN_TEXT_LENGTH;

  return (
    <div>
      <PageHeader title="Scam Scanner" description="Periksa pesan, file PDF, Word, atau gambar yang mencurigakan. File dibaca di browser; teks yang dianalisis dikirim ke server TRUSTGUARD dan tidak disimpan tanpa persetujuanmu." />
      <div className="mb-5 flex gap-1 border-b border-line" role="tablist" aria-label="Jenis pemeriksaan">
        {([["text", "Teks pesan"], ["file", "File (PDF, Word, Gambar)"]] as const).map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)} className={cn("-mb-px border-b-2 px-4 py-2 text-sm", tab === key ? "border-signal font-medium text-white" : "border-transparent text-slate-400 hover:text-slate-200")}>{label}</button>
        ))}
      </div>
      {tab === "file" ? (
        <FileScanner />
      ) : (
      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <Panel title="Pesan yang diperiksa" description="Jangan menempel password atau kode OTP yang masih berlaku.">
          <Textarea aria-label="Isi pesan" value={text} onChange={(e) => setText(e.target.value)} className="min-h-[220px]" placeholder="Tempel SMS, chat, atau email di sini…" />
          <div className="mt-1.5 flex justify-between text-xs text-slate-500">
            <span>Tidak disimpan kecuali kamu memilih menyimpan</span>
            <span className={tooLong ? "text-rose-400" : ""}>{text.length}/{MAX_SCAN_TEXT_LENGTH}</span>
          </div>
          <div className="mt-4">
            <p className="mb-2 text-xs text-slate-400">Coba contoh pesan:</p>
            <div className="flex flex-wrap gap-2">
              {EXAMPLE_MESSAGES.map((ex) => (
                <button key={ex.label} type="button" onClick={() => { setText(ex.text); setResult(null); }} className="rounded-md border border-line bg-ink-900 px-2.5 py-1 text-xs text-slate-300 hover:border-signal/50 hover:text-white">{ex.label}</button>
              ))}
            </div>
          </div>
          <div className="mt-5 flex gap-2">
            <Button onClick={analyze} loading={analyzing} disabled={!text.trim() || tooLong}><ScanSearch className="h-4 w-4" />Analisis</Button>
            <Button variant="secondary" onClick={reset} disabled={!text && !result}><RotateCcw className="h-4 w-4" />Reset</Button>
          </div>
          {analyzeError && <p role="alert" className="mt-3 text-sm text-rose-400">{analyzeError}</p>}
        </Panel>

        <div>
          {!result ? (
            <Panel><EmptyState title="Belum ada hasil" description="Tempel pesan lalu tekan Analisis, atau coba salah satu contoh pesan." /></Panel>
          ) : (
            <div className="space-y-5">
              <Panel>
                <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
                  <RiskMeter score={result.score} level={result.level} />
                  <div className="flex-1 text-center sm:text-left">
                    <RiskBadge level={result.level} />
                    <p className="mt-2 text-sm text-slate-300">{result.indicators.length ? `${result.indicators.length} indikator cocok dari ${result.categories.length} kategori.` : "Tidak ada indikator yang cocok dengan aturan deteksi aktif."}</p>
                    <p className="mt-2 text-xs text-slate-500">Rentang: Rendah {RISK_RANGES.LOW[0]}–{RISK_RANGES.LOW[1]}, Sedang {RISK_RANGES.MEDIUM[0]}–{RISK_RANGES.MEDIUM[1]}, Tinggi {RISK_RANGES.HIGH[0]}–{RISK_RANGES.HIGH[1]}.</p>
                  </div>
                </div>
                <p className="mt-4 rounded-lg bg-ink-900 px-3 py-2 text-xs text-slate-400">{SCAN_DISCLAIMER}</p>
                <div className="mt-4 flex gap-2"><Button variant="secondary" size="sm" onClick={copyResult}><Copy className="h-3.5 w-3.5" />Salin hasil</Button></div>
              </Panel>

              <Panel title="Indikator yang ditemukan" padded={false}>
                {result.indicators.length === 0 ? <p className="px-5 py-6 text-sm text-slate-400">Tidak ada indikator kuat, tetapi ini bukan jaminan aman.</p> : (
                  <ul className="divide-y divide-line">
                    {result.indicators.map((i) => (
                      <li key={i.ruleId} className="px-5 py-3">
                        <div className="flex flex-wrap items-center gap-2"><span className="text-sm font-medium text-white">{i.name}</span><SeverityBadge severity={i.severity} /><Badge>{INDICATOR_CATEGORY_LABEL[i.category]}</Badge><span className="ml-auto text-xs text-slate-500">+{i.weight}</span></div>
                        <p className="mt-1 text-sm text-slate-400">{i.explanation}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>

              <Panel title="Rekomendasi tindakan">
                <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-300">{result.recommendations.map((r) => <li key={r}>{r}</li>)}</ul>
                <p className="mt-4 text-sm text-slate-400">Sudah terlanjur bertindak? Buka <Link href="/safety-guide" className="text-signal hover:underline">Safety Guide</Link> atau <Link href="/report" className="text-signal hover:underline">laporkan modus ini</Link>.</p>
              </Panel>

              <Panel title="Simpan hasil (opsional)" description="Secara default hanya metadata yang disimpan: skor, level, dan indikator.">
                {savedId ? (
                  <p className="flex items-center gap-2 text-sm text-emerald-300"><ShieldCheck className="h-4 w-4" />Tersimpan. <Link href={`/history/${savedId}`} className="underline">Lihat di riwayat</Link></p>
                ) : (
                  <div className="space-y-4">
                    <Field label="Judul (opsional)" htmlFor="scan-title"><Input id="scan-title" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="mis. SMS undian bank" /></Field>
                    <label className="flex items-start gap-3 text-sm text-slate-300">
                      <input type="checkbox" checked={consentRaw} onChange={(e) => setConsentRaw(e.target.checked)} className="mt-1 h-4 w-4 accent-cyan-400" />
                      <span>Saya setuju teks asli pesan ikut disimpan di server. Password, OTP, dan nomor kartu akan disamarkan otomatis, tetapi tetap hindari menyimpan data sensitif.</span>
                    </label>
                    {saveError && <p role="alert" className="text-sm text-rose-400">{saveError}</p>}
                    <Button onClick={() => save(consentRaw, text)} loading={saving}><Save className="h-4 w-4" />{consentRaw ? "Simpan metadata + teks" : "Simpan metadata saja"}</Button>
                  </div>
                )}
              </Panel>
            </div>
          )}
        </div>
      </div>
      )}
    </div>
  );
}
