import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ritme. — To-do yang bikin harimu lebih ringan",
  description: "Atur tugas harian dengan tenang dan selesaikan satu per satu.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
