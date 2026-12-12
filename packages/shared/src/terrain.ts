import type { MountainSpec } from './types.ts';

const smoothstep = (t: number): number => t * t * (3 - 2 * t);

/**
 * Terrain height at (x, z). Flat ground is y = 0; mountains rise in the north (negative z).
 * Pure function: the FE uses it to build the mesh, the BE for collision checks, so results always match.
 */
export function terrainHeight(m: MountainSpec, x: number, z: number): number {
  // footZ > peakZ (mountains are on the negative z side)
  const t = (m.footZ - z) / (m.footZ - m.peakZ);
  if (t <= 0) return 0;
  const k = smoothstep(Math.min(t, 1));
  // Ripples along the ridge to form peaks and saddles
  const ridge = 1 + 0.22 * Math.sin(x * 0.011) + 0.12 * Math.sin(x * 0.029 + 1.3) + 0.06 * Math.sin(x * 0.071 + 0.4);
  // Small ripples on both axes so the slopes look less smooth
  const bumps = 4 * Math.sin(x * 0.05 + z * 0.04) * Math.sin(z * 0.06);
  return Math.max(0, m.peakHeight * k * ridge + bumps * k);
}
