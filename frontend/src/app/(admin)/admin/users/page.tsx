import type { Metadata } from "next";
import { AdminUsers } from "@/components/features/admin/admin-users";

export const metadata: Metadata = { title: "Admin · Users" };

export default function Page() {
  return <AdminUsers />;
}
