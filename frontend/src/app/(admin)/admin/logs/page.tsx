import type { Metadata } from "next";
import { AdminLogs } from "@/components/features/admin/admin-logs";

export const metadata: Metadata = { title: "Admin · Activity Logs" };

export default function Page() {
  return <AdminLogs />;
}
