import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "song_lp — Private Media & Storage Dashboard",
  description:
    "Private authenticated media vault for personal music, photos, links, and notes.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="dark" data-accent="emerald">
      <body>{children}</body>
    </html>
  );
}
