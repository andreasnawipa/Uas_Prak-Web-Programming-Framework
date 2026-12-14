import type { Metadata } from "next";
import { AdminOverview } from "@/components/features/admin/admin-overview";

export const metadata: Metadata = { title: "Admin · Overview" };

export default function Page() {
  return <AdminOverview />;
}
