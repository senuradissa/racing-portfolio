// Car bodies made by other artists, used with credit (see models/CREDITS.md). The game adds the paint, the number plates and everything that moves.
import * as THREE from "three";

/** A .car file is zipped to save download time. Inside is a short description followed by lists of points, directions and triangles. Positions are in tenths of a millimetre. */
async function load(id) {
  try {
    const answer = await fetch(new URL(`../models/${id}.car`, import.meta.url)); if (!answer.ok) throw new Error(answer.status);
    const file = await new Response(answer.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(), size = new DataView(file).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, size))); let at = 4 + size;
    const take = (Type, count) => { const list = new Type(file, at, count); at += Math.ceil(list.byteLength / 4) * 4; return list; };
    for (const p of head.parts) { p.spots = take(Int16Array, p.points * 3); p.facing = take(Int8Array, p.points * 3); p.faces = take(p.big ? Uint32Array : Uint16Array, p.corners); if (p.uv) p.picture = take(Uint16Array, p.points * 2); }
    return head;
  } catch (e) { console.warn(`Couldn't load the ${id} model, so a simpler one is used.`, e); return null; }
}
const IDS = ["ae86", "rx7", "fc", "gtr", "sil80", "devilz", "gt86", "altima", "pajero", "psport", "civic"];
export const MODELS = Object.fromEntries(await Promise.all(IDS.map(async id => [id, await load(id)])));

const FINISH = { shiny: { roughness: 0.3 }, metal: { roughness: 0.26, metalness: 0.65 }, dull: { roughness: 0.88 } }, ready = {};
/** Joins all the parts with the same finish into one mesh, and writes each part's colour onto its points. paints = { name: [colour, finish] } */
function assemble(model, group, paints) {
  const sets = {}; for (const p of model.parts) { const [where, name] = p.name.split("/"); if (where === group && paints[name]) (sets[paints[name][1]] ??= []).push([p, new THREE.Color(paints[name][0])]); }
  return Object.entries(sets).map(([finish, parts]) => {
    const points = parts.reduce((n, [p]) => n + p.points, 0), corners = parts.reduce((n, [p]) => n + p.corners, 0), pos = new Float32Array(points * 3), nor = new Float32Array(points * 3), col = new Float32Array(points * 3), index = new Uint32Array(corners); let v = 0, i = 0;
    for (const [p, c] of parts) { for (let k = 0; k < p.points * 3; k++) { pos[v * 3 + k] = p.spots[k] / 10000; nor[v * 3 + k] = p.facing[k] / 127; } for (let k = 0; k < p.points; k++) c.toArray(col, (v + k) * 3); for (let k = 0; k < p.corners; k++) index[i + k] = p.faces[k] + v; v += p.points; i += p.corners; }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); g.setIndex(new THREE.BufferAttribute(points > 65535 ? index : Uint16Array.from(index), 1));
    if (FINISH[finish]) g.setAttribute("color", new THREE.BufferAttribute(col, 3)); return { finish, g, material: FINISH[finish] && new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, envMapIntensity: 1.5, ...FINISH[finish] }) };
  });
}
/** A car whose picture is painted here, by the game: draw(g) gets a canvas 512 wide, laid out the way the model expects. Returns the finished body. */
export function paintedCar(id, draw) {
  const [p] = MODELS[id].parts, kit = ready[id] ??= (() => {
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(Float32Array.from(p.spots, v => v / 10000), 3)); g.setAttribute("normal", new THREE.BufferAttribute(Float32Array.from(p.facing, v => v / 127), 3)); g.setAttribute("uv", new THREE.BufferAttribute(Float32Array.from(p.picture, v => v / 65535), 2)); g.setIndex(new THREE.BufferAttribute(p.faces, 1));
    const c = document.createElement("canvas"), q = c.getContext("2d"); c.width = c.height = 1024; q.scale(2, 2); draw(q); const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return { g, m: new THREE.MeshStandardMaterial({ map: t, roughness: 0.32, metalness: 0.05, envMapIntensity: 1.4, side: THREE.DoubleSide }) };
  })(), mesh = new THREE.Mesh(kit.g, kit.m); mesh.castShadow = true; return mesh;
}
/** A car whose colours come from a picture wrapped round it, instead of from paint. A second picture says how shiny each spot is. Returns the finished body. */
export function wrappedCar(id) {
  const [p] = MODELS[id].parts, kit = ready[id] ??= (() => {
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(Float32Array.from(p.spots, v => v / 10000), 3)); g.setAttribute("normal", new THREE.BufferAttribute(Float32Array.from(p.facing, v => v / 127), 3)); g.setAttribute("uv", new THREE.BufferAttribute(Float32Array.from(p.picture, v => v / 65535), 2)); g.setIndex(new THREE.BufferAttribute(p.faces, 1));
    const picture = (name, colour) => { const t = new THREE.TextureLoader().load(new URL(`../models/${name}.webp`, import.meta.url).href); t.flipY = false; t.anisotropy = 8; if (colour) t.colorSpace = THREE.SRGBColorSpace; return t; }, shine = picture(id + "-shine"); return { g, m: new THREE.MeshStandardMaterial({ map: picture(id, true), roughnessMap: shine, metalnessMap: shine, roughness: 1, metalness: 1, envMapIntensity: 1.5, side: THREE.DoubleSide }) };
  })(), mesh = new THREE.Mesh(kit.g, kit.m); mesh.castShadow = true; return mesh;
}
/**
 * Puts a downloaded car together in the same way as the home-made ones. Pop-up headlights are a separate piece that turns on a hinge.
 * The shapes are only made once. The car you drive, its ghost and the one in the garage all share them.
 */
export function modelCar(id, car, body, paints, lights, key = id) {      // key: a second version of the same car, in different colours, needs a name of its own
  lights.glow.side = lights.lens.side = THREE.DoubleSide; const model = MODELS[id], kit = ready[key] ??= { body: assemble(model, "body", paints), lids: assemble(model, "lid", paints), wheel: assemble(model, "wheel", paints), still: paints.still ? assemble(model, "wheel", { caliper: paints.still }) : [] }, middle = (model.wheels[0][2] + model.wheels[1][2]) / 2;
  const put = (list, parent) => { for (const { finish, g, material } of list) { const m = new THREE.Mesh(g, material ?? lights[finish]); m.castShadow = true; parent.add(m); } }, shell = new THREE.Group(); shell.position.z = -middle; put(kit.body, shell); body.add(shell);
  let popups = null; if (model.popups) { const { at: [y, z], up, down } = model.popups, hinge = new THREE.Group(), lids = new THREE.Group(); hinge.position.set(0, y, z); lids.position.set(0, -y, -z); put(kit.lids, lids); hinge.add(lids); shell.add(hinge); popups = { lens: lights.lens, open: k => { hinge.rotation.x = down + (up - down) * k; } }; popups.open(1); }      // 1 = up, 0 = shut
  const wheels = model.wheels.flatMap(([x, y, z]) => [-1, 1].map(s => { const pivot = new THREE.Group(), roll = new THREE.Group(), side = new THREE.Group(), hub = new THREE.Group(); pivot.position.set(s * x, y, z - middle); side.rotation.y = hub.rotation.y = s > 0 ? 0 : Math.PI; put(kit.wheel, side); put(kit.still, hub); roll.add(side); pivot.add(roll, hub); car.add(pivot); return { pivot, roll, front: z > 0 }; }));
  return { wheels, popups };
}
