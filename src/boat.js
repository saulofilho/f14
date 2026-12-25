// The boat: three hundred and thirty metres of it, an angled deck, four wires, and a sea that moves it.
import { add, sub, dot, mul, wrap, clamp, heading, RAD } from './vec.js';
import { GEAR } from './flight.js';
export const ANGLE = -9 * RAD, SPOT = [-6, -90], WIRES = [-24, -12, 0, 12], SLOPE = 3.5 * RAD, DECK = 20;

export function boat(p, h, sea = 1) { const b = { p: [...p], h, speed: 13, sea, t: 0, hits: 0, heave: 0, tilt: 0, sunk: false }; sail(b, 0); return b; }
export function sail(b, dt) {
  b.t += dt; b.f = [Math.sin(b.h), 0, Math.cos(b.h)]; b.r = [b.f[2], 0, -b.f[0]]; b.v = mul(b.f, b.speed); b.p = add(b.p, b.v, dt);
  b.heave = Math.sin(b.t * .52) * .8 * b.sea; b.tilt = Math.sin(b.t * .67 + 1) * .0065 * b.sea; b.up = [-b.f[0] * b.tilt, 1, -b.f[2] * b.tilt]; b.nose = [b.f[0], b.tilt, b.f[2]];
}
export const local = (b, p) => { const d = sub(p, b.p); return [dot(d, b.r), d[1], dot(d, b.f)]; };
export const world = (b, l) => [b.p[0] + b.r[0] * l[0] + b.f[0] * l[2], l[1], b.p[2] + b.r[2] * l[0] + b.f[2] * l[2]];
export const deckAt = (b, z) => DECK + b.heave + b.tilt * z;
export function onDeck([x, , z], pad = 0) { if (z < -165 - pad || z > 165 + pad) return false; const port = z < -110 ? 24 : z < 78 ? 38 : 38 - (z - 78) * .22, star = z < -120 ? 24 : z < 60 ? 38 : 38 - (z - 60) * .18; return x > -port - pad && x < star + pad; }
export const island = ([x, y, z]) => x > 20 && x < 34 && z > -55 && z < -8 && y < 52;
// where you are on the approach: behind is metres to the spot, side is metres right of centreline
export function groove(b, p, v) {
  const l = local(b, p), dx = l[0] - SPOT[0], dz = l[2] - SPOT[1], s = Math.sin(ANGLE), c = Math.cos(ANGLE);
  const along = dx * s + dz * c, side = dx * c - dz * s, high = p[1] - GEAR - deckAt(b, SPOT[1]);
  const course = b.h + ANGLE, w = sub(v, b.v), ax = [Math.sin(course), 0, Math.cos(course)], rx = [ax[2], 0, -ax[0]];
  return { behind: -along, side, high, close: dot(w, ax), slide: dot(w, rx), course, slope: Math.atan2(high, Math.max(1, -along)), line: Math.atan2(side, Math.max(1, -along)) };
}
// The boat's own computer can fly you down. It did that in the real one too.
export function recover(b, c, m) {
  const g = groove(b, c.p, c.v) , V = c.speed;
  if (m.leg !== 'final' && g.high < g.behind * .061 + 120 && g.behind > 4600 && Math.abs(g.side) < g.behind * .2 && Math.abs(wrap(heading(c.v) - g.course)) < .7 && g.behind < 15000) m.leg = 'final';
  if (m.leg === 'final' && g.behind > 60 && (Math.abs(g.side) > g.behind * .4 + 60)) m.leg = 'out';
  if (m.leg !== 'final') {
    // go round the side, never over the top
    const wide = Math.abs(g.side) > 4500, sd = g.side >= 0 ? 1 : -1, past = g.behind < 7000, back = past ? 10500 : Math.max(4500, g.behind - 4500), off = past ? sd * (wide ? Math.abs(g.side) : 6500) : 0;
    const s = Math.sin(g.course), k = Math.cos(g.course), o = world(b, [SPOT[0], 0, SPOT[1]]), t = [o[0] - s * back + k * off, 0, o[2] - k * back - s * off];
    const d = Math.hypot(t[0] - c.p[0], t[2] - c.p[2]), slow = Math.hypot(g.behind, g.side) < 17000;
    return { h: Math.atan2(t[0] - c.p[0], t[2] - c.p[2]), path: clamp((370 - c.p[1]) / Math.max(900, Math.min(3000, d * .3)), -.2, V < 90 ? .07 : .12), speed: slow ? 120 : 230, dry: V > 90, gear: false, hook: slow, bank: (6 + clamp((V - 70) / 50) * 44) * RAD };
  }
  const down = c.p[1] - GEAR - DECK + .3 - Math.max(0, g.behind) * Math.tan(SLOPE), sink = g.close * Math.tan(SLOPE) + clamp(down * .45, -3.2, 5);
  const across = b.speed * Math.sin(-ANGLE) + clamp(-g.side * .07, -20, 20);
  return { h: g.course + Math.asin(clamp(across / V, -.4, .4)), path: down < -25 ? clamp(-down * .002, 0, .05) : -Math.asin(clamp(sink / V, -.2, .2)), speed: g.behind > 6500 ? 85 : 68.5, dry: true, gear: g.behind < 9500, hook: true, bank: 28 * RAD, k: 1.5 };
}
