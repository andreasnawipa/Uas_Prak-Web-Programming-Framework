import { z } from "zod";

export const emailSchema = z.string().trim().toLowerCase().email("Format email tidak valid").max(191, "Email terlalu panjang");

export const passwordRule = z
  .string()
  .min(8, "Password minimal 8 karakter")
  .max(72, "Password maksimal 72 karakter")
  .regex(/[A-Za-z]/, "Password harus memuat huruf")
  .regex(/\d/, "Password harus memuat angka");

export const nameSchema = z.string().trim().min(2, "Nama minimal 2 karakter").max(80, "Nama maksimal 80 karakter");

export const registerSchema = z
  .object({
    name: nameSchema,
    email: emailSchema,
    password: passwordRule,
    confirmPassword: z.string().min(1, "Konfirmasi password wajib diisi"),
  })
  .refine((d) => d.password === d.confirmPassword, { path: ["confirmPassword"], message: "Konfirmasi password tidak sama" });

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password wajib diisi").max(72),
});

export const profileUpdateSchema = z
  .object({ name: nameSchema.optional(), autoSaveScans: z.boolean().optional() })
  .refine((d) => d.name !== undefined || d.autoSaveScans !== undefined, { message: "Tidak ada perubahan yang dikirim" });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Password saat ini wajib diisi").max(72),
    newPassword: passwordRule,
    confirmPassword: z.string().min(1, "Konfirmasi password wajib diisi"),
  })
  .refine((d) => d.newPassword === d.confirmPassword, { path: ["confirmPassword"], message: "Konfirmasi password tidak sama" })
  .refine((d) => d.newPassword !== d.currentPassword, { path: ["newPassword"], message: "Password baru harus berbeda dari password lama" });

export type RegisterInput = z.infer<typeof registerSchema>;
