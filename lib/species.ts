// Las 5 especies del Corredor. Los textos son borradores: confirmarlos con
// Bordato / la Fundación antes de publicar.
// `place` ubica la nube de partículas en el mundo 3D:
//   x, y  → centro (el nivel del mar está en y ≈ 0.38)
//   width → ancho del animal en unidades de mundo
//   tilt  → inclinación en radianes
//   flip  → 1 mira a la izquierda (como el dibujo), -1 espejado
export type Species = {
  id: string;
  n: string;
  name: string;
  sci: string;
  fact: string;
  depth: number; // metros (indicador del profundímetro)
  place: { x: number; y: number; width: number; tilt: number; flip: number };
};

export const SPECIES: Species[] = [
  {
    id: "lobo",
    n: "01",
    name: "Lobo marino de un pelo",
    sci: "Otaria flavescens",
    fact: "La lobería de Punta Bermeja es una de sus colonias continentales más importantes.",
    depth: 2,
    place: { x: 1.35, y: -0.2, width: 3.1, tilt: 0, flip: 1 },
  },
  {
    id: "delfin",
    n: "02",
    name: "Delfín",
    sci: "Tursiops truncatus",
    fact: "Se lo ve en grupos cerca de la costa, siguiendo cardúmenes.",
    depth: 6,
    place: { x: 1.2, y: -0.28, width: 3.7, tilt: 0.12, flip: 1 },
  },
  {
    id: "orca",
    n: "03",
    name: "Orca",
    sci: "Orcinus orca",
    fact: "Recorre la costa rionegrina y caza cerca de las loberías.",
    depth: 10,
    place: { x: 1.15, y: -0.15, width: 4.1, tilt: 0.02, flip: 1 },
  },
  {
    id: "ballena",
    n: "04",
    name: "Ballena franca austral",
    sci: "Eubalaena australis",
    fact: "Llega al golfo San Matías entre el invierno y la primavera.",
    depth: 16,
    place: { x: 1.1, y: -0.42, width: 4.7, tilt: -0.03, flip: 1 },
  },
  {
    id: "tiburon",
    n: "05",
    name: "Tiburón",
    sci: "Carcharhinus brachyurus y otros",
    fact: "El corredor monitorea sus movimientos con marcas satelitales.",
    depth: 32,
    place: { x: 1.1, y: -1.55, width: 3.9, tilt: -0.05, flip: 1 },
  },
];
