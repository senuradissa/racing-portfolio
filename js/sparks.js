// Sparks: a fixed set of thin glowing streaks. Each has a position, a speed and a life, and falls with gravity.
import * as THREE from "three";
import { groundHeight } from "./height.js";
import { bright } from "./look.js";
import { changesOften } from "./build.js";

const MAX = 420;
export function buildSparks(scene) {
  const list = Array.from({ length: MAX }, () => ({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, floor: 0 }));
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), MAX);
  mesh.frustumCulled = false; scene.add(mesh);
  const o = new THREE.Object3D(), c = new THREE.Color(), hot = bright("#ffd873", 4), cool = bright("#ff5a14", 2), ahead = new THREE.Vector3();
  for (let i = 0; i < MAX; i++) mesh.setColorAt(i, hot); changesOften(mesh);
  let next = 0, owed = 0; const r = n => (Math.random() - 0.5) * n;

  return {
    /** Throw some sparks from a place. rate = how many a second, (vx, vz) = the car's speed. */
    emit(x, y, z, vx, vz, rate, dt, spread = 1.4) {
      owed += rate * dt;
      for (; owed >= 1; owed--) {
        const p = list[next++ % MAX], keep = 0.35 + Math.random() * 0.45;                     // they trail behind, because they're slower than the car
        Object.assign(p, { life: 0.35 + Math.random() * 0.5, x: x + r(spread), y: y + 0.08, z: z + r(spread), vx: vx * keep + r(7), vy: 2 + Math.random() * 6, vz: vz * keep + r(7), floor: y });
      }
    },
    update(dt) {
      list.forEach((p, i) => {
        if (p.life > 0) {
          p.life -= dt; p.vy -= 22 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
          if (p.vy < 0 && p.y < p.floor + 1) { p.floor = groundHeight(p.x, p.z); if (p.y < p.floor + 0.05) { p.y = p.floor + 0.05; p.vy *= -0.45; } }   // bounce
        }
        if (p.life <= 0) o.scale.setScalar(0);
        else {                                                                                // stretch it along the way it's flying, and cool it from white-hot to orange
          const speed = Math.hypot(p.vx, p.vy, p.vz), fade = Math.min(1, p.life * 4);
          o.position.set(p.x, p.y, p.z); o.lookAt(ahead.set(p.x + p.vx, p.y + p.vy, p.z + p.vz)); o.scale.set(0.045 * fade, 0.045 * fade, 0.12 + speed * 0.03);
          mesh.setColorAt(i, c.lerpColors(cool, hot, Math.min(1, p.life * 2)));
        }
        o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
      });
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    },
  };
}
