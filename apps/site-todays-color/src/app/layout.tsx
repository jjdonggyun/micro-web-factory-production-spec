import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Today's Color",
  description: "Find a daily color card without entering personal information.",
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
