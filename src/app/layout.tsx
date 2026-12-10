import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Apex Sports Club | Centralized Club Management Platform",
  description:
    "Manage teams, training schedules, conflict-free facility bookings, events, RSVPs, team chat, and AI scheduling assistance.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}
