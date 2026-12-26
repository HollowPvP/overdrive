// Armour that breaks. Heavy machines, elites, Cain and every boss carry a break gauge. The right button fills it fastest.
// When it is full the machine is stunned and takes far more damage for a few seconds.
// Bosses also have a limit on how fast their hull can go: past it, most of a hit is wasted, until their armour is broken.
import { G, clamp, rand } from './ctx.js';
import { T } from './particles.js';
import { fall } from './bosses.js';
import { vesperDown } from './vesper.js';
const HEAVY = { missile: 4.5, rocket: 3.5, rail: 6, nuke: 48, mine: 4.5, lava: 5, grapple: 26, blink: 24, slug: 3, blade: 1.1, disc: 2, saw: 1.6, flak: .7, plasma: 1, hole: 4 }, TOUGH = ['walker', 'siege', 'warden', 'brood', 'artillery'];
export const tough = e => e.boss || e.F.mini || !!e.elite || TOUGH.includes(e.type);
export const broken = e => e.brk > G.time;
const need = e => (e.boss ? 100 : e.F.mini ? 75 : e.type === 'siege' ? 60 : 26) * (1 + .3 * Math.min(4, e.bkN || 0));
// what one of the pilot's own hits does to the gauge
export function points(e, o, d) { if (!tough(e) || broken(e)) return 0; const S = G.S; return ((o.own ? 20 : o.aux ? 0 : HEAVY[o.w] || 0) + Math.min(6, d / e.max * (e.boss ? 60 : 14))) * (G.player.ctrT > 0 ? 2 : 1) * (1 + .4 * S.breaker) * (o.sup ? 2 : 1); }
export function wear(e, n) { if (!(n > 0) || !tough(e) || broken(e) || e.dying || e.dead || e.act === 'enter' || e.act === 'ascend' || e.hid) return; e.pz = (e.pz || 0) + n / need(e); e.pzT = 5; if (e.pz >= 1) { const t = e.boss ? 4.5 : e.F.mini ? 3 : 3.2; e.bkN = (e.bkN || 0) + 1; G.net?.emit(['bk', e.id, t]); shatter(e, t); } }
// the moment it gives; also played on a co-op partner's side
export function shatter(e, t) {
  t += G.S.shatter * 1.5; e.pz = 0; e.brk = G.time + t; const { x, y, z } = e.c, s = clamp(e.r, 3, 14); G.fx.p.add(T.ARING, x, y, z, 0, 0, 0, .4, s, s * 3.4, 9, 6, 1.4); G.fx.sparks(x, y, z, 0, .6, 0, 26, 60, 11, 8, 2, .14); G.gfx.shock(e.c, s * 7, .05, .5); G.fx.addShake(e.boss ? .6 : .2, x, y, z); G.audio.at('glassB', x, y, z, 1.4, .6); G.audio.at('crash', x, y, z, 1.1, .8); G.slow = Math.max(G.slow, e.boss ? .35 : .12); G.hud.tick(e.boss || e.F.mini ? e.name + ' BROKEN. HIT IT NOW' : e.type.toUpperCase() + ' BROKEN', 2);
  if (G.S.rupture) G.sup.later.push([.05, () => { G.fx.explode(x, y, z, 10, { tint: [1.6, 1.3, .4] }); G.combat.blast(x, y, z, 24 * G.S.blast, G.combat.dm(260 * G.S.rupture), { knock: 34 }); }]);
  if (G.net && !G.net.host) return; for (let i = 0; i < 3; i++) G.enemies.plate(e, 1.4); if (!e.boss) { e.stag = Math.max(e.stag, t); if (e.act) { e.act = null; e.cd = 1; } e.st = 'move'; G.enemies.free(e); return; }
  if (e.act === 'ascend' || e.act === 'enter' || e.act === 'leap') return; e.beamOn = false; e.b1 = 0; G.audio.stopLoop('beam');
  if (e.type === 'boss') { e.act = null; e.aT = .8; e.lift = 0; e.rx = 0; e.stag = Math.max(e.stag, t); } else if (e.type === 'vesper') vesperDown(e, t, 'ARMOR BROKEN. HIT IT.'); else if (e.type !== 'typhon') fall(e, t, e.name + ' IS BROKEN', 'HIT IT NOW'); else if (e.act === 'tower') { fall(e, t, 'TYPHON IS BROKEN', 'HIT IT NOW'); e.act = 'tower'; }
}
export function cool(e, dt) { if (e.pz > 0 && (e.pzT = (e.pzT || 0) - dt) < 0) e.pz = Math.max(0, e.pz - dt * .06); if (e.bud !== undefined) e.bud = Math.min(e.max * .05, e.bud + e.max * dt / life(e) * (broken(e) ? 1.7 : 1)); if (broken(e) && Math.random() < dt * 26) G.fx.sparks(e.c.x + rand(-.6, .6) * e.r, e.c.y + rand(-.4, .6) * e.r, e.c.z + rand(-.6, .6) * e.r, 0, .8, 0, 4, 22, 11, 8, 2, .1); }
// the shortest a boss can live, in seconds, if nobody breaks it
const life = e => e.F.mini ? 30 : e.B.bars ? 200 : 78 + Math.min(32, G.game.wave * .9);
// an ultimate has an allowance of its own, so it always takes a real bite, but one press never ends the fight
export function limit(e, d, o) {
  e.bud ??= e.max * .05; let k = Math.min(d, Math.max(0, e.bud)); e.bud -= k; let left = d - k; if (left <= 0) return k;
  if (o.sup) { const m = e.max * .13, t = G.time; e.sb = Math.min(m, (e.sb ?? m) + (t - (e.sbT ?? t)) * m / 22); e.sbT = t; const q = Math.min(left, e.sb); e.sb -= q; k += q; left -= q; }
  return k + Math.min(left * .05, e.max * .004);
}
