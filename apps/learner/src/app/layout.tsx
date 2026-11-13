import type { Metadata } from "next";
import "./globals.css";
import OfflineRegistration from "../components/OfflineRegistration";
export const metadata: Metadata = { title: "Cohort | Technical skills for real opportunities.", description: "KNUST-accredited technical learning paths." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body><OfflineRegistration />{children}</body></html>; }
