// Easter eggs: this file decides WHEN one happens and remembers which ones you've found. What they look like is in eggshows.js, which only loads when the first one is about to start.
import { pts, LOOP, START, FINISH } from "./track.js";
import { AKINA } from "./maps.js";

const ALL = ["ufo", "snowplow", "nightwatch", "ecolo", "bill", "hub", "star", "fireworks", "rival"];
const WAIT = 10, UFO = 30, KEY = "easter-eggs", END = "easter-eggs-finale";                        // seconds parked at a project, seconds parked anywhere
const between = (a, b) => a + Math.random() * (b - a);

/**
 * kit: everything a show may use (see main.js). tell(text): the little message at the bottom.
 * Nothing starts during a race start, the tour, a replay or a menu. Driving off always ends the ones that need you to be parked.
 */
export function buildEggs(kit, tell) {
  let found = []; try { found = JSON.parse(localStorage.getItem(KEY)).filter(id => ALL.includes(id)); } catch {}
  let party = false; try { party = found.length === ALL.length && localStorage.getItem(END) !== "1"; } catch {}      // found them all, but hasn't seen the finale yet
  const ready = {}; let file = null, show = null, loading = false, still = 0, away = 0, ufoDone = false, asked = null, driven = 0, nextStar = between(70, 200), rivalAt = AKINA && Math.random() < 0.45 ? between(0.15, 0.7) : null; const done = new Set();

  /** Count one, the first time you see it. */
  function see(id) {
    if (id === "finale") { party = false; try { localStorage.setItem(END, "1"); } catch {} return; } if (found.includes(id)) return; found.push(id); try { localStorage.setItem(KEY, JSON.stringify(found)); } catch {}
    if (found.length === ALL.length) party = true; tell(found.length === ALL.length ? `All ${ALL.length} easter eggs found! Now park somewhere${AKINA ? " at Spa" : ""}...` : `${found.length} out of ? easter eggs found`); kit.sound("blip", 1320, 0.5, 0.09, "sine", 1760);
  }
  async function start(id, ok) {
    if (show || loading) return; loading = true;
    try {
      file ??= import("./eggshows.js"); const made = ready[id] ??= (await file)[id](kit); if (!made.warm) { await kit.ready(made.group); made.warm = true; }
      if (!ok()) return; made.group.visible = true; kit.scene.add(made.group); made.begin(now); show = { id, made, t: 0, k: 1, leaving: false, x: now.s.x, z: now.s.z };
    } catch (e) { file = null; console.warn("easter egg " + id + " didn't load", e); } finally { loading = false; }
  }
  function stop() { if (!show) return; show.made.end(); kit.scene.remove(show.made.group); show = null; still = 0; }

  let now = null;
  return {
    /** How far the car is off the ground, how far it has turned, and whether you've lost the controls. Only the UFO uses these. */
    get lift() { return show?.made.lift ?? 0; }, get spin() { return show?.made.spin ?? 0; }, get held() { return show?.made.held ?? false; }, get now() { return show?.id ?? null; },
    /** A new best lap calls this. */
    best() { if (!AKINA) start("fireworks", () => true); },
    /** For trying one out: ?egg=ufo */
    ask(id) { if (ALL.includes(id) || id === "finale" && !AKINA) asked = id; },
    /** Called once a picture. info: { s: the car, go: are you pressing anything that drives, place, allowed, flying: is the clock of a lap running } */
    update(dt, info) {
      now = info; if (!(dt > 0)) return; const { s, place, allowed } = info, speed = Math.abs(s.speed);
      if (show) {
        const { made } = show; if (!allowed) return stop(); show.t += dt;
        if (made.parked && !made.held && !made.own && (speed > 2.5 || Math.hypot(s.x - show.x, s.z - show.z) > 6)) show.leaving = true;      // you drove off, so fade it out
        if (made.moved) { show.x = s.x; show.z = s.z; }
        if (show.leaving) show.k -= dt / 1.2; if (show.k <= 0 || made.update(show.t, dt, show.k, info, () => see(show.id))) stop(); return;
      }
      if (!allowed) { still = 0; return; }
      if (speed > 6) { driven += dt; away += dt; if (away > 1) { done.clear(); ufoDone = false; } } else away = 0;
      still = speed < 0.4 && !info.go && !s.inPit ? still + dt : 0;
      if (asked) { const id = asked; asked = null; return void start(id, () => true); }
      const waiting = () => still > 1;
      if (party && !AKINA) { if (still > 4) start("finale", waiting); }
      else if (place && ALL.includes(place.id) && !done.has(place.id)) { if (still > WAIT) { done.add(place.id); start(place.id, waiting); } }
      else if (still > UFO && !ufoDone) { ufoDone = true; start("ufo", waiting); }
      if (driven > nextStar && speed > 6) { nextStar = driven + between(200, 480); start("star", () => true); }
      if (rivalAt !== null && speed > 11 && s.near && (s.near.i - START) / (FINISH - START) > rivalAt) { rivalAt = null; if (!info.quiet) start("rival", () => true); }
      if (AKINA && rivalAt === null && s.near?.i < START + 20 && speed < 1) rivalAt = Math.random() < 0.006 ? between(0.15, 0.7) : null;      // back at the top: maybe again on the next run
    },
    /** Lets a show move the camera. Called after the normal camera has been worked out. */
    film(camera) { show?.made.film?.(camera, show.k); },
    /** Lets a show borrow the light that normally shines on the nearest project. */
    light(light) { show?.made.light?.(light, show.k); },
    /** The hub's windows and door, while it's haunted. */
    get haunted() { return show?.made.haunted ?? null; },
  };
}
