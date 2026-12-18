import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CampusOne — DBATU Second-Year IT Portal",
  description:
    "Digital academic portal for Second-Year Information Technology students at Dr. Babasaheb Ambedkar Technological University (DBATU).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#f6f7f9] text-slate-900">
        {children}
      </body>
    </html>
  );
}
