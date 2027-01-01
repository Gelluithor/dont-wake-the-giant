import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
/** Joins the meshes of each group that look the same, so a pocket watch is four draws and not thirty. */
export function fuse<T extends THREE.Object3D>(g: T, keep: THREE.Object3D[] = []): T {
  const by = new Map<string, THREE.Mesh[]>();
  for (const o of [...g.children]) {
    if (keep.includes(o)) continue;
    if (o instanceof THREE.Mesh && !o.children.length) {
      const m = o.material as THREE.MeshStandardMaterial, k = [m.type, m.color.getHex(), m.emissive?.getHex(), m.emissiveIntensity, m.metalness, m.roughness, m.opacity, m.map?.uuid, m.side, o.castShadow].join();
      by.set(k, [...(by.get(k) ?? []), o]);
    } else if (o instanceof THREE.Group) fuse(o, keep);
  }
  for (const list of by.values()) {
    if (list.length < 2) continue;
    const parts = list.map((o) => { o.updateMatrix(); const q = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrix); for (const n of Object.keys(q.attributes)) if (!["position", "normal", "uv"].includes(n)) q.deleteAttribute(n); return q; });
    const one = new THREE.Mesh(mergeGeometries(parts), list[0].material); one.castShadow = list[0].castShadow; one.receiveShadow = list[0].receiveShadow;
    for (const o of list) { g.remove(o); o.geometry.dispose(); }
    parts.forEach((q) => q.dispose()); g.add(one);
  }
  return g;
}
export function scrap(g: THREE.Object3D) { g.removeFromParent(); g.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); }
