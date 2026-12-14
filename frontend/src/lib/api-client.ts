import type { ApiEnvelope } from "@/types";

export class ApiClientError extends Error {
  status: number;
  code: string;
  fieldErrors: Record<string, string[]>;
  constructor(status: number, code: string, message: string, fieldErrors: Record<string, string[]> = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

type Options = Omit<RequestInit, "body"> & { json?: unknown; body?: BodyInit | null };

export async function apiFetch<T>(url: string, options: Options = {}): Promise<T> {
  const { json, headers, ...rest } = options;
  const init: RequestInit = { ...rest, headers: { ...(json !== undefined ? { "Content-Type": "application/json" } : {}), ...headers } };
  if (json !== undefined) init.body = JSON.stringify(json);

  let res: Response;
  try {
    res = await fetch(url, init);
  } catch {
    throw new ApiClientError(0, "NETWORK", "Tidak dapat terhubung ke server. Periksa koneksi internet lalu coba lagi.");
  }

  let payload: ApiEnvelope<T> | null = null;
  try {
    payload = (await res.json()) as ApiEnvelope<T>;
  } catch {
    /* body kosong / bukan JSON */
  }

  if (!res.ok || !payload?.success) {
    const err = payload?.error;
    const details = err?.details as { fieldErrors?: Record<string, string[]> } | undefined;
    if (res.status === 401 && typeof window !== "undefined" && !url.startsWith("/api/register") && !url.startsWith("/api/auth/")) {
      window.location.href = `/login?callbackUrl=${encodeURIComponent(window.location.pathname)}`;
    }
    throw new ApiClientError(res.status, err?.code ?? "ERROR", err?.message ?? "Terjadi kesalahan pada server.", details?.fieldErrors ?? {});
  }
  return payload.data as T;
}

export function qs(params: Record<string, string | number | boolean | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}
