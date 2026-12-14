import type { Metadata } from "next";
import { ChallengeView } from "@/components/features/challenge/challenge-view";

export const metadata: Metadata = { title: "Scam Challenge" };

export default function Page() {
  return <ChallengeView />;
}
