import { describe, expect, it } from 'vitest';
import { buildCityFoothill, checkCollision, cityFoothill, groundHeight, terrainHeight, UAV_MODEL_LIST } from '../src/index.ts';
import type { Vec3 } from '../src/index.ts';

const map = cityFoothill;

const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  z: a.z + (b.z - a.z) * t,
});

describe('cityFoothill', () => {
  it('sinh ra giống hệt nhau mỗi lần (FE và BE dùng chung)', () => {
    expect(JSON.stringify(buildCityFoothill())).toBe(JSON.stringify(map));
  });

  it('có đủ thành phần', () => {
    expect(map.buildings.length).toBeGreaterThan(100);
    expect(map.trees.length).toBeGreaterThan(500);
    expect(map.pads.filter((p) => p.kind === 'launch')).toHaveLength(5);
    expect(map.pads.filter((p) => p.kind === 'charge')).toHaveLength(2);
    expect(map.routes.length).toBeGreaterThanOrEqual(5);
  });

  it('nhà nằm trong map và thấp hơn trần bay', () => {
    const half = map.bounds.width / 2;
    for (const b of map.buildings) {
      expect(Math.abs(b.x) + b.w / 2).toBeLessThanOrEqual(half);
      expect(Math.abs(b.z) + b.d / 2).toBeLessThanOrEqual(half);
      expect(b.h).toBeLessThan(map.bounds.ceiling);
    }
  });

  it('núi ở phía Bắc, thành phố phẳng', () => {
    expect(terrainHeight(map.mountain, 0, -400)).toBeGreaterThan(100);
    expect(terrainHeight(map.mountain, 0, 0)).toBe(0);
    expect(terrainHeight(map.mountain, 0, -200)).toBe(0);
  });

  it('trạm sạc trên nóc tòa cao nhất đáp được', () => {
    const pad = map.pads.find((p) => p.id === 'charge-tower')!;
    expect(groundHeight(map, pad.x, pad.z)).toBe(pad.y);
    expect(Math.max(...map.buildings.map((b) => b.h))).toBe(pad.y);
  });

  it('bãi cất cánh và trạm sạc không vướng vật cản', () => {
    for (const pad of map.pads) {
      for (const m of UAV_MODEL_LIST) {
        const p = { x: pad.x, y: pad.y + m.colliderRadius + 0.1, z: pad.z };
        expect(checkCollision(map, p, m.colliderRadius), pad.id).toBeNull();
      }
    }
  });

  it('lộ trình bot không đâm vật cản và nằm dưới trần bay', () => {
    const r = Math.max(...UAV_MODEL_LIST.map((m) => m.colliderRadius)) + 1;
    for (const route of map.routes) {
      const pts = route.loop ? [...route.waypoints, route.waypoints[0]!] : route.waypoints;
      for (let i = 0; i + 1 < pts.length; i++) {
        for (let k = 0; k <= 100; k++) {
          const p = lerp(pts[i]!, pts[i + 1]!, k / 100);
          const where = `${route.id} đoạn ${i} t=${k / 100}`;
          expect(p.y, where).toBeLessThanOrEqual(map.bounds.ceiling);
          expect(checkCollision(map, p, r), where).toBeNull();
          expect(p.y - r, where).toBeGreaterThan(groundHeight(map, p.x, p.z));
        }
      }
    }
  });
});

describe('checkCollision', () => {
  it('phát hiện đâm nhà, cây, dây điện, núi', () => {
    const b = map.buildings.find((x) => x.kind === 'tower')!;
    expect(checkCollision(map, { x: b.x, y: b.h / 2, z: b.z }, 0.5)).toBe('crash_building');

    const t = map.trees.find((x) => x.kind === 'round')!;
    expect(checkCollision(map, { x: t.x, y: t.baseY + t.h / 2, z: t.z }, 0.5)).toBe('crash_tree');

    const pole = map.powerLines[0]!.poles[3]!;
    expect(checkCollision(map, { x: pole.x + 25, y: 11, z: pole.z + 1.2 }, 0.5)).toBe('crash_powerline');
    expect(checkCollision(map, { x: pole.x, y: 5, z: pole.z }, 0.5)).toBe('crash_powerline');

    expect(checkCollision(map, { x: 0, y: 5, z: -420 }, 0.5)).toBe('crash_terrain');
  });

  it('đứng trên nóc nhà không tính là đâm', () => {
    const b = map.buildings.find((x) => x.kind === 'tower')!;
    expect(checkCollision(map, { x: b.x, y: b.h + 0.5, z: b.z }, 0.5)).toBeNull();
  });

  it('bay trên cao an toàn', () => {
    expect(checkCollision(map, { x: 0, y: 110, z: 0 }, 1)).toBeNull();
  });
});
