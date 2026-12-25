// The war, without a picture or a sound: aircraft, radar, missiles, ships and the radio.
import { add, sub, mul, dot, cross, len, norm, dist, flat, clamp, mix, wrap, heading, bearing, aim, frame, dice, NM, KT, FT, RAD, G } from './vec.js';
import { craft, fly, pilot, air, mach1, turn, GEAR } from './flight.js';
import { TYPES, SHOTS, LOADS } from './types.js';
import { boat, sail, local, world, deckAt, onDeck, island, groove, recover, WIRES, SLOPE } from './boat.js';
import { landAt } from './land.js';

export const DT = 1 / 60, RANGES = [10, 25, 50, 100, 200];
export const LEVELS = [{ name: 'Rookie', eye: .75, pk: .55, jink: .35, lag: 2.2 }, { name: 'Veteran', eye: .9, pk: .8, jink: .6, lag: 1.2 }, { name: 'Ace', eye: 1, pk: 1, jink: .85, lag: .6 }];
const ORDER = ['aim54', 'aim7', 'aim9', 'gun'];

export function world3(spec, { load = spec.load || 'fleet', level = 1, seed = 1, airborne = false, assist = true } = {}) {
  const w = { t: 0, spec, level, lv: LEVELS[level], rnd: dice(seed), theatre: spec.theatre, air: [], shots: [], fx: [], trails: [], events: [], radio: [], links: new Map(), n: 1, speedup: 1, over: null, assist, kills: [], lost: [], flags: {}, wires: [], shotsFired: 0 };
  const b = w.boat = boat([0, 0, 0], (spec.boatHeading ?? 0) * RAD, spec.sea ?? 1);
  w.escort = { p: [2600, 0, 1500], h: b.h };
  const L = LOADS[load], me = w.me = craft([0, 0, 0], 0, 0);
  Object.assign(me, { side: 'blue', id: 0, me: true, type: 'f14', hp: 2, name: 'you', alive: true, state: 'air', arms: { aim54: L.aim54, aim7: L.aim7, aim9: L.aim9 }, rounds: 675, weapon: null, chaff: 30, flares: 20, nextGun: 0, auto: null, ap: null, warn: [], traps: 0 });
  me.arms0 = { ...me.arms }; me.weapon = ORDER.find(k => k === 'gun' || me.arms[k]) || 'gun'; weigh(me);
  if (spec.start) { const s = spec.start, p = s.groove ? null : [0, s.alt * FT, 0]; if (s.groove) setGroove(w, s.groove * NM); else Object.assign(me, craft(s.at ? polar(b, s.at) : p, (s.h ?? 0) * RAD, (s.kt ?? 420) * KT)); }
  else if (airborne) { const h = ((spec.vector ?? 0)) * RAD; Object.assign(me, craft(add([0, 5200, 0], aim(h), 6000), h, 230)); }
  else cat(w);
  w.radar = { mode: 'tws', on: true, az: 0, dir: 1, tracks: new Map(), lock: null, sel: null, range: 3, tone: 0 };
  if (!spec.noHawk) { const p = polar(b, [(spec.vector ?? 0) + 180, 25]); w.hawk = unit(w, 'e2', [p[0], 7300, p[2]], 0, { task: 'orbit', call: 'Hawkeye' }); }
  if (spec.wing !== false) { const f = me.f; w.wing = unit(w, 'f14', me.state === 'air' ? add(add(me.p, me.r, 900), f, -500) : [b.p[0] + 3000, 1500, b.p[2] - 1500], me.state === 'air' ? me.hdg : b.h, { task: 'form', call: 'Two', hp: 1 }); }
  for (const g of spec.groups || []) for (let i = 0; i < (g.n || 1); i++) {
    const [brg, nm] = g.at, c = polar(b, [brg, nm]), side = (i - ((g.n || 1) - 1) / 2) * (g.gap || 1500), h = bearing(c, g.to ? polar(b, g.to) : b.p), p = add(c, [Math.cos(h), 0, -Math.sin(h)], side); p[1] = (g.alt || 25000) * FT + i * 60;
    p[0] -= Math.sin(h) * Math.abs(side) * .6; p[2] -= Math.cos(h) * Math.abs(side) * .6;
    unit(w, g.type, p, h, { task: g.task || 'raid', to: g.to ? polar(b, g.to) : null, group: g.name, wait: g.wait || 0, calm: g.calm, quiet: g.quiet, call: g.call });
  }
  w.total = w.air.filter(a => a.side === 'red').length;
  if (spec.steer) w.steer = polar(b, spec.steer);
  return w;
}
export const polar = (b, [brg, nm]) => [b.p[0] + Math.sin(brg * RAD) * nm * NM, 0, b.p[2] + Math.cos(brg * RAD) * nm * NM];
function unit(w, type, p, h, more) { const T = TYPES[type], d = aim(h), a = { id: w.n++, type, T, side: T.side, p: [...p], d, ...frame(d, [0, 1, 0]), s: T.asmile ? 280 : T.cruise, v: mul(d, T.cruise), hp: T.hp || 1, arms: { ...(T.arms || {}) }, rounds: T.gun ? 400 : 0, asm: T.load || 0, alive: true, think: w.rnd(), cool: 3 + w.rnd() * 6, chaff: type === 'drone' ? 0 : T.bomber ? 4 : 6, home: [...p], hdg: h, ...more }; w.air.push(a); return a; }
const weigh = m => m.load = m.arms.aim54 * 2 + m.arms.aim7 + m.arms.aim9 * .5;

export function say(w, who, text, hot = false) { const m = { who, text, hot, t: w.t }; w.radio.push(m); if (w.radio.length > 30) w.radio.shift(); w.events.push({ k: 'say', ...m }); }
const ev = (w, k, more) => w.events.push({ k, ...more });
const fx = (w, k, p, size, life, v = [0, 0, 0]) => { w.fx.push({ k, p: [...p], size, life, t: 0, v }); };
export const once = (w, key, gap = 1e9) => { if (w.t - (w.flags[key] ?? -1e9) < gap) return false; w.flags[key] = w.t; return true; };

// ---- on the boat
export function cat(w) { const m = w.me; m.state = 'cat'; m.stroke = 0; m.thr = m.rpm = .3; m.gear = true; m.hook = false; m.fuel = Math.max(m.fuel, 16200); m.ap = null; m.leg = null; seat(w, 60); }
function seat(w, z) { const m = w.me, b = w.boat, l = [12 - (z - 60) * .03, 0, z]; l[1] = deckAt(b, z) + GEAR; m.p = world(b, l); const fr = frame(b.nose, b.up); m.f = fr.f; m.u = fr.u; m.r = fr.r; m.v = [...b.v]; m.hdg = b.h; m.bank = 0; m.speed = b.speed; m.path = m.gamma = 0; }
function setGroove(w, d) { const b = w.boat, h = b.h - 9 * RAD, m = w.me, o = world(b, [-6, 0, -90]), alt = 23 + d * Math.tan(SLOPE); Object.assign(m, craft([o[0] - Math.sin(h) * d, Math.min(370, alt), o[2] - Math.cos(h) * d], h, 72)); m.state = 'air'; m.gear = m.hook = true; m.thr = m.rpm = .58; m.fuel = 5000; m.path = 0; turn(m, 9 * RAD, 0, 0); }
function onBoat(w, dt) {
  const m = w.me, b = w.boat;
  if (m.state === 'cat') { m.rpm += clamp(m.thr - m.rpm, -.5 * dt, .5 * dt); m.wet = clamp((m.rpm - 1) * 4); seat(w, 60); if (once(w, 'catsay')) say(w, 'Deck', 'Tension. Run it up to burner, then Space for the shot.'); return; }
  if (m.state === 'shot') { m.stroke += dt; const s = m.stroke, z = 60 + .5 * 29 * s * s; seat(w, z); m.v = add(b.v, b.f, 29 * s); m.speed = len(m.v); if (z > 158) { m.state = 'air'; m.v = add(m.v, [0, 3, 0]); turn(m, 9 * RAD, 0, 0); m.free = 0; m.path = 6 * RAD; m.launched = w.t; say(w, 'Deck', 'Good shot. Good hunting.'); } return; }
  if (m.state === 'trap') { m.stroke += dt; const l = m.spot, k = clamp(m.stroke / 2.3), s = m.vin * (m.stroke < 2.3 ? m.stroke - m.stroke * m.stroke / 4.6 : 1.15); const h = b.h - 9 * RAD, l2 = [l[0] + Math.sin(-9 * RAD) * s, 0, l[2] + Math.cos(9 * RAD) * s]; l2[1] = deckAt(b, l2[2]) + GEAR; m.p = world(b, l2); const fr = frame(add([Math.sin(h), b.tilt, Math.cos(h)], [0, (1 - k) * -.02, 0]), b.up); Object.assign(m, fr); m.hdg = h; m.bank = 0; m.speed = b.speed + m.vin * (1 - k); m.v = mul(m.f, m.speed); m.g = 1; m.thr = m.rpm = k > .5 ? .2 : m.rpm; if (m.stroke > 5 && !w.over) finish(w, 'trap'); }
}
function landing(w) {
  const m = w.me, b = w.boat, l = local(b, m.p), low = l[1] - GEAR - deckAt(b, l[2]);
  if (Math.abs(l[0]) > 60 || Math.abs(l[2]) > 260) { m.touched = false; return; }
  if (island(l)) return crash(w, 'You flew into the island.');
  if (!onDeck(l) || low > 0) { if (onDeck(l) && low > -14 && low <= 0) return; if (Math.abs(l[0]) < 30 && Math.abs(l[2]) < 165 && low < -1.5) crash(w, 'Ramp strike.'); return; }
  if (low < -3) return crash(w, l[2] < -120 ? 'Ramp strike. You were low at the back of the boat.' : 'You flew into the side of the ship.');
  const sink = b.v[1] - m.v[1], g = groove(b, m.p, m.v), up = Math.abs(m.bank) / RAD;
  if (!m.touched) {
    if (!m.gear) return crash(w, 'Gear up.'); if (sink > 9) return crash(w, 'You hit the deck too hard. The gear went through the wings.'); if (up > 18) return crash(w, 'A wing hit the deck.'); if (Math.abs(g.side) > 16) return crash(w, 'You landed on the parked aircraft.');
    m.touched = true; ev(w, 'tyres', { sink }); const s = -g.behind, wire = m.hook ? WIRES.findIndex(x => x > s) : -1;
    if (wire >= 0 && s > -75 && Math.abs(wrap(heading(m.v) - g.course)) < .35) { m.state = 'trap'; m.stroke = 0; m.vin = g.close; m.spot = l; m.wire = wire + 1; w.trap = grade(w, wire + 1, g, sink); w.wires.push(w.trap); m.ap = null; ev(w, 'wire'); say(w, 'Paddles', `${w.trap.word}, ${wire + 1} wire.`); return; }
    say(w, 'Paddles', m.hook ? 'Bolter, bolter, bolter! Power!' : 'Hook up! Bolter! Power!', true); w.bolters = (w.bolters || 0) + 1; m.leg = null;
  }
  m.p[1] = b.p[1] + deckAt(b, l[2]) + GEAR; if (m.v[1] < 0) m.v[1] = 0; if (m.f[1] < .03) turn(m, .03 - m.f[1], 0, 0);
}
function grade(w, wire, g, sink) { const e = w.me.groove || { n: 1, hi: 0, side: 0 }, hi = e.hi / Math.max(1, e.n), sd = e.side / Math.max(1, e.n), bad = hi * 2 + sd * .8 + (wire === 3 ? 0 : wire === 1 ? .8 : .4) + Math.max(0, sink - 5) * .3; const [word, points] = bad < .9 ? ['OK', 4] : bad < 1.8 ? ['Fair', 3] : bad < 3.2 ? ['No grade', 2] : ['Ugly pass', 1]; w.me.groove = null; return { wire, word, points, hi, sd, sink }; }
function paddles(w, dt) {
  const m = w.me; if (!m.gear || w.boat.sunk) { m.groove = null; return; }
  const g = groove(w.boat, m.p, m.v); w.groove = g.behind > 0 && g.behind < 9 * NM && Math.abs(g.line) < .35 && Math.abs(wrap(heading(m.v) - g.course)) < .8 ? g : null; if (!w.groove) return;
  const hi = (g.slope - SLOPE) / RAD, sd = (g.line) / RAD;
  if (g.behind < 1400 && g.behind > 60) { const e = m.groove ||= { n: 0, hi: 0, side: 0 }; e.n++; e.hi += Math.min(4, Math.abs(hi)); e.side += Math.min(6, Math.abs(sd)); }
  if (g.behind < 1500 && once(w, 'ball') && !m.ap) say(w, 'Paddles', 'Call the ball.');
  if (g.behind < 1300 && g.behind > 130 && w.t - (w.flags.lso ?? -9) > 2.2 && !m.ap) {
    const sick = hi < -1.3 && g.behind < 500 || hi < -2 && g.behind < 900, t = sick ? 'Wave off! Wave off! Power!' : hi < -.7 ? 'You are low. Power.' : hi > .9 ? 'You are high.' : sd > 1.6 ? 'Come left.' : sd < -1.6 ? 'Right for lineup.' : m.alpha > 15 * RAD ? 'You are slow. Power.' : null;
    if (t) { w.flags.lso = w.t; say(w, 'Paddles', t, sick); }
  }
}
export function crash(w, why) { const m = w.me; if (!m.alive || w.over) return; m.alive = false; fx(w, 'fire', m.p, 60, 2.5); fx(w, 'smoke', m.p, 90, 7); ev(w, 'boom', { p: m.p, big: 1 }); finish(w, 'dead', why); }
function finish(w, end, why = '') { if (w.over) return; w.over = { end, why, t: w.t }; ev(w, 'over', { end, why }); }

// ---- radar: a beam that goes from side to side, and whoever it touches
export const angles = (c, p) => { const d = sub(p, c.p), l = len(d), h = heading(c.f); return { r: l, az: wrap(Math.atan2(d[0], d[2]) - h), el: Math.asin(d[1] / (l || 1)) - Math.asin(clamp(c.f[1], -1, 1)), off: Math.acos(clamp(dot(d, c.f) / (l || 1), -1, 1)) }; };
export const find = (w, id) => id === 0 ? w.me : w.air.find(a => a.id === id);
export const scan = mode => mode === 'rws' ? 65 : mode === 'tws' ? 40 : 10;
function seen(w, a, k = 1) { // can the AWG-9 see it?
  const m = w.me, q = angles(m, a.p); if (q.r > a.T.see * k || Math.abs(q.az) > 66 * RAD || Math.abs(q.el) > 60 * RAD) return null;
  const los = mul(sub(a.p, m.p), 1 / q.r), run = Math.abs(dot(a.v, los)); q.notch = a.p[1] < m.p[1] + 300 && run < 52 && q.r > 9000; return q.notch ? null : q;
}
function radar(w, dt) {
  const R = w.radar, m = w.me; if (R.broken || m.state !== 'air') return;
  const half = scan(R.mode) * RAD, old = R.az;
  if (R.lock != null) {
    const a = find(w, R.lock), q = a?.alive && seen(w, a, 1.1);
    if (q) { R.lost = 0; R.az = q.az; touch(R, w, a); } else if ((R.lost = (R.lost || 0) + dt) > 2.5) { R.lock = null; if (a?.alive) { say(w, 'RIO', 'Lost the lock.'); ev(w, 'drop'); } R.mode = 'tws'; }
  } else {
    R.az += R.dir * dt * (R.mode === 'rws' ? .75 : 1.4); if (R.az > half) { R.az = half; R.dir = -1; } if (R.az < -half) { R.az = -half; R.dir = 1; }
    const lo = Math.min(old, R.az) - .01, hi = Math.max(old, R.az) + .01;
    for (const a of w.air) if (a.alive && a !== w.wing) { const q = seen(w, a, R.mode === 'rws' ? 1.15 : 1); if (q && q.az >= lo && q.az <= hi) touch(R, w, a); }
    // close in, it grabs what is in front of the nose
    if (R.boresight > 0) { R.boresight -= dt; let best = null, bq = 20 * RAD; for (const a of w.air) if (a.alive && a.side !== 'blue') { const q = angles(m, a.p); if (q.r < 18e3 && q.off < bq && seen(w, a)) { best = a; bq = q.off; } } if (best) { touch(R, w, best); lock(w, best.id); R.boresight = 0; } }
  }
  for (const [id, t] of R.tracks) { t.age = w.t - t.t; const a = find(w, id); if (!a?.alive || t.age > (R.mode === 'rws' ? 12 : 7)) { R.tracks.delete(id); if (a?.alive && a.side === 'red' && t.age > 5 && R.sel === id) say(w, 'RIO', 'He faded.'); } else t.at = add(t.p, t.v, t.age); }
  // the Hawkeye sees nearly everything and tells you
  if (w.hawk?.alive && (w.linkAt ?? 0) <= w.t) { w.linkAt = w.t + 6; for (const a of w.air) if (a.alive && a !== w.wing && a !== w.hawk && a.p[1] > 60 && dist(a.p, w.hawk.p) < 420e3 && a.wait <= 0) w.links.set(a.id, { id: a.id, p: [...a.p], v: [...a.v], t: w.t, known: a.known || !a.quiet }); }
  for (const [id, k] of w.links) { const a = find(w, id); if (!a?.alive || w.t - k.t > 20) w.links.delete(id); else k.at = add(k.p, k.v, w.t - k.t); }
  if (R.sel != null && !find(w, R.sel)?.alive) R.sel = null;
  if (R.sel == null && w.t > 2 && w.t - (w.flags.pick ?? -9) > 1) { w.flags.pick = w.t; const L = contacts(w).filter(c => c.side !== 'blue'), best = L.find(c => c.track) || L[0]; if (best) R.sel = best.id; }
  if (w.t - (R.byHand ?? -99) > 45 && w.t - (R.auto ?? -9) > 2) { const a = !w.done && R.sel != null && (R.tracks.get(R.sel) || w.links.get(R.sel)), d = a ? flat(m.p, a.at || a.p) * 1.12 : flat(m.p, w.boat.p); R.auto = w.t; R.range = clamp(RANGES.findIndex(r => r * NM > d) + 5, 0, 9) % 5; if (d > RANGES[4] * NM) R.range = 4; }
  // the camera: a good look tells you what he is
  const s = R.sel != null && find(w, R.sel); if (s && !s.known) { const q = angles(m, s.p); if (q.off < 25 * RAD && q.r < 700 * s.T.size + 4000) { s.look = (s.look || 0) + dt; if (s.look > 1.6) { s.known = true; say(w, 'RIO', s.side === 'white' ? 'On the camera... it\'s an AIRLINER. Do not shoot!' : `On the camera: ${s.T.name}.`, s.side === 'white'); } } }
}
function touch(R, w, a) { const o = R.tracks.get(a.id); if (!o && a.side === 'red' && once(w, 'contact' + (a.group || a.id), 90)) say(w, 'RIO', `Contact, ${call(w, a.p)}.`); R.tracks.set(a.id, { id: a.id, p: [...a.p], v: [...a.v], t: w.t, age: 0, at: [...a.p], n: (o?.n || 0) + 1 }); }
export const call = (w, p) => `${String(deg3(bearing(w.me.p, p))).padStart(3, '0')} for ${Math.round(flat(w.me.p, p) / NM)}, ${p[1] < 900 ? 'low' : `${Math.round(p[1] / FT / 1000)} thousand`}`;
const deg3 = a => { const d = Math.round(a / RAD); return (d % 360 + 360) % 360; };
export function contacts(w) { const out = [], R = w.radar; for (const a of w.air) { if (!a.alive || a === w.wing && 0) continue; const t = R.tracks.get(a.id), k = w.links.get(a.id); if (!t && !k && a.side !== 'blue') continue; const p = (t || k)?.at || a.p; out.push({ id: a.id, a, side: a.side, p, v: a.v, track: !!t, link: !!k, firm: !!t && t.age < 5 && R.mode !== 'rws', known: a.known || !!k && !a.quiet, d: dist(w.me.p, p) }); } return out.sort((a, b) => a.d - b.d); }
export function lock(w, id) { const R = w.radar, a = find(w, id); if (!a || !R.tracks.has(id)) return false; R.lock = id; R.sel = id; R.mode = 'stt'; R.lost = 0; ev(w, 'lock'); a.spiked = w.t; return true; }

// ---- shooting
export function envelope(w, kind = w.me.weapon) { // is the shot good, and why not
  const m = w.me, a = w.radar.sel != null && find(w, w.radar.sel); if (kind === 'gun') return { ok: true };
  if (kind === 'aim9') { const t = heat(w); return { ok: !!t, t, why: t ? '' : 'NO TONE' }; }
  if (!a) return { ok: false, why: 'NO TARGET' };
  const S = SHOTS[kind], q = angles(m, a.p), los = mul(sub(a.p, m.p), 1 / q.r), hot = clamp((dot(a.v, los) * -1 + m.speed) / 700, .25, 1), max = S.max * mix(.35, 1, clamp(m.p[1] / 9000)) * hot, out = { a, r: q.r, max, min: S.min, ok: false };
  if (kind === 'aim7' && w.radar.lock !== a.id) out.why = 'LOCK FIRST'; else if (kind === 'aim54' && w.radar.mode === 'rws') out.why = 'USE TWS'; else if (!(w.radar.tracks.get(a.id)?.age < 5)) out.why = 'NO TRACK'; else if (q.off > 55 * RAD) out.why = 'OFF NOSE'; else if (q.r > max) out.why = 'RANGE'; else if (q.r < S.min) out.why = 'TOO CLOSE'; else out.ok = true;
  return out;
}
function heat(w) { let best = null, bo = 22 * RAD; const m = w.me; for (const a of w.air) if (a.alive && a.side !== 'blue') { const q = angles(m, a.p); if (q.r > 11e3 || q.off > bo) continue; const tail = dot(norm(sub(a.p, m.p)), a.d); if (q.r < mix(4500, 10500, clamp(tail * .5 + .5))) { best = a; bo = w.radar.sel === a.id ? q.off * .5 : q.off; } } return best; }
function shoot(w, from, kind, t, more = {}) { const S = SHOTS[kind]; from.arms && from.arms[kind]--; const v = add(from.v, from.f, 12), s = { id: w.n++, kind, S, p: add(from.p, from.u, -2.5), v, d: norm(v), from: from.id, side: from.side, t: 0, goal: t.id, last: { p: [...t.p], v: [...t.v], t: w.t }, near: 1e9, puff: 0, live: true, ...more }; w.shots.push(s); fx(w, 'puff', s.p, 7, 1.2); ev(w, 'launch', { kind, by: from.id, p: from.p }); return s; }
export function fire(w) { // one press
  const m = w.me; if (w.over || m.state !== 'air' || m.weapon === 'gun') return;
  if (!m.arms[m.weapon]) { say(w, 'RIO', 'That rail is empty.'); return next(w); }
  const e = envelope(w); if (!e.ok) { ev(w, 'nope'); if (once(w, 'nope', 2)) say(w, 'RIO', { 'NO TARGET': 'No target. T to pick one.', 'LOCK FIRST': 'Sparrow needs a lock. Press L.', 'USE TWS': 'I need track while scan for that. Press R.', 'NO TRACK': 'I don\'t have him on our own radar.', 'OFF NOSE': 'Put him on the nose.', RANGE: 'Too far.', 'TOO CLOSE': 'Too close.', 'NO TONE': 'No tone.' }[e.why]); return; }
  const k = m.weapon, t = k === 'aim9' ? e.t : e.a; w.shotsFired++; shoot(w, m, k, t); weigh(m); if (t.side === 'white') w.flags.sinned = w.t;
  say(w, 'RIO', { aim54: 'Fox three!', aim7: 'Fox one! Keep him in the lock.', aim9: 'Fox two!' }[k]);
  if (k === 'aim54') { const n = contacts(w).find(c => c.side === 'red' && c.firm && !w.shots.some(s => s.live && s.goal === c.id && s.side === 'blue')); if (n) w.radar.sel = n.id; } // on to the next one, as the computer did
  if (!m.arms[k]) next(w);
}
export function next(w) { const m = w.me; let i = ORDER.indexOf(m.weapon); do i = (i + 1) % 4; while (ORDER[i] !== 'gun' && !m.arms[ORDER[i]]); m.weapon = ORDER[i]; ev(w, 'click'); }
function guns(w, from, held, dt) {
  if (!held || from.rounds <= 0) return; from.nextGun = (from.nextGun || 0) - dt; if (from.nextGun > 0) return; from.nextGun = .05; from.rounds -= from.me ? 5 : 4; if (from.me && w.t - (w.flags.brrt ?? -1) > .08) { w.flags.brrt = w.t; ev(w, 'gun'); }
  const s = .0035, d = norm(add(add(from.f, from.r, (w.rnd() - .5) * s * 2), from.u, (w.rnd() - .5) * s * 2)); w.shots.push({ bullet: true, p: add(from.p, from.f, 9), v: add(from.v, d, 1030), d, t: 0, from: from.id, side: from.side, live: true });
}
function missiles(w, dt) {
  for (const s of w.shots) {
    if (!s.live) continue; s.t += dt; const was = s.p;
    if (s.bullet) { s.v[1] -= G * dt; s.p = add(s.p, s.v, dt); if (s.t > 1.4 || s.p[1] < 0) { s.live = false; continue; } for (const a of [w.me, ...w.air]) if (a.alive && a.id !== s.from && a.side !== s.side && !(a.me && a.state !== 'air')) { const c = near(was, s.p, a, dt); if (c < (a.T ? a.T.size * .33 : 5.5)) { s.live = false; a.nicks = (a.nicks || 0) + 1; fx(w, 'spark', a.p, 3, .25, a.v); if (a.nicks >= (a.me ? 7 : 2 + (a.T?.size || 19) / 8)) { a.nicks = 0; harm(w, a, s, a.me ? 1 : 9); } } } continue; }
    const S = s.S, t = find(w, s.goal), v = len(s.v); let guide = null;
    if (t?.alive && !s.fooled) {
      const r = dist(s.p, t.p), src = s.from === 0 ? w.me : find(w, s.from);
      if (S.seek === 'data') {
        if (!s.active) { const ok = s.from ? src?.alive : w.radar.tracks.has(t.id) && w.radar.mode !== 'rws'; if (ok) { s.last = { p: [...t.p], v: [...t.v], t: w.t }; guide = t; } else guide = { p: add(s.last.p, s.last.v, w.t - s.last.t), v: s.last.v }; if (dist(s.p, guide.p) < S.active) { if (r < S.active * 1.25 && dot(norm(sub(t.p, s.p)), s.d) > .5) { s.active = true; if (s.from === 0) { say(w, 'RIO', 'Pitbull. It\'s on its own.'); } if (t.me) spike(w, s); t.inbound = s; } else if (dist(s.p, guide.p) < 1500) s.live = false; } } else guide = t;
      } else if (S.seek === 'semi') { const ok = src?.alive && (s.from === 0 ? w.radar.lock === t.id : dot(norm(sub(t.p, src.p)), src.f) > .25); if (ok) { guide = t; s.dark = 0; } else if ((s.dark = (s.dark || 0) + dt) > 3) { s.fooled = true; } else guide = t; if (r < 30e3) { t.inbound = s; if (t.me) spike(w, s); } }
      else { if (dot(norm(sub(t.p, s.p)), s.d) < .35) s.fooled = true; else guide = t; if (S.seek === 'heat' && t.me && r < 5000) spike(w, s); if (r < 6000) t.inbound = s; }
      // chaff, flares and a hard turn at the right moment
      if (guide === t && r < 9000 && t.decoy && w.t - t.decoy.t < .1 && s.tested !== t.decoy.t) { s.tested = t.decoy.t; const los = norm(sub(t.p, s.p)), beam = 1 - Math.abs(dot(los, norm(t.v))), heatseek = S.seek === 'heat', right = heatseek ? t.decoy.k === 'flare' : t.decoy.k === 'chaff'; if (right && w.rnd() < (heatseek ? .3 : .06 + beam * (t.me ? .4 : .24))) { s.fooled = true; if (t.me) say(w, 'RIO', heatseek ? 'It went for the flare!' : 'It went for the chaff!'); } }
    }
    if (guide) {
      let gp = guide.p; const r = dist(s.p, gp); if (S.seek === 'data' && !s.active && r > 22e3) gp = add(gp, [0, Math.min((r - 22e3) * .2, Math.max(0, 25500 - gp[1])), 0]);
      const R = sub(gp, s.p), V = sub(guide.v, s.v), O = mul(cross(R, V), 1 / dot(R, R)); let a = mul(cross(V, O), 4); a[1] += G; a = sub(a, mul(s.d, dot(a, s.d))); const lim = S.turn * G * clamp(v / 600, .15, 1) * clamp(air(s.p[1]) / .25, .3, 1), l = len(a); if (l > lim) a = mul(a, lim / l);
      if (dot(norm(R), s.d) < .9 && s.t < 6 && r > 3000) { const nd = norm(add(s.d, norm(R), dt * 1.2)); s.v = mul(nd, v); } else s.v = add(s.v, a, dt); s.v[1] -= G * dt;
    } else s.v[1] -= G * dt * .4;
    s.d = norm(s.v); const push = s.t > .4 && s.t < S.burn ? S.push : 0; s.v = add(s.v, s.d, (push - S.k * air(s.p[1]) / 1.0 * v * v * 1.0) * dt); s.p = add(s.p, s.v, dt); s.hot = push > 0;
    if ((s.puff -= dt) < 0) { s.puff = s.hot ? .09 : .3; if (s.hot || S.seek === 'heat') fx(w, 'trail', s.p, s.hot ? 5 : 2.5, s.hot ? 9 : 3); }
    if (t?.alive && !s.fooled) { const c = near(was, s.p, t, dt); if (c < s.near) s.near = c; if (c < S.fuse) { s.live = false; fx(w, 'fire', s.p, 14, .7); fx(w, 'smoke', s.p, 14, 3); let pk = S.pk * (s.side === 'red' ? w.lv.pk : 1); if (t.T?.bomber || t.T?.asmile || t.type === 'drone' || t.type === 'liner') pk = Math.min(.96, pk + .12); else if (!t.me) pk -= w.level * .06; if (s.kind === 'sm2') pk = [.62, .5, .4][w.level]; if (w.rnd() < pk) harm(w, t, s, 9); else { ev(w, 'boom', { p: s.p }); if (t.me) say(w, 'RIO', 'That was close!'); else if (s.from === 0) say(w, 'RIO', 'It went off, but he\'s still flying.'); } continue; } }
    if (s.t > S.life || s.p[1] < 0 || s.t > S.burn + 4 && v < 330) { s.live = false; if (s.p[1] < 5) fx(w, 'splash', [s.p[0], 0, s.p[2]], 14, 1.5); if (s.from === 0 && t?.alive) say(w, 'RIO', 'Missed him.'); }
  }
  w.shots = w.shots.filter(s => s.live);
}
function near(a, b, t, dt) { const p0 = sub(add(t.p, t.v, -dt), a), p1 = sub(t.p, b), d = sub(p1, p0), l = dot(d, d), k = l ? clamp(-dot(p0, d) / l) : 0; return len(add(p0, d, k)); }
function spike(w, s) { if (!s.told) { s.told = true; w.speedup = 1; say(w, 'RIO', `Missile! ${clock(w, s.p)} Break and chaff!`, true); ev(w, 'missile'); } }
export function clock(w, p) { const q = angles(w.me, p); let h = Math.round(q.az / (30 * RAD)); h = (h + 12) % 12 || 12; return `${h} o'clock.`; }
function harm(w, a, s, n) {
  if (!a.alive) return; const by = s.from === 0 ? 'you' : s.from === w.wing?.id ? 'wing' : s.side;
  if (a.me) { if (w.flags.safe) return; a.hp -= n > 1 ? (w.level === 0 ? 1 : w.rnd() < .5 ? 1 : 2) : 1; ev(w, 'hit'); fx(w, 'fire', a.p, 10, .5, a.v); if (a.hp <= 0) return crash(w, 'You were shot down.'); a.engines = 1; if (w.rnd() < .4) { w.radar.broken = true; w.radar.tracks.clear(); w.radar.lock = null; } say(w, 'RIO', w.radar.broken ? 'We\'re hit! One engine out, and I\'ve lost the radar.' : 'We\'re hit! One engine is out.', true); return; }
  a.hp -= n; if (a.hp > 0) return; a.alive = false; a.dead = w.t; fx(w, 'fire', a.p, a.T.size * 1.1, 1.6, mul(a.v, .6)); fx(w, 'smoke', a.p, a.T.size * 1.6, 12, mul(a.v, .15)); w.trails.push({ p: [...a.p], v: [...a.v], t: 0, size: a.T.size * .35 }); ev(w, 'boom', { p: a.p, big: 1 });
  if (a.side === 'blue') { w.lost.push(a.type); say(w, a === w.wing ? 'RIO' : 'Strike', a === w.wing ? 'Two is down. I saw a chute.' : a === w.hawk ? 'The Hawkeye is gone. We are on our own eyes now.' : `We lost an ${a.T.name}.`, true); }
  else { w.kills.push({ type: a.type, by, shot: s.bullet ? 'gun' : s.kind }); if (a.side === 'white') { w.flags.sinned = w.flags.sinned ?? w.t; w.flags.liner = by; say(w, 'Strike', 'That was an airliner. Cease fire. Come home.', true); } else if (by === 'you') { w.flags.shotRed = w.t; say(w, 'RIO', a.T.asmile ? 'Splash one missile!' : ['Splash one!', 'Good kill! Good kill!', 'He\'s coming apart. Splash!'][w.kills.length % 3]); } else if (by === 'wing') say(w, 'Two', `Splash one ${a.T.name.split(' ')[1] || ''}.`.replace(' .', '.')); }
}
export function decoy(w, k) { const m = w.me, n = k === 'chaff' ? 'chaff' : 'flares'; if (m.state !== 'air' || m[n] <= 0) return; m[n]--; m.decoy = { k, t: w.t }; fx(w, k, add(m.p, m.u, -4), k === 'flare' ? 3 : 9, k === 'flare' ? 3 : 2.5, mul(m.v, .3)); ev(w, k); }

// ---- everybody else: they fly by pointing, no quicker than their wings allow
function steer(w, a, to, speed, g, dt) {
  const V = Math.max(60, a.s), lo = a.T.asmile ? 6 : 70 + Math.max(0, landAt(w.theatre, a.p[0] + a.v[0] * 8, a.p[2] + a.v[2] * 8)); if (a.p[1] < lo + 250 && !a.T.asmile && to[1] < .05) to = norm([to[0], clamp((lo + 120 - a.p[1]) / 400, 0, .5), to[2]]);
  let c = clamp(dot(a.d, to), -1, 1), ang = Math.acos(c), perp = sub(to, mul(a.d, c)); if (len(perp) < 1e-4) perp = c > 0 ? [0, 0, 0] : [a.d[2], 0, -a.d[0]];
  const st = Math.min(ang, g * G / V * dt), nd = norm(add(mul(a.d, Math.cos(st)), norm(perp), Math.sin(st))), acc = mul(sub(nd, a.d), V / dt); a.d = nd;
  const up = norm(add([acc[0], acc[1] + G, acc[2]], a.u, 14)); const fr = frame(a.d, up); a.f = fr.f; a.r = fr.r; a.u = fr.u;
  const drag = st / dt * V / G > 3 ? 5 : 0; a.s += clamp(speed - a.s, -9 * dt, (a.T.asmile ? 45 : 7) * dt) - drag * dt * (a.s > 170 ? 1 : 0); a.v = mul(a.d, a.s); a.p = add(a.p, a.v, dt); a.hdg = heading(a.d);
}
const toward = (a, p, alt) => { const d = flat(a.p, p); return aim(bearing(a.p, p), clamp((alt - a.p[1]) / Math.max(1500, Math.min(d, 9000)), -.35, .35)); };
function brains(w, dt) {
  const m = w.me, foes = side => side === 'red' ? [...(m.alive && m.state === 'air' ? [m] : []), ...w.air.filter(a => a.alive && a.side === 'blue')] : w.air.filter(a => a.alive && a.side === 'red' && a.wait <= 0);
  for (const a of w.air) {
    if (!a.alive) continue; if (a.wait > 0) { a.wait -= dt; continue; } a.wait = 0; if (a.gone) continue; a.cool -= dt;
    const T = a.T; if (a.inbound && !(a.inbound.live && a.inbound.goal === a.id && !a.inbound.fooled)) a.inbound = null;
    if (a.task === 'orbit') { steer(w, a, aim(a.hdg + .35, clamp((7300 - a.p[1]) / 5000, -.1, .1)), T.cruise, 1.2, dt); continue; }
    if (T.asmile) { asm(w, a, dt); continue; }
    if (a.task === 'liner') { steer(w, a, toward(a, a.to, a.home[1]), T.cruise, 1.2, dt); if (flat(a.p, a.to) < 4000) a.gone = true; continue; }
    // run from a missile: put it on the beam, go down, throw things out
    if (a.inbound && dist(a.p, a.inbound.p) < (T.arms ? 14e3 : 9e3)) {
      a.wise ??= w.rnd() < (a.side === 'red' ? w.lv.jink : .8) * (T.bomber ? .45 : 1); if (a.wise) { const b = bearing(a.p, a.inbound.p), s = wrap(a.hdg - b) > 0 ? 1 : -1; steer(w, a, aim(b + s * 1.6, a.p[1] > 1500 ? -.35 : 0), T.vmax, T.g, dt); if (a.chaff > 0 && w.t - (a.decoy?.t ?? -9) > 1.1) { a.chaff--; a.decoy = { k: a.inbound.S.seek === 'heat' ? 'flare' : 'chaff', t: w.t }; fx(w, a.decoy.k, a.p, a.decoy.k === 'flare' ? 3 : 8, 2.5, mul(a.v, .3)); } continue; }
    }
    if (a.task === 'raid' && T.bomber) { bomber(w, a, dt); continue; }
    if (a.task === 'snoop') { const b = w.boat, to = a.home2 || (dist(a.p, b.p) < 24e3 ? a.home2 = polar(b, [(deg3(a.hdg) + 40) % 360, 160]) : b.p); steer(w, a, toward(a, to, a.home[1]), T.cruise, 1.6, dt); continue; }
    if (a.task === 'drone') { steer(w, a, toward(a, a.to || w.boat.p, a.home[1]), T.cruise, 1.5, dt); if (flat(a.p, a.to || w.boat.p) < 6000) a.gone = true; continue; }
    if (a.task === 'strike') { if (!a.back && flat(a.p, a.to) < 5000) { a.back = true; w.flags.bombs = (w.flags.bombs || 0) + 1; if (once(w, 'bombs')) { say(w, 'Strike', 'Bombs away. Target is burning. Going home.'); } fx(w, 'fire', [a.p[0], landAt(w.theatre, a.p[0], a.p[2]), a.p[2]], 60, 3); fx(w, 'smoke', [a.p[0], landAt(w.theatre, a.p[0], a.p[2]), a.p[2]], 120, 60); } const to = a.back ? w.boat.p : a.to; steer(w, a, toward(a, to, a.home[1]), T.cruise, 2, dt); if (a.back && flat(a.p, to) < 9000) a.gone = true; continue; }
    fighter(w, a, foes(a.side), dt);
  }
}
function bomber(w, a, dt) {
  const T = a.T, b = w.boat, d = flat(a.p, b.p);
  if (a.asm > 0 && d < T.launch && !b.sunk && Math.abs(wrap(bearing(a.p, b.p) - a.hdg)) < .3 && a.cool < 0) { a.asm--; a.cool = 4; const s = unit(w, T.asm, add(a.p, a.u, -6), a.hdg, { task: 'ram', known: true, wait: 0 }); s.s = a.s; w.launched = (w.launched || 0) + 1; if (once(w, 'vampire', 20)) say(w, 'Strike', `Vampire, vampire! ${T.asm === 'kelt' ? 'Kelt' : 'Kitchen'} inbound, ${String(deg3(bearing(b.p, a.p))).padStart(3, '0')} from the boat.`, true); if (a.asm <= 0) a.home2 = a.home; }
  if (!T.asm && d < 30e3) a.home2 = a.home;
  if (a.home2) { steer(w, a, toward(a, a.home2, a.home[1]), T.vmax * .9, 1.8, dt); if (flat(a.p, a.home2) < 8000 || flat(a.p, b.p) > 190e3) a.gone = true; } else steer(w, a, toward(a, b.p, a.home[1]), d < T.launch * 1.6 ? T.vmax * .85 : T.cruise, 1.8, dt);
}
function asm(w, a, dt) {
  const b = w.boat, d = dist(a.p, b.p), high = a.type === 'kitchen'; if (b.sunk) { a.alive = false; return; }
  a.life = (a.life || 0) + dt; steer(w, a, d < (high ? 40e3 : 12e3) ? norm(sub([b.p[0], 14, b.p[2]], a.p)) : toward(a, b.p, high ? 20000 : 5000), a.T.vmax, 6, dt);
  if ((a.puff = (a.puff || 0) - dt) < 0) { a.puff = .2; fx(w, 'trail', a.p, 6, 5); }
  if (d < 32e3 && !a.sam) { a.sam = true; const s = { id: 'cg', side: 'blue', p: [w.escort.p[0], 18, w.escort.p[2]], v: [0, 80, 0], f: [0, 1, 0], u: [0, 0, 1] }; shoot(w, s, 'sm2', a); if (once(w, 'sam', 15)) say(w, 'Strike', 'Birds away from the cruiser.'); }
  if (d < 2200 && !a.ciws) { a.ciws = true; ev(w, 'ciws', { p: b.p }); if (w.rnd() < [.45, .35, .25][w.level]) { harm(w, a, { from: -1, side: 'blue' }, 9); return; } }
  if (d < 70 || a.p[1] < 6 && d < 400) { a.alive = false; b.hits++; fx(w, 'fire', world(b, [8, 30, 20 - b.hits * 40]), 60, 4); ev(w, 'boom', { p: b.p, big: 1 }); w.fires = b.hits; if (b.hits >= 3) { b.sunk = true; say(w, 'Strike', 'We are abandoning ship. Repeat, abandoning ship.', true); } else say(w, 'Strike', `The boat is hit! ${b.hits === 1 ? 'Still taking aircraft.' : 'One more and we lose her.'}`, true); }
}
function fighter(w, a, foes, dt) {
  const T = a.T, m = w.me, red = a.side === 'red', wing = a === w.wing, skill = red ? w.lv : LEVELS[1];
  a.think -= dt; if (a.think < 0) {
    a.think = .5 + w.rnd() * .5; let best = null, bs = 1e9;
    const hold = wing && a.task === 'form' && !(a.angry > w.t);
    for (const f of foes) { if (f.T?.asmile && !wing) continue; if (f.gone || wing && f.quiet && !f.known) continue; const r = dist(a.p, f.p), off = Math.acos(clamp(dot(norm(sub(f.p, a.p)), a.d), -1, 1)); const eye = r < 14e3 || r < T.eyes * (red ? skill.eye : 1) && off < 1.1 || a.spiked && w.t - a.spiked < 12 && f.me; if (!eye) continue; if (a.calm && !w.flags.shotRed && !w.flags.redShot && r > a.calm * NM) continue; let s = r; if (f.type === 'e2') s *= 1.3; if (f.type === 'a6') s *= .7; if (wing && a.order === f.id) s = -1; else if (wing && a.task === 'cover' && f.goal !== 0 && r > 40e3) continue; if (wing && w.shots.some(q => q.from === 0 && q.goal === f.id && !q.bullet)) s += 5e4; if (!wing && red && w.air.some(o => o !== a && o.goal === f.id && o.side === 'red' && o.alive)) s += 9e3; if (s < bs) { bs = s; best = f; } }
    a.goal = hold ? null : best ? best.id : null; if (red && best && once(w, 'red' + a.id)) a.seen = w.t;
  }
  const t = a.goal != null ? find(w, a.goal) : null;
  if (red && (a.fuel = (a.fuel ?? 900) - dt * (t ? 1 : .4)) < 0 || red && !t && a.dry) { steer(w, a, toward(a, a.home, a.home[1]), T.cruise * 1.2, 2, dt); if (flat(a.p, a.home) < 9000) a.gone = true; return; }
  if (!t || !t.alive) {
    if (wing) { form(w, a, dt); return; }
    const lead = a.task === 'escort' && w.air.find(o => o.alive && !o.gone && o.side === a.side && (o.T.bomber || o.task === 'strike') && !o.home2); let to = lead ? add(add(lead.p, lead.d, 14e3), lead.r, a.id % 2 ? 4000 : -4000) : a.to || (a.task === 'guns' ? m.p : w.boat.p); if (!lead && a.to && flat(a.p, a.to) < 9000) { a.turned = !a.turned; const k = a.to; a.to = a.home; a.home = k; to = a.to; }
    steer(w, a, toward(a, to, a.home[1]), lead ? lead.s * (dist(a.p, to) > 6000 ? 1.3 : 1) : T.cruise, 2, dt); return;
  }
  const r = dist(a.p, t.p), los = norm(sub(t.p, a.p)), off = Math.acos(clamp(dot(los, a.d), -1, 1)), arms = a.arms, on = w.shots.filter(s => s.from === a.id && !s.bullet && s.goal === t.id).length;
  // a shot at long range, then keep the nose on until it gets there
  const free = !(a.calm && !w.flags.shotRed && !w.flags.redShot) || r < 9 * NM && (w.flags.redShot = w.t);
  if (a.cool < 0 && free) for (const k in arms) { const S = SHOTS[k]; if (arms[k] <= 0 || S.seek !== 'heat' && on) continue; const tail = dot(los, norm(t.v || t.d)), hot = clamp(1 - (tail + 1) * .32, .35, 1), max = S.max * hot * (S.seek === 'heat' ? mix(.45, 1, clamp(tail * .5 + .5)) / hot : mix(.4, .85, clamp(a.p[1] / 9000))); if (r < max && r > S.min && off < (S.seek === 'heat' ? .3 : .6)) { shoot(w, a, k, t); a.cool = S.seek === 'heat' ? 6 + skill.lag * 3 : 14 + skill.lag * 5; if (wing) say(w, 'Two', k === 'aim54' ? 'Fox three.' : k === 'aim7' ? 'Fox one.' : 'Fox two.'); break; } }
  if (red && !Object.values(arms).some(n => n > 0) && (a.rounds <= 0 || !T.gun)) a.dry = true;
  if (red && a.dry) { a.goal = null; return steer(w, a, toward(a, a.home, a.home[1]), T.vmax * .8, T.g * .7, dt); }
  if (r > 9000) { const crank = on && !wing ? .5 : 0, d = toward(a, t.p, clamp(t.p[1] + 600, 1500, 12000)); steer(w, a, aim(heading(d) + crank * (a.id % 2 ? 1 : -1), Math.asin(d[1])), T.vmax * .72, 3.5, dt); return; }
  // close in: point ahead of him, and do not hit him or the ground
  const tt = clamp(r / 1050, 0, 2.2); let goal = add(t.p, sub(t.v, a.v), tt * (off < .4 ? 1 : .2)); a.wob = (a.wob ?? w.rnd() * 9) + dt; goal = add(goal, [Math.sin(a.wob * 1.3), Math.cos(a.wob * 1.1), Math.sin(a.wob * .9)], r * .02 * skill.lag + 2);
  let d = norm(sub(goal, a.p)); if (r < 260) d = norm(add(d, a.u, 1.5)); const behind = Math.acos(clamp(dot(mul(los, -1), t.f || t.d), -1, 1)) < .5 && r < 3500; if (behind) d = norm(add(d, a.r, Math.sin(a.wob * .8) * 2.2));
  const g = T.g * (red ? [.62, .8, .95][w.level] : .85); steer(w, a, d, off > 1 ? Math.max(170, T.vmax * .45) : clamp(len(t.v) + (r - 500) * .05, 150, T.vmax * .8), g, dt);
  guns(w, a, T.gun && r < 850 && Math.acos(clamp(dot(norm(sub(goal, a.p)), a.d), -1, 1)) < .035 && off < .3, dt);
}
function form(w, a, dt) { const m = w.me; if (m.state !== 'air') { steer(w, a, aim(a.hdg + .2, clamp((1500 - a.p[1]) / 5000, -.1, .1)), 200, 1.5, dt); return; } const spot = add(add(m.p, m.r[1] < .5 ? [Math.cos(m.hdg), 0, -Math.sin(m.hdg)] : m.r, 70), m.f, -45), d = dist(a.p, spot), goal = add(spot, m.v, clamp(d / 300, .8, 6)); goal[1] = Math.max(90, goal[1]); steer(w, a, norm(sub(goal, a.p)), clamp(m.speed + clamp(dot(sub(spot, a.p), m.f) * .06, -40, 200), 110, 560), 6, dt); }
export function order(w, what) { const a = w.wing; if (!a?.alive) return say(w, 'RIO', 'Nobody there to answer.'); a.think = 0; a.order = null; a.angry = 0; if (what === 'attack') { const s = w.radar.sel; if (s == null) return say(w, 'Two', 'Two has no target.'); a.task = 'free'; a.order = s; say(w, 'Two', 'Two is in on yours.'); } if (what === 'free') { a.task = 'free'; say(w, 'Two', 'Two, engaging.'); } if (what === 'cover') { a.task = 'cover'; say(w, 'Two', 'Two has your six.'); } if (what === 'form') { a.task = 'form'; say(w, 'Two', 'Two, coming back.'); } }

// ---- keys that are pressed once
export function act(w, k) {
  const m = w.me, R = w.radar; if (w.over) return; const fly = m.state === 'air';
  if (k === 'fire') { if (m.state === 'cat') { if (m.rpm > 1.02) { m.state = 'shot'; m.stroke = 0; ev(w, 'cat'); } else { m.thr = 1.25; say(w, 'Deck', 'Full burner first.'); } return; } return fire(w); }
  if (k === 'weapon') return next(w);
  if (k === 'target') { const L = contacts(w).filter(c => c.side !== 'blue'), i = L.findIndex(c => c.id === R.sel); if (R.lock != null) { R.lock = null; R.mode = 'tws'; } R.sel = L.length ? L[(i + 1) % L.length].id : null; return ev(w, 'click'); }
  if (k === 'lock') { if (R.lock != null) { R.lock = null; R.mode = 'tws'; return ev(w, 'drop'); } if (R.sel != null && lock(w, R.sel)) return say(w, 'RIO', 'Locked.'); R.boresight = 3; return say(w, 'RIO', 'Looking off the nose.'); }
  if (k === 'mode') { R.lock = null; R.mode = R.mode === 'tws' ? 'rws' : 'tws'; return ev(w, 'click'); }
  if (k === 'out' || k === 'in') R.byHand = w.t; if (k === 'out') { R.range = Math.min(4, R.range + 1); return ev(w, 'click'); } if (k === 'in') { R.range = Math.max(0, R.range - 1); return ev(w, 'click'); }
  if (k === 'gear' && fly) { if (!m.gear && m.speed > 150) return say(w, 'RIO', 'Too fast for the gear. Below 290 knots.'); m.gear = !m.gear; ev(w, 'gear'); return; }
  if (k === 'hook' && fly) { m.hook = !m.hook; return ev(w, 'click'); }
  if (k === 'chaff') return decoy(w, 'chaff'); if (k === 'flare') return decoy(w, 'flare');
  if (k === 'auto' && fly) { m.ap = m.ap ? null : 'steer'; m.auto = m.thr; m.leg = null; ev(w, 'click'); return say(w, 'RIO', m.ap ? 'Autopilot on.' : 'Your jet.'); }
  if (k === 'home' && fly) { if (!w.assist) { w.steerHome = true; return say(w, 'Strike', `Mother is ${call(w, w.boat.p).replace(/, low/, '')}.`); } m.ap = m.ap === 'home' ? null : 'home'; m.leg = null; m.auto = m.thr; ev(w, 'click'); return say(w, 'RIO', m.ap ? 'Coupled to the boat. It will fly us down.' : 'Your jet.'); }
  if (k === 'apc' && fly) { m.apc = !m.apc; m.auto = m.thr; ev(w, 'click'); return say(w, 'RIO', m.apc ? 'Auto throttle on.' : 'Auto throttle off.'); }
  if (k === 'eject' && fly) { m.alive = false; fx(w, 'puff', m.p, 6, 2); ev(w, 'eject'); finish(w, 'eject', 'Both of you got out. The helicopter is on its way.'); }
}
export const steerTo = w => { const R = w.radar, m = w.me; if (w.steerHome || w.done) return w.boat.p; const t = R.sel != null && (R.tracks.get(R.sel) || w.links.get(R.sel)); if (t) return t.at || t.p; return w.steer || w.boat.p; };

export function step(w, inp = {}, dt = DT) {
  const m = w.me; w.t += dt; sail(w.boat, dt); w.escort.p = add(w.escort.p, w.boat.v, dt);
  if (m.alive && !w.over || m.state === 'trap') {
    if (inp.thr) { m.thr = clamp(m.thr + inp.thr * dt * .5, 0, 1.25); m.auto = m.thr; }
    if (m.state !== 'air') onBoat(w, dt);
    else {
      let s = { pitch: inp.pitch || 0, roll: inp.roll || 0, yaw: inp.yaw || 0, brake: inp.brake };
      if (m.ap && (Math.abs(s.pitch) > .3 || Math.abs(s.roll) > .3)) { m.ap = null; say(w, 'RIO', 'Your jet.'); }
      if (m.ap === 'home' && !w.boat.sunk) { const g = recover(w.boat, m, m); if (m.leg !== 'final') g.path = Math.max(g.path, clear(w)); if (g.gear !== m.gear && m.speed < 150) { m.gear = g.gear; ev(w, 'gear'); } m.hook = g.hook; s = pilot(m, g, dt); if (inp.thr) m.ap = null; }
      else if (m.ap && w.spec.goal === 'ident' && !w.done && R3(w)?.type === 'bear' && dist(m.p, R3(w).p) < 14e3) s = join(m, R3(w), dt, inp);
      else if (m.ap) { const to = steerTo(w), d = flat(m.p, to), sel = R3(w); const alt = to === w.boat.p ? 6000 : sel ? clamp(sel.p[1], 1500, 10500) : 7600; s = pilot(m, { h: bearing(m.p, to), path: Math.max(clamp((alt - m.p[1]) / 5000, -.14, .2), clear(w)), speed: inp.thr ? null : null, bank: 45 * RAD }, dt); }
      else if (m.apc && m.gear) { const e = m.alpha - 11.6 * RAD; m.auto = clamp((m.auto ?? m.thr) + e * 1.4 * dt, .1, 1); m.thr = clamp(m.auto + e * 2.2, .1, 1); }
      fly(m, s, dt); guns(w, m, inp.fire && m.weapon === 'gun', dt); paddles(w, dt); landing(w);
      const gnd = landAt(w.theatre, m.p[0], m.p[2]); if (m.state === 'air' && m.p[1] < gnd + 2) { fx(w, 'splash', m.p, 40, 2); crash(w, gnd > 1 ? 'You flew into the ground.' : 'You flew into the sea.'); }
      if (m.p[1] - gnd < 160 && m.v[1] < -25 && !m.gear && once(w, 'pull', 3)) { say(w, 'RIO', 'Altitude! Pull up!', true); ev(w, 'warn'); }
      if (m.fuel < 3500 && once(w, 'bingo')) say(w, 'RIO', 'Bingo fuel. Time to go home.', true); if (m.fuel <= 0 && once(w, 'flame')) say(w, 'RIO', 'That was the last of the fuel.', true);
      radar(w, dt); threats(w);
    }
  }
  brains(w, dt); missiles(w, dt);
  for (const f of w.fx) { f.t += dt; f.p = add(f.p, f.v, dt); if (f.k !== 'spark') f.v = mul(f.v, 1 - dt * 1.5); if (f.k === 'flare') f.v[1] -= 6 * dt; } if (w.fx.length > 700) w.fx.splice(0, w.fx.length - 700); w.fx = w.fx.filter(f => f.t < f.life);
  for (const t of w.trails) { t.t += dt; t.v = mul(t.v, 1 - dt * .12); t.v[1] -= G * dt; t.p = add(t.p, t.v, dt); if ((t.puff = (t.puff || 0) - dt) < 0) { t.puff = .12; fx(w, 'soot', t.p, t.size, 7); fx(w, 'fire', t.p, t.size, .3); } if (t.p[1] < 0) { t.t = 99; fx(w, 'splash', [t.p[0], 0, t.p[2]], 40, 2.5); } } w.trails = w.trails.filter(t => t.t < 45);
  if (!w.over) judge(w, dt);
  return w.events;
}
const clear = w => { const m = w.me; let hi = 0; for (const t of [0, 5, 12, 20]) hi = Math.max(hi, landAt(w.theatre, m.p[0] + m.v[0] * t, m.p[2] + m.v[2] * t)); return hi > 1 ? clamp((hi + 450 - m.p[1]) / 1500, -.2, .3) : -1; };
function join(m, a, dt, inp) { // slide in beside him, on the left
  const spot = add(add(a.p, a.r, -170), a.f, -40), d = sub(spot, m.p), ahead = dot(d, a.f), side = dot(d, a.r), far = Math.max(600, len(d));
  const s = pilot(m, { h: a.hdg + clamp(side / 1800, -.9, .9), path: clamp(d[1] / Math.max(1200, far), -.2, .2), speed: clamp(a.s + clamp(ahead * .03, -45, 110), 120, 330), bank: 45 * RAD }, dt); return s;
}
const R3 = w => w.radar.sel != null && !w.done ? find(w, w.radar.sel) : null;
function threats(w) { const m = w.me; m.warn = []; for (const a of w.air) if (a.alive && a.side === 'red' && a.T.arms && a.wait <= 0 && !a.gone) { const r = dist(a.p, m.p); if (r > a.T.eyes) continue; const on = a.goal === 0 && dot(norm(sub(m.p, a.p)), a.d) > .5; if (on && once(w, 'spike' + a.id, 60)) { say(w, 'RIO', `Spike, ${a.T.name.split(' ')[1]}, ${clock(w, a.p)}`); ev(w, 'spike'); } m.warn.push({ id: a.id, az: angles(m, a.p).az, r, on }); } for (const s of w.shots) if (!s.bullet && s.goal === 0 && s.side === 'red' && (s.told)) m.warn.push({ id: s.id, az: angles(m, s.p).az, r: dist(s.p, m.p), shot: true }); }

// ---- did it work?
function judge(w) {
  const S = w.spec, reds = w.air.filter(a => a.side === 'red' && a.alive && !a.gone), m = w.me; if (w.boat.sunk && w.done && w.t - w.doneAt > 15 && m.state === 'air') return finish(w, 'divert', 'There was nothing left to land on. You put her down ashore.'); if (w.done) return;
  const good = (text) => { w.done = 'good'; w.doneAt = w.t; say(w, 'Strike', text + ' Come home.'); ev(w, 'good'); }, bad = text => { w.done = 'bad'; w.doneAt = w.t; say(w, 'Strike', text, true); };
  if (w.flags.liner && w.flags.liner !== 'red') return bad('You are to return at once.'); if (w.boat.sunk) return bad('All aircraft, divert to the beach.');
  if (S.goal === 'land') return;
  if (S.goal === 'ident') { const a = w.air.find(x => x.type === 'bear'); if (!a.alive) return bad('We are not at war! What have you done?'); const r = dist(m.p, a.p); if (a.known && r < 450 && m.state === 'air') { w.pose = (w.pose || 0) + 1 / 60; if (once(w, 'pose')) say(w, 'RIO', 'There he is. Hold it here, I\'m taking pictures.'); } if (w.pose > 15) return good('Good pictures. The tail gunner waved.'); if (a.gone || dist(a.p, w.boat.p) < 25e3 && !w.pose && once(w, 'late')) say(w, 'Strike', 'He is over the boat and you are not with him.'); if (w.t > 1500) return bad('He went home without you. Return.'); return; }
  if (S.goal === 'strike') { const n = w.air.filter(a => a.task === 'strike'), up = n.filter(a => a.alive); if (!up.length) return bad('The strike is lost. Return.'); if (up.every(a => a.back) && up.every(a => a.gone || dist(a.p, w.boat.p) < 60e3 || !reds.some(r => dist(r.p, a.p) < 90e3))) return up.length * 2 >= n.length ? good(`Strike is clear, ${up.length} of ${n.length}.`) : bad('Too many did not come back. Return.'); return; }
  if (!reds.length && !w.air.some(a => a.wait > 0)) { if (S.goal === 'drones') { const k = w.kills.length; return k >= 4 ? good(`${k} of ${w.total}. That is what it was built for.`) : bad(`Only ${k} of ${w.total}. Return.`); } if (w.kills.length === 0) return good('They turned around. The sky is clear.'); return good('The sky is clear.'); }
}
export function report(w) { const mine = w.kills.filter(k => k.by === 'you' && !TYPES[k.type].asmile && TYPES[k.type].side === 'red'), end = w.over?.end, goal = w.spec.goal === 'land' ? end === 'trap' : w.done === 'good'; return { end, why: w.over?.why, goal, kills: mine.length, types: mine.map(k => TYPES[k.type].name), missiles: w.kills.filter(k => k.by === 'you' && TYPES[k.type].asmile).length, wing: w.kills.filter(k => k.by === 'wing').length, shots: w.shotsFired, hits: w.boat.hits, lost: w.lost, trap: w.trap, bolters: w.bolters || 0, time: w.t, pass: goal && end !== 'dead' && !w.boat.sunk }; }
