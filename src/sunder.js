// The end of an arena, after a boss wave or every five endless levels: the ground shakes, splits into slabs that drop from the rim inwards with everything
// standing on them, and everyone falls through into the next map. Timing comes from a shared seed, so co-op games match.
import * as THREE from 'three';
import { G, clamp, rand } from './ctx.js';
import { Kit } from './kit.js';
import { floorMaterial } from './materials.js';
import { THEMES } from './shaders.js';
import { T } from './particles.js';
import { drawRig } from './rig.js';
import { TWISTS, PRIZES, claim } from './routes.js';
const PIT = [[.7, 3.2, 7], [7, 2.7, .5]], TONE = ['#6fd0ff', '#ffae52'], WAIT = 28;
const N = 16, QUAKE = 2, GONE = -1e4, FALL = 42, SKY = 250, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), _m = new THREE.Matrix4(), _n = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = V(), _c = V();
const inside = (p, x, z) => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], k = (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]); if (Math.abs(k) < 1e-6) continue; if (s && Math.sign(k) !== s) return false; s = Math.sign(k); } return true; };
export class Sunder {
  constructor(tex) { this.tex = tex; this.on = this.deep = this.due = false; this.keep = []; }
  // o: the two ways on, seed: how the floor breaks, at: [x, z, angle] of the point between the pits
  start(o, seed, at = this.aim()) {
    if (this.on) return; const W = G.world, D = W.def; this.on = true; this.o = o; this.pickd = this.voted = undefined; this.votes = new Map(); this.brk = 1e9; this.out = 1e9; this.t = 0; this.pits = [-1, 1].map(s => ({ x: clamp(at[0] + Math.cos(at[2]) * 50 * s, -230, 230), z: clamp(at[1] - Math.sin(at[2]) * 50 * s, -230, 230) })); this.stage = 'quake'; this.k = 0; this.keep = []; let s = seed % 233280; const R = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    if (G.net) for (const p of G.net.people) p.in = false;
    const size = W.sea ? 3200 : D.floor?.size || 3200, H = this.H = Math.min(300, size / 2), C = this.C = H * 2 / N, P = []; this.cells = [];
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) P.push([-H + i * C + (i % N ? (R() - .5) * C * .62 : 0), -H + j * C + (j % N ? (R() - .5) * C * .62 : 0)]);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const at = (a, b) => P[(j + b) * (N + 1) + i + a], q = [at(0, 0), at(0, 1), at(1, 1), at(1, 0)], cx = -H + (i + .5) * C, cz = -H + (j + .5) * C, d = Math.max(Math.abs(cx), Math.abs(cz)) / H, w = R(), c = { i, j, x: cx, z: cz, at: Infinity, late: (1 - d) * 2.1 + w * 1.1 + .3, pit: this.pits.findIndex(p => Math.hypot(p.x - cx, p.z - cz) < C * .95), polys: R() < .5 ? [q] : R() < .5 ? [[q[0], q[1], q[2]], [q[0], q[2], q[3]]] : [[q[0], q[1], q[3]], [q[1], q[2], q[3]]], rx: (R() - .5) * .5, rz: (R() - .5) * .5, h: 9 + R() * 9, m: new THREE.Matrix4(), y: 0, own: [], go: false }; this.cells.push(c); }
    if (!W.sea) this.build(W, D, size, H);
    G.hud.toast(W.sea ? 'THE SEA IS OPENING' : 'THE GROUND IS GIVING WAY', 'TWO WAYS DOWN. PICK ONE', 'doom'); G.audio.play('horn', 1.2, .55); G.audio.play('quake', 1.2, .7); for (const d of G.enemies.drops) d.pull = true;
    if (!W.sea) { const p = G.me.pos; for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + R(); G.ground.crack(p.x + Math.sin(a) * 9, p.z + Math.cos(a) * 9, a, 190 + R() * 110, 3.4, { speed: 95, life: 9, col: [3.4, 1.1, .25], branch: .22 }); } }
  }
  aim() { const P = G.me, q = V(P.pos.x + Math.sin(P.yaw) * 62, 0, P.pos.z + Math.cos(P.yaw) * 62); return [clamp(q.x, -165, 165), clamp(q.z, -165, 165), P.yaw].map(v => Math.round(v * 100) / 100); }
  // the floor again, in pieces: a hole with rock walls, and the slabs that fill it
  build(W, D, size, H) {
    this.floor = W.floor; const F = D.floor || {}, mat = W.floor.material, g = this.root = new THREE.Group(); g.visible = false; W.root.add(g);
    const slab = this.slab = [], k = new Kit(), tp = [], add = (p, a, b, c) => { for (const q of [a, b, c]) tp.push(q[0], 0, q[1]); };
    for (const c of this.cells) for (const p of c.polys) { // seen from above the corners run anticlockwise
      const a0 = tp.length, b0 = k.P.length; let mx = 0, mz = 0; for (const q of p) { mx += q[0] / p.length; mz += q[1] / p.length; } const low = p.map(q => [mx + (q[0] - mx) * .74, -c.h, mz + (q[1] - mz) * .74]), mid = p.map(q => [mx + (q[0] - mx) * .97, -c.h * .45, mz + (q[1] - mz) * .97]), top = p.map(q => [q[0], 0, q[1]]), n = p.length; k.set('concreteD').at(0, 0, 0);
      for (let i = 1; i < n - 1; i++) { add(c, p[0], p[i], p[i + 1]); k._tri(low[0], low[i + 1], low[i], 0); } for (let i = 0; i < n; i++) { const j = (i + 1) % n; k._quad(top[j], top[i], mid[i], mid[j], 0); k._quad(mid[j], mid[i], low[i], low[j], 0); }
      slab.push({ c, a0, a1: tp.length, b0, b1: k.P.length });
    }
    const tg = new THREE.BufferGeometry(), nn = new Float32Array(tp.length), uv = new Float32Array(tp.length / 3 * 2); for (let i = 1; i < nn.length; i += 3) nn[i] = 1; for (let i = 0; i < uv.length / 2; i++) { uv[i * 2] = tp[i * 3]; uv[i * 2 + 1] = tp[i * 3 + 2]; } tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(tp), 3)); tg.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); tg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const kg = k.geo(), rock = W.mats.c; this.gs = [tg, kg]; this.base = [tg.attributes.position.array.slice(), kg.attributes.position.array.slice()]; for (const [ge, m] of [[tg, mat], [kg, rock]]) { const me = new THREE.Mesh(ge, m); me.frustumCulled = false; me.castShadow = me.receiveShadow = true; g.add(me); }
    if (size / 2 > H) {
      const w = size / 2 - H; for (const [x, z, a, b] of [[0, H + w / 2, size, w], [0, -H - w / 2, size, w], [H + w / 2, 0, w, H * 2], [-H - w / 2, 0, w, H * 2]]) { const me = new THREE.Mesh(new THREE.PlaneGeometry(a, b).rotateX(-Math.PI / 2).translate(x, 0, z), mat); me.receiveShadow = true; g.add(me); }
      const c = new Kit(); for (let s = 0; s < 4; s++) { c.push(0, 0, 0, 0, s * Math.PI / 2, 0); for (let y = 0; y < 7; y++) for (let i = 0; i < 12; i++) { const l = H * 2 / 12, o = y ? rand(-9, 5) : 1; c.set(y % 3 === 1 ? 'concrete' : 'concreteD').at(-H + (i + .5) * l, -y * 46 - 23.2, H + 20 + o, 0, rand(-.05, .05) * Math.min(1, y), 0).box(l + 5, 46, 40, .5); } c.pop(); } const me = new THREE.Mesh(c.geo(), rock); me.receiveShadow = true; me.frustumCulled = false; g.add(me);
    }
  }
  cell(x, z) { const i = clamp((x + this.H) / this.C | 0, 0, N - 1), j = clamp((z + this.H) / this.C | 0, 0, N - 1); return this.cells[j * N + i]; }
  // height of the ground under a point while it is coming apart
  level(x, z) {
    if (Math.abs(x) >= this.H || Math.abs(z) >= this.H) return this.t > this.brk + .3 ? GONE : 0; const o = this.cell(x, z); for (let r = 0; r < 9; r++) { const i = o.i + [0, 1, -1, 0, 0, 1, 1, -1, -1][r], j = o.j + [0, 0, 0, 1, -1, 1, -1, 1, -1][r]; if (i < 0 || j < 0 || i >= N || j >= N) continue; const c = this.cells[j * N + i]; for (const p of c.polys) if (inside(p, x, z)) return this.t - c.at > .85 ? GONE : c.y; } return o.y < -14 ? GONE : o.y;
  }
  // buildings, scenery and anything else on a slab that lets go
  release(c) {
    const W = G.world, L = this.C / 2 + .01, on = (x, z) => Math.abs(x - c.x) <= L && Math.abs(z - c.z) <= L; c.go = true; for (const o of W.cols) if (o.on && on((o.x0 + o.x1) / 2, (o.z0 + o.z1) / 2)) o.on = false;
    for (const p of W.props) if (p.alive && !p.sk && !(W.sea && !p.fix) && on(p.x, p.z)) { p.sk = p.m.clone(); c.own.push({ p }); }
    for (const s of W.structs) for (const b of s.stand) this.hook(b, c, on); for (const b of W.ruins.live) if (b.state === 'rest') this.hook(b, c, on); for (const m of this.lumps || []) if (!m.sk && on(m.at.x, m.at.z)) { m.sk = true; c.own.push({ m: m.me }); } for (const e of W.emit) if (on(e.x, e.z)) e.off = true;
    const p = G.me.pos, d = Math.hypot(c.x - p.x, c.z - p.z); if (d < 200) { const n = d < 90 ? 5 : 2; for (let i = 0; i < n; i++) W.ruins.dust(c.x + rand(-L, L), W.sea ? W.sea.y(c.x, c.z) : 1, c.z + rand(-L, L), 13, 2, 3.5, .8); if (this.k <= 0) { this.k = .09; G.audio.at(Math.random() < .5 ? 'boomL' : 'quake', c.x, 0, c.z, .9, rand(.6, .95)); G.fx.addShake(.5, c.x, 0, c.z); } }
  }
  hook(b, c, on) { if (b.gone || b.sk || !on(b.p.x, b.p.z)) return; b.sk = true; b.state = 'rest'; c.own.push({ b, p0: b.p.clone(), q0: b.q.clone() }); }
  open() {
    const W = G.world; this.stage = 'pits'; this.wait = WAIT; this.t0 = this.t; for (const c of this.cells) if (c.pit >= 0) c.at = this.t + .1 + Math.random() * .5; W.pit = W.sea ? null : this; if (this.root) { this.root.visible = true; this.floor.visible = false; } G.ground.clear(); G.fx.d.clear(); G.hud.toast('CHOOSE YOUR WAY DOWN', 'JUMP INTO A PIT', 'od'); if (W.sea) W.sea.pits = this.pits.map(p => [p.x, p.z, 0]); this.lumps = W.lumps.map(me => { me.geometry.computeBoundingBox(); return { me, at: me.geometry.boundingBox.getCenter(V()) }; }).filter(l => Math.max(Math.abs(l.at.x), Math.abs(l.at.z)) < this.H);
    this.rest = new THREE.Group(); const far = new Set([this.root, this.floor, W.sea?.mesh, ...W.farm, ...W.lumps, ...W.titans.map(t => t.g)]); for (const o of [...W.root.children]) if (!far.has(o) && !o.isLight && !(o.isMesh && !o.matrixAutoUpdate)) this.rest.add(o); W.root.add(this.rest);
    G.audio.play('boomL', 1.1, .6); G.fx.addShake(.8);
  }
  // somebody has jumped, or nobody would: everything goes
  drop() {
    if (this.stage !== 'pits') return; const W = G.world; G.net?.host && G.net.emit(['fall']); this.stage = 'fall'; this.brk = this.t; this.out = this.t + (this.votes.size && this.all() ? 2.9 : 5.8); for (const c of this.cells) if (c.at === Infinity) c.at = this.t + c.late; G.fx.d.clear(); W.vents = []; if (W.pit) W.ruins.chips = []; G.enemies.queue = []; G.enemies.waves = []; G.enemies.flak = []; G.combat.pool.push(...G.combat.ep); G.combat.ep.length = 0; for (const e of G.enemies.list) if (e.strikes) e.strikes = []; G.game.pools = []; G.audio.play('boomL', 1.2, .5); G.audio.play('quake', 1.3, .5); G.fx.addShake(1); G.gfx.shock(G.me.center, 160, .06, 1.2);
  }
  near(p) { const d = this.pits.map(q => Math.hypot(q.x - p.x, q.z - p.z)); return d[0] <= d[1] ? 0 : 1; }
  vote(id, i, name) { if (!this.on || this.votes.has(id)) return; this.votes.set(id, i); if (name) G.hud.tick(name + ' jumped for ' + THEMES[this.o[i].m].name, 2); const N = G.net; if (!N) this.drop(); else if (N.host) { if (this.all()) this.drop(); else this.wait = Math.min(this.wait, 5); } }
  all() { const N = G.net; return !N || [N.id, ...N.people.map(s => s.id)].every(id => this.votes.has(id)); }
  // most votes win; if nobody jumped, it is the pit most were closest to; the first to jump settles a tie
  settle() { const n = [0, 0], N = G.net; for (const v of this.votes.values()) n[v]++; if (!this.votes.size) for (const p of [G.me.pos, ...(N?.people || []).map(s => s.ally.pos)]) n[this.near(p)]++; const f = this.votes.values().next().value ?? this.near(G.me.pos); this.go(n[0] === n[1] ? f : n[0] > n[1] ? 0 : 1); const s = G.settings; if (Array.isArray(s.tour)) s.tour.push(this.o[1 - this.pickd].m); }
  go(i) { if (this.pickd !== undefined) return; this.pickd = i; if (G.net?.host) { G.net.emit(['go', i]); G.net.flush(); } }
  // the beams, and a sign over each pit
  signs() {
    const show = this.stage === 'pits' && this.voted === undefined && G.state === 'play', el = document.getElementById('pits'); if (el.hidden === show) el.hidden = !show; if (!show) return; const H = G.hud;
    this.pits.forEach((p, i) => { const o = this.o[i], c = PIT[i], b = el.children[i], y = G.world.sea ? -20 : -40; G.fx.s.add(p.x, y, p.z, p.x, 170, p.z, 3.2, c[0] * .22, c[1] * .22, c[2] * .22, 0); G.fx.s.add(p.x, y, p.z, p.x, 170, p.z, .7, c[0], c[1], c[2], 0); if (this.shown !== this.o) { b.style.setProperty('--c', TONE[i]); b.innerHTML = `<h4>${THEMES[o.m].name}</h4><p><b>${TWISTS[o.t][0]}</b> ${TWISTS[o.t][1]}</p><p class="rw">${PRIZES[o.r][0]}</p>`; } const [x, yy, ok] = H.proj(_v.set(p.x, 21, p.z)); const w = b.offsetWidth / 2 + 12, d = _v.set(p.x - G.cam.position.x, 0, p.z - G.cam.position.z), e = G.cam.matrixWorld.elements, r = d.x * e[0] + d.z * e[2]; b.style.transform = `translate(${clamp(ok ? x : r > 0 ? H.W : 0, w, H.W - w) - w + 12}px,${clamp(ok ? yy : H.H * .4, H.H * .2, H.H * .62) - b.offsetHeight / 2}px)`; }); this.shown = this.o;
  }
  update(dt) {
    if (!this.on) return; const t = this.t += dt, W = G.world, P = G.me, u = G.gfx.u; this.k -= dt;
    if (this.stage === 'drop') { P.inv = Math.max(P.inv, .3); for (const a of G.net?.allies || []) if (a.brain) a.inv = .3; u.ca = Math.max(u.ca, .04); if (P.pos.y > 30) { u.speed = .35; if (P.pos.y > 70) P.vel.y = -95; if (Math.random() < dt * 34) G.fx.s.add(P.pos.x + rand(-24, 24), P.pos.y + 10, P.pos.z + rand(-24, 24), P.pos.x + rand(-24, 24), P.pos.y - 30, P.pos.z + rand(-24, 24), .1, 1.2, 1.3, 1.5); if (this.k <= 0) { this.k = .07; const a = rand(6.28), r = rand(8, 60); W.ruins.chip(P.pos.x + Math.sin(a) * r, P.pos.y - rand(0, 30), P.pos.z + Math.cos(a) * r, 2, 9); } } if (P.ground || t > 7) this.land(); return; }
    const b = t - this.brk; G.fx.shake = Math.max(G.fx.shake, this.stage === 'quake' ? .2 + .4 * t / QUAKE : this.stage === 'pits' ? t - this.t0 < 1 ? .3 : 0 : b < 3.4 ? .42 : .16);
    if (this.stage === 'quake') { if (this.k <= 0) { this.k = .11; const a = rand(6.28), r = rand(20, 130), x = P.pos.x + Math.sin(a) * r, z = P.pos.z + Math.cos(a) * r; W.ruins.dust(x, W.sea ? W.sea.y(x, z) : .5, z, 7, 2, 5); if (Math.random() < .5) W.ruins.chip(x, 1, z, 3, 15); } if (t >= QUAKE) this.open(); else return; }
    this.signs(); if (this.stage === 'pits') {
      if (W.sea) for (const q of W.sea.pits) q[2] = 48 * Math.min(1, (t - this.t0) / 1.8) ** 1.5; const i = this.near(P.pos), q = this.pits[i], in_ = W.sea ? Math.hypot(q.x - P.pos.x, q.z - P.pos.z) < 15 && P.pos.y < -16 : P.pos.y < -7; if (in_ && !P.dead && this.voted === undefined) { this.voted = i; const n = G.net; if (n && !n.host) n.emit(['pit', i]); this.vote(n ? n.id : 0, i); G.audio.play('dash', 1, .6); } if ((!G.net || G.net.host) && (this.wait -= dt) <= 0) this.drop();
    } else if (W.sea) for (const q of W.sea.pits) q[2] = Math.max(0, q[2] - 20 * dt); this.deep = this.stage === 'fall' || P.pos.y < -3;
    if (W.sea && b > 0) W.sea.drop = 10 * b * b; for (const c of this.cells) { let s = W.sea ? c.at < 1e8 && b > 0 ? b : -9 : t - c.at; if (!(s >= -.5)) continue; if (s < 0) { if (!W.sea) c.m.makeTranslation(0, rand(-.25, .12), 0); continue; } if (!c.go) this.release(c); c.y = W.sea ? -W.sea.drop / (1 + (c.x * c.x + c.z * c.z) / 16900) - 7 * Math.max(0, t - c.at) ** 2 : -.5 * FALL * s * s; if (W.sea) s = Math.max(0, t - c.at); const a = Math.min(s, 3); _q.setFromEuler(_e.set(c.rx * a, 0, c.rz * a)); c.m.compose(_v.set(c.x, c.y, c.z), _q, _c.set(1, 1, 1)).multiply(_n.makeTranslation(-c.x, 0, -c.z)); this.carry(c); }
    if (this.root) this.move(t); const s = b - 1.6; if (s > 0) this.rest.position.y = -.5 * FALL * s * s;
    if (b > 3) for (const b of W.ruins.live) if (!b.gone && !b.sk) { b.p.y -= 60 * dt; }
    if (this.stage === 'fall' || this.voted !== undefined) P.inv = Math.max(P.inv, .5); if (this.stage === 'fall') if (G.net) for (const a of G.net.allies) if (a.brain) { a.inv = .5; if (b > 3.1) a.brain.up = 0; }
    // nobody gets to hover over the hole
    if (b > 3.1 || this.voted !== undefined) { P.grap = null; if (!W.sea) P.vel.y = Math.max(P.pos.y < -240 ? -4 : this.stage === 'pits' && P.pos.y < -50 ? -14 : G.net ? -55 : -95, Math.min(P.vel.y, 8) - 190 * dt); else { const l = Math.hypot(P.pos.x, P.pos.z) || 1; P.vel.x -= P.pos.x / l * 90 * dt; P.vel.z -= P.pos.z / l * 90 * dt; } }
    if (P.pos.y < -12) { u.speed = .6; if (Math.random() < dt * 60) G.fx.p.add(T.DUST, P.pos.x + rand(-40, 40), P.pos.y - 60, P.pos.z + rand(-40, 40), 0, rand(5, 20), 0, 1.6, 8, 20, ...W.dustC, .5, .4, 0, 1, 0); } u.fade = Math.max(u.fade, clamp((t - this.out) / 1 + 1, 0, 1)); if (t >= this.out - .3 && this.pickd === undefined && (!G.net || G.net.host)) this.settle(); if (t >= this.out && this.pickd !== undefined) this.due = true;
  }
  carry(c) { for (const o of c.own) { if (o.p) { o.p.m.multiplyMatrices(c.m, o.p.sk); if (c.y < -350) o.p.alive = false; } else if (o.m) { o.m.matrix.copy(c.m); o.m.matrixWorldNeedsUpdate = true; } else if (!o.b.gone) { o.b.p.copy(o.p0).applyMatrix4(c.m); o.b.q.setFromRotationMatrix(c.m).multiply(o.q0); o.b.place(); } } }
  move() { for (let g = 0; g < 2; g++) { const a = this.gs[g].attributes.position, d = a.array, b = this.base[g]; for (const s of this.slab) { if (this.t < s.c.at - .5 || s.c.y < -900) continue; const e = s.c.m.elements, n = g ? s.b1 : s.a1; for (let i = g ? s.b0 : s.a0; i < n; i += 3) { const x = b[i], y = b[i + 1], z = b[i + 2]; d[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; d[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; d[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; } } a.needsUpdate = true; } }
  // machines go down with the ground; true while one is falling
  held(e, dt) {
    if (!['fall', 'pits'].includes(this.stage) || !this.on) return false; if (!e.sk) { const W = G.world, b = this.t - this.brk; if (this.stage === 'pits' && (e.F.fly || W.sea || this.level(e.p.x, e.p.z) > GONE)) return false; if (e.F.fly || W.sea ? b < 2.9 : this.level(e.p.x, e.p.z) > GONE) { if (!e.F.fly) e.p.y += W.groundAt(e.p.x, e.p.z, e.p.y + 3) - e.p.y > -30 ? (W.groundAt(e.p.x, e.p.z, e.p.y + 3) - e.p.y) * Math.min(1, 9 * dt) : 0; e.vel.multiplyScalar(Math.exp(-4 * dt)); G.enemies.pose(e, dt); drawRig(e.rig, e.flash * .8, 0, e.glow); return true; } e.sk = [e.vel.y > 0 ? 0 : -9, rand(-.7, .7), rand(-.7, .7)]; } const s = e.sk; s[0] = Math.max(-120, s[0] - 70 * dt); e.p.y += s[0] * dt; e.vel.set(0, s[0], 0); e.pitch = (e.pitch || 0) + s[1] * dt; e.roll = (e.roll || 0) + s[2] * dt; G.enemies.pose(e, dt); drawRig(e.rig, e.flash * .8, 0, e.glow); return true;
  }
  // called between frames, with the screen black
  swap() {
    this.due = false; const g = G.game, P = G.me, won = this.o[this.pickd]; this.id = won.m; this.keep = G.enemies.list.filter(e => e.boss && !e.dead && !e.dying).map(e => [e.type, e.hp / e.max, e.tier]); const n = G.net; if (P.down) P.rise(.5); this.clean(); G.setArena(this.id); g.pools = []; g.regrow = 0; P.drop(); this.high(P); P.vel.set(0, -95, 0); P.pitch = -.62; P.camP.copy(P.pos);
    if (n) for (const a of n.allies) { a.reset(n.spot(a.id)); a.brain?.drop(); this.high(a); a.np.copy(a.pos); if (a.brain) a.brain.v.y = -80; } this.on = true; this.prize = won; this.stage = 'drop'; this.t = 0; this.k = 0; G.warm(); G.gfx.u.fade = 1; G.audio.play('deploy', .8); n?.emit(['in']); G.hud.toast(THEMES[this.id].name.toUpperCase(), THEMES[this.id].sub, '');
  }
  high(a) { a.pos.y = SKY; a.center.set(a.pos.x, SKY + 5, a.pos.z); }
  land() { this.on = false; claim(this.prize); const P = G.me, { x, y, z } = P.pos; P.inv = Math.max(P.inv, 1.2); G.fx.addShake(1); G.fx.dust(x, y, z, 0, 0, 5, 22); G.gfx.shock(P.pos, 120, .05, .9); G.audio.play('boomL', .9, .8); if (!G.world.sea) { for (let i = 0; i < 7; i++) G.ground.crack(x, z, i / 7 * 6.283 + rand(.5), rand(16, 30), 1.4, { col: [2.4, 1.2, .5], life: 6 }); G.fx.d.add(x, y, z, 20); } G.game.arrive(this.keep); this.keep = []; }
  clean() { this.on = this.deep = false; document.getElementById('pits').hidden = true; this.root = this.floor = this.rest = this.gs = this.base = this.slab = null; this.lumps = this.cells = null; }
  // a run that ends halfway needs its arena put back together
  stop() { if (!this.on && !this.due) return; const hole = this.deep; this.due = false; this.clean(); if (hole) { const k = G.world.kind; G.world.kind = ''; G.setArena(k); } }
}
