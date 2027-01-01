// Looking around the car: drag with the mouse, drag and pinch on a phone, or push the right stick. It only remembers how far you've turned and zoomed;
// cameras.js moves the camera. While you drive it drifts back behind the car. When you're parked it stays where you left it.
const WAIT = 2, LOW = -0.75, HIGH = 1.25, NEAR = Math.log(0.45), FAR = Math.log(1.7);
const limit = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

/** allowed() says whether looking around makes sense right now. */
export function buildFreeLook(allowed) {
  const aim = { turn: 0, tilt: 0, zoom: 0 }, now = { turn: 0, tilt: 0, zoom: 0 }, fingers = new Map(); let since = 99, back = 0;      // aim = where you've dragged to, now = smoothly on its way there
  const move = (turn, tilt) => { aim.turn += turn; aim.tilt = limit(aim.tilt + tilt, LOW, HIGH); since = 0; }, zoom = by => { aim.zoom = limit(aim.zoom + by, NEAR, FAR); since = 0; };
  const spread = () => { const [p, q] = [...fingers.values()]; return Math.max(20, Math.hypot(p.x - q.x, p.y - q.y)); }, let_go = e => { if (fingers.delete(e.pointerId) && !fingers.size) document.body.classList.remove("looking"); };
  addEventListener("pointerdown", e => { if (e.button !== 0 || !allowed() || fingers.size > 1 || e.target.closest?.("button, a, input, dialog, header, #steer, #touch, #guide")) return; fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
  addEventListener("pointermove", e => {
    const f = fingers.get(e.pointerId); if (!f) return; if (!allowed() || (e.pointerType === "mouse" && !e.buttons)) return let_go(e);
    const dx = e.clientX - f.x, dy = e.clientY - f.y, before = fingers.size === 2 && spread(), feel = (e.pointerType === "mouse" ? 0.0055 : 0.0085) / fingers.size; f.x = e.clientX; f.y = e.clientY; if (dx || dy) { document.body.classList.add("looking"); move(dx * feel, dy * feel); } if (before) zoom(Math.log(before / spread()));
  });
  for (const n of ["pointerup", "pointercancel"]) addEventListener(n, let_go); addEventListener("blur", () => { fingers.clear(); document.body.classList.remove("looking"); });
  addEventListener("wheel", e => { if (e.target.closest?.("dialog")) return; e.preventDefault(); if (allowed()) zoom(limit(e.deltaY * (e.deltaMode ? 30 : 1), -140, 140) * (e.ctrlKey ? 0.008 : 0.0012)); }, { passive: false });
  return {
    now, get active() { return Math.abs(now.turn) + Math.abs(now.tilt) + Math.abs(now.zoom) > 1e-4; },
    reset() { for (const k in aim) aim[k] = now[k] = 0; since = 99; back = 0; fingers.clear(); document.body.classList.remove("looking"); },
    /** Once a picture. stick = the right stick, driving = is the car moving? */
    update(dt, stick, driving) {
      if (!allowed()) { if (this.active || fingers.size) this.reset(); return; } if (stick.x || stick.y) move(-stick.x * 2.8 * dt, stick.y * 1.7 * dt); else if (fingers.size) since = 0; else since += dt;
      const going = driving && since > WAIT; back = going ? Math.min(1, back + dt / 0.7) : 0; if (going) { const full = wrap(aim.turn), e = Math.exp(-3 * back * dt); now.turn += full - aim.turn; aim.turn = full * e; aim.tilt *= e; aim.zoom *= e; }
      const e = Math.exp(-16 * dt); for (const k in aim) { now[k] = aim[k] + (now[k] - aim[k]) * e; if (Math.abs(aim[k]) < 1e-4 && Math.abs(now[k]) < 1e-4) aim[k] = now[k] = 0; }
    },
  };
}
