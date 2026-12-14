"use client";

import { createContext, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logout } from "@/lib/logout";
import { LogOut, Menu, ShieldCheck, X, ArrowLeftRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { ROLE_LABEL } from "@/lib/constants";
import type { SessionUser } from "@/types";
import { Logo } from "./logo";
import { ADMIN_NAV, USER_NAV, isActive } from "./nav-config";

const UserCtx = createContext<SessionUser | null>(null);
export function useCurrentUser(): SessionUser {
  const u = useContext(UserCtx);
  if (!u) throw new Error("useCurrentUser harus dipakai di dalam AppShell");
  return u;
}

function NavList({ variant, onNavigate }: { variant: "user" | "admin"; onNavigate?: () => void }) {
  const pathname = usePathname();
  const items = variant === "admin" ? ADMIN_NAV : USER_NAV;
  return (
    <nav aria-label="Navigasi utama" className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4">
      {items.map((item) => {
        const active = isActive(item, pathname);
        const Icon = item.icon;
        return (
          <Link key={item.href} href={item.href} onClick={onNavigate} aria-current={active ? "page" : undefined}
            className={cn("group flex items-center gap-3 rounded-lg border-l-2 px-3 py-2 text-sm transition-colors", active ? "border-signal bg-signal/10 font-medium text-white" : "border-transparent text-slate-400 hover:bg-ink-700 hover:text-slate-100")}>
            <Icon className={cn("h-4 w-4", active ? "text-signal" : "text-slate-500 group-hover:text-slate-300")} aria-hidden />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function SidebarFooter({ variant, user }: { variant: "user" | "admin"; user: SessionUser }) {
  return (
    <div className="space-y-2 border-t border-line p-3">
      {user.role === "ADMIN" && (
        <Link href={variant === "admin" ? "/dashboard" : "/admin"} className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-slate-400 hover:bg-ink-700 hover:text-slate-100">
          {variant === "admin" ? <ArrowLeftRight className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
          {variant === "admin" ? "Kembali ke aplikasi" : "Buka Admin Panel"}
        </Link>
      )}
      <p className="px-3 text-[11px] leading-snug text-slate-500">Think Before You Trust</p>
    </div>
  );
}

export function AppShell({ variant, user, children }: { variant: "user" | "admin"; user: SessionUser; children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const items = variant === "admin" ? ADMIN_NAV : USER_NAV;
  const current = items.find((i) => isActive(i, pathname));

  useEffect(() => setOpen(false), [pathname]);

  return (
    <UserCtx.Provider value={user}>
      <div className="min-h-screen lg:pl-64">
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-line bg-ink-950 lg:flex">
          <div className="flex h-16 items-center border-b border-line px-5"><Logo href={variant === "admin" ? "/admin" : "/dashboard"} /></div>
          {variant === "admin" && <p className="px-6 pt-4 text-xs font-medium text-cyan-300">Admin Panel</p>}
          <NavList variant={variant} />
          <SidebarFooter variant={variant} user={user} />
        </aside>

        {open && (
          <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu navigasi">
            <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
            <aside className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] animate-rise flex-col border-r border-line bg-ink-950">
              <div className="flex h-16 items-center justify-between border-b border-line px-5">
                <Logo href={variant === "admin" ? "/admin" : "/dashboard"} />
                <button aria-label="Tutup menu" onClick={() => setOpen(false)} className="rounded p-1.5 text-slate-400 hover:bg-ink-700"><X className="h-5 w-5" /></button>
              </div>
              <NavList variant={variant} onNavigate={() => setOpen(false)} />
              <SidebarFooter variant={variant} user={user} />
            </aside>
          </div>
        )}

        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line bg-ink-900/90 px-4 backdrop-blur sm:px-6">
          <button aria-label="Buka menu" onClick={() => setOpen(true)} className="rounded-lg p-2 text-slate-300 hover:bg-ink-700 lg:hidden"><Menu className="h-5 w-5" /></button>
          <p className="text-sm font-medium text-slate-300">{current?.label ?? "TRUSTGUARD"}</p>
          <div className="ml-auto flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium leading-tight text-white">{user.name}</p>
              <p className="text-xs text-slate-500">{ROLE_LABEL[user.role]}</p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-ink-700 text-sm font-semibold text-signal" aria-hidden>{user.name.slice(0, 1).toUpperCase()}</div>
            <button onClick={() => void logout("/")} className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-slate-400 hover:bg-ink-700 hover:text-white" aria-label="Keluar">
              <LogOut className="h-4 w-4" /><span className="hidden md:inline">Keluar</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      </div>
    </UserCtx.Provider>
  );
}
