// The coast. North of Norway it is mountains with snow, in the Gulf of Sidra a brown line.
import { clamp } from './vec.js';
const h2 = (x, z) => { let n = Math.imul(x, 374761393) + Math.imul(z, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
const sm = t => t * t * (3 - 2 * t);
export function noise(x, z) { const i = Math.floor(x), j = Math.floor(z), u = sm(x - i), v = sm(z - j); return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v; }
const coast = { cape: { at: -48e3, rough: 26e3, high: 1100 }, sidra: { at: -62e3, rough: 16e3, high: 130 }, oceana: { at: -46e3, rough: 12e3, high: 30, west: true } };
export function landAt(k, x, z) { const c = coast[k]; if (!c) return 0; if (c.west) [x, z] = [z, x]; if (z > c.at + c.rough) return 0; const line = c.at + (noise(x / 21e3, 3.7) - .5) * c.rough + (noise(x / 6e3, 9.1) - .5) * c.rough * .45, inl = line - z; if (inl <= 0) return 0; const n = noise(x / 7e3, z / 7e3) * .7 + noise(x / 2.6e3, z / 2.6e3) * .3; return 3 + clamp(inl / 9e3) * c.high * n * n * 1.6 + n * 8; }
export const shore = k => coast[k];
