import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Micro Web Factory Control",
  description: "Production control plane for operating multiple micro web services.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
