import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ToastProvider } from "@/components/ui/toast";

export const metadata: Metadata = {
  title: { default: "TRUSTGUARD — Think Before You Trust", template: "%s · TRUSTGUARD" },
  description: "Kenali pesan mencurigakan, periksa tautan, dan pelajari keamanan digital bersama TRUSTGUARD.",
};

export const viewport: Viewport = { themeColor: "#0a1428" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-ink-900 text-slate-300">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
