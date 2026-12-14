"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { useDebounce } from "@/hooks/use-debounce";
import { useToast } from "@/components/ui/toast";
import { PageHeader, Panel } from "@/components/ui/panel";
import { Input, Select, Field } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import { apiFetch, ApiClientError, qs } from "@/lib/api-client";
import { formatDate } from "@/lib/utils";
import { useCurrentUser } from "@/components/layout/app-shell";
import type { Paginated } from "@/types";

import { ROLES, ROLE_LABEL, type Role } from "@/lib/constants";

interface Row { id: string; name: string; email: string; role: Role; status: "ACTIVE" | "SUSPENDED"; createdAt: string; _count: { scans: number; reports: number; attempts: number }; progress: { xp: number; level: number } | null }

export function AdminUsers() {
  const me = useCurrentUser();
  const toast = useToast();
  const [q, setQ] = useState(""); const [role, setRole] = useState(""); const [status, setStatus] = useState(""); const [page, setPage] = useState(1);
  const dq = useDebounce(q);
  const { data, error, loading, reload } = useApi<Paginated<Row>>(`/api/admin/users${qs({ q: dq, role, status, page, pageSize: 10 })}`);
  const [sel, setSel] = useState<Row | null>(null);
  const [newRole, setNewRole] = useState<Role>("USER");
  const [newStatus, setNewStatus] = useState<"ACTIVE" | "SUSPENDED">("ACTIVE");
  const [saving, setSaving] = useState(false);

  function open(r: Row) { setSel(r); setNewRole(r.role); setNewStatus(r.status); }

  async function save() {
    if (!sel) return;
    const body: Record<string, string> = {};
    if (newRole !== sel.role) body.role = newRole;
    if (newStatus !== sel.status) body.status = newStatus;
    if (!Object.keys(body).length) { setSel(null); return; }
    setSaving(true);
    try {
      await apiFetch(`/api/admin/users/${sel.id}`, { method: "PATCH", json: body });
      toast.push("success", "Pengguna diperbarui.");
      setSel(null); reload();
    } catch (e) { toast.push("error", e instanceof ApiClientError ? e.message : "Gagal menyimpan."); }
    finally { setSaving(false); }
  }

  const isSelf = sel?.id === me.id;
  return (
    <div>
      <PageHeader title="User Management" description="Kelola akun, peran, dan status pengguna. Perubahan dicatat di Activity Logs." />
      <Panel padded={false}>
        <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-3">
          <div className="relative"><Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" /><Input aria-label="Cari" placeholder="Cari nama atau email" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} className="pl-9" /></div>
          <Select aria-label="Filter role" value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}><option value="">Semua role</option>{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</Select>
          <Select aria-label="Filter status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="">Semua status</option><option value="ACTIVE">Aktif</option><option value="SUSPENDED">Diblokir</option></Select>
        </div>
        {error ? <ErrorState message={error} onRetry={reload} /> : loading && !data ? <TableSkeleton /> : !data || data.items.length === 0 ? <EmptyState title="Tidak ada pengguna" description="Ubah kata kunci atau filter." /> : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="border-b border-line text-xs text-slate-400"><tr><th className="px-5 py-3 font-medium">Pengguna</th><th className="px-3 py-3 font-medium">Role</th><th className="px-3 py-3 font-medium">Status</th><th className="px-3 py-3 font-medium">Level</th><th className="px-3 py-3 font-medium">Aktivitas</th><th className="px-3 py-3 font-medium">Bergabung</th><th className="px-5 py-3" /></tr></thead>
                <tbody className={loading ? "opacity-60" : ""}>
                  {data.items.map((u) => (
                    <tr key={u.id} className="border-b border-line/60 hover:bg-ink-700/40">
                      <td className="px-5 py-3"><p className="font-medium text-slate-100">{u.name}</p><p className="text-xs text-slate-500">{u.email}</p></td>
                      <td className="px-3 py-3"><Badge tone={u.role === "USER" ? "neutral" : "info"}>{ROLE_LABEL[u.role]}</Badge></td>
                      <td className="px-3 py-3"><Badge tone={u.status === "ACTIVE" ? "low" : "high"}>{u.status === "ACTIVE" ? "Aktif" : "Diblokir"}</Badge></td>
                      <td className="px-3 py-3 text-slate-300">{u.progress?.level ?? 1} <span className="text-xs text-slate-500">({u.progress?.xp ?? 0} XP)</span></td>
                      <td className="px-3 py-3 text-xs text-slate-400">{u._count.scans} analisis · {u._count.attempts} jawaban · {u._count.reports} laporan</td>
                      <td className="whitespace-nowrap px-3 py-3 text-xs text-slate-400">{formatDate(u.createdAt)}</td>
                      <td className="px-5 py-3 text-right"><Button variant="secondary" size="sm" onClick={() => open(u)}>Detail</Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onPage={setPage} />
          </>
        )}
      </Panel>

      <Modal open={!!sel} onClose={() => setSel(null)} title="Detail pengguna">
        {sel && (
          <div className="space-y-4">
            <div><p className="font-medium text-white">{sel.name}</p><p className="text-sm text-slate-400">{sel.email}</p><p className="mt-1 text-xs text-slate-500">Bergabung {formatDate(sel.createdAt)} · Level {sel.progress?.level ?? 1} · {sel._count.scans} analisis · {sel._count.attempts} jawaban · {sel._count.reports} laporan</p></div>
            {isSelf ? <p className="rounded-lg bg-ink-900 px-3 py-2 text-sm text-slate-400">Ini akunmu sendiri; role dan status tidak dapat diubah dari sini.</p> : (
              <>
                <Field label="Role" htmlFor="role"><Select id="role" value={newRole} onChange={(e) => setNewRole(e.target.value as Role)}>{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</Select></Field>
                <Field label="Status akun" htmlFor="status" hint="Akun yang diblokir tidak dapat login dan sesinya langsung tidak berlaku."><Select id="status" value={newStatus} onChange={(e) => setNewStatus(e.target.value as "ACTIVE" | "SUSPENDED")}><option value="ACTIVE">Aktif</option><option value="SUSPENDED">Diblokir</option></Select></Field>
                {newRole === "ADMIN" && sel.role !== "ADMIN" && <p className="text-xs text-amber-300">Admin dapat mengelola pengguna, laporan, aturan, dan challenge.</p>}
                <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setSel(null)}>Batal</Button><Button onClick={save} loading={saving}>Simpan</Button></div>
              </>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
