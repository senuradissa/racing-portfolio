// The radio, in the two cars that have one. Somebody reacts to what you do. The Ecolo's team isn't made of real people: I made up all of its lines.
const WAIT = 14, AGAIN = 180;                                      // seconds between any two lines, and before the same thing can set them off again
const LINES = {
  ecolo: {
    wall: [["Team radio, the worried one", "That was a sensor mount. That was MY sensor mount."], ["Team radio, the one with the budget", "That barrier just cost us the whole budget."]],
    fast: [["Team radio, the one with the data", "The real one does about 30. Just so everyone knows."], ["Team radio, the worried one", "Two hundred?! The speedometer only goes up to forty!"]],
    grass: [["Team radio, the one with the data", "GPS says we're on the road. GPS is being very generous."], ["Team radio, the calm one", "Off-road mode? We don't have an off-road mode. Oh well. We do now."]],
    slide: [["Team radio, the one who wrote the code", "Nobody wrote code for this."], ["Team radio, the calm one", "Is it supposed to go sideways? It looks happy going sideways."]],
    air: [["Team radio, the worried one", "We have lift-off. We did NOT plan for lift-off."]],
    idle: [["Team radio, the one who wrote the code", "Is it frozen? Did it crash? Oh. Nobody's driving."]],
    twin: [["Team radio, the one with the data", "Wait. There are two of them now?"]],
    tour: [["Team radio, the worried one", "It's driving itself. Nobody touch anything. Nobody BREATHE."]],
    taken: [["Team radio, the one who wrote the code", "And there goes our demo."]],
    done: [["Team radio, the one with the report", "Great. Now do it again, but write the report this time."], ["Team radio, the calm one", "It made it down in one piece. Put that on the poster."]],
  },
  // Real radio messages, borrowed from Lewis Hamilton and his race engineers. slow: a sector slower than your best
  f1: {
    slow: [["Race engineer, on the radio", "Okay Lewis, it's hammer time."]],
    best: [["Race engineer, on the radio", "Get in there, Lewis!"]],
    grass: [["You, on the radio", "Leave me to it, please."]],
    slide: [["You, on the radio", "The car is snappy."]],
    wall: [["You, on the radio", "Are you upset with me or something?"]],
    idle: [["You, on the radio", "Have a tea break while you're at it."]],
  },
};
/** car(): which car you're in. think: shows a line (text, name, ms) and returns nothing. free(): is the speech box empty right now? */
export function buildRadio(car, think, free) {
  let clock = 0, last = -99, used = {}, held = {}, next = {};
  function call(key) { const mine = LINES[car()], all = mine?.[key] ?? (key === "best" ? mine?.done : null); if (!all || clock - last < WAIT || clock - (used[key] ?? -999) < AGAIN || !free()) return; const n = next[key] = ((next[key] ?? Math.floor(Math.random() * all.length)) + 1) % all.length; last = used[key] = clock; think(all[n][1], all[n][0], 4600); }
  /** Has this been true for that many seconds in a row? */
  const lasts = (key, yes, long, dt) => (held[key] = yes ? (held[key] ?? 0) + dt : 0) >= long;
  return {
    call, reset() { used = {}; held = {}; last = -99; },
    /** One physics step. place: the id of the project you're parked at. idle: nothing is being pressed. */
    tick(dt, s, place, idle) {
      clock += dt; const v = Math.abs(s.speed); if (s.wall > 0.3) call("wall"); if (lasts("air", s.air, 0.55, dt)) call("air"); if (v * 7 > 200) call("fast");
      if (lasts("grass", !s.onTrack && !s.inPit && !s.air && !s.hook && v > 5, 0.5, dt)) call("grass"); if (lasts("slide", Math.abs(s.angle) > 0.35 && s.onTrack && v > 8, 0.7, dt)) call("slide");
      if (place === "ecolo" && v < 1) call("twin"); else if (lasts("idle", idle && v < 0.4, 18, dt)) call("idle");
    },
  };
}
