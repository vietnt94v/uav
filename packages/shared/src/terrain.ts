import type { MountainSpec } from './types.ts';

const smoothstep = (t: number): number => t * t * (3 - 2 * t);

/**
 * Độ cao địa hình tại (x, z). Mặt đất phẳng y = 0, núi nhô lên ở phía Bắc (z âm).
 * Hàm thuần, FE dùng để dựng mesh, BE dùng để kiểm tra va chạm: kết quả luôn giống nhau.
 */
export function terrainHeight(m: MountainSpec, x: number, z: number): number {
  // footZ > peakZ (núi ở phía z âm)
  const t = (m.footZ - z) / (m.footZ - m.peakZ);
  if (t <= 0) return 0;
  const k = smoothstep(Math.min(t, 1));
  // Gợn dọc sống núi để có các đỉnh và yên ngựa
  const ridge = 1 + 0.22 * Math.sin(x * 0.011) + 0.12 * Math.sin(x * 0.029 + 1.3) + 0.06 * Math.sin(x * 0.071 + 0.4);
  // Gợn nhỏ theo cả 2 trục cho sườn núi đỡ trơn
  const bumps = 4 * Math.sin(x * 0.05 + z * 0.04) * Math.sin(z * 0.06);
  return Math.max(0, m.peakHeight * k * ridge + bumps * k);
}
