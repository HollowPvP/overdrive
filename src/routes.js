// What waits at the bottom of each pit: a battlefield, something that is different about it, and what you get for going.
import { G, pick, rand } from './ctx.js';
import { THEMES } from './shaders.js';
import { T } from './particles.js';
export const TWISTS = {
  volatile: ['UNSTABLE CORES', 'Machines explode a moment after they die'],
  lowg: ['LOW GRAVITY', 'You jump higher and fall slowly'],
  elites: ['ELITE GUARD', 'Three times as many elite machines'],
  horde: ['OVERRUN', 'A third more machines'],
  armor: ['HEAVY PLATING', 'Machines have 35% more hull'],
  fast: ['OVERCLOCKED', 'Machines move 20% faster'],
  glass: ['GLASS WAR', 'You deal 40% more damage and take 40% more'],
  night: ['DEAD GRID', 'Every fight here is in the dark'],
  rain: ['BOMBARDMENT', 'Artillery keeps falling around you'],
  quiet: ['CLEAR SKIES', 'Nothing unusual. A smaller reward'],
};
export const PRIZES = {
  rare: ['A free Experimental upgrade'], salv: ['90 salvage'], fix: ['Full repair, and 200 more hull'], two: ['Pick two upgrades after each of your next two rounds'], ult: ['Your ultimate charges 50% faster here'], evo: ['A missing part for one of your evolutions'], small: ['30 salvage and a repair'],
};
export const is = k => G.game.tw === k;
export function offer() {
  const a = G.ui.nextMap(); let b = G.ui.nextMap(); for (let i = 0; i < 9 && b === a; i++) b = G.ui.nextMap(); const T0 = Object.keys(TWISTS).filter(k => k !== G.game.tw), P0 = Object.keys(PRIZES).filter(k => k !== 'small' && !(k === 'two' && G.game.wave >= 25)), out = [];
  for (const m of [a, b]) { const t = pick(T0.filter(k => !out.some(o => o.t === k))); const r = t === 'quiet' ? 'small' : pick(P0.filter(k => !out.some(o => o.r === k))); out.push({ m, t, r }); } return out;
}
export const valid = o => o && typeof o === 'object' && [[THEMES, o.m], [TWISTS, o.t], [PRIZES, o.r]].every(([d, k]) => typeof k === 'string' && Object.hasOwn(d, k));
// on landing: every pilot collects for themselves
export function claim(o) {
  const g = G.game, S = G.S, P = G.me; g.tw = o.t; g.prize = o.r; g.rainT = 5; if (o.r === 'rare') g.gift(1, 'REWARD', 2); if (o.r === 'evo') g.part(); if (o.r === 'salv') g.salvage += 90; if (o.r === 'small') { g.salvage += 30; P.hp = Math.min(S.hp, P.hp + S.hp * .4); } if (o.r === 'two') g.extra = 2; if (o.r === 'fix') { S.hp += 200; P.hp = S.hp; P.armor = S.armor; }
  setTimeout(() => G.state === 'play' && G.hud.toast(TWISTS[o.t][0], TWISTS[o.t][1].toUpperCase(), 'warn'), 2300);
}
// the bombardment: each player's own game drops shells near them
export function weather(dt) { const g = G.game, P = G.me; if (g.tw !== 'rain' || g.phase !== 'fight' || G.sunder.on || P.dead || G.cine.on || (g.rainT -= dt) > 0) return; g.rainT = rand(1.6, 3); for (let i = 0; i < 2; i++) { const a = rand(6.28), r = i ? rand(14, 40) : rand(0, 9), x = P.pos.x + P.vel.x * .9 + Math.sin(a) * r, z = P.pos.z + P.vel.z * .9 + Math.cos(a) * r, y = G.world.groundAt(x, z, P.pos.y + 3), w = G.world; G.fx.d.add(x, y, z, 11, 1.4, 1); G.sup.later.push([1.4, () => { if (G.world !== w || G.state !== 'play') return; G.fx.s.add(x, y + 120, z, x, y, z, 1.4, 9, 3, .8, 2); G.fx.explode(x, y + 1, z, 9); G.combat.blast(x, y + 1, z, 11, 55 * (1 + .05 * g.wave), { foe: true, local: true }); G.enemies.within({ x, y, z }, 11, e => G.enemies.damage(e, 160 * G.S.dmg, { x: e.c.x, y: e.c.y, z: e.c.z, aux: true })); }]); } }
export const pop = e => { if (e.boss || e.F.mini) return; const q = e.c.clone(), r = Math.min(15, 6 + e.r); G.fx.d.add(q.x, G.world.groundAt(q.x, q.z, q.y), q.z, r, .6, 1); G.sup.later.push([.6, () => { G.fx.explode(q.x, q.y, q.z, r * .7, { silent: Math.random() < .5 }); G.combat.blast(q.x, q.y, q.z, r, 45 * (1 + .05 * G.game.wave), { foe: true, local: true }); if (!G.net || G.net.host) G.combat.blast(q.x, q.y, q.z, r, 90 * (1 + .1 * G.game.wave)); }]); };
