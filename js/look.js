// The look of the game: night sky, moonlight, surfaces and glow. LOOK has the numbers to play with.
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { joinMeshes } from "./build.js";
import { AKINA } from "./maps.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

// ---------- mist ----------
// Mist lies in the lowest parts of the valley. Everything already fades into fog with distance, so the mist is a small addition to that fog:
// the lower something is, and the further away, the more of it you see through mist. No extra shapes to draw, so it costs next to nothing.
const MIST = { level: AKINA ? 1.5 : 6.5, colour: "0.155, 0.205, 0.335", strength: 0.5, dip: AKINA ? "9999.0, 9999.0" : "-211.0, -20.0", dipLevel: 13.5 };      // dip = the bottom of Eau Rouge, a hollow of its own
THREE.ShaderChunk.fog_pars_vertex = THREE.ShaderChunk.fog_pars_vertex.replace("varying float vFogDepth;", "varying float vFogDepth;\n\tvarying vec3 vMist;");
THREE.ShaderChunk.fog_vertex = THREE.ShaderChunk.fog_vertex.replace("vFogDepth = - mvPosition.z;", "vFogDepth = - mvPosition.z;\n\tvMist = cameraPosition + mvPosition.xyz * mat3( viewMatrix );");
THREE.ShaderChunk.fog_pars_fragment = THREE.ShaderChunk.fog_pars_fragment.replace("varying float vFogDepth;", "varying float vFogDepth;\n\tvarying vec3 vMist;");
THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace("gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );", `
\tfloat low = max( smoothstep( ${MIST.level.toFixed(1)}, 0.5, vMist.y ), smoothstep( 80.0, 20.0, distance( vMist.xz, vec2( ${MIST.dip} ) ) ) * smoothstep( ${MIST.dipLevel.toFixed(1)}, 8.5, vMist.y ) );
\tfogFactor = max( fogFactor, low * ${MIST.strength.toFixed(2)} * ( 1.0 - exp( -vFogDepth * 0.016 ) ) );
\tgl_FragColor.rgb = mix( gl_FragColor.rgb, mix( fogColor, vec3( ${MIST.colour} ), low * 0.8 ), fogFactor );`);

export const LOOK = {
  exposure: 1.2,                             // overall brightness, like a camera
  moon: AKINA ? 1.8 : 1.5, skyLight: AKINA ? 1 : 0.75,                 // moon = the light that casts shadows, skyLight = soft light from everywhere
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
const dots = new Map();
export function softDot(stops) {
  const key = JSON.stringify(stops); if (dots.has(key)) return dots.get(key);                           // the same blob is used in lots of places, so only draw it once
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"), q = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, a] of stops) q.addColorStop(at, `rgba(255,255,255,${a})`); g.fillStyle = q; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); dots.set(key, t); return t;
}

const smoothUp = y => { const t = Math.max(0, Math.min(1, (y - 0.05) / 0.3)); return t * t * (3 - 2 * t); };
// ---------- sky: gradient, stars, moon and far hills. It follows the camera, so it always looks far away ----------
export function buildSky(scene) {
  const sky = new THREE.Group(), geo = new THREE.SphereGeometry(900, 96, 64), p = geo.attributes.position, col = [], c = new THREE.Color(), dir = new THREE.Vector3(), band = new THREE.Vector3(0.62, 0.5, -0.6).normalize();
  // the Milky Way: a faint, uneven band right across the sky. cloud = thin streaks near the horizon, catching the moon
  const wave = (a, b, d) => 0.5 + 0.5 * Math.sin(a * 2.1 + Math.sin(b * 3.7) * 1.3 + Math.sin(d * 5.3 + a) * 0.8), milky = v => Math.exp(-((v.dot(band) / 0.16) ** 2)) * (0.45 + 0.55 * wave(v.x * 5, v.y * 6, v.z * 5)), cloud = v => Math.exp(-(((v.y - 0.16) / 0.07) ** 2)) * Math.max(0, wave(Math.atan2(v.z, v.x) * 3, v.y * 22, v.x * 2) - 0.45) * 1.8;
  const [low, mid, high] = [SKY.low, SKY.mid, SKY.high].map(x => new THREE.Color(x));
  for (let i = 0; i < p.count; i++) { const t = Math.max(0, p.getY(i) / 900); t < 0.25 ? c.lerpColors(low, mid, t / 0.25) : c.lerpColors(mid, high, Math.min(1, (t - 0.25) / 0.5)); dir.fromBufferAttribute(p, i).normalize(); const m = milky(dir) * smoothUp(dir.y), w = dir.y > 0 ? cloud(dir) * (0.55 + 0.45 * Math.max(0, dir.dot(MOON) / MOON.length())) : 0; col.push(c.r + 0.034 * m + 0.018 * w, c.g + 0.034 * m + 0.022 * w, c.b + 0.055 * m + 0.034 * w); }
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); sky.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false })));
  const at = [], shine = [];
  for (let i = 0; i < 900; i++) { const a = rnd() * 6.283, h = 0.1 + rnd() * 0.88, r = Math.sqrt(1 - h * h), b = Math.min(0.95, 0.15 + rnd() ** 4 * 1.6); at.push(Math.cos(a) * r * 880, h * 880, Math.sin(a) * r * 880); shine.push(b * 0.85, b * 0.92, b); }
  for (let i = 0; i < 1500; i++) { const a = rnd() * 6.283, h = 0.08 + rnd() * 0.9, r = Math.sqrt(1 - h * h); dir.set(Math.cos(a) * r, h, Math.sin(a) * r); if (rnd() > milky(dir) * 1.3) continue; const b = 0.06 + rnd() ** 3 * 0.35; at.push(dir.x * 880, h * 880, dir.z * 880); shine.push(b * 0.9, b * 0.92, b); }      // faint stars crowd along the Milky Way
  const big = [], bigShine = []; for (let i = 0; i < 46; i++) { const a = rnd() * 6.283, h = 0.15 + rnd() * 0.8, r = Math.sqrt(1 - h * h), tint = [[1, 0.78, 0.6], [0.72, 0.84, 1], [1, 0.95, 0.85]][i % 3], b = 0.62 + rnd() * 0.33; big.push(Math.cos(a) * r * 879, h * 879, Math.sin(a) * r * 879); bigShine.push(...tint.map(k => k * b)); }      // a few bright ones, warm or blue
  const bigStars = new THREE.BufferGeometry(); bigStars.setAttribute("position", new THREE.Float32BufferAttribute(big, 3)); bigStars.setAttribute("color", new THREE.Float32BufferAttribute(bigShine, 3)); sky.add(new THREE.Points(bigStars, new THREE.PointsMaterial({ vertexColors: true, size: 3, sizeAttenuation: false, fog: false })));
  const stars = new THREE.BufferGeometry(); stars.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); stars.setAttribute("color", new THREE.Float32BufferAttribute(shine, 3));
  sky.add(new THREE.Points(stars, new THREE.PointsMaterial({ vertexColors: true, size: 1.8, sizeAttenuation: false, fog: false })));
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot([[0, 1], [0.1, 1], [0.13, 0.22], [0.4, 0.06], [1, 0]]), color: bright("#dfe8ff", 1.6), blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  sky.children[0].renderOrder = 9;                                                                      // drawn last, so hidden parts of it cost nothing
  moon.position.copy(MOON).setLength(800); moon.scale.setScalar(330); sky.add(moon);
  const hills = ['#1d2847', '#18223f', '#131b34'].map(color => ({ m: new THREE.MeshBasicMaterial({ color, fog: false }), list: [] }));
  for (let i = 0; i < 46; i++) {
    const h = new THREE.Object3D(), a = i / 46 * Math.PI * 2, r = 820 - (i % 3) * 40;
    h.position.set(Math.cos(a) * r, -8, Math.sin(a) * r); h.scale.set(95 + rnd() * 60, 32 + rnd() * 42 - (i % 3) * 6, 60); h.rotation.y = -a + Math.PI / 2; h.updateMatrix(); hills[i % 3].list.push(new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8).toNonIndexed().applyMatrix4(h.matrix), hills[i % 3].m));
  }
  for (const h of hills) sky.add(joinMeshes(h.list));
  scene.add(sky); scene.fog = new THREE.Fog(AKINA ? "#16203d" : "#1b2747", LOOK.fogNear, LOOK.fogFar); return sky;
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

// How many street lamps are real lights on Low, Medium and High
export const REAL_LAMPS = [2, 3, 6];
/** The graphics card has to turn every material into a program, which is most of the loading time. This lets it start while the rest of the world is still being built. */
export function buildWarmUp(renderer, scene, camera, moon, level) {
  moon.castShadow = level > 0; const standIns = [new THREE.SpotLight(), ...Array.from({ length: REAL_LAMPS[level] + 2 }, () => new THREE.PointLight())]; scene.add(...standIns);      // the programs depend on how many lights there are, so borrow the right number
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }), seen = new Set(scene.children);
  return {
    now() { renderer.setRenderTarget(target); for (const c of scene.children) if (!seen.has(c)) { seen.add(c); renderer.compile(c, camera, scene); } renderer.setRenderTarget(null); renderer.getContext().flush(); },
    end() { this.now(); scene.remove(...standIns); target.dispose(); },
  };
}

/** The library's glow, but it stops once the glow is worked out. Painting it onto the picture is left to the last step, because the picture with smooth edges is slow to paint on twice. */
class Glow extends UnrealBloomPass {
  render(renderer, _, picture) {
    const draw = (material, target, from, way) => { if (from) material.uniforms[way ? "colorTexture" : "tDiffuse"].value = from.texture; if (way) material.uniforms.direction.value = way; this.fsQuad.material = material; renderer.setRenderTarget(target); this.fsQuad.render(renderer); };
    draw(this.materialHighPassFilter, this.renderTargetBright, picture); let last = this.renderTargetBright;      // pick out the bright parts
    for (let i = 0; i < this.nMips; i++) { const blur = this.separableBlurMaterials[i], across = this.renderTargetsHorizontal[i], down = this.renderTargetsVertical[i]; draw(blur, across, last, UnrealBloomPass.BlurDirectionX); draw(blur, down, across, UnrealBloomPass.BlurDirectionY); last = down; }      // blur them, smaller and smaller
    draw(this.compositeMaterial, this.renderTargetsHorizontal[0]);                // and add the blurs together
  }
}

// ---------- the final picture: draw the scene, add glow, then turn it into screen colours ----------
export const QUALITY = ["Low", "Medium", "High"];
export function buildPicture(renderer, scene, camera, light, lamps) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = LOOK.exposure;   // film-like colours: bright lights fade to white instead of clipping
  // a smaller way to store each dot of the picture: half the memory and looks the same. Not every phone can do it, so ask first
  const gl = renderer.getContext(), canDo = gl.getExtension("EXT_color_buffer_float") && (gl.getInternalformatParameter(gl.RENDERBUFFER, gl.R11F_G11F_B10F, gl.SAMPLES)?.[0] ?? 0) >= 4, small = canDo ? { format: THREE.RGBFormat, internalFormat: "R11F_G11F_B10F" } : {};
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, ...small, samples: 4 }));
  const glow = new Glow(new THREE.Vector2(256, 256), LOOK.glow, 0.55, 1), last = new OutputPass(), none = new THREE.DataTexture(new Uint8Array(4), 1, 1); none.needsUpdate = true; glow.compositeMaterial.uniforms.bloomRadius.value = 0.55;
  last.uniforms.tGlow = { value: none }; last.material.fragmentShader = last.material.fragmentShader.replace("uniform sampler2D tDiffuse;", "uniform sampler2D tDiffuse, tGlow;").replace("texture2D( tDiffuse, vUv );", "texture2D( tDiffuse, vUv ); vec4 glow = texture2D( tGlow, vUv ); gl_FragColor.rgb += glow.rgb * glow.a;");
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(glow); composer.addPass(last);
  let unseen = null; const hidden = new THREE.PerspectiveCamera();
  const nothing = new THREE.Object3D(), settle = () => renderer.compile(nothing, camera, scene), waiting = () => renderer.info.programs.filter(p => !p.isReady()).length;      // three.js draws shadows before it counts the lights, so tell it about a change straight away
  return {
    composer, level: 1, wanted: 1,           // starts on Medium
    lights(level) { light.moon.castShadow = level > 0; lamps.use(REAL_LAMPS[level]); },
    /** Change level without a freeze. Each level has its own number of lights, so the graphics card needs new programs. Get them ready a few at a time while you keep driving, then switch. */
    async change(level) {
      this.wanted = level; const list = new Map(); scene.traverse(o => { if (o.material) for (const m of [o.material].flat()) list.set(m.uuid + !!o.isInstancedMesh + o.receiveShadow, o); });
      for (const o of list.values()) {
        const had = renderer.info.programs.length, target = renderer.getRenderTarget(); this.lights(level); renderer.setRenderTarget(composer.readBuffer); renderer.compile(o, camera, scene); this.lights(this.level); settle(); renderer.setRenderTarget(target);
        if (renderer.info.programs.length > had) do await new Promise(r => setTimeout(r, 30)); while (waiting() > 2); if (this.wanted !== level) return;
      }
      while (waiting()) await new Promise(r => setTimeout(r, 30)); if (this.wanted === level) this.resize(level);
    },
    resize(level = this.level) {
      if (arguments.length) this.wanted = level; this.level = level; glow.enabled = level > 0 && LOOK.glow > 0; last.uniforms.tGlow.value = glow.enabled ? glow.renderTargetsHorizontal[0].texture : none; this.lights(level); settle();
      const smooth = [0, 2, 4][level]; for (const t of [composer.renderTarget1, composer.renderTarget2]) if (t.samples !== smooth) { t.samples = smooth; t.dispose(); }      // smoother edges cost more
      const fine = matchMedia("(pointer: coarse)").matches ? Math.min(devicePixelRatio, 2) * 0.65 : 1;      // phone screens pack in far more dots
      const ratio = level === 2 ? Math.min(devicePixelRatio, 2) : fine * (level === 1 ? 0.85 : 0.7);
      renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); composer.setPixelRatio(ratio); composer.setSize(innerWidth, innerHeight);
      if (level < 2) glow.setSize(innerWidth * ratio / 2, innerHeight * ratio / 2);              // it's blurry anyway, so a smaller glow looks the same
    },
    /** Start getting the glow and the final step ready early, next to everything else. They used to wait for the first picture and then go one by one. */
    prepare(level) {
      const own = new THREE.Scene(), flat = new THREE.PlaneGeometry(2, 2), start = (m, target) => { renderer.setRenderTarget(target); renderer.compile(new THREE.Mesh(flat, m), hidden, own); };
      if (level > 0) { for (const m of [glow.materialHighPassFilter, ...glow.separableBlurMaterials, glow.compositeMaterial]) start(m, glow.renderTargetBright); }
      last._outputColorSpace = renderer.outputColorSpace; last._toneMapping = renderer.toneMapping; last.material.defines = { SRGB_TRANSFER: "", ACES_FILMIC_TONE_MAPPING: "" }; last.material.needsUpdate = true; start(last.material, null); renderer.getContext().flush();
    },
    /** Graphics cards put off the last bit of work until something is first drawn, which made a hitch at the first spark or the first look at a landmark. So draw everything once, very small and out of sight, a few things after each picture. */
    rehearse() {
      if (!unseen) { const LAYER = 9; unseen = []; scene.traverse(o => { if (o.isLight) o.layers.enable(LAYER); else if (o.material) unseen.push(o); }); hidden.copy(camera); hidden.layers.set(LAYER); } if (!unseen.length) return;
      const few = unseen.splice(0, 3), back = []; for (const o of few) { back.push([o, o.visible, o.frustumCulled]); o.frustumCulled = false; o.layers.enable(9); for (let p = o; p; p = p.parent) { if (p !== o) back.push([p, p.visible, p.frustumCulled]); p.visible = true; } }
      const tiny = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, ...small, samples: composer.readBuffer.samples }), shadows = renderer.shadowMap; shadows.autoUpdate = false; renderer.setRenderTarget(tiny); renderer.render(scene, hidden); renderer.setRenderTarget(null); shadows.autoUpdate = true; tiny.dispose();
      for (const o of few) o.layers.disable(9); for (const [o, visible, culled] of back.reverse()) { o.visible = visible; o.frustumCulled = culled; }
    },
    /** Get something new ready for the graphics card before it's shown, so it doesn't make the game stutter. Resolves when it's done. */
    ready(o) { const target = renderer.getRenderTarget(); renderer.setRenderTarget(composer.readBuffer); const done = renderer.compileAsync(o, camera, scene); settle(); renderer.setRenderTarget(target); return done; },
    draw() { composer.render(); },
  };
}
