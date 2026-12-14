import { cache } from "react";
import { cookies } from "next/headers";
import type { SessionUser } from "@/types";

/** Verifikasi sesi selalu dilakukan oleh API Go, sehingga blokir akun dan perubahan role langsung berlaku. */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const session = (await cookies()).get("tg_session");
  if (!session) return null;
  const res = await fetch(`${process.env.API_URL ?? "http://localhost:8080"}/api/v1/auth/me`, {
    headers: { cookie: `tg_session=${session.value}` },
    cache: "no-store",
  });
  if (!res.ok) return null;
  return ((await res.json()) as { data: SessionUser }).data;
});
