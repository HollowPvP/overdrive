import * as THREE from 'three';
import { G, rand, clamp } from './ctx.js';
import { Particles, Streaks, Decals, Ash, T } from './particles.js';
import { Debris } from './rig.js';
export class FX {
  constructor(tex) { this.p = new Particles(tex.noise); this.s = new Streaks(); this.d = new Decals(tex.noise); this.ash = new Ash(); this.debris = new Debris(); this.bolts = []; this.beams = []; this.shake = 0; this.hitstop = 0; }
  addShake(v, x, y, z) { if (x !== undefined) { const d = G.cam.position.distanceTo(_a.set(x, y, z)); v *= clamp(1.25 - d / 130, 0, 1); } this.shake = Math.min(1.4, this.shake + v * (G.settings.shake ?? 1)); }
  sparks(x, y, z, nx, ny, nz, n = 8, sp = 30, r = 5, g = 2, b = .5, size = .07) { n = this.p.n(n); for (let i = 0; i < n; i++) { const s = sp * rand(.25, 1.1); this.p.add(T.SPARK, x, y, z, nx * s * .7 + rand(-1, 1) * s * .75, ny * s * .7 + rand(-.6, 1) * s * .75, nz * s * .7 + rand(-1, 1) * s * .75, rand(.18, .6), size * rand(.6, 1.4), size * .2, r, g, b, 1, 1.6, -48, 1); } }
  impact(x, y, z, nx, ny, nz, big = 1, metal = true) {
    const sea = G.world?.sea; if (sea && y < 2.4 && ny > .7) { sea.splash(x, z, .34 + big * .22, 1); return; }
    const p = this.p; p.add(T.GLOW, x, y, z, 0, 0, 0, .09, 1.5 * big, 2.2 * big, 7, 3, .9); this.sparks(x, y, z, nx, ny, nz, 5 * big, 34);
    if (!metal || Math.random() < .35) p.add(T.SMOKE, x, y, z, nx * 5 + rand(-2, 2), ny * 5 + 2, nz * 5 + rand(-2, 2), rand(.4, .9), .4 * big, 1.9 * big, .34, .31, .28, .5, 3, 1, 1, rand(-1, 1));
  }
  trail(x, y, z, s = .8, hot = false) { const p = this.p; if (hot) p.add(T.FIRE, x, y, z, rand(-1, 1), rand(0, 2), rand(-1, 1), .28, s * .55, s * .8, 1, .9, .8, 1, 2); p.add(T.SMOKE, x, y, z, rand(-1, 1), rand(.5, 2.5), rand(-1, 1), rand(.6, 1.2), s * .5, s * 1.9, .19, .18, .18, .5, 1.5, 0, 1, rand(-1, 1)); }
  dust(x, y, z, vx, vz, s = 1, n = 1) { const sea = G.world?.sea; if (sea && y < 5) { sea.splash(x, z, .5 + s * .55, .9, n < 6); return; } n = this.p.n(n); for (let i = 0; i < n; i++) this.p.add(T.SMOKE, x + rand(-1, 1) * s, y + .4, z + rand(-1, 1) * s, vx + rand(-3, 3), rand(1, 4), vz + rand(-3, 3), rand(.6, 1.3), s * .9, s * 3.2, .33, .29, .25, .36, 2.6, 0, 1, rand(-1, 1)); }
  muzzle(x, y, z, dx, dy, dz, s = 1, r = 6, g = 3, b = .9) {
    const p = this.p; p.add(T.FLARE, x + dx * s * .4, y + dy * s * .4, z + dz * s * .4, 0, 0, 0, .055, 2.4 * s, 2.8 * s, r * .55, g * .55, b * .55); for (let i = 0; i < 3; i++) { const k = 28 + i * 26; p.add(T.SPARK, x, y, z, dx * k * s + rand(-5, 5), dy * k * s + rand(-5, 5), dz * k * s + rand(-5, 5), .06, .36 * s, .1 * s, r, g, b, 1, 2, 0, 1.6); }
    G.gfx.flash(x + dx * 2, y + dy * 2, z + dz * 2, r, g, b, 36 * s, 42, .07);
  }
  // full composition: flash, fireball, sparks, chunks, smoke, shock ring, scorch, light, sound
  explode(x, y, z, s = 4, o = {}) {
    const p = this.p, [tr, tg, tb] = o.tint || [1, 1, 1], gd = y - G.world.groundAt(x, z, y + 2), f = Math.sqrt(s);
    p.add(T.FLARE, x, y, z, 0, 0, 0, .14, s * 3.6, s * 4.8, 2.2 * tr, 1.4 * tg, .85 * tb); p.add(T.GLOW, x, y, z, 0, 0, 0, .34, s * 3, s * 4, 3 * tr, 1.3 * tg, .45 * tb);
    let n = p.n(clamp(5 + s * 1.1, 5, 16)); for (let i = 0; i < n; i++) { const a = rand(6.28), e = rand(-.4, 1), k = s * rand(1, 3.6); p.add(T.FIRE, x + Math.cos(a) * s * .15, y + e * s * .15, z + Math.sin(a) * s * .15, Math.cos(a) * k, Math.abs(e) * k + 1, Math.sin(a) * k, rand(.4, .95) * (.7 + f * .12), s * rand(.3, .5), s * rand(.75, 1.15), tr, tg, tb, 1, 3.4, 5, 1, rand(-1.5, 1.5)); }
    n = p.n(clamp(2 + s * .6, 2, 9)); for (let i = 0; i < n; i++) p.add(T.SMOKE, x + rand(-.3, .3) * s, y + rand(0, .4) * s, z + rand(-.3, .3) * s, rand(-1, 1) * s, rand(.6, 1.7) * s, rand(-1, 1) * s, rand(1.3, 2.7) * (.6 + f * .16), s * .5, s * rand(1.3, 2.2), .12, .11, .115, .72, 1.8, 0, 1, rand(-.6, .6), rand(.06, .2));
    this.sparks(x, y, z, 0, .4, 0, clamp(8 + s * 2.2, 8, 34), 26 + s * 5, 7 * tr, 3 * tg, .8 * tb, .07 + s * .006);
    n = p.n(clamp(s * 1.6, 3, 15)); for (let i = 0; i < n; i++) p.add(T.CHUNK, x, y, z, rand(-1, 1) * s * 6, rand(.4, 1.3) * s * 5 + 8, rand(-1, 1) * s * 6, rand(.7, 1.5), rand(.1, .26) * f * .7, .1, 5, 1.2, .2, 1, .7, -44, 0, rand(-14, 14));
    const sea = G.world?.sea; if (sea && y < s * 1.6 + 3) sea.blast(x, z, s, Math.max(0, y - 1)); else if (gd < s * 1.2) { const gy = y - gd; p.add(T.RING, x, gy + .3, z, 0, 0, 0, .42 + s * .012, s * .4, s * 3.1, 2.4 * tr, 1.2 * tg, .5 * tb); this.d.add(x, gy, z, s * rand(1, 1.35)); const k = p.n(Math.min(12, 3 + s)); for (let i = 0; i < k; i++) { const a = i / k * 6.28 + rand(.4); p.add(T.SMOKE, x, gy + .8, z, Math.cos(a) * s * 5, rand(.5, 2), Math.sin(a) * s * 5, rand(.7, 1.5), s * .3, s * 1.05, .34, .29, .25, .42, 3.2, 0, 1, rand(-1, 1)); } }
    G.gfx.flash(x, y + 1, z, 1 * tr, .55 * tg, .22 * tb, 170 * s, 24 + s * 10, .3 + s * .02);
    if (s > 5) G.gfx.shock(_a.set(x, y, z), s * 5, Math.min(.05, .008 + s * .0022), .45);
    this.addShake(Math.min(.95, s * .055), x, y, z); if (!o.silent) G.audio.at(s > 9 ? 'boomL' : s > 4 ? 'boomM' : 'boomS', x, y, z, clamp(.5 + s * .06, .5, 1.3));
  }
  plasmaBurst(x, y, z, s, r = .35, g = 1.6, b = .9) {
    const p = this.p; p.add(T.FLARE, x, y, z, 0, 0, 0, .16, s * 3, s * 4, r * 3, g * 3, b * 3); for (let i = 0; i < p.n(9); i++) p.add(T.PLASMA, x, y, z, rand(-1, 1) * s * 3, rand(-1, 1) * s * 3, rand(-1, 1) * s * 3, rand(.25, .55), s * .6, s * 1.6, r * 6, g * 6, b * 6, 1, 4);
    p.add(T.ARING, x, y, z, 0, 0, 0, .3, s * .4, s * 2.3, r * 5, g * 5, b * 5); this.sparks(x, y, z, 0, .3, 0, 14, 40, r * 6, g * 6, b * 6, .08); G.gfx.flash(x, y, z, r, g, b, 120 * s, 45, .3); G.gfx.shock(_a.set(x, y, z), s * 4, .02, .35); this.addShake(.16, x, y, z);
  }
  bolt(ax, ay, az, bx, by, bz, r = 2, g = 4, b = 9, w = .22, life = .16) { this.bolts.push({ a: [ax, ay, az], b: [bx, by, bz], c: [r, g, b], w, t: 0, life }); if (this.bolts.length > 40) this.bolts.shift(); }
  beam(a, b, w, c, life) { this.beams.push({ a: a.clone(), b: b.clone(), w, c, t: 0, life }); }
  update(dt) {
    for (let i = this.bolts.length - 1; i >= 0; i--) { const o = this.bolts[i]; o.t += dt; if (o.t > o.life) { this.bolts.splice(i, 1); continue; } const k = 1 - o.t / o.life, [ax, ay, az] = o.a, [bx, by, bz] = o.b, l = Math.hypot(bx - ax, by - ay, bz - az), n = clamp(l / 2.2 | 0, 3, 14), j = Math.min(1.6, l * .09); let px = ax, py = ay, pz = az; for (let q = 1; q <= n; q++) { const f = q / n, m = q < n ? j : 0, x = ax + (bx - ax) * f + rand(-m, m), y = ay + (by - ay) * f + rand(-m, m), z = az + (bz - az) * f + rand(-m, m); this.s.add(px, py, pz, x, y, z, o.w * k, o.c[0] * k, o.c[1] * k, o.c[2] * k, 1); px = x; py = y; pz = z; } }
    for (let i = this.beams.length - 1; i >= 0; i--) { const o = this.beams[i]; o.t += dt; if (o.t > o.life) { this.beams.splice(i, 1); continue; } const k = 1 - o.t / o.life; this.s.add(o.a.x, o.a.y, o.a.z, o.b.x, o.b.y, o.b.z, o.w * (.25 + .75 * k * k), o.c[0] * k, o.c[1] * k, o.c[2] * k, 1); }
    this.shake *= Math.exp(-5.5 * dt); this.debris.update(dt);
  }
  flush() { this.p.update(); this.s.update(); this.d.update(); const u = this.ash.m.uniforms; u.uT.value = G.time; if (G.player) u.uV.value.lerp(G.player.vel, .2); }
  clear() { this.p.clear(); this.d.clear(); this.bolts.length = this.beams.length = this.debris.a.length = 0; this.shake = this.hitstop = 0; G.sup?.reset(); G.ground?.clear(); G.halves?.clear(); }
}
const _a = new THREE.Vector3();
