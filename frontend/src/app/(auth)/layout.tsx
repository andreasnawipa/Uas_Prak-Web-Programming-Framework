import { Logo } from "@/components/layout/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_minmax(420px,520px)]">
      <aside className="grid-bg relative hidden flex-col justify-between border-r border-line bg-ink-950 p-10 lg:flex">
        <Logo />
        <div className="max-w-md">
          <p className="text-3xl font-semibold leading-tight text-white">Pikir dulu sebelum percaya.</p>
          <p className="mt-4 text-slate-400">Periksa pesan dan tautan mencurigakan dengan cepat, belajar mengenali modus penipuan, dan tahu langkah yang harus diambil bila sudah terlanjur.</p>
          <ul className="mt-8 space-y-3 text-sm text-slate-300">
            <li>Teks pesan tidak disimpan tanpa persetujuanmu.</li>
            <li>Hanya metadata yang disimpan, dan hanya bila kamu memilihnya.</li>
            <li>Hasil adalah indikator, bukan vonis pasti.</li>
          </ul>
        </div>
        <p className="text-xs text-slate-500">TRUSTGUARD · Think Before You Trust</p>
      </aside>
      <main className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden"><Logo /></div>
          {children}
        </div>
      </main>
    </div>
  );
}
