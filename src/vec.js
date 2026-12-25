// Three numbers at a time. x is east, y is up, z is north; metres and seconds.
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = a => Math.hypot(a[0], a[1], a[2]);
export const norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
export const clamp = (v, lo = 0, hi = 1) => v < lo ? lo : v > hi ? hi : v;
export const mix = (a, b, t) => a + (b - a) * t;
export const wrap = a => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
export const heading = d => Math.atan2(d[0], d[2]);
export const bearing = (from, to) => Math.atan2(to[0] - from[0], to[2] - from[2]);
export const aim = (h, g = 0) => [Math.sin(h) * Math.cos(g), Math.sin(g), Math.cos(h) * Math.cos(g)];
// a frame of axes from a forward and a rough up
export function frame(f, up) { f = norm(f); const r = norm(cross(up, f)); return { f, r, u: cross(f, r) }; }
export const NM = 1852, KT = .5144, FT = .3048, RAD = Math.PI / 180, G = 9.81;
export const deg = a => { const d = Math.round(a / RAD) % 360; return d < 0 ? d + 360 : d; };
export function dice(seed) { let s = seed >>> 0; return () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
