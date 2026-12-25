// Everything, side by side: node test/run.mjs. One part alone: node test/run.mjs sortie badgers
import { spawn } from 'node:child_process';
import os from 'node:os';
import assert from 'node:assert/strict';
import { craft, fly, pilot } from '../src/flight.js';
import { world3, step, act, order, contacts, lock, find, DT } from '../src/sim.js';
import { groove } from '../src/boat.js';
import { NM, KT, RAD, len, dice, dist } from '../src/vec.js';
import { sortie, SORTIES, scramble, report } from './fly.mjs';
const [, , part, arg] = process.argv, S0 = { pitch: 0, roll: 0, yaw: 0 }, run = (c, s, t) => { for (let i = 0; i < t * 60; i++) fly(c, s, DT); return c; };
const quiet = SORTIES.find(s => s.id === 'quals');
const PARTS = {
  flight() {
    const top = (h, v) => { const c = craft([0, h, 0], 0, v); c.thr = 1.25; return run(c, S0, 240); }, lo = top(150, 250), hi = top(11000, 280); assert(lo.mach > 1 && lo.mach < 1.3); assert(hi.mach > 1.4 && hi.mach < 2.4); assert(Math.abs(hi.p[1] - 11000) < 60, 'holds its height');
    const t = craft([0, 3000, 0], 0, 230); t.thr = 1.25; run(t, { ...S0, roll: 1 }, .75); const h = t.hdg; run(t, { ...S0, pitch: 1 }, 5); assert(t.g > 5 && t.g < 7.6, 'pulls'); assert((t.hdg - h) / RAD > 40, 'turns right'); assert(t.sweep > 20 && lo.sweep > 60, 'the wings move');
    const s = craft([0, 3000, 0], 0, 150); s.thr = 0; run(s, { ...S0, pitch: 1 }, 20); assert(s.stall && s.p[1] < 4200, 'stalls'); s.thr = 1.25; run(s, { ...S0, pitch: -.6 }, 5); run(s, S0, 10); assert(!s.stall && s.p[1] > 500, 'and comes back'); assert(len(s.f) - 1 < 1e-9);
    console.log(`flight: Mach ${lo.mach.toFixed(2)} on the deck, ${hi.mach.toFixed(2)} at 36,000 ft`);
  },
  rules() {
    const w = world3(SORTIES.find(s => s.id === 'badgers')); act(w, 'fire'); assert.equal(w.me.state, 'cat', 'no shot without burner'); for (let i = 0; i < 240; i++) step(w); act(w, 'fire'); assert.equal(w.me.state, 'shot'); for (let i = 0; i < 600; i++) step(w); assert.equal(w.me.state, 'air'); assert(w.me.p[1] > 40, 'climbs off the bow'); assert.equal(act(w, 'gear'), undefined); assert.equal(w.me.gear, false);
    const line = world3(SORTIES.find(s => s.id === 'line'), { airborne: true, load: 'cap' }); act(line, 'auto'); for (let i = 0; i < 300 * 60 && !line.radar.tracks.size; i++) step(line); assert(line.radar.tracks.size, 'the radar finds them'); act(line, 'weapon'); assert.equal(line.me.weapon, 'aim7'); const n = line.me.arms.aim7; act(line, 'fire'); assert.equal(line.me.arms.aim7, n, 'a Sparrow wants a lock'); assert(lock(line, line.radar.sel)); assert.equal(line.radar.mode, 'stt'); order(line, 'free'); assert.equal(line.wing.task, 'free');
    const same = [1, 1].map(() => { const q = sortie(SORTIES.find(s => s.id === 'badgers'), { seed: 7, max: 500 }); return JSON.stringify([q.me.p, q.kills]); }); assert.equal(same[0], same[1], 'same seed, same war');
    const sea = world3({ ...quiet, start: { alt: 600, kt: 350 } }); sea.me.path = 0; for (let i = 0; i < 1200 && !sea.over; i++) step(sea, { pitch: -1 }); assert.equal(sea.over.end, 'dead'); const up = world3({ ...quiet, start: { groove: 1 } }); up.me.gear = up.me.hook = false; for (let i = 0; i < 60 * 60 && !up.over; i++) { up.me.ap = null; const g = groove(up.boat, up.me.p, up.me.v); up.me.path = -.05 - (g.slope - 3.5 * RAD) * 2; up.me.thr = .5; step(up); } assert.equal(up.over?.end, 'dead', 'no wheels, no landing');
    console.log('rules: catapult, radar, locks, orders, seeds, wrecks');
  },
  boat() { let n = 0, longest = 0; const words = {}; for (let a = +arg || 0; a < 360; a += 60) for (const r of [3e3, 9e3, 30e3]) for (const h of [0, 2, 4]) for (const alt of [400, 5000]) { const w = world3({ ...quiet, boatHeading: 40 }); Object.assign(w.me, craft([Math.sin(a * RAD) * r, alt, Math.cos(a * RAD) * r], h, 200), { state: 'air', leg: null }); act(w, 'home'); while (!w.over && w.t < 900) { step(w); w.events.length = w.fx.length = 0; } assert.equal(w.over?.end, 'trap', `from ${a} at ${r}, heading ${h}, ${alt} m: ${w.over?.why}`); n++; longest = Math.max(longest, w.t); words[w.trap.word] = (words[w.trap.word] || 0) + 1; } console.log(`boat from ${arg}: ${n} automatic landings, the longest ${Math.round(longest)} s`, words); },
  sortie() { const N = 4, spec = arg === 'scramble' ? null : SORTIES.find(s => s.id === arg), out = []; for (const level of [0, 1, 2]) { let pass = 0, kills = 0, dead = 0; for (let i = 0; i < N; i++) { const w = sortie(spec || scramble(dice(i * 7 + 1)), { level, seed: i * 31 + 5, airborne: i % 2 === 0 }), r = report(w); assert(w.over, 'it has to end'); assert(w.me.p.every(Number.isFinite)); pass += r.pass; kills += r.kills; dead += r.end === 'dead'; } out.push(`${pass}/${N} passed, ${(kills / N).toFixed(1)} kills, ${dead} lost`); if (level === 0) assert(pass >= N / 2, `${arg} is too hard for a rookie`); } console.log(arg.padEnd(9), out.join(' | ')); },
};
if (part) PARTS[part](); else {
  const jobs = [['flight'], ['rules'], ...[0, 30].map(a => ['boat', a]), ...[...SORTIES.map(s => s.id), 'scramble'].map(s => ['sortie', s])]; let bad = 0;
  const one = async () => { while (jobs.length) { const j = jobs.shift(); await new Promise(ok => { const p = spawn(process.execPath, [new URL(import.meta.url).pathname, ...j.map(String)]); let o = ''; p.stdout.on('data', d => o += d); p.stderr.on('data', d => o += d); p.on('close', c => { process.stdout.write(o); if (c) { bad++; console.log('FAILED', ...j); } ok(); }); }); } };
  await Promise.all(Array.from({ length: Math.max(2, Math.min(6, os.cpus().length - 2)) }, one)); console.log(bad ? `${bad} failed` : 'all good'); process.exitCode = bad ? 1 : 0;
}
