import type { Metadata } from "next";
import { Pixelify_Sans } from "next/font/google";
import { Suspense, type ReactNode } from "react";
import Navbar from "@/components/Navbar";
import "./globals.css";

const pixelifySans = Pixelify_Sans({
  variable: "--font-pixelify",
  subsets: ["latin"],
  weight: "400",
});

export const metadata: Metadata = {
  title: "MineSearch",
  description: "Search anything around Minecraft",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${pixelifySans.variable} h-full`}>
      <body className="flex min-h-full flex-col">
        <Suspense fallback={<div className="h-16 shadow-brand" />}>
          <Navbar />
        </Suspense>
        <main className="flex-1">{children}</main>
      </body>
    </html>
  );
}
