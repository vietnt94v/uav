import { terrainHeight } from './terrain.ts';
import type { Building, CrashReason, MapData, PowerLine, Vec3 } from './types.ts';

/** Radius of a power pole shaft */
const POLE_RADIUS = 0.3;
/** Wires hang slightly below the top of the pole */
const WIRE_DROP = 0.5;
/** Fraction of trunk/canopy radius used for collision (low-poly canopy is sparse) */
const TREE_COLLIDER_SCALE = 0.8;

/**
 * Height of the landable surface at (x, z): terrain or rooftop.
 * Used for landing/falling logic; horizontal collisions use `checkCollision`.
 */
export function groundHeight(map: MapData, x: number, z: number): number {
  let h = terrainHeight(map.mountain, x, z);
  for (const b of map.buildings) {
    if (b.h > h && Math.abs(x - b.x) <= b.w / 2 && Math.abs(z - b.z) <= b.d / 2) h = b.h;
  }
  return h;
}

/**
 * Points along one power line span (between pole i and i+1), sagging as a parabola.
 * The FE uses it for rendering, the BE for collision checks.
 */
export function wireSpanPoints(line: PowerLine, span: number, offset: number, segments: number): Vec3[] {
  const a = line.poles[span];
  const b = line.poles[span + 1];
  if (!a || !b) return [];
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len = Math.hypot(dx, dz) || 1;
  // Horizontal normal of the power line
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

/** Sphere hits a side or the bottom of a building (standing on the roof does not count) */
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
 * Check whether a UAV (sphere centered at `p`, radius `r`) hits an obstacle.
 * Flat ground and rooftops are ignored: landing or falling is decided by the physics logic via `groundHeight`.
 */
export function checkCollision(map: MapData, p: Vec3, r: number): CrashReason | null {
  // Mountain slope: hit when the bottom of the sphere is below the sloped terrain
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

/** Two UAVs collide */
export function uavsCollide(a: Vec3, ra: number, b: Vec3, rb: number): boolean {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < ra + rb;
}
