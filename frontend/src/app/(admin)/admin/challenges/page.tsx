import type { Metadata } from "next";
import { AdminChallenges } from "@/components/features/admin/admin-challenges";

export const metadata: Metadata = { title: "Admin · Challenges" };

export default function Page() {
  return <AdminChallenges />;
}
