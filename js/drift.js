// Drift scoring. Points come from speed x angle, so fast and sideways pays best. Link drifts together to raise the combo.
const LINK = 2.2, MOST = 8, MIN_ANGLE = 0.2, MIN_SPEED = 6;      // seconds to start the next drift, top multiplier, 0.2 = 11 degrees, 6 = 42 km/h
export const newDrift = () => ({ points: 0, combo: 1, left: 0, side: 0, held: 0, on: false });

/** One physics step. Returns null, or what just happened: {end: "banked" or "lost", score}. */
export function scoreDrift(d, s, dt) {
  const sliding = !s.air && s.onTrack && !s.inPit && s.speed > MIN_SPEED && Math.abs(s.angle) > MIN_ANGLE && s.loose > 0.2;
  if (d.points && s.wall > 0.3) { const score = total(d); Object.assign(d, newDrift()); return score > 200 ? { end: "lost", score } : null; }      // touch a barrier and it's gone
  if (sliding) {
    d.held += dt; const side = Math.sign(s.angle);
    if (d.held > 0.25) {                                                                    // ignore tiny wiggles
      if (d.side !== side || !d.on) { if (d.points) d.combo = Math.min(MOST, d.combo + 1); d.side = side; d.on = true; }       // a new corner, or flicking it the other way
      d.points += s.speed * Math.min(1, Math.abs(s.angle)) * 90 * dt; d.left = LINK;
    }
  } else {
    d.held = 0; d.on = false; if (!d.points) return null;
    d.left -= dt; if (d.left <= 0) { const score = total(d); Object.assign(d, newDrift()); return score > 200 ? { end: "banked", score } : null; }
  }
  return null;
}
export const total = d => Math.round(d.points) * d.combo;
