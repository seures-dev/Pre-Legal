import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { LEGAL_DISCLAIMER } from "@/lib/disclaimer";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Pre-Legal",
  description:
    "Pre-Legal: Empowering businesses with automated, pre-vetted legal documents before the attorney review.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        <footer className="border-t border-black/[.08] px-6 py-4 text-center text-xs text-zinc-500 dark:border-white/[.145] dark:text-zinc-400">
          {LEGAL_DISCLAIMER}
        </footer>
      </body>
    </html>
  );
}
