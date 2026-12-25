// A software renderer, 480 by 300: a depth buffer, flat polygons, a sky, a sea, and few colours.
import { sub, dot, norm, clamp, mix, dice, frame, add, dist, RAD } from './vec.js';
import { landAt, noise, shore } from './land.js';
import { model } from './models.js';
export const W = 480, H = 300, FULL = 324;
export const px = new Uint32Array(W * FULL); const zb = new Float32Array(W * H);
export const rgb = (r, g, b) => 0xff000000 | b << 16 | g << 8 | r;
const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], Q = BAY.map(b => Uint8Array.from({ length: 256 }, (_, v) => { const s = 255 / 18, q = Math.floor(v / s + (b + .5) / 16); return Math.min(255, Math.round(Math.min(18, q) * s)); }));
export function crush(buf, x0 = 0, y0 = 0, x1 = W, y1 = H, w = W) { for (let y = y0; y < y1; y++) for (let x = x0, i = y * w + x0; x < x1; x++, i++) { const c = buf[i], t = Q[(y & 3) << 2 | x & 3]; buf[i] = c & 0xff000000 | t[c >> 16 & 255] << 16 | t[c >> 8 & 255] << 8 | t[c & 255]; } }

const SKIES = {
  dusk: { sky: [[236, 186, 164], [222, 152, 146], [140, 122, 156], [70, 98, 152], [44, 74, 132], [24, 48, 98]], cloud: [[244, 160, 150], [48, 66, 116]], sea: [[16, 40, 76], [38, 76, 112]], haze: [150, 140, 160], sun: [-70, 4], sunc: [255, 220, 170], amb: .5, dif: .6, tint: [1.02, .95, .95], panel: .92, much: .55 },
  day: { sky: [[196, 216, 228], [150, 190, 220], [96, 150, 208], [62, 118, 190], [44, 94, 170], [28, 66, 138]], cloud: [[240, 244, 246], [186, 206, 224]], sea: [[16, 58, 104], [38, 92, 138]], haze: [168, 194, 212], sun: [-120, 48], sunc: [255, 250, 226], amb: .5, dif: .62, tint: [1, 1, 1], panel: 1, much: .42 },
  dawn: { sky: [[250, 222, 176], [230, 188, 172], [172, 172, 186], [112, 144, 172], [74, 108, 146], [42, 68, 108]], cloud: [[250, 200, 170], [120, 128, 150]], sea: [[34, 58, 74], [72, 100, 110]], haze: [186, 180, 176], sun: [95, 6], sunc: [255, 236, 190], amb: .5, dif: .56, tint: [1, .98, .94], panel: .95, much: .62 },
  night: { sky: [[44, 54, 86], [28, 36, 68], [16, 22, 48], [10, 14, 34], [7, 9, 24], [4, 5, 16]], cloud: [[40, 48, 78], [12, 16, 36]], sea: [[5, 9, 20], [14, 24, 42]], haze: [32, 40, 66], sun: [40, 34], sunc: [226, 230, 236], amb: .2, dif: .24, tint: [.8, .9, 1.15], panel: .42, much: .3, stars: 700 },
};
const SW = 1024, SH = 192, sky = new Uint32Array(SW * SH), SEA = 256, sea = new Uint8Array(SEA * SEA); let now, name = '', hz = 0;
{ const f = (x, y, n) => { const p = SEA / n, i = Math.floor(x / p), j = Math.floor(y / p), u = x / p - i, v = y / p - j, h = (a, b) => noise((a % n) + .001 + n * 7, (b % n) + .001 + n * 3), s = t => t * t * (3 - 2 * t); return mix(mix(h(i, j), h(i + 1, j), s(u)), mix(h(i, j + 1), h(i + 1, j + 1), s(u)), s(v)); }; for (let y = 0; y < SEA; y++) for (let x = 0; x < SEA; x++) sea[y * SEA + x] = clamp((f(x, y, 16) * .35 + f(x, y, 64) * .4 + f(x, y, 128) * .35 - .28) * 1.75) * 255; }
const round = (m, n, y) => { const x = m * n, i = Math.floor(x), j = Math.floor(y), s = t => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), h = (a, b) => noise(a % n + n * 40, b); return mix(mix(h(i, j), h(i + 1, j), u), mix(h(i, j + 1), h(i + 1, j + 1), u), v); };
export function setSky(k) {
  if (k === name) return; name = k; now = SKIES[k]; const r = dice(9);
  const at = t => { const n = now.sky.length - 1, i = Math.min(n - 1, Math.floor(t * n)), u = t * n - i; return [0, 1, 2].map(c => mix(now.sky[i][c], now.sky[i + 1][c], u)); };
  for (let y = 0; y < SH; y++) { const e = y / SH, base = at(Math.min(1, e * 1.15)); for (let x = 0; x < SW; x++) { const m = x / SW, lay = 46 * e * (1 - e * .35); let n = round(m, 26, lay * .7 + 5) * .6 + round(m, 88, lay * 2.4) * .4; n = clamp((n - (1 - now.much) * .9) * 4) * clamp(e * 9) * clamp((1.05 - e) * 2.2); const c = now.cloud[round(m, 18, lay * 1.7 + 90) > .5 ? 0 : 1], o = base.map((v, i) => mix(v, c[i], n * .62)); sky[y * SW + x] = rgb(o[0], o[1], o[2]); } }
  for (let i = 0; i < (now.stars || 0); i++) { const v = 90 + r() * 160; sky[Math.floor(10 + r() * r() * (SH - 11)) * SW + Math.floor(r() * SW)] = rgb(v, v, v); }
  const [a, e] = now.sun.map(d => d * RAD); now.dir = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]; hz = rgb(...now.haze);
}
export const skyNow = () => now;

export function view(o = {}) { return { x0: 0, y0: 0, x1: W, y1: H, cx: W / 2, cy: H / 2, foc: 300, ...o }; }
let C, V; // the camera and the window being drawn
export function begin(cam, v) {
  C = cam; V = v; const { f, r, u, p } = cam, h = Math.max(1.5, p[1]), [s0, s1] = now.sea, hzc = now.haze, g = now.dir, vis = name === 'night' ? 26e3 : 46e3, gl = Math.hypot(g[0], g[2]) || 1;
  for (let y = v.y0; y < v.y1; y++) {
    const b = (v.cy - y) / v.foc; let a = (v.x0 - v.cx) / v.foc; const st = 1 / v.foc; let dx = f[0] + r[0] * a + u[0] * b, dy = f[1] + r[1] * a + u[1] * b, dz = f[2] + r[2] * a + u[2] * b; const ix = r[0] * st, iy = r[1] * st, iz = r[2] * st;
    for (let x = v.x0, i = y * W + v.x0; x < v.x1; x++, i++, dx += ix, dy += iy, dz += iz) {
      zb[i] = 0;
      if (dy > -.0012) { const l = Math.sqrt(dx * dx + dy * dy + dz * dz), e = Math.sqrt(Math.max(0, dy / l)) * SH | 0, z = (Math.atan2(dx, dz) * (SW / 6.283185) + SW) & SW - 1; px[i] = sky[(e >= SH ? SH - 1 : e) * SW + z]; }
      else {
        const t = -h / dy, foot = t * t / (h * v.foc) * .55, sh = foot < 1 ? 0 : 32 - Math.clz32(foot), wx = p[0] + dx * t, wz = p[2] + dz * t, q = 1 / (1.6 * (1 << sh));
        const n = sea[(Math.floor(wz * q) & 255) * SEA + (Math.floor(wx * q) & 255)] / 255, k = Math.min(1, t / vis), fade = k * k * .35 + k * .6, m = n * (1 - k * .7) + k * .3;
        let R = s0[0] + (s1[0] - s0[0]) * m, G = s0[1] + (s1[1] - s0[1]) * m, B = s0[2] + (s1[2] - s0[2]) * m; const dl = Math.sqrt(dx * dx + dz * dz), gd = (dx * g[0] + dz * g[2]) / (dl * gl); if (gd > .96 && n > .62) { const s = (gd - .96) * 22 * (n - .5); R += now.sunc[0] * s; G += now.sunc[1] * s; B += now.sunc[2] * s; }
        R += (hzc[0] - R) * fade; G += (hzc[1] - G) * fade; B += (hzc[2] - B) * fade; px[i] = 0xff000000 | (B > 255 ? 255 : B) << 16 | (G > 255 ? 255 : G) << 8 | (R > 255 ? 255 : R);
      }
    }
  }
  const s = project(add(p, now.dir, 1e5)); if (s) { const R = Math.max(3, v.foc * (name === 'night' ? .02 : .026)); disc(s.x, s.y, R * 2.4, now.sunc, .28, 0); disc(s.x, s.y, R, now.sunc, 1, 0); }
}
export function project(p) { const d = sub(p, C.p), z = dot(d, C.f); if (z < .5) return null; return { x: V.cx + V.foc * dot(d, C.r) / z, y: V.cy - V.foc * dot(d, C.u) / z, z }; }
export function disc(x, y, r, c, alpha = 1, iz = 0, hollow = 0) { const x0 = Math.max(V.x0, Math.floor(x - r)), x1 = Math.min(V.x1 - 1, Math.ceil(x + r)), y0 = Math.max(V.y0, Math.floor(y - r)), y1 = Math.min(V.y1 - 1, Math.ceil(y + r)), k = rgb(...c), al = alpha * 16; for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const d = ((i - x) ** 2 + (j - y) ** 2) / (r * r || 1); if (d > 1 && r > .7 || d < hollow) continue; const q = j * W + i; if (iz && zb[q] > iz) continue; if (BAY[(j & 3) << 2 | i & 3] < al * (1.25 - d * .6)) px[q] = k; } }

// polygons
const sx = new Float64Array(24), sy = new Float64Array(24), sz = new Float64Array(24); let tmp = new Float64Array(3000);
function fill(n, col, bias, holes) {
  let top = 1e9, bot = -1e9; for (let i = 0; i < n; i++) { if (sy[i] < top) top = sy[i]; if (sy[i] > bot) bot = sy[i]; }
  const y0 = Math.max(V.y0, Math.ceil(top - .5)), y1 = Math.min(V.y1 - 1, Math.floor(bot - .5)); 
  for (let y = y0; y <= y1; y++) {
    const yc = y + .5; let xa = 1e9, xb = -1e9, za = 0, zc = 0;
    for (let i = 0, j = n - 1; i < n; j = i++) { const a = sy[i], b = sy[j]; if (a <= yc === b <= yc) continue; const t = (yc - a) / (b - a), x = sx[i] + (sx[j] - sx[i]) * t, z = sz[i] + (sz[j] - sz[i]) * t; if (x < xa) { xa = x; za = z; } if (x > xb) { xb = x; zc = z; } }
    if (xb < xa) continue; const l = Math.max(V.x0, Math.ceil(xa - .5)), r = Math.min(V.x1 - 1, Math.floor(xb - .5)), dz = xb > xa ? (zc - za) / (xb - xa) : 0; let z = (za + dz * (l + .5 - xa)) * bias; const step = dz * bias;
    for (let i = y * W + l, e = y * W + r, k = l; i <= e; i++, k++, z += step) if (z > zb[i]) { if (holes && (k + y & 1)) continue; zb[i] = z; px[i] = col; }
  }
}
const NEAR = .35, poly = []; for (let i = 0; i < 24; i++) poly.push([0, 0, 0]);
export function draw(mesh, at, ax, { scale = 1, far = 0, glow = 0, skip } = {}) {
  const d = sub(at, C.p), z = dot(d, C.f), R = mesh.size * scale; if (z < -R) return 0; const x = dot(d, C.r), y = dot(d, C.u), l = Math.max(NEAR, z);
  if (z > R && (V.cx + V.foc * (x + R) / (z - R * (x + R > 0 ? 1 : -1) * .0) < V.x0 - 40 && x + R < 0 || Math.abs(x) - R > z * (W / V.foc) * 1.4 || Math.abs(y) - R > z * (H / V.foc) * 1.6)) return 0;
  const pix = R / l * V.foc; if (pix < 1.2) { if (far) { const s = project(at); if (s && s.x >= V.x0 && s.x < V.x1 - 1 && s.y >= V.y0 && s.y < V.y1) { const q = (s.y | 0) * W + (s.x | 0); if (zb[q] < 1 / z) px[q] = rgb(...far); } } return pix; }
  const n = mesh.v.length; if (tmp.length < n) tmp = new Float64Array(n * 2); const [r0, u0, f0] = [ax.r, ax.u, ax.f], m = [C.r, C.u, C.f].map(c => [dot(c, r0) * scale, dot(c, u0) * scale, dot(c, f0) * scale]);
  for (let i = 0; i < n; i += 3) { const a = mesh.v[i], b = mesh.v[i + 1], c = mesh.v[i + 2]; tmp[i] = x + m[0][0] * a + m[0][1] * b + m[0][2] * c; tmp[i + 1] = y + m[1][0] * a + m[1][1] * b + m[1][2] * c; tmp[i + 2] = z + m[2][0] * a + m[2][1] * b + m[2][2] * c; }
  const g = [dot(now.dir, C.r), dot(now.dir, C.u), dot(now.dir, C.f)], up = [C.r[1], C.u[1], C.f[1]], hk = clamp(1 - Math.exp(-Math.max(0, z) / 42e3)), hc = now.haze, T = now.tint;
  for (const F of mesh.faces) {
    const I = F.i, a = I[0] * 3, b = I[1] * 3, c = I[2] * 3; let nx = (tmp[b + 1] - tmp[a + 1]) * (tmp[c + 2] - tmp[a + 2]) - (tmp[b + 2] - tmp[a + 2]) * (tmp[c + 1] - tmp[a + 1]), ny = (tmp[b + 2] - tmp[a + 2]) * (tmp[c] - tmp[a]) - (tmp[b] - tmp[a]) * (tmp[c + 2] - tmp[a + 2]), nz = (tmp[b] - tmp[a]) * (tmp[c + 1] - tmp[a + 1]) - (tmp[b + 1] - tmp[a + 1]) * (tmp[c] - tmp[a]);
    const nl = Math.hypot(nx, ny, nz) || 1; if (nx * tmp[a] + ny * tmp[a + 1] + nz * tmp[a + 2] > 0) { nx = -nx; ny = -ny; nz = -nz; } nx /= nl; ny /= nl; nz /= nl;
    let k = now.amb * (.8 + .3 * (nx * up[0] + ny * up[1] + nz * up[2])) + now.dif * Math.max(0, nx * g[0] + ny * g[1] + nz * g[2]), col = F.c; if (F.glow) { if (glow > 0) { col = glow > .4 ? [255, 236, 200] : [240, 130, 60]; k = 1.05; } else { col = [48, 44, 46]; } }
    const tn = F.glow && glow > 0 ? [1, 1, 1] : T; let cr = col[0] * k * tn[0], cg = col[1] * k * tn[1], cb = col[2] * k * tn[2]; cr += (hc[0] - cr) * hk; cg += (hc[1] - cg) * hk; cb += (hc[2] - cb) * hk;
    // cut at the glass
    let cnt = 0, P = I.length; for (let i = 0; i < P; i++) { const p = I[i] * 3, q = I[(i + 1) % P] * 3, z0 = tmp[p + 2], z1 = tmp[q + 2]; if (z0 >= NEAR) { const w = poly[cnt++]; w[0] = tmp[p]; w[1] = tmp[p + 1]; w[2] = z0; } if (z0 >= NEAR !== z1 >= NEAR) { const t = (NEAR - z0) / (z1 - z0), w = poly[cnt++]; w[0] = tmp[p] + (tmp[q] - tmp[p]) * t; w[1] = tmp[p + 1] + (tmp[q + 1] - tmp[p + 1]) * t; w[2] = NEAR; } }
    if (cnt < 3) continue; for (let i = 0; i < cnt; i++) { const iz = 1 / poly[i][2]; sx[i] = V.cx + V.foc * poly[i][0] * iz; sy[i] = V.cy - V.foc * poly[i][1] * iz; sz[i] = iz; }
    fill(cnt, rgb(Math.min(255, cr), Math.min(255, cg), Math.min(255, cb)), F.bias || 1, F.mesh);
  }
  return pix;
}
// a coast, in squares of three kilometres
const lands = {};
function country(k) {
  if (lands[k]) return lands[k]; const c = shore(k), S = 3000, out = []; if (!c) return lands[k] = out; const n = 46, deep = 26, m = [], P = (i, j) => c.west ? [c.at + c.rough - j * S, i * S] : [i * S, c.at + c.rough - j * S];
  for (let j = 0; j <= deep; j++) { m[j] = []; for (let i = -n; i <= n; i++) { const [x, z] = P(i, j); m[j][i + n] = [x, landAt(k, x, z), z]; } }
  const paint = h => k === 'sidra' ? (h < 14 ? [206, 184, 138] : h < 60 ? [184, 152, 106] : [160, 126, 88]) : k === 'cape' ? (h < 40 ? [86, 92, 84] : h < 230 ? [104, 104, 100] : h < 420 ? [150, 154, 160] : [222, 226, 232]) : (h < 8 ? [190, 176, 134] : h < 16 ? [84, 112, 66] : [66, 94, 56]);
  for (let j = 0; j < deep; j++) for (let i = 0; i < n * 2; i++) { const a = m[j][i], b = m[j][i + 1], d = m[j + 1][i], e = m[j + 1][i + 1]; for (const T of [[a, b, e], [a, e, d]]) { const hi = Math.max(T[0][1], T[1][1], T[2][1]); if (hi <= 0) continue; const f = { v: [], faces: [{ i: [0, 1, 2], c: paint((T[0][1] + T[1][1] + T[2][1]) / 3 * .6 + hi * .4) }], size: S * 1.5 }, o = T[0]; for (const t of T) f.v.push(t[0] - o[0], t[1] - o[1], t[2] - o[2]); out.push({ f, o }); } }
  return lands[k] = out;
}
const FLAT = { r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, 1] };
export function land(k) { for (const t of country(k)) { const d = sub(t.o, C.p); if (dot(d, C.f) > -5000 && d[0] * d[0] + d[2] * d[2] < 1.3e10) draw(t.f, t.o, FLAT); } }

const SMOKE = { trail: [232, 232, 230], smoke: [92, 88, 90], soot: [44, 42, 46], puff: [214, 214, 214], chaff: [226, 230, 236], splash: [226, 236, 242] };
export function puffs(list) { for (const f of list) { const s = project(f.p); if (!s || s.z > 60e3) continue; const a = f.t / f.life; if (f.k === 'spark') { disc(s.x, s.y, Math.max(1, 3 * V.foc / s.z), [255, 240, 160], 1, 1 / s.z); continue; } if (f.k === 'flare') { disc(s.x, s.y, Math.max(1.5, 5 * V.foc / s.z), [255, 246, 200], 1, 1 / s.z); continue; } if (f.k === 'fire') { const r = f.size * (.4 + a * .7) * V.foc / s.z; disc(s.x, s.y, Math.max(1, r), [226, 84, 24], 1 - a * .8, 1 / s.z); disc(s.x, s.y, r * .7, [255, 178, 60], 1 - a, 1 / s.z); disc(s.x, s.y, r * .4, [255, 246, 200], 1.1 - a * 1.4, 1 / s.z); continue; } const r = f.size * (.5 + a * 1.3) * V.foc / s.z; if (s.z < f.size * 1.5) continue; disc(s.x, s.y, Math.max(.6, r), SMOKE[f.k] || SMOKE.puff, (1 - a) * (f.k === 'trail' ? .6 : .75), 1 / s.z); } }

const axes = h => ({ f: [Math.sin(h), 0, Math.cos(h)], r: [Math.cos(h), 0, -Math.sin(h)], u: [0, 1, 0] });
const PARK = [[31, 24, -80], [31, 46, -86], [30, -84, -70], [30, -104, -100], [-29, -86, 60]];
export function world(w, { hideMe = false, inside = false } = {}) {
  land(w.theatre); const b = w.boat, m = w.me, A = frame(b.nose, b.up), base = [b.p[0], b.heave, b.p[2]];
  if (dist(C.p, b.p) < 70e3) {
    if (b.sunk) { b.list = Math.min(1, (b.list || 0) + .0006); base[1] -= b.list * 26; } const wk = { v: [-14, .3, -160, 14, .3, -160, 60, .3, -1500, -60, .3, -1500, -15, .3, 150, 0, .3, 170, 15, .3, 150, 26, .3, -160, -26, .3, -160], faces: [{ i: [0, 1, 2, 3], c: [150, 176, 190], mesh: true }, { i: [4, 5, 6, 7, 8], c: [190, 206, 214], mesh: true }], size: 1500 }; if (!b.sunk) draw(wk, [b.p[0], 0, b.p[2]], axes(b.h)); draw(model('boat'), base, A, { far: [60, 64, 72] }); draw(model('cruiser'), w.escort.p, axes(b.h), { far: [60, 64, 72] });
    if (dist(C.p, b.p) < 5000) for (const [x, z, h] of PARK) { const q = add(add(add(base, A.r, x), A.f, z), A.u, 22.6), c = Math.cos(h * RAD), s = Math.sin(h * RAD); draw(model('f14', 68, { gear: true }), q, { f: add([0, 0, 0].map((_, i) => A.f[i] * c), A.r, s), u: A.u, r: add([0, 0, 0].map((_, i) => A.r[i] * c), A.f, -s) }); }
  }
  for (const a of w.air) if (a.alive && a.wait <= 0 && !a.gone) { const dark = name === 'night' ? [70, 80, 110] : [40, 42, 50], k = a.type === 'f14' ? Math.round(clamp(20 + (a.s - 190) * .3, 20, 68) / 4) * 4 : 0, near = dist(C.p, a.p) < a.T.size * 1400; draw(model(a.T.model, k), a.p, a, { far: near && dark, glow: a.s > a.T.cruise * 1.15 || a.T.asmile ? 1 : .2 }); }
  for (const s of w.shots) { if (s.bullet) { const p = project(s.p); if (p && p.x >= V.x0 && p.x < V.x1 && p.y >= V.y0 && p.y < V.y1 - 1) { px[(p.y | 0) * W + (p.x | 0)] = 0xff80f0ff; px[(p.y + 1 | 0) * W + (p.x | 0)] = 0xff40a0ff; } continue; } draw(model('shot'), s.p, frame(s.d, [0, 1, .01]), { far: [250, 250, 240], glow: s.hot ? 1 : 0 }); if (s.hot) { const p = project(s.p); if (p) disc(p.x, p.y, clamp(2.4 * V.foc / p.z, 1, 7), [255, 236, 170], 1, 0); } }
  if (!hideMe && m.alive) draw(model('f14', Math.round(m.sweep / 4) * 4, { gear: m.gear, hook: m.hook, inside }), m.p, m, { glow: m.wet > .05 ? 1 : m.rpm > .5 ? .2 : 0 });
  puffs(w.fx); if (w.fires) for (let i = 0; i < w.fires; i++) for (let j = 0; j < 7; j++) { const t = (w.t * .3 + j / 7) % 1, p = add(add(base, A.f, 40 - i * 60), [t * -60, 24 + t * 130, t * 30]), s = project(p); if (s) disc(s.x, s.y, (8 + t * 30) * V.foc / s.z, t < .12 ? [255, 150, 50] : [40, 38, 42], .8 * (1 - t), 1 / s.z); }
}
