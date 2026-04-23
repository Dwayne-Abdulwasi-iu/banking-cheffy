import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
// Start DB monitor only on server-side
if (typeof window === "undefined") {
  void import("@/lib/db-monitor").then((m) => m.startMonitoring()).catch((e) => console.error("Failed to start DB monitor:", e));
}

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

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
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
