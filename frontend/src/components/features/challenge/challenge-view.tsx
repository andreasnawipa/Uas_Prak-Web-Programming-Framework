"use client";

import { useState } from "react";
import { CheckCircle2, XCircle, RotateCcw, Play, ChevronRight, Trophy, Shuffle } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { useToast } from "@/components/ui/toast";
import { PageHeader, Panel } from "@/components/ui/panel";
import { Button } from "@/components/ui/button";
import { Badge, DifficultyBadge } from "@/components/ui/badge";
import { Select } from "@/components/ui/form";
import { Pagination } from "@/components/ui/pagination";
import { ProgressBar } from "@/components/ui/progress";
import { EmptyState, ErrorState, Skeleton, TableSkeleton } from "@/components/ui/states";
import { apiFetch, ApiClientError, qs } from "@/lib/api-client";
import { cn, formatDateTime } from "@/lib/utils";
import { buildSession } from "@/lib/practice";
import { DIFFICULTY_LABEL, type Difficulty } from "@/lib/constants";
import type { Paginated } from "@/types";

interface Scenario { id: string; title: string; description: string; difficulty: Difficulty; solved: boolean; category: { id: string; name: string }; options: { id: string; text: string }[] }
interface ListData { scenarios: Scenario[]; categories: { id: string; name: string }[] }
interface Answer { isCorrect: boolean; correctOptionId: string | null; explanation: string; chosenFeedback: string | null; xpAwarded: number; repeatNoXp: boolean; reward: { leveledUp: boolean; level: number; newBadges: { name: string }[] } }
interface Attempt { id: string; isCorrect: boolean; xpAwarded: number; createdAt: string; scenario: { title: string; difficulty: Difficulty; category: { name: string } } }
interface Played { scenario: Scenario; correct: boolean; xp: number }

export function ChallengeView() {
  const toast = useToast();
  const [tab, setTab] = useState<"play" | "history">("play");
  const [category, setCategory] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const list = useApi<ListData>(`/api/challenges${qs({ category, difficulty })}`);

  const [mode, setMode] = useState<"browse" | "play" | "result">("browse");
  const [queue, setQueue] = useState<Scenario[]>([]);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [played, setPlayed] = useState<Played[]>([]);
  const [randomCount, setRandomCount] = useState("5");

  const [hPage, setHPage] = useState(1);
  const history = useApi<Paginated<Attempt>>(tab === "history" ? `/api/challenges/attempts?page=${hPage}&pageSize=10` : null);

  /** Setiap sesi mengacak urutan soal dan urutan pilihan jawaban. */
  function start(source: Scenario[], count?: number) {
    setQueue(buildSession(source, count)); setIndex(0); setPicked(null); setAnswer(null); setPlayed([]); setMode("play");
  }

  async function submit() {
    const s = queue[index];
    if (!picked) return;
    setSubmitting(true);
    try {
      const res = await apiFetch<Answer>("/api/challenges/attempts", { method: "POST", json: { scenarioId: s.id, optionId: picked } });
      setAnswer(res);
      setPlayed((p) => [...p, { scenario: s, correct: res.isCorrect, xp: res.xpAwarded }]);
      if (res.reward.leveledUp) toast.push("success", `Naik ke level ${res.reward.level}!`);
      if (res.reward.newBadges.length) toast.push("success", `Badge baru: ${res.reward.newBadges.map((b) => b.name).join(", ")}`);
    } catch (e) {
      toast.push("error", e instanceof ApiClientError ? e.message : "Gagal mengirim jawaban.");
    } finally { setSubmitting(false); }
  }

  function next() {
    if (index + 1 >= queue.length) { setMode("result"); list.reload(); return; }
    setIndex(index + 1); setPicked(null); setAnswer(null);
  }

  const scenarios = list.data?.scenarios ?? [];
  const unsolved = scenarios.filter((s) => !s.solved);
  const startRandom = () => start(scenarios, Number(randomCount) || undefined);

  // ── Mode bermain ──
  if (mode === "play" && queue[index]) {
    const s = queue[index];
    return (
      <div>
        <PageHeader title="Scam Challenge" description={`Skenario ${index + 1} dari ${queue.length}`} actions={<Button variant="secondary" size="sm" onClick={() => setMode("browse")}>Keluar sesi</Button>} />
        <ProgressBar value={(index / queue.length) * 100} className="mb-6" label="Progres sesi" />
        <Panel>
          <div className="flex flex-wrap items-center gap-2"><Badge>{s.category.name}</Badge><DifficultyBadge difficulty={s.difficulty} /></div>
          <h2 className="mt-3 text-lg font-semibold text-white">{s.title}</h2>
          <p className="mt-2 whitespace-pre-line text-slate-300">{s.description}</p>
          <p className="mt-6 text-sm font-medium text-slate-200">{s.description.trim().endsWith("?") ? "Pilih satu jawaban:" : "Apa yang sebaiknya kamu lakukan?"}</p>
          <div className="mt-3 space-y-2" role="radiogroup" aria-label="Pilihan jawaban">
            {s.options.map((o) => {
              const isChosen = picked === o.id;
              const isCorrect = answer?.correctOptionId === o.id;
              return (
                <button key={o.id} role="radio" aria-checked={isChosen} disabled={!!answer} onClick={() => setPicked(o.id)}
                  className={cn("flex w-full items-start gap-3 rounded-lg border px-4 py-3 text-left text-sm transition-colors",
                    answer ? (isCorrect ? "border-emerald-500/60 bg-emerald-500/10 text-emerald-100" : isChosen ? "border-rose-500/60 bg-rose-500/10 text-rose-100" : "border-line text-slate-500")
                           : isChosen ? "border-signal bg-signal/10 text-white" : "border-line text-slate-200 hover:border-slate-500 hover:bg-ink-700/50")}>
                  {answer && isCorrect ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" /> : answer && isChosen ? <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" /> : <span className={cn("mt-0.5 h-4 w-4 shrink-0 rounded-full border", isChosen ? "border-signal bg-signal" : "border-slate-500")} />}
                  <span>{o.text}</span>
                </button>
              );
            })}
          </div>
          {answer ? (
            <div className="mt-6 space-y-3" aria-live="polite">
              <div className={cn("rounded-lg border px-4 py-3 text-sm", answer.isCorrect ? "border-emerald-500/40 bg-emerald-500/10" : "border-rose-500/40 bg-rose-500/10")}>
                <p className="font-medium text-white">{answer.isCorrect ? "Tepat!" : "Kurang tepat."}{answer.xpAwarded > 0 && <span className="ml-2 text-cyan-300">+{answer.xpAwarded} XP</span>}{answer.repeatNoXp && <span className="ml-2 text-xs text-slate-400">(XP hanya untuk jawaban benar pertama)</span>}</p>
                {answer.chosenFeedback && !answer.isCorrect && <p className="mt-1 text-slate-300">{answer.chosenFeedback}</p>}
              </div>
              <div className="rounded-lg bg-ink-900 px-4 py-3 text-sm text-slate-300"><p className="mb-1 font-medium text-white">Penjelasan</p>{answer.explanation}</div>
              <Button onClick={next}>{index + 1 >= queue.length ? "Lihat hasil" : "Skenario berikutnya"}<ChevronRight className="h-4 w-4" /></Button>
            </div>
          ) : (
            <Button className="mt-6" disabled={!picked} loading={submitting} onClick={submit}>Kirim jawaban</Button>
          )}
        </Panel>
      </div>
    );
  }

  // ── Hasil akhir ──
  if (mode === "result") {
    const correct = played.filter((p) => p.correct).length;
    const xp = played.reduce((s, p) => s + p.xp, 0);
    const pct = played.length ? Math.round((correct / played.length) * 100) : 0;
    return (
      <div>
        <PageHeader title="Hasil sesi challenge" />
        <Panel>
          <div className="flex flex-col items-center py-4 text-center">
            <Trophy className="h-10 w-10 text-amber-300" aria-hidden />
            <p className="mt-3 text-4xl font-semibold text-white">{correct}/{played.length}</p>
            <p className="text-sm text-slate-400">jawaban benar · {pct}% · +{xp} XP</p>
            <p className="mt-3 max-w-md text-sm text-slate-300">{pct === 100 ? "Sempurna. Insting waspadamu tajam." : pct >= 60 ? "Bagus. Baca kembali penjelasan skenario yang terlewat." : "Tidak apa-apa. Ulangi dan perhatikan tanda bahaya pada tiap skenario."}</p>
          </div>
          <ul className="mt-4 divide-y divide-line rounded-lg border border-line">
            {played.map((p) => (
              <li key={p.scenario.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                <span className="truncate text-slate-200">{p.scenario.title}</span>
                {p.correct ? <span className="flex items-center gap-1 text-emerald-300"><CheckCircle2 className="h-4 w-4" />Benar</span> : <span className="flex items-center gap-1 text-rose-300"><XCircle className="h-4 w-4" />Kurang tepat</span>}
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-wrap gap-2">
            <Button onClick={() => start(queue)}><RotateCcw className="h-4 w-4" />Ulangi (diacak ulang)</Button>
            <Button variant="secondary" disabled={!scenarios.length} onClick={startRandom}><Shuffle className="h-4 w-4" />Soal acak baru</Button>
            <Button variant="secondary" onClick={() => setMode("browse")}>Kembali ke daftar</Button>
          </div>
          <p className="mt-3 text-xs text-slate-500">Mengulang tidak menambah XP untuk skenario yang sudah pernah kamu jawab benar.</p>
        </Panel>
      </div>
    );
  }

  // ── Daftar + riwayat ──
  return (
    <div>
      <PageHeader title="Scam Challenge" description="Latih insting lewat skenario penipuan fiktif. Jawaban benar pertama pada tiap skenario memberi XP." actions={
        tab === "play" && scenarios.length > 0 && (
          <div className="flex gap-2">
            {unsolved.length > 0 && <Button variant="secondary" onClick={() => start(unsolved)}>Belum tuntas ({unsolved.length})</Button>}
            <Button variant="secondary" onClick={() => start(scenarios)}><Play className="h-4 w-4" />Mulai semua ({scenarios.length})</Button>
          </div>
        )
      } />
      <div className="mb-5 flex gap-1 border-b border-line" role="tablist">
        {([["play", "Skenario"], ["history", "Riwayat pengerjaan"]] as const).map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cn("-mb-px border-b-2 px-4 py-2 text-sm", tab === k ? "border-signal font-medium text-white" : "border-transparent text-slate-400 hover:text-slate-200")}>{label}</button>
        ))}
      </div>

      {tab === "play" ? (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:w-1/2">
            <Select aria-label="Kategori" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">Semua kategori</option>{list.data?.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
            <Select aria-label="Tingkat kesulitan" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
              <option value="">Semua tingkat</option>{(["EASY", "MEDIUM", "HARD"] as const).map((d) => <option key={d} value={d}>{DIFFICULTY_LABEL[d]}</option>)}
            </Select>
          </div>
          {scenarios.length > 0 && (
            <Panel className="mb-5" title="Latihan acak" description="Soal dan urutan jawaban diacak setiap sesi. Latih diri membedakan pesan penipuan dan pesan yang wajar.">
              <div className="flex flex-wrap items-center gap-3">
                <Select aria-label="Jumlah soal acak" value={randomCount} onChange={(e) => setRandomCount(e.target.value)} className="w-44">
                  {["5", "10", "20"].map((n) => <option key={n} value={n}>{n} soal</option>)}
                  <option value="0">Semua soal</option>
                </Select>
                <Button onClick={startRandom}><Shuffle className="h-4 w-4" />Mulai latihan acak</Button>
                <span className="text-xs text-slate-500">{scenarios.length} soal tersedia sesuai filter</span>
              </div>
            </Panel>
          )}
          {list.error ? <Panel><ErrorState message={list.error} onRetry={list.reload} /></Panel> : list.loading && !list.data ? <div className="grid gap-4 md:grid-cols-2"><Skeleton className="h-32" /><Skeleton className="h-32" /></div> : scenarios.length === 0 ? (
            <Panel><EmptyState title="Tidak ada skenario" description="Ubah filter, atau tunggu admin menambahkan skenario baru." /></Panel>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {scenarios.map((s) => (
                <div key={s.id} className="flex flex-col rounded-xl border border-line bg-ink-800/70 p-5">
                  <div className="flex flex-wrap items-center gap-2"><Badge>{s.category.name}</Badge><DifficultyBadge difficulty={s.difficulty} />{s.solved && <Badge tone="low"><CheckCircle2 className="h-3 w-3" />Tuntas</Badge>}</div>
                  <h3 className="mt-3 font-medium text-white">{s.title}</h3>
                  <p className="mt-1 line-clamp-3 flex-1 text-sm text-slate-400">{s.description}</p>
                  <Button variant="secondary" size="sm" className="mt-4 self-start" onClick={() => start([s])}>{s.solved ? "Main lagi" : "Mulai"}</Button>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <Panel padded={false}>
          {history.error ? <ErrorState message={history.error} onRetry={history.reload} /> : history.loading && !history.data ? <TableSkeleton /> : !history.data || history.data.items.length === 0 ? <EmptyState title="Belum ada riwayat" description="Jawab skenario untuk melihat riwayat pengerjaanmu di sini." /> : (
            <>
              <ul className="divide-y divide-line">
                {history.data.items.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                    <div className="min-w-0"><p className="truncate text-slate-100">{a.scenario.title}</p><p className="text-xs text-slate-500">{a.scenario.category.name} · {DIFFICULTY_LABEL[a.scenario.difficulty]} · {formatDateTime(a.createdAt)}</p></div>
                    <div className="flex items-center gap-3">{a.xpAwarded > 0 && <span className="text-xs text-cyan-300">+{a.xpAwarded} XP</span>}{a.isCorrect ? <Badge tone="low">Benar</Badge> : <Badge tone="high">Kurang tepat</Badge>}</div>
                  </li>
                ))}
              </ul>
              <Pagination page={history.data.page} totalPages={history.data.totalPages} total={history.data.total} onPage={setHPage} />
            </>
          )}
        </Panel>
      )}
    </div>
  );
}
