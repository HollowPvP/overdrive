// Foundry District: procedural battlefield geometry, colliders, destructible props, ambience.
import * as THREE from 'three';
import { G, rng, rand, clamp } from './ctx.js';
import { Kit } from './kit.js';
import { uber, floorMaterial } from './materials.js';
import { RigType, Part } from './rig.js';
import { T } from './particles.js';
import { updateVents } from './shipyard.js';
import { MAPS } from './maps.js';
import { KINDS } from './props.js';
import { Sea } from './sea.js';
import { Ruins } from './destruct.js';
import { Ocean } from './ocean.js';
import { ARENA } from './mapkit.js';
export { ARENA };
const TAU = Math.PI * 2;
let MATS = null;
export class World {
  constructor(tex, kind = 'foundry') {
    this.kind = kind; this.root = new THREE.Group(); G.scene.add(this.root); this.vents = []; this.titans = []; this.cols = []; this.props = []; this.emit = []; this.cones = []; this.structs = []; this.t = 0; this.boomT = 2; this.fix = []; this.lumps = []; this.farm = []; this.pit = null; this.fid = 1e5; const D = this.def = MAPS[kind]; this.dustC = D.dust; this.tex = tex;
    const K = this.K = { m: new Kit(), c: new Kit(), f: new Kit(), g: new Kit() }; this.R = rng(D.seed);
    D.build(this); this.outer();
    this.mats = MATS ||= { m: uber(tex.metal, { scale: .062 }), c: uber(tex.concrete, { scale: .11 }), f: uber(tex.metal, { scale: .02, windows: true }), g: uber(tex.concrete, { scale: .018 }) };
    for (const k in K) { if (!K[k].P.length) continue; const far = k === 'f' || k === 'g'; for (const g of K[k].chunks(far ? 420 : 72)) { const m = new THREE.Mesh(g, this.mats[k]); m.castShadow = !far; m.receiveShadow = !far; m.matrixAutoUpdate = false; this.root.add(m); (far ? this.farm : this.lumps).push(m); } }
    if (D.sea) this.sea = new Sea(this, tex); else { const F = D.floor || {}, s = F.size || 3200, fl = new THREE.Mesh(new THREE.PlaneGeometry(s, s).rotateX(-Math.PI / 2), floorMaterial(tex.floor, F.style, F)); fl.receiveShadow = true; this.root.add(this.floor = fl); }
    // every map carries exactly one extra light, so that no material has to be compiled again when the level changes
    if (D.molten) this.makeMolten(); else { const [c, i, r, x, y, z] = D.light, l = this.coreL = new THREE.PointLight(c, i, r, 1.6); l.position.set(x, y, z); this.root.add(l); }
    if (this.cones.length) this.makeCones(); if (D.war) this.makeTitans(); this.propTypes(tex); this.K = null; this.ruins = new Ruins(this, tex); if (D.harbour) this.ocean = new Ocean(this, tex); D.after?.(this, tex);
  }
  dispose() { this.ocean?.dispose(); this.sea?.dispose(); G.scene.remove(this.root); this.root.traverse(o => o.geometry?.dispose()); this.cols = []; this.props = []; this.fix = []; this.structs = []; this.ruins.bits = []; this.ruins.live = []; }
  // ---------- breakable scenery ----------
  // o: { ry, s, y, rx, rz }. Everything placed here is instanced, can be shot apart, and is identical on both sides of a co-op game.
  put(k, x, z, o = {}) {
    const t = KINDS[k], { s = 1, y = 0, ry = this.R() * TAU, rx = 0, rz = 0 } = o, m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s)); let col; if (t.box) { const c = Math.abs(Math.cos(ry)), q = Math.abs(Math.sin(ry)), [w, d] = t.box; col = this.cbox(x, y, z, (w * c + d * q) * s, t.h * s, (w * q + d * c) * s); } else col = this.ccyl(x, y, z, t.r * s, (t.ch || t.h) * s);
    const p = { id: this.fid++, t, k, x, y, z, s, ry, hp: t.hp * s, col, alive: true, f: 0, m, seed: this.R(), fix: true }; col.prop = p; this.fix.push(p); return p;
  }
  // drop n of them wherever there is room
  strew(k, n, gap = 4, o = {}) { const { s0 = .8, s1 = 1.2, r = 528, keep = 0, ok } = o; if (!o.r) n = Math.round(n * 1.9); for (let i = 0, q = 0; i < n && q < n * 12; q++) { const x = (this.R() - .5) * r, z = (this.R() - .5) * r; if (Math.hypot(x, z) < keep || Math.hypot(x, z + 62) < 15 || !this.free(x, z, gap) || ok && !ok(x, z)) continue; this.put(Array.isArray(k) ? k[this.R() * k.length | 0] : k, x, z, { s: s0 + this.R() * (s1 - s0) }); i++; } }
  low(y) { return y < (this.sea ? 4.5 : 1); }
  // ---------- collision ----------
  cbox(x, y0, z, w, h, d) { if (this.tf) [x, z] = this.tf(x, z); const c = { k: 0, x0: x - w / 2, x1: x + w / 2, y0, y1: y0 + h, z0: z - d / 2, z1: z + d / 2, on: true }; this.cols.push(c); return c; }
  ccyl(x, y0, z, r, h) { if (this.tf) [x, z] = this.tf(x, z); const c = { k: 1, x, z, r, x0: x - r, x1: x + r, y0, y1: y0 + h, z0: z - r, z1: z + r, on: true }; this.cols.push(c); return c; }
  groundAt(x, z, ym = 1e9, pad = 0) { let g = this.pit ? this.pit.level(x, z) : this.sea ? this.sea.y(x, z) : 0; for (const c of this.around(x - pad, x + pad, z - pad, z + pad)) { if (!c.on || c.y1 > ym || c.y1 <= g || x < c.x0 - pad || x > c.x1 + pad || z < c.z0 - pad || z > c.z1 + pad) continue; if (c.k && Math.hypot(x - c.x, z - c.z) > c.r + pad) continue; g = c.y1; } return g; }
  // keeps very large machines out of tall structures (and out from under the freeway)
  push(p, r, tall = 12) { for (let i = 0; i < 3; i++) for (const c of this.around(p.x - r, p.x + r, p.z - r, p.z + r)) { if (!c.on || c.y1 < tall || c.x1 - c.x0 + c.z1 - c.z0 < 5 || p.x < c.x0 - r || p.x > c.x1 + r || p.z < c.z0 - r || p.z > c.z1 + r) continue; const qx = clamp(p.x, c.x0, c.x1), qz = clamp(p.z, c.z0, c.z1); let nx = p.x - qx, nz = p.z - qz, l = Math.hypot(nx, nz); if (l > 1e-4) { if (l >= r) continue; nx /= l; nz /= l; l = r - l; } else { const a = p.x - c.x0, b = c.x1 - p.x, e = p.z - c.z0, f = c.z1 - p.z, m = Math.min(a, b, e, f); nx = m === a ? -1 : m === b ? 1 : 0; nz = nx ? 0 : m === e ? -1 : 1; l = m + r; } p.x += nx * l; p.z += nz * l; } return p; }
  // swept cylinder; resolves p in place. returns {ground, hitWall, ceil}
  move(p, v, dt, r, h, step = 1.4) {
    const stick = this.sea && step > 1.3 && v.y <= 0 ? 1.1 : .02, res = _res; res.col = null; res.ground = false; res.wall = 0; res.ceil = false; res.y = 0; const d = Math.hypot(v.x, v.y, v.z) * dt, n = Math.max(1, Math.ceil(d / .9)), s = dt / n;
    for (let i = 0; i < n; i++) {
      p.x += v.x * s; p.z += v.z * s;
      const near = this.around(p.x - r - 2, p.x + r + 2, p.z - r - 2, p.z + r + 2); for (let it = 0; it < 2; it++) for (const c of near) {
        if (!c.on || p.x < c.x0 - r || p.x > c.x1 + r || p.z < c.z0 - r || p.z > c.z1 + r || p.y + step >= c.y1 || p.y + h <= c.y0) continue;
        let nx, nz, pen;
        if (c.k) { nx = p.x - c.x; nz = p.z - c.z; const l = Math.hypot(nx, nz) || .001; pen = r + c.r - l; if (pen <= 0) continue; nx /= l; nz /= l; }
        else { const qx = clamp(p.x, c.x0, c.x1), qz = clamp(p.z, c.z0, c.z1); nx = p.x - qx; nz = p.z - qz; const l = Math.hypot(nx, nz); if (l > 1e-5) { pen = r - l; if (pen <= 0) continue; nx /= l; nz /= l; } else { const a = p.x - c.x0, b = c.x1 - p.x, e = p.z - c.z0, f = c.z1 - p.z, m = Math.min(a, b, e, f); nx = nz = 0; if (m === a) nx = -1; else if (m === b) nx = 1; else if (m === e) nz = -1; else nz = 1; pen = m + r; } }
        p.x += nx * pen; p.z += nz * pen; const vn = v.x * nx + v.z * nz; if (vn < 0) { if (-vn > res.wall) res.col = c; v.x -= nx * vn; v.z -= nz * vn; res.wall = Math.max(res.wall, -vn); res.nx = nx; res.nz = nz; }
      }
      const L = ARENA - r; if (p.x > L) { p.x = L; if (v.x > 0) v.x = 0; } if (p.x < -L) { p.x = -L; if (v.x < 0) v.x = 0; } if (p.z > L) { p.z = L; if (v.z > 0) v.z = 0; } if (p.z < -L) { p.z = -L; if (v.z < 0) v.z = 0; }
      const oy = p.y; p.y += v.y * s;
      if (v.y > 0) { for (const c of near) if (c.on && c.y0 > 0 && oy + h <= c.y0 + .3 && p.y + h > c.y0 && p.x > c.x0 && p.x < c.x1 && p.z > c.z0 && p.z < c.z1) { p.y = c.y0 - h; v.y = 0; res.ceil = true; } }
      const g = this.groundAt(p.x, p.z, oy + step, r * .45);
      if (v.y <= 0 && p.y <= g + stick || this.sea && p.y < g) { p.y = g; if (!res.ground) res.y = v.y; v.y = 0; res.ground = true; }
    } return res;
  }
  // returns distance or -1; normal in this.hn
  ray(ox, oy, oz, dx, dy, dz, max) {
    let best = max, hit = false; const N = this.hn || (this.hn = { x: 0, y: 1, z: 0 }); this.hc = null;
    if (dy < 0 && !G.sunder?.deep) { const t = -oy / dy; if (t < best && t >= 0) { best = t; hit = true; N.x = 0; N.y = 1; N.z = 0; } }
    const ex = ox + dx * max, ey = oy + dy * max, ez = oz + dz * max, ax = Math.min(ox, ex), bx = Math.max(ox, ex), ay = Math.min(oy, ey), by = Math.max(oy, ey), az = Math.min(oz, ez), bz = Math.max(oz, ez);
    for (const c of this.along(ox, oz, dx, dz, max)) {
      if (!c.on || c.x1 < ax || c.x0 > bx || c.y1 < ay || c.y0 > by || c.z1 < az || c.z0 > bz) continue;
      let t0 = 0, t1 = best, nx = 0, ny = 0, nz = 0;
      if (Math.abs(dy) < 1e-7) { if (oy < c.y0 || oy > c.y1) continue; } else { let a = (c.y0 - oy) / dy, b = (c.y1 - oy) / dy, s = -1; if (a > b) { const q = a; a = b; b = q; s = 1; } if (a > t0) { t0 = a; nx = 0; ny = s; nz = 0; } if (b < t1) t1 = b; if (t0 > t1) continue; }
      if (c.k) { const px = ox - c.x, pz = oz - c.z, A = dx * dx + dz * dz, B = px * dx + pz * dz, C = px * px + pz * pz - c.r * c.r; if (A < 1e-9) { if (C > 0) continue; } else { const D = B * B - A * C; if (D < 0) continue; const q = Math.sqrt(D), a = (-B - q) / A, b = (-B + q) / A; if (a > t0) { t0 = a; nx = (px + dx * a) / c.r; nz = (pz + dz * a) / c.r; ny = 0; } if (b < t1) t1 = b; if (t0 > t1) continue; } }
      else {
        if (Math.abs(dx) < 1e-7) { if (ox < c.x0 || ox > c.x1) continue; } else { let a = (c.x0 - ox) / dx, b = (c.x1 - ox) / dx, s = -1; if (a > b) { const q = a; a = b; b = q; s = 1; } if (a > t0) { t0 = a; nx = s; ny = nz = 0; } if (b < t1) t1 = b; if (t0 > t1) continue; }
        if (Math.abs(dz) < 1e-7) { if (oz < c.z0 || oz > c.z1) continue; } else { let a = (c.z0 - oz) / dz, b = (c.z1 - oz) / dz, s = -1; if (a > b) { const q = a; a = b; b = q; s = 1; } if (a > t0) { t0 = a; nz = s; ny = nx = 0; } if (b < t1) t1 = b; if (t0 > t1) continue; }
      }
      if (t0 > 0 && t0 < best) { best = t0; hit = true; N.x = nx; N.y = ny; N.z = nz; this.hc = c; }
    } return hit ? best : -1;
  }
  clear(ax, ay, az, bx, by, bz) { const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.hypot(dx, dy, dz); return l < .01 || this.ray(ax, ay, az, dx / l, dy / l, dz / l, l) < 0; }
  free(x, z, r) { if (Math.abs(x) > ARENA - 6 || Math.abs(z) > ARENA - 6) return false; for (const c of this.around(x - r, x + r, z - r, z + r)) if (c.on && c.y0 < 8 && x > c.x0 - r && x < c.x1 + r && z > c.z0 - r && z < c.z1 + r) return false; return true; }
  spot(cx, cz, r0, r1, r = 5) { for (let i = 0; i < 60; i++) { const a = Math.random() * TAU, d = rand(r0, r1), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (this.free(x, z, r)) return [x, z]; } return [clamp(cx, -230, 230), clamp(cz, -230, 230)]; }
  // ---------- architecture ----------
  // anything built inside fn becomes one structure that can be cut, toppled and broken up (see destruct.js)
  struct(x, z, w, h, d, fn, o = {}) { const K = this.K, i = this.cols.length, e = this.emit.length; this.K = { ...K, m: new Kit(), c: new Kit() }; fn(); this.structs.push({ x, y: 0, z, w, h, d, kits: { m: this.K.m, c: this.K.c }, cols: this.cols.slice(i), emit: this.emit.slice(e), fn, o, once: this.once, ...o }); this.K = K; }
  // The outer ring. Each map only draws its own middle; out here its smaller buildings are built again in new places, so
  // every arena is twice the size and everything in the new half can be knocked down too.
  outer() {
    const src = this.structs.filter(s => s.fn && !s.once && !s.o.y && !this.structs.some(t => t.o.y && Math.hypot(t.x - s.x, t.z - s.z) < 5) && Math.max(s.w, s.d) < 58 && s.h < 95 && s.h > 3), R = this.R, used = new Map(), n = Math.min(46, Math.max(28, Math.round(src.length * 1.15))); if (!src.length) return;
    for (let i = 0, q = 0; i < n && q < 2500; q++) {
      const s = src[R() * src.length | 0], r = Math.max(s.w, s.d) / 2, E = ARENA - r - 10, x = (R() * 2 - 1) * E, z = (R() * 2 - 1) * E; if (Math.max(Math.abs(x), Math.abs(z)) < 168 || (used.get(s) || 0) > 1 + 44 / src.length || this.cols.some(c => !c.prop && c.y0 < 8 && x > c.x0 - r - 7 && x < c.x1 + r + 7 && z > c.z0 - r - 7 && z < c.z1 + r + 7)) continue;
      const hit = p => Math.abs(p.x - x) < r + 3 && Math.abs(p.z - z) < r + 3; this.fix = this.fix.filter(p => !hit(p)); this.cols = this.cols.filter(c => !c.prop || !hit(c.prop)); // scenery makes way for buildings
      const f = R() < .5 ? 1 : -1, K = this.K, T = this.tf = (a, b) => [x + (a - s.x) * f, z + (b - s.z) * f], n0 = [this.emit.length, this.cones.length, this.root.children.length, this.vents.length];
      this.struct(x, z, s.w, s.h, s.d, () => { const ks = Object.values(this.K); for (const k of ks) { k.push(x, 0, z, 0, f < 0 ? Math.PI : 0, 0); k.push(-s.x, 0, -s.z); } s.fn(); for (const k of ks) { k.pop(); k.pop(); } for (const e of this.emit.slice(n0[0])) [e.x, e.z] = T(e.x, e.z); }, s.o); this.tf = null;
      for (const c of this.cones.slice(n0[1])) [c[0], c[2]] = T(c[0], c[2]); for (const m of this.root.children.slice(n0[2])) { [m.position.x, m.position.z] = T(m.position.x, m.position.z); if (f < 0) m.rotation.y += Math.PI; } this.vents.length = n0[3]; used.set(s, (used.get(s) || 0) + 1); i++;
    }
  }
  // ---------- broad phase: colliders by 20 metre squares ----------
  grid() {
    const N = GN, g = this.gd = Array.from({ length: N * N }, () => []); this.gc = this.cols; this.gl = this.cols.length;
    for (const c of this.cols) { const i0 = cell(c.x0), i1 = cell(c.x1), j0 = cell(c.z0), j1 = cell(c.z1); c.q = 0; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) g[j * N + i].push(c); }
  }
  // every collider that could touch this rectangle
  around(x0, x1, z0, z1) {
    if (this.gc !== this.cols || this.gl !== this.cols.length) this.grid(); const i0 = cell(x0), i1 = cell(x1), j0 = cell(z0), j1 = cell(z1); if (i0 === i1 && j0 === j1) return this.gd[j0 * GN + i0]; if (i1 - i0 > 12 && j1 - j0 > 12) return this.cols;
    const o = [], q = ++stamp; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (const c of this.gd[j * GN + i]) if (c.q !== q) { c.q = q; o.push(c); } return o;
  }
  // the same for a ray, square by square
  along(ox, oz, dx, dz, max) {
    if (this.gc !== this.cols || this.gl !== this.cols.length) this.grid(); let i = cell(ox), j = cell(oz); const o = _ray, q = ++stamp, si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1, ax = Math.abs(dx) < 1e-9 ? 1e9 : CS / Math.abs(dx), az = Math.abs(dz) < 1e-9 ? 1e9 : CS / Math.abs(dz), out = i < 1 || j < 1 || i > GN - 2 || j > GN - 2; o.length = 0; if (out) return this.cols;
    let tx = ax > 9e8 ? 1e9 : ((i + (dx > 0 ? 1 : 0)) * CS - GO - ox) / dx, tz = az > 9e8 ? 1e9 : ((j + (dz > 0 ? 1 : 0)) * CS - GO - oz) / dz;
    for (;;) { for (const c of this.gd[j * GN + i]) if (c.q !== q) { c.q = q; o.push(c); } const t = Math.min(tx, tz); if (t > max) break; if (tx < tz) { i += si; tx += ax; } else { j += sj; tz += az; } if (i < 0 || j < 0 || i >= GN || j >= GN) break; } return o;
  }
  // hollow body: outer walls, floor slabs, columns, a lift core and furnished rooms, so that a cut shows a real building
  shell(k, pal, x, z, w, h, d, lit = [1, .52, .18], fh = 5.6) {
    const R = this.R, n = Math.max(2, Math.round(h / fh)), s = h / n, K = this.K[k], c = this.K.c, m = this.K.m, sub = pal === 'concrete' ? 'concreteD' : 'metalD'; const cw = w * .22, cd = d * .24;
    for (let f = 0; f < n; f++) { const y = f * s; for (const q of [-1, 1]) for (let i = 0; i < 3; i++) { const a = (i - 1) / 3; K.set(pal).at(x + a * w, y + s / 2, z + q * (d / 2 - .3)).cube(w / 3, s, .6); K.at(x + q * (w / 2 - .3), y + s / 2, z + a * (d - 1.2)).cube(.6, s, (d - 1.2) / 3); }
      c.set('concrete').at(x, y + s - .35, z).cube(w - 1.2, .7, d - 1.2); c.set('concreteD').at(x, y + (s - .7) / 2, z).cube(cw, s - .7, cd); for (const a of [-1, 1]) for (const b of [-1, 1]) c.at(x + a * w * .29, y + (s - .7) / 2, z + b * d * .29).cube(.9, s - .7, .9);
      m.set('steel').at(x + w * .4, y + s - 1.3, z).cube(.35, .35, d - 1.6); m.set('rust').at(x - w * .4, y + s - 1.2, z).cube(.5, .5, d - 1.6); for (let i = 0; i < 5; i++) { const a = (R() - .5) * (w - 4), b = (R() - .5) * (d - 4), hh = 1 + R() * 1.8; m.set(['metal', 'metalD', 'yellow', 'teal'][(R() * 4) | 0]).at(x + a, y + hh / 2, z + b).cube(1 + R() * 2, hh, 1 + R() * 1.6); } if (R() < .8) m.glow(lit, 5).at(x + (R() - .5) * w * .5, y + s - .85, z + d * .3 * (R() < .5 ? 1 : -1)).cube(3.4, .16, .3); }
  }
  // landmark high-rise with an exposed steel frame
  tower(x, z, w, h, d, lit = [1, .52, .18], acc = 'orange') {
    const R = this.R, m = this.K.m, c = this.K.c, n = Math.round(h / 5.6), s = h / n; this.shell('c', 'concrete', x, z, w, h, d, lit); this.cbox(x, 0, z, w + .8, h, d + .8);
    this.B('c', 'concreteD', x, 0, z, w + 3, 1.6, d + 3, .3); for (const a of [-1, 1]) for (const b of [-1, 1]) for (let f = 0; f < n; f += 2) this.B('m', 'metalD', x + a * (w / 2 + .35), f * s, z + b * (d / 2 + .35), 1.7, Math.min(2, n - f) * s, 1.7, .18);
    for (const [ax, L, D] of [[0, w, d], [1, d, w]]) for (const q of [-1, 1]) { const P = (u, y, o) => ax ? [x + q * (D / 2 + o), y, z + u] : [x + u, y, z + q * (D / 2 + o)], S = (a, hh, b) => ax ? [b, hh, a] : [a, hh, b], nb = Math.round(L / 4.4), st = L / nb;
      for (let f = 0; f < n; f++) { const y = f * s; let p = P(0, y + s - .3, .25); m.set('metalD').at(...p).box(...S(L - .8, .8, 1), .1); if (f === 0) continue; for (let i = 0; i < nb; i++) { const u = -L / 2 + (i + .5) * st, r = R(); p = P(u, y + s * .46, .04); m.set('black').at(...p).cube(...S(st - .7, s * .56, .3)); if (r < .42) m.glow(r < .06 ? [.5, .85, 1] : lit, .7 + R() * 1.5).at(...P(u, y + s * .46, .14)).cube(...S(st - 1.1, s * .44, .24)); if (R() < .1) { m.set('metal').at(...P(u, y + 1, .9)).box(...S(st * .6, 1.5, 1.2), .1); } } }
      for (let f = 1; f + 3 < n; f += 4) for (const g of [0, 1]) { const a = P(g ? L / 2 : -L / 2, f * s, .75), b = P(g ? -L / 2 : L / 2, (f + 4) * s, .75), mid = a.map((v, i) => (v + b[i]) / 2); m.set('metal').bar(a, mid, .5); m.bar(mid, b, .5); }
      for (let i = 0; i < 4; i++) m.set(acc).at(...P((i - 1.5) * L * .2, h - s * .5, .5)).box(...S(L * .17, 2.2, .3), .06); this.lamp(...P(0, h * .5, 1.05), ...S(.5, h * .3, .25), lit, 5); }
    this.B('m', 'metalD', x, h, z, w + 2, 1.4, d + 2, .25); this.fence(x, h + 1.4, z, w, d); this.B('c', 'concrete', x - w * .16, h, z, w * .42, 6.4, d * .5, .3); m.set('metal').at(x + w * .27, h + 3.4, z - d * .2).cyl(2.1, 4.4, 16, .2); m.set('metalD').at(x - w * .16, h + 13, z).cube(.5, 14, .5); for (let q = 0; q < 4; q++) m.at(x - w * .16, h + 10 + q * 2.6, z).cube(3.6 - q * .7, .2, .2); this.lamp(x - w * .16, h + 20.4, z, .8, .8, .8, [1, .08, .03], 18); for (const a of [-1, 1]) this.lamp(x + a * w / 2, h + 1.8, z + d / 2, .5, .5, .5, [1, .08, .03], 12);
  }
  B(k, pal, x, y0, z, w, h, d, b = .15, o) { this.K[k].set(pal).at(x, y0 + h / 2, z).box(w, h, d, b, o); }
  lamp(x, y, z, w, h, d, c = [1, .55, .2], i = 6, k = 'm') { this.K[k].glow(c, i).at(x, y, z).cube(w, h, d); }
  building(x, z, w, h, d, { c = 'c', pal = 'concrete', col = true, lit = [1, .52, .18], roof = true, hollow = false } = {}) {
    if (col && !hollow) { this.struct(x, z, w, h, d, () => this.building(x, z, w, h, d, { c, pal, lit, roof, hollow: true })); return; }
    const R = this.R, K = this.K, sub = pal === 'concrete' ? 'concreteD' : 'metalD';
    if (hollow) this.shell(c, pal, x, z, w, h - .4, d, lit); else this.B(c, pal, x, 0, z, w, h, d, .3); this.B('c', 'concreteD', x, 0, z, w + 1.4, 2.2, d + 1.4, .3); this.B('m', 'metalD', x, h - 1.6, z, w + 1.1, 1.1, d + 1.1, .15); this.B(c, sub, x, h - .4, z, w + .6, 1.4, d + .6, .2);
    if (col) this.cbox(x, 0, z, w, h, d);
    for (const [ax, L, D] of [[0, w, d], [1, d, w]]) for (const s of [-1, 1]) {
      const n = Math.max(2, Math.round(L / 6.5)), st = L / n; const P = (u, y, o) => ax ? [x + s * (D / 2 + o), y, z + u] : [x + u, y, z + s * (D / 2 + o)], S = (a, hh, b) => ax ? [b, hh, a] : [a, hh, b];
      for (let i = 0; i <= n; i++) { const p = P(-L / 2 + i * st, 0, .35), q = S(1.1, h - 1.8, 1.1); this.B(c, pal, p[0], 0, p[2], ...q, .12); if (i % 2 && h > 14) { const a = P(-L / 2 + i * st, h * .5, .95), e = S(.35, .35, .3); this.lamp(a[0], h * .62, a[2], e[0], 2.2, e[2], lit, 4); } }
      const lev = Math.floor(h / 8.5);
      for (let j = 0; j < lev; j++) { const y = 3.4 + j * 8.5; if (j) { const p = P(0, 0, .2), q = S(L + .4, .55, .8); this.B('m', 'metalD', p[0], y - 1.4, p[2], ...q, .08); }
        for (let i = 0; i < n; i++) { const u = -L / 2 + (i + .5) * st, r = R(), bw = st - 1.7; if (y + 5.6 > h - 2) continue;
          if (r < .3) { const p = P(u, 0, .06), q = S(bw, 4.6, .3); this.B('m', 'metal', p[0], y, p[2], ...q, .1); for (let l = 0; l < 6; l++) { const pp = P(u, 0, .28), qq = S(bw - .5, .22, .28); this.K.m.set('metalD').at(pp[0], y + .7 + l * .65, pp[2]).cube(...qq); } }
          else if (r < .52) { const p = P(u, y + 2.6, .06), q = S(bw, 1.5, .2); this.B('m', 'black', p[0], y + 1.6, p[2], ...S(bw + .5, 2.1, .24), .08); if (R() < .66) this.lamp(p[0] + (ax ? s * .1 : 0), y + 2.65, p[2] + (ax ? 0 : s * .1), ...S(bw, 1.2, .16), lit, 1.1 + R() * 1.6); }
          else if (r < .74) { const p = P(u, 0, .55), q = S(bw * .7, 3.4, 1.3); this.B('m', R() < .3 ? 'yellow' : 'metal', p[0], y + .2, p[2], ...q, .14); const p2 = P(u, 0, 1.25), q2 = S(bw * .45, 1.6, .2); this.B('m', 'black', p2[0], y + 1, p2[2], ...q2, .05); if (R() < .4) this.lamp(...P(u + bw * .22, y + 3, 1.24), .18, .18, .18, [1, .1, .04], 9); }
        } }
      if (R() < .8) { const u = (R() - .5) * L * .7, rr = .28 + R() * .3; for (let i = 0; i < 2 + R() * 2; i++) { const p = P(u + i * rr * 2.7, 0, 1.25); this.K.m.set(R() < .4 ? 'rust' : 'steel').at(p[0], h / 2, p[2]).cyl(rr, h - 1, 10, .05); for (let y = 4; y < h - 2; y += 7) { this.K.m.set('metalD').at(p[0], y, p[2]).cyl(rr * 1.35, .5, 10, .05); } } }
    }
    if (h < 60) { this.fence(x, h + 1, z, w, d); if (roof) this.roof(x, h + 1, z, w - 3, d - 3); }
  }
  fence(x, y, z, w, d) { const m = this.K.m.set('metalD'); for (const s of [-1, 1]) { m.at(x, y + 1.3, z + s * d / 2).cube(w, .1, .1); m.at(x + s * w / 2, y + 1.3, z).cube(.1, .1, d); for (let i = 0; i <= w / 4; i++) m.at(x - w / 2 + i * 4, y + .6, z + s * d / 2).cube(.1, 1.4, .1); for (let i = 0; i <= d / 4; i++) m.at(x + s * w / 2, y + .6, z - d / 2 + i * 4).cube(.1, 1.4, .1); } }
  roof(x, y, z, w, d) {
    const R = this.R; for (let i = 0; i < w * d / 95 + 1; i++) {
      const a = x + (R() - .5) * (w - 4), b = z + (R() - .5) * (d - 4), r = R();
      if (r < .4) { const s = 2 + R() * 2.4; this.B('m', 'metal', a, y - 1, b, s * 1.3, s, s, .2); this.K.m.set('black').at(a, y - 1 + s, b).cyl(s * .38, .4, 14, .06); this.B('m', 'metalD', a, y - 1, b, s * 1.5, .5, s * 1.2, .1); }
      else if (r < .65) { const s = 1 + R(), h = 4 + R() * 5; this.K.m.set('steel').at(a, y + h / 2 - 1, b).cyl(s, h, 14, .3); this.K.m.set('metalD').at(a, y + h * .3, b).cyl(s * 1.08, .4, 14, .06); if (R() < .35) this.emit.push({ k: 'steam', x: a, y: y + h - 1, z: b, s: 2.4, r: .16, t: R() }); }
      else if (r < .82) { const h = 9 + R() * 8; this.K.m.set('metalD').at(a, y + h / 2 - 1, b).cube(.22, h, .22); for (let q = 0; q < 3; q++) this.K.m.at(a, y + h * (.5 + q * .16), b, 0, q).cube(2.4 - q * .5, .1, .1); this.lamp(a, y + h - .8, b, .4, .4, .4, [1, .08, .03], 14); }
      else this.K.m.set('metal').at(a, y, b).tube([[-3, -1, 0], [-3, 1.6, 0], [3, 1.6, 1], [3, -1, 1]], .55, 8, 4);
    }
  }
  tank(x, z, r, h, pal = 'tankW') { this.struct(x, z, r * 2, h, r * 2, () => this._tank(x, z, r, h, pal), { fuel: 1, round: 1 }); }
  _tank(x, z, r, h, pal) {
    const m = this.K.m; this.K.c.set('concreteD').at(x, .5, z).cyl(r + 1.4, 1, 28, .2); m.set(pal).at(x, 0, z).lathe([[r, .8], [r, h], [r * .97, h + .5, 1], [r * .6, h + r * .22], [0, h + r * .3]], 32);
    for (const f of [.12, .38, .64, .9]) m.set('metalD').at(x, 1 + h * f, z).cyl(r + .16, .5, 32, .1); m.set('orange').at(x, 1 + h * .51, z).cyl(r + .06, 1.3, 32, .05);
    for (let i = 0; i < 40; i++) { const a = i * .085 + 1, y = 1 + i * (h - 1) / 40; m.set('metalD').at(x + Math.cos(a) * (r + .8), y, z + Math.sin(a) * (r + .8), 0, -a).cube(1.5, .14, .75); m.at(x + Math.cos(a) * (r + 1.5), y + 1, z + Math.sin(a) * (r + 1.5), 0, -a).cube(.09, 2, .09); }
    m.set('steel').at(x, h, z).tube([[0, r * .25, 0], [0, 3.5, 0], [r * .5, 3.5, 0], [r + 1.2, 3.2, 0], [r + 1.2, -h + .2, 0]], .42, 9, 5); this.lamp(x, h + r * .3 + .4, z, .5, .8, .5, [1, .08, .03], 12); this.ccyl(x, 0, z, r, h + .5); this.ccyl(x, h, z, r * .6, r * .24);
  }
  container(x, y, z, rot, pal) { this.struct(x, z, rot ? 3.4 : 12, 3.6, rot ? 12 : 3.4, () => this._container(x, y, z, rot, pal), { small: 1, y, hp: 300, mat: 'metal' }); }
  _container(x, y, z, rot, pal) { const L = 12, W = 3.4, H = 3.6, m = this.K.m, w = rot ? W : L, d = rot ? L : W; m.push(x, y, z, 0, rot ? Math.PI / 2 : 0); m.set(pal).at(0, H / 2, 0).box(L, H, W, .12); for (const s of [-1, 1]) { for (let i = 0; i < 17; i++) m.at(-L / 2 + .8 + i * .65, H / 2, s * (W / 2 + .04)).cube(.3, H - .6, .14); m.at(s * (L / 2 + .04), H / 2, .75).box(.14, H - .5, 1.3, .04); m.at(s * (L / 2 + .04), H / 2, -.75).box(.14, H - .5, 1.3, .04); m.set('metalD'); m.at(s * (L / 2 + .16), H / 2, .3).cube(.1, H - .4, .1); m.at(s * (L / 2 + .16), H / 2, -.3).cube(.1, H - .4, .1); m.set(pal); } m.set('metalD'); for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [.18, H - .18]) m.at(a * (L / 2 - .15), c, b * (W / 2 - .12)).cube(.5, .4, .45); m.pop(); this.cbox(x, y, z, w, H, d); }
  ruin(x, z, nx, nz, fl) { this.struct(x, z, nx * 9 + 2, fl * 8 + 3, nz * 9 + 2, () => this._ruin(x, z, nx, nz, fl), { hp: 2400 }); }
  _ruin(x, z, nx, nz, fl) {
    const R = this.R, c = this.K.c, s = 9, H = 8, W = nx * s, D = nz * s, X = i => x - W / 2 + i * s, Z = j => z - D / 2 + j * s; const alive = (i, j, f) => f < fl - Math.floor(((i + j) / (nx + nz)) * fl * 1.1 + R() * .7);
    this.B('c', 'concreteD', x, 0, z, W + 3, .5, D + 3, .15);
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { let t = 0; for (let f = 0; f < fl; f++) if (alive(i, j, f)) t = f + 1; else break; const h = t ? t * H : 1.5 + R() * 3; this.B('c', 'concrete', X(i), 0, Z(j), 1.5, h, 1.5, .15); this.cbox(X(i), 0, Z(j), 1.5, h, 1.5); if (!t || t < fl) for (let q = 0; q < 5; q++) c.set('rust').at(X(i) + (R() - .5) * 1.1, h + .7, Z(j) + (R() - .5) * 1.1, (R() - .5) * .7, 0, (R() - .5) * .7).cube(.09, 2.2, .09); }
    for (let f = 1; f <= fl; f++) for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) if ((i + j) / (nx + nz - 1) < 1.05 - f / fl * .75 + R() * .15) {
      const y = f * H - .8; this.B('c', 'concrete', X(i) + s / 2, y, Z(j) + s / 2, s - .05, .8, s - .05, .1); this.cbox(X(i) + s / 2, y, Z(j) + s / 2, s, .8, s); this.B('c', 'concreteD', X(i) + s / 2, y - .8, Z(j), s, .8, .8, .08);
      if (R() < .5) for (let q = 0; q < 6; q++) c.set('rust').at(X(i) + s + .6, y + .4, Z(j) + 1 + q * 1.4, 0, (R() - .5) * .8, (R() - .5) * .9).cube(2 + R() * 1.6, .09, .09);
      if (i === 0 && R() < .6) { this.B('c', 'concrete', X(0), y - H + 1.4, Z(j) + s / 2, .5, 3 + R() * 3.6, s - 1.6, .1); this.cbox(X(0), y - H + .8, Z(j) + s / 2, .6, 5, s - 1.6); } }
    for (let q = 0; q < 34; q++) { const a = x + W * .3 + (R() - .3) * W * .6, b = z + D * .2 + (R() - .3) * D * .8, k = .5 + R() * 2.2; c.set(R() < .5 ? 'concrete' : 'concreteD').at(a, k * .25, b, R() * 3, R() * 3, R()).box(k * 1.5, k * .6, k, .12); }
    this.emit.push({ k: 'smoke', x: x + W * .3, y: 2, z: z + D * .2, s: 4, r: .2, t: 0 });
  }
  pylon(x, z, h, w = 3) { this.struct(x, z, w, h, w, () => this._pylon(x, z, h, w), { small: 1, hp: 700, mat: 'metal' }); }
  _pylon(x, z, h, w) { const m = this.K.m; this.B('c', 'concreteD', x, 0, z, w + 1.6, 1.6, w + 1.6, .2); m.set('metal'); for (const a of [-1, 1]) for (const b of [-1, 1]) m.at(x + a * w / 2, h / 2, z + b * w / 2).cube(.45, h, .45); for (let y = 1.6; y < h - 2; y += 3.2) { for (const s of [-1, 1]) { m.bar([x - w / 2, y, z + s * w / 2], [x + w / 2, y + 3.2, z + s * w / 2], .2); m.bar([x + s * w / 2, y + 3.2, z - w / 2], [x + s * w / 2, y, z + w / 2], .2); m.at(x, y, z + s * w / 2).cube(w, .25, .25); m.at(x + s * w / 2, y, z).cube(.25, .25, w); } } this.cbox(x, 0, z, w + .5, h, w + .5); }
  pipes(ax, az, bx, bz, y) { // pipe bridge on pylons
    const L = Math.hypot(bx - ax, bz - az), along = Math.abs(bx - ax) > 1 ? 0 : 1, n = Math.round(L / 26); for (let i = 0; i <= n; i++) this.pylon(ax + (bx - ax) * i / n, az + (bz - az) * i / n, y);
    const cx = (ax + bx) / 2, cz = (az + bz) / 2, m = this.K.m; const S = (a, b, c) => along ? [c, b, a] : [a, b, c]; this.B('m', 'metalD', cx, y - .3, cz, ...S(L, .5, 5), .08); this.cbox(cx, y - .3, cz, ...S(L, 2.6, 5));
    [[-1.5, .7, 'rust'], [0, .95, 'steel'], [1.6, .6, 'yellow'], [.9, .3, 'steel']].forEach(([o, r, p], i) => { m.set(p); m.at(cx + (along ? o : 0), y + .3 + r, cz + (along ? 0 : o), along ? Math.PI / 2 : 0, 0, along ? 0 : Math.PI / 2).cyl(r, L, 14, .02); for (let q = 0; q < L / 9; q++) { const u = -L / 2 + q * 9 + i; m.set('metalD').at(cx + (along ? o : u), y + .3 + r, cz + (along ? u : o), along ? Math.PI / 2 : 0, 0, along ? 0 : Math.PI / 2).cyl(r * 1.22, .5, 14, .05); m.set(p); } });
    for (let q = 0; q < L / 13; q++) { const u = -L / 2 + 6 + q * 13; this.lamp(cx + (along ? 2.55 : u), y - .1, cz + (along ? u : 2.55), .3, .3, .3, [1, .6, .22], 8); }
  }
  deck(ax, az, bx, bz, y, w, gaps = []) { // ruined elevated freeway
    const along = Math.abs(bx - ax) > 1 ? 0 : 1, L = Math.hypot(bx - ax, bz - az), n = Math.round(L / 20), s = L / n, R = this.R, S = (a, b, c) => along ? [c, b, a] : [a, b, c];
    for (let i = 0; i < n; i++) {
      const f = (i + .5) / n, x = ax + (bx - ax) * f, z = az + (bz - az) * f; if (gaps.includes(i)) { const c = this.K.c; c.set('concrete'); for (let q = 0; q < 9; q++) { const k = 1 + R() * 3; c.at(x + (R() - .5) * 15, k * .3, z + (R() - .5) * 15, R() * 3, R() * 3, R() * .6).box(k * 1.7, k * .7, k, .15); } this.cbox(x, 0, z, 5, 1.2, 5); this.B('c', 'concrete', x, 0, z, 5.4, 1.4, 5.4, .3); continue; }
      this.B('c', 'concrete', x, y - 1.6, z, ...S(s - .3, 1.6, w), .2); this.B('m', 'metalD', x, y - 3, z, ...S(s - .3, 1.5, w * .45), .15); this.cbox(x, y - 3, z, ...S(s, 3, w));
      for (const e of [-1, 1]) { const o = e * (w / 2 - .4); if (R() < .85) { this.B('c', 'concreteD', x + (along ? o : 0), y, z + (along ? 0 : o), ...S(s - .8, 1.3, .7), .12); } for (let q = 0; q < 3; q++) this.lamp(x + (along ? e * (w / 2 + .03) : (q - 1) * 6), y - .8, z + (along ? (q - 1) * 6 : e * (w / 2 + .03)), ...S(2, .22, .12), [1, .42, .1], 4); }
      if (i % 2 === 0) { this.B('c', 'concrete', x, 0, z, ...S(3.4, y - 3, 5), .35, { bx: 1.15, bz: 1.15 }); this.B('c', 'concrete', x, y - 5, z, ...S(4, 2.2, w * .8), .3, { bx: .8, bz: .6 }); this.cbox(x, 0, z, ...S(3.8, y - 3, 5.4)); }
      else if (R() < .7) { const h = 9; this.K.m.set('metalD').at(x, y + h / 2, z).cube(.3, h, .3); this.K.m.at(x, y + h, z).cube(...S(.25, .25, 7)); for (const e of [-1, 1]) { this.lamp(x + (along ? e * 3.2 : 0), y + h - .18, z + (along ? 0 : e * 3.2), ...S(.5, .14, 1.5), [1, .72, .42], 14); this.cones.push([x + (along ? e * 3.2 : 0), y + h - .2, z + (along ? 0 : e * 3.2), 5, h]); } }
    }
  }
  floodlight(x, z, h = 20, C = [1, .8, .58]) { this.struct(x, z, 4.4, h, 2.4, () => this._floodlight(x, z, h, C), { small: 1, hp: 160, mat: 'metal' }); }
  _floodlight(x, z, h, C) { const m = this.K.m; this.B('c', 'concreteD', x, 0, z, 2.4, 1.4, 2.4, .2); m.set('metalD').at(x, h / 2, z).cyl(.4, h, 10, .05, .25); m.at(x, h, z).box(4.4, .5, .6, .08); for (let i = -1; i <= 1; i++) { m.set('black').at(x + i * 1.4, h - .5, z).box(1.1, .7, 1, .1); this.lamp(x + i * 1.4, h - .9, z, .85, .12, .75, C, 16); } this.cones.push([x, h - .9, z, 8.5, h - .9]); this.ccyl(x, 0, z, .7, h); }
  wall(x, z, w, h, d, pal) { this.struct(x, z, w, h, d, () => this._wall(x, z, w, h, d), { small: 1, hp: 420 }); }
  _wall(x, z, w, h, d) { this.B('c', 'concrete', x, 0, z, w, h, d, .25, w > d ? { tz: .6 } : { tx: .6 }); const m = this.K.m; m.set('yellow').at(x, h - .1, z).box(w > d ? w - .4 : d * .1 + .8, .3, w > d ? .9 : d - .4, .05); this.cbox(x, 0, z, w > d ? w : w * .85, h, w > d ? d * .85 : d); }
  core() { // molten reactor at map centre
    const m = this.K.m, c = this.K.c; this.B('c', 'concrete', 0, 0, 0, 58, 5, 58, .5, { tx: .97, tz: .97 }); this.cbox(0, 0, 0, 57, 5, 57); this.B('m', 'metal', 0, 5, 0, 38, 7, 38, .4); this.cbox(0, 5, 0, 38, 7, 38);
    for (const s of [-1, 1]) for (let i = -3; i <= 3; i++) { this.B('c', 'concreteD', i * 8.6, 0, s * 29, 1.6, 5.2, 1.6, .15); this.B('c', 'concreteD', s * 29, 0, i * 8.6, 1.6, 5.2, 1.6, .15); if (i < 3) { this.lamp(i * 8.6 + 4.3, 3.9, s * 28.75, 4.6, .3, .2, [1, .36, .07], 5); this.lamp(s * 28.75, 3.9, i * 8.6 + 4.3, .2, .3, 4.6, [1, .36, .07], 5); } this.B('m', 'metalD', i * 5.6, 5, s * 19.2, 1.4, 6.6, .9, .12); this.B('m', 'metalD', s * 19.2, 5, i * 5.6, .9, 6.6, 1.4, .12); if (i < 3) { this.B('m', 'black', i * 5.6 + 2.8, 6.4, s * 19, 3.4, 3.6, .4, .08); this.B('m', 'black', s * 19, 6.4, i * 5.6 + 2.8, .4, 3.6, 3.4, .08); } }
    this.fence(0, 12, 0, 37.5, 37.5); m.set('metalD').at(0, 14, 0).cyl(9.5, 4, 32, .4); m.set('steel').at(0, 16.6, 0).cyl(8, 1.6, 32, .3); this.ccyl(0, 12, 0, 9, 50); const top = 62;
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, x = Math.cos(a) * 6.6, z = Math.sin(a) * 6.6; m.set('metal').at(x, 38, z, 0, -a).box(1.5, 44, 1.9, .2); m.set('metalD').at(x * 1.13, 38, z * 1.13, 0, -a).box(.8, 40, .7, .1); for (let y = 0; y < 5; y++) this.K.m.set(y % 2 ? 'yellow' : 'steel').at(x * 1.18, 20 + y * 8.6, z * 1.18, 0, -a).box(1.1, 2.2, 1.9, .15); }
    for (let y = 0; y < 7; y++) { m.set(y % 3 ? 'metalD' : 'metal').at(0, 19 + y * 7, 0).ring(7.7, 1.6, 1.4, 32); } m.set('metal').at(0, top, 0).cyl(9, 4, 32, .6, 7); m.set('metalD').at(0, top + 5, 0).nozzle(5, 7.4, 8, .7, 28); this.emit.push({ k: 'plume', x: 0, y: top + 8, z: 0, s: 9, r: .16, t: 0 });
    for (const a of [-1, 1]) for (const b of [-1, 1]) { this.B('m', 'metal', a * 24, 5, b * 24, 4.6, 15, 4.6, .3, { tx: .75, tz: .75 }); this.cbox(a * 24, 5, b * 24, 4.2, 15, 4.2); this.lamp(a * 24, 20.4, b * 24, 1.6, .8, 1.6, [1, .4, .08], 9); m.set('rust').at(0, 0, 0).tube([[a * 24, 19, b * 24], [a * 20, 25, b * 20], [a * 12, 27, b * 12], [a * 6.5, 30, b * 6.5]], .8, 9, 6); m.set('steel').at(0, 0, 0).tube([[a * 22, 6, b * 24], [a * 22, 16, b * 20], [a * 14, 20, b * 13], [a * 7, 22, b * 7]], .4, 8, 6); }
  }
  layout() {
    const R = this.R; this.core();
    // NW quadrant: storage tank farm
    this.tank(-96, -86, 13, 19); this.tank(-128, -78, 10, 15); this.tank(-94, -122, 10, 23, 'tankW'); this.tank(-128, -118, 13, 17, 'teal'); this.pipes(-152, -98, -62, -98, 13); this.pipes(-111, -160, -111, -108, 13);
    // NE quadrant: container yard under a gantry crane
    const pals = ['redC', 'teal', 'blueC', 'yellow', 'olive', 'tankW']; const cs = [[86, -74, 0, 3], [86, -80, 0, 2], [100, -74, 0, 1], [124, -70, 1, 2], [128.5, -70, 1, 3], [90, -110, 1, 2], [94.5, -110, 1, 3], [99, -112, 1, 1], [122, -106, 0, 3], [122, -110.5, 0, 2], [136, -108, 0, 1], [108, -138, 0, 2], [84, -140, 1, 2], [140, -134, 1, 3], [70, -96, 1, 1]];
    for (const [x, z, r, n] of cs) for (let i = 0; i < n; i++) this.container(x + (i ? (R() - .5) * .8 : 0), i * 3.6, z, r, pals[(R() * pals.length) | 0]);
    this.gantry(110, -96, 62, 34);
    // SE quadrant: collapsed tower block
    this.ruin(104, 100, 5, 4, 4); this.ruin(142, 72, 2, 3, 3); this.building(72, 142, 22, 21, 16, {}); this.wreck(130, 138);
    // SW quadrant: machine halls and stepped platforms
    this.building(-118, 112, 40, 18, 28, { c: 'm', pal: 'metal' }); this.building(-84, 142, 18, 27, 18, {}); this.building(-146, 82, 16, 34, 16, { c: 'm', pal: 'metal' }); this.platform(-82, 84, 20, 8, 16); this.platform(-66, 70, 10, 4, 10); this.pipes(-138, 100, -138, 150, 22);
    // freeway across the south, broken in places
    this.deck(-270, 48, 270, 48, 19, 15, [6, 13]); 
    // cover, walls and floodlights through the open lanes
    for (const [x, z, w, d, h] of [[-46, -52, 14, 2.4, 4.5], [48, -56, 2.4, 16, 4.5], [40, 78, 16, 2.4, 5], [-36, 96, 2.4, 14, 5], [0, -88, 22, 2.6, 5], [0, -140, 2.6, 18, 5], [74, 2, 2.6, 18, 4.5], [-76, 6, 2.6, 18, 4.5], [160, 10, 2.6, 22, 6], [-162, -20, 2.6, 22, 6], [30, 150, 18, 2.6, 5], [-30, 158, 12, 2.6, 5], [166, -40, 14, 2.6, 5], [-40, -120, 14, 2.4, 5], [40, -118, 14, 2.4, 5]]) this.wall(x, z, w, h, d);
    this.struct(51, -4, 19, 60, 18, () => this.tower(51, -4, 19, 60, 18)); this.struct(-53, -2, 18, 49, 20, () => this.tower(-53, -2, 18, 49, 20, [1, .62, .28], 'yellow'));
    this.building(0, -170, 34, 16, 14, { c: 'm', pal: 'metal' }); this.building(172, 128, 18, 30, 26, {}); this.building(-174, -160, 20, 38, 20, {}); this.building(168, -164, 24, 26, 20, { c: 'm', pal: 'metal' }); this.building(-20, 176, 26, 14, 12, {});
    for (const [x, z] of [[-42, -34], [44, -34], [-44, 30], [44, 30], [0, 78], [-70, -40], [150, -10], [-150, 24], [62, 112], [-40, 130], [20, -112], [146, -150], [-60, -150], [-176, 176]]) this.floodlight(x, z, 17 + R() * 6);
    for (let i = 0; i < 170; i++) { const x = (R() - .5) * 530, z = (R() - .5) * 530; if (!this.free(x, z, 3)) continue; const k = .4 + R() * 1.1; this.K.c.set(R() < .5 ? 'concrete' : 'concreteD').at(x, k * .2, z, R() * 3, R() * 3, R() * .5).box(k * 1.6, k * .6, k, .1); if (R() < .4) this.K.m.set('rust').at(x + 1, .2, z, 0, R() * 3, .1).cube(2 + R() * 2, .12, .12); }
  }
  platform(x, z, w, h, d) { this.struct(x, z, w, h + 3, d, () => this._platform(x, z, w, h, d), { small: 1, hp: 900, mat: 'metal' }); }
  _platform(x, z, w, h, d) { this.B('m', 'metal', x, h - 1.2, z, w, 1.2, d, .15); this.cbox(x, h - 1.2, z, w, 1.2, d); this.fence(x, h, z, w, d); for (const a of [-1, 1]) for (const b of [-1, 1]) { this.B('m', 'metalD', x + a * (w / 2 - 1), 0, z + b * (d / 2 - 1), 1.1, h, 1.1, .1); this.cbox(x + a * (w / 2 - 1), 0, z + b * (d / 2 - 1), 1.1, h, 1.1); this.K.m.set('metalD').bar([x + a * (w / 2 - 1), h * .4, z + b * (d / 2 - 1)], [x + a * (w / 2 - 4), h - 1, z + b * (d / 2 - 1)], .35); } for (let i = 0; i < 4; i++) this.lamp(x + (i - 1.5) * w / 4, h - .6, z + d / 2 + .02, w / 7, .2, .1, [1, .5, .15], 5); }
  gantry(x, z, w, h) { this.struct(x, z, w + 22, h + 6, 22, () => this._gantry(x, z, w, h), { hp: 5200 }); }
  _gantry(x, z, w, h) { const m = this.K.m; for (const s of [-1, 1]) { for (const q of [-1, 1]) { this.B('m', 'yellow', x + s * w / 2, 0, z + q * 9, 2, h, 2, .2, { tx: .8, tz: .8 }); this.cbox(x + s * w / 2, 0, z + q * 9, 2, h, 2); this.B('m', 'black', x + s * w / 2, 0, z + q * 9, 3.6, 1.8, 4.4, .2); } m.set('yellow').at(x + s * w / 2, h * .55, z).box(1.2, 1.2, 17, .15); m.bar([x + s * w / 2, h * .55, z - 8], [x + s * w / 2, h - 1, z], .7); m.bar([x + s * w / 2, h * .55, z + 8], [x + s * w / 2, h - 1, z], .7); m.at(x + s * w / 2, h, z).box(2.4, 2, 22, .2); }
    for (const q of [-1, 1]) { m.set('yellow').at(x, h + 1.4, z + q * 4).box(w + 22, 2.6, 1.4, .2); for (let i = 0; i < 20; i++) m.bar([x - w / 2 - 9 + i * 4, h + 2.6, z + q * 4], [x - w / 2 - 7 + i * 4, h + 5.2, z], .3); } m.at(x, h + 5.3, z).box(w + 20, .6, .7, .1); m.set('metalD').at(x + 8, h - .4, z).box(9, 2.6, 10, .3); this.lamp(x + 8, h - 1.8, z, 6, .15, 1, [1, .7, .4], 9); m.set('black'); for (const a of [-1, 1]) m.at(x + 8 + a * 1.4, h - 8, z).cube(.16, 13, .16); m.set('yellow').at(x + 8, h - 15, z).box(5, 1.6, 2.6, .2); this.cbox(x, h, z, w + 20, 3, 10); }
  wreck(x, z) { this.struct(x, z, 34, 26, 40, () => this._wreck(x, z), { hp: 3200 }); }
  _wreck(x, z) { // half-buried war colossus
    const m = this.K.m; m.push(x, -2, z, -.25, .7, .35); m.set('hull').at(0, 7, 0).box(17, 14, 22, 1.6, { tx: .7, tz: .8 }); m.set('hull2').at(0, 11, 9).box(12, 8, 7, 1, { tx: .7 }); m.set('black').at(0, 11, 12.6).box(8, 2.4, 1, .3); m.set('frame'); for (let i = 0; i < 6; i++) m.tube([[-7, -3, 0], [-5, 1, 0], [0, 2.4, 0], [5, 1, 0], [7, -3, 0]].map(p => [p[0], p[1] + 13.6, i * 3.4 - 9]), .5, 8, 4); m.set('hull').at(-13, 6, 2, 0, 0, .5).box(8, 16, 9, 1); m.set('steel').at(-15, 7, 20, Math.PI / 2 - .15, 0, 0).cyl(1.9, 34, 18, .3); m.set('metalD').at(-15, 9.4, 34, Math.PI / 2 - .15, 0, 0).cyl(2.6, 6, 18, .4); m.set('frame').at(12, 3, 10, .9, 0, -.6).cyl(2.2, 20, 14, .4); m.set('hull2').at(16, 3, 17, .4, .4, 0).box(8, 5, 12, .8); m.pop(); this.cbox(x, 0, z, 20, 11, 20); this.emit.push({ k: 'fire', x: x - 3, y: 11, z: z - 2, s: 3, r: .07, t: 0 }, { k: 'smoke', x: x - 3, y: 13, z: z - 2, s: 6, r: .16, t: 0 }); }
  perimeter() {
    const R = this.R, A = ARENA + 6, m = this.K.m;
    for (let side = 0; side < 4; side++) for (let i = -11; i < 11; i++) {
      const sun = side === 0, u = (i + .5) * 25, h = (sun ? 13 : 24) + (i % 2 ? 4 : 0) + R() * 3; const P = (a, o) => side === 0 ? [a, A + o] : side === 1 ? [A + o, a] : side === 2 ? [a, -A - o] : [-A - o, a], S = (a, b, c) => side % 2 ? [c, b, a] : [a, b, c]; const [x, z] = P(u, 4);
      this.B('c', i % 3 ? 'concrete' : 'concreteD', x, 0, z, ...S(24.6, h, 9), .5); const inn = o => P(u, -o);
      for (const e of [-1, 1]) { const [a, b] = P(u + e * 11, -1); this.B('c', 'concrete', a, 0, b, ...S(2.6, h + 2, 4), .35, side % 2 ? { tx: .5 } : { tz: .5 }); } let [a, b] = inn(.6); this.B('m', 'metal', a, 3, b, ...S(17, h * .45, .8), .2); [a, b] = inn(1.1); this.B('m', 'metalD', a, 4, b, ...S(12, h * .3, .5), .1);
      this.lamp(...(([p, q]) => [p, h * .45 + 4, q])(inn(1)), ...S(15, .35, .25), i % 4 === 0 ? [1, .1, .04] : [1, .5, .16], 5); [a, b] = P(u, 3); this.B('m', 'metalD', a, h, b, ...S(24, 1.4, 5), .2);
      for (let q = 0; q < 3; q++) { const [pp, qq] = P(u, -1.2 - 0); m.set(['rust', 'steel', 'steel'][q]).at(pp, 1.2 + q * 1.1, qq, side % 2 ? Math.PI / 2 : 0, 0, side % 2 ? 0 : Math.PI / 2).cyl(.42, 25, 9, .02); }
      if (R() < (sun ? .35 : .85)) { const w = 16 + R() * 10, hh = sun ? 22 + R() * 14 : 40 + R() * 60, [p, q] = P(u, 26 + R() * 14); this.building(p, q, w, hh, 16 + R() * 10, { c: R() < .5 ? 'c' : 'm', pal: R() < .5 ? 'concrete' : 'metal', col: false, roof: hh < 60 }); }
      if (i % 3 === 0) { const hh = 70 + R() * 80, r = 3 + R() * 2.5, [p, q] = P(u + 12, 62 + R() * 30); m.set('concrete').at(p, hh / 2, q).cyl(r * 1.3, hh, 20, .4, r * .8); for (let k = 0; k < 4; k++) { m.set(k % 2 ? 'redC' : 'tankW').at(p, hh * (.72 + k * .075), q).cyl(r * (.98 - k * .03), hh * .06, 20, .1); } m.set('metalD').at(p, hh, q).cyl(r * 1.02, 2, 20, .2); this.lamp(p, hh + 1.6, q, 1.2, 1, 1.2, [1, .08, .03], 20); this.emit.push({ k: i % 2 ? 'stack' : 'flare', x: p, y: hh + 1, z: q, s: r * 1.6, r: .22, t: R() }); }
    }
    for (const [x, z, s] of [[-385, -290, 1], [-425, -170, 1.15], [390, -330, 1.2], [410, 150, 1]]) { const pr = []; for (let i = 0; i <= 14; i++) { const t = i / 14; pr.push([(44 - 40 * t + 27 * t * t) * s * .9, 118 * t * s]); } pr.push([pr[14][0] - 2, 118 * s, 1], [pr[14][0] - 4, 90 * s]); this.K.c.set('concrete').at(x, 0, z).lathe(pr, 40); m.set('metalD').at(x, 116 * s, z).ring(pr[14][0] + .8, 1.4, 2, 40); this.emit.push({ k: 'steamL', x, y: 118 * s, z, s: 26 * s, r: .5, t: R() }); }
    for (const [x, z, h, r] of [[330, -40, 95, .4], [-335, 90, 85, 2.4], [60, -370, 110, 1.2]]) { m.push(x, 0, z, 0, r); m.set('yellow'); for (let y = 0; y < h; y += 5) { for (const a of [-2, 2]) for (const b of [-2, 2]) m.at(a, y + 2.5, b).cube(.5, 5, .5); m.bar([-2, y, 2], [2, y + 5, 2], .3); m.bar([2, y, -2], [2, y + 5, 2], .3); } for (let q = -5; q < 14; q++) { m.at(q * 6, h + 2, 1.5).cube(6, .6, .6); m.at(q * 6, h + 2, -1.5).cube(6, .6, .6); m.at(q * 6, h + 5, 0).cube(6, .6, .6); m.bar([q * 6 - 3, h + 2, 1.5], [q * 6, h + 5, 0], .3); m.bar([q * 6, h + 5, 0], [q * 6 + 3, h + 2, -1.5], .3); } m.set('concreteD').at(-26, h, 0).box(9, 6, 5, .4); m.set('black').at(55, h - 20, 0).cube(.3, 44, .3); m.set('metalD').at(0, h + 8, 0).box(5, 9, 5, .3, { tx: .3, tz: .3 }); this.lamp(0, h + 13, 0, 1.4, 1.4, 1.4, [1, .08, .03], 26); m.pop(); }
  }
  skyline() {
    const R = this.R, f = this.K.f; for (let i = 0; i < 120; i++) {
      const ring = i < 46 ? 0 : i < 84 ? 1 : 2, a = R() * TAU, d = [410, 640, 1060][ring] + R() * 160, x = Math.cos(a) * d, z = Math.sin(a) * d; const sd = -Math.cos(a) * .5 + Math.sin(a) * .85, k = sd > .8 ? .35 : 1; let h = ([60, 130, 260][ring] + R() * R() * [130, 260, 420][ring]) * k, w = [26, 46, 80][ring] * (.6 + R() * .8), y = 0; f.set(R() < .5 ? 'metalD' : 'hull'); f.push(x, 0, z, 0, (R() * 4 | 0) * .4);
      for (let s = 0; s < 4; s++) { const hh = h * [.5, .26, .15, .09][s]; f.set(s % 2 ? 'black' : 'metalD').at((R() - .5) * w * .2, y + hh / 2, (R() - .5) * w * .2).box(w, hh, w * (.7 + R() * .5), 1.6); f.set('metalD').at(0, y + hh, 0).box(w * 1.08, 3, w * 1.1, .6); if (R() < .6) f.at(w * .5, y + hh * .5, 0).box(w * .3, hh * (.4 + R() * .7), w * .3, 1); y += hh; w *= .68 + R() * .12; } f.at(0, y + h * .1, 0).cube(1.4, h * .22, 1.4); f.glow([1, .07, .03], 16).at(0, y + h * .21, 0).cube(4, 4, 4); f.pop();
    }
  }
  makeMolten() {
    this.moltenU = { uT: { value: 0 } }; const m = new THREE.ShaderMaterial({ uniforms: this.moltenU, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float uT;varying vec2 vUv;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){vec2 p=vUv*vec2(26.,16.);float a=n(p+vec2(n(p*.5+uT*.3)*2.,-uT*2.6)),b=n(p*2.3-vec2(uT*.4,uT*4.));float v=pow(a*.6+b*.5,2.2);float ban=.7+.3*sin(vUv.y*36.-uT*5.);gl_FragColor=vec4(vec3(1.,.30,.055)*(.7+v*9.*ban)+vec3(1.,.8,.5)*pow(v,3.)*8.,1.);}` });
    const c = new THREE.Mesh(new THREE.CylinderGeometry(4.9, 4.9, 46, 32, 1, true), m); c.position.set(0, 39, 0); this.root.add(c);
    const l = this.coreL = new THREE.PointLight(0xff8a3c, 1700, 120, 1.6); l.position.set(0, 22, 0); this.root.add(l);
  }
  makeCones() {
    const g = new THREE.ConeGeometry(1, 1, 24, 1, true).translate(0, -.5, 0), n = this.cones.length; const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'varying float vY;varying vec3 vN,vV;void main(){vY=-position.y;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vN=vec3(normal.x,0.,normal.z);vV=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: 'varying float vY;varying vec3 vN,vV;void main(){float f=abs(dot(normalize(vV.xz),normalize(vN.xz+1e-4)));float d=length(vV);gl_FragColor=vec4(' + (`vec3(${this.def.cone.map(v => v.toFixed(3))})`) + '*pow(f,2.2)*pow(max(1.-vY,0.),1.5)*.26*smoothstep(4.,20.,d)*exp(-d*.006),1.);}' });
    const im = new THREE.InstancedMesh(g, m, n), M = new THREE.Matrix4(); this.cones.forEach(([x, y, z, r, h], i) => { M.makeScale(r, h, r).setPosition(x, y, z); im.setMatrixAt(i, M); }); im.frustumCulled = false; im.renderOrder = 15; this.root.add(im);
    const pg = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), pm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, vertexShader: 'varying vec2 vQ;varying float vD;void main(){vQ=position.xz;vec4 w=instanceMatrix*vec4(position,1.);vD=length(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: 'varying vec2 vQ;varying float vD;void main(){float r=length(vQ);gl_FragColor=vec4(' + (`vec3(${this.def.cone.map(v => (v * .93).toFixed(3))})`) + '*pow(max(0.,1.-r),1.6)*.34*exp(-vD*.006),1.);}' });
    const ip = new THREE.InstancedMesh(pg, pm, n); this.cones.forEach(([x, y, z, r, h], i) => { M.makeScale(r * 1.3, 1, r * 1.3).setPosition(x, y - h + .05, z); ip.setMatrixAt(i, M); }); ip.frustumCulled = false; ip.renderOrder = 4; this.root.add(ip);
  }
  makeTitans() { // colossal machines striding through the distant haze
    this.titans = []; const mk = () => { const k = new Kit(); k.set('hull').at(0, 96, 0).box(46, 30, 62, 5, { tx: .7, tz: .8 }); k.set('metalD').at(0, 118, 10).box(26, 18, 30, 4, { tx: .6 }); k.set('hull').at(0, 100, 40).box(24, 16, 26, 3, { tx: .8 }); k.glow([1, .12, .04], 26).at(0, 102, 53.4).cube(17, 2.4, 1); k.set('steel').at(24, 116, 34, Math.PI / 2, 0, 0).cyl(3.4, 74, 14, .5); k.at(-24, 116, 34, Math.PI / 2, 0, 0).cyl(3.4, 74, 14, .5); for (let i = 0; i < 5; i++) k.set('metalD').at((i - 2) * 8, 132, -14, -.3).cyl(1.6, 24, 8, .3); return k.geo(); };
    const leg = () => { const k = new Kit(); k.set('metalD').at(0, -22, 0, .25).box(12, 50, 15, 2, { bx: .7, bz: .7 }); k.set('hull').at(0, -46, 6).cyl(8, 13, 14, 1); k.set('hull').at(0, -68, 3, -.12).box(10, 46, 12, 2, { bx: 1.3, bz: 1.3 }); k.set('metalD').at(0, -90, 4).box(20, 7, 28, 2); return k.geo(); }; const gb = mk(), gl = leg();
    for (const [x, z, h, s] of [[-560, 440, 1.9, 1], [620, -350, -1.2, 1.25]]) { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = h; g.scale.setScalar(s); const b = new THREE.Mesh(gb, this.mats.f); g.add(b); const L = [-1, 1].map(q => { const l = new THREE.Mesh(gl, this.mats.f); l.position.set(q * 27, 92, 0); g.add(l); return l; }); this.root.add(g); this.titans.push({ g, b, L, x, z, h, t: rand(9), f: rand(6) }); }
  }
  propTypes(tex) {
    for (const k of new Set(this.fix.map(p => p.k))) { const t = KINDS[k]; if (t.parts) continue; const K = { m: new Kit(), c: new Kit() }; t.make(K.m, K.c); t.parts = Object.entries(K).filter(([, q]) => q.P.length).map(([q, kit]) => ({ k: q, part: new Part(kit.geo(), PMATS(tex)[q], (t.cap || 150) * 2, t.shadow ?? true) })); }
    if (World.pt) { this.pt = World.pt; return; }
    const mat = uber(tex.armor, { scale: .22, instanced: true }); this.propMat = mat; const g1 = new Kit(); g1.set('redC').at(0, 2.7, 0, 0, 0, Math.PI / 2).cyl(1.9, 7, 20, .5); for (const x of [-2.4, 0, 2.4]) g1.set('metalD').at(x, 2.7, 0, 0, 0, Math.PI / 2).cyl(1.98, .3, 20, .05); g1.set('yellow').at(1.2, 2.7, 0, 0, 0, Math.PI / 2).cyl(1.95, .7, 20, .03); for (const x of [-2.4, 2.4]) g1.set('frame').at(x, .7, 0).box(.7, 1.5, 3, .1); g1.set('steel').at(0, 4.7, 0).cyl(.4, .7, 10, .08); g1.glow([1, .25, .04], 6).at(3.55, 2.7, 0).cube(.1, .5, 1.6);
    const g2 = new Kit(); for (const [x, z, y] of [[0, 0, 0], [1.35, .2, 0], [.6, 1.2, 0], [.6, .4, 1.9]]) { g2.set(y ? 'yellow' : 'redC').at(x - .6, y + .95, z - .5).cyl(.62, 1.8, 14, .1); g2.set('metalD').at(x - .6, y + .95, z - .5).cyl(.66, .16, 14, .03); }
    const g3 = new Kit(); g3.set('olive').at(0, 1.4, 0).box(3.4, 2.8, 2.6, .14); for (const x of [-1.2, 0, 1.2]) g3.set('metalD').at(x, 1.4, 0).box(.3, 2.9, 2.75, .06); g3.set('steel').at(0, 2.86, 0).box(1.4, .15, .8, .04);
    this.pt = World.pt = { fuel: { part: new Part(g1.geo(), mat, 40), hp: 90, r: 3, h: 4.6, boom: 11, dmg: 260 }, drum: { part: new Part(g2.geo(), mat, 60), hp: 30, r: 1.4, h: 3, boom: 6, dmg: 130 }, crate: { part: new Part(g3.geo(), mat, 70), hp: 50, r: 1.9, h: 2.8, boom: 0, dmg: 0 } };
  }
  resetProps() {
    this.ruins?.reset(); this.ocean?.reset(); this.sea?.reset(); this.clearProps(); this.revive(); const r = rng(Math.random() * 1e9 | 0); for (const [k, n] of [['fuel', 26], ['drum', 44], ['crate', 50]]) for (let i = 0; i < n; i++) this.addProp(k, r);
  }
  // co-op: the partner's barrels stand exactly where the host's do
  clearProps() { for (const p of this.props) p.col.on = false; this.cols = this.cols.filter(c => !c.prop); this.props = []; }
  revive(all = true) { for (const p of this.fix) { if (all) { p.alive = true; p.hp = p.t.hp * p.s; p.f = 0; } p.col.on = p.alive; if (p.alive) { this.cols.push(p.col); this.props.push(p); } } }
  setProps(l) { this.clearProps(); this.revive(false); for (const [id, k, x, z, s] of l) { const t = Object.hasOwn(this.pt, k) && this.pt[k]; if (!t || ![x, z, s].every(Number.isFinite)) continue; const col = this.ccyl(x, 0, z, t.r, t.h); col.prop = { id, t, k, x, z, hp: t.hp, col, alive: true, f: 0, m: new THREE.Matrix4().makeRotationY(s * 6.28).setPosition(x, 0, z), seed: s }; this.props.push(col.prop); } }
  addProp(k, r = Math.random) { const t = this.pt[k]; for (let q = 0; q < 20; q++) { const x = (r() - .5) * 510, z = (r() - .5) * 510; if (Math.hypot(x, z + 60) < 16 || !this.free(x, z, 5)) continue; const col = this.ccyl(x, 0, z, t.r, t.h); col.prop = { id: this.pid = (this.pid || 0) + 1, t, k, x, z, hp: t.hp, col, alive: true, f: 0, m: new THREE.Matrix4().makeRotationY(r() * 6.28).setPosition(x, 0, z), seed: r() }; this.props.push(col.prop); return; } }
  hitProp(p, dmg, far, dx = 0, dz = 0) {
    if (!p.alive) return; p.hp -= dmg; p.f = 1; if (p.hp > 0) return; p.alive = false; if (!far) G.net?.emit(['pr', p.id]); p.col.on = false; const t = p.t; if (p.fix) { if (!dx && !dz) { const c = G.player?.pos; if (c) { dx = p.x - c.x; dz = p.z - c.z; } } this.ruins.shatterProp(p, dx, dz); return; }
    if (t.boom) { const y = t.h * .5; setTimeout(() => { G.fx.explode(p.x, y, p.z, t.boom); G.combat.blast(p.x, y, p.z, t.boom * 1.5, t.dmg, { prop: true, far }); }, rand(20, 130)); } else { G.fx.explode(p.x, 1.4, p.z, 2.6); if (Math.random() < .5) G.game.dropSalvage(p.x, 1.5, p.z, 2); } G.game.regrow = (G.game.regrow || 0) + 1;
  }
  update(dt) {
    this.t += dt; this.ruins.update(dt); this.ocean?.update(dt); this.sea?.update(dt); this.def.tick?.(this, dt); if (this.moltenU) { this.moltenU.uT.value = this.t; this.coreL.intensity = 1500 + 350 * Math.sin(this.t * 7) * Math.sin(this.t * 2.3); } else if (this.vents.length) updateVents(this, dt); const P = G.fx.p, c = G.cam.position;
    const e = G.cam.matrixWorld.elements, fx = -e[8], fz = -e[10], fl = Math.hypot(fx, fz) || 1, hide = Math.abs(e[9]) < .6;
    for (const p of this.props) if (p.alive) { p.f = Math.max(0, p.f - dt * 9); if (this.sea) this.sea.float(p); if (p.fix) { if (hide && ((p.x - c.x) * fx + (p.z - c.z) * fz) / fl < -34) continue; for (const q of p.t.parts) q.part.push(p.m, p.f * .35, p.t.mat === 'metal' ? 1.1 * (1 - p.hp / (p.t.hp * p.s)) : 0, 1, p.seed); continue; } p.t.part.push(p.m, p.f * .5, 1.2 * (1 - p.hp / p.t.hp), 1, p.seed); }
    for (const e of this.emit) { e.t -= dt; if (e.t > 0 || e.off) continue; const far = Math.hypot(e.x - c.x, e.z - c.z); e.t = e.r * rand(.7, 1.3) / Math.max(.4, P.mul) * (far > 250 ? 1.5 : 1); const s = e.s;
      switch (e.k) {
        case 'steam': P.add(T.SMOKE, e.x, e.y, e.z, rand(-1, 1), rand(5, 8), rand(-1, 1), rand(1.4, 2.2), s * .3, s * 1.7, .4, .39, .4, .34, .8, 0, 1, rand(-.6, .6)); break;
        case 'smoke': P.add(T.SMOKE, e.x + rand(-1, 1) * s * .4, e.y, e.z + rand(-1, 1) * s * .4, rand(1, 3), rand(5, 9), rand(0, 2), rand(3, 5), s * .5, s * 2.4, .09, .085, .09, .55, .25, 0, 1, rand(-.4, .4)); break;
        case 'fire': P.add(T.FIRE, e.x + rand(-1, 1) * s * .3, e.y, e.z + rand(-1, 1) * s * .3, rand(-1, 1), rand(4, 8), rand(-1, 1), rand(.5, .9), s * .7, s * .8, 1, .9, .8, 1, .5); break;
        case 'plume': P.add(T.FIRE, e.x, e.y, e.z, rand(-2, 2), rand(18, 26), rand(-2, 2), rand(.9, 1.4), s * .5, s * 1.1, 1, .8, .7, 1, .4, 0, 1, rand(-1, 1)); if (Math.random() < .5) P.add(T.SMOKE, e.x, e.y + 14, e.z, rand(2, 6), rand(12, 18), rand(0, 4), rand(4, 7), s * .9, s * 3.6, .1, .09, .09, .6, .2, 0, 1, rand(-.3, .3)); break;
        case 'flare': P.add(T.FIRE, e.x, e.y + 2, e.z, rand(2, 5), rand(10, 16), rand(0, 2), rand(.8, 1.4), s * .8, s * 1.6, 1.4, 1.1, .8, 1, .3, 0, 1, rand(-1, 1)); break;
        case 'stack': P.add(T.SMOKE, e.x, e.y + 2, e.z, rand(3, 6), rand(6, 10), rand(1, 3), rand(6, 9), s, s * 5, .14, .13, .135, .55, .12, 0, 1, rand(-.2, .2)); break;
        case 'steamL': P.add(T.SMOKE, e.x + rand(-.4, .4) * s, e.y, e.z + rand(-.4, .4) * s, rand(3, 6), rand(6, 9), rand(0, 2), rand(10, 14), s * .7, s * 2.2, .3, .29, .3, .4, .08, 0, 1, rand(-.1, .1)); break;
      } }
    for (const t of this.titans) { t.t += dt * .55; const w = t.t, st = Math.sin(w); t.L[0].rotation.x = st * .3; t.L[1].rotation.x = -st * .3; t.L[0].position.y = 92 + Math.max(0, Math.cos(w)) * 7; t.L[1].position.y = 92 + Math.max(0, -Math.cos(w)) * 7; t.b.position.y = Math.abs(Math.cos(w)) * 5; t.b.rotation.z = st * .03; const ph = (w * 9) % 500 - 250; t.g.position.set(t.x + Math.sin(t.h) * ph, -2, t.z + Math.cos(t.h) * ph);
      t.f -= dt; if (t.f < 0) { t.f = rand(3, 8); const s = t.g.scale.x, a = _p.set((Math.random() < .5 ? 24 : -24), 116, 72).applyMatrix4(t.g.matrixWorld), an = t.h + rand(-.4, .4), b = _q.set(a.x + Math.sin(an) * 900, rand(20, 240), a.z + Math.cos(an) * 900); G.fx.beam(a, b, 5 * s, [9, 1.8, .5], .7); P.add(T.FLARE, a.x, a.y, a.z, 0, 0, 0, .5, 70, 90, 6, 1.6, .5); } }
    if (!this.def.war) return; this.boomT -= dt; if (this.boomT < 0) { this.boomT = rand(.35, 2); const a = rand(6.28), d = rand(280, 700), x = Math.cos(a) * d, z = Math.sin(a) * d, s = rand(14, 40), y = rand(4, 60); P.add(T.FLARE, x, y, z, 0, 0, 0, .35, s * 3, s * 4, 5, 2, .6); for (let i = 0; i < 4; i++) P.add(T.FIRE, x + rand(-s, s) * .4, y + rand(0, s) * .5, z + rand(-s, s) * .4, rand(-6, 6), rand(4, 16), rand(-6, 6), rand(1, 1.9), s * .5, s, 1.2, 1, .8, 1, 1); if (Math.random() < .5) { const n = 5 + rand(8) | 0, dx = rand(-1, 1), dz = rand(-1, 1); for (let i = 0; i < n; i++) P.add(T.SPARK, x, y, z, dx * 190, rand(60, 130), dz * 190, 2.2, 1, .8, 7, 2.2, .5, 1, 0, -18, 2.2, 0, i * .09); } if (G.state === 'play' && Math.random() < .5) G.audio.play('boomFar', rand(.12, .35), rand(.7, 1.1), rand(-.8, .8)); }
  }
}
let PM = null; const PMATS = tex => PM ||= { m: uber(tex.metal, { scale: .1, instanced: true, cover: true }), c: uber(tex.concrete, { scale: .13, instanced: true, cover: true }) };
const CS = 20, GO = 340, GN = GO * 2 / CS, cell = v => { const i = Math.floor((v + GO) / CS); return i > 0 ? i < GN ? i : GN - 1 : 0; }, _ray = []; let stamp = 0;
const _res = {}, _p = new THREE.Vector3(), _q = new THREE.Vector3();
