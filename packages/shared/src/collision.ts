import { terrainHeight } from './terrain.ts';
import type { Building, CrashReason, MapData, PowerLine, Vec3 } from './types.ts';

/** Bán kính thân cột điện */
const POLE_RADIUS = 0.3;
/** Dây treo thấp hơn đỉnh cột một chút */
const WIRE_DROP = 0.5;
/** Tỉ lệ bán kính thân/tán cây dùng để va chạm (tán low-poly thưa) */
const TREE_COLLIDER_SCALE = 0.8;

/**
 * Độ cao bề mặt có thể đáp xuống tại (x, z): địa hình hoặc nóc nhà.
 * Dùng cho logic đáp/rơi; va chạm ngang dùng `checkCollision`.
 */
export function groundHeight(map: MapData, x: number, z: number): number {
  let h = terrainHeight(map.mountain, x, z);
  for (const b of map.buildings) {
    if (b.h > h && Math.abs(x - b.x) <= b.w / 2 && Math.abs(z - b.z) <= b.d / 2) h = b.h;
  }
  return h;
}

/**
 * Các điểm trên 1 nhịp dây điện (giữa cột i và i+1), dây võng theo parabol.
 * FE dùng để vẽ, BE dùng để tính va chạm.
 */
export function wireSpanPoints(line: PowerLine, span: number, offset: number, segments: number): Vec3[] {
  const a = line.poles[span];
  const b = line.poles[span + 1];
  if (!a || !b) return [];
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len = Math.hypot(dx, dz) || 1;
  // Pháp tuyến ngang của tuyến dây
  const nx = -dz / len;
  const nz = dx / len;
  const pts: Vec3[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const baseY = a.y + (b.y - a.y) * t + line.poleHeight - WIRE_DROP;
    pts.push({
      x: a.x + dx * t + nx * offset,
      y: baseY - line.sag * 4 * t * (1 - t),
      z: a.z + dz * t + nz * offset,
    });
  }
  return pts;
}

function distPointSegment(p: Vec3, a: Vec3, b: Vec3): number {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const abz = b.z - a.z;
  const lenSq = abx * abx + aby * aby + abz * abz;
  let t = lenSq > 0 ? ((p.x - a.x) * abx + (p.y - a.y) * aby + (p.z - a.z) * abz) / lenSq : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + abx * t), p.y - (a.y + aby * t), p.z - (a.z + abz * t));
}

/** Khối cầu va mặt bên hoặc mặt dưới của tòa nhà (đứng trên nóc không tính) */
function hitsBuilding(p: Vec3, r: number, b: Building): boolean {
  if (p.y >= b.h) return false;
  const cx = Math.max(b.x - b.w / 2, Math.min(p.x, b.x + b.w / 2));
  const cy = Math.max(0, Math.min(p.y, b.h));
  const cz = Math.max(b.z - b.d / 2, Math.min(p.z, b.z + b.d / 2));
  return Math.hypot(p.x - cx, p.y - cy, p.z - cz) < r;
}

const WIRE_SEGMENTS = 8;

function hitsPowerLine(p: Vec3, r: number, line: PowerLine): boolean {
  for (const pole of line.poles) {
    if (p.y - r < pole.y + line.poleHeight && Math.hypot(p.x - pole.x, p.z - pole.z) < r + POLE_RADIUS) return true;
  }
  for (let s = 0; s + 1 < line.poles.length; s++) {
    for (const off of line.wireOffsets) {
      const pts = wireSpanPoints(line, s, off, WIRE_SEGMENTS);
      for (let i = 0; i + 1 < pts.length; i++) {
        if (distPointSegment(p, pts[i]!, pts[i + 1]!) < r + line.wireRadius) return true;
      }
    }
  }
  return false;
}

/**
 * Kiểm tra UAV (khối cầu tâm `p`, bán kính `r`) có đâm vào vật cản không.
 * Không xét mặt đất phẳng và nóc nhà: việc đáp hay rơi do logic vật lý quyết định qua `groundHeight`.
 */
export function checkCollision(map: MapData, p: Vec3, r: number): CrashReason | null {
  // Sườn núi: chạm khi phần dưới khối cầu thấp hơn địa hình đang dốc
  const th = terrainHeight(map.mountain, p.x, p.z);
  if (th > 1 && p.y - r < th) return 'crash_terrain';

  for (const b of map.buildings) {
    if (hitsBuilding(p, r, b)) return 'crash_building';
  }
  for (const t of map.trees) {
    if (p.y - r > t.baseY + t.h || p.y + r < t.baseY) continue;
    if (Math.hypot(p.x - t.x, p.z - t.z) < r + t.r * TREE_COLLIDER_SCALE) return 'crash_tree';
  }
  for (const line of map.powerLines) {
    if (hitsPowerLine(p, r, line)) return 'crash_powerline';
  }
  return null;
}

/** 2 UAV đâm nhau */
export function uavsCollide(a: Vec3, ra: number, b: Vec3, rb: number): boolean {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < ra + rb;
}
