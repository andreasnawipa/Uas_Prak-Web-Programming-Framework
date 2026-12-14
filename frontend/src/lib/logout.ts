import { apiFetch } from "@/lib/api-client";

export async function logout(redirectTo?: string) {
  try {
    await apiFetch("/api/auth/logout", { method: "POST" });
  } finally {
    if (redirectTo) window.location.href = redirectTo;
  }
}
