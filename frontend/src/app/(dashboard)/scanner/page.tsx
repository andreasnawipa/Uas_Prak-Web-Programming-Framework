import type { Metadata } from "next";
import { ScannerView } from "@/components/features/scanner/scanner-view";

export const metadata: Metadata = { title: "Scam Scanner" };

export default function Page() {
  return <ScannerView />;
}
