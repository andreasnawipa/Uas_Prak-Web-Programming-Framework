"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useCurrentUser } from "@/components/layout/app-shell";
import { useToast } from "@/components/ui/toast";
import { PageHeader, Panel } from "@/components/ui/panel";
import { Switch } from "@/components/ui/form";
import { apiFetch, ApiClientError } from "@/lib/api-client";

export function SettingsView() {
  const user = useCurrentUser();
  const router = useRouter();
  const toast = useToast();
  const [auto, setAuto] = useState(user.autoSaveScans);
  const [saving, setSaving] = useState(false);

  async function change(v: boolean) {
    const prev = auto;
    setAuto(v);
    setSaving(true);
    try {
      await apiFetch("/api/profile", { method: "PATCH", json: { autoSaveScans: v } });
      toast.push("success", "Pengaturan disimpan.");
      router.refresh();
    } catch (e) {
      setAuto(prev);
      toast.push("error", e instanceof ApiClientError ? e.message : "Gagal menyimpan pengaturan.");
    } finally { setSaving(false); }
  }

  return (
    <div>
      <PageHeader title="Settings" description="Atur bagaimana TRUSTGUARD memperlakukan datamu." />
      <div className="max-w-2xl space-y-6">
        <Panel title="Penyimpanan hasil analisis">
          <div className="flex items-start justify-between gap-6">
            <div>
              <p className="text-sm font-medium text-white">Simpan metadata otomatis</p>
              <p className="mt-1 text-sm text-slate-400">Setelah analisis, skor, level, dan indikator disimpan ke riwayat tanpa perlu menekan tombol simpan. Isi pesan tidak pernah ikut tersimpan secara otomatis.</p>
            </div>
            <Switch checked={auto} onChange={change} label="Simpan metadata otomatis" disabled={saving} />
          </div>
        </Panel>
        <Panel title="Privasi">
          <ul className="list-disc space-y-2 pl-5 text-sm text-slate-400">
            <li>Teks pesan dikirim ke server untuk dianalisis dan tidak disimpan secara default.</li>
            <li>Teks asli hanya disimpan bila kamu mencentang persetujuan saat menyimpan; password, OTP, dan nomor kartu disamarkan.</li>
            <li>Kamu dapat menghapus setiap riwayat kapan saja dari halaman Scan History.</li>
          </ul>
        </Panel>
      </div>
    </div>
  );
}
