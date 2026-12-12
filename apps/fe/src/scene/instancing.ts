import * as THREE from 'three';

export interface InstanceSpec {
  position: THREE.Vector3Tuple;
  scale: THREE.Vector3Tuple;
  rotationY?: number;
  color: string;
}

/** Write matrices + colors to an InstancedMesh */
export function applyInstances(mesh: THREE.InstancedMesh, items: InstanceSpec[]): void {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const c = new THREE.Color();
  items.forEach((it, i) => {
    q.setFromAxisAngle(up, it.rotationY ?? 0);
    m.compose(p.set(...it.position), q, s.set(...it.scale));
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, c.set(it.color));
  });
  mesh.count = items.length;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
}

/** Pick an element by a stable index (not random on every render) */
export const pick = <T,>(arr: readonly T[], i: number): T => arr[i % arr.length]!;
