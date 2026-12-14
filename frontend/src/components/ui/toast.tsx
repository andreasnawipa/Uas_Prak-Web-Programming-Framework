"use client";

import { createContext, useCallback, useContext, useState } from "react";
import { CheckCircle2, AlertTriangle, X } from "lucide-react";
import { cn } from "@/lib/utils";

type Toast = { id: number; type: "success" | "error"; message: string };
const Ctx = createContext<{ push: (type: Toast["type"], message: string) => void }>({ push: () => {} });

export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((type: Toast["type"], message: string) => {
    const id = Date.now() + Math.random();
    setItems((s) => [...s, { id, type, message }]);
    setTimeout(() => setItems((s) => s.filter((t) => t.id !== id)), 4500);
  }, []);

  return (
    <Ctx.Provider value={{ push }}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-[min(92vw,360px)] flex-col gap-2" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} role="status" className={cn("pointer-events-auto flex animate-rise items-start gap-3 rounded-lg border px-4 py-3 text-sm shadow-lg", t.type === "success" ? "border-emerald-500/30 bg-ink-800 text-emerald-100" : "border-rose-500/30 bg-ink-800 text-rose-100")}>
            {t.type === "success" ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />}
            <span className="flex-1">{t.message}</span>
            <button aria-label="Tutup" onClick={() => setItems((s) => s.filter((x) => x.id !== t.id))}><X className="h-4 w-4 opacity-60 hover:opacity-100" /></button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
