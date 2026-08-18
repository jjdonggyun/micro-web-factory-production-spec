import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Today's Color",
  description: "A production-ready reference micro web shell for Micro Web Factory.",
  alternates: {
    canonical: "/",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
