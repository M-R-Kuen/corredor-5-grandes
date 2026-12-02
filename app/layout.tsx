import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Corredor de los 5 Grandes — Río Negro",
  description: "Orcas, ballenas, delfines, tiburones y lobos marinos en 130 km de costa protegida. Recorrelo en 360°.",
};
export const viewport: Viewport = { themeColor: "#0b2232" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
