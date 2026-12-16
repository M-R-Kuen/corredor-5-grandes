import type { Metadata } from "next";
import Nav from "@/components/Nav";
import RouteMap from "@/components/RouteMap";

export const metadata: Metadata = {
  title: "Recorrido 360° — Corredor de los 5 Grandes",
  description: "El Camino de la Costa, de Viedma a San Antonio Este, punto por punto en 360°.",
};

export default function RecorridoPage() {
  return (
    <main style={{ position: "relative" }}>
      <div className="page-nav">
        <Nav active="recorrido" />
      </div>
      <RouteMap />
    </main>
  );
}
