import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "WPS · AI Productivity Report",
  description: "Wildlife Protection Solutions — AI tool usage and productivity dashboard",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
