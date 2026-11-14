import type { Metadata, Viewport } from "next";
import "./globals.css";
import OfflineRegistration from "../components/OfflineRegistration";
import { AuthProvider } from "../components/AuthProvider";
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
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>
        <OfflineRegistration />
        <ThemeProvider>
          <AuthProvider>
            <ToastProvider>
              <div id="main-content" tabIndex={-1}>
                {children}
              </div>
            </ToastProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
