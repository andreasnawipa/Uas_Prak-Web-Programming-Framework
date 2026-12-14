"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { logout } from "@/lib/logout";
import { LogOut, Settings } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { useToast } from "@/components/ui/toast";
import { PageHeader, Panel } from "@/components/ui/panel";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, Input } from "@/components/ui/form";
import { ProgressBar } from "@/components/ui/progress";
import { ErrorState, Skeleton } from "@/components/ui/states";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { changePasswordSchema, nameSchema } from "@/lib/validation/auth";
import { formatDate } from "@/lib/utils";

import { ROLE_LABEL, type Role } from "@/lib/constants";

interface Profile { id: string; name: string; email: string; role: Role; createdAt: string; xp: number; progress: { level: number; xpIntoLevel: number; xpForNext: number; percent: number } }

export function ProfileView() {
  const router = useRouter();
  const toast = useToast();
  const { data, error, reload } = useApi<Profile>("/api/profile");
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState<string>();
  const [savingName, setSavingName] = useState(false);
  const [pw, setPw] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [pwErrors, setPwErrors] = useState<Record<string, string | undefined>>({});
  const [savingPw, setSavingPw] = useState(false);

  useEffect(() => { if (data) setName(data.name); }, [data]);

  async function saveName(e: React.FormEvent) {
    e.preventDefault();
    const parsed = nameSchema.safeParse(name);
    if (!parsed.success) { setNameError(parsed.error.issues[0].message); return; }
    setNameError(undefined);
    setSavingName(true);
    try {
      await apiFetch("/api/profile", { method: "PATCH", json: { name: parsed.data } });
      toast.push("success", "Profil diperbarui.");
      reload();
      router.refresh();
    } catch (err) { setNameError(err instanceof ApiClientError ? err.message : "Gagal menyimpan."); }
    finally { setSavingName(false); }
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    const parsed = changePasswordSchema.safeParse(pw);
    if (!parsed.success) {
      const f = parsed.error.flatten().fieldErrors;
      setPwErrors({ currentPassword: f.currentPassword?.[0], newPassword: f.newPassword?.[0], confirmPassword: f.confirmPassword?.[0] });
      return;
    }
    setPwErrors({});
    setSavingPw(true);
    try {
      await apiFetch("/api/profile/password", { method: "POST", json: parsed.data });
      toast.push("success", "Password berhasil diubah.");
      setPw({ currentPassword: "", newPassword: "", confirmPassword: "" });
    } catch (err) {
      if (err instanceof ApiClientError) setPwErrors({ currentPassword: err.fieldErrors.currentPassword?.[0], newPassword: err.fieldErrors.newPassword?.[0], confirmPassword: err.fieldErrors.confirmPassword?.[0] ?? (err.fieldErrors.currentPassword ? undefined : err.message) });
      else setPwErrors({ confirmPassword: "Gagal mengubah password." });
    } finally { setSavingPw(false); }
  }

  const setP = (k: keyof typeof pw) => (e: React.ChangeEvent<HTMLInputElement>) => setPw((v) => ({ ...v, [k]: e.target.value }));

  return (
    <div>
      <PageHeader title="Profile" description="Kelola informasi akun dan keamanan loginmu." actions={
        <div className="flex gap-2">
          <Link href="/settings" className="inline-flex items-center gap-2 rounded-lg border border-line bg-ink-800 px-4 py-2 text-sm text-slate-200 hover:bg-ink-700"><Settings className="h-4 w-4" />Pengaturan</Link>
          <Button variant="secondary" onClick={() => void logout("/")}><LogOut className="h-4 w-4" />Keluar</Button>
        </div>
      } />
      {error ? <Panel><ErrorState message={error} onRetry={reload} /></Panel> : !data ? <div className="grid gap-6 lg:grid-cols-2"><Skeleton className="h-64" /><Skeleton className="h-64" /></div> : (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-6">
            <Panel title="Informasi akun">
              <dl className="mb-5 space-y-2 text-sm">
                <div className="flex justify-between"><dt className="text-slate-400">Email</dt><dd className="text-slate-100">{data.email}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-400">Peran</dt><dd><Badge tone={data.role === "USER" ? "neutral" : "info"}>{ROLE_LABEL[data.role]}</Badge></dd></div>
                <div className="flex justify-between"><dt className="text-slate-400">Bergabung</dt><dd className="text-slate-100">{formatDate(data.createdAt)}</dd></div>
              </dl>
              <form onSubmit={saveName} noValidate className="space-y-3">
                <Field label="Nama" htmlFor="name" error={nameError}><Input id="name" value={name} onChange={(e) => setName(e.target.value)} /></Field>
                <Button type="submit" loading={savingName} disabled={name.trim() === data.name}>Simpan perubahan</Button>
              </form>
            </Panel>
            <Panel title="Progres">
              <div className="mb-1.5 flex justify-between text-sm"><span className="font-medium text-white">Level {data.progress.level}</span><span className="text-xs text-slate-400">{data.xp} XP</span></div>
              <ProgressBar value={data.progress.percent} label="Progres level" />
              <Link href="/achievements" className="mt-3 inline-block text-xs text-signal hover:underline">Lihat achievements</Link>
            </Panel>
          </div>
          <Panel title="Ubah password" description="Gunakan password unik yang tidak dipakai di layanan lain.">
            <form onSubmit={savePassword} noValidate className="space-y-4">
              <Field label="Password saat ini" htmlFor="cur" error={pwErrors.currentPassword}><Input id="cur" type="password" autoComplete="current-password" value={pw.currentPassword} onChange={setP("currentPassword")} /></Field>
              <Field label="Password baru" htmlFor="new" error={pwErrors.newPassword} hint="Minimal 8 karakter, memuat huruf dan angka."><Input id="new" type="password" autoComplete="new-password" value={pw.newPassword} onChange={setP("newPassword")} /></Field>
              <Field label="Konfirmasi password baru" htmlFor="conf" error={pwErrors.confirmPassword}><Input id="conf" type="password" autoComplete="new-password" value={pw.confirmPassword} onChange={setP("confirmPassword")} /></Field>
              <Button type="submit" loading={savingPw}>Ubah password</Button>
            </form>
          </Panel>
        </div>
      )}
    </div>
  );
}
