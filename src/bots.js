// Bot pilots for empty co-op seats. A bot is an Ally whose machine is flown here, on the host, instead of by a person:
// it draws the same shots a partner would, and its hits are worked out from distance and line of sight.
import * as THREE from 'three';
import { G, clamp, damp, dampAngle, rand, pick, diff } from './ctx.js';
import { FRAMES } from './mech.js';
const V = () => new THREE.Vector3(), _a = V(), _b = V(), _d = V();
// marker colours by seat
export const TINT = ['#ffb05c', '#6df59a', '#6cc4ff', '#ff7ec2'];
export const NAMES = ['Axle', 'Moth', 'Flint', 'Juno', 'Brack', 'Sable'];
// distance it likes to fight at, how far its gun carries, damage a second, how much of its time it spends flying
const WAY = { vanguard: [46, 170, 250, .4], bastion: [30, 120, 270, .12], lynx: [26, 58, 300, .75], ronin: [9, 17, 330, .35], longbow: [92, 260, 230, .3] };
export class Brain {
  constructor(a) { this.a = a; this.reset(); }
  reset() { const f = this.f = this.a.mech.frame, S = this.S = FRAMES[f].st; this.W = WAY[f]; this.max = (S.hp || 1000) + (S.armor || 500) * .8; this.hp = this.max * this.tough; this.v = V(); this.e = null; this.tT = 0; this.side = Math.random() < .5 ? 1 : -1; this.sT = rand(2, 4); this.gun = 0; this.hitT = 0; this.sec = rand(1, 3); this.air = 0; this.up = 0; this.dash = 0; this.dcd = 1; this.look = 0; this.los = false; this.hurtT = 9; this.ult = rand(0, 35); this.od = 0; this.q = 0; this.ground = true; this.rv = 0; this.a.inv = 0; }
  // arriving on a new battlefield
  drop() { this.v.set(0, 0, 0); this.e = null; this.dash = this.up = 0; this.a.pos.y = 0; }
  get tough() { return 1 + .075 * (G.game.wave - 1); }
  // keeps pace with the machines it is fighting
  get power() { const w = G.game.wave, n = this.a.ts0 || 0; return (1 + .115 * (w - 1) + .0045 * (w - 1) ** 2) ** .92 * [1.15, 1, .9][diff()] * (this.od > 0 ? 1.4 : 1) * (1 + .1 * n); }
  hurt(d) {
    const a = this.a; if (a.dead) return false; if (a.inv > 0) return false; this.hurtT = 0; this.hp -= d * .62 * (1 - (this.S.res || 0)) * [.65, 1, 1.3][diff()] * (1 - .12 * (a.wd || 0)); G.fx.sparks(a.center.x + rand(-1, 1), a.center.y + rand(-1, 2), a.center.z + rand(-1, 1), 0, .5, 0, 5, 26);
    if (this.hp <= 0) { this.hp = 0; this.od = 0; this.rv = 0; } return true;
  }
  rise(f) { if (this.hp > 0) return; this.hp = this.max * this.tough * f; this.a.inv = 2.5; this.v.y = 14; }
  hit(e, d, o) { if (!e || e.dead || e.dying) return; const k = this.power * (1 - .5 * (e.armor || 0)) * (e.pingT > G.time ? 1 + e.pingK : 1) * G.enemies.cover(e, this.a.center); this.ult = Math.min(100, this.ult + 1.1); G.enemies.damage(e, d * k, { net: true, by: this.a.id, aux: true, x: e.c.x, y: e.c.y, z: e.c.z, ...o }); }
  area(x, y, z, r, d, o) { _d.set(x, y, z); G.enemies.within(_d.clone(), r, e => this.hit(e, d * (1 - .5 * clamp((e.c.distanceTo(_d) - e.r) / r, 0, 1)), { knock: 18, dx: e.c.x - x, dy: 4, dz: e.c.z - z, blast: true, ...o })); }
  later(t, f) { G.sup.later.push([t, () => { if (G.net) f(); }]); }
  say(m) { G.net.say(this.a.id, m); }
  choose() {
    const c = this.a.center; let b = null, bs = 1e9; for (const e of G.enemies.list) { if (e.dead || e.dying || e.hid || e.cut) continue; let s = e.c.distanceTo(c) * rand(.8, 1.2); if (e.pingT > G.time) s *= .3; if (e.type === 'mender') s *= .6; if (e.boss) s *= .75; if (this.f === 'ronin' && e.F.fly && !e.boss) s *= 1.7; if (s < bs) { bs = s; b = e; } } this.e = b; this.tT = rand(1.4, 3);
  }
  think(dt) {
    const a = this.a, c = a.center, v = this.v, net = G.net, W = G.world, S = this.S; a.inv = Math.max(0, a.inv - dt); let fl = 0;
    if (this.hp <= 0) { v.x *= Math.exp(-4 * dt); v.z *= Math.exp(-4 * dt); v.y -= 70 * dt; this.ground = W.move(a.pos, v, dt, 2.1, 8.6, 1.6).ground; this.end((this.ground ? 1 : 0) | 32); return; }
    this.hurtT += dt; const top = this.max * this.tough; if (this.hurtT > 3) this.hp = Math.min(top, this.hp + top * .05 * dt); for (const k of ['dcd', 'dash', 'od', 'up']) this[k] -= dt; this.ult = Math.min(100, this.ult + dt * 1.3);
    if ((this.tT -= dt) <= 0 || !this.e || this.e.dead || this.e.dying || this.e.hid) this.choose(); const e = this.e, far = e ? e.c.distanceTo(c) - Math.min(e.r, 12) : 999;
    // where to be: next to somebody who is down, then near the crew, then at fighting distance
    const down = net.fallen(a), lead = net.leader(a); let gx = a.pos.x, gz = a.pos.z, run = false, fix = false; a.rt = -1;
    if (down) { const l = down.pos.distanceTo(a.pos); gx = down.pos.x; gz = down.pos.z; run = l > 24; if (l < 9) { gx = a.pos.x; gz = a.pos.z; } if (l < 13) { fix = true; a.rt = down.id; this.rv = Math.min(1, this.rv + dt / 3.2); if (Math.random() < dt * 16) G.fx.bolt(c.x, c.y, c.z, down.center.x + rand(-2, 2), down.center.y + rand(-3, 2), down.center.z + rand(-2, 2), .8, 5, 1.6, .12, .12); if (this.rv >= 1) { this.rv = 0; net.repaired(down.id, a.id); } } }
    else if (lead && lead.pos.distanceTo(a.pos) > 120) { gx = lead.pos.x; gz = lead.pos.z; run = true; }
    else if (e) { if ((this.sT -= dt) <= 0) { this.sT = rand(1.6, 4); if (Math.random() < .6) this.side *= -1; } const dx = a.pos.x - e.p.x, dz = a.pos.z - e.p.z, l = Math.hypot(dx, dz) || 1, R = this.W[0] + Math.min(e.r, 14), t = Math.atan2(dx, dz) + this.side * (this.f === 'ronin' ? .15 : .55); gx = e.p.x + Math.sin(t) * R; gz = e.p.z + Math.cos(t) * R; run = Math.abs(l - R) > 16; }
    else if (lead) { gx = lead.pos.x + this.side * 14; gz = lead.pos.z - 8; }
    if (!fix) this.rv = Math.max(0, this.rv - dt); for (const o of net.allies) if (o !== a && !o.dead) { const x = a.pos.x - o.pos.x, z = a.pos.z - o.pos.z, l = Math.hypot(x, z); if (l < 12 && l > .1) { gx += x / l * 12; gz += z / l * 12; } }
    let wx = gx - a.pos.x, wz = gz - a.pos.z; const wl = Math.hypot(wx, wz), sp = (wl < 3 ? 0 : run || this.f === 'lynx' ? 60 : 38) * (S.boost || 1) * (this.od > 0 ? 1.2 : 1); wx /= wl || 1; wz /= wl || 1; if (sp > 45) fl |= 2;
    // what is about to hit it
    if ((this.look -= dt) <= 0) { this.look = .14; if (e) this.los = W.clear(c.x, c.y + 1, c.z, e.c.x, e.c.y, e.c.z); if (this.dcd <= 0) for (const p of G.combat.ep) { _a.subVectors(c, p.p); const l = _a.length(); if (l < 26 && _a.dot(p.v) / (l * (p.v.length() || 1)) > .93) { if (Math.random() < .55) { this.dcd = rand(1, 1.8); this.dash = .17; a.inv = Math.max(a.inv, .26); const s = this.side; _b.set(p.v.z * s, 0, -p.v.x * s).normalize(); v.x = _b.x * 122; v.z = _b.z * 122; } else this.dcd = .4; break; } } for (const w of G.enemies.waves) { const l = Math.hypot(a.pos.x - w.x, a.pos.z - w.z) - w.r; if (l > 0 && l < 16 && this.ground) this.up = .5; } }
    if (this.dash > 0) fl |= 4; else { const k = 1 - Math.exp(-(this.ground ? 9 : 5) * dt); v.x += (wx * sp - v.x) * k; v.z += (wz * sp - v.z) * k; }
    // jump jets: now and then, and whenever the target is above it
    const high = e && e.c.y - c.y > (this.f === 'ronin' ? 4 : 26) && far < 110; if (this.ground && this.up <= 0 && !fix && (high || Math.random() < dt * this.W[3] * .8)) { this.up = high ? 1.1 : rand(.5, 1.8); v.y = 28; this.ground = false; G.fx.dust(a.pos.x, a.pos.y, a.pos.z, 0, 0, 1.4, 5); } if (this.up > 0) { v.y = Math.min(v.y + 120 * dt, 26); if (a.pos.y > 60) this.up = 0; fl |= 8; this.ground = false; } else v.y = Math.max(v.y - 66 * dt, -80);
    const m = W.move(a.pos, v, dt, 2.1, 8.6, this.ground ? 1.6 : 1.1); this.ground = m.ground; if (m.wall > 12 && !fix) { this.side *= -1; this.up = Math.max(this.up, .7); }
    // guns
    if (e && !fix) { a.aim.lerp(_a.copy(e.c).addScaledVector(e.vel, .1), 1 - Math.exp(-11 * dt)); this.fire(e, far, dt); } if (this.ult >= 100 && e && this.od <= 0 && !fix && this.los && far < 130) { let n = 0; G.enemies.within(c, 95, () => n++); if (e.boss || n > 4 || e.type === 'siege') this.unleash(); }
    if (this.od > 0) fl |= 16; this.end(fl | (this.ground ? 1 : 0) | (this.trig ? 192 : 0));
  }
  // hands the result to the drawing side, which is the same one a human partner uses
  end(fl) { const a = this.a; a.vel.copy(this.v); a.center.set(a.pos.x, a.pos.y + 5, a.pos.z); a.flags(fl); a.hp = this.hp / (this.max * this.tough); a.ar = 0; a.rv = this.rv; }
  fire(e, far, dt) {
    const a = this.a, m = a.mech, f = this.f, W = this.W, on = this.los && far < W[1], od = this.od > 0 ? 1 : 0; this.gun -= dt * (od ? 1.4 : 1); this.sec -= dt * (od ? 1.8 : 1); this.trig = on && (f === 'vanguard' || f === 'bastion'); if (!on) return; const q = this.q, P = p => [p.x, p.y, p.z].map(x => Math.round(x * 100) / 100), aim = (o, s, k) => { _b.subVectors(a.aim, o).normalize(); _b.x += rand(-s, s); _b.y += rand(-s, s); _b.z += rand(-s, s); return _b.normalize().multiplyScalar(k); };
    if (this.gun <= 0) {
      this.q = 1 - q; if (f === 'vanguard' || f === 'bastion') { this.gun = .075; const o = m.muzzle(q, _a).clone(); this.say(['a', 'vulcan', P(o), P(aim(o, .02, 430)), 0, od]); if ((this.hitT += .075) >= .3) { this.hitT = 0; this.later(far / 430, () => this.hit(e, W[2] * .3 * rand(.6, 1.2) * clamp(1.3 - far / 200, .4, 1))); } }
      else if (f === 'lynx') { this.gun = .5; const o = m.muzzle(q, _a).clone(); this.say(['sg', P(o), P(aim(o, .02, 1)), od]); this.later(.08, () => { this.hit(e, W[2] * .5 * clamp(1.35 - far / 70, .35, 1.2), { knock: 10, dx: e.c.x - o.x, dy: 1, dz: e.c.z - o.z }); }); }
      else if (f === 'ronin') { this.gun = .42; this.say(['sl', q]); this.later(.12, () => { const c = a.center; G.enemies.within(c, 17, t => { this.hit(t, W[2] * .42, { knock: 34, dx: t.c.x - c.x, dy: 3, dz: t.c.z - c.z, w: 'blade' }); G.fx.impact(t.c.x, t.c.y, t.c.z, 0, .5, 0, 2); }); }); }
      else { this.gun = .36; const o = m.muzzle(0, _a).clone(); this.say(['a', 'plasma', P(o), P(aim(o, .006, 150)), 0, od]); this.later(far / 150, () => this.area(e.c.x, e.c.y, e.c.z, 9, W[2] * .36)); }
    }
    if (this.sec > 0) return; const c = a.center;
    if (f === 'vanguard') { this.sec = 4.2; const l = G.enemies.list.filter(t => !t.dead && !t.hid && t.c.distanceTo(c) < 220); for (let i = 0; i < 6; i++) this.later(i * .06, () => { const t = pick(l); if (!t || t.dead) return; this.say(['a', 'missile', P(_a.set(c.x + rand(-2, 2), c.y + 3, c.z)), [rand(-20, 20), rand(40, 60), rand(-20, 20)], t.id, od]); this.later(.7 + t.c.distanceTo(c) / 160, () => this.area(t.c.x, t.c.y, t.c.z, 7, 85)); }); }
    else if (f === 'lynx') { this.sec = 4.4; for (let i = 0; i < 6; i++) this.later(i * .06, () => { const o = _a.set(c.x + (i % 2 ? 1.6 : -1.6), c.y + 3.5, c.z), d = e.c.distanceTo(o); this.say(['a', 'rocket', P(o), P(aim(o, .04, 105)), 0, od]); this.later(d / 175, () => this.area(e.c.x + rand(-4, 4), e.c.y, e.c.z + rand(-4, 4), 8, 75)); }); }
    else if (f === 'longbow') { this.sec = 3.4; const l = G.enemies.list.filter(t => !t.dead && !t.hid && t.c.distanceTo(c) < 260).sort((x, y) => x.c.distanceTo(e.c) - y.c.distanceTo(e.c)).slice(0, 4); l.forEach((t, i) => this.later(i * .07, () => { if (t.dead) return; const o = m.muzzle(1, _a).clone(); _b.subVectors(t.c, o).normalize(); this.say(['r', P(o), P(_b).map((x, k) => _b.getComponent(k)), .62, od]); this.hit(t, 210, { knock: 20, dx: _b.x, dy: _b.y, dz: _b.z, w: 'rail' }); })); }
    else if (f === 'bastion') { let n = 0; G.enemies.within(a.pos, 20, () => n++); if (n && this.ground) { this.sec = 3; this.v.y = 26; this.up = 0; this.later(.55, () => { if (a.dead) return; const p = a.pos; this.say(['sm', P(p), 24]); this.area(p.x, p.y + 1, p.z, 24, 300, { knock: 46 }); }); } else this.sec = .3; }
    else { this.sec = 2.6; if (far > 20 && far < 120) { _b.subVectors(e.c, c).normalize(); this.v.copy(_b.multiplyScalar(112)); this.v.y = Math.max(this.v.y, 8); this.dash = Math.min(.8, far / 125); this.ground = false; this.dcd = .6; } }
  }
  unleash() {
    this.ult = 0; this.od = 8; const e = this.e, n = this.f === 'longbow' ? 5 : 3; for (let i = 0; i < n; i++) this.later(1.3 + i * .45, () => { if (this.a.dead) return; const q = this.e || e, p = q.c.clone(); if (!i && G.world.structs) { const s = G.world.structs.find(s => !s.down && Math.hypot(s.x - p.x, s.z - p.z) < 26); if (s) G.world.ruins.collapse(s, { x: (s.x - this.a.pos.x) / 60, z: (s.z - this.a.pos.z) / 60 }); } G.enemies.within(p, 48, t => { if (!t.dying) G.enemies.damage(t, (900 + t.max * (t.boss ? .02 : t.type === 'siege' ? .3 : .75)) * 2 / n, { net: true, by: this.a.id, aux: true, blast: true, x: t.c.x, y: t.c.y, z: t.c.z, knock: 40, dx: t.c.x - p.x, dy: 16, dz: t.c.z - p.z }); }); });
    if (this.f === 'bastion') { this.v.y = 44; this.up = .5; } this.say(['su', FRAMES[this.f].sp, Math.round(Math.random() * 1e4) / 1e4]);
  }
}
