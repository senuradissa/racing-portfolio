// The ghost: your best lap, driven again by a see-through car. While you drive, your position is written down ten times a second.
import * as THREE from "three";
import { CARS } from "./car.js";
import { MAP } from "./maps.js";

const GAP = 0.1, key = id => MAP + "-ghost2-" + id;      // seconds between notes
const round = v => Math.round(v * 100) / 100;
export function buildGhost(scene) {
  const material = new THREE.MeshBasicMaterial({ color: "#5ec8ff", transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false });
  const made = {}; let notes = [], best = null, model = null, shown = true; try { shown = localStorage.getItem("ghost") !== "off"; } catch {}
  return {
    /** Get ready for a different car: load its ghost and build its shape. */
    use(id) {                                // each ghost is made once, then reused
      if (model) scene.remove(model); best = null; notes = [];
      try { const g = JSON.parse(localStorage.getItem(key(id))); if (g && g.gap === GAP && g.path.length > 40 && g.path.length % 4 === 0 && g.path.every(Number.isFinite)) best = g; } catch {}
      if (!made[id]) { made[id] = CARS[id].build().car; made[id].traverse(o => { if (o.isMesh) { o.material = material; o.castShadow = false; } }); } model = made[id]; model.visible = false; scene.add(model);
    },
    start() { notes = []; },
    /** Called every step of a lap. t = seconds since the line. */
    note(t, s) { while (notes.length / 4 * GAP <= t) notes.push(round(s.x), round(s.y), round(s.z), round(s.h)); },
    /** The lap is over: keep it if it's the best one, or if there's no ghost yet. */
    finish(id, time, isBest, kansei) { if (notes.length > 40 && (isBest || !best)) { best = { gap: GAP, time: round(time), path: notes }; if (kansei?.path.length > 20) best.kansei = kansei; try { localStorage.setItem(key(id), JSON.stringify(best)); } catch {} } notes = []; },
    toggle() { shown = !shown; try { localStorage.setItem("ghost", shown ? "on" : "off"); } catch {} return shown; },
    /** Put the ghost where it was at this moment of its lap. t = null hides it. */
    show(t, s) {
      const at = t === null ? 0 : t / GAP, i = Math.floor(at); model.visible = shown && best !== null && t !== null && (i + 1) * 4 + 3 < best.path.length; if (!model.visible) return;
      const a = i * 4, b = a + 4, k = at - i, p = best.path, mix = n => p[a + n] + (p[b + n] - p[a + n]) * k;            // between two notes, slide smoothly from one to the next
      model.position.set(mix(0), mix(1), mix(2)); const turn = p[b + 3] - p[a + 3]; model.rotation.y = p[a + 3] + Math.atan2(Math.sin(turn), Math.cos(turn)) * k;
      material.opacity = 0.05 + 0.2 * Math.min(1, Math.max(0, model.position.distanceTo(s) - 2) / 8);                                      // fades when you're right on top of it, so it never blocks your view
    },
    get best() { return best; }, get model() { return model; },
  };
}
