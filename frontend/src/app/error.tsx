"use client";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 text-center">
      <p className="text-xl font-semibold text-white">Terjadi kesalahan tak terduga</p>
      <p className="mt-2 text-slate-400">Halaman gagal dimuat. Coba muat ulang; bila berulang, hubungi admin.</p>
      <button onClick={reset} className="mt-6 rounded-lg bg-signal px-4 py-2 text-sm font-semibold text-ink-950 hover:bg-signal-strong">
        Coba lagi
      </button>
    </main>
  );
}
