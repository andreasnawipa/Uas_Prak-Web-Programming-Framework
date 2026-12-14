"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { registerSchema } from "@/lib/validation/auth";

type Errors = Partial<Record<"name" | "email" | "password" | "confirmPassword", string>>;

export function RegisterForm() {
  const router = useRouter();
  const [values, setValues] = useState({ name: "", email: "", password: "", confirmPassword: "" });
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const set = (k: keyof typeof values) => (e: React.ChangeEvent<HTMLInputElement>) => setValues((v) => ({ ...v, [k]: e.target.value }));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const parsed = registerSchema.safeParse(values);
    if (!parsed.success) {
      const f = parsed.error.flatten().fieldErrors;
      setErrors({ name: f.name?.[0], email: f.email?.[0], password: f.password?.[0], confirmPassword: f.confirmPassword?.[0] });
      return;
    }
    setErrors({});
    setLoading(true);
    try {
      await apiFetch("/api/register", { method: "POST", json: parsed.data });
      try {
        await apiFetch("/api/auth/login", { method: "POST", json: { email: parsed.data.email, password: parsed.data.password } });
      } catch {
        router.push("/login");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      if (err instanceof ApiClientError) {
        const f = err.fieldErrors;
        setErrors({ name: f.name?.[0], email: f.email?.[0], password: f.password?.[0], confirmPassword: f.confirmPassword?.[0] });
        setFormError(err.message);
      } else setFormError("Pendaftaran gagal. Coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-white">Buat akun TRUSTGUARD</h1>
        <p className="mt-1 text-sm text-slate-400">Gratis. Mulai periksa pesan dan tautan mencurigakan.</p>
      </div>
      {formError && <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">{formError}</p>}
      <Field label="Nama" htmlFor="name" error={errors.name}><Input id="name" autoComplete="name" value={values.name} onChange={set("name")} /></Field>
      <Field label="Email" htmlFor="email" error={errors.email}><Input id="email" type="email" autoComplete="email" value={values.email} onChange={set("email")} placeholder="nama@email.com" /></Field>
      <Field label="Password" htmlFor="password" error={errors.password} hint="Minimal 8 karakter, memuat huruf dan angka.">
        <div className="relative">
          <Input id="password" type={show ? "text" : "password"} autoComplete="new-password" value={values.password} onChange={set("password")} className="pr-10" />
          <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Sembunyikan password" : "Tampilkan password"} className="absolute inset-y-0 right-2 flex items-center px-1 text-slate-400 hover:text-white">
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </Field>
      <Field label="Konfirmasi password" htmlFor="confirmPassword" error={errors.confirmPassword}>
        <Input id="confirmPassword" type={show ? "text" : "password"} autoComplete="new-password" value={values.confirmPassword} onChange={set("confirmPassword")} />
      </Field>
      <Button type="submit" loading={loading} className="w-full">Daftar</Button>
      <p className="text-center text-sm text-slate-400">Sudah punya akun? <Link href="/login" className="font-medium text-signal hover:underline">Masuk</Link></p>
    </form>
  );
}
