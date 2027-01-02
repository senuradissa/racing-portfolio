// Hot brakes. Slowing down turns speed into heat, so the discs glow. On Mt. Akina they also start to fade halfway down,
// and how badly depends on how hard and how often you've been using them.
import * as THREE from "three";
import { AKINA } from "./maps.js";
import { SPEC } from "./drivetrain.js";
import { bright, softDot } from "./look.js";

/*
 * hot: how quickly they heat up. Starts from the car's weight, because a heavy car has more to stop.   fade: the most they can lose, 0.5 = half. Also mostly down to weight: the light AE86 barely suffers, the heavy GT-R suffers a lot
 * The truck has tiny brakes. tired: it's so slow that the same effort counts for more. The F1 car's are carbon, so they love the heat. covered: you can't see them glow behind its wheel covers, so it throws out black dust instead (see tyreSmoke in main.js). The Ecolo mostly slows down with its motor.
 */
const CARS = { ae86: { fade: 0.42 }, rx7: { fade: 0.5 }, fc: { fade: 0.54 }, sil80: { fade: 0.53 }, gtr: { fade: 0.66 }, devilz: { fade: 0.52 }, gt86: { fade: 0.47 }, gt86early: { fade: 0.53 }, pajero: { hot: 1.1, fade: 0.62 }, altima: { fade: 0.58 }, psport: { hot: 1.1, fade: 0.6 }, kei: { hot: 5, fade: 0.5, tired: 1.4 }, f1: { hot: 0.75, fade: 0, covered: true }, ecolo: { hot: 0.25, fade: 0 } };
const WARM = 0.0023, GENTLE = 4, ROUGH = 10, FROM = 0.5, TO = 0.64,      // GENTLE, ROUGH: how much work the brakes do over a whole run if you're kind to them, or not. FROM, TO: where on the road they go, 0.5 = halfway
  clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
const DULL = bright("#ff2a08", 1), BRIGHT = bright("#ff8a2c", 3.4);

/** Finds the gap behind a wheel's spokes, by looking at it from the side all the way round, so the disc sits behind them and not through them. Returns null if the wheel is covered. */
function gap(wheel, R) {
  const ray = new THREE.Raycaster(), side = Math.sign(wheel.pivot.position.x), from = new THREE.Vector3(), into = new THREE.Vector3(-side, 0, 0), deep = []; const box = new THREE.Group(), parent = wheel.pivot.parent, { x, y, z } = wheel.pivot.position; parent.remove(wheel.pivot); wheel.pivot.position.set(0, 0, 0); box.add(wheel.pivot); box.updateMatrixWorld(true);
  for (const r of [0.44, 0.54, 0.64]) for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; from.set(side, Math.cos(a) * R * r, Math.sin(a) * R * r); ray.set(from, into); const hit = ray.intersectObject(wheel.roll, true)[0]; deep.push(hit ? 1 - hit.distance : -0.2); }
  wheel.pivot.position.set(x, y, z); parent.add(wheel.pivot); deep.sort((a, b) => a - b); const back = deep[Math.floor(deep.length * 0.2)], front = deep.at(-3); return front - back > 0.015 ? back + 0.006 : null;
}

export function buildBrakes() {
  const DOT = softDot([[0, 1], [0.3, 0.5], [0.65, 0.12], [1, 0]]), kinds = [0, 1].map(() => ({ disc: new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), halo: new THREE.SpriteMaterial({ map: DOT, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }) }));      // the front ones do most of the work, so they have their own colour
  let heat = 0, work = 0, bite = 1, set = [], id = "ae86", warned = false;
  return {
    get heat() { return heat; },
    /** How much of their strength is left, 0-1. */
    get bite() { return bite; }, get work() { return work; },
    cool() { heat = work = 0; bite = 1; warned = false; },
    use(car, model) {
      id = car; this.cool(); if (!model.discs) model.discs = model.wheels.map(w => {
        const R = w.pivot.position.y, side = Math.sign(w.pivot.position.x), kind = kinds[w.front ? 0 : 1], at = gap(w, R), halo = new THREE.Sprite(kind.halo); halo.scale.setScalar(R * 2.5); halo.position.x = side * 0.16; w.pivot.add(halo); const list = [halo];
        if (at !== null) { const disc = new THREE.Mesh(new THREE.RingGeometry(R * 0.36, R * 0.69, 40).rotateY(side * Math.PI / 2), kind.disc); disc.position.x = side * at; w.pivot.add(disc); list.push(disc); } return list;
      }); set = model.discs.flat(); for (const o of set) o.visible = false;
    },
    /** One physics step. brake: how hard the pedal is pressed, strength: how hard this car brakes, speed in units a second, down: how far down the mountain you are, 0-1. Returns true the moment you'd notice them going. */
    step(dt, brake, strength, speed, air, down) {
      const c = CARS[id], v = Math.abs(speed), load = (c.hot ?? 1) * (SPEC[id].weight / 1150) ** 0.8; if (brake > 0.05 && v > 1 && !air) { const hot = WARM * load * strength * bite * brake * v * dt; heat += hot; work += hot; }
      heat = clamp(heat - heat * (0.035 + 0.0042 * v) * dt, 0, 1.15); if (!AKINA) return false; if (!c.fade) return c.covered && !warned && down > 0.57 && down < 0.95 ? warned = true : false;      // the F1 car's never fade, but its tyres are another story
      const rough = smooth(GENTLE, ROUGH, work * (c.tired ?? 1) / Math.max(0.3, down)); bite = 1 - c.fade * smooth(FROM, TO, down) * (0.58 + 0.42 * rough) * (0.82 + 0.18 * smooth(0.2, 0.8, heat)); return !warned && bite < 0.88 ? warned = true : false;
    },
    /** Once a picture: the colour of the discs. */
    draw() {
      const on = heat > 0.2 && !CARS[id].covered; for (const o of set) o.visible = on; if (!on) return; kinds.forEach(({ disc, halo }, rear) => { const k = smooth(0.2, 1, heat * (rear ? 0.72 : 1)); disc.color.lerpColors(DULL, BRIGHT, k ** 2.2); disc.opacity = smooth(0, 0.35, k); halo.color.copy(disc.color).multiplyScalar(0.4); halo.opacity = 0.5 * k * k; });
    },
  };
}
