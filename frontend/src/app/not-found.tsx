import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 text-center">
      <p className="text-5xl font-semibold text-white">404</p>
      <p className="mt-3 text-slate-400">Halaman yang kamu cari tidak ada atau sudah dipindahkan.</p>
      <Link href="/" className="mt-6 rounded-lg bg-signal px-4 py-2 text-sm font-semibold text-ink-950 hover:bg-signal-strong">
        Kembali ke beranda
      </Link>
    </main>
  );
}
