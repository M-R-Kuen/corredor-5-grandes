// Geografía esquemática de la costa de Río Negro (Viedma → golfo San Matías).
// Coordenadas aproximadas [lat, lon]; alcanzan para un mapa ilustrado, no para navegar.

export const VIEW = { w: 1600, h: 900 };
const LON0 = -65.3;
const LAT0 = -40.3;
const K = VIEW.w / ((65.3 - 62.45) * Math.cos((41 * Math.PI) / 180));

export const project = (lat: number, lon: number): [number, number] => [
  (lon - LON0) * Math.cos((41 * Math.PI) / 180) * K,
  (LAT0 - lat) * K,
];

// Costa de este a oeste (el mar queda al sur y, en el golfo, al oeste)
export const COAST: [number, number][] = [
  [-40.86, -62.4], [-40.91, -62.52], [-40.96, -62.65], [-41.0, -62.72], [-41.035, -62.8], [-41.05, -62.82], [-41.07, -62.88],
  [-41.09, -62.95], [-41.12, -63.02], [-41.14, -63.07], [-41.165, -63.12], [-41.18, -63.2],
  [-41.185, -63.28], [-41.19, -63.4], [-41.175, -63.52], [-41.16, -63.62], [-41.15, -63.72],
  [-41.12, -63.83], [-41.1, -63.91], [-41.06, -64.0], [-41.02, -64.08], [-40.99, -64.16],
  [-40.95, -64.26], [-40.9, -64.38], [-40.86, -64.52], [-40.82, -64.64], [-40.8, -64.73],
  [-40.76, -64.78], [-40.735, -64.86], [-40.73, -64.95], [-40.76, -65.01], [-40.81, -65.08],
  [-40.9, -65.12], [-41.02, -65.13], [-41.15, -65.09], [-41.3, -65.06], [-41.5, -65.04], [-41.75, -65.03],
];

export const RIVER: [number, number][] = [
  [-40.2, -63.62], [-40.38, -63.45], [-40.55, -63.28], [-40.66, -63.18], [-40.74, -63.12], [-40.78, -63.05], [-40.81, -62.99], [-40.86, -62.93], [-40.93, -62.88],
  [-41.0, -62.83], [-41.035, -62.8],
];

export const VIEDMA: [number, number] = [-40.81, -62.99];

// Área del Corredor: costa de Punta Bermeja a Punta Mejillón + franja de mar (~25 km)
export const CORREDOR: [number, number][] = (() => {
  const a = COAST.findIndex(([la, lo]) => la === -41.165 && lo === -63.12);
  const b = COAST.findIndex(([la, lo]) => la === -40.99 && lo === -64.16);
  const shore = COAST.slice(a, b + 1);
  const off = shore
    .map(([la, lo], i) => {
      const t = i / (shore.length - 1);
      // mar afuera: hacia el sur en la costa abierta, hacia el suroeste cerca del golfo
      return [la - 0.16 + t * 0.04, lo - t * 0.06] as [number, number];
    })
    .reverse();
  return [...shore, ...off];
})();

const pts = (arr: [number, number][]) => arr.map(([la, lo]) => project(la, lo));

/** Curva suave (Catmull-Rom → Bézier) a partir de puntos ya proyectados. */
export function smooth(p: [number, number][], closed = false): string {
  if (p.length < 2) return "";
  const P = closed ? [p[p.length - 1], ...p, p[0], p[1]] : [p[0], ...p, p[p.length - 1]];
  let d = `M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`;
  for (let i = 1; i < P.length - 2; i++) {
    const [x0, y0] = P[i - 1], [x1, y1] = P[i], [x2, y2] = P[i + 1], [x3, y3] = P[i + 2];
    const c1 = [x1 + (x2 - x0) / 6, y1 + (y2 - y0) / 6];
    const c2 = [x2 - (x3 - x1) / 6, y2 - (y3 - y1) / 6];
    d += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  }
  return closed ? d + "Z" : d;
}

export const coastPath = smooth(pts(COAST));
export const riverPath = smooth(pts(RIVER));
// tierra: la costa + el borde superior del mapa
export const landPath = coastPath + `L${-20} ${VIEW.h + 20}L${-20} ${-20}L${VIEW.w + 20} ${-20}L${VIEW.w + 20} ${project(-40.86, -62.4)[1].toFixed(1)}Z`;
export const corredorPath = smooth(pts(CORREDOR), true);

// Ruta (Camino de la Costa): Viedma → El Cóndor por el río, luego la costa
// hasta San Antonio Este, corrida un poco tierra adentro.
export const ROUTE: [number, number][] = (() => {
  const a = COAST.findIndex(([la, lo]) => la === -41.05 && lo === -62.82);
  const b = COAST.findIndex(([la, lo]) => la === -40.8 && lo === -64.73);
  const coast = COAST.slice(a, b + 1).map(([la, lo]) => [la + 0.014, lo] as [number, number]);
  return [VIEDMA, [-40.86, -62.945], [-40.95, -62.89], [-41.02, -62.85], ...coast];
})();
export const routePath = smooth(pts(ROUTE));

// píxeles por km (1° de latitud ≈ 111 km)
export const PX_PER_KM = K / 111;

export const fmtLat = (v: number) => {
  const a = Math.abs(v), d = Math.floor(a), m = Math.round((a - d) * 60);
  return `${d}°${String(m).padStart(2, "0")}′S`;
};
export const fmtLon = (v: number) => {
  const a = Math.abs(v), d = Math.floor(a), m = Math.round((a - d) * 60);
  return `${d}°${String(m).padStart(2, "0")}′O`;
};
