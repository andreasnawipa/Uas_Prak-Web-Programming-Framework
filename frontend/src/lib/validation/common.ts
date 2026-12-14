import { z } from "zod";
import type { Paginated } from "@/types";

export const idSchema = z.string().trim().min(1, "ID wajib diisi").max(40);

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

export const dateOnlySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD");
export const searchSchema = z.string().trim().max(100).optional();

export function toPage<T>(items: T[], total: number, page: number, pageSize: number): Paginated<T> {
  return { items, page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}
