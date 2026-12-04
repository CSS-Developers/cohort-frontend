import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "./providers";
import { themeBootScript } from "@/lib/prefs";

export const metadata: Metadata = {
  title: { default: "Cohort Learn", template: "%s · Cohort Learn" },
  description: "Practice-first tech career tracks, from complete beginner to certification-ready.",
  manifest: "/manifest.webmanifest",
  icons: { icon: [{ url: "/favicon.ico", sizes: "any" }, { url: "/icons/favicon-64.png", sizes: "64x64" }], apple: "/icons/icon-192.png" },
  appleWebApp: { capable: true, title: "Cohort Learn", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFFFFF" },
    { media: "(prefers-color-scheme: dark)", color: "#0F1420" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      {/*
        No <head> element here: Next adds its own head tags. When a page arrived in one piece (common
        once the service worker is active), rendering our own <head> made React hydrate the body
        against head tags and fail with error #418 about 1 load in 15. The theme script still runs
        before any content paints as the first thing in <body>.
      */}
      <body suppressHydrationWarning>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
