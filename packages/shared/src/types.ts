/**
 * Hệ tọa độ (giống Three.js, đơn vị mét):
 * - x: Đông (+) / Tây (-)
 * - y: độ cao so với mặt đất phẳng (0)
 * - z: Nam (+) / Bắc (-)
 * Gốc (0,0,0) ở giữa map.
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
  /** Chiều rộng theo trục x (m) */
  width: number;
  /** Chiều sâu theo trục z (m) */
  depth: number;
  /** Trần bay (m) */
  ceiling: number;
}

/** Núi phía Bắc: độ cao tính bằng hàm `terrainHeight` trong terrain.ts */
export interface MountainSpec {
  /** z nơi núi bắt đầu nhô lên (chân núi) */
  footZ: number;
  /** z nơi núi đạt đỉnh */
  peakZ: number;
  /** Độ cao đỉnh trung bình (m) */
  peakHeight: number;
}

export type BuildingKind = 'tower' | 'office' | 'house' | 'hangar';

/** Tòa nhà: hộp thẳng trục, (x,z) là tâm đáy */
export interface Building {
  id: string;
  kind: BuildingKind;
  x: number;
  z: number;
  /** kích thước theo x */
  w: number;
  /** kích thước theo z */
  d: number;
  /** chiều cao */
  h: number;
}

export type TreeKind = 'pine' | 'round';

export interface Tree {
  kind: TreeKind;
  x: number;
  z: number;
  /** cao độ gốc cây (theo địa hình) */
  baseY: number;
  /** chiều cao cây */
  h: number;
  /** bán kính tán */
  r: number;
}

export interface PowerLine {
  id: string;
  /** Chân các cột điện (y = cao độ mặt đất) */
  poles: Vec3[];
  poleHeight: number;
  /** Độ lệch các dây so với trục cột, theo hướng vuông góc tuyến (m) */
  wireOffsets: number[];
  /** Độ võng của dây ở giữa nhịp (m) */
  sag: number;
  /** Bán kính va chạm của dây (m), lớn hơn dây thật cho dễ tính */
  wireRadius: number;
}

export type RoadKind = 'highway' | 'street';

/** Đoạn đường thẳng, mặt phẳng trên mặt đất (không va chạm) */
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
  /** cao độ mặt bãi (mặt đất hoặc nóc nhà) */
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

/** Khớp bảng `uav_models` phía BE (camelCase) */
export interface UavModel {
  id: UavModelId;
  name: string;
  /** Khóa để FE chọn hình dáng 3D */
  meshKey: UavModelId;
  size: { w: number; h: number; d: number };
  colliderRadius: number;
  /** m/s theo phương ngang */
  maxSpeed: number;
  /** m/s theo phương đứng */
  maxClimbRate: number;
  /** rad/s */
  yawRate: number;
  /** m/s² */
  acceleration: number;
  /** Thời gian bay khi chỉ treo lơ lửng (giây) */
  batteryCapacityS: number;
  /** %/giây khi treo */
  drainHover: number;
  /** %/giây thêm khi bay hết tốc độ */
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
