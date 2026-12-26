import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Geist, Geist_Mono } from "next/font/google";

import { ThemeProvider } from "@/components/theme-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { GooeyToaster } from "@/components/ui/gooey-notice";
import { Toaster } from "@/components/ui/sonner";

import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const siteUrl = "https://lade.sergushkin.dev";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Lade", template: "%s · Lade" },
  description: "File transfer for teams that ship heavy work.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "Lade",
    description: "File transfer for teams that ship heavy work.",
    url: siteUrl,
    siteName: "Lade",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <ThemeProvider>
          <TooltipProvider>
            {children}
            <Toaster />
            <GooeyToaster />
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
