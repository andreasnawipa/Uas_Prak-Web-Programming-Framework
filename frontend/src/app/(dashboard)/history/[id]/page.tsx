import type { Metadata } from "next";
import { HistoryDetailView } from "@/components/features/history/history-detail-view";

export const metadata: Metadata = { title: "Detail analisis" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <HistoryDetailView id={id} />;
}
