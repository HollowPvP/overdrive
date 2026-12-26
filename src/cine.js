// Boss entrances. Every boss gets its own short film: a list of camera shots plus a script that moves the machine.
// Nothing here talks to a co-op partner: both sides play the same film from the same starting point, so only skipping is agreed on.
import * as THREE from 'three';
import { G, clamp, lerp, damp, rand, smooth } from './ctx.js';
import { T } from './particles.js';
import { smash, floor } from './bosses.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), $ = i => document.getElementById(i), PI = Math.PI, OUT = .75;
const _p = V(), _l = V(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), UP = V(0, 1, 0);
export const IDLE = { keys: new Set(), hit: new Set(), mb: [0, 0, 0] };
const snd = (s, v = 1, r = 1) => G.audio.play(s, v, r), node = (e, n, y = 0) => { const p = V().setFromMatrixPosition(e.n[n].matrixWorld); p.y += y; return p; };
const wave = (x, z, r, v = 60) => { G.enemies.ring(x, z, r, 0, v, floor(x, z)); G.enemies.waves.at(-1).hit = true; };
const slam = (e, x, z, r, k = 1) => { const y = floor(x, z); G.gfx.u.flash = .45 * k; G.fx.explode(x, y + 1, z, 22 * k); G.fx.dust(x, y, z, 0, 0, 9 * k, 34); G.fx.d.add(x, y, z, r * 1.5, 14); G.gfx.shock(V(x, y + 5, z), 130 * k, .08, 1); G.fx.addShake(1.1 * k); wave(x, z, 70 * k); smash(e, x, z, r); snd('boomL', 1.4, .7); snd('crash', .8, .6); };

// A shot: [start, camera from, camera to, look from, look to, fov from, fov to, what the look point rides on]
// Points are [towards the pilot, sideways, up] from where the boss will stand.
const FILMS = {
  boss: {
    T: 8.2, title: 5.9, r: 20,
    shots: [[0, [40, 13, 2.4], [35, 11, 2.6], [0, 0, 78], [0, 0, 16], 66, 58], [1.55, [62, -36, 5], [52, -29, 8], [0, 0, 14], [0, 0, 17], 54, 48], [3.7, [60, 17, 2], [56, 14, 2.6], [10, 2, 11], [16, 0, 13], 54, 50], [5.6, [92, -22, 5], [78, -15, 8], [18, 0, 19], [18, 0, 19], 50, 44]],
    play(e, t, dt, at, c) {
      const u = clamp(t / 1.5, 0, 1), w = clamp(t - 3.7, 0, 1.9), n = e.n; e.lift = t < 1.5 ? 300 * (1 - u) : -6.5 * Math.exp(-(t - 1.5) * 1.6) * Math.cos((t - 1.5) * 3.4); c.put(e, w * 9.5, 0); e.vel.set(0, 0, 0); if (w > 0 && w < 1.9) e.vel.copy(c.F).multiplyScalar(9.5); e.act = 'roar';
      if (at(.05)) { snd('alarm', .8, .6); snd('whiz', 1.4, .4); } if (t < 1.5) for (let i = 0; i < 3; i++) { G.fx.p.add(T.FIRE, e.p.x + rand(-9, 9), e.p.y + e.lift + rand(4, 26), e.p.z + rand(-9, 9), 0, 60, 0, .7, 4, 9, 1, .7, .4); G.fx.s.add(e.p.x + rand(-8, 8), e.p.y + e.lift + 60, e.p.z + rand(-8, 8), e.p.x, e.p.y + e.lift + 12, e.p.z, 2.4, 10, 2.6, .5, 0); }
      if (at(1.5)) slam(e, e.p.x, e.p.z, 30, 1.15); e.glow = t < 5.8 ? 1.2 : 4; e.rx = t > 5.8 ? -.13 * Math.sin(clamp((t - 5.8) / 1.8, 0, 1) * PI) : 0; n.head.rotation.y = damp(n.head.rotation.y, t < 3.6 ? Math.sin(t * 1.6) * .8 : 0, 5, dt); n.head.rotation.x = damp(n.head.rotation.x, t < 3 ? .5 : .08, 4, dt); n.core.rotation.z += dt * (t > 5.8 ? 6 : 1.2); if (t > 5.8) for (const q of [0, 1]) n['brl' + q].rotation.z += dt * 24;
      if (at(5.9)) roar(e, .85);
    },
    end(e, c) { c.put(e, 18, 0); e.lift = 0; e.rx = 0; e.act = null; e.aT = 1.2; },
  },
  vesper: {
    T: 7.7, title: 4.9, r: 0,
    shots: [[0, [6, 9, 3], [6, 9, 3], [0, 0, 0], [0, 0, 0], 64, 74, 'jet'], [1.75, [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], 70, 60, 'chase'], [3.7, [44, -17, 6], [31, -11, 11], [0, 0, 0], [0, 0, 1], 52, 42, 'body']],
    play(e, t, dt, at, c) {
      const ox = e.p.x, oy = e.p.y, oz = e.p.z; e.act = 'enter'; if (at(.02)) { snd('whiz', 1, .35); }
      if (t < 1.75) { const u = t / 1.75; c.put(e, lerp(-230, 175, u), lerp(-24, 10, u)); e.p.y = 20 + 46 * (1 - u) ** 2 + 20 * u * u; e.yaw = c.yaw; e.pitch = .05; e.roll = Math.sin(u * 5) * .3; e.wg = .8; if (at(.92)) { snd('boomL', 1.2, 1.3); snd('dash', 1.5, .5); G.fx.addShake(1); G.fx.dust(e.p.x, 0, e.p.z, 0, 0, 8, 26); } }
      else if (t < 3.7) { const u = (t - 1.75) / 1.95, a = -1.1 + u * 3.5; c.put(e, Math.cos(a) * -78, Math.sin(a) * 78); e.p.y = 46 + Math.sin(u * PI) * 18; if (at(1.8)) { _p.set(ox, oy, oz); e.vel.set(0, 0, 0); } if (t - dt > 1.76) e.yaw = Math.atan2(e.p.x - ox, e.p.z - oz); e.pitch = -Math.cos(u * PI) * .22; e.roll = .75 * c.m + PI * 2 * smooth(.35, .8, u); e.wg = .6; }
      else { const u = clamp((t - 3.7) / 1.15, 0, 1), k = 1 - (1 - u) ** 3; c.put(e, lerp(-70, 0, k), lerp(16, 0, k)); e.p.y = c.g + lerp(52, 21, k) + Math.sin(t * 2) * .6; e.yaw = c.yaw; e.roll = lerp(-.6, 0, k); e.pitch = -.55 * Math.sin(u * PI) + .1 * k; e.wg = lerp(.8, -.18, smooth(.3, 1, u)); if (at(4.75)) { snd('boomM', 1.2, 1.2); G.fx.dust(e.p.x, c.g, e.p.z, 0, 0, 9, 30); G.fx.addShake(.6); } if (at(4.9)) roar(e, 1.6); e.glow = t > 4.7 ? 3.6 : 1.4; }
      const f = Math.min(1 / dt, 240); e.vel.set((e.p.x - ox) * f, (e.p.y - oy) * f, (e.p.z - oz) * f); if (e.vel.length() > 260) e.vel.setLength(80);
    },
    end(e, c) { c.put(e, 0, 0); e.p.y = c.g + 21; e.vel.set(0, 0, 0); e.roll = e.pitch = 0; e.yaw = c.yaw; e.act = null; e.aT = .8; },
  },
  ixion: {
    T: 7.9, title: 5.3, r: 15, run: 135,
    shots: [[0, [13, 8, 1.7], [12, 7, 2], [0, -60, 9], [0, 2, 10], 44, 74, 'far'], [1.75, [58, 10, 22], [50, 0, 13], [0, 0, 0], [0, 0, 0], 56, 50, 'body'], [3.8, [25, 13, 9], [21, 10, 12], [0, 0, 12.6], [0, 0, 12.6], 46, 38], [5.15, [52, -17, 2.6], [41, -12, 5], [0, 0, 13], [0, 0, 13], 54, 46]],
    play(e, t, dt, at, c) {
      e.lift = 0; e.act = 'enter'; const ox = e.p.x, oz = e.p.z; if (at(.02)) { snd('quake', .9, .8); snd('groan', .7, .8); }
      if (t < 2.05) { const u = t / 2.05; c.put(e, 0, lerp(-135, 28, u)); e.rev = 11; e.yaw = c.yaw + c.m * PI / 2; e.roll = 0; smash(e, e.p.x, e.p.z, 11, c.S.x, c.S.z); if (Math.random() < dt * 60) G.fx.sparks(e.p.x, e.p.y + .8, e.p.z, -c.S.x, .6, -c.S.z, 6, 60); G.fx.addShake(.05 + .09 * u); if (at(1.62)) { snd('dash', 1.7, .4); snd('crash', 1, .6); G.fx.addShake(.8); } }
      else if (t < 3.8) { const u = (t - 2.05) / 1.75, k = u * (2 - u), a = k * PI * 1.5, R = 14 * (1 - k * .999); c.put(e, -14 + Math.cos(a) * R + 14 * k, 28 * (1 - k) + Math.sin(a) * R); e.yaw = c.yaw + c.m * (PI / 2 + k * (PI * 2 - PI / 2)); e.rev = 15 * (1 - k) + 2; e.roll = -.45 * c.m * Math.sin(k * PI); smash(e, e.p.x, e.p.z, 12); if (Math.random() < dt * 70) { G.fx.sparks(e.p.x, e.p.y + .8, e.p.z, rand(-1, 1), .5, rand(-1, 1), 6, 50); G.fx.dust(e.p.x, e.p.y, e.p.z, rand(-14, 14), rand(-14, 14), 4, 3); } if (at(2.1)) snd('groan', 1, 1.4); }
      else { c.put(e, 0, 0); e.yaw = c.yaw; e.roll = 0; e.rev = t < 4.1 ? 0 : damp(e.rev, 34, 2, dt); e.glow = t < 4.1 ? .3 : 4; if (at(4.1)) { snd('odOn', 1, .5); G.gfx.shock(e.c, 70, .05, .7); } if (t > 4.2 && Math.random() < dt * 60) G.fx.sparks(e.p.x + rand(-2, 2), e.p.y + .6, e.p.z, -c.F.x, .7, -c.F.z, 7, 70, 10, 4, 1); if (t > 4.2) { G.fx.addShake(.03); if (Math.random() < dt * 20) G.fx.dust(e.p.x, e.p.y, e.p.z, -c.F.x * 24, -c.F.z * 24, 4, 3); } if (at(5.3)) roar(e, .8); }
      e.vel.set(0, 0, 0);
    },
    end(e, c) { c.put(e, 0, 0); e.lift = 0; e.roll = 0; e.yaw = c.yaw; e.act = null; e.aT = .9; e.v = 0; },
  },
  asura: {
    T: 7.5, title: 5.2, r: 11,
    shots: [[0, [24, 9, 1.8], [22, 8, 2], [0, 0, 80], [0, 0, 7], 64, 52], [1.3, [35, -16, 3], [28, -12, 4.5], [0, 0, 9], [0, 0, 12], 50, 44], [3.3, [9, 30, 5], [15, 26, 7], [0, 0, 11], [2, 0, 11], 48, 44], [4.75, [33, 11, 2.4], [25, 8, 4.5], [0, 0, 12.5], [0, 0, 13], 50, 42]],
    play(e, t, dt, at, c) {
      e.act = 'enter'; e.hid = false; e.vel.set(0, 0, 0); c.put(e, 0, 0); e.yaw = c.yaw; e.lift = t < 1.2 ? 260 * (1 - t / 1.2) : 0; const x = e.p.x, y = e.p.y, z = e.p.z; if (at(.02)) snd('whiz', 1.5, .7);
      if (t < 1.2) { G.fx.s.add(x, y + e.lift + 130, z, x, y + e.lift + 8, z, 3.4, 12, 1.6, .8, 0); G.fx.s.add(x, y + e.lift + 70, z, x, y + e.lift + 8, z, 1.4, 16, 8, 6, 0); } e.ps = t < 1.2 ? 5 : t < 2.7 ? 6 : t < 3.35 ? 0 : t < 4.1 ? 1 : t < 4.75 ? 2 : t < 6.5 ? 5 : 0; e.glow = t < 2.7 ? .5 : t > 4.7 ? 4 : 2.4;
      if (at(1.2)) slam(e, x, z, 11, .8); if (at(2.7)) { snd('swordOut', 1.2, .6); snd('groan', .5, 1.6); G.fx.p.add(T.FLARE, ...node(e, 'head', .5).toArray(), 0, 0, 0, .4, 7, 14, 10, 1.4, .8); } if (at(3.4)) snd('tele', .9, 1.3);
      if (at(4.12)) { snd('slash', 1.8, .5); snd('cutDeep', 1.4, .8); G.fx.addShake(.7); const w = e.p.y + 9; let P0 = null; for (let i = 0; i <= 12; i++) { const a = c.yaw + (i / 12 - .5) * 2.4, X = x + Math.sin(a) * 62, Z = z + Math.cos(a) * 62; if (P0) G.fx.bolt(P0[0], w, P0[1], X, w, Z, 14, 2.4, 1.4, 2.4, .34); P0 = [X, Z]; }
        if (!G.net || G.net.host) { let n = 0; for (const s of G.world.structs) { const X = s.x - x, Z = s.z - z; if (s.down || s.top < 8 || Math.hypot(X, Z) > 85 || ++n > 3) continue; const m = V(.18, 1, .1).normalize(); G.world.ruins.cut(s, m, m.x * s.x + m.y * Math.min(s.top * .5, 12) + m.z * s.z, { x: X / 60, z: Z / 60 }); } } } if (at(5.2)) roar(e, 1.35);
    },
    end(e, c) { c.put(e, 0, 0); e.lift = 0; e.ps = 0; e.yaw = c.yaw; e.act = null; e.aT = .8; },
  },
  seraph: {
    T: 8.2, title: 5.9, r: 0,
    shots: [[0, [74, 22, 2.2], [66, 18, 2.6], [0, 0, 74], [0, 0, 48], 60, 52], [2.1, [16, -33, 40], [33, -19, 50], [0, 0, 0], [0, 0, 0], 54, 48, 'body'], [4.4, [24, 3, 43], [17, 1.5, 44], [0, 0, 0], [0, 0, 0], 40, 30, 'body'], [5.8, [46, -16, 5], [35, -11, 9], [0, 0, 0], [0, 0, 0], 60, 52, 'body']],
    play(e, t, dt, at, c) {
      e.act = 'enter'; c.put(e, 0, 0); const h = t < 5.6 ? 44 + 84 * (1 - smooth(0, 2.1, t)) : lerp(44, 31, smooth(5.6, 6.6, t)); e.p.y = c.g + h; e.vel.set(0, 0, 0); e.yaw = c.yaw + (1 - smooth(1.5, 4.2, t)) * 1.6; e.pitch = t > 5.6 ? .3 * smooth(5.6, 6.4, t) : 0; e.glow = t < 4.8 ? .4 : 4; const x = e.p.x, z = e.p.z;
      if (at(.02)) { snd('godTarget', .8, .6); snd('groan', .6, 1.8); } if (t < 2.4) { const k = Math.sin(clamp(t / 2.4, 0, 1) * PI); G.fx.s.add(x, 230, z, x, c.g, z, 9 * k, 2.4, 1.5, .5, 1); G.fx.s.add(x, 230, z, x, c.g, z, 3 * k, 9, 6, 2, 1); if (Math.random() < dt * 9) { const a = rand(6.28), r = rand(20, 46); G.fx.bolt(x + Math.sin(a) * r, 150, z + Math.cos(a) * r, x + Math.sin(a) * r, c.g, z + Math.cos(a) * r, 11, 7, 1.6, 2, .3); snd('arc', .8, .6); G.fx.addShake(.2); } }
      e.comps.forEach((q, i) => { if (at(2.5 + i * .42)) { const p = node(e, q.name); G.fx.bolt(p.x, 170, p.z, p.x, p.y, p.z, 13, 9, 2, 2, .3); G.fx.plasmaBurst(p.x, p.y, p.z, 4, 2, 1.3, .4); snd('godHit', .7, 1.2 + i * .12); G.fx.addShake(.3); } }); if (at(4.85)) { snd('odOn', 1.1, .7); G.gfx.u.flash = .3; const p = node(e, 'eye'); G.fx.p.add(T.FLARE, p.x, p.y, p.z, 0, 0, 0, .5, 16, 30, 12, 8, 2); G.gfx.shock(e.c, 90, .06, .9); } if (at(5.9)) { roar(e, 1.9); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; G.fx.bolt(x + Math.sin(a) * 34, 150, z + Math.cos(a) * 34, x + Math.sin(a) * 34, c.g, z + Math.cos(a) * 34, 12, 7, 1.6, 2.4, .4); } }
    },
    post(e, t) { const g = (a, b) => Math.max(.001, smooth(a, b, t)), n = e.n; n.ringA.scale.setScalar(g(2.2, 2.9)); n.ringB.scale.setScalar(g(2.6, 3.3)); n.halo.scale.setScalar(g(3.2, 4.2)); e.comps.forEach((q, i) => n[q.name].scale.setScalar(g(2.4 + i * .42, 2.7 + i * .42))); const k = smooth(4.75, 4.95, t); n.eye.scale.set(1, Math.max(.06, k), 1).multiplyScalar(1 + .25 * k * Math.exp(-(t - 4.9) * 2)); },
    end(e, c) { for (const n of ['ringA', 'ringB', 'halo', 'eye', ...e.comps.map(q => q.name)]) e.n[n].scale.setScalar(1); c.put(e, 0, 0); e.p.y = c.g + 31; e.yaw = c.yaw; e.act = null; e.aT = .8; },
  },
  typhon: {
    T: 8.6, title: 6, r: 14, run: 125,
    shots: [[0, [15, 9, 2], [14, 8, 2.4], [0, -50, 2], [0, -8, 1], 40, 62], [2.15, [38, -6, 2.6], [36, 4, 3], [0, 0, 0], [0, 0, 0], 74, 68, 'head'], [4.35, [54, -17, 2.6], [45, -13, 4], [0, 0, 8], [0, 0, 26], 58, 54], [5.85, [44, -9, 17], [31, -5, 25], [0, 0, 0], [0, 0, 0], 50, 42, 'head']],
    play(e, t, dt, at, c) {
      const ox = e.p.x, oy = e.p.y, oz = e.p.z, f = Math.min(1 / dt, 240); if (at(.02)) { snd('quake', 1.2, .8); }
      if (t < 2.15) { e.act = 'under'; const u = clamp(t / 1.9, 0, 1); c.put(e, 0, lerp(-125, -38, u)); const g = floor(e.p.x, e.p.z); e.p.y = -20; if (u < 1) { for (let i = 0; i < 2; i++) if (Math.random() < dt * 40) { G.fx.dust(e.p.x + rand(-5, 5), g, e.p.z + rand(-5, 5), 0, 0, 5, 5); G.fx.p.add(T.FIRE, e.p.x + rand(-4, 4), g, e.p.z + rand(-4, 4), 0, rand(12, 30), 0, .6, 2, 4, 1, .7, .4); } if (Math.random() < dt * 8) { G.fx.explode(e.p.x, g, e.p.z, rand(3, 6), { silent: true }); snd('crackBig', .5, 1.2); } G.fx.addShake(.07); } }
      else if (t < 4.35) { e.act = 'arc'; const u = clamp((t - 2.15) / 2, 0, 1); c.put(e, 0, lerp(-38, 38, u)); e.p.y = -16 + Math.sin(u * PI) * 62; e.open = damp(e.open, 1, 4, dt); if (at(2.3)) { c.at(0, -34, _p); slam(e, _p.x, _p.z, 12, .8); snd('horn', 1.2, .7); } if (at(3.95)) { c.at(0, 34, _p); slam(e, _p.x, _p.z, 12, .7); } }
      else { const u = clamp((t - 4.5) / 1, 0, 1), k = u * (2 - u); e.act = 'tower'; c.at(0, 0, _p); e.bx = _p.x; e.bz = _p.z; const g = floor(e.bx, e.bz); c.put(e, 9 * k, Math.sin(t * 1.4) * 3 * k); e.p.y = g - 20 + k * 51 + Math.sin(t * 1.7) * 1.5 * k; e.open = damp(e.open, t > 5.95 ? 1 : 0, 9, dt); if (at(4.55)) slam(e, e.bx, e.bz, 14, 1); if (at(6)) { roar(e, .6); snd('groan', 1.2, .5); } if (t > 6) e.glow = 4; if (t > 6 && t < 6.8) { const m = V(0, 0, 7).applyMatrix4(e.n.head.matrixWorld); G.fx.p.add(T.FIRE, m.x, m.y, m.z, c.F.x * 24, -4, c.F.z * 24, .6, 1.6, 3.6, 1, .7, .4); } }
      e.vel.set((e.p.x - ox) * f, (e.p.y - oy) * f, (e.p.z - oz) * f); if (e.act === 'tower') { e.yaw = c.yaw; e.pitch = damp(e.pitch, .12, 6, dt); } else if (e.vel.length() > 5) { const h = Math.hypot(e.vel.x, e.vel.z); e.yaw = Math.atan2(e.vel.x, e.vel.z); e.pitch = damp(e.pitch, -Math.atan2(e.vel.y, h), 14, dt); }
    },
    end(e, c) { c.at(0, 0, _p); e.bx = _p.x; e.bz = _p.z; c.put(e, 9, 0); e.p.y = floor(e.bx, e.bz) + 31; e.yaw = c.yaw; e.act = 'tower'; e.aT = 5; e.k = 1.1; e.cnt = 0; e.hp0 = e.hp; e.mode = 'spit'; e.b1 = 0; e.lastA = 'tower'; e.vel.set(0, 0, 0); },
  },
  abaddon: {
    T: 9.4, title: 5.2, r: 32,
    shots: [[0, [70, 17, 2.4], [58, 13, 2.8], [0, 0, 8], [0, 0, 5], 58, 50], [1.75, [66, -24, 3], [60, -21, 5], [0, 0, 8], [0, 0, 12], 56, 52], [2.75, [34, 54, 34], [54, 30, 30], [0, 0, 8], [0, 0, 36], 54, 52], [5.05, [46, 5, 0], [32, 3, 1], [0, 0, 0], [0, 0, 0], 46, 38, 'face'], [6.9, [102, -15, 2.8], [90, -10, 5], [0, 0, 30], [0, 0, 32], 56, 50]],
    play(e, t, dt, at, c) { e.act = 'enter'; e.aT = 9; if (t < 7.6) e.B.rise(e, dt, { shockwave: (x, z, r) => wave(x, z, r) }); else { e.lift = 0; e.ps = 0; } if (at(6.95)) { snd('boomL', 1, .5); G.fx.addShake(.7); } },
    end(e) { e.lift = 0; e.hid = false; e.ps = 0; e.act = null; e.aT = .7; },
  },
};
function roar(e, r) { snd('horn', 1.5, r * .8); snd('boomL', 1, .7); G.gfx.shock(e.c, 140, .045, 1.1); G.fx.addShake(.9); G.gfx.u.flash = .22; }
const RIDE = { chase: 1, jet: 1, far: 1 }; // shots tied to a moving machine keep their angle
const NAMES = { boss: 'SIEGE FORTRESS', vesper: 'STRIKE CARRIER', ixion: 'SIEGE WHEEL', asura: 'THE DUELIST', seraph: 'THE EYE', typhon: 'THE WORM', abaddon: 'EVERY MACHINE YOU KILLED WAS HIS' };

export class Cine {
  constructor() { this.on = false; this.e = null; this.t = 0; this.B = V(); this.F = V(); this.S = V(); this.pos = V(); this.quat = new THREE.Quaternion(); this.fov = 50; this.el = $('cine'); this.votes = new Set(); }
  // where a point of the film is in the world
  at(f, s, out = V()) { return out.set(this.B.x + this.F.x * f + this.S.x * s, 0, this.B.z + this.F.z * f + this.S.z * s); }
  put(e, f, s) { this.at(f, s, _p); e.p.x = _p.x; e.p.z = _p.z; if (!e.F.fly && e.type !== 'typhon' && e.type !== 'abaddon') e.p.y = floor(e.p.x, e.p.z); }
  start(e) {
    const P = G.me, f = this.f = FILMS[e.type]; if (!f) return; this.stop(); this.on = true; this.e = e; e.cut = true; this.t = 0; this.i = -1; this.votes = new Set(); this.hold = 0; this.arm = false; this.told = false; this.odT = P.odT; this.min = 1;
    this.B.set(e.p.x, 0, e.p.z); this.yaw = e.yaw; this.F.set(Math.sin(e.yaw), 0, Math.cos(e.yaw)); // the spawn heading is shared, so every player sees the same film
    this.S.set(this.F.z, 0, -this.F.x); this.m = 1; const run = f.run || 50, over = s => Math.max(0, Math.abs(e.p.x - this.S.x * run * s) - 252) + Math.max(0, Math.abs(e.p.z - this.S.z * run * s) - 252); if (over(-1) < over(1)) { this.m = -1; this.S.negate(); } this.g = floor(e.p.x, e.p.z); e.yaw = this.yaw;
    G.input.end(); this.el.classList.remove('named'); $('ci-name').textContent = e.name; $('ci-sub').textContent = NAMES[e.type]; this.el.dataset.boss = e.type; this.hint(); G.gfx.u.fade = 1; G.audio.quiet();
  }
  hint() { const k = G.input.pad ? 'A' : 'Space', L = G.net ? G.net.people.filter(s => !this.votes.has(s.id)) : [], n = this.votes.has(G.net?.id ?? 0); $('ci-skip').innerHTML = n ? `Waiting for ${L.length === 1 ? L[0].name.replace(/[^\w .-]/g, '') : 'the others'} to skip` : `Hold <kbd>${k}</kbd> to skip${G.net && this.votes.size ? ', others are ready' : ''}<i></i>`; }
  vote(who) { const me = who === undefined, id = me ? G.net?.id ?? 0 : who; if (!this.on || this.votes.has(id)) return; this.votes.add(id); if (me) G.net?.emit(['cs']); this.hint(); }
  stop() { if (this.e) this.e.cut = false; this.on = false; this.e = null; this.el.className = ''; document.body.classList.remove('cut'); }
  // Endless mode: no film. The boss drops straight into the fight.
  quick(e) {
    const f = FILMS[e.type]; if (!f) return; const P = G.me; if (this.e) this.stop(); this.B.set(e.p.x, 0, e.p.z); this.yaw = e.yaw; this.F.set(Math.sin(e.yaw), 0, Math.cos(e.yaw)); this.S.set(this.F.z, 0, -this.F.x); this.m = 1; this.g = floor(e.p.x, e.p.z); if (f.r) smash(e, e.p.x, e.p.z, f.r); f.end(e, this); e.cut = false; if (e.tp) { e.tp.copy(e.p); e.ty = e.yaw; }
    const { x, y, z } = e.p, g = this.g; G.fx.explode(x, g + 3, z, 20); G.fx.dust(x, g, z, 0, 0, 6, 26); G.fx.d.add(x, g, z, 22); G.gfx.shock(e.p, 150, .08, 1); G.gfx.flash(x, y + 10, z, 1, .4, .15, 2600, 170, .8); G.fx.addShake(.9, x, y, z); G.audio.play('boomL', 1, .7); G.audio.play('horn', .9, .9); G.hud.toast(e.name, NAMES[e.type], 'warn wave');
  }
  finish() { const e = this.e; if (this.done) return; this.done = true; if (this.f.r) smash(e, e.p.x, e.p.z, this.f.r); this.f.end(e, this); if (e.tp) { e.tp.copy(e.p); e.ty = e.yaw; } }
  // runs in place of the boss's own thinking
  drive(e, dt) {
    if (e !== this.e) { e.cut = false; return; } const f = this.f, t0 = this.t; this.t += dt; if (this.votes.has(G.net?.id ?? 0) && (!G.net || G.net.people.every(s => this.votes.has(s.id)))) this.t = Math.max(this.t, f.T); const t = this.t; if (t >= f.T) { this.finish(); return; } this.done = false;
    f.play(e, t, dt, v => t0 < v && t >= v, this); if (t >= f.title && !this.told) { this.told = true; this.el.classList.add('named'); }
  }
  post(e) { if (this.e === e && !this.done) this.f.post?.(e, this.t); }
  // the camera, after everything has moved
  camera(raw) {
    if (!this.on) return; const e = this.e, P = G.me, f = this.f, c = G.cam, t = this.t, live = G.state === 'play'; if (!live && G.state !== 'pause' || !G.enemies.list.includes(e)) { this.stop(); return; }
    P.inv = Math.max(P.inv, .4); P.odT = this.odT; if (t < f.T) { P.yaw = Math.atan2(e.p.x - P.pos.x, e.p.z - P.pos.z); if (t < f.T - .1 && t > 2) P.yaw = Math.atan2(this.B.x - P.pos.x, this.B.z - P.pos.z); P.pitch = .06; }
    const dn = !G.input.mute && (G.input.k.has('Space') || G.input.pad && G.input.pk.has('Space')); if (!dn) this.arm = true; this.hold = dn && this.arm && !this.votes.has(G.net?.id ?? 0) ? this.hold + raw : 0; const bar = $('ci-skip').querySelector('i'); if (bar) bar.style.transform = `scaleX(${clamp(this.hold / .55, 0, 1)})`; if (this.hold > .55) this.vote();
    if (t >= f.T) { // hand the view back: swoop from the last shot to the cockpit
      if (t >= f.T + OUT) { this.stop(); return; } this.el.classList.add('out'); const k = smooth(0, 1, (t - f.T) / OUT); _p.copy(this.pos).lerp(c.position, k); _q.copy(this.quat).slerp(c.quaternion, k); c.position.copy(_p); c.quaternion.copy(_q); this.lens(lerp(this.fov, P.fov, k)); return;
    }
    let i = 0; while (i + 1 < f.shots.length && t >= f.shots[i + 1][0]) i++; const s = f.shots[i], t1 = f.shots[i + 1]?.[0] ?? f.T, u = clamp((t - s[0]) / (t1 - s[0]), 0, 1), k = 1 - (1 - u) ** 1.6, on = s[7], mix = (a, b, k, o) => { this.at(lerp(a[0], b[0], k), lerp(a[1], b[1], k), o); o.y = this.g + lerp(a[2], b[2], k); return o; };
    if (i !== this.i && !(on in RIDE)) this.angle(s);
    mix(s[1], s[2], k, _p); if (!(on in RIDE)) { this.turn(_p, this.rot, this.mir); _p.y += this.up; } mix(s[3], s[4], on === 'far' ? smooth(.55, .85, u) : u * u * (3 - 2 * u), _l); if (on === 'body' || on === 'jet') _l.copy(e.c); else if (on === 'head') _l.copy(e.p); else if (on === 'face') { _l.copy(node(e, 'head', 1)); const d = _p.y - this.g; _p.y = _l.y - 9 + d; } else if (on === 'far') { if (u < .8) _l.lerp(e.c, .8); else _l.copy(e.c); }
    if (on === 'chase') { _l.set(3.5 * this.m, 1.5, 16).applyAxisAngle(UP, e.yaw).add(e.p); _p.set(9 * this.m, 6, -31 + u * 6).applyAxisAngle(UP, e.yaw).add(e.p); }
    if (i !== this.i) { this.i = i; this.look = _l.clone(); this.min = 1; this.cutT = 0; } else this.look.lerp(_l, on === 'chase' || on === 'jet' || on === 'far' ? 1 : 1 - Math.exp(-14 * raw));
    // never film from inside a building
    const d = _l.subVectors(_p, this.look), L = d.length() || 1; d.divideScalar(L); const o = Math.min(e.r * 1.1, L * .5), h = this.look.y > .5 ? G.world.ray(this.look.x + d.x * o, this.look.y + d.y * o, this.look.z + d.z * o, d.x, d.y, d.z, L - o) : -1; const q = h >= 0 && (h + o) / L < .985 ? Math.max(.42, (h + o - 1.5) / L) : 1; this.min = this.cutT === 0 ? q : damp(this.min, q, 5, raw); this.cutT = 1; if (this.min < .999) _p.copy(this.look).addScaledVector(d, L * this.min);
    _p.y = Math.max(_p.y, G.world.groundAt(_p.x, _p.z, _p.y + 1) + 1.4); if (G.world.sea) _p.y = Math.max(_p.y, G.world.sea.y(_p.x, _p.z) + 2.2);
    const sh = G.fx.shake, a = sh * sh * .8 + sh * .1, T0 = G.time * 34, n = (x, y) => Math.sin(T0 * x + y) * .6 + Math.sin(T0 * x * 1.7 + y * 3) * .4; _p.x += n(1.1, 1) * a + Math.sin(G.time * .9) * .12; _p.y += n(1.3, 4) * a * .7; c.position.copy(_p); _m.lookAt(_p, this.look, UP); c.quaternion.setFromRotationMatrix(_m); c.rotateZ(n(.9, 7) * a * .02 + (on === 'chase' ? -.22 * this.m : 0)); this.lens(lerp(s[5], s[6], u)); this.pos.copy(c.position); this.quat.copy(c.quaternion); this.fov = c.fov; G.gfx.u.speed = on === 'chase' ? .5 : 0; if (!this.el.classList.contains('on')) { this.el.classList.add('on'); document.body.classList.add('cut'); }
  }
  // swings a camera point round the boss, or mirrors it to the other side
  turn(p, a, m) { const x = p.x - this.B.x, z = p.z - this.B.z, f = x * this.F.x + z * this.F.z, s = (x * this.S.x + z * this.S.z) * m, y = p.y; this.at(f * Math.cos(a) - s * Math.sin(a), f * Math.sin(a) + s * Math.cos(a), p); p.y = y; return p; }
  // of all the ways to take a shot, the one with the least scenery in front of the lens
  angle(s) { let bs = 1e9; const w = V(), l = this.at(s[4][0], s[4][1]), r = this.e.r * 1.2; l.y = this.g + Math.max(9, typeof s[7] === 'string' ? this.e.c.y - this.g : s[4][2]); for (const m of [1, -1]) for (const a of [0, .3, -.3, .6, -.6, .95, -.95, 1.4, -1.4]) for (const up of [0, 14]) { let sc = Math.abs(a) * .5 + (m < 0 ? .12 : 0) + up * .06; for (const q of [s[1], s[2]]) { this.at(q[0], q[1], w); this.turn(w, a, m); w.y = this.g + q[2] + up + (s[7] === 'face' ? 40 : 0); const L = w.distanceTo(l), d = w.clone().sub(l).divideScalar(L), h = G.world.ray(l.x + d.x * r, l.y + d.y * r, l.z + d.z * r, d.x, d.y, d.z, L - r); if (h >= 0) sc += 2 + 3 * (1 - h / L); if (Math.max(Math.abs(w.x), Math.abs(w.z)) > 180) sc += 4; if (G.world.cols.some(c => c.on && c.y1 > w.y - 1 && !(c.y0 > w.y + 2) && w.x > c.x0 - 3 && w.x < c.x1 + 3 && w.z > c.z0 - 3 && w.z < c.z1 + 3)) sc += 6; } if (sc < bs) { bs = sc; this.rot = a; this.mir = m; this.up = up; } } }
  lens(v) { const c = G.cam; c.fov = v; c.updateProjectionMatrix(); c.updateMatrixWorld(); }
}
