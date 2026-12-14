import Link from "next/link";
import { Logo } from "@/components/layout/logo";

const SAMPLE = [
  { text: "Selamat! Nomor Anda terpilih memenangkan ", hit: false },
  { text: "undian Rp100 juta", hit: true },
  { text: ". Klaim ", hit: false },
  { text: "sekarang juga", hit: true },
  { text: " di ", hit: false },
  { text: "bit.ly/hadiah-bank", hit: true },
  { text: " dan kirim ", hit: false },
  { text: "kode OTP", hit: true },
  { text: " yang masuk ke SMS Anda.", hit: false },
];

const FEATURES = [
  { title: "Scam Scanner", body: "Tempel pesan atau pilih file PDF, Word, dan gambar yang membuatmu ragu. Analisis menandai pola seperti desakan waktu, permintaan OTP, dan tautan palsu, lengkap dengan penjelasannya." },
  { title: "URL Checker", body: "Periksa struktur domain, HTTPS, karakter mengecoh, dan kemiripan dengan brand tanpa membuka tautannya." },
  { title: "Scam Challenge", body: "Latih insting lewat skenario penipuan fiktif. Setiap jawaban disertai alasan mengapa pilihan itu aman atau berbahaya." },
  { title: "Safety Guide", body: "Sudah terlanjur klik, bagikan OTP, atau kirim uang? Ikuti checklist langkah demi langkah dan pantau progresnya." },
  { title: "Report Scam", body: "Laporkan modus yang kamu temui beserta bukti. Admin meninjau dan memperbarui statusnya." },
];

const STEPS = [
  { title: "Tempel", body: "Salin pesan atau tautan yang mencurigakan." },
  { title: "Analisis", body: "Aturan deteksi dicocokkan di server. Teks tidak disimpan tanpa persetujuan." },
  { title: "Putuskan", body: "Baca indikator, skor, dan rekomendasi tindakan, lalu verifikasi lewat kanal resmi." },
];

const TIPS = [
  { t: "OTP itu rahasia", d: "Bank, marketplace, dan e-wallet tidak pernah meminta kode OTP lewat chat atau telepon." },
  { t: "Desakan adalah tanda bahaya", d: "Penipu ingin kamu bertindak sebelum sempat berpikir. Berhenti dulu, lalu verifikasi." },
  { t: "Cari kontak resmi sendiri", d: "Jangan telepon nomor atau klik tautan dari pesan yang meragukan." },
  { t: "Untung pasti tidak ada", d: "Investasi sah tidak menjanjikan keuntungan harian tanpa risiko." },
  { t: "Pekerjaan tidak memungut biaya", d: "Pemberi kerja resmi tidak meminta uang seragam, pelatihan, atau deposit tugas." },
  { t: "HTTPS bukan jaminan", d: "Situs penipuan pun bisa memakai gembok. Periksa nama domainnya." },
];

export default function LandingPage() {
  return (
    <div>
      <header className="sticky top-0 z-30 border-b border-line bg-ink-900/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Logo />
          <nav aria-label="Navigasi" className="hidden items-center gap-7 text-sm text-slate-400 md:flex">
            <a href="#fitur" className="hover:text-white">Fitur</a>
            <a href="#cara-kerja" className="hover:text-white">Cara kerja</a>
            <a href="#edukasi" className="hover:text-white">Edukasi</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/login" className="rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-ink-700">Masuk</Link>
            <Link href="/register" className="rounded-lg bg-signal px-3.5 py-2 text-sm font-semibold text-ink-950 hover:bg-signal-strong">Daftar</Link>
          </div>
        </div>
      </header>

      <section className="grid-bg border-b border-line">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-16 lg:grid-cols-[1.05fr_1fr] lg:py-24">
          <div>
            <h1 className="text-4xl font-semibold leading-[1.12] tracking-tight text-white sm:text-5xl">Think Before You Trust.</h1>
            <p className="mt-5 max-w-xl text-lg text-slate-300">TRUSTGUARD membantu kamu mengenali pesan penipuan, memeriksa tautan, dan tahu persis apa yang harus dilakukan saat menghadapi ancaman digital.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/scanner" className="rounded-lg bg-signal px-5 py-2.5 text-sm font-semibold text-ink-950 hover:bg-signal-strong">Coba Scam Scanner</Link>
              <Link href="/register" className="rounded-lg border border-line bg-ink-800 px-5 py-2.5 text-sm font-medium text-slate-100 hover:bg-ink-700">Buat akun gratis</Link>
            </div>
            <p className="mt-5 max-w-md text-sm text-slate-500">Isi pesan dikirim ke server untuk dianalisis dan hanya disimpan bila kamu memberi persetujuan.</p>
          </div>

          <div className="rounded-xl border border-line bg-ink-950 shadow-2xl" aria-label="Contoh hasil analisis (simulasi)">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <span className="text-xs font-medium text-slate-400">Contoh analisis pesan (simulasi)</span>
              <span className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-xs font-medium text-rose-300">Risiko tinggi</span>
            </div>
            <div className="p-5">
              <p className="rounded-lg bg-ink-800 p-4 text-[15px] leading-relaxed text-slate-300">
                {SAMPLE.map((s, i) => s.hit
                  ? <mark key={i} className="rounded bg-rose-500/20 px-0.5 text-rose-200 underline decoration-rose-400/60 decoration-wavy underline-offset-4">{s.text}</mark>
                  : <span key={i}>{s.text}</span>)}
              </p>
              <div className="mt-5 flex items-center gap-5">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-4 border-rose-400/80 text-2xl font-semibold text-white">87</div>
                <ul className="space-y-1.5 text-sm text-slate-300">
                  <li>Klaim hadiah atau undian</li>
                  <li>Tekanan waktu mendesak</li>
                  <li>Tautan pemendek URL</li>
                  <li>Permintaan kode OTP</li>
                </ul>
              </div>
              <p className="mt-4 text-xs text-slate-500">Skor adalah indikator heuristik, bukan probabilitas atau bukti pasti.</p>
            </div>
          </div>
        </div>
      </section>

      <section id="fitur" className="mx-auto max-w-6xl px-5 py-20">
        <h2 className="text-2xl font-semibold text-white">Satu tempat untuk mengenali, belajar, dan bertindak</h2>
        <div className="mt-10 divide-y divide-line border-y border-line">
          {FEATURES.map((f) => (
            <div key={f.title} className="grid gap-2 py-6 md:grid-cols-[240px_1fr] md:gap-10">
              <h3 className="font-medium text-signal">{f.title}</h3>
              <p className="max-w-2xl text-slate-300">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="cara-kerja" className="border-y border-line bg-ink-950">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="text-2xl font-semibold text-white">Cara kerja</h2>
          <ol className="mt-10 grid gap-8 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="relative border-l-2 border-signal/60 pl-5">
                <span className="text-xs font-medium text-slate-500">Langkah {i + 1}</span>
                <h3 className="mt-1 text-lg font-medium text-white">{s.title}</h3>
                <p className="mt-2 text-sm text-slate-400">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="edukasi" className="mx-auto max-w-6xl px-5 py-20">
        <div className="grid gap-12 lg:grid-cols-[320px_1fr]">
          <div>
            <h2 className="text-2xl font-semibold text-white">Edukasi keamanan digital</h2>
            <p className="mt-3 text-slate-400">Enam kebiasaan sederhana yang menggagalkan sebagian besar penipuan.</p>
          </div>
          <dl className="grid gap-x-10 gap-y-7 sm:grid-cols-2">
            {TIPS.map((t) => (
              <div key={t.t}>
                <dt className="font-medium text-white">{t.t}</dt>
                <dd className="mt-1 text-sm text-slate-400">{t.d}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="border-t border-line bg-ink-800/60">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-5 px-5 py-14 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-xl font-semibold text-white">Ada pesan yang bikin ragu sekarang?</h2>
            <p className="mt-1 text-slate-400">Periksa dalam hitungan detik, tanpa mengirim isi pesanmu ke mana pun.</p>
          </div>
          <Link href="/scanner" className="rounded-lg bg-signal px-5 py-2.5 text-sm font-semibold text-ink-950 hover:bg-signal-strong">Buka Scam Scanner</Link>
        </div>
      </section>

      <footer className="border-t border-line bg-ink-950">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-8 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <Logo />
          <p>Hasil analisis bersifat indikatif dan bukan bukti penipuan. Selalu verifikasi lewat kanal resmi.</p>
        </div>
      </footer>
    </div>
  );
}
