// The look of the game: night sky, moonlight, surfaces and glow. LOOK has the numbers to play with.
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { joinMeshes } from "./build.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

export const LOOK = {
  exposure: 1.2,                             // overall brightness, like a camera
  moon: 1.5, skyLight: 0.75,                 // moon = the light that casts shadows, skyLight = soft light from everywhere
  streetLamps: 150, headlights: 14,
  glow: 0.45,                                // how much bright things bleed light. 0 = off
  wet: 0.6,                                  // how rough the road is. 0.2 = soaking, 1 = bone dry
  fogNear: 40, fogFar: 340,
};
const SKY = { low: "#2a3a63", mid: "#131c3a", high: "#050916" };          // colours from the horizon upwards
const MOON = new THREE.Vector3(-60, 80, -40);                             // which way the moonlight comes from

/** A colour brighter than white. Anything over 1 is what the glow effect picks up. */
export const bright = (hex, times) => new THREE.Color(hex).multiplyScalar(times);

// ---------- surfaces: patterns drawn with code, so there are no image files to load ----------
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
function pattern(size, repeat, colour, draw) {
  const c = document.createElement("canvas"); c.width = c.height = size; const g = c.getContext("2d"); draw(g, size);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.repeat.setScalar(1 / repeat); if (colour) t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** Draw something so that it wraps round the edges, which hides the joins when the pattern repeats. */
const wrapped = (S, x, y, r, paint) => { for (const ox of [0, -S, S]) for (const oy of [0, -S, S]) if (x + ox > -r && x + ox < S + r && y + oy > -r && y + oy < S + r) paint(x + ox, y + oy); };
const specks = (count, size, dark, base) => (g, S) => {
  g.fillStyle = `rgb(${base},${base},${base})`; g.fillRect(0, 0, S, S);
  for (let i = 0; i < count; i++) { const v = dark + rnd() * (255 - dark) | 0, r = size * (0.4 + rnd()); g.fillStyle = `rgba(${v},${v},${v},${0.15 + rnd() * 0.5})`; wrapped(S, rnd() * S, rnd() * S, r, (x, y) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }); }
};
const blotches = (g, S, count, low, high, strength) => { for (let i = 0; i < count; i++) { const r = low + rnd() * (high - low); wrapped(S, rnd() * S, rnd() * S, r, (x, y) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(0,0,0,${strength})`); q.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }); } };
const blades = (g, S) => {
  g.fillStyle = "#b4b4b4"; g.fillRect(0, 0, S, S); blotches(g, S, 26, 30, 90, 0.22);
  for (let i = 0; i < 15000; i++) { const v = 90 + rnd() * 165 | 0, a = rnd() * 6.3, l = 3 + rnd() * 6; g.strokeStyle = `rgba(${v},${v},${v},.4)`; wrapped(S, rnd() * S, rnd() * S, 9, (x, y) => { g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }); }
};
const asphalt = pattern(512, 5, true, specks(26000, 1.3, 110, 205)), stones = pattern(512, 4, true, specks(9000, 3.2, 90, 190)), grass = pattern(512, 9, true, blades);
const puddles = pattern(512, 34, false, (g, S) => { g.fillStyle = "#fff"; g.fillRect(0, 0, S, S); blotches(g, S, 70, 14, 62, 0.62); });          // black = smooth and shiny, white = rough
const matte = options => new THREE.MeshLambertMaterial({ vertexColors: true, ...options });      // simple and quick, for things that never shine
const solid = options => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, ...options });
export const SURFACE = {
  road: solid({ map: asphalt, bumpMap: asphalt, bumpScale: 1, roughness: LOOK.wet, roughnessMap: puddles }),
  grass: matte({ map: grass }), gravel: matte({ map: stones, bumpMap: stones, bumpScale: 2 }),
  paint: matte(), barrier: matte({ side: THREE.DoubleSide }),
};
export const GRASS = "#4f6b4a", GRAVEL = "#a8977c";
/** Stretch a pattern over a flat-ish shape using its place in the world, so neighbouring pieces line up. */
export function worldPattern(geometry) {
  const p = geometry.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i); uv[i * 2 + 1] = p.getZ(i); }
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); return geometry;
}
/** A soft round blob of light. stops = [how far out, how strong] */
export function softDot(stops) {
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"), q = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, a] of stops) q.addColorStop(at, `rgba(255,255,255,${a})`); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
}

// ---------- sky: gradient, stars, moon and far hills. It follows the camera, so it always looks far away ----------
export function buildSky(scene) {
  const sky = new THREE.Group(), geo = new THREE.SphereGeometry(900, 48, 48), p = geo.attributes.position, col = [], c = new THREE.Color();
  const [low, mid, high] = [SKY.low, SKY.mid, SKY.high].map(x => new THREE.Color(x));
  for (let i = 0; i < p.count; i++) { const t = Math.max(0, p.getY(i) / 900); t < 0.25 ? c.lerpColors(low, mid, t / 0.25) : c.lerpColors(mid, high, Math.min(1, (t - 0.25) / 0.5)); col.push(c.r, c.g, c.b); }
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); sky.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false })));
  const at = [], shine = [];
  for (let i = 0; i < 900; i++) { const a = rnd() * 6.283, h = 0.1 + rnd() * 0.88, r = Math.sqrt(1 - h * h), b = 0.15 + rnd() ** 4 * 1.6; at.push(Math.cos(a) * r * 880, h * 880, Math.sin(a) * r * 880); shine.push(b * 0.85, b * 0.92, b); }
  const stars = new THREE.BufferGeometry(); stars.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); stars.setAttribute("color", new THREE.Float32BufferAttribute(shine, 3));
  sky.add(new THREE.Points(stars, new THREE.PointsMaterial({ vertexColors: true, size: 1.8, sizeAttenuation: false, fog: false })));
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot([[0, 1], [0.1, 1], [0.13, 0.22], [0.4, 0.06], [1, 0]]), color: bright("#dfe8ff", 1.6), blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  moon.position.copy(MOON).setLength(800); moon.scale.setScalar(330); sky.add(moon);
  const hills = ['#1d2847', '#18223f', '#131b34'].map(color => ({ m: new THREE.MeshBasicMaterial({ color, fog: false }), list: [] }));
  for (let i = 0; i < 46; i++) {
    const h = new THREE.Object3D(), a = i / 46 * Math.PI * 2, r = 820 - (i % 3) * 40;
    h.position.set(Math.cos(a) * r, -8, Math.sin(a) * r); h.scale.set(95 + rnd() * 60, 32 + rnd() * 42 - (i % 3) * 6, 60); h.rotation.y = -a + Math.PI / 2; h.updateMatrix(); hills[i % 3].list.push(new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8).toNonIndexed().applyMatrix4(h.matrix), hills[i % 3].m));
  }
  for (const h of hills) sky.add(joinMeshes(h.list));
  scene.add(sky); scene.fog = new THREE.Fog("#1b2747", LOOK.fogNear, LOOK.fogFar); return sky;
}

// ---------- moonlight ----------
export function buildLight(renderer, scene, sky) {
  scene.add(new THREE.HemisphereLight("#6f88cc", "#171a26", LOOK.skyLight));                       // blue from above, nearly black from below
  const moon = new THREE.DirectionalLight("#a9c0ff", LOOK.moon), SIZE = 65, MAP = 2048; moon.castShadow = true; moon.shadow.mapSize.set(MAP, MAP);
  Object.assign(moon.shadow.camera, { left: -SIZE, right: SIZE, top: SIZE, bottom: -SIZE, near: 1, far: 260 }); moon.shadow.bias = -0.0006; moon.shadow.normalBias = 0.05; scene.add(moon, moon.target);
  // the sky as something shiny surfaces can reflect
  const maker = new THREE.PMREMGenerator(renderer), copy = new THREE.Scene(); copy.add(sky.clone()); scene.environment = maker.fromScene(copy, 0.02, 1, 2000).texture; scene.environmentIntensity = 0.45; maker.dispose();
  const right = new THREE.Vector3(0, 1, 0).cross(MOON).normalize(), up = MOON.clone().cross(right).normalize(), at = new THREE.Vector3(), step = SIZE * 2 / MAP;
  return { moon, follow(x, y, z) {                                                                     // move in whole shadow pixels, or the edges shimmer as you drive
    at.set(x, y, z); const r = at.dot(right), u = at.dot(up); at.addScaledVector(right, Math.round(r / step) * step - r).addScaledVector(up, Math.round(u / step) * step - u);
    moon.target.position.copy(at); moon.position.copy(at).add(MOON);
  } };
}

// ---------- the final picture: draw the scene, add glow, then turn it into screen colours ----------
export const QUALITY = ["Low", "Medium", "High"];
export function buildPicture(renderer, scene, camera, light, lamps) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = LOOK.exposure;   // film-like colours: bright lights fade to white instead of clipping
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
  const glow = new UnrealBloomPass(new THREE.Vector2(256, 256), LOOK.glow, 0.55, 1);
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(glow); composer.addPass(new OutputPass());
  return {
    composer, level: 1,                      // starts on Medium
    resize(level = this.level) {
      this.level = level; glow.enabled = level > 0 && LOOK.glow > 0; light.moon.castShadow = level > 0; lamps.use([2, 3, 6][level]);
      const smooth = [0, 2, 4][level]; for (const t of [composer.renderTarget1, composer.renderTarget2]) if (t.samples !== smooth) { t.samples = smooth; t.dispose(); }      // smoother edges cost more
      const fine = matchMedia("(pointer: coarse)").matches ? Math.min(devicePixelRatio, 2) * 0.65 : 1;      // phone screens pack in far more dots
      const ratio = level === 2 ? Math.min(devicePixelRatio, 2) : fine * (level === 1 ? 0.85 : 0.7);
      renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); composer.setPixelRatio(ratio); composer.setSize(innerWidth, innerHeight);
      if (level < 2) glow.setSize(innerWidth * ratio / 2, innerHeight * ratio / 2);              // it's blurry anyway, so a smaller glow looks the same
    },
    draw() { composer.render(); },
  };
}
