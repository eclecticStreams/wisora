import "@fontsource-variable/manrope";
import "./globals.css";
import type { Metadata } from "next";
import { AuthProvider } from "../features/auth/auth-context";
export const metadata: Metadata = { title: "Wisora", description: "Your calm personal operating system", manifest: "/manifest.webmanifest" };
export default function RootLayout({ children }: Readonly<{children: React.ReactNode}>) { return <html lang="en"><body><AuthProvider>{children}</AuthProvider></body></html>; }
