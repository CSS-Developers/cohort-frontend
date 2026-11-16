import type { Metadata, Viewport } from "next";
import "./globals.css";
import OfflineRegistration from "../components/OfflineRegistration";
import OfflineBanner from "../components/OfflineBanner";
import WebVitals from "../components/WebVitals";
import { AuthProvider } from "../components/AuthProvider";
import { KobiBubble, KobiProvider } from "../components/KobiProvider";
import { LocaleProvider } from "../components/LocaleProvider";
import { PreferencesProvider, preferencesInitScript } from "../components/PreferencesProvider";
import SkipLink from "../components/SkipLink";
import { localeInitScript } from "../lib/i18n";
import { ThemeProvider, themeInitScript } from "../components/ThemeProvider";
import { ToastProvider } from "../../../../packages/ui/src/interactive";

export const metadata: Metadata = {
  title: { default: "Cohort Learn — technical skills that ship", template: "%s · Cohort Learn" },
  description: "Practice-first technical training with in-browser labs, mentor-reviewed projects and certification readiness.",
  applicationName: "Cohort Learn",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Cohort Learn" },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7fafb" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1420" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-GH" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <script dangerouslySetInnerHTML={{ __html: preferencesInitScript }} />
        <script dangerouslySetInnerHTML={{ __html: localeInitScript }} />
      </head>
      <body>
        <OfflineRegistration />
        <WebVitals />
        <ThemeProvider>
          <PreferencesProvider>
            <LocaleProvider>
              <SkipLink />
              <AuthProvider>
                <ToastProvider>
                  <KobiProvider>
                    <div id="main-content" tabIndex={-1}>
                      {children}
                    </div>
                    <OfflineBanner />
                    <KobiBubble />
                  </KobiProvider>
                </ToastProvider>
              </AuthProvider>
            </LocaleProvider>
          </PreferencesProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
