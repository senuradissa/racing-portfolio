// Tools for making 3D shapes out of code, used by the cars and the landmarks.
import * as THREE from "three";

/** A smooth shape stretched through a row of cross-sections: [z, half width, bottom, top, sideways]. How round it is depends on power. */
export function loft(sections, power = 2.6, seg = 18) {
  const pos = [], index = [], ring = ([z, w, y0, y1, x = 0]) => { for (let k = 0; k <= seg; k++) { const a = k / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), r = v => Math.sign(v) * Math.abs(v) ** (2 / power); pos.push(x + r(c) * w, (y0 + y1) / 2 + r(s) * (y1 - y0) / 2, z); } };
  sections.forEach(ring); const row = seg + 1;
  for (let r = 0; r < sections.length - 1; r++) for (let k = 0; k < seg; k++) { const a = r * row + k, b = a + row; index.push(a, b, a + 1, a + 1, b, b + 1); }
  for (const [r, flip] of [[0, false], [sections.length - 1, true]]) for (let k = 1; k < seg - 1; k++) { const a = r * row; flip ? index.push(a, a + k + 1, a + k) : index.push(a, a + k, a + k + 1); }      // close both ends
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals(); return g;
}
/** A thin curved panel. at(u, v) gives a point for u and v from 0 to 1. */
export function panel(at, nu = 14, nv = 5) {
  const pos = [], index = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) pos.push(...at(i / nu, j / nv));
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals(); return g;
}
/** Collects lots of small parts and joins the ones with the same paint, so the graphics card has less to do. */
export function workshop() {
  const jobs = new Map(), o = new THREE.Object3D();
  return {
    add(geometry, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
      o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.updateMatrix(); const g = (geometry.index ? geometry.toNonIndexed() : geometry.clone()).applyMatrix4(o.matrix); if (!jobs.has(material)) jobs.set(material, []); jobs.get(material).push(g);
    },
    /** Like finish, but paints the colours onto the points instead, so dozens of materials become two or three. */
    bake(parent) {
      const groups = new Map(), c = new THREE.Color(); for (const [m, list] of jobs) { const own = m.isMeshBasicMaterial || m.map || m.transparent, key = own ? m : m.metalness > 0.4 ? "metal" : m.roughness > 0.6 ? "dull" : "shiny"; if (!groups.has(key)) groups.set(key, { m, own, parts: [] }); groups.get(key).parts.push(...list.map(g => [g, m])); }
      for (const [key, { m, own, parts }] of groups) {
        const total = parts.reduce((n, [g]) => n + g.attributes.position.count, 0), pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3); let at = 0;
        for (const [g, mat] of parts) { pos.set(g.attributes.position.array, at * 3); nor.set(g.attributes.normal.array, at * 3); c.copy(mat.color); for (let i = 0; i < g.attributes.position.count; i++) col.set([c.r, c.g, c.b], (at + i) * 3); at += g.attributes.position.count; }
        const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); if (!own) g.setAttribute("color", new THREE.BufferAttribute(col, 3));
        const mesh = new THREE.Mesh(g, own ? m : new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, envMapIntensity: 1.5, roughness: key === "dull" ? 0.88 : key === "metal" ? 0.28 : 0.34, metalness: key === "metal" ? 0.65 : 0 })); mesh.castShadow = true; parent.add(mesh);
      }
    },
    finish(parent) {
      for (const [material, list] of jobs) {
        const g = new THREE.BufferGeometry(); for (const name of ["position", "normal"]) { const all = new Float32Array(list.reduce((n, q) => n + q.attributes[name].array.length, 0)); let at = 0; for (const q of list) { all.set(q.attributes[name].array, at); at += q.attributes[name].array.length; } g.setAttribute(name, new THREE.BufferAttribute(all, 3)); }
        material.userData.wrap?.(g); const m = new THREE.Mesh(g, material); m.castShadow = true; parent.add(m);
      }
    },
  };
}

/** Say that this shape changes all the time. Without the hint, the graphics card stops and waits at every change, which cost up to 2 ms a picture. */
export function changesOften(mesh) { for (const a of [mesh.instanceMatrix, mesh.instanceColor, mesh.isInstancedMesh ? null : mesh.geometry.attributes.position, mesh.isInstancedMesh ? null : mesh.geometry.attributes.normal]) a?.setUsage(THREE.DynamicDrawUsage); return mesh; }

/** Joins meshes that share a material into one, because every separate mesh costs a little time each frame. */
export function joinMeshes(list) {
  const g = new THREE.BufferGeometry(); for (const name of Object.keys(list[0].geometry.attributes)) {
    const parts = list.map(m => m.geometry.attributes[name]), all = new Float32Array(parts.reduce((n, a) => n + a.array.length, 0)); let at = 0; for (const a of parts) { all.set(a.array, at); at += a.array.length; } g.setAttribute(name, new THREE.BufferAttribute(all, parts[0].itemSize));
  }
  const m = new THREE.Mesh(g, list[0].material); m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow; return m;
}
