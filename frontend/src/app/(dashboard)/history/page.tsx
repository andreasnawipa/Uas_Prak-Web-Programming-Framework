import type { Metadata } from "next";
import { HistoryView } from "@/components/features/history/history-view";

export const metadata: Metadata = { title: "Scan History" };

export default function Page() {
  return <HistoryView />;
}
