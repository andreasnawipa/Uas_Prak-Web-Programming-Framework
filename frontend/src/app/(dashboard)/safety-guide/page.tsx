import type { Metadata } from "next";
import { SafetyGuideView } from "@/components/features/guide/safety-guide-view";

export const metadata: Metadata = { title: "Safety Guide" };

export default function Page() {
  return <SafetyGuideView />;
}
