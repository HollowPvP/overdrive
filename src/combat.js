// Weapons, projectiles, damage application.
import * as THREE from 'three';
import { G, clamp, lerp, rand, pick } from './ctx.js';
import { energy } from './materials.js';
import { T } from './particles.js';
import { ARMW, SHW } from './mech.js';
export const WEAPONS = {
  vulcan: { name: 'VULCAN CANNON', short: 'VULCAN', tag: 'XM-90 ROTARY', mag: 160, reload: 1.35, desc: 'Six-barrel rotary. Spins up into a wall of tracer.', dps: 5, rng: 3, pow: 2 },
  rail: { name: 'HEAVY RAILGUN', short: 'RAILGUN', tag: 'KESTREL-9 LINEAR', mag: 4, reload: 1.8, desc: 'Hold to charge. Punches through every machine in line.', dps: 3, rng: 5, pow: 5 },
  shot: { name: 'SIEGE SHOTGUN', short: 'SHOTGUN', tag: 'HB-4 QUADBORE', mag: 8, reload: .27, shell: true, desc: 'Four bores, one trigger. Get close, stay close.', dps: 4, rng: 1, pow: 4 },
  plasma: { name: 'PLASMA CANNON', short: 'PLASMA', tag: 'SOL-3 CASTER', heat: true, desc: 'Slow, incandescent, explosive. Runs on heat, not magazines.', dps: 4, rng: 3, pow: 4 },
  missile: { name: 'MISSILE BARRAGE', short: 'MISSILES', tag: 'HYDRA VLS', cd: 3.4, desc: 'Hold to paint targets, release to launch the salvo.', dps: 4, rng: 5, pow: 3 },
  rocket: { name: 'ROCKET PODS', short: 'ROCKETS', tag: 'HAILSTORM-7', cd: 3.8, desc: 'Ripple-fired unguided rockets. Erases groups.', dps: 4, rng: 3, pow: 4 },
};
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _m = new THREE.Vector3();
export class Combat {
  constructor() { this.pp = []; this.ep = []; this.pool = []; }
  reset() { this.pool.push(...this.pp, ...this.ep); this.pp.length = this.ep.length = 0; const mk = () => Object.fromEntries(ARMW.map(w => [w, { ammo: this.magOf(w), rl: 0, cd: 0, heat: 0, over: 0, chg: 0, spin: 0 }])); this.arm = [mk(), mk()]; this.sh = [0, 1].map(() => ({ cd: 0, max: 1, locks: [], lt: 0, q: 0, qt: 0, hold: false })); }
  magOf(w) { return WEAPONS[w].mag ? Math.round(WEAPONS[w].mag * (G.S?.mag ?? 1)) : 0; }
  instantReload(f) { for (const q of [0, 1]) { const w = G.player.arms[q], s = this.arm[q][w]; if (WEAPONS[w].mag) s.ammo = Math.min(this.magOf(w), Math.ceil(s.ammo + this.magOf(w) * f)); s.heat *= 1 - f; } }
  get() { return this.pool.pop() || { p: new THREE.Vector3(), v: new THREE.Vector3(), o: new THREE.Vector3() }; }
  dirTo(from, spread) { const P = G.player; _d.subVectors(P.aim, from); if (_d.dot(P.dir) < 2) _d.copy(P.dir); _d.normalize(); if (spread) { _d.x += rand(-spread, spread); _d.y += rand(-spread, spread); _d.z += rand(-spread, spread); _d.normalize(); } return _d; }
  lead(from, speed) { const P = G.player, e = P.aimE; if (e && !e.dead && e.vel) { const t = from.distanceTo(P.aim) / speed; P.aim.addScaledVector(e.vel, Math.min(t, .8)); } }
  shoot(o) { const p = this.get(); p.p.copy(o.p); p.v.copy(o.v); p.o.copy(o.p); p.t = 0; p.life = o.life ?? 2; p.dmg = o.dmg; p.k = o.k; p.r = o.r ?? .2; p.blast = o.blast ?? 0; p.c = o.c; p.w = o.w; p.tgt = o.tgt ?? null; p.turn = o.turn ?? 0; p.acc = o.acc ?? 0; p.max = o.max ?? 0; p.g = o.g ?? 0; p.st = 0; p.seed = Math.random() * 9; p.near = false; p.hp = o.hp ?? 0; p.dead = false; p.pierce = o.pierce ?? 0; p.len = o.len ?? 9; p.wide = o.wide ?? .16; p.src = o.src ?? null; p.hits = null; p.bounce = o.bounce ?? 0; (o.foe ? this.ep : this.pp).push(p); return p; }
  // ------- player trigger logic -------
  weapons(dt, bot) {
    const I = G.input, P = G.player, S = G.S, od = P.odT > 0; const mb = bot ? bot.mb : I.mb, kd = c => bot ? bot.keys.has(c) : I.down(c), kp = c => bot ? bot.hit.has(c) : I.pressed(c);
    if (!bot) { for (let i = 0; i < 4; i++) if (kp('Digit' + (i + 1))) this.swap(1, ARMW[i]); if (I.wheel) this.swap(1, ARMW[(ARMW.indexOf(P.arms[1]) + (I.wheel > 0 ? 1 : 3)) % 4]); if (kp('KeyX')) this.swap(0, ARMW[(ARMW.indexOf(P.arms[0]) + 1) % 4]); if (kp('KeyR')) for (const q of [0, 1]) this.reload(q); }
    const rate = S.rate * (od ? 1.55 : 1); this.fireAny = false;
    for (const q of [1, 0]) { const w = P.arms[q], W = WEAPONS[w], s = this.arm[q][w], down = !!mb[q ? 0 : 2]; for (const o of ARMW) { const t = this.arm[q][o]; t.cd -= dt * rate; if (o !== w) { t.chg = 0; t.spin = 0; } if (WEAPONS[o].heat) { if (t.over > 0) { t.over -= dt; t.heat = Math.max(0, t.over / 1.9 * 100); if (t.over <= 0) { t.heat = 0; if (o === w) G.audio.play('reloadDone', .5); } } else if (t.cd < -.12) t.heat = Math.max(0, t.heat - 58 * S.reload * dt); } if (t.rl > 0) { t.rl -= dt * S.reload * (od ? 1.6 : 1); if (t.rl <= 0) { if (WEAPONS[o].shell) { t.ammo++; if (o === w) { G.audio.play('shell', .55, rand(.95, 1.05)); P.mech.pump[q] = .5; } if (t.ammo < this.magOf(o) && !(o === w && down && t.ammo > 2)) t.rl = WEAPONS[o].reload; } else { t.ammo = this.magOf(o); if (o === w) G.audio.play('reloadDone', .7); } } } }
      if (P.mech.swap[q] < .8) continue; this['f_' + w](q, s, down, dt, rate, od); if (W.mag && s.ammo <= 0 && s.rl <= 0) this.reload(q); }
    this.shoulder(0, kd('KeyQ'), dt, od); this.shoulder(1, kd('KeyE'), dt, od);
  }
  swap(q, w) { const P = G.player; if (P.arms[q] === w) return; this.arm[q][P.arms[q]].chg = 0; G.audio.stopLoop('charge' + q); P.arms[q] = w; P.mech.setWeapons([...P.arms], P.pods); G.audio.play('swap', .7); G.hud.weaponChanged(); }
  reload(q) { const w = G.player.arms[q], W = WEAPONS[w], s = this.arm[q][w]; if (!W.mag || s.rl > 0 || s.ammo >= this.magOf(w)) return; s.rl = W.reload; if (!W.shell) G.audio.play('reload', .6); }
  recoil(q, k, torso = 0) { const m = G.player.mech; m.rec[q].kick(k); m.torsoKick.kick(torso); }
  dm(d, crit = 0) { const S = G.S; return d * S.dmg * (G.player.odT > 0 ? S.odDmg : 1); }
  f_vulcan(q, s, down, dt, rate, od) {
    const P = G.player, m = P.mech; s.spin = clamp(s.spin + (down && s.ammo > 0 ? dt * 5.5 : -dt * 2.4), 0, 1); m.spinV[q] = Math.max(m.spinV[q], s.spin * 46); G.audio.loop('spin' + q, s.spin > .02, s.spin * .2, .5 + s.spin * .9); if (!down || s.ammo <= 0 || s.spin < .35) return; if (s.rl > 0) return;
    while (s.cd <= 0) { s.cd = Math.max(s.cd, -.04) + 60 / lerp(560, 1180, s.spin); s.ammo--; G.game.stats.shots++; const o = m.muzzle(q, _m); this.lead(o, 430); const d = this.dirTo(o, .0065 + .006 * s.spin); this.shoot({ p: o, v: _a.copy(d).multiplyScalar(430), dmg: 16, k: 'bullet', c: od ? [7, 1.6, 9] : [9, 4.6, 1.2], len: 13, wide: .17, life: .9, w: 'vulcan', bounce: G.S.ricochet }); G.fx.muzzle(o.x, o.y, o.z, d.x, d.y, d.z, .85, ...(od ? [6, 1.6, 8] : [7, 3.4, 1])); this.recoil(q, 2.6, .12); G.audio.play('vulcan', .42, rand(.94, 1.07), q ? .15 : -.15); G.fx.addShake(.014); if (Math.random() < .5) G.fx.p.add(T.SPARK, o.x - d.x * 4, o.y, o.z - d.z * 4, rand(-6, 6), rand(8, 16), rand(-6, 6), .6, .05, .05, 2.4, 1.2, .3, 1, .4, -50, .8); }
  }
  f_rail(q, s, down, dt, rate, od) {
    const P = G.player, m = P.mech; if (down && s.ammo > 0 && s.rl <= 0 && s.cd <= 0) { const b = s.chg; s.chg = Math.min(1, s.chg + dt * 1.55 * rate); G.audio.loop('charge' + q, true, .16 + s.chg * .3, .6 + s.chg * 1.5); if (b < 1 && s.chg >= 1) G.audio.play('chargeFull', .5); const o = m.muzzle(q, _m), e = energy.value; if (Math.random() < dt * 60) { const a = rand(6.28), r = 2.6; _a.set(Math.cos(a) * r, Math.sin(a) * r, rand(-1, 1)); G.fx.p.add(T.SPARK, o.x + _a.x, o.y + _a.y, o.z + _a.z, -_a.x * 7 + P.vel.x, -_a.y * 7 + P.vel.y, -_a.z * 7 + P.vel.z, .14, .07, .02, e.r * 3, e.g * 3, e.b * 3); } G.fx.s.add(o.x, o.y, o.z, o.x + .01, o.y + .3 * s.chg, o.z, .7 * s.chg, e.r * 4, e.g * 4, e.b * 4, 1); if (s.chg >= 1) G.fx.addShake(.006); }
    else if (s.chg > 0) { G.audio.loop('charge' + q, false); if (s.chg < .22) { s.chg = 0; return; } const c = s.chg; s.chg = 0; s.cd = .22; s.ammo--; G.game.stats.shots++; const o = m.muzzle(q, _m).clone(), d = this.dirTo(o, 0).clone(); this.railShot(o, d, this.dm(560 * c * c + 60), c, od); if (G.S.railSplit) for (let i = 0; i < 2 * G.S.railSplit; i++) { const t = pick(G.enemies.list.filter(e => !e.dead && e.c.distanceTo(o) < 170)); if (t) this.railShot(o, _b.subVectors(t.c, o).normalize().clone(), this.dm(190 * c), .4, od); }
      G.fx.muzzle(o.x, o.y, o.z, d.x, d.y, d.z, 2.6, .8, 2.6, 6); this.recoil(q, 24 * c, 1.4 * c); G.fx.addShake(.36 * c); G.gfx.u.ca = .012 * c; G.audio.play('rail', 1, 1.1 - c * .15); P.vel.addScaledVector(d, -13 * c); G.gfx.shock(o, 16, .03 * c, .3); }
  }
  railShot(o, d, dmg, c, od) {
    let max = G.world.ray(o.x, o.y, o.z, d.x, d.y, d.z, 650); const wall = max >= 0; if (!wall) max = 650; const n = { ...G.world.hn }, hc = G.world.hc; const hits = G.enemies.rayAll(o.x, o.y, o.z, d.x, d.y, d.z, max, .9); let k = 1; if (hits.length) { G.game.stats.hits++; for (const h of hits) { this.hit(h, dmg * k, o.x + d.x * h.t, o.y + d.y * h.t, o.z + d.z * h.t, d, 'rail', 30 * c); k *= .9; } }
    const e = _a.copy(o).addScaledVector(d, max), cc = od ? [9, 2, 11] : [1.6, 5, 11]; G.fx.beam(o, e, .85 * c + .15, cc, .42); G.fx.beam(o, e, 2.4 * c, cc.map(v => v * .12), .22); const st = Math.min(90, max / 4 | 0); for (let i = 0; i < st; i++) { const t = i / st * max, a = i * .9; _b.set(Math.cos(a), Math.sin(a), Math.sin(a * .7)); G.fx.p.add(T.GLOW, o.x + d.x * t + _b.x * .7, o.y + d.y * t + _b.y * .7, o.z + d.z * t + _b.z * .7, _b.x * 3, _b.y * 3, _b.z * 3, rand(.3, .7), .7 * c, .2, cc[0] * .4, cc[1] * .4, cc[2] * .4); }
    if (wall) { G.fx.explode(e.x + n.x, e.y + n.y, e.z + n.z, 3.2 * c + 1, { tint: [.5, 1, 2.4] }); if (hc?.prop) G.world.hitProp(hc.prop, dmg); }
  }
  f_shot(q, s, down, dt, rate, od) {
    if (!down || s.cd > 0 || s.ammo <= 0) return; if (s.rl > 0) s.rl = 0; const P = G.player, m = P.mech; s.cd = .58; s.ammo--; G.game.stats.shots++; const o = m.muzzle(q, _m).clone(), n = 14; const base = this.dirTo(o, 0).clone(); s.pel = {}; const hitSet = { n: 0 };
    for (let i = 0; i < n; i++) { const d = _d.copy(base); d.x += rand(-.055, .055); d.y += rand(-.045, .045); d.z += rand(-.055, .055); d.normalize(); this.shoot({ p: o, v: _a.copy(d).multiplyScalar(340), dmg: 25, k: 'pellet', c: od ? [8, 1.8, 9] : [10, 3.6, .8], len: 7, wide: .15, life: .32, w: 'shot', src: hitSet, pierce: 1, bounce: G.S.ricochet }); }
    G.fx.muzzle(o.x, o.y, o.z, base.x, base.y, base.z, 2.5); for (let i = 0; i < 6; i++) G.fx.p.add(T.SMOKE, o.x, o.y, o.z, base.x * rand(10, 34) + rand(-4, 4), base.y * 20 + rand(-2, 5), base.z * rand(10, 34) + rand(-4, 4), rand(.5, .9), .6, 3, .3, .28, .26, .4, 4, 1, 1, rand(-1, 1)); this.recoil(q, 24, 1.2); m.pump[q] = 1; G.fx.addShake(.27); G.audio.play('shotgun', 1, rand(.95, 1.04), q ? .1 : -.1); setTimeout(() => G.audio.play('pump', .5), 210); if (!P.ground) P.vel.addScaledVector(base, -15);
  }
  f_plasma(q, s, down, dt, rate, od) {
    if (!down || s.cd > 0 || s.over > 0) return; const P = G.player, m = P.mech; s.cd = .3; s.heat += 15 / G.S.mag; G.game.stats.shots++; if (s.heat >= 100) { s.over = 1.9 / G.S.reload; G.audio.play('overheat', .8); const o = m.muzzle(q, _m); for (let i = 0; i < 8; i++) G.fx.p.add(T.SMOKE, o.x, o.y, o.z, rand(-6, 6), rand(4, 12), rand(-6, 6), rand(.6, 1.2), .6, 3, .5, .5, .5, .4, 2); }
    const o = m.muzzle(q, _m); this.lead(o, 150); const d = this.dirTo(o, .004); this.shoot({ p: o, v: _a.copy(d).multiplyScalar(150), dmg: 120, blast: 8.5, k: 'plasma', c: od ? [4, 1, 5] : [.5, 2.6, 1.5], r: 1.3, life: 3, w: 'plasma' }); G.fx.muzzle(o.x, o.y, o.z, d.x, d.y, d.z, 1.7, .8, 4, 2.4); this.recoil(q, 13, .5); G.audio.play('plasma', .75, rand(.94, 1.06), q ? .1 : -.1); G.fx.addShake(.07);
  }
  shoulder(q, down, dt, od) {
    const P = G.player, S = G.S, w = P.pods[q], s = this.sh[q], m = P.mech; s.cd = Math.max(0, s.cd - dt * S.reload * (od ? 2 : 1)); s.max = WEAPONS[w].cd; if (s.wasCd && s.cd <= 0) { G.audio.play('reloadDone', .5, 1.3); } s.wasCd = s.cd > 0;
    if (w === 'missile') {
      const max = S.missiles; if (down && s.cd <= 0 && !s.q) { m.hatch[q] = .5; s.hold = true; s.lt -= dt; s.locks = s.locks.filter(e => !e.dead); if (s.lt <= 0 && s.locks.length < max) { s.lt = .075; let best = null, bs = 1e9; for (const e of G.enemies.list) { if (e.dead || e.spawnT > 0) continue; _a.subVectors(e.c, G.cam.position); const l = _a.length(); if (l > 300) continue; const ang = _a.dot(P.dir) / l; if (ang < .8) continue; const cnt = s.locks.filter(x => x === e).length; const sc = (1 - ang) * 5 + cnt * (e.boss || e.type === 'siege' ? .16 : .6) + l * .001; if (sc < bs) { bs = sc; best = e; } } if (best) { s.locks.push(best); G.audio.play('lock', .3, 1 + s.locks.length * .05); } } }
      else if (s.hold && !down) { s.hold = false; if (s.locks.length || true) { s.q = Math.max(s.locks.length, 4); while (s.locks.length < s.q) s.locks.push(s.locks.length ? pick(s.locks) : null); s.qt = 0; s.cd = WEAPONS[w].cd; s.i = 0; } }
      if (s.q > 0) { m.hatch[q] = 1; s.qt -= dt; if (s.qt <= 0) { s.qt = .05; const t = s.locks[s.i++]; s.q--; const o = m.nodeWorld('missile' + q, rand(-.4, .4), rand(.5, 1.1), 1.2, _m); _a.copy(P.dir).multiplyScalar(48); _a.y += rand(26, 44); _a.x += rand(-20, 20) + P.vel.x * .4; _a.z += rand(-20, 20) + P.vel.z * .4; this.shoot({ p: o, v: _a, dmg: 95, blast: 7, k: 'missile', c: [6, 2.6, .7], r: .8, life: 4.5, w: 'missile', tgt: t, turn: 5.5, acc: 150, max: 165 }); m.podRec[q].kick(6); G.fx.muzzle(o.x, o.y, o.z, 0, .7, 0, 1.1); G.audio.play('missile', .55, rand(.9, 1.15)); G.fx.addShake(.05); if (!s.q) s.locks = []; } }
    } else {
      if (down && s.cd <= 0 && !s.q) { s.q = S.rockets; s.qt = 0; s.cd = WEAPONS[w].cd; }
      if (s.q > 0) { s.qt -= dt; if (s.qt <= 0) { s.qt = .058; s.q--; const o = m.nodeWorld('rocket' + q, rand(-.4, .4), .82 + rand(-.4, .4), 1.6, _m), d = this.dirTo(o, .035); this.shoot({ p: o, v: _a.copy(d).multiplyScalar(105), dmg: 88, blast: 8, k: 'rocket', c: [7, 2.2, .5], r: .7, life: 3, w: 'rocket', acc: 190, max: 260 }); m.podRec[q].kick(9); m.torsoKick.kick(.25); G.fx.muzzle(o.x, o.y, o.z, d.x, d.y, d.z, 1.6); G.audio.play('rocket', .6, rand(.92, 1.1)); G.fx.addShake(.07); } }
    }
  }
  // ------- damage -------
  hit(h, dmg, x, y, z, d, w, knock = 0) { // h: {e, s}
    const S = G.S, crit = h.s.m > 1 || Math.random() < S.crit, mul = (h.s.m > 1 ? h.s.m : 1) * (crit && !(h.s.m > 1) ? S.critMul : 1) * (h.s.m > 1 && Math.random() < S.crit ? S.critMul : 1); if (h.s.m > 1) G.player.gain(w === 'vulcan' || w === 'shot' ? .22 : 2.5); G.enemies.damage(h.e, dmg * mul, { x, y, z, crit: crit, comp: h.s.c, w, knock, dx: d?.x, dy: d?.y, dz: d?.z }); return crit;
  }
  arc(from, r, dmg, n, skip) { let c = from, last = new Set(skip ? [skip] : []); const cc = G.player.odT > 0 ? [7, 2, 9] : [2, 5, 10]; for (let i = 0; i < n; i++) { let b = null, bd = r; for (const e of G.enemies.list) { if (e.dead || last.has(e)) continue; const d = e.c.distanceTo(c) - e.r; if (d < bd) { bd = d; b = e; } } if (!b) break; last.add(b); G.fx.bolt(c.x, c.y, c.z, b.c.x, b.c.y, b.c.z, ...cc); G.enemies.damage(b, dmg, { x: b.c.x, y: b.c.y, z: b.c.z, aux: true }); if (G.S.explosive && Math.random() < .35) { G.fx.explode(b.c.x, b.c.y, b.c.z, 3, { silent: true }); } c = b.c.clone(); if (i === 0) G.audio.at('arc', c.x, c.y, c.z, .4); } }
  blast(x, y, z, r, dmg, o = {}) {
    r *= o.foe ? 1 : 1; if (!o.foe) { for (const e of [...G.enemies.list]) { if (e.dead) continue; const d = Math.max(0, Math.hypot(e.c.x - x, e.c.y - y, e.c.z - z) - e.r); if (d < r) { const f = 1 - .65 * d / r; let comp = -1, bd = 1e9; if (e.comps) e.spheres.forEach(s => { if (s.c >= 0) { const q = Math.hypot(s.w.x - x, s.w.y - y, s.w.z - z) - s.r; if (q < bd) { bd = q; comp = s.c; } } }); G.enemies.damage(e, dmg * f, { x: e.c.x + (x - e.c.x) * .4, y: e.c.y + (y - e.c.y) * .4, z: e.c.z + (z - e.c.z) * .4, comp: bd < r * .5 ? comp : -1, blast: true, knock: (o.knock ?? 18) * f, dx: (e.c.x - x), dy: 3, dz: (e.c.z - z), aux: o.prop }); } } }
    if (o.foe || o.prop) { const p = G.player.center, d = Math.max(0, Math.hypot(p.x - x, p.y - y, p.z - z) - 2.4); if (d < r) G.player.hurt((o.foe ? dmg : dmg * .35) * (1 - .6 * d / r), x, y, z); }
    for (const p of G.world.props) if (p.alive && Math.hypot(p.x - x, 2 - y, p.z - z) < r + p.t.r) G.world.hitProp(p, dmg * .8);
  }
  splash(p, h) { const S = G.S, r = p.blast * S.blast; if (p.k === 'plasma') { G.fx.plasmaBurst(p.p.x, p.p.y, p.p.z, r * .42, ...(G.player.odT > 0 ? [1.4, .4, 1.8] : [.35, 1.5, .85])); G.audio.at('plasmaHit', p.p.x, p.p.y, p.p.z, .9); if (S.napalm) G.game.addPool(p.p.x, p.p.y, p.p.z, r * .8, 60 * S.napalm); } else G.fx.explode(p.p.x, p.p.y, p.p.z, r * .62); this.blast(p.p.x, p.p.y, p.p.z, r, this.dm(p.dmg)); }
  onBulletHit(p, h, x, y, z) { const S = G.S; if (S.explosive && Math.random() < .10 * S.explosive * (p.k === 'pellet' ? .5 : 1)) { G.fx.explode(x, y, z, 2.6 * S.blast, { silent: Math.random() < .5 }); this.blast(x, y, z, 6 * S.blast, this.dm(48)); } if (S.chain && Math.random() < .11 * (p.k === 'pellet' ? .6 : 1)) this.arc(h.e.c, 24, this.dm(34 * S.chain), 1 + S.chain, h.e); if (S.burn) h.e.burn = Math.min(6, (h.e.burn || 0) + .35 * S.burn); }
  update(dt) {
    const W = G.world, E = G.enemies, F = G.fx, st = F.s, P = G.player;
    for (let i = this.pp.length - 1; i >= 0; i--) {
      const p = this.pp[i]; p.t += dt; if (p.t > p.life) { if (p.blast) this.splash(p); this.kill(this.pp, i); continue; }
      if (p.k === 'missile') { if (p.t > .22) { if (p.tgt?.dead) p.tgt = E.nearest(p.p, 130); if (p.tgt) { _a.subVectors(p.tgt.c, p.p).normalize(); } else _a.copy(P.dir); const sp = Math.min(p.max, p.v.length() + p.acc * dt); _b.copy(p.v).normalize().lerp(_a, 1 - Math.exp(-(p.turn + p.t * 5) * dt)).normalize(); p.v.copy(_b).multiplyScalar(sp); p.v.x += Math.sin(p.t * 13 + p.seed) * 16 * dt * 10 * Math.max(0, 1 - p.t); } else p.v.y -= 20 * dt; }
      else if (p.k === 'rocket') { const s = p.v.length(); p.v.multiplyScalar(Math.min(p.max, s + p.acc * dt) / s); p.v.x += Math.cos(p.t * 22 + p.seed) * 40 * dt; p.v.y += Math.sin(p.t * 22 + p.seed) * 40 * dt; }
      const l = p.v.length(), L = l * dt, dx = p.v.x / l, dy = p.v.y / l, dz = p.v.z / l; let t = W.ray(p.p.x, p.p.y, p.p.z, dx, dy, dz, L); const wall = t >= 0, hc = W.hc, nx = W.hn.x, ny = W.hn.y, nz = W.hn.z; const h = E.ray(p.p.x, p.p.y, p.p.z, dx, dy, dz, wall ? t : L, p.r, p.hits);
      if (h) {
        const x = p.p.x + dx * h.t, y = p.p.y + dy * h.t, z = p.p.z + dz * h.t; if (p.src) { if (!p.src.n++) G.game.stats.hits++; } else G.game.stats.hits++;
        if (p.blast) { p.p.set(x, y, z); this.hit(h, this.dm(p.dmg * .5), x, y, z, { x: dx, y: dy, z: dz }, p.w, 14); this.splash(p, h); this.kill(this.pp, i); continue; }
        const fall = p.w === 'shot' ? clamp(1.25 - p.o.distanceTo(p.p) / 95, .3, 1.15) : 1; const c = this.hit(h, this.dm(p.dmg * fall), x, y, z, { x: dx, y: dy, z: dz }, p.w, p.w === 'shot' ? 5 : 1.4); F.impact(x, y, z, -dx * .6, .3 - dy * .5, -dz * .6, p.w === 'shot' ? 1.2 : .9); if (c) F.p.add(T.FLARE, x, y, z, 0, 0, 0, .09, 2, 2.6, 5, 4, 2); this.onBulletHit(p, h, x, y, z);
        if (p.pierce > 0) { p.pierce--; (p.hits || (p.hits = new Set())).add(h.e); p.p.set(x + dx, y + dy, z + dz); continue; } this.kill(this.pp, i); continue;
      }
      if (wall) { const x = p.p.x + dx * t, y = p.p.y + dy * t, z = p.p.z + dz * t; if (hc?.prop) W.hitProp(hc.prop, this.dm(p.dmg)); if (p.blast) { p.p.set(x + nx * .5, y + ny * .5, z + nz * .5); this.splash(p); this.kill(this.pp, i); continue; } if (Math.random() < .7 * F.p.mul) F.impact(x, y, z, nx, ny, nz, .8, false); if (Math.random() < .22) G.audio.at('ric', x, y, z, .25); if (p.bounce > 0) { p.bounce--; const vn = 2 * (p.v.x * nx + p.v.y * ny + p.v.z * nz); p.v.x -= nx * vn; p.v.y -= ny * vn; p.v.z -= nz * vn; p.p.set(x + nx * .1, y + ny * .1, z + nz * .1); const e = E.nearest(p.p, 90); if (e) { _a.subVectors(e.c, p.p); const ll = _a.length(); p.v.copy(_a).multiplyScalar(l / ll); } continue; } this.kill(this.pp, i); continue; }
      p.p.x += dx * L; p.p.y += dy * L; p.p.z += dz * L; this.draw(p, dx, dy, dz, l, dt);
    }
    // hostile projectiles
    const c = P.center; for (let i = this.ep.length - 1; i >= 0; i--) {
      const p = this.ep[i]; p.t += dt; if (p.t > p.life) { if (p.blast) { F.explode(p.p.x, p.p.y, p.p.z, p.blast * .5); } this.kill(this.ep, i); continue; }
      if (p.g) p.v.y -= p.g * dt; if (p.k === 'emissile' && p.t > .35 && !P.dead) { _a.subVectors(c, p.p); const dist = _a.length(); _a.normalize(); const sp = Math.min(p.max, p.v.length() + p.acc * dt); if (dist > 14 && p.t < 3.6) _b.copy(p.v).normalize().lerp(_a, 1 - Math.exp(-p.turn * dt)).normalize(); else _b.copy(p.v).normalize(); p.v.copy(_b).multiplyScalar(sp); }
      const l = p.v.length(), L = l * dt, dx = p.v.x / l, dy = p.v.y / l, dz = p.v.z / l; const t = W.ray(p.p.x, p.p.y, p.p.z, dx, dy, dz, L); let hit = false;
      if (!P.dead) { // capsule approximation: closest approach to pilot core
        const tx = c.x - p.p.x, ty = c.y - p.p.y, tz = c.z - p.p.z, u = clamp(tx * dx + ty * dy + tz * dz, 0, L), ex = tx - dx * u, ey = (ty - dy * u) * .56, ez = tz - dz * u, dd = Math.hypot(ex, ey, ez); if (dd < 2.05 + p.r && (t < 0 || u < t)) { if (P.inv > 0) { if (!p.near) { p.near = true; P.evade(); } } else hit = true; } else if (dd < 5.5 && !p.near && u < L) { p.near = true; if (P.boosting || P.dashT > 0) P.gain(1.1); G.audio.at('whiz', p.p.x, p.p.y, p.p.z, .35); } }
      if (hit || t >= 0) { const q = hit ? 0 : t; const x = p.p.x + dx * q, y = p.p.y + dy * q, z = p.p.z + dz * q; if (p.blast) { F.explode(x, y, z, p.blast * .55); this.blast(x, y, z, p.blast, p.dmg, { foe: true }); if (hit && P.inv <= 0) P.hurt(p.dmg * .25, p.o.x, 0, p.o.z); } else { F.impact(x, y, z, -dx, .3, -dz, 1); if (hit) P.hurt(p.dmg, p.o.x, p.o.y, p.o.z); else if (W.hc?.prop) W.hitProp(W.hc.prop, p.dmg * .4); } this.kill(this.ep, i); continue; }
      p.p.x += dx * L; p.p.y += dy * L; p.p.z += dz * L; this.draw(p, dx, dy, dz, l, dt);
    }
  }
  kill(a, i) { this.pool.push(a[i]); a[i] = a[a.length - 1]; a.pop(); }
  draw(p, dx, dy, dz, l, dt) {
    const s = G.fx.s, P = G.fx.p, c = p.c, x = p.p.x, y = p.p.y, z = p.p.z; const tr = p.t * l; switch (p.k) {
      case 'bullet': case 'pellet': { const n = Math.min(p.len, tr); s.add(x - dx * n, y - dy * n, z - dz * n, x, y, z, p.wide, c[0], c[1], c[2], 0); break; }
      case 'plasma': { const e = c; s.add(x - dx * Math.min(6, tr), y - dy * Math.min(6, tr), z - dz * Math.min(6, tr), x, y, z, 1.25, e[0] * 1.6, e[1] * 1.6, e[2] * 1.6, 0); s.add(x - dx * .5, y - dy * .5, z - dz * .5, x + dx * .5, y + dy * .5, z + dz * .5, 1.5 + Math.sin(p.t * 50) * .15, e[0] * 2.4, e[1] * 2.4, e[2] * 2.4, 0); p.st -= dt; if (p.st <= 0) { p.st = .022; P.add(T.PLASMA, x, y, z, rand(-2, 2), rand(-2, 2), rand(-2, 2), .3, 1.3, 2.1, e[0] * 1.4, e[1] * 1.4, e[2] * 1.4); } if (Math.random() < dt * 14) G.fx.bolt(x, y, z, x + rand(-4, 4), y + rand(-4, 4), z + rand(-4, 4), e[0] * 2, e[1] * 2, e[2] * 2, .07, .08); break; }
      case 'missile': case 'rocket': case 'emissile': { const b = p.k === 'emissile' ? .85 : 1; s.add(x - dx * 1.6, y - dy * 1.6, z - dz * 1.6, x, y, z, .22, .5, .5, .55, 2); s.add(x - dx * 6 * b, y - dy * 6 * b, z - dz * 6 * b, x - dx * 1.4, y - dy * 1.4, z - dz * 1.4, .42, c[0], c[1], c[2], 0); p.st -= dt; if (p.st <= 0) { p.st = .02 / Math.max(.5, P.mul); P.add(T.SMOKE, x - dx * 2, y - dy * 2, z - dz * 2, rand(-1, 1), rand(-.5, 1.5), rand(-1, 1), rand(.7, 1.25), .35, 1.5, .36, .34, .34, .5, 1, 0, 1, rand(-1, 1)); P.add(T.GLOW, x - dx * 2, y - dy * 2, z - dz * 2, 0, 0, 0, .1, .9, .5, c[0] * .6, c[1] * .6, c[2] * .6); } break; }
      case 'shell': { s.add(x - dx * Math.min(9, tr), y - dy * Math.min(9, tr), z - dz * Math.min(9, tr), x, y, z, .7, c[0], c[1], c[2], 0); p.st -= dt; if (p.st <= 0) { p.st = .035; P.add(T.SMOKE, x, y, z, 0, 0, 0, .8, .5, 1.7, .2, .18, .18, .5); } break; }
      case 'orb': { s.add(x - dx * .4, y - dy * .4, z - dz * .4, x + dx * .4, y + dy * .4, z + dz * .4, p.r * 1.25 + Math.sin(p.t * 30 + p.seed) * .08, c[0], c[1], c[2], 0); const n = Math.min(3.4, tr); s.add(x - dx * n, y - dy * n, z - dz * n, x, y, z, p.r * .8, c[0] * .5, c[1] * .5, c[2] * .5, 0); break; }
    }
  }
}
