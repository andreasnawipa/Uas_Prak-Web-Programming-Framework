"use client";

import { useState } from "react";
import { ShieldAlert, ShieldCheck, Link2, RotateCcw } from "lucide-react";
import { PageHeader, Panel } from "@/components/ui/panel";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Badge, RiskBadge, SeverityBadge } from "@/components/ui/badge";
import { RiskMeter } from "@/components/ui/risk-meter";
import { EmptyState } from "@/components/ui/states";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import type { UrlAnalysis } from "@/types/analysis";

interface Reputation { status: "not_configured" | "skipped" | "clean" | "flagged" | "error"; provider?: string; threats?: string[]; message: string }
interface Result { analysis: UrlAnalysis; reputation: Reputation }

const EXAMPLES = ["https://www.bca.co.id/id/personal", "http://bca-login-verifikasi.top/update.apk", "https://shopee.promo-gratis.xyz/klaim", "https://bit.ly/hadiah123"];

export function UrlCheckerView() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  async function check(value = url) {
    if (!value.trim()) { setError("Masukkan URL yang ingin diperiksa."); return; }
    setLoading(true); setError(null);
    try {
      setResult(await apiFetch<Result>("/api/url-check", { method: "POST", json: { url: value } }));
    } catch (e) {
      setResult(null);
      setError(e instanceof ApiClientError ? (e.fieldErrors.url?.[0] ?? e.message) : "Gagal memeriksa URL.");
    } finally { setLoading(false); }
  }

  const a = result?.analysis;
  const rep = result?.reputation;

  return (
    <div>
      <PageHeader title="URL Checker" description="Periksa tautan tanpa membukanya. Analisis membaca teks URL saja; server tidak mengakses alamat yang kamu masukkan." />
      <Panel>
        <form onSubmit={(e) => { e.preventDefault(); void check(); }} className="space-y-3">
          <Field label="URL" htmlFor="url" error={error ?? undefined}>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input id="url" inputMode="url" autoComplete="off" spellCheck={false} placeholder="https://contoh.com/halaman" value={url} onChange={(e) => setUrl(e.target.value)} />
              <Button type="submit" loading={loading}><Link2 className="h-4 w-4" />Periksa</Button>
              <Button variant="secondary" onClick={() => { setUrl(""); setResult(null); setError(null); }}><RotateCcw className="h-4 w-4" />Reset</Button>
            </div>
          </Field>
        </form>
        <div className="mt-3 flex flex-wrap gap-2">
          <span className="text-xs text-slate-500">Contoh:</span>
          {EXAMPLES.map((ex) => <button key={ex} onClick={() => { setUrl(ex); void check(ex); }} className="max-w-[260px] truncate rounded-md border border-line bg-ink-900 px-2 py-1 text-xs text-slate-300 hover:border-signal/50">{ex}</button>)}
        </div>
      </Panel>

      <div className="mt-6">
        {!result ? <Panel><EmptyState title="Belum ada hasil" description="Masukkan URL untuk melihat struktur domain, HTTPS, dan indikator risikonya." /></Panel> : !a?.valid ? (
          <Panel><p role="alert" className="text-sm text-rose-300">{a?.error}</p></Panel>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
            <div className="space-y-6">
              <Panel>
                <RiskMeter score={a.riskScore} level={a.riskLevel} />
                <div className="mt-4 text-center"><RiskBadge level={a.riskLevel} /></div>
              </Panel>
              <Panel title="Rincian URL">
                <dl className="space-y-2 text-sm">
                  {[["Protokol", a.protocol?.toUpperCase()], ["Domain", a.hostname], ["Domain utama", a.registrableDomain], ["Subdomain", String(a.subdomainCount ?? 0)]].map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-3"><dt className="text-slate-400">{k}</dt><dd className="break-all text-right text-slate-100">{v}</dd></div>
                  ))}
                  <div className="flex justify-between gap-3"><dt className="text-slate-400">HTTPS</dt><dd><Badge tone={a.isHttps ? "low" : "medium"}>{a.isHttps ? "Ya" : "Tidak"}</Badge></dd></div>
                </dl>
                <p className="mt-3 break-all rounded bg-ink-900 p-2 font-mono text-xs text-slate-400" title="Ditampilkan sebagai teks, bukan tautan aktif">{a.normalizedUrl}</p>
              </Panel>
            </div>

            <div className="space-y-6">
              <Panel title={`Indikator risiko (${a.indicators.length})`} padded={false}>
                {a.indicators.length === 0 ? (
                  <p className="flex items-center gap-2 px-5 py-6 text-sm text-slate-300"><ShieldCheck className="h-4 w-4 text-emerald-400" />Tidak ada indikator heuristik yang cocok. Ini bukan jaminan tautan aman.</p>
                ) : (
                  <ul className="divide-y divide-line">
                    {a.indicators.map((i) => (
                      <li key={i.id} className="px-5 py-3">
                        <div className="flex flex-wrap items-center gap-2"><ShieldAlert className="h-4 w-4 text-amber-300" /><span className="text-sm font-medium text-white">{i.name}</span><SeverityBadge severity={i.severity} /><span className="ml-auto text-xs text-slate-500">+{i.weight}</span></div>
                        <p className="mt-1 text-sm text-slate-400">{i.explanation}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
              <Panel title="Reputasi eksternal">
                <div className="flex items-start gap-2">
                  <Badge tone={rep?.status === "flagged" ? "high" : rep?.status === "clean" ? "low" : "neutral"}>{rep?.status === "flagged" ? "Terdeteksi ancaman" : rep?.status === "clean" ? "Tidak terdaftar" : rep?.status === "not_configured" ? "Belum dikonfigurasi" : rep?.status === "skipped" ? "Dilewati" : "Tidak tersedia"}</Badge>
                  <p className="text-sm text-slate-300">{rep?.message}</p>
                </div>
                {rep?.threats && rep.threats.length > 0 && <p className="mt-2 text-xs text-rose-300">Jenis ancaman: {rep.threats.join(", ")}</p>}
              </Panel>
              <Panel title="Batasan analisis">
                <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-400">{a.limitations.map((l) => <li key={l}>{l}</li>)}</ul>
              </Panel>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
