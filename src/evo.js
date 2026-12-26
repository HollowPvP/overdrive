// Evolutions: two upgrades that fit together become a new way to fight. Two for each mech.
import * as THREE from 'three';
import { G, clamp, rand, pick } from './ctx.js';
import { T } from './particles.js';
import { hole, deepFreeze, live, near } from './mods.js';
const V = () => new THREE.Vector3(), _a = V(), _b = V(), RED = [12, .9, 1.4], DOME = 17;
const st = () => G.combat.mod.ev ||= { t: 0, n: 0, hc: 0, shots: 0, fire: 0, still: 0, from: null };
const later = (t, f) => G.sup.later.push([t, () => { if (G.state === 'play') f(); }]);
// a beam from orbit onto one machine
function lance(e) { const { x, y, z } = e.c, g = G.world.groundAt(x, z, y), F = G.fx; F.beam(_a.set(x, 170, z), _b.set(x, g, z), 4.5, [13, 7, 1.6], .45); F.explode(x, y, z, 9); F.p.add(T.RING, x, g + .5, z, 0, 0, 0, .5, 3, 22, 12, 6, 1.4); G.audio.at('rail', x, y, z, .9, .6); G.combat.blast(x, y, z, 13 * G.S.blast, G.combat.dm(420), { knock: 24 }); }
// everything standing on the line between two points
function cut(a, b, dmg) { const dx = b.x - a.x, dz = b.z - a.z, L = dx * dx + dz * dz || 1; G.fx.beam(_a.set(a.x, a.y, a.z), _b.set(b.x, b.y, b.z), 1.1, RED, .22); for (const e of live()) { const k = clamp(((e.c.x - a.x) * dx + (e.c.z - a.z) * dz) / L, 0, 1); if (Math.hypot(e.c.x - a.x - dx * k, e.c.z - a.z - dz * k) > 6 + e.r || Math.abs(e.c.y - a.y) > 14 + e.r) continue; G.enemies.damage(e, G.combat.dm(dmg), { x: e.c.x, y: e.c.y, z: e.c.z, aux: true, knock: 12, dx, dy: 4, dz }); G.fx.sparks(e.c.x, e.c.y, e.c.z, 0, .5, 0, 9, 34, ...RED); } }
// one of the pilot's own hits; the answer multiplies its damage
export function hit(e, o) {
  const v = G.S.evo; o.reap = false; if (!v || o.aux) return 1; const M = st(), w = o.w;
  if (v.dawn && (w === 'missile' || w === 'nuke') && ++M.n >= (w === 'nuke' ? 2 : 8)) { M.n = 0; later(.12, () => e.dead || lance(e)); }
  if (v.hole && w === 'rail' && M.hc <= 0) { M.hc = 2.6; hole(e.c, 1.15); }
  if (v.winter && w === 'rail' && e.frz > G.time && !(e.wnt > G.time)) { e.wnt = G.time + 1.2; const c = e.c.clone(); later(.06, () => { G.fx.explode(c.x, c.y, c.z, 10, { tint: [.7, 1.3, 2] }); G.fx.plasmaBurst(c.x, c.y, c.z, 9, .6, 2, 3.4); G.audio.at('glassB', c.x, c.y, c.z, 1.1, .7); G.combat.blast(c.x, c.y, c.z, 17 * G.S.blast, G.combat.dm(430), { knock: 22 }); deepFreeze(c, 28, 1.7); }); }
  if (v.comet && !G.player.ground) { const P = G.player; P.en = Math.min(100, P.en + .8); P.air = 0; }
  if (v.harvest && !e.boss && !e.F.mini && e.hp < e.max * .3) { const P = G.player, c = e.c; P.hp = Math.min(G.S.hp, P.hp + 14); P.en = Math.min(100, P.en + 25); P.air = 0; G.fx.beam(_a.set(c.x - 9, c.y + 7, c.z), _b.set(c.x + 9, c.y - 7, c.z), .8, RED, .2); G.audio.at('sliceHit', c.x, c.y, c.z, 1, .7); o.reap = true; }
  return v.fort && M.still > .7 ? 1.35 : 1;
}
export function dashed(P) {
  const v = G.S.evo; if (!v) return; if (v.phantom) { const a = P.center.clone(); later(.17, () => { const b = P.center.clone(); cut(a, b, 210); later(.4, () => cut(a, b, 210)); later(.75, () => cut(b, a, 210)); }); }
  if (v.hedge) for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + rand(.5); G.combat.shoot({ p: _a.set(P.pos.x, P.pos.y + 3, P.pos.z), v: _b.set(Math.sin(a) * 34, 17, Math.cos(a) * 34), dmg: 85, blast: 9, k: 'mine', beh: 'mine', c: [10, 3, .6], r: .7, life: 9, w: 'mine' }); }
}
// the bastion's slam sends cracks running along the ground to the nearest machines
export function slammed(p) {
  if (!G.S.evo?.rift) return; const o = p.clone(), l = live().filter(e => !e.F.fly).sort((a, b) => a.c.distanceTo(o) - b.c.distanceTo(o)).slice(0, 5); while (l.length < 5) l.push(null);
  l.forEach((e, i) => { let x = o.x, z = o.z, a = e ? 0 : i * 1.257; for (let k = 1; k <= 11; k++) later(k * .06, () => { if (e && !e.dead) a = Math.atan2(e.c.x - x, e.c.z - z); x += Math.sin(a) * 8.5; z += Math.cos(a) * 8.5; const y = G.world.groundAt(x, z, o.y + 6); G.fx.explode(x, y + .5, z, 3.6, { silent: k % 4 !== 1 }); G.fx.dust(x, y, z, 0, 0, 1.4, 3); G.fx.d.add(x, y, z, 5, 1.2, 1); G.combat.blast(x, y + 1, z, 8.5 * G.S.blast, G.combat.dm(95), { knock: 16, own: 1 }); }); });
}
export function tick(dt) {
  const v = G.S.evo, P = G.player; if (!v || P.dead || G.state !== 'play') return; const M = st(), c = P.center, s = G.fx.s; M.hc -= dt; const n = G.game.stats.shots; if (n !== M.shots) { M.shots = n; M.fire = .45; } M.fire -= dt;
  if (v.storm && M.fire > 0 && (M.t -= dt) <= 0) { M.t = .3; const l = live().filter(e => e.c.distanceTo(c) < 190); if (l.length) { G.combat.shoot({ p: _a.set(c.x, c.y + 5, c.z), v: _b.set(rand(-34, 34), rand(34, 52), rand(-34, 34)), dmg: 70, blast: 7, k: 'missile', c: [6, 2.6, .7], r: .5, life: 3.6, w: 'missile', tgt: Math.random() < .5 ? near(c, 190) || l[0] : pick(l), turn: 7, acc: 170, max: 175, big: .8 }); G.audio.play('missile', .28, 1.4); } }
  if (v.comet && !P.ground && M.fire > 0 && !P.slam && P.vel.y < -1) P.vel.y = -1;
  if (v.fort) {
    M.still = P.ground && !P.boosting && P.dashT <= 0 && Math.hypot(P.vel.x, P.vel.z) < 9 ? M.still + dt : 0; const k = clamp((M.still - .4) / .3, 0, 1); if (k <= 0) return;
    for (const [h, r] of [[0, 1], [.5, .87], [.86, .5]]) for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283 + G.time * .25, b = a + .349, R = DOME * r * k, y = P.pos.y + 1 + h * DOME * k; s.add(P.pos.x + Math.sin(a) * R, y, P.pos.z + Math.cos(a) * R, P.pos.x + Math.sin(b) * R, y, P.pos.z + Math.cos(b) * R, .16, 5, 2.6, .5, 0); }
    if (k === 1) for (let i = G.combat.ep.length - 1; i >= 0; i--) { const p = G.combat.ep[i]; if (p.p.distanceTo(P.pos) < DOME) { G.fx.sparks(p.p.x, p.p.y, p.p.z, 0, .3, 0, 5, 24, 9, 5, 1); G.combat.kill(G.combat.ep, i); G.audio.at('ric', p.p.x, p.p.y, p.p.z, .4); } }
  }
}
