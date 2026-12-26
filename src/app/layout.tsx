import type { Metadata } from "next";
import { AppInstaller } from "../components/app-installer";
import { appBootstrap } from "../lib/app-bootstrap";
import type { ReactNode } from "react";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";
import "./pro.css";
import "./public-site.css";

export const viewport = { themeColor: "#141416" };
export const metadata: Metadata = {
  icons: { apple: "/app-180.png" },
  appleWebApp: { capable: true, title: "ScopeCheck" },
  title: "ScopeCheck",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head><script dangerouslySetInnerHTML={{ __html: appBootstrap }} /></head>
      <body><AppInstaller>{children}</AppInstaller></body>
    </html>
  );
}
