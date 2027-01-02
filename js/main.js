import * as THREE from "three";
import { buildWorld, drawMap, props } from "./world.js";
import { BOX, CARS, FEEL, TO_BEAT, base, garage, versions, unlock, unlocked, chooseCar, fitGear, gearbox, newState, placeOnTrack, shiftGear, step } from "./car.js";
import { kerbAt, nearest, progress, pts, wrap, HALF, LOOP, N, START as LINE } from "./track.js";
import { AKINA, MAP, openMap } from "./maps.js";
import { groundHeight, slopes } from "./height.js";
import { buildSparks } from "./sparks.js";
import { buildGhost } from "./ghost.js";
import { newDrift, scoreDrift, total } from "./drift.js";
import { buildPad } from "./gamepad.js";
import { buildGauge } from "./gauges.js";
import { VIEWS, buildCameras, placeTvCameras, filmFrom, poseAt } from "./cameras.js";
import { buildSmoke } from "./smoke.js";
import { buildSound } from "./sound.js";
import { buildBounce, pose } from "./stance.js";
import { buildBackfire } from "./backfire.js";
import { buildSettings, change, settings } from "./settings.js";
import { STOPS, buildGuide } from "./guide.js";
import { buildEggs } from "./eggs.js";
import { buildBrakes } from "./brakes.js";
import { buildRadio } from "./radio.js";
import { buildFreeLook } from "./freelook.js";
import { ALL, PLACES } from "./projects.js";
import { drawPspiScreen } from "./pspi.js";
import { changesOften, drawOnce, joinStill } from "./build.js";
import { LOOK, QUALITY, bright, buildLight, buildPicture, buildSky, buildWarmUp, softDot } from "./look.js";

const $ = id => document.getElementById(id);
if (AKINA) { $("scene").setAttribute("aria-label", "A 3D version of Mount Akina, a mountain road in Japan. Drive from the top to the bottom."); document.title = "Mt. Akina | " + document.title; $("intro").querySelector("b").textContent = "Mt. Akina"; $("intro").querySelector("span").textContent = "The downhill, from the top of the pass to the lights of Ikaho"; $("intro-guide").hidden = true; $("intro-map").textContent = "Drive Spa"; $("timing").querySelector("span").textContent = "Run"; }
if (!AKINA) $("help-song").hidden = $("help-stories").hidden = true;
const query = new URLSearchParams(location.search);          // ?demo drives itself, used for testing

// ---------- scene ----------
const renderer = new THREE.WebGLRenderer({ canvas: $("scene"), powerPreference: "high-performance" });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, 1, 0.5, 1000);
let autoQuality = true, startLevel = matchMedia("(pointer: coarse)").matches ? 0 : 1;       // phones start on Low
{ let q = query.get("q"); try { q ??= localStorage.getItem("graphics"); } catch {} if (q != null && QUALITY[+q]) { startLevel = +q; autoQuality = false; } }
const sky = buildSky(scene), light = buildLight(renderer, scene, sky), warmUp = buildWarmUp(renderer, scene, camera, light.moon, startLevel), world = buildWorld(scene, sky, () => warmUp.now()); warmUp.end();
const picture = buildPicture(renderer, scene, camera, light, world.streetLamps); picture.prepare(startLevel);

// lights that ride on the car: headlights in front, a red glow behind, and a soft dark patch underneath so it sits on the road
const rig = new THREE.Group(), beams = new THREE.SpotLight("#fff0c8", LOOK.headlights, 95, 0.44, 0.8, 0.25), rear = new THREE.PointLight("#ff2a1f", 0, 11, 1.8);
beams.position.set(0, 2.4, 1.8); beams.target.position.set(0, 0, 30); rear.position.set(0, 0.7, -3); rig.add(beams, beams.target, rear);
const under = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: softDot([[0, 0.8], [0.5, 0.6], [1, 0]]), color: "#000", transparent: true, depthWrite: false, fog: false })); under.position.y = 0.1; rig.add(under);
const spotlight = new THREE.PointLight("#fff", 0, 34, 1.3); scene.add(spotlight);           // lights up whichever project is nearest
const ghost = buildGhost(scene), gauge = buildGauge($("gauge")); let carId = query.get("car") || "ae86", model; const parked = {};
try { carId = query.get("car") || (unlocked() && sessionStorage.getItem("car")) || localStorage.getItem("car") || carId; } catch {} if (!garage().includes(base(carId))) carId = "ae86";
// pop-up headlights: 1 = up, 0 = shut. They take half a second to move
const popups = { up: true, at: 1 }, BULB = new THREE.Color(), BULB_OFF = new THREE.Color("#1b1e24");
function movePopups(dt) { const p = model.popups; if (!p) return 1; popups.at = THREE.MathUtils.clamp(popups.at + (popups.up ? dt : -dt) / 0.5, 0, 1); p.open(THREE.MathUtils.smoothstep(popups.at, 0, 1)); const lit = THREE.MathUtils.smoothstep(popups.at, 0.7, 1); p.lens.color.lerpColors(BULB_OFF, BULB, lit); return lit; }      // the lamps only light once they're nearly up
const flames = buildBackfire(); let wasShifting = false, wasGear = 0, flash = 0; const TAIL = new THREE.Color("#ff2a1f"), FIRE = new THREE.Color("#ff8a3a"); rig.add(flames.group);      // exhaust flames after a gear change
const bounce = buildBounce();                                  // the F1 car's porpoising
/** The cars you're not driving wait in the garages at Spa, or in the car park on Akina. Dad's cars always stand together: in one garage of their own, or in spaces next to each other. */
function parkCars(id) {
  const others = garage().filter(k => k !== base(id)), dads = others.filter(k => CARS[k].dad), rest = others.filter(k => !CARS[k].dad), bays = world.pits.bays, n = bays.length, where = [];
  if (others.length <= n) [...rest, ...dads].forEach((k, i) => where.push([k, bays[i], 0]));                     // a space each
  else { dads.forEach((k, i) => where.push([k, bays[n - 1], (i - (dads.length - 1) / 2) * (dads.length > 2 ? 2.3 : 3)])); const two = rest.length - (n - 1); rest.forEach((k, i) => { const second = i >= n - 1, at = second ? i - (n - 1) : i; where.push([k, bays[at], at < two ? second ? 1.75 : -1.75 : 0]); }); }      // more cars than garages, so some of them share
  for (const [k, bay, aside] of where) {
    if (!parked[k]) { parked[k] = joinStill(CARS[k].build().car); if (!AKINA) parked[k].traverse(o => { o.castShadow = false; }); }      // no moonlight reaches inside the garages
    const c = parked[k]; c.position.copy(bay.position); c.rotation.y = bay.rotation.y; c.translateZ(-4.2); c.translateX(aside); c.position.y += 0.09; scene.add(c);
  }
}
const later = [];                                                    // things to do before the next picture, when nothing is half finished
const brakes = buildBrakes();                                  // glowing discs, and the fade on Mt. Akina
function useCar(id) { later.push(() => radio.reset()); bounce.reset(); flames.use(id); ghost.use(id); gauge.use(id); if (model) scene.remove(model.car); carId = id; model = chooseCar(id); popups.up = true; popups.at = 1; if (model.popups) BULB.copy(model.bulb ??= model.popups.lens.color.clone()); model.car.add(rig); scene.add(model.car); brakes.use(id, model);
  parkCars(id); if (parked[base(id)]) scene.remove(parked[base(id)]); if (versions(id).length > 1) try { localStorage.setItem("version-" + base(id), id); } catch {}
  try { if (CARS[id].prize) sessionStorage.setItem("car", id); else { sessionStorage.removeItem("car"); localStorage.setItem("car", id); } } catch {} }
useCar(carId);
function resize() { picture.resize(); gauge.resize(); camera.aspect = innerWidth / innerHeight; camera.fov = innerWidth < innerHeight ? 72 : 55; camera.updateProjectionMatrix(); }
picture.level = picture.wanted = startLevel;
addEventListener("resize", resize); resize();

const sparks = buildSparks(scene), smoke = buildSmoke(scene, camera), dust = buildSmoke(scene, camera, true), sound = buildSound(on => { $("sound").textContent = on ? "Sound on" : "Sound off"; }, showSong), engine = { gear: 0, rpm: 1000, wait: 0, boost: 0, vx: 0, vz: 0 };
$("sound").onclick = e => { sound.toggle(); e.currentTarget.blur(); };

// skid marks: a fixed pool, oldest reused first
const SKIDS = 500, skids = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.42, 1.1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#1b1d24", transparent: true, opacity: 0.45, depthWrite: false }), SKIDS);
skids.frustumCulled = false; const dummy = new THREE.Object3D(); dummy.position.y = -50; dummy.updateMatrix(); for (let i = 0; i < SKIDS; i++) skids.setMatrixAt(i, dummy.matrix); scene.add(changesOften(skids));
let skidAt = 0, skidDist = 0;

// ---------- state ----------
const s = newState(), START = LOOP ? N - 9 : LINE - 9; placeOnTrack(s, START);
const input = { gas: 0, brake: 0, left: 0, right: 0, drift: 0, look: 0 }, drive = { ...input };      // input = keys and touch, drive = those plus the controller
let clock = 0, locked = false, place = null, houseSeen = -99;
const CHECKS = 12, segAt = i => Math.max(-1, Math.min(LOOP ? CHECKS - 1 : CHECKS, Math.floor(progress(i) * CHECKS)));      // which twelfth of the lap a slice is in. On an open road -1 is before the start and 12 is past the finish
const lap = { next: 0, seg: segAt(nearest(s.x, s.z).i), running: false, start: 0, marks: [], last: null, best: null, bestS: [null, null, null] };
const lapKey = () => MAP + "-best2-" + carId;                       // each car keeps its own best lap
function loadBest() { Object.assign(lap, { best: null, bestS: [null, null, null] }); try { const b = JSON.parse(localStorage.getItem(lapKey())); if (b && b.best > 0 && b.bestS?.length === 3) Object.assign(lap, b); } catch {} }
loadBest();

// ---------- drift score ----------
const drift = newDrift(), driftKey = () => MAP + "-drift-" + carId; let bestDrift = 0, driftShown = -9;
function loadDrift() { bestDrift = 0; Object.assign(drift, newDrift()); try { const v = +localStorage.getItem(driftKey()); if (v > 0 && v < 1e7) bestDrift = Math.round(v); } catch {} }
loadDrift();
function updateDrift() {
  const r = scoreDrift(drift, s, DT); if (!r) return; const box = $("drift"); driftShown = clock;
  let kind = r.end; if (r.end === "banked" && r.score > bestDrift) { kind = "best"; bestDrift = r.score; try { localStorage.setItem(driftKey(), bestDrift); } catch {} }
  box.className = "show " + kind; box.querySelector("b").textContent = r.score.toLocaleString("en"); box.querySelector("em").textContent = { lost: "Lost it", banked: "", best: "Best drift!" }[kind]; box.querySelector("i").style.transform = "scaleX(0)"; if (kind === "best") sound.play("chime", true);
}
function showDrift() {
  $("best-drift").textContent = bestDrift ? bestDrift.toLocaleString("en") : "–"; const box = $("drift");
  if (drift.points > 200) { box.className = "show"; box.querySelector("b").textContent = Math.round(drift.points).toLocaleString("en"); box.querySelector("em").textContent = "×" + drift.combo; box.querySelector("i").style.transform = `scaleX(${Math.max(0, drift.left / 2.2)})`; }
  else if (clock - driftShown > 1.8) box.classList.remove("show");
}

// ---------- messages, lights ----------
let msgTimer; function say(text, ms = 1600) { $("message").textContent = text; $("message").classList.add("show"); clearTimeout(msgTimer); msgTimer = setTimeout(() => $("message").classList.remove("show"), ms); }
/** The quiet message at the bottom, for when you find an easter egg. */
let eggTimer; function tell(text) { $("egg").textContent = text; $("egg").classList.add("show"); clearTimeout(eggTimer); eggTimer = setTimeout(() => $("egg").classList.remove("show"), 4200); }
/** Somebody says something in the box at the bottom: you, or a car behind you. It never talks over the mystery driver. */
let thoughtTimer; function think(text, name = "You", ms = 5200) { const box = $("story"); if (!box.hidden && !box.classList.contains("thought") || guide.on) return; box.querySelector("b").textContent = name; for (const e of ["span", "p"]) box.querySelector(e).textContent = text; box.hidden = false; box.style.opacity = ""; box.classList.add("quiet", "thought"); requestAnimationFrame(() => box.classList.add("show")); clearTimeout(thoughtTimer); thoughtTimer = setTimeout(() => { if (!box.classList.contains("thought")) return; box.classList.remove("show", "thought"); box.hidden = true; }, ms); }
const radio = buildRadio(() => carId, think, () => $("story").hidden), ours = () => (carId === "ecolo" || carId === "f1") && !duel?.on;      // the two cars with a radio
const fmt = t => t == null ? "–:––.–––" : `${Math.floor(t / 60)}:${(t % 60).toFixed(3).padStart(6, "0")}`;
const RED = bright("#ff2a1f", 4), DIM = bright("#ff2a1f", 0.55), OFF = new THREE.Color("#34221f"), WARM = bright("#ffd77a", 1.8), UNLIT = new THREE.Color("#39404f"); let race = null;
function setLights(n) { [...$("lights").children].forEach((e, i) => e.classList.toggle("on", i < n)); world.lamps.forEach((l, i) => l.material.color.copy(i < n ? RED : OFF)); }
function raceStart() {
  brakes.cool(); radio.reset(); shocks = 0; lastShock = -1; placeOnTrack(s, START); Object.assign(drift, newDrift()); Object.assign(lap, { next: 0, seg: LOOP ? CHECKS - 1 : -1, running: false, marks: [] }); sectorColours = ["", "", ""];
  for (const p of props) { p.mesh.position.set(p.home[0], p.rest, p.home[1]); p.mesh.rotation.set(0, 0, 0); p.v.set(0, 0, 0); p.awake = false; }
  if (AKINA) carId === "kei" ? sound.play("music", "only", TOFU_SONG, true) : sound.play("music", "start", true); locked = true; race = { lit: 0, from: clock, out: 5 + 0.4 + Math.random() * 1.6 }; $("lights").hidden = false; setLights(0);
}
function updateRace() {
  if (!race) return; const t = clock - race.from;
  if (locked) { if (t >= race.out) { locked = false; setLights(0); say("Go!", 900); sound.play("go"); if (AKINA) sound.play("music", "go"); } else { const lit = Math.min(5, Math.floor(t)); if (lit > race.lit) sound.play("light"); race.lit = lit; setLights(lit); } }
  else if (t > race.out + 1) { $("lights").hidden = true; race = null; }
}

// ---------- lap timing: 12 checkpoints in order, so cutting across the grass doesn't count ----------
let sectorColours = ["", "", ""];
function updateLap() {
  if (s.near.dist > HALF + 3 && !s.inPit) return;         // the line runs across the pit lane as well, so a lap through the pits counts
  const seg = segAt(s.near.i); if (seg === lap.seg) return;
  const begun = seg === 0 && lap.seg === (LOOP ? CHECKS - 1 : -1), done = lap.running && (LOOP ? begun && lap.next === 0 : seg === CHECKS && lap.next === CHECKS); lap.seg = seg;
  if (begun || done) {
    const was = lap.best; if (done) { mark(2); const time = clock - lap.start; lap.last = time; ghost.finish(carId, time, lap.best == null || time < lap.best, kansei?.memory && { you: carId, at: kansei.memory.at, from: kansei.memory.from, path: kansei.memory.path }); if (lap.best != null && time < lap.best) eggs.best(); sound.play("chime", lap.best == null || time < lap.best); if (lap.best == null || time < lap.best) { say(lap.best == null ? LOOP ? "First lap: " : "First run: " + fmt(time) : "New best: " + fmt(time), 2600); lap.best = time; } else say(fmt(time), 2200);
      try { localStorage.setItem(lapKey(), JSON.stringify({ best: lap.best, bestS: lap.bestS })); } catch {} }
    else sectorColours = ["", "", ""];
    const time = lap.last; if (done && ours()) setTimeout(radio.call, 2800, was == null || time < was ? "best" : "done");
    if (done && AKINA) { tofu?.finish(lap.last); tales?.finish(lap.last); challenge(lap.last); }
    if (!begun) { Object.assign(lap, { running: false, next: 0 }); return; }      // the bottom of the mountain
    ghost.start(); Object.assign(lap, { running: true, start: clock, next: 1, marks: [clock] });
  } else if (lap.running && seg === lap.next) { lap.next = LOOP ? (lap.next + 1) % CHECKS : lap.next + 1; if (seg === 4) { sectorColours = ["", "", ""]; mark(0); } if (seg === 8) mark(1); }
}
function mark(i) { const t = clock - lap.marks[i]; lap.marks[i + 1] = clock; const best = lap.bestS[i] == null || t < lap.bestS[i]; if (best) lap.bestS[i] = t; sectorColours[i] = best ? "purple" : "yellow"; if (!best && i < 2 && ours()) radio.call("slow"); }

// ---------- project panel ----------
const paused = () => $("panel").open || $("menu").open || $("settings").open, letGo = () => { for (const k in input) input[k] = 0; };
function openPlace(p) {
  if (!p || paused()) return; letGo();
  $("p-title").textContent = p.title; $("p-tag").textContent = p.tag; $("p-text").textContent = p.text;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches, clip = $("p-video"); clip.hidden = !p.video; if (p.video) { clip.src = p.video; clip.poster = p.image; clip.setAttribute("aria-label", p.title + " in use"); if (!still) clip.play().catch(() => {}); } $("p-caption").hidden = !p.caption; $("p-caption").textContent = p.caption || "";
  $("p-img").hidden = !p.image || !!p.video; if (p.image) { $("p-img").src = p.image; $("p-img").alt = p.title; } else $("p-img").removeAttribute("src");
  $("p-links").replaceChildren(...p.links.map(([label, url]) => Object.assign(document.createElement("a"), { textContent: label, href: url, target: "_blank", rel: "noopener" })));
  $("panel").showModal();
}
$("close").onclick = () => $("panel").close(); $("prompt").onclick = () => openPlace(place);
$("panel").addEventListener("close", () => { const v = $("p-video"); v.pause(); v.removeAttribute("src"); v.load(); });
$("panel").addEventListener("click", e => { if (e.target === $("panel")) $("panel").close(); });

// ---------- jump menu ----------
/** Put the car in front of a project. The lap doesn't count, because you skipped part of it. */
function jumpTo(p) {
  if (!PLACES.includes(p)) return openMap("spa", p.id);                 // the projects are at Spa
  endGuide(); duel?.cancel();
  Object.assign(s, newState(), { x: p.zx + Math.sin(p.a) * 5, z: p.zz + Math.cos(p.a) * 5, h: p.a + Math.PI }); s.y = groundHeight(s.x, s.z); s.near = nearest(s.x, s.z);
  Object.assign(lap, { running: false, next: 0, marks: [], seg: segAt(s.near.i) }); sectorColours = ["", "", ""];
  Object.assign(drift, newDrift()); locked = false; race = null; $("lights").hidden = true; setLights(0); cams.snap();
}
function openMenu() { if (!paused()) { looked = true; letGo(); $("menu").showModal(); $("places").querySelector("button").focus(); } }
$("open-menu").onclick = openMenu; $("menu").querySelector(".close").onclick = () => $("menu").close();
$("menu").addEventListener("click", e => { if (e.target === $("menu")) $("menu").close(); });
$("menu").addEventListener("keydown", e => { const p = /^\d$/.test(e.key) ? ALL[(+e.key + 9) % 10] : null; if (p) { $("menu").close(); jumpTo(p); } if (e.code === "KeyM") $("menu").close(); if (p || e.code === "KeyM") { e.stopPropagation(); e.preventDefault(); } });
$("places").append(...ALL.map((p, i) => {
  const li = document.createElement("li"), go = document.createElement("button"), read = document.createElement("button"); go.className = "go"; go.style.setProperty("--c", p.color);
  go.append(Object.assign(document.createElement("b"), { textContent: (i < 10 ? `${(i + 1) % 10}. ` : "") + p.title }), Object.assign(document.createElement("span"), { textContent: p.tag }));
  read.textContent = "Read"; read.setAttribute("aria-label", "Read about " + p.title);
  go.onclick = () => { $("menu").close(); jumpTo(p); }; read.onclick = () => { $("menu").close(); openPlace(p); }; li.append(go, read); return li;
}));

// ---------- first visit: two short tips, each shown until you've done it ----------
const touchy = matchMedia("(pointer: coarse)").matches, tips = [
  { text: touchy ? "Hold Go to drive. Slide your thumb on the left pad to steer." : "Hold W to drive, and steer with A and D.", done: () => Math.abs(s.speed) > 9, most: 60 },
  AKINA ? { text: touchy ? "Race to the bottom. In tight bends, drop your inside wheels in the gutter and it pulls you round." : "Race to the bottom. Tight bend? Drop your inside wheels in the gutter and it pulls you round. R starts again, P goes back to Spa.", done: () => looked, most: 14 } :
  { text: touchy ? "Each beam of light is a project. Park in its ring, or tap Projects to jump there." : "Each beam of light is a project. Park in its ring and press E, or press M to jump there.", done: () => place !== null || looked, most: 14 },
];
let tip = tips.length, tipFrom = 0, looked = false; try { if (!localStorage.getItem("been-here")) tip = 0; } catch {}
function updateTips() {
  if (tip >= tips.length) return; if (!tipFrom) { tipFrom = clock + 0.01; $("hint").textContent = tips[tip].text; $("hint").classList.add("show"); }
  if (!tips[tip].done() && clock - tipFrom < tips[tip].most) return;
  $("hint").classList.remove("show"); tip++; tipFrom = 0; if (tip === tips.length) try { localStorage.setItem("been-here", "1"); } catch {}
}

// ---------- controls ----------
/** The version of a car you drove last. */
const version = id => { let v = null; try { v = localStorage.getItem("version-" + id); } catch {} return versions(id).includes(v) ? v : id; };
/** Swap to another car on the spot. Each one has its own best times and ghost, so the lap starts again. */
function changeTo(id) { useCar(id); fitGear(s); loadBest(); loadDrift(); Object.assign(lap, { running: false, next: 0, last: null, marks: [] }); sectorColours = ["", "", ""]; }
const KEYS = { KeyW: "gas", ArrowUp: "gas", KeyS: "brake", ArrowDown: "brake", KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right", Space: "drift", KeyB: "look" };
addEventListener("keydown", e => {
  if (paused() || e.ctrlKey || e.metaKey || e.altKey) return;
  if (KEYS[e.code]) { if (e.code === "Space" && document.activeElement?.matches("a,button")) document.activeElement.blur(); input[KEYS[e.code]] = 1; e.preventDefault(); return; }
  if (e.repeat) return; if (guide.on && ["KeyR", "KeyF", "KeyQ", "KeyT"].includes(e.code)) endGuide("You're driving"); if (guide.on && e.code === "Escape") return endGuide("You're driving");
  if (e.code === "KeyE") { if (BOX.manual && !(place && Math.abs(s.speed) < 1.5)) changeGear(1); else openPlace(place); e.preventDefault(); }
  if (e.code === "KeyQ" && BOX.manual) changeGear(-1);
  if (e.code === "KeyX") useGearbox(!BOX.manual, true);
  if (e.code === "KeyM") { openMenu(); e.preventDefault(); }
  if (e.code === "KeyO") { openSettings(); e.preventDefault(); }
  if (e.code === "KeyR") { duel?.cancel(); kansei?.cancel(); noDelivery(); noTale(); raceStart(); }
  if (e.code === "KeyP") openMap(AKINA ? "spa" : "akina");
  if (e.code === "KeyV") { duel?.cancel(); kansei?.cancel(); kanseiRun = null; noDelivery(); noTale(); const ids = garage(); changeTo(version(ids[(ids.indexOf(base(carId)) + 1) % ids.length])); say(CARS[carId].name); if (versions(carId).length > 1) tell(touchy ? "This one has two versions: see the menu" : "Press U for its other version"); }
  if (e.code === "KeyU") { const all = versions(carId); if (all.length < 2) say("Only the GT86 has a second version", 2200); else { duel?.cancel(); changeTo(all[(all.indexOf(carId) + 1) % all.length]); say(CARS[carId].versionOf ? "GT86: early version, 200 PS" : "GT86: turbo version, 258 PS", 2400); } }
  if (e.code === "KeyN") sound.toggle();
  if (e.code === "KeyK") { if (!AKINA) say("The stories are on Mt. Akina", 2200); else { setStories(!settings.stories); say(settings.stories ? s.near.i > START + 20 ? "Stories on, from the next run" : "Stories on" : "Stories off: just you and the clock", 2600); } }
  if (e.code === "KeyJ") { if (!AKINA) say("The music is on Mt. Akina", 2200); else if (settings.music === 0) say("The music is turned down in the settings", 2400); else sound.play("music", "start", false); }
  if (e.code === "KeyH") say(ghost.toggle() ? ghost.best ? "Ghost on" : "Ghost on: finish a lap first" : "Ghost off");
  if (e.code === "KeyC") say("Camera: " + cams.next());
  if (e.code === "KeyL") { if (model.popups) popups.up = !popups.up; say(!model.popups ? "This car has no pop-ups" : popups.up ? "Pop-ups up" : "Pop-ups down"); }
  if (e.code === "KeyT") startReplay();
  if (e.code === "KeyG") { autoQuality = false; picture.change((picture.wanted + 2) % 3); say("Graphics: " + QUALITY[picture.wanted]); try { localStorage.setItem("graphics", picture.wanted); } catch {} }
  if (e.code === "KeyF" && !locked && !duel?.holding) { placeOnTrack(s, s.near.i); }
});
// the row of buttons in the menu presses the same keys, so phones can use them too
for (const b of document.querySelectorAll("#extras [data-press]")) b.onclick = () => { $("menu").close(); dispatchEvent(new KeyboardEvent("keydown", { code: b.dataset.press })); };
addEventListener("keyup", e => { if (KEYS[e.code]) input[KEYS[e.code]] = 0; });
addEventListener("blur", () => { for (const k in input) input[k] = 0; });
// steering pad: how far your thumb is from the middle is how far the wheels turn
{ const pad = $("steer"), knob = pad.querySelector("b"), turn = v => { input.left = Math.max(0, -v); input.right = Math.max(0, v); knob.style.transform = `translateX(${v * 50}px)`; pad.setAttribute("aria-valuenow", Math.round(v * 100)); };
  const move = e => { const r = pad.getBoundingClientRect(); turn(Math.max(-1, Math.min(1, (e.clientX - r.x - r.width / 2) / (r.width * 0.36)))); };
  pad.addEventListener("pointerdown", e => { e.preventDefault(); pad.setPointerCapture(e.pointerId); move(e); }); pad.addEventListener("pointermove", e => { if (pad.hasPointerCapture(e.pointerId)) move(e); });
  for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) pad.addEventListener(n, () => turn(0)); }
for (const b of document.querySelectorAll("#touch [data-key]")) {
  const set = v => e => { e.preventDefault(); input[b.dataset.key] = v; };
  b.addEventListener("pointerdown", e => { b.setPointerCapture(e.pointerId); set(1)(e); });
  for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) b.addEventListener(n, set(0));
  b.addEventListener("contextmenu", e => e.preventDefault());
}

// ---------- gearbox ----------
/** Automatic or sequential. Your choice is remembered. */
function useGearbox(manual, tell) {
  BOX.manual = manual; document.body.classList.toggle("sequential", manual); $("shifter").hidden = !manual; if (!manual) fitGear(s); try { localStorage.setItem("gearbox", manual ? "sequential" : "automatic"); } catch {}
  if (tell) say(manual ? touchy ? "Sequential: use the + and − buttons" : pad.connected ? "Sequential: bumpers to shift" : "Sequential: Q down, E up" : "Automatic", 2200);
}
function changeGear(way) { if (replay || tour || paused() || locked) return; const r = shiftGear(s, way); if (r === "too fast") { refused = clock; } }
let refused = -9;
/** The little panel by the gauge in sequential mode: your gear, and when to shift. */
function showGear() {
  if (!BOX.manual) return; const d = BOX.drive; s.gear = Math.min(s.gear, d.gears.length - 1); const box = $("shifter"), k = engine.rpm / d.redline, go = s.gas > 0.3, kmh = Math.max(0, s.speed) * 7;
  const hint = clock - refused < 0.9 && clock >= refused ? "no" : s.neutral ? "" : go && s.gear < d.gears.length - 1 && kmh > d.up[s.gear] * 0.955 ? "up" : s.gear > 0 && go && d.pull(s.gear - 1, kmh) > d.pull(s.gear, kmh) * 1.15 && kmh < d.up[s.gear - 1] * 0.8 ? "down" : "";
  const gear = s.speed < -0.5 ? "R" : s.neutral ? "N" : String(s.gear + 1); if (box.dataset.now === gear + hint) return; box.dataset.now = gear + hint; box.className = hint; box.querySelector("b").textContent = gear; box.querySelector("span").textContent = { up: "▲ Shift up", down: "▼ Shift down", no: "Too fast", "": "Gear" }[hint];
}
for (const b of document.querySelectorAll("#touch [data-shift]")) b.addEventListener("pointerdown", e => { e.preventDefault(); changeGear(+b.dataset.shift); });

// ---------- show me around ----------
const GUIDE_BUTTONS = [["Previous", () => { closePanel(); guide.previous(); }], ["Next", () => { closePanel(); if (!guide.next()) endGuide("That's everything. It's all yours"); }], ["Stop the tour", () => { closePanel(); endGuide("You're driving"); }]], closePanel = () => { if ($("panel").open) $("panel").close(); };
const guide = buildGuide({ cornering: () => FEEL.cornering, brakes: () => FEEL.brake, place: i => { startAt(i); }, arrive: p => { openPlace(p); $("p-guide").querySelectorAll("button")[1].focus(); }, show: g => {
  document.body.classList.toggle("guided", g.on); $("guide").hidden = $("p-guide").hidden = !g.on; if (!g.on) return; const p = STOPS[g.at], last = g.at === STOPS.length - 1;
  $("guide").querySelector("b").textContent = p.title; $("guide").querySelector("span").textContent = `${g.state === "stopped" ? "Stopped at" : "Next stop"} · ${g.at + 1} of ${STOPS.length}`; for (const box of [$("guide"), $("p-guide")]) { const [back, on] = box.querySelectorAll("button"); back.disabled = g.at === 0; on.textContent = last && g.state === "stopped" ? "Finish" : "Next"; on.disabled = last && g.state !== "stopped"; }
} });
for (const box of [$("guide"), $("p-guide")]) box.append(...GUIDE_BUTTONS.map(([text, go]) => Object.assign(document.createElement("button"), { type: "button", textContent: text, onclick: e => { go(); e.currentTarget?.blur?.(); } })));
/** Puts the car on the track with the clock stopped. Nothing that happens on the tour counts as a lap or a drift. */
function startAt(i) { placeOnTrack(s, i); noLap(); cams.snap(); }
function noLap() { Object.assign(lap, { running: false, next: 0, marks: [], seg: segAt(s.near.i) }); sectorColours = ["", "", ""]; Object.assign(drift, newDrift()); }
function startGuide() { if (AKINA) return openMap("spa", "", "guide"); if (tour) endTour(); if (replay) endReplay(); for (const id of ["menu", "settings", "panel"]) if ($(id).open) $(id).close(); letGo(); locked = false; race = null; $("lights").hidden = true; setLights(0); if (ours()) { radio.reset(); radio.call("tour"); } guide.manual = BOX.manual; BOX.manual = false; $("shifter").hidden = true; guide.start(); say(touchy ? "Sit back. Touch the controls to take over" : "Sit back. Press any driving key to take over", 3200); }
function endGuide(text) { if (!guide.on) return; const taken = text === "You're driving"; guide.stop(); if (taken && ours()) { radio.reset(); radio.call("taken"); } noLap(); if (guide.manual) { BOX.manual = true; $("shifter").hidden = false; } fitGear(s); if (text) say(text, 2200); }
$("menu-guide").onclick = startGuide; $("intro-map").onclick = e => { e.stopPropagation(); openMap(AKINA ? "spa" : "akina"); }; $("menu-map").onclick = () => openMap(AKINA ? "spa" : "akina"); $("menu-map").querySelector("b").textContent = AKINA ? "Drive Spa" : "Drive Mt. Akina"; $("menu-map").querySelector("span").textContent = AKINA ? "Where the projects are" : "A downhill run on a Japanese mountain road";
$("intro-guide").onclick = e => { e.stopPropagation(); startGuide(); };

// ---------- settings ----------
const ON_OFF = ["On", "Off"], toggle = name => ({ names: ON_OFF, get: () => settings[name] ? 0 : 1, set: i => change(name, i === 0) });
const settingsBox = buildSettings($("settings"), [
  ["Engine volume", "slider", { get: () => settings.engine, set: v => change("engine", v) }], ["Effects volume", "slider", { get: () => settings.effects, set: v => change("effects", v) }],
  ["Music volume", "slider", { get: () => settings.music, set: v => change("music", v) }], ["AE86 speed chime", "slider", { get: () => settings.chime, set: v => change("chime", v) }], ["Camera shake", "choice", toggle("shake")],
  ["Akina stories", "choice", { ...toggle("stories"), set: i => setStories(i === 0) }],
  ["Map", "choice", { names: ["Spa", "Mt. Akina"], get: () => AKINA ? 1 : 0, set: i => { if (i !== (AKINA ? 1 : 0)) openMap(i ? "akina" : "spa"); } }],
  ["Gearbox", "choice", { names: ["Automatic", "Sequential"], get: () => BOX.manual ? 1 : 0, set: i => useGearbox(i === 1) }],
  ["Graphics", "choice", { names: ["Auto", ...QUALITY], get: () => autoQuality ? 0 : picture.wanted + 1, set: i => { autoQuality = i === 0; if (i) picture.change(i - 1); try { i ? localStorage.setItem("graphics", i - 1) : localStorage.removeItem("graphics"); } catch {} } }],
]);
function openSettings() { if (replay || tour) return; if ($("menu").open) $("menu").close(); if (!paused()) { letGo(); settingsBox.open(); } }
$("open-settings").onclick = openSettings; $("menu-settings").onclick = openSettings;

// ---------- controller ----------
const press = code => dispatchEvent(new KeyboardEvent("keydown", { code })), openDialog = () => $("settings").open ? $("settings") : $("panel").open ? $("panel") : $("menu").open ? $("menu") : null;
/** Move the highlight to the nearest button in that direction. */
function moveFocus(dx, dy) {
  const all = [...openDialog().querySelectorAll("button, a[href], input")].filter(e => e.offsetParent), mid = e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, now = all.includes(document.activeElement) ? document.activeElement : null; if (!now) { all[0]?.focus(); return; }
  const [x, y] = mid(now); let best = null, least = Infinity; for (const e of all) { const [ex, ey] = mid(e), along = (ex - x) * dx + (ey - y) * dy, side = Math.abs((ex - x) * dy) + Math.abs((ey - y) * dx); if (e !== now && along > 4 && along + side * 2.5 < least) { least = along + side * 2.5; best = e; } } best?.focus({ preventScroll: true }); best?.scrollIntoView({ block: "nearest" });
}
const pad = buildPad({
  menuOpen: paused, change: on => say(on ? "Controller connected" : "Controller disconnected"),
  press(b) {
    if (replay) return endReplay(); if (tour) return endTour(); sound.wake(); const box = openDialog();
    if (box) { const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[b]; if (d) { const at = document.activeElement; if (d[0] && at?.type === "range") { at.value = +at.value + d[0] * 10; at.dispatchEvent(new Event("input")); } else moveFocus(...d); } else if (b === "a") document.activeElement?.click(); else if (b === "b" || b === "menu") box.close(); return; }
    if (guide.on && b === "b") return endGuide("You're driving"); if (BOX.manual && (b === "lb" || b === "rb")) return changeGear(b === "rb" ? 1 : -1); if (b === "x") return openPlace(place);
    const code = { y: "KeyV", b: "KeyF", menu: "KeyM", view: "KeyC", lb: "KeyR", rb: "KeyH", up: "KeyT" }[b]; if (code) press(code);
  },
});
{ let g = null; try { g = query.get("gearbox") ?? localStorage.getItem("gearbox"); } catch {} if (g === "sequential") useGearbox(true); }
const readInputs = () => { pad.read(); for (const k in drive) drive[k] = Math.max(input[k], pad.drive[k]); };

// ---------- self-driving, for testing ----------
function autopilot() {
  const v = Math.abs(s.speed), aim = pts[wrap(s.near.i + Math.round(7 + v * 0.45))];
  let d = Math.atan2(aim.x - s.x, aim.z - s.z) - s.h; d = Math.atan2(Math.sin(d), Math.cos(d));
  let bend = 0; for (let i = 2; i < 12 + v * 1.4; i += 3) bend = Math.max(bend, Math.abs(pts[wrap(s.near.i + i)].bend));
  const want = Math.min(50, Math.sqrt(0.85 * FEEL.cornering / Math.max(bend, 0.004)));
  input.left = Math.max(0, Math.min(1, d * 3)); input.right = Math.max(0, Math.min(1, -d * 3)); input.gas = v < want ? 1 : 0; input.brake = v > want + 2 ? 1 : 0;
}

// ---------- kerbs ----------
// Each side of the car has its own count of how far it has rolled along a kerb. Every time it passes another ridge there's one thump.
const RIDGE = 1.25, rolled = { 1: 0, [-1]: 0 }, KERB_FEEL = { f1: 1.5, kei: 0.5 }, calm = matchMedia("(prefers-reduced-motion: reduce)"); let rattle = 0, grounded = false, hitAt = -9, hitHard = 0;
/** The knock the camera gets when the car bottoms out: down, then back up, gone in a third of a second. */
const jolt = () => { const t = clock - DT + left - hitAt; return t < 0 || t > 0.5 || calm.matches ? 0 : hitHard * Math.exp(-9 * t) * Math.sin(24 * t); };
/** Is this spot on a painted kerb? */
function onKerb(x, z) { const n = nearest(x, z), p = pts[n.i], out = (x - p.x) * p.tz - (z - p.z) * p.tx, side = Math.sign(out); return Math.abs(out) > HALF && Math.abs(out) < HALF + 1.35 && kerbAt(n.i, side); }
function updateKerbs() {
  const v = Math.hypot(s.vx, s.vz); if (s.air || locked || v < 1.5 || Math.abs(s.near.dist - HALF) > 2.6) { rolled[1] = rolled[-1] = 0; return; } const sin = Math.sin(s.h), cos = Math.cos(s.h);
  for (const side of [1, -1]) {
    const x = s.x + cos * 0.95 * side, z = s.z - sin * 0.95 * side; if (!onKerb(x + sin * 1.5, z + cos * 1.5) && !onKerb(x - sin * 1.5, z - cos * 1.5)) { rolled[side] = 0; continue; }
    rolled[side] += v * DT; if (rolled[side] < RIDGE) continue; rolled[side] %= RIDGE; const hard = Math.min(1, v / 30), feel = KERB_FEEL[carId] ?? 1; sound.play("kerb", carId, side, hard); rattle = Math.max(rattle, (0.35 + 0.65 * hard) * feel); pad.rumble(0.1 * feel, 0.12 + 0.2 * hard * feel, 45);
  }
}

// ---------- the F1 car's bounce ----------
let hopLeft = 0, hold = 0;
/** One step of it, 120 times a second. It only moves the bodywork you see, never the car itself. */
function hopStep() {
  if (carId !== "f1") return; const want = s.air || locked || !s.onTrack || s.inPit ? 0 : (1 - 0.17 * Math.min(1, Math.abs(s.steer) * 1.2)) * (1 - Math.min(1, s.brake * 1.5)) * (s.gas > 0.3 ? 1 : 0.8); hold += (want - hold) * Math.min(1, DT * (want < hold ? 9 : 3)); bounce.step(DT, Math.abs(s.speed) * 7, hold);
  const k = bounce.touch; if (k > 0.05 && !s.scrape) { const sin = Math.sin(s.h), cos = Math.cos(s.h), back = 0.9 + Math.random() * 1.4, out = (Math.random() - 0.5) * 0.7; sparks.emit(s.x - sin * back + cos * out, s.y, s.z - cos * back - sin * out, s.vx, s.vz, 40 + 130 * k, DT, 0.1); if (!replay) pad.rumble(0.05, 0.16 * k, 50); }
}

// ---------- the playlist on Mt. Akina ----------
let songTimer; function showSong(name) { const el = $("song"); if (settings.music === 0) return; el.textContent = "♪ " + name; el.classList.add("show"); clearTimeout(songTimer); songTimer = setTimeout(() => el.classList.remove("show"), 5000); }
/** The music starts with the first key you press, once the opening flight is over. After that it looks after itself. */
let musicOn = false; function startMusic() { if (musicOn || carId === "kei" || !AKINA || tour || sound.state !== "running") return; musicOn = true; if (!sound.song) sound.play("music", "start", false); }

// ---------- frame ----------
/** How hard the front tyres are spinning or scrubbing on a front-wheel-drive car, 0-1: flooring it from a standstill, or asking for too much in a corner. */
const frontSpin = () => !FEEL.fwd || s.air || !s.onTrack || locked || s.speed < 0.2 ? 0 : Math.min(1, Math.max(0, s.gas - 0.5) * 3.6 * Math.max(0, 1 - s.speed / 10) + Math.max(0, s.plough - 0.42) * 3 * Math.max(0, s.gas - 0.25));
/** Carbon dust off the F1 car's front brakes when it stops hard from high speed, like a real one. */
function brakeDust(dt) {
  if (carId !== "f1" || s.air || locked) return; const k = Math.min(1, Math.max(0, s.brake - 0.45) * 2.2) * Math.min(1, Math.max(0, s.speed - 11) / 16); if (k < 0.05) return; const sin = Math.sin(s.h), cos = Math.cos(s.h);
  for (const w of model.wheels) if (w.front) { const m = model.car.scale.x, out = w.pivot.position.x * m * 1.12, on = w.pivot.position.z * m - 0.5; dust.emit(s.x + sin * on + cos * out, s.y + 0.15, s.z + cos * on - sin * out, s.vx, s.vz, k, dt); }
}
function tyreSmoke(dt) {
  brakeDust(dt);
  const spin = frontSpin(); if (spin > 0.05) for (const o of [-1, 1]) smoke.emit(s.x + Math.sin(s.h) * 1.65 + Math.cos(s.h) * o, s.y, s.z + Math.cos(s.h) * 1.65 - Math.sin(s.h) * o, s.vx, s.vz, spin * 0.55, dt);
  const sliding = s.air || !s.onTrack || locked ? 0 : Math.min(1, Math.max(0, Math.abs(s.slide) - 2.5) / 6);                                         // smoke only when the tyres really slide, and not on grass
  const four = FEEL.rally && Math.abs(s.slide) > 1.6;                     // a four-wheel drift smokes from all four tyres, a little each
  if (four && !s.air && s.onTrack && !locked) { const k = 0.15 + 0.28 * sliding; for (const f of [1.5, -1.6]) for (const o of [-1, 1]) smoke.emit(s.x + Math.sin(s.h) * f + Math.cos(s.h) * o, s.y, s.z + Math.cos(s.h) * f - Math.sin(s.h) * o, s.vx, s.vz, k, dt); }
  else if (sliding > 0) for (const o of [-1, 1]) smoke.emit(s.x - Math.sin(s.h) * 1.6 + Math.cos(s.h) * o, s.y, s.z - Math.cos(s.h) * 1.6 - Math.sin(s.h) * o, s.vx, s.vz, sliding, dt);
}
/** Bang! How big depends on the revs and how far down your foot is. */
const fire = () => { const hard = Math.min(1, Math.max(0, engine.rpm / BOX.drive.redline - 0.35) * 2) * Math.min(1, s.gas * 1.1); if (flames.shift(hard, (bang, strong, wait) => sound.play("backfire", bang, strong, wait))) pad.rumble(0.25, 0.15, 60); };
// The AE86 in the gutter on Akina's five hairpins in a row: whoever is behind you can't believe it. My own lines, not ones from the show
const FIVE = [2062, 2177, 2318, 2427, 2555], SHOCK = ["No way... in the gutter?! Nobody takes a hairpin at that speed!", "Again?! There isn't even any road there!", "How is an old eighty-six pulling away from me?!", "That's not a racing line. That's insane!", "All five?! Who IS that driver?"]; let shocks = 0, lastShock = -1;
// The F1 car in a drainage ditch, and its poor engineer on the radio
const RADIO = ["Er... we're seeing some very strange floor data. Please confirm you are still on the road.", "That is a DRAIN. Repeat, you have put the car in a DRAIN.", "The floor costs more than my house. Please. I have children.", "Okay, the numbers say... that was faster? That can't be right. Checking.", "Aero have asked me to tell you they've all resigned. Lovely exit, though."];
// The GT86 belongs to somebody who learned to drive from the AE86's driver, and one person watching is old enough to recognise the trick. Said once a run
const TAUGHT = "Heh... so you finally pulled it out, huh? That's no circuit technique. I've only ever seen one other car do that here: an old eighty-six. So that's who taught you.";
// The Ecolo in the gutter: a different person at each hairpin, so these go by which hairpin it is
const WITNESS = [["Yellow FD, behind you", "Was that... a golf cart? In the GUTTER?!"], ["Team radio, the one with the report", "This was NOT in the project proposal."], ["Team radio, the one with the data", "The lidar says we're in a ditch. The lidar is... correct."], ["Team radio, the calm one", "It's fine. Write it down as an unplanned field test."], ["Ecolo-AV", "I learned this by watching you. I would like to stop learning now."]];
function shocked() {
  if (!AKINA || carId !== "ae86" && base(carId) !== "gt86" && carId !== "f1" && carId !== "ecolo" || duel?.on) return; const n = FIVE.findIndex(i => Math.abs(s.near.i - i) < 50); if (n < 0) return; if (base(carId) === "gt86") { if (!shocks++) think(TAUGHT, "An old local, by the guardrail", 9000); return; } if (n <= lastShock) shocks = 0; if (n === lastShock) return; lastShock = n;
  carId === "ecolo" ? think(WITNESS[n][1], WITNESS[n][0], 4800) : carId === "f1" ? think(RADIO[Math.min(shocks, 4)], "Race engineer, on the radio", 5200) : think(SHOCK[Math.min(shocks, 4)], "Yellow FD, behind you", 3800); shocks++;
}
let left = 0;                                                       // time the physics hasn't used yet
const DT = 1 / 120, idle = { gas: 0, brake: 1, left: 0, right: 0, drift: 0 };
// The physics moves in steps of 1/120 s, but screens don't refresh in step with it. So the picture is drawn part-way between the last two steps,
// using the time left over. That puts it up to 1/120 s behind, which nobody can see, and every frame moves the right amount.
const BLEND = ["x", "y", "z", "vx", "vz", "speed", "slide", "steer", "angle", "loose", "squash"], stepped = {}, seen = {}, ended = {};
const turned = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), remember = () => { for (const k of BLEND) stepped[k] = s[k]; stepped.h = s.h; };
/** Has something other than driving moved the car since the last step? A reset, a jump to a project, a new race. */
const moved = () => Math.hypot(s.x - ended.x, s.z - ended.z) > 0.5 || Math.abs(turned(s.h, ended.h)) > 0.3;
/** The car as it should be drawn right now. If it has just been moved somewhere else, go straight there instead of sliding across the map. */
function shown() {
  Object.assign(seen, s); if (replay || tour || acting) { remember(); return seen; } const turn = turned(s.h, stepped.h); if (moved()) { remember(); Object.assign(ended, { x: s.x, z: s.z, h: s.h }); cams.snap(); return seen; }
  if (!(Math.hypot(s.x - stepped.x, s.y - stepped.y, s.z - stepped.z) < 2.5 && Math.abs(turn) < 0.5)) { remember(); cams.snap(); return seen; }
  const k = Math.min(1, left / DT); for (const f of BLEND) seen[f] = stepped[f] + (s[f] - stepped[f]) * k; seen.h = s.h - turn * (1 - k); return seen;
}
// What you think when the car starts to go off, halfway down Akina. The second and third are the name shown and how long it stays up (ms)
const FADING = {
  fc: ["My front tire grip! Are they overheating, right at the end? Still, even if my tires are losing a little of their grip, my technique is as good as ever! The winner... will be me!", "You", 10000],
  kei: ["These brakes are older than those punks. Easy now...", "The old tofu man"],
  f1: ["Bono, my tyres are gone!", "You, on the radio", 4200],
  ecolo: ["Brakes: fine. Tyres: fine. Battery: still 100%, somehow. Driver: questionable.", "Ecolo-AV", 6000],
  dad: ["Why does it smell funny?", "From the back seat", 3600],
  other: ["I think my brakes are starting to fade. Gotta finish this quick!"],
};
function tick() {
  if (moved()) cams.snap(); remember(); clock += DT; if (query.has("demo")) autopilot(); for (const k in drive) drive[k] = Math.max(input[k], pad.drive[k]);
  if (guide.on) { if (drive.gas > 0.1 || drive.brake > 0.1 || drive.left > 0.2 || drive.right > 0.2 || drive.drift) endGuide("You're driving"); else Object.assign(drive, guide.steer(s, DT)); }
  if (duel?.holding) for (const k in drive) drive[k] = k === "brake" && s.speed > 1 ? 1 : 0;      // they're talking to you, so the car stops by itself
  if (eggs.held) for (const k in drive) drive[k] = 0;                     // you're in the air, so the pedals do nothing
  if (locked) { s.vx = s.vz = 0; s.speed = 0; } else { s.bite = brakes.bite; step(s, drive, DT); }
  if (brakes.step(DT, s.brake, FEEL.brake, s.speed, s.air, AKINA ? progress(s.near.i) : 0)) think(...(FADING[carId] ?? (CARS[carId].dad ? FADING.dad : FADING.other)));
  if (s.scrape > 0 && !grounded && !s.air && Math.abs(s.speed) > 5 && clock - hitAt > 0.3) { const hard = THREE.MathUtils.clamp((s.squashV - 0.05) / 0.3, 0.2, 1); hitAt = clock; hitHard = hard; sound.play("bottom", carId, hard); pad.rumble(0.35 + 0.65 * hard, 0.3 + 0.4 * hard, 120); } grounded = s.scrape > 0;      // the floor has just met the road
  if (s.scrape > 0 && !s.air && Math.abs(s.speed) > 8) { shake = Math.max(shake, s.scrape); const f = CARS[carId].sparks, back = f.back + (Math.random() - 0.5) * f.long, out = (Math.random() - 0.5) * f.wide, sin = Math.sin(s.h), cos = Math.cos(s.h);      // a random spot under the floor
    sparks.emit(s.x - sin * back + cos * out, s.y, s.z - cos * back - sin * out, s.vx, s.vz, 80 + 520 * s.scrape, DT, 0.12); }   // floor on the road
  if (s.scrape > 0.15 && !s.air) pad.rumble(0.3 + 0.5 * s.scrape, 0.8, 90); if (s.wall > 0.25) pad.rumble(s.wall, 0.4, 140);
  if (s.wall > 0.25) sparks.emit(s.x + s.wallX * 1.05, s.y + 0.6, s.z + s.wallZ * 1.05, s.vx - s.wallX * 12, s.vz - s.wallZ * 12, 380 * s.wall, DT, 0.3);                       // bodywork on the barrier
  if (s.hook) {                                                         // wheels in the gutter: a clonk going in, then scraping and sparks all the way round
    if (!hookedFor) { sound.play("bottom", carId, 0.45); hitAt = clock; hitHard = 0.45; pad.rumble(0.7, 0.6, 130); say("Gutter run!", 1100); } if (hookedFor < 0.5 && hookedFor + DT >= 0.5) shocked(); hookedFor += DT; pad.rumble(0.12, 0.3, 60); rattle = Math.max(rattle, 0.28);
    const sin = Math.sin(s.h), cos = Math.cos(s.h), back = (Math.random() < 0.5 ? -1.5 : 1.5), out = s.hookSide * Math.sign(sin * pts[s.near.i].tx + cos * pts[s.near.i].tz || 1) * 1.05; sparks.emit(s.x + sin * back + cos * out, s.y - 0.05, s.z + cos * back - sin * out, s.vx, s.vz, 150, DT, 0.12);
  } else { if (hookedFor && s.hookWait > 0.8) { sound.play("bottom", carId, 0.9); hitAt = clock; hitHard = 0.9; say("Too fast for the gutter", 1400); } hookedFor = 0; }
  if (wasShifting && s.shift === 0 && !s.neutral && s.gas > 0.45 && drive.gas > 0.45) fire(); wasShifting = s.shift > 0;      // the power has just come back
  updateKerbs(); hopStep(); sparks.update(DT); startMusic();
  tyreSmoke(DT);
  if (s.splash) { placeOnTrack(s, s.near.i); say("That's far enough. Back to the track."); }
  kansei?.tick(DT, s); inertia(); tofu?.tick(DT, s); delivery(); tales?.tick(DT, s, drive.gas); story();
  if (s.inPit !== wasInPit) { wasInPit = s.inPit; if (s.inPit) say("Pit lane: 80 km/h"); }
  if (!guide.on) { updateDrift(); updateLap(); } updateRace(); if (lap.running) ghost.note(clock - lap.start, s);
  place = PLACES.find(p => Math.hypot(p.zx - s.x, p.zz - s.z) < 5.5) || null;
  if (ours() && !guide.on && !locked && !eggs.now) radio.tick(DT, s, place?.id, !(drive.gas || drive.brake || drive.left || drive.right));
  const hub = PLACES[0]; if (hub.id === "hub" && Math.hypot(hub.zx - s.x, hub.zz - s.z) < 15) houseSeen = clock;
  ended.x = s.x; ended.z = s.z; ended.h = s.h;
}
// ---------- opening flight: over La Source, past the pits, and down behind the car. Any key, tap or click skips it ----------
let tour = null;
function startTour() {
  const V = (...p) => new THREE.Vector3(...p), fx = Math.sin(s.h), fz = Math.cos(s.h), chase = V(s.x - fx * 11.5, s.y + 5.8, s.z - fz * 11.5), look = V(s.x + fx * 6, s.y + 1.4, s.z + fz * 6);
  if (AKINA) tour = mountainTour(V, fx, fz, chase, look); else tour = { t: 0, long: 8.5, path: new THREE.CatmullRomCurve3([V(-352, 62, 205), V(-318, 42, 162), V(-276, 31, 138), V(-236, 27, 117), V(s.x - fx * 30, s.y + 15, s.z - fz * 30), chase], false, "centripetal"), aim: new THREE.CatmullRomCurve3([V(-262, 24, 95), V(-256, 24, 90), V(-250, 23, 88), V(-228, 21, 93), V(s.x, s.y + 2, s.z), look], false, "centripetal") };
  document.body.classList.add("touring"); $("intro").hidden = false; $("intro").querySelector("small").textContent = touchy ? "Tap to start" : "Press any key to start";
}
/** Akina's opening: in from above the valley, over the hairpins, and down behind the car. */
function mountainTour(V, fx, fz, chase, look) {
  const over = (k, up, out = 0) => { const p = pts[Math.round(k * (N - 1))]; return V(p.x + p.tz * out, p.y + up, p.z - p.tx * out); };
  return { t: 0, long: 10, path: new THREE.CatmullRomCurve3([over(0.84, 95, 30), over(0.66, 75), over(0.42, 62), over(0.2, 50), V(s.x - fx * 30, s.y + 22, s.z - fz * 30), chase], false, "centripetal"), aim: new THREE.CatmullRomCurve3([over(0.7, 0), over(0.5, 0), over(0.25, 0), over(0.06, 0), V(s.x, s.y + 2, s.z), look], false, "centripetal") };
}
function endTour() { if (!tour) return; tour = null; cams.snap(); document.body.classList.remove("touring"); $("intro").style.opacity = 0; setTimeout(() => { $("intro").hidden = true; }, 500); }
addEventListener("keydown", endTour, true); addEventListener("pointerdown", endTour, true);
function flyTour(dt) { tour.t += Math.min(dt, 0.05); const k = Math.min(1, tour.t / tour.long), e = k * k * (3 - 2 * k); tour.path.getPoint(e, camera.position); tour.aim.getPoint(e, camLook); camera.lookAt(camLook); if (k === 1) endTour(); }
const camLook = new THREE.Vector3(), free = buildFreeLook(() => !tour && !replay && !guide.on && !paused() && cams.view < 2), cams = buildCameras(camera, free);
function moveCamera(dt, s) { free.update(dt, pad.stick, Math.abs(s.speed) > 1.5); if (tour) return flyTour(dt); if (replay) { const shot = filmFrom(replay.shots, camera, s, dt); replay.shot = shot; return; } shake *= Math.exp(-9 * dt); rattle *= Math.exp(-16 * dt); cams.follow(s, model.car, carId, dt, drive.look > 0, settings.shake ? shake : 0, calm.matches || !settings.shake ? 0 : rattle, settings.shake ? jolt() : 0, calm.matches || !settings.shake || carId !== "f1" ? 0 : bounce.at(Math.min(1, left / DT))); }

/** Darkens the whole screen, 0-1. If whatever asked for it stops for any reason, the picture comes back by itself after a few seconds. */
let fadeTimer; function fade(k) { const el = $("fade"); el.style.opacity = k; clearTimeout(fadeTimer); if (k > 0) fadeTimer = setTimeout(() => { el.style.opacity = 0; }, 4000); }
// ---------- easter eggs ----------
const eggs = buildEggs({
  scene, camera, world, spotlight, calm, say, think, warm: WARM, ready: o => picture.ready(o), sound: (...a) => sound.play(...a), car: () => carId, model: () => model.car, fade,
  takeTo(i) { placeOnTrack(s, i); noLap(); fitGear(s); cams.snap(); },
  /** A copy of a parked car to paint black: the AE86, or the GT-R if you're driving the AE86. */
  shadowCar: () => parked[carId === "ae86" ? "gtr" : "ae86"].clone(),
}, tell);

// ---------- the mystery driver of Mt. Akina ----------
let duel = null;
/** After every run down the mountain: was it quick enough to get their attention? */
async function challenge(time) {
  if (duel?.finished() || duel?.on || unlocked() || guide.on) return; const beat = TO_BEAT[carId]; if (!beat) return;
  if (time >= beat) { setTimeout(() => tell(`Somebody has done it in ${fmt(beat)}`), tofu?.on || CARS[carId].dad ? 7600 : 2800); return; }
  await new Promise(r => setTimeout(r, tofu?.on || CARS[carId].dad ? 7000 : 1500)); if (await meet()) duel.begin(time);
}
async function meet() {
  try { duel ??= (await import("./duel.js")).buildDuel({
    scene, camera, world, calm, fmt, car: () => carId, beat: () => TO_BEAT[carId], ready: o => picture.ready(o), sound: (...a) => sound.play(...a), fade, locked: () => locked,
    /** Both cars on the line, side by side, and the lights come on. */
    toTop(side) { raceStart(); const p = pts[START]; s.x = p.x + p.tz * side; s.z = p.z - p.tx * side; s.y = groundHeight(s.x, s.z); s.near = nearest(s.x, s.z); cams.snap(); },
    /** Build the prize while they're still talking, so nothing has to wait for it later. */
    async prepare() { const was = BOX.drive, feel = { ...FEEL }, m = chooseCar("ecolo"); for (const k in FEEL) delete FEEL[k]; Object.assign(FEEL, feel); BOX.drive = was; await picture.ready(m.car); },
    win() { later.push(takePrize); },
  }); return true; } catch (e) { console.warn("the mystery driver didn't turn up", e); return false; }
}
/** Hands over the car. It waits for the start of the next picture, because swapping cars halfway through one mixes up the old car and the new one. */
function takePrize() { unlock(); useCar("ecolo"); loadBest(); loadDrift(); lap.last = null; placeOnTrack(s, START); noLap(); fitGear(s); cams.snap(); say("You won the Ecolo-AV!", 3600); sound.play("chime", true); setTimeout(() => tell("Press V any time to change car"), 6500); }

// ---------- the inertia drift, in the AE86 or the yellow FD ----------
let kansei = null, kanseiRun = null;
/** Every time you drive down in either car, there's somebody waiting. */
function inertia() {
  if (!AKINA || !settings.stories || kansei?.on || s.near.i > 470) return; if (s.near.i < START + 20) { kanseiRun = null; kansei?.forget(); return; } if (kanseiRun || s.speed < 8 || carId !== "ae86" && carId !== "rx7") return; kanseiRun = carId;
  if (duel?.on || query.has("demo")) return;
  const id = carId; meetKansei().then(k => k?.begin(id, () => carId === id && !duel?.on && s.near.i < 500));
}
async function meetKansei() {
  try { return kansei ??= (await import("./kansei.js")).buildKansei({ scene, light: spotlight, calm, think, tell, ready: o => picture.ready(o), sound: (...a) => sound.play(...a), smoke: (...a) => smoke.emit(...a), lapTime: () => lap.running ? clock - lap.start : null }); } catch (e) { console.warn("the other car didn't turn up", e); return null; }
}
/** The clip borrows your car to act out what it just did, then puts it back exactly where it was. */
let acting = null;
function playClip(dt) {
  acting ??= { ...s }; const p = kansei.play(dt); if (p) { Object.assign(s, p, { air: false, wall: 0, scrape: 0, squash: 0 }); drive.brake = s.brake; tyreSmoke(dt * kansei.speed); return; }
  Object.assign(s, acting); acting = null; remember(); cams.snap(); camera.fov = 60; camera.updateProjectionMatrix(); engine.vx = s.vx; engine.vz = s.vz;
}
// your driving keys still work during the clip, so you're ready when it ends. Nothing else does
addEventListener("keydown", e => { if (kansei?.playing && !KEYS[e.code]) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);

// ---------- the 4 a.m. delivery, in the tofu truck ----------
let tofu = null, tofuRun = false; try { gauge.water.gold = localStorage.getItem("tofu-cup") === "1"; } catch {}
/** Every run down Akina in the truck is a delivery. It starts as soon as you set off, or while you wait for the lights. */
function delivery() {
  if (!AKINA || !settings.stories || carId !== "kei" || tofuRun || tour || duel?.on || query.has("demo")) return; if (s.near.i > 300 || s.speed < 1 && !locked) return; tofuRun = true; if (sound.song !== TOFU_SONG) sound.play("music", "only", TOFU_SONG, locked); musicOn = true; meetTofu().then(d => { if (carId === "kei" && tofuRun) d?.begin(); });
}
const TOFU_SONG = "Four in the Morning"; function noDelivery() { tofuRun = false; tofu?.cancel(); }
async function meetTofu() {
  try { return tofu ??= (await import("./tofu.js")).buildDelivery({ scene, sky: world.sky, light, think, tell, water: gauge.water, ready: o => picture.ready(o), sound: (...a) => sound.play(...a), smoke: (...a) => smoke.emit(...a), lapTime: () => lap.running ? clock - lap.start : null, won() { gauge.water.gold = true; sound.play("chime", true); try { localStorage.setItem("tofu-cup", "1"); } catch {} } }); } catch (e) { console.warn("no delivery today", e); return null; }
}

// ---------- a story for some of the other cars ----------
/** The switch for everything that turns up on the way down Akina: the inertia drift, the delivery and the stories. Off = just you and the clock. Switching it on takes effect from the next run. */
function setStories(on) { change("stories", on); if (!on) { kansei?.cancel(); noDelivery(); noTale(); } else if (s.near.i > START + 20) kanseiRun = carId, tofuRun = taleRun = true; }
let tales = null, taleRun = false; const TELLERS = ["ae86", "gtr", "devilz", "fc", "sil80", "pajero", "psport", "altima"], noTale = () => { taleRun = false; tales?.cancel(); };
/** One every run, from the top. What happens is in tales.js. */
function story() {
  if (!AKINA || !settings.stories || taleRun || !TELLERS.includes(carId) || tour || duel?.on || query.has("demo") || locked || s.speed < 4 || s.near.i > 300) return; taleRun = true; const id = carId; meetTales().then(t => { if (carId === id && taleRun) t?.begin(id); });
}
async function meetTales() {
  try { return tales ??= (await import("./tales.js")).buildTales({ scene, calm, think, tell, touch: touchy, lights(on) { if (on !== undefined) popups.up = on; return popups.at > 0.6; }, shout(big, small, jp) { meetKansei().then(k => k?.words(2300, big, small, jp)); }, ready: o => picture.ready(o), sound: (...a) => sound.play(...a), smoke: (...a) => smoke.emit(...a), sparks: (...a) => sparks.emit(...a) }); } catch (e) { console.warn("no story today", e); return null; }
}

// ---------- replay: your best lap, filmed by the TV cameras ----------
let replay = null, tvShots = null; const tvWork = placeTvCameras(world.trees);
/** Work out the replay's cameras in spare moments, so the first replay starts without a pause. enough = when to stop for now. */
function planTv(enough) { while (!tvShots && !enough()) { const step = tvWork.next(); if (step.done) tvShots = step.value; } }
const spare = window.requestIdleCallback ?? (f => setTimeout(() => f({ timeRemaining: () => 4 }), 60)), planLater = () => spare(time => { planTv(() => time.timeRemaining() < 3); if (!tvShots) planLater(); });
function startReplay() {
  if (replay || tour || paused() || duel?.on || kansei?.playing) return; kansei?.cancel(); noDelivery(); noTale(); if (!ghost.best) return say("Finish a lap first, then you can watch it", 2400); if (race) { locked = false; race = null; $("lights").hidden = true; setLights(0); }
  if (ghost.best.kansei) meetKansei(); letGo(); planTv(() => false); flames.quiet(); replay = { t: 0, best: ghost.best, shots: tvShots, saved: { ...s }, speed: 0, brake: 0 }; document.body.classList.add("touring", "replaying"); $("replay").hidden = false; $("replay").querySelector("span").textContent = `${CARS[carId].name}, ${fmt(replay.best.time)}`; $("replay").querySelector("small").textContent = touchy ? "Tap to go back" : "Press any key to go back";
}
function endReplay() { if (!replay) return; kansei?.stop(); Object.assign(s, replay.saved); replay = null; flames.quiet(); drive.brake = 0; cams.snap(); document.body.classList.remove("touring", "replaying"); $("replay").hidden = true; engine.vx = s.vx; engine.vz = s.vz; }
/** Move the car along the recorded lap. The real car's position is put back afterwards. */
function playReplay(dt) {
  const k = replay.best.kansei; if (k && kansei) dt *= kansei.again(replay.t, k, dt);      // the inertia drift, if there was one on that run
  clock += dt; if (lap.running) { lap.start += dt; lap.marks = lap.marks.map(m => m + dt); } replay.t += dt; if (replay.t > replay.best.path.length / 4 * replay.best.gap - 0.15) return endReplay();
  const p = poseAt(replay.best, replay.t), speed = p.vx * Math.sin(p.h) + p.vz * Math.cos(p.h), push = dt > 0 ? (speed - replay.speed) / dt : 0; replay.speed = speed; replay.brake += ((push < -5 ? 1 : 0) - replay.brake) * 0.3;
  const angle = Math.atan2(p.vx * Math.cos(p.h) - p.vz * Math.sin(p.h), Math.max(Math.abs(speed), 1)); Object.assign(s, { x: p.x, y: groundHeight(p.x, p.z), z: p.z, h: p.h, vx: p.vx, vz: p.vz, speed, slide: p.vx * Math.cos(p.h) - p.vz * Math.sin(p.h), angle, loose: Math.min(1, Math.abs(angle) * 3), steer: THREE.MathUtils.clamp(p.spin * 0.8 + angle * 0.5, -1, 1), gas: push > -2 ? 1 : 0, air: false, scrape: 0, wall: 0, squash: 0, near: nearest(p.x, p.z) }); s.onTrack = s.near.dist < HALF + 1.3;
  drive.brake = replay.brake > 0.4 ? 1 : 0; s.brake = drive.brake; hopLeft += dt; while (hopLeft >= DT) { hopStep(); hopLeft -= DT; } brakes.step(dt, s.brake, FEEL.brake, s.speed, false, 0); tyreSmoke(dt); sparks.update(dt);
}
// any key or tap ends it, except the very press that started it (t is still 0 then)
for (const n of ["keydown", "pointerdown"]) addEventListener(n, e => { if (replay && replay.t > 0) { endReplay(); e.preventDefault(); e.stopImmediatePropagation(); } }, true);
let wasInPit = false, spun = 0, hookedFor = 0, dip = 0, shake = 0, spin = 0, uiAt = -1, lastSpeed = 0, lean = 0, dive = 0;
function draw(dt) {
  const { car, wheels, tail } = model, s = shown(), ease = k => 1 - (1 - k) ** (dt * 60);            // ease: the same softness at any frame rate
  s.y += eggs.lift; car.position.set(s.x, s.y, s.z); car.rotation.y = s.h + eggs.spin; spin += s.speed * dt / 0.5;
  lean = THREE.MathUtils.lerp(lean, s.steer * Math.min(1, Math.abs(s.speed) / 25) * 0.07 * (CARS[carId].roll || 1), ease(0.15));
  const tilt = slopes(s.x, s.z, s.h); car.rotation.order = "YXZ";             // tilt to match the ground
  car.rotation.x = THREE.MathUtils.lerp(car.rotation.x, s.air ? -s.vy * 0.03 : -Math.atan(tilt.fwd), ease(0.25)); car.rotation.z = THREE.MathUtils.lerp(car.rotation.z, s.air ? 0 : Math.atan(tilt.left), ease(0.25));
  dip += ((replay ? 0 : s.hook * s.hookSide * Math.sign(Math.sin(s.h) * pts[s.near?.i ?? 0].tx + Math.cos(s.h) * pts[s.near?.i ?? 0].tz || 1)) - dip) * ease(0.3); if (Math.abs(dip) > 0.002) { car.rotation.z -= dip * 0.1 * ease(0.25); car.position.y -= Math.abs(dip) * 0.1; }      // the car leans down into the gutter
  const push = dt > 0 ? THREE.MathUtils.clamp((s.speed - lastSpeed) / dt, -30, 30) : 0; lastSpeed = s.speed;
  const hop = carId === "f1" ? bounce.at(Math.min(1, (replay ? hopLeft : left) / DT)) : 0;
  dive = THREE.MathUtils.lerp(dive, -push * 0.0022, ease(0.12)); pose(carId, model, s.squash, CARS[carId].feel.clearance, dive, lean, hop);                // nose dips under braking, lifts under power
  const fov = (innerWidth < innerHeight ? 72 : 55) + cams.wide + 13 * Math.min(1, Math.abs(s.speed) / 44) ** 2; if (!replay && Math.abs(fov - camera.fov) > 0.05) { camera.fov += (fov - camera.fov) * ease(0.08); camera.updateProjectionMatrix(); }   // wider view = feels faster
  if (model.lidar) model.lidar.rotation.y = -clock * 9;
  for (const w of wheels) { w.roll.rotation.x = spin; w.pivot.rotation.y = w.front ? THREE.MathUtils.clamp(s.steer * 0.42 * (1 - (FEEL.rally ? 0.8 : 0.6) * s.loose) + s.angle * (FEEL.rally ? 0.35 : 0.9) * s.loose, -0.65, 0.65) : 0; }      // in a four-wheel drift the front wheels stay nearly straight
  tail.material.color.copy(drive.brake ? RED : DIM); if (flash > 0) { rear.intensity = drive.brake ? 26 : 5; rear.color.copy(TAIL); } rear.intensity += ((drive.brake ? 26 : 5) - rear.intensity) * ease(0.3); flash = flames.update(dt); if (flash > 0) { rear.color.copy(FIRE); rear.intensity = Math.max(rear.intensity, (calm.matches ? 0 : 24) * flash); } if (acting) rear.intensity = Math.min(rear.intensity, 7); under.visible = !s.air && !eggs.lift; brakes.draw();
  if (!s.air && (Math.abs(s.slide) > (FEEL.rally ? 1.8 : 4) || (drive.drift && Math.abs(s.speed) > 6)) && (skidDist += Math.hypot(s.vx, s.vz) * dt) > 0.7) {
    skidDist = 0; for (const f of FEEL.rally ? [-1.7, 1.6] : [-1.7]) for (const o of [-1.15, 1.15]) { dummy.position.set(s.x + Math.sin(s.h) * f + Math.cos(s.h) * o, s.y + 0.1, s.z + Math.cos(s.h) * f - Math.sin(s.h) * o); dummy.rotation.y = Math.atan2(s.vx, s.vz); dummy.updateMatrix(); skids.setMatrixAt(skidAt++ % SKIDS, dummy.matrix); } skids.instanceMatrix.needsUpdate = true;
  }
  if (!replay && frontSpin() > 0.3 && (spun += Math.hypot(s.vx, s.vz) * dt) > 0.7) { spun = 0; for (const o of [-1.1, 1.1]) { dummy.position.set(s.x + Math.sin(s.h) * 1.65 + Math.cos(s.h) * o, s.y + 0.1, s.z + Math.cos(s.h) * 1.65 - Math.sin(s.h) * o); dummy.rotation.y = s.h; dummy.updateMatrix(); skids.setMatrixAt(skidAt++ % SKIDS, dummy.matrix); } skids.instanceMatrix.needsUpdate = true; }      // and the marks they leave
  const home = clock - houseSeen < 4, k = Math.min(1, dt * 6);           // same rule as the real light, only quicker
  if (world.door) world.door.rotation.y += ((home ? -1.9 : 0) - world.door.rotation.y) * k; for (const w of world.windows ?? []) w.material.color.copy(home ? WARM : UNLIT);
  if (eggs.haunted) { world.door.rotation.y = eggs.haunted.door; world.windows.forEach((w, i) => w.material.color.copy(eggs.haunted.windows[i])); }
  for (const move of world.moving) move(clock, id => { const p = PLACES.find(q => q.id === id); return !!p && Math.hypot(p.x - s.x, p.z - s.z) < 90; });
  if (world.turntable) world.turntable.rotation.y = clock * 0.35;                            // one turn every 18 seconds
  world.halo?.scale.setScalar(1 + Math.sin(clock * 3) * 0.05); for (const p of PLACES) world.rings[p.id].scale.setScalar(p === place ? 1.12 : 1 + Math.sin(clock * 2.4) * 0.03);
  const ax = s.x + Math.sin(s.h) * 18, az = s.z + Math.cos(s.h) * 18; light.follow(ax, s.y, az); world.streetLamps.update(ax, az);       // a bit ahead of the car, because that's where you're looking
  const near = PLACES.map(p => [Math.hypot(p.x - s.x, p.z - s.z), p]).sort((a, b) => a[0] - b[0]), [far, p] = near[0];
  spotlight.position.set(p.x + Math.sin(p.a) * 11, groundHeight(p.x, p.z) + 9, p.z + Math.cos(p.a) * 11); spotlight.intensity = 20 * THREE.MathUtils.clamp((Math.min(130, near[1]?.[0] ?? 130) - far) / 25, 0, 1);
  eggs.update(paused() ? 0 : dt, { s, place, go: drive.gas > 0.1 || drive.brake > 0.1 || drive.left > 0.3 || drive.right > 0.3 || drive.drift > 0, quiet: AKINA && !settings.stories, allowed: !duel?.on && !kansei?.on && !tofu?.on && !tales?.on && !replay && !tour && !guide.on && !race && !locked && (!query.has("demo") || query.has("egg")) }); eggs.light(spotlight); duel?.update(paused() ? 0 : dt, s); if (!replay) { kansei?.draw(paused() ? 0 : dt, Math.min(1, left / DT)); kansei?.light(s); tofu?.draw(paused() ? 0 : dt, Math.min(1, left / DT), s); tales?.draw(paused() ? 0 : dt, Math.min(1, left / DT), s); }
  beams.intensity = (CARS[carId].headlights === false ? 0 : movePopups(dt)) * LOOK.headlights * (0.25 + 0.75 * Math.min(1, Math.abs(s.speed) / 9)) * (tales?.dim ?? 1);       // dipped when you're parked, so they don't dazzle
  for (const p of world.places) { const show = Math.hypot(p.x - camera.position.x, p.z - camera.position.z) < LOOK.fogFar + 12; if (show !== p.shown) { p.shown = show; for (const o of p.parts) if (o !== p.beam()) o.visible = show; } }      // the fog hides far landmarks, but not their beams
  for (const q of world.still) q.visible = Math.hypot(q.position.x - camera.position.x, q.position.z - camera.position.z) < LOOK.fogFar + 12;
  for (const k in parked) parked[k].visible = Math.hypot(parked[k].position.x - camera.position.x, parked[k].position.z - camera.position.z) < 260;
  for (const m of world.scattered) m.visible = Math.hypot(m.boundingSphere.center.x - s.x, m.boundingSphere.center.z - s.z) - m.boundingSphere.radius < (m.userData.near || LOOK.fogFar);     // skip what's lost in the fog
  moveCamera(dt, s); eggs.film(camera); if (!replay) kansei?.film(camera); world.sky.position.set(camera.position.x, camera.position.y - 6, camera.position.z);

  const gasNow = locked ? drive.gas : s.gas, slip = s.air ? 0 : Math.min(1, Math.max(0, Math.abs(s.slide) - 2) / 7), revving = locked ? drive.gas * 3.2 : s.loose * s.gas;
  gearbox(engine, s, gasNow, revving, !!replay, dt); showGear(); if (locked || tour || paused() || s.speed < 5) flames.quiet(); else flames.overrun(dt, s.gas, engine.rpm / BOX.drive.redline, !calm.matches, (bang, strong) => sound.play("pop", bang, strong)); if (replay && dt > 0) { if (engine.gear > wasGear && s.gas > 0.45) fire(); wasGear = engine.gear; }
  if (!Number.isFinite(engine.boost)) engine.boost = 0; const puff = gasNow * Math.min(1, engine.rpm / 5500); engine.boost += ((engine.wait > 0 ? 0.15 : puff) - engine.boost) * Math.min(1, dt * (puff > engine.boost ? 2.6 : 9));      // a turbo takes a moment to wake up
  if (dt > 0) { const ax = (s.vx - engine.vx) / dt, az = (s.vz - engine.vz) / dt, sin = Math.sin(s.h), cos = Math.cos(s.h), cap = v => THREE.MathUtils.clamp(v, -30, 30); engine.vx = s.vx; engine.vz = s.vz; const kmh = Math.round(Math.abs(s.speed) * 7);
    gauge.draw({ rpm: engine.rpm, kmh, gear: s.speed < -0.5 ? "R" : s.neutral || (kmh < 3 && !BOX.manual) ? "N" : engine.gear + 1, boost: engine.boost * 1.9, time: clock, auto: guide.on }, dt, cap(ax * cos - az * sin), cap(ax * sin + az * cos)); }
  sound.set({ car: carId, rpm: engine.rpm, kmh: Math.abs(s.speed) * 7, close: cams.view === 2 && !replay, boost: engine.boost, gas: locked ? drive.gas : s.gas, speed: Math.hypot(s.vx, s.vz), slide: slip, grass: !s.onTrack, scrape: s.air ? 0 : s.scrape, skim: Math.max(carId === "f1" ? bounce.touch : 0, s.hook ? 0.55 : 0), wall: s.wall, shifting: engine.wait > 0 }, paused());

  smoke.update(dt); dust.update(dt); ghost.show(lap.running && !replay && !acting && !duel?.on ? Math.max(0, clock - DT + left - lap.start) : null, s);

  if (clock - uiAt > 0.05 || clock < uiAt) { uiAt = clock; updateUi(); }
  picture.draw();
}
function updateUi() {
  showDrift();
  if (!query.has("demo") && !tour && !guide.on) updateTips();
  const kmh = Math.round(Math.abs(s.speed) * 7); $("kmh").textContent = kmh; $("gear").textContent = s.speed < -0.5 ? "R" : s.neutral || (kmh < 3 && !BOX.manual) ? "N" : engine.gear + 1;
  $("lap").textContent = lap.running ? fmt(clock - lap.start) : fmt(null); $("last").textContent = fmt(lap.last); $("best").textContent = fmt(lap.best);
  [...$("sectors").children].forEach((e, i) => { e.className = sectorColours[i]; });
  $("prompt").hidden = !place || paused() || guide.on || (BOX.manual && Math.abs(s.speed) >= 1.5); if (place) $("prompt").textContent = matchMedia("(pointer: coarse)").matches ? `See ${place.title}` : `Press ${pad.connected ? pad.kind === "ps" ? "□" : "X" : "E"}: ${place.title}`;
  drawMap($("map").getContext("2d"), $("map").width, $("map").height, s); if (AKINA) return; drawMap(world.game.ctx, 160, 100, s, true); world.game.texture.needsUpdate = true;      // the rest are the screens on the landmarks at Spa
  drawPspiScreen(world.pspi, "Lap times", [["Now", lap.running ? fmt(clock - lap.start) : "–"], ["Last", lap.last == null ? "–" : fmt(lap.last)], ["Best", lap.best == null ? "–" : fmt(lap.best)]]);
  const g = world.tower.ctx; g.fillStyle = "#14161c"; g.fillRect(0, 0, 256, 768); g.fillStyle = "#e1263c"; g.fillRect(0, 0, 256, 88); g.fillStyle = "#fff"; g.font = "800 50px 'Segoe UI', sans-serif"; g.fillText("TIMING", 22, 62);
  [["Now", lap.running ? clock - lap.start : null], ["Last", lap.last], ["Best", lap.best], ["S1", lap.bestS[0]], ["S2", lap.bestS[1]], ["S3", lap.bestS[2]]].forEach(([n, t], i) => { const y = 158 + i * 106; g.fillStyle = "#b9b4ab"; g.font = "600 32px 'Segoe UI', sans-serif"; g.fillText(n, 22, y); g.fillStyle = i === 2 ? "#b26bff" : "#f4efe6"; g.font = "700 46px 'Segoe UI', sans-serif"; g.fillText(t == null ? "–" : i < 3 ? fmt(t) : t.toFixed(3), 22, y + 46, 216); }); world.tower.texture.needsUpdate = true;
}
// If most frames are slow for six seconds in a row, turn the graphics down a step. A single stutter doesn't count.
let from = 0, frames = 0, late = 0, slow = 0, before = 0;
function watchSpeed(now) {
  const took = now - before; before = now;
  if (document.hidden || took > 500 || now - from > 3000) { from = now; frames = late = 0; return; }
  frames++; if (took > 22) late++; if (now - from < 2000) return;
  slow = late > frames * 0.6 ? slow + 1 : 0; from = now; frames = late = 0;
  if (slow >= 3 && picture.level > 0 && picture.wanted === picture.level) { slow = 0; picture.change(picture.level - 1); say("Graphics turned down to run smoother"); }
}
let prev = performance.now();
/** If something goes wrong while drawing, carry on with the next picture. Nothing but failures for two seconds means it's stuck, so start the page again, at most once a minute. On my own PC it also says what broke. */
let broken = 0; const HOME = ["localhost", "127.0.0.1"].includes(location.hostname);
function trouble(e) {
  if (!broken++) { console.error(e); try { localStorage.setItem("last-problem", new Date().toISOString() + " " + (e?.stack || e)); } catch {} tell(HOME ? "Broke: " + (e?.message || e) : "Sorry, something went wrong"); } if (broken !== 120) return;
  let last = 0; try { last = +sessionStorage.getItem("restarted") || 0; sessionStorage.setItem("restarted", Date.now()); } catch { return; } if (Date.now() - last > 60000) location.reload();
}
function frame(now) { requestAnimationFrame(frame); try { onePicture(now); broken = 0; } catch (e) { trouble(e); } }
function onePicture(now) {
  while (later.length) later.shift()();
  const dt = Math.min(0.1, (now - prev) / 1000); prev = now; readInputs();
  if (replay && !paused()) playReplay(dt);
  const slow = kansei?.playing ? kansei.speed : paused() ? 1 : (kansei?.pace(dt) ?? 1) * (tales?.slow ?? 1);
  if (kansei?.playing && !paused()) playClip(dt); else if (!paused() && !replay) { left += dt * slow; while (left >= DT) { tick(); left -= DT; } }   // the world pauses while a panel or the menu is open
  if (autoQuality) watchSpeed(now);                       // before drawing, because changing the size wipes the picture
  draw(paused() ? 0 : dt * slow); picture.rehearse();
}

// ?at=hub parks at a landmark, ?slice=300 starts partway round the lap (0 to 2999), ?ff=30 skips ahead 30 seconds, ?view=0 to 3 picks the camera (3 = overhead), ?open shows the panel, ?q=0 to 2 sets the graphics
if (query.has("at")) { const p = PLACES.find(q => q.id === query.get("at")); if (p) jumpTo(p); }
if (query.has("slice")) placeOnTrack(s, +query.get("slice") || 0);
if (query.has("view") || query.has("top")) cams.view = query.has("top") ? 3 : Math.min(VIEWS.length - 1, +query.get("view") || 0);
for (let t = 0; t < (+query.get("ff") || 0); t += DT) tick();
if (query.has("demo")) document.documentElement.dataset.state = JSON.stringify({ last: lap.last, best: lap.best, sectors: lap.bestS, speed: s.speed, onTrack: s.onTrack, clock });
if (query.has("guide")) startGuide();
if (query.get("egg") === "duel") { if (AKINA) meet().then(ok => ok && duel.begin(TO_BEAT[carId] - 0.5)); else openMap("akina", "", "egg=duel"); } else if (query.has("egg")) { const id = query.get("egg"), p = PLACES.find(q => q.id === id); if (p) jumpTo(p); eggs.ask(id); }      // try one out: ?egg=ufo
if (query.has("open")) { tick(); openPlace(place); }
// once per visit, and not for anyone who has asked their computer for less movement
{ let seen = false; try { seen = sessionStorage.getItem("toured-" + MAP) === "1"; sessionStorage.setItem("toured-" + MAP, "1"); } catch {} if (query.has("tour") || ((!query.size || query.toString() === "map=akina") && !seen && !matchMedia("(prefers-reduced-motion: reduce)").matches)) startTour(); }
drawOnce(scene);
// The very first speech box takes the browser a fifth of a second to draw, which you'd feel as a stutter. So draw it once now, too faint to see
{ const box = $("story"); if (box.hidden) { box.hidden = false; box.style.opacity = 0.01; box.classList.add("quiet", "thought"); box.querySelector("b").textContent = "You"; box.querySelector("span").textContent = "Ready?"; setTimeout(() => { box.style.opacity = ""; if (!box.classList.contains("show")) { box.hidden = true; box.classList.remove("thought"); } }, 1500); } }
// get every material ready at the same time instead of one by one, which is most of the loading time
renderer.debug.checkShaderErrors = query.has("debug"); renderer.setRenderTarget(picture.composer.readBuffer); await renderer.compileAsync(scene, camera); renderer.setRenderTarget(null);
// laps from before the cars had realistic speeds can't be compared with new ones, so they're kept aside and best times start fresh
try { if (!localStorage.getItem("speeds-2")) { localStorage.setItem("speeds-2", "1"); if (Object.keys(CARS).some(id => localStorage.getItem("spa-best-" + id))) setTimeout(() => say("The cars now have realistic speeds, so best laps start fresh", 5000), 2500); } } catch {}
prev = performance.now(); draw(0.016); requestAnimationFrame(frame); setTimeout(planLater, 3000);
