import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";
import { StaffShell } from "@/components/staff-shell";

export const metadata: Metadata = {
  title: { default: "Cohort Learn Staff", template: "%s · Cohort Learn Staff" },
  robots: { index: false, follow: false },
  icons: { icon: "/icon.svg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Providers>
          <StaffShell>{children}</StaffShell>
        </Providers>
      </body>
    </html>
  );
}
