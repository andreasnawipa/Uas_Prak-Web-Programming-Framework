import type { Metadata } from "next";
import { AdminReports } from "@/components/features/admin/admin-reports";

export const metadata: Metadata = { title: "Admin · Reports" };

export default function Page() {
  return <AdminReports />;
}
