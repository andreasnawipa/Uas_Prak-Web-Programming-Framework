import type { Metadata } from "next";
import { ReportView } from "@/components/features/report/report-view";

export const metadata: Metadata = { title: "Report Scam" };

export default function Page() {
  return <ReportView />;
}
