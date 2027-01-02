// Tyre smoke: the same trick as the sparks, but each particle is a soft round puff that grows, drifts up and fades.
import * as THREE from "three";
import { softDot } from "./look.js";
import { changesOften } from "./build.js";

const PUFFS = 90, LIFE = 1.3;                 // fewer than the sparks, because big see-through shapes are slow to draw
/** dust: dark brake dust instead. It hides what's behind it rather than lighting it up, and it's gone sooner. */
export function buildSmoke(scene, camera, dust = false) {
  const LAST = dust ? 0.8 : LIFE, MAX = dust ? 170 : PUFFS;
  const puffs = Array.from({ length: MAX }, () => ({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 1, thick: 0, turn: 0 }));
  // "Additive" means the puff's brightness is added to what's behind it, so fading out is just turning the colour down
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: softDot([[0, 0.55], [0.35, 0.34], [0.7, 0.09], [1, 0]]), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }), MAX);
  if (dust) Object.assign(mesh.material, { blending: THREE.CustomBlending, blendSrc: THREE.ConstantColorFactor, blendDst: THREE.OneMinusSrcColorFactor, blendColor: new THREE.Color(0.062, 0.062, 0.068), premultipliedAlpha: true });
  mesh.frustumCulled = false; const o = new THREE.Object3D(), c = new THREE.Color(), grey = new THREE.Color(dust ? "#ffffff" : "#a3a9ba"); for (let i = 0; i < MAX; i++) mesh.setColorAt(i, c); scene.add(changesOften(mesh));
  let next = 0, owed = 0, alive = 0; const r = n => (Math.random() - 0.5) * n;
  return {
    /** Let off smoke at a wheel. strength 0-1, (vx, vz) = the car's speed. */
    emit(x, y, z, vx, vz, strength, dt) {
      owed += (dust ? 95 : 46) * strength * dt;
      for (; owed >= 1; owed--) Object.assign(puffs[next++ % MAX], { life: LAST, x: x + r(0.4), y: y + 0.3, z: z + r(0.4), vx: vx * 0.22 + r(1.6), vy: 0.7 + Math.random() * 0.9, vz: vz * 0.22 + r(1.6), size: 0.8 + Math.random() * 0.5, thick: 0.35 + 0.65 * strength, turn: Math.random() * 6 });
    },
    update(dt) {
      if (!alive && !puffs.some(p => p.life > 0)) { mesh.visible = false; return; }
      mesh.visible = true; alive = 0; const slow = Math.exp(-1.8 * dt);
      puffs.forEach((p, i) => {
        if (p.life > 0) { p.life -= dt; p.vx *= slow; p.vz *= slow; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
        if (p.life <= 0) o.scale.setScalar(0);
        else {
          alive++; const age = 1 - p.life / LAST;                                          // 0 = just made, 1 = gone
          o.position.set(p.x, p.y, p.z); o.quaternion.copy(camera.quaternion); o.rotateZ(p.turn + age * 0.8); o.scale.setScalar(dust ? p.size * 0.6 + age * 1.9 : p.size + age * 3);
          mesh.setColorAt(i, c.copy(grey).multiplyScalar(p.thick * (dust ? 1.7 : 0.85) * Math.min(1, age * 10) * (1 - age) ** 1.4));
        }
        o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
      });
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    },
  };
}
