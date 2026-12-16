// Puntos del recorrido 360. Coordenadas aproximadas; km según el mapa del
// Camino de la Costa (Viedma = km 0). Las especies de cada punto son borradores.
//
// Para conectar el material de Yoyi, completar UNO de estos campos por punto:
//   tourUrl → link a un tour de 3DVista (se abre embebido)
//   src     → archivo 360: imagen equirectangular (.jpg) o video 360 (.mp4)
// Mientras estén vacíos, el visor muestra un 360 de prueba.
export type StopKind = "pano" | "video";

export type Stop = {
  id: string;
  name: string;
  km: number;
  lat: number;
  lon: number;
  kind: StopKind;
  soon?: boolean;
  label?: "above" | "below" | "left" | "right";
  species?: string[];
  tourUrl?: string;
  src?: string;
};

export const STOPS: Stop[] = [
  { id: "el-condor", label: "above", name: "El Cóndor", km: 30, lat: -41.05, lon: -62.82, kind: "pano", species: ["Delfín", "Lobo marino"] },
  { id: "el-espigon", label: "right", name: "El Espigón", km: 46, lat: -41.09, lon: -62.95, kind: "pano", species: ["Delfín"] },
  { id: "loberia", label: "above", name: "La Lobería", km: 60, lat: -41.14, lon: -63.07, kind: "video", species: ["Lobo marino", "Orca"] },
  { id: "punta-bermeja", label: "below", name: "Punta Bermeja", km: 63, lat: -41.165, lon: -63.12, kind: "video", species: ["Lobo marino", "Orca"] },
  { id: "bahia-creek", label: "below", name: "Bahía Creek", km: 130, lat: -41.1, lon: -63.91, kind: "pano", soon: true, species: ["Tiburón"] },
  { id: "caleta-loros", label: "right", name: "Caleta de los Loros", km: 145, lat: -41.02, lon: -64.08, kind: "pano", soon: true, species: ["Delfín", "Tiburón"] },
  { id: "punta-mejillon", label: "above", name: "Punta Mejillón", km: 158, lat: -40.99, lon: -64.16, kind: "pano", soon: true, species: ["Ballena franca"] },
  { id: "sae", label: "above", name: "San Antonio Este", km: 210, lat: -40.8, lon: -64.73, kind: "pano", species: ["Ballena franca", "Delfín"] },
];
