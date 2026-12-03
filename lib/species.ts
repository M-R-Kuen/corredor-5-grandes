// Las 5 especies del Corredor. Textos y ubicaciones son borradores:
// confirmarlos con Bordato / la Fundación antes de publicar.
// `place` ubica la nube de partículas en el mundo 3D (el animal va centrado):
//   x, y  → centro (el nivel del mar está en y ≈ 0.38)
//   width → ancho del animal en unidades de mundo
//   tilt  → inclinación en radianes
//   flip  → 1 como el dibujo, -1 espejado
export type Species = {
  id: string;
  n: string;
  name: string;
  sci: string;
  where: string;
  coords: string;
  depth: number; // metros (indicador del profundímetro)
  place: { x: number; y: number; width: number; tilt: number; flip: number };
};

export const SPECIES: Species[] = [
  {
    id: "lobo",
    n: "01",
    name: "Lobo marino de un pelo",
    sci: "Otaria flavescens",
    where: "Lobería Punta Bermeja",
    coords: "41°09′S  63°05′W",
    depth: 2,
    place: { x: 0.1, y: -0.55, width: 4.0, tilt: 0, flip: 1 },
  },
  {
    id: "delfin",
    n: "02",
    name: "Delfín",
    sci: "Tursiops truncatus",
    where: "Costa de El Cóndor",
    coords: "41°03′S  62°49′W",
    depth: 6,
    place: { x: 0, y: -0.55, width: 4.8, tilt: 0.04, flip: 1 },
  },
  {
    id: "orca",
    n: "03",
    name: "Orca",
    sci: "Orcinus orca",
    where: "Punta Bermeja",
    coords: "41°09′S  63°05′W",
    depth: 10,
    place: { x: 0.1, y: -0.45, width: 4.3, tilt: 0, flip: 1 },
  },
  {
    id: "ballena",
    n: "04",
    name: "Ballena franca austral",
    sci: "Eubalaena australis",
    where: "Golfo San Matías",
    coords: "41°00′S  64°10′W",
    depth: 16,
    place: { x: 0, y: -0.95, width: 6.0, tilt: 0, flip: 1 },
  },
  {
    id: "tiburon",
    n: "05",
    name: "Tiburón",
    sci: "Carcharhinus brachyurus",
    where: "Bahía Creek",
    coords: "41°06′S  63°55′W",
    depth: 32,
    place: { x: 0, y: -1.45, width: 5.0, tilt: -0.05, flip: 1 },
  },
];
