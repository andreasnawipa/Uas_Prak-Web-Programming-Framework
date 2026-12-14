import { z } from "zod";
import { REPORT_STATUSES } from "../constants";
import { dateOnlySchema, idSchema, paginationSchema, searchSchema } from "./common";

export const createReportSchema = z.object({
  categoryId: idSchema,
  title: z.string().trim().min(5, "Judul minimal 5 karakter").max(150),
  description: z.string().trim().min(20, "Deskripsi minimal 20 karakter").max(4000),
  incidentDate: dateOnlySchema.refine(
    (d) => new Date(`${d}T00:00:00.000Z`).getTime() <= Date.now() + 24 * 3600 * 1000,
    "Tanggal kejadian tidak boleh di masa depan",
  ),
});

export const reportListQuerySchema = paginationSchema.extend({
  status: z.enum(REPORT_STATUSES).optional(),
  q: searchSchema,
  category: idSchema.optional(),
});
