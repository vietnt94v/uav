import { createRng, randRange } from '../random.ts';
import { terrainHeight } from '../terrain.ts';
import type { Building, Lake, MapData, MountainSpec, Pad, PowerLine, Road, Route, Tree, Vec3 } from '../types.ts';

/**
 * Map "City at the Foothills", 1km x 1km, 120m flight ceiling.
 *
 *   North (z = -500)
 *   Mountains + pine forest  z -470 .. -230
 *   Highway + power lines    z = -200
 *   City (grid blocks)       z -150 .. 450
 *     - Downtown towers      x -200..200, z -50..250
 *     - Park + lake          x 200..400, z 150..350
 *     - UAV airfield         x -500..-300, z 350..450
 *   South (z = 500)
 *
 * The map is generated with a seeded RNG, so it is always the same. Edit this file to change the layout.
 */

const SEED = 20261211;
const HALF = 500;

const mountain: MountainSpec = { footZ: -230, peakZ: -470, peakHeight: 170 };

const HIGHWAY_Z = -200;
const STREET_W = 12;
/** City block boundaries along x and z */
const GRID_X = [-500, -400, -300, -200, -100, 0, 100, 200, 300, 400, 500];
const GRID_Z = [-150, -50, 50, 150, 250, 350, 450];

type CellKind = 'downtown' | 'office' | 'residential' | 'park' | 'airfield';

function cellKind(cx: number, cz: number): CellKind {
  if (cx >= 200 && cx <= 400 && cz >= 150 && cz <= 350) return 'park';
  if (cx <= -300 && cz >= 350) return 'airfield';
  if (Math.abs(cx) <= 200 && cz >= -50 && cz <= 250) return 'downtown';
  if (Math.abs(cx) <= 300 && cz >= -150 && cz <= 350) return 'office';
  return 'residential';
}

export function buildCityFoothill(): MapData {
  const rng = createRng(SEED);
  const buildings: Building[] = [];
  const trees: Tree[] = [];
  const roads: Road[] = [];
  const lakes: Lake[] = [];
  const pads: Pad[] = [];
  let bid = 0;
  const addBuilding = (b: Omit<Building, 'id'>): void => {
    buildings.push({ id: `b${bid++}`, ...b });
  };
  const addTree = (kind: Tree['kind'], x: number, z: number, h: number, r: number): void => {
    trees.push({ kind, x, z, baseY: terrainHeight(mountain, x, z), h, r });
  };

  // --- Highway ---
  roads.push({ kind: 'highway', from: { x: -HALF, z: HIGHWAY_Z }, to: { x: HALF, z: HIGHWAY_Z }, width: 24 });

  // --- City blocks ---
  const cells: { x0: number; x1: number; z0: number; z1: number; kind: CellKind }[] = [];
  for (let i = 0; i + 1 < GRID_X.length; i++) {
    for (let j = 0; j + 1 < GRID_Z.length; j++) {
      const x0 = GRID_X[i]!;
      const x1 = GRID_X[i + 1]!;
      const z0 = GRID_Z[j]!;
      const z1 = GRID_Z[j + 1]!;
      cells.push({ x0, x1, z0, z1, kind: cellKind((x0 + x1) / 2, (z0 + z1) / 2) });
    }
  }
  const kindAt = (x: number, z: number): CellKind | null =>
    cells.find((c) => x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1)?.kind ?? null;

  // North-south streets (along z): from the highway to the south edge of the city, skipping segments through the park
  for (const x of GRID_X.slice(1, -1)) {
    const zs = [HIGHWAY_Z, ...GRID_Z];
    for (let j = 0; j + 1 < zs.length; j++) {
      const z0 = zs[j]!;
      const z1 = zs[j + 1]!;
      const mid = (z0 + z1) / 2;
      if (kindAt(x - 1, mid) === 'park' && kindAt(x + 1, mid) === 'park') continue;
      roads.push({ kind: 'street', from: { x, z: z0 }, to: { x, z: z1 }, width: STREET_W });
    }
  }
  // East-west streets (along x)
  for (const z of GRID_Z.slice(0, -1)) {
    for (let i = 0; i + 1 < GRID_X.length; i++) {
      const x0 = GRID_X[i]!;
      const x1 = GRID_X[i + 1]!;
      const mid = (x0 + x1) / 2;
      if (kindAt(mid, z - 1) === 'park' && kindAt(mid, z + 1) === 'park') continue;
      roads.push({ kind: 'street', from: { x: x0, z }, to: { x: x1, z }, width: STREET_W });
    }
  }

  // --- Buildings by block type ---
  const LOT_INSET = 12;
  for (const c of cells) {
    const ix0 = c.x0 + LOT_INSET;
    const iz0 = c.z0 + LOT_INSET;
    const size = c.x1 - c.x0 - LOT_INSET * 2; // 76
    const cx = (c.x0 + c.x1) / 2;
    const cz = (c.z0 + c.z1) / 2;

    if (c.kind === 'downtown') {
      if (cx === 50 && cz === 100) {
        // Tallest building, charging station 1 on the roof
        addBuilding({ kind: 'tower', x: cx, z: cz, w: 44, d: 44, h: 90 });
        continue;
      }
      const dist = Math.hypot(cx - 50, cz - 100);
      const maxH = Math.max(45, 88 - dist * 0.16);
      const lot = size / 2;
      for (let a = 0; a < 2; a++) {
        for (let b = 0; b < 2; b++) {
          const w = randRange(rng, 24, 32);
          const d = randRange(rng, 24, 32);
          addBuilding({
            kind: 'tower',
            x: ix0 + lot * (a + 0.5),
            z: iz0 + lot * (b + 0.5),
            w,
            d,
            h: Math.round(randRange(rng, 40, maxH)),
          });
        }
      }
    } else if (c.kind === 'office') {
      const lot = size / 2;
      for (let a = 0; a < 2; a++) {
        for (let b = 0; b < 2; b++) {
          if (rng() < 0.15) continue;
          addBuilding({
            kind: 'office',
            x: ix0 + lot * (a + 0.5),
            z: iz0 + lot * (b + 0.5),
            w: randRange(rng, 22, 32),
            d: randRange(rng, 22, 32),
            h: Math.round(randRange(rng, 18, 35)),
          });
        }
      }
    } else if (c.kind === 'residential') {
      const lot = size / 3;
      for (let a = 0; a < 3; a++) {
        for (let b = 0; b < 3; b++) {
          const x = ix0 + lot * (a + 0.5);
          const z = iz0 + lot * (b + 0.5);
          if (rng() < 0.2) {
            addTree('round', x, z, randRange(rng, 7, 11), randRange(rng, 3, 4.5));
            continue;
          }
          addBuilding({
            kind: 'house',
            x,
            z,
            w: randRange(rng, 13, 20),
            d: randRange(rng, 13, 20),
            h: Math.round(randRange(rng, 8, 15)),
          });
        }
      }
    }
  }

  // --- Park + lake ---
  const lake: Lake = { x: 300, z: 250, r: 55 };
  lakes.push(lake);
  for (let n = 0; n < 140; n++) {
    const ang = rng() * Math.PI * 2;
    const rad = randRange(rng, lake.r + 10, 95);
    const x = lake.x + Math.cos(ang) * rad;
    const z = lake.z + Math.sin(ang) * rad;
    addTree('round', x, z, randRange(rng, 8, 13), randRange(rng, 3, 5));
  }

  // --- UAV airfield (south-west corner) ---
  for (let k = 0; k < 5; k++) {
    pads.push({ id: `launch-${k + 1}`, kind: 'launch', x: -470 + k * 25, y: 0, z: 395, r: 6 });
  }
  addBuilding({ kind: 'hangar', x: -380, z: 435, w: 40, d: 16, h: 8 });

  // --- Charging stations ---
  pads.push({ id: 'charge-tower', kind: 'charge', x: 50, y: 90, z: 100, r: 7 });
  const charge2 = { x: 250, z: -236 };
  pads.push({ id: 'charge-foothill', kind: 'charge', x: charge2.x, y: terrainHeight(mountain, charge2.x, charge2.z), z: charge2.z, r: 7 });

  // --- Pine forest on the mountains ---
  for (let n = 0; n < 700; n++) {
    const x = randRange(rng, -490, 490);
    const z = randRange(rng, -490, -226);
    if (Math.hypot(x - charge2.x, z - charge2.z) < 18) continue;
    addTree('pine', x, z, randRange(rng, 9, 16), randRange(rng, 2.5, 4));
  }

  // --- Power lines along the highway (south side) ---
  const poles: Vec3[] = [];
  for (let x = -475; x <= 475; x += 50) poles.push({ x, y: 0, z: HIGHWAY_Z + 16 });
  const powerLines: PowerLine[] = [
    { id: 'pl-highway', poles, poleHeight: 14, wireOffsets: [-1.2, 1.2], sag: 2.5, wireRadius: 0.4 },
  ];

  const routes: Route[] = [
    {
      id: 'r-highway',
      name: 'Highway patrol',
      loop: true,
      waypoints: [
        { x: -450, y: 25, z: -205 },
        { x: 450, y: 25, z: -205 },
        { x: 450, y: 30, z: -195 },
        { x: -450, y: 30, z: -195 },
      ],
    },
    {
      id: 'r-downtown',
      name: 'Downtown loop',
      loop: true,
      waypoints: [
        { x: -200, y: 50, z: -50 },
        { x: 200, y: 50, z: -50 },
        { x: 200, y: 50, z: 250 },
        { x: -200, y: 50, z: 250 },
      ],
    },
    {
      id: 'r-mountain',
      name: 'Airfield - mountainside',
      loop: true,
      waypoints: [
        { x: -400, y: 30, z: 380 },
        { x: -400, y: 40, z: -150 },
        { x: -300, y: 95, z: -290 },
        { x: 300, y: 95, z: -290 },
        { x: 300, y: 45, z: -150 },
        { x: 300, y: 45, z: 450 },
        { x: -300, y: 30, z: 450 },
      ],
    },
    {
      id: 'r-residential',
      name: 'West residential area',
      loop: true,
      waypoints: [
        { x: -450, y: 22, z: -100 },
        { x: -300, y: 22, z: -100 },
        { x: -300, y: 22, z: 300 },
        { x: -450, y: 22, z: 300 },
      ],
    },
    {
      id: 'r-east',
      name: 'East residential area',
      loop: true,
      waypoints: [
        { x: 400, y: 24, z: -150 },
        { x: 480, y: 24, z: 50 },
        { x: 480, y: 24, z: 430 },
        { x: 400, y: 24, z: 450 },
      ],
    },
  ];

  return {
    id: 'city-foothill',
    name: 'City at the Foothills',
    bounds: { width: HALF * 2, depth: HALF * 2, ceiling: 120 },
    mountain,
    buildings,
    trees,
    powerLines,
    roads,
    lakes,
    pads,
    routes,
  };
}

export const cityFoothill: MapData = buildCityFoothill();
