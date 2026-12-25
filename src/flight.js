// The Tomcat: fifty thousand pounds of thrust, wings that move, and a lot of drag when you turn.
import { add, sub, mul, dot, cross, len, norm, clamp, mix, wrap, heading, G, RAD } from './vec.js';

export const MASS = 25500, FUEL = 16200, GEAR = 2.6;
const S = 80;
export const air = h => 1.225 * Math.exp(-Math.max(0, h) / 9000);
export const mach1 = h => Math.max(295, 340.3 - .0041 * h);

export function craft(p, h, speed) {
  const f = [Math.sin(h), 0, Math.cos(h)];
  return { p: [...p], v: mul(f, speed), f, u: [0, 1, 0], r: [f[2], 0, -f[0]], thr: .75, rpm: .75, fuel: FUEL, gear: false, hook: false, brake: 0, sweep: 20, alpha: 0, beta: 0, g: 1, path: 0, gamma: 0, mach: 0, engines: 2, rate: [0, 0, 0], stall: false, load: 0, bank: 0, hdg: h, speed, wet: 0, free: 0, q: 0 };
}

export function turn(c, pitch, roll, yaw) {
  let f = add(add(c.f, c.u, pitch), c.r, yaw), u = add(c.u, c.r, roll);
  c.f = norm(f); c.r = norm(cross(u, c.f)); c.u = cross(c.f, c.r);
}

// stick: pitch (+ is nose up), roll (+ is right), yaw, brake. A hand off the stick keeps the flight path.
export function fly(c, stick, dt) {
  const V = Math.max(1, len(c.v)), rho = air(c.p[1]), q = .5 * rho * V * V, dir = mul(c.v, 1 / V);
  c.mach = V / mach1(c.p[1]);
  const alpha = Math.atan2(-dot(c.v, c.u), dot(c.v, c.f)), beta = Math.atan2(dot(c.v, c.r), Math.max(1, dot(c.v, c.f)));
  c.alpha = alpha; c.beta = beta; c.gamma = Math.asin(clamp(dir[1], -1, 1));
  c.sweep = mix(c.sweep, c.gear ? 20 : clamp(20 + (c.mach - .45) * 100, 20, 68), 1 - Math.exp(-dt * 1.2));
  const back = (c.sweep - 20) / 48, flaps = c.gear ? .28 : 0;

  // thrust
  c.rpm += clamp(c.thr - c.rpm, -.35 * dt, .3 * dt);
  const dry = Math.min(1, c.rpm), wet = clamp((c.rpm - 1) * 4), on = c.fuel > 0 ? c.engines / 2 : 0;
  const thrust = on * (4000 + 112000 * dry * dry + 88000 * wet) * Math.pow(rho / 1.225, .72) * (1 + .1 * c.mach * c.mach);
  c.fuel = Math.max(0, c.fuel - on * (1.1 * dry * dry + .25 + 11 * wet) * Math.pow(rho / 1.225, .7) * 2.9 * dt);

  // lift and drag
  const slope = mix(4.6, 3.1, back), top = 21 * RAD;
  let cl = slope * (Math.abs(alpha) < top ? alpha : Math.sign(alpha) * Math.max(.3 * top, top - (Math.abs(alpha) - top) * 1.4)) + flaps;
  const rise = clamp((c.mach - .88) / .2), wave = .014 * rise * rise * (3 - 2 * rise) * (c.mach > 1.1 ? Math.max(.7, 1.1 - c.mach * .08) : 1);
  c.brake = mix(c.brake, stick.brake ? 1 : 0, 1 - Math.exp(-dt * 4));
  const cd = .0165 + wave + cl * cl * mix(.085, .16, back) + (c.gear ? .028 : 0) + .045 * c.brake + c.load * .0004 + Math.max(0, Math.abs(alpha) - top) * 1.2;
  const m = MASS + (c.fuel - FUEL * .5) * .4536;
  let L = q * S * cl; const lim = 7.6 * G * m; L = clamp(L, -lim * .4, lim);
  const up = norm(sub(c.u, mul(dir, dot(c.u, dir))));
  let a = add(mul(up, L / m), dir, -q * S * cd / m); a = add(a, c.f, thrust / m); a = add(a, c.r, -q * S * 1.1 * beta / m);
  c.g = dot(a, c.u) / G; a[1] -= G;
  c.v = add(c.v, a, dt); c.p = add(c.p, c.v, dt);

  // turning
  const g2 = Math.asin(clamp(c.v[1] / Math.max(1, len(c.v)), -1, 1)), bend = Math.abs(c.bank) < 1 ? (g2 - c.gamma) / dt : 0;
  const hold = clamp(q / 3200), bank = Math.atan2(-c.r[1], c.u[1]), cb = Math.cos(bank);
  let p;
  if (Math.abs(stick.pitch) > .02) {
    p = stick.pitch > 0 ? stick.pitch * Math.min(.36, 7.5 * G / V) : stick.pitch * Math.min(.22, 3 * G / V); c.path = c.gamma; c.free = .35;
    if (stick.pitch > 0) p *= clamp((19 * RAD - alpha) / (6 * RAD));
    if (stick.pitch < 0) p *= clamp((alpha + 7 * RAD) / (4 * RAD));
  } else {
    if (c.free > 0) { c.free -= dt; c.path = c.gamma; }
    const lean = Math.abs(bank) < 72 * RAD ? Math.sin(bank) ** 2 / Math.max(.3, cb) * G / V : 0;
    p = Math.abs(bank) < 78 * RAD ? lean + clamp((c.path - c.gamma) * 2 - bend * 1.6, -.14, .14) * (cb > .2 ? 1 : 0) : 0;
    if (p > 0) p *= clamp((16 * RAD - alpha) / (4 * RAD));
  }
  p *= hold;
  if (alpha > 20 * RAD) p -= (alpha - 20 * RAD) * 1.6;
  c.stall = alpha > 19 * RAD || hold < .55 && c.p[1] > 40;
  const sharp = 1 - Math.exp(-dt * 7);
  c.rate[0] += (p - c.rate[0]) * sharp;
  c.rate[1] += (stick.roll * mix(2.3, 1.7, back) * hold - c.rate[1]) * (1 - Math.exp(-dt * 6));
  c.rate[2] += (beta * 1.8 * hold + stick.yaw * .1 * hold - c.rate[2]) * sharp;
  turn(c, c.rate[0] * dt, c.rate[1] * dt, c.rate[2] * dt);
  c.bank = bank; c.hdg = heading(c.f); c.speed = V; c.wet = on ? wet : 0; c.q = q;
}

// The hand of the autopilot: a heading, a flight path and a speed.
export function pilot(c, want, dt) {
  const err = wrap(want.h - heading(c.v)), most = want.bank ?? 50 * RAD, lean = clamp(err * (want.k ?? 1.6), -most, most);
  c.path = want.path; c.free = 0;
  if (want.speed != null) { const e = want.speed - c.speed; c.auto = clamp((c.auto ?? c.thr) + e * .01 * dt, .1, want.dry ? 1 : 1.25); c.thr = clamp(c.auto + e * .035, .05, want.dry ? 1 : 1.25); }
  return { pitch: 0, roll: clamp(wrap(lean - c.bank) * 1.8 - c.rate[1] * .25, -1, 1), yaw: 0, brake: want.speed != null && c.speed - want.speed > 25 };
}
