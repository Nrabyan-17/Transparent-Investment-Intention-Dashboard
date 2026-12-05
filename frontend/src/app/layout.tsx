import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Transparent Investment Intention",
  description:
    "Transparent investor risk-profile prediction with explainable AI.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
