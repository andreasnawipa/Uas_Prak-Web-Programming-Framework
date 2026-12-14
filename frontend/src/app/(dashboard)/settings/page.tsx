import type { Metadata } from "next";
import { SettingsView } from "@/components/features/profile/settings-view";

export const metadata: Metadata = { title: "Settings" };

export default function Page() {
  return <SettingsView />;
}
