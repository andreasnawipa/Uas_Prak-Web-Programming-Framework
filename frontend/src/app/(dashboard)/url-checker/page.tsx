import type { Metadata } from "next";
import { UrlCheckerView } from "@/components/features/url/url-checker-view";

export const metadata: Metadata = { title: "URL Checker" };

export default function Page() {
  return <UrlCheckerView />;
}
