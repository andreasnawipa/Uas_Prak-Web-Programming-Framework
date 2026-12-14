import type { Metadata } from "next";
import { AdminRules } from "@/components/features/admin/admin-rules";

export const metadata: Metadata = { title: "Admin · Detection Rules" };

export default function Page() {
  return <AdminRules />;
}
