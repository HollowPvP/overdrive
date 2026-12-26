// Hard-surface modelling kit: every primitive is chamfered, and chamfer faces carry an
// "edge" value which the uber-material turns into worn, bare metal.
import * as THREE from 'three';
import { rng } from './ctx.js';

export const PAL = {
  bone:   [[.80, .77, .70], .40, -1],
  bone2:  [[.56, .54, .50], .44, -1],
  orange: [[.86, .19, .025], .4, .15],
  black:  [[.035, .037, .042], .42, .55],
  frame:  [[.10, .105, .115], .4, .85],
  steel:  [[.27, .28, .30], .36, .92],
  chrome: [[.75, .77, .8], .12, 1],
  brass:  [[.62, .38, .13], .32, .95],
  rubber: [[.02, .02, .022], .8, 0],
  rust:   [[.23, .085, .035], .75, .3],
  hull:   [[.085, .088, .1], .4, .6],
  hull2:  [[.2, .19, .185], .48, .5],
  blood:  [[.42, .025, .018], .42, .2],
  olive:  [[.15, .15, .095], .55, .2],
  concrete: [[.27, .262, .25], .85, 0],
  concreteD: [[.15, .148, .147], .85, 0],
  metal:  [[.16, .165, .175], .5, .65],
  gun:    [[.235, .245, .275], .34, .8],
  gunD:   [[.115, .12, .14], .38, .8],
  metalD: [[.07, .075, .085], .5, .65],
  yellow: [[.75, .36, .03], .5, .1],
  tankW:  [[.5, .47, .42], .5, .2],
  teal:   [[.045, .17, .18], .5, .25],
  ice:    [[.34, .52, .62], .16, 0],
  snow:   [[.60, .67, .76], .88, 0],
  rock:   [[.10, .12, .15], .9, -1],
  sand:   [[.50, .36, .21], .92, -1],
  stone:  [[.42, .31, .19], .86, -1],
  stoneD: [[.25, .18, .11], .88, -1],
  gold:   [[.80, .50, .12], .26, .95],
  lapis:  [[.03, .10, .30], .35, .1],
  leaf:   [[.055, .15, .03], .7, -1],
  leaf2:  [[.12, .23, .045], .7, -1],
  bark:   [[.14, .09, .055], .92, -1],
  moss:   [[.10, .14, .06], .95, -1],
  ruinG:  [[.21, .215, .17], .9, -1],
  basalt: [[.055, .052, .055], .72, -1],
  obsid:  [[.018, .016, .022], .12, -2],
  crysB:  [[.12, .42, .75], .10, -2],
  crysP:  [[.45, .13, .70], .10, -2],
  cave:   [[.075, .085, .12], .85, -1],
  white:  [[.72, .73, .75], .42, .05],
  greyP:  [[.30, .32, .35], .45, .3],
  solar:  [[.02, .035, .12], .14, .6],
  foil:   [[.78, .52, .16], .30, .9],
  salt:   [[.72, .70, .68], .72, -1],
  red:    [[.55, .045, .025], .5, .02],
  pink:   [[.80, .33, .43], .8, -1],
  pink2:  [[.92, .60, .66], .8, -1],
  paper:  [[.78, .70, .56], .8, 0],
  wood:   [[.24, .13, .065], .72, -1],
  woodD:  [[.10, .055, .032], .75, -1],
  roofT:  [[.06, .085, .10], .5, .1],
  gothic: [[.17, .165, .185], .82, -1],
  gothD:  [[.085, .082, .098], .85, -1],
  iron:   [[.045, .045, .052], .45, .8],
  mesa:   [[.44, .17, .075], .92, -1],
  mesa2:  [[.56, .27, .13], .92, -1],
  mesaD:  [[.27, .095, .05], .93, -1],
  cream:  [[.78, .66, .46], .6, .02],
  purple: [[.22, .05, .38], .5, .05],
  mint:   [[.10, .46, .38], .5, .05],
  asph:   [[.05, .052, .06], .75, 0],
  redC:   [[.33, .05, .03], .55, .2],
  blueC:  [[.05, .10, .2], .55, .2],
};
const _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1), _t = new THREE.Matrix4();

const ICO = [0, 2, 3, 5].map(d => new THREE.IcosahedronGeometry(1, d));
export class Kit {
  constructor() {
    this.P = []; this.N = []; this.U = []; this.C = []; this.M = []; this.S = [];
    this.m = new THREE.Matrix4(); this.base = new THREE.Matrix4(); this.stack = [];
    this.set('steel'); this.def = null;
  }
  // material: palette name, optional emissive (negative = pilot energy colour)
  set(name, em = 0) { const p = PAL[name]; this.c = p[0]; this.r = p[1]; this.mt = p[2]; this.e = em; return this; }
  tint(k) { this.c = this.c.map(v => v * k); return this; }
  glow(rgb, i = 4) { this.c = rgb; this.r = .5; this.mt = 0; this.e = i; return this; }
  energy(i = 5) { this.c = [.3, .3, .3]; this.r = .4; this.mt = 0; this.e = -i; return this; }
  push(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { this.stack.push(this.base.clone()); this.base.multiply(_t.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(1, 1, 1))); return this; }
  pop() { this.base.copy(this.stack.pop()); this.m.copy(this.base); return this; }
  at(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { this.m.copy(this.base).multiply(_t.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(1, 1, 1))); return this; }
  _tri(a, b, c, edge, na, nb, nc) {
    if (this.def) { a = this.def(a); b = this.def(b); c = this.def(c); }
    _a.set(a[0], a[1], a[2]).applyMatrix4(this.m); _b.set(b[0], b[1], b[2]).applyMatrix4(this.m); _c.set(c[0], c[1], c[2]).applyMatrix4(this.m);
    const ux = _b.x - _a.x, uy = _b.y - _a.y, uz = _b.z - _a.z, vx = _c.x - _a.x, vy = _c.y - _a.y, vz = _c.z - _a.z;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-9) return; nx /= l; ny /= l; nz /= l;
    const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
    const vs = [_a, _b, _c], ns = [na, nb, nc];
    for (let i = 0; i < 3; i++) {
      const v = vs[i]; this.P.push(v.x, v.y, v.z);
      if (ns[i]) { _v.set(ns[i][0], ns[i][1], ns[i][2]).transformDirection(this.m); this.N.push(_v.x, _v.y, _v.z); } else this.N.push(nx, ny, nz);
      if (ay >= ax && ay >= az) this.U.push(v.x, v.z); else if (ax >= az) this.U.push(v.z, v.y); else this.U.push(v.x, v.y);
      this.C.push(this.c[0], this.c[1], this.c[2]); this.M.push(this.r, this.mt, this.e, edge);
    }
  }
  _quad(a, b, c, d, e, na, nb, nc, nd) { this._tri(a, b, c, e, na, nb, nc); this._tri(a, c, d, e, na, nc, nd); }
  // extruded polygon (XY profile, Z depth) with chamfered rims
  plate(prof, d, b = .05, edges) {
    this.S.push(this.P.length / 3);
    let area = 0; const n = prof.length;
    for (let i = 0; i < n; i++) { const p = prof[i], q = prof[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; }
    if (area < 0) { prof = prof.slice().reverse(); edges = null; }
    b = Math.min(b, d * .49);
    const ins = prof.map((p, i) => {
      const o = prof[(i + n - 1) % n], q = prof[(i + 1) % n];
      let e1x = p[0] - o[0], e1y = p[1] - o[1], e2x = q[0] - p[0], e2y = q[1] - p[1];
      const l1 = Math.hypot(e1x, e1y) || 1, l2 = Math.hypot(e2x, e2y) || 1; e1x /= l1; e1y /= l1; e2x /= l2; e2y /= l2;
      let nx = -e1y - e2y, ny = e1x + e2x; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      const k = b / Math.max(.45, nx * -e1y + ny * e1x); return [p[0] + nx * k, p[1] + ny * k];
    });
    const z = d / 2, z1 = z - b;
    const tris = THREE.ShapeUtils.triangulateShape(ins.map(p => new THREE.Vector2(p[0], p[1])), []);
    for (const [i, j, k] of tris) {
      this._tri([...ins[i], z], [...ins[j], z], [...ins[k], z], 0);
      this._tri([...ins[k], -z], [...ins[j], -z], [...ins[i], -z], 0);
    }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, p = prof[i], q = prof[j], a = ins[i], c = ins[j], e = edges ? edges[i] : 0;
      this._quad([p[0], p[1], -z1], [q[0], q[1], -z1], [q[0], q[1], z1], [p[0], p[1], z1], e);
      this._quad([p[0], p[1], z1], [q[0], q[1], z1], [c[0], c[1], z], [a[0], a[1], z], 1);
      this._quad([a[0], a[1], -z], [c[0], c[1], -z], [q[0], q[1], -z1], [p[0], p[1], -z1], 1);
    }
    return this;
  }
  // chamfered box; o: {tx,tz: top scale, bx,bz: bottom scale, sx,sz: top shear}
  box(w, h, d, b = .06, o) {
    b = Math.min(b, w * .3, h * .3, d * .3); const x = w / 2, y = h / 2;
    if (o) { const { tx = 1, tz = 1, bx = 1, bz = 1, sx = 0, sz = 0 } = o; this.def = p => { const t = p[1] / h + .5; return [p[0] * (bx + (tx - bx) * t) + sx * t, p[1], p[2] * (bz + (tz - bz) * t) + sz * t]; }; }
    this.plate([[-x + b, -y], [x - b, -y], [x, -y + b], [x, y - b], [x - b, y], [-x + b, y], [-x, y - b], [-x, -y + b]], d, b, [0, 1, 0, 1, 0, 1, 0, 1]);
    this.def = null; return this;
  }
  // plain unchamfered box, for tiny or distant pieces
  cube(w, h, d) {
    this.S.push(this.P.length / 3);
    const x = w / 2, y = h / 2, z = d / 2, v = [[-x, -y, -z], [x, -y, -z], [x, y, -z], [-x, y, -z], [-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]];
    for (const [a, b, c, e] of [[4, 5, 6, 7], [1, 0, 3, 2], [5, 1, 2, 6], [0, 4, 7, 3], [7, 6, 2, 3], [0, 1, 5, 4]]) this._quad(v[a], v[b], v[c], v[e], 0); return this;
  }
  // surface of revolution about Y; profile [[r,y,edge?],...] bottom to top
  lathe(pr, seg = 16, a0 = 0, a1 = Math.PI * 2) {
    this.S.push(this.P.length / 3);
    for (let i = 0; i < pr.length - 1; i++) {
      const [r0, y0] = pr[i], [r1, y1, ed = 0] = pr[i + 1]; const dy = y1 - y0, dr = r1 - r0, l = Math.hypot(dy, dr) || 1, nr = dy / l, ny = -dr / l;
      for (let s = 0; s < seg; s++) {
        const t0 = a0 + (a1 - a0) * s / seg, t1 = a0 + (a1 - a0) * (s + 1) / seg, c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1);
        const n0 = [c0 * nr, ny, s0 * nr], n1 = [c1 * nr, ny, s1 * nr];
        this._quad([c0 * r0, y0, s0 * r0], [c0 * r1, y1, s0 * r1], [c1 * r1, y1, s1 * r1], [c1 * r0, y0, s1 * r0], ed, n0, n0, n1, n1);
      }
    } return this;
  }
  cyl(r, h, seg = 14, b = .04, r2 = r) { const y = h / 2; b = Math.min(b, h * .4, r * .4, Math.max(r2 * .4, .001)); return this.lathe([[0, -y], [r - b, -y], [r, -y + b, 1], [r2, y - b], [r2 - b, y, 1], [0, y]], seg); }
  // open nozzle / barrel: outer wall, lip, inner wall
  nozzle(r0, r1, h, th = .08, seg = 16) { const y = h / 2; return this.lathe([[0, -y], [r0, -y], [r1, y], [r1 - th, y, 1], [r0 * .7, -y * .4], [0, -y * .4]], seg); }
  ring(r, th, h, seg = 20) { const y = h / 2; return this.lathe([[r - th, -y], [r, -y, 1], [r, y], [r - th, y, 1], [r - th, -y]], seg); }
  // (points are in the current frame: any earlier at() is dropped)
  tube(pts, r, seg = 7, sub = 5) {
    this.m.copy(this.base);
    this.S.push(this.P.length / 3);
    const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'catmullrom', .35); const n = (pts.length - 1) * sub, fr = cv.computeFrenetFrames(n), R = [];
    for (let i = 0; i <= n; i++) { const p = cv.getPointAt(i / n), N = fr.normals[i], B = fr.binormals[i], row = []; for (let s = 0; s <= seg; s++) { const a = s / seg * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), d = [N.x * c + B.x * q, N.y * c + B.y * q, N.z * c + B.z * q]; row.push([[p.x + d[0] * r, p.y + d[1] * r, p.z + d[2] * r], d]); } R.push(row); }
    for (let i = 0; i < n; i++) for (let s = 0; s < seg; s++) { const a = R[i][s], b = R[i][s + 1], c = R[i + 1][s + 1], d = R[i + 1][s]; this._quad(a[0], b[0], c[0], d[0], 0, a[1], b[1], c[1], d[1]); }
    return this;
  }
  // boulder: a sphere split along a dozen random cleavage planes, then weathered
  rock(r, sd = 1, sy = .75, det = 1) {
    this.S.push(this.P.length / 3); const p = ICO[det].attributes.position, R = rng((Math.abs(sd) * 7919 | 0) + 11), L = [], h = (x, y, z) => { const q = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return q - Math.floor(q); }, o = R() * 9; for (let i = 0; i < 13; i++) { const u = R() * 2 - 1, a = R() * 6.283, c = Math.sqrt(1 - u * u); L.push([c * Math.cos(a), u, c * Math.sin(a), .64 + R() * .28]); }
    const f = i => { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); let k = 1.06; for (const l of L) { const d = x * l[0] + y * l[1] + z * l[2]; if (d > .3) k = Math.min(k, l[3] / d); } k = r * (k * (1 + .05 * Math.sin(x * 5 + o) * Math.sin(y * 6 + o * 2) + .04 * Math.sin(z * 9 + x * 4 + o)) + .05 * h(Math.round(x * 50), Math.round(y * 50), Math.round(z * 50))); return [x * k, y * k * sy, z * k]; };
    for (let i = 0; i < p.count; i += 3) this._tri(f(i), f(i + 1), f(i + 2), 0); return this;
  }
  // cut gem: faceted prism with pointed ends, standing on y = 0
  gem(r, h, seg = 6, tip = .28, lean = 0) { this.S.push(this.P.length / 3); const R = [[0, -.4], [r * .8, 0], [r, h * (1 - tip) * .55], [r * .82, h * (1 - tip)], [0, h]], q = (i, s) => { const a = s / seg * Math.PI * 2, [e, y] = R[i]; return [Math.cos(a) * e + lean * y, y, Math.sin(a) * e]; }; for (let i = 0; i < 4; i++) for (let s = 0; s < seg; s++) this._quad(q(i, s), q(i + 1, s), q(i + 1, s + 1), q(i, s + 1), i === 2 ? .5 : 0); return this; }
  // foliage: loose leaves over an ellipsoid, shaded as one soft mass
  leaves(n, rx, ry, rz, size, sd = 1) {
    const R = rng(sd * 977 + 13); n = Math.round(n * 1.7); for (let i = 0; i < n; i++) {
      this.S.push(this.P.length / 3); const u = R() * 2 - 1, a = R() * 6.283, c = Math.sqrt(1 - u * u), N = [c * Math.cos(a), u, c * Math.sin(a)], k = .7 + .36 * R(), o = [N[0] * rx * k, N[1] * ry * k, N[2] * rz * k], s = size * .62 * (.6 + R() * .8), t = R() * 6.283;
      let e1 = Math.abs(N[1]) > .9 ? [1, 0, 0] : [-N[2], 0, N[0]]; const l = Math.hypot(...e1); e1 = e1.map(v => v / l); const e2 = [N[1] * e1[2] - N[2] * e1[1], N[2] * e1[0] - N[0] * e1[2], N[0] * e1[1] - N[1] * e1[0]], A = e1.map((v, q) => v * Math.cos(t) + e2[q] * Math.sin(t) + N[q] * (R() - .5) * .9), B = e1.map((v, q) => -v * Math.sin(t) + e2[q] * Math.cos(t) + N[q] * (R() - .5) * .9), P = (x, y, z) => [0, 1, 2].map(q => o[q] + A[q] * x * s + B[q] * y * s + N[q] * z * s);
      const v = [P(-1, 0, 0), P(0, -.42, .16), P(1, 0, 0), P(0, .42, .16)], n1 = [N[0] * .8, N[1] * .8 + .35, N[2] * .8], cc = this.c, j = .75 + R() * .5; this.c = cc.map(q => q * j); this._quad(v[0], v[1], v[2], v[3], 0, n1, n1, n1, n1); this._quad(v[3], v[2], v[1], v[0], 0, n1, n1, n1, n1); this.c = cc;
    } return this;
  }
  // straight bar between two points
  bar(a, b, w, round = false, seg = 8, r2 = w) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), l = A.distanceTo(B); if (l < 1e-4) return this;
    _q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    this.m.copy(this.base).multiply(_t.compose(A.add(B).multiplyScalar(.5), _q, _s.set(1, 1, 1)));
    return round ? this.cyl(w, l, seg, .02, r2) : this.cube(w, l, w);
  }
  mirrorX(fn) { fn(1); fn(-1); return this; }
  // scatter small mechanical detail over a w*h patch in the current push() frame facing +Z
  greeble(w, h, n, seed = 1, names = ['frame', 'steel', 'black'], depth = .12) {
    const r = rng(seed);
    for (let i = 0; i < n; i++) {
      const s = r(), bw = (.08 + r() * .22) * w, bh = (.06 + r() * .2) * h, x = (r() - .5) * (w - bw), y = (r() - .5) * (h - bh), d = depth * (.4 + r());
      this.set(names[(r() * names.length) | 0]).at(x, y, d / 2);
      if (s < .6) this.box(bw, bh, d, depth * .2); else if (s < .8) { this.at(x, y, d / 2, Math.PI / 2, 0, 0); this.cyl(Math.min(bw, bh) * .5, d * 1.3, 8, .02); } else { for (let k = 0; k < 4; k++) { this.at(x, y + (k - 1.5) * bh * .3, d / 2); this.cube(bw, bh * .14, d); } }
    } return this;
  }
  _build(tri) { // packed attributes: 40 bytes a vertex
    const n = tri.length * 3, P = new Float32Array(n * 3), N = new Int8Array(n * 4), U = new Float32Array(n * 2), C = new Uint8Array(n * 4), M = new Float32Array(n * 4); let o = 0;
    for (const t of tri) for (let i = t * 3; i < t * 3 + 3; i++, o++) { for (let k = 0; k < 3; k++) { P[o * 3 + k] = this.P[i * 3 + k]; N[o * 4 + k] = Math.round(this.N[i * 3 + k] * 127); C[o * 4 + k] = Math.min(255, Math.round(Math.sqrt(this.C[i * 3 + k]) * 255)); } U[o * 2] = this.U[i * 2]; U[o * 2 + 1] = this.U[i * 2 + 1]; for (let k = 0; k < 4; k++) M[o * 4 + k] = this.M[i * 4 + k]; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('aCol', new THREE.BufferAttribute(C, 4, true)); g.setAttribute('aMat', new THREE.Float16BufferAttribute(M, 4)); g.computeBoundingSphere(); return g;
  }
  // sol: first vertex of every primitive, so that a finished model can still be cut open solid by solid
  geo() { const g = this._build(Array.from({ length: this.P.length / 9 }, (_, i) => i)); g.userData.sol = Uint32Array.from([...this.S, this.P.length / 3]); this.P = this.N = this.U = this.C = this.M = null; return g; }
  // split into spatial cells so the camera and shadow frusta can cull them
  chunks(size) { const m = new Map(), n = this.P.length / 9; for (let i = 0; i < n; i++) { const k = Math.floor((this.P[i * 9] + this.P[i * 9 + 3] + this.P[i * 9 + 6]) / 3 / size) + '_' + Math.floor((this.P[i * 9 + 2] + this.P[i * 9 + 5] + this.P[i * 9 + 8]) / 3 / size); let a = m.get(k); if (!a) m.set(k, a = []); a.push(i); } const r = [...m.values()].map(t => this._build(t)); this.P = this.N = this.U = this.C = this.M = null; return r; }
}
