import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cohort | Build skills. Change your story.",
  description: "A practical learning platform for people who are ready to grow.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
