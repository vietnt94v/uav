/**
 * Coordinate system (same as Three.js, in meters):
 * - x: East (+) / West (-)
 * - y: height above the flat ground (0)
 * - z: South (+) / North (-)
 * Origin (0,0,0) is at the center of the map.
 */
export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Vec2 {
  x: number;
  z: number;
}

export interface MapBounds {
  /** Width along the x axis (m) */
  width: number;
  /** Depth along the z axis (m) */
  depth: number;
  /** Flight ceiling (m) */
  ceiling: number;
}

/** Northern mountains: height is computed by `terrainHeight` in terrain.ts */
export interface MountainSpec {
  /** z where the mountains start to rise (foot) */
  footZ: number;
  /** z where the mountains peak */
  peakZ: number;
  /** Average peak height (m) */
  peakHeight: number;
}

export type BuildingKind = 'tower' | 'office' | 'house' | 'hangar';

/** Building: axis-aligned box, (x,z) is the center of the base */
export interface Building {
  id: string;
  kind: BuildingKind;
  x: number;
  z: number;
  /** size along x */
  w: number;
  /** size along z */
  d: number;
  /** height */
  h: number;
}

export type TreeKind = 'pine' | 'round';

export interface Tree {
  kind: TreeKind;
  x: number;
  z: number;
  /** elevation of the tree base (follows terrain) */
  baseY: number;
  /** tree height */
  h: number;
  /** canopy radius */
  r: number;
}

export interface PowerLine {
  id: string;
  /** Power pole bases (y = ground elevation) */
  poles: Vec3[];
  poleHeight: number;
  /** Wire offsets from the pole axis, perpendicular to the line (m) */
  wireOffsets: number[];
  /** Wire sag at mid-span (m) */
  sag: number;
  /** Wire collision radius (m), larger than the real wire for simpler math */
  wireRadius: number;
}

export type RoadKind = 'highway' | 'street';

/** Straight road segment, flat on the ground (no collision) */
export interface Road {
  kind: RoadKind;
  from: Vec2;
  to: Vec2;
  width: number;
}

export interface Lake {
  x: number;
  z: number;
  r: number;
}

export type PadKind = 'launch' | 'charge';

export interface Pad {
  id: string;
  kind: PadKind;
  x: number;
  /** pad surface elevation (ground or rooftop) */
  y: number;
  z: number;
  r: number;
}

export interface Route {
  id: string;
  name: string;
  waypoints: Vec3[];
  loop: boolean;
}

export interface MapData {
  id: string;
  name: string;
  bounds: MapBounds;
  mountain: MountainSpec;
  buildings: Building[];
  trees: Tree[];
  powerLines: PowerLine[];
  roads: Road[];
  lakes: Lake[];
  pads: Pad[];
  routes: Route[];
}

export type UavModelId = 'scout' | 'standard' | 'heavy';

/** Matches the BE `uav_models` table (camelCase) */
export interface UavModel {
  id: UavModelId;
  name: string;
  /** Key the FE uses to pick the 3D shape */
  meshKey: UavModelId;
  size: { w: number; h: number; d: number };
  colliderRadius: number;
  /** horizontal m/s */
  maxSpeed: number;
  /** vertical m/s */
  maxClimbRate: number;
  /** rad/s */
  yawRate: number;
  /** m/s² */
  acceleration: number;
  /** Flight time when only hovering (seconds) */
  batteryCapacityS: number;
  /** %/second while hovering */
  drainHover: number;
  /** extra %/second at full speed */
  drainMove: number;
  radarRadius: number;
}

export type UavStatus = 'idle' | 'flying' | 'crashed' | 'battery_dead' | 'fallen';

export type CrashReason =
  | 'crash_building'
  | 'crash_tree'
  | 'crash_powerline'
  | 'crash_terrain'
  | 'crash_uav'
  | 'out_of_bounds';
