import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/components/providers";
// Start DB monitor only on server-side
if (typeof window === "undefined") {
  void import("@/lib/db-monitor").then((m) => m.startMonitoring()).catch((e) => console.error("Failed to start DB monitor:", e));
}

// Use system font fallbacks to avoid remote Google font fetching during build
const fontVariables = {
  "--font-geist-sans": 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", "Liberation Sans", sans-serif',
  "--font-geist-mono": 'SFMono-Regular, Menlo, Monaco, "Roboto Mono", "Courier New", monospace',
} as Record<string, string>;

export const metadata: Metadata = {
  title: {
      default: "CHAFFEY BANK - Online Banking",
      template: "%s | CHAFFEY BANK",
  },
  description:
      "CHAFFEY BANK - Your trusted online banking solution. Manage accounts, transfers, payments, cards, and more securely.",
  keywords: ["banking", "online banking", "transfers", "payments", "savings"],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`antialiased`} style={fontVariables as React.CSSProperties}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
