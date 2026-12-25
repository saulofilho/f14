// A hand for the tests: gets launched, shoots by the book, and comes home on the boat's computer.
import { world3, step, act, contacts, envelope, find, angles, report } from '../src/sim.js';
import { SORTIES, scramble } from '../src/missions.js';
import { dist, dice, add, sub, dot, clamp } from '../src/vec.js';
export { SORTIES, scramble, report };
// a hand on the stick, for close work: roll until he is overhead, then pull
export function chase(m, t) {
  const tt = Math.min(1.6, dist(m.p, t.p) / 1050), goal = add(t.p, sub(t.v, m.v), tt), d = sub(goal, m.p), x = dot(d, m.r), y = dot(d, m.u), z = dot(d, m.f), off = Math.atan2(Math.hypot(x, y), z), a = Math.atan2(x, y), low = m.p[1] < 900 && m.v[1] < 0;
  if (low) return { roll: clamp(-m.bank * 2, -1, 1), pitch: Math.abs(m.bank) < 1 ? 1 : 0 };
  if (off < .12) return { roll: clamp(-0 + x / z * 6 + (Math.abs(a) > 2 ? 0 : a * .5), -1, 1), pitch: clamp(y / z * 14, -1, 1), yaw: clamp(x / z * 20, -1, 1), off };
  return { roll: clamp(a * 2, -1, 1), pitch: Math.abs(a) < .8 ? clamp(off * 3, .2, 1) : .15, yaw: 0, off };
}
export function sortie(spec, { level = 1, seed = 1, load, airborne = true, log, max = 2400, home = true, idle = false } = {}) {
  const w = world3(spec, { level, seed, load, airborne }); let inp = {}; const m = w.me;
  for (let i = 0; i < max * 60 && !w.over; i++) {
    inp = {}; const sec = i % 30 === 0;
    if (m.state === 'cat') { m.thr = 1.25; if (m.rpm > 1.2) act(w, 'fire'); }
    if (sec && m.state === 'air' && !idle) {
      if (!w.done && spec.goal !== 'land') {
        if (!m.ap) act(w, 'auto'); if (spec.goal !== 'ident' || !w.radar.sel || dist(m.p, find(w, w.radar.sel).p) > 14e3) m.thr = m.speed > 330 ? .8 : 1.1;
        if (w.t > 5 && w.wing && w.wing.task === 'form' && spec.goal !== 'ident') w.wing.task = 'free';
        const L = contacts(w).filter(c => c.side === 'red' && !w.shots.some(s => s.from === 0 && s.goal === c.id));
        if (spec.goal !== 'ident' && spec.id !== 'guns' && L.length) { const ok = ['aim54', 'aim7', 'aim9'].some(k => { if (!m.arms[k] || k === 'aim7' && w.shots.some(s => s.kind === 'aim7' && s.from === 0)) return false; const c = L[0]; w.radar.sel = c.id; m.weapon = k; if (k === 'aim7' && c.d < 25e3 && w.radar.lock !== c.id && !w.shots.some(s => s.from === 0 && s.kind === 'aim54' && !s.active)) act(w, 'lock'); const e = envelope(w); if (e.ok && (k === 'aim9' ? e.t.side === 'red' && (e.t.known || !e.t.quiet) : (c.a.known || !c.a.quiet) && e.r < e.max * .7)) { act(w, 'fire'); return true; } }); }
      } else if (home && m.ap !== 'home') { if (m.ap) act(w, 'auto'); act(w, 'home'); }
    }
    if (spec.id === 'guns' && !w.done && !idle && m.state === 'air') { const t = w.air.find(a => a.alive && a.side === 'red'); if (t) { m.ap = null; const c = chase(m, t); m.thr = m.speed > 235 ? .7 : 1.25; m.weapon = 'gun'; inp = { ...c, fire: c.off < .03 && dist(m.p, t.p) < 900 }; } }
    if (i % 45 === 0 && m.warn.some(x => x.shot && x.r < 7000)) { act(w, 'chaff'); act(w, 'flare'); }
    for (const e of step(w, inp).splice(0)) { if (log && e.k === 'say') console.log(w.t.toFixed(0).padStart(5), e.who + ':', e.text); }
  }
  return w;
}
