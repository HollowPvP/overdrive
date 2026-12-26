// CAIN: the pilot who went over to the Legion. He flies a real mech, not a rig of his own, invades once every stage,
// leaves when he is beaten, and comes back with another trick. The fifth time he stays down.
import * as THREE from 'three';
import { G, clamp, damp, rand, pick } from './ctx.js';
import { FOES } from './foes.js';
import { T } from './particles.js';
import { Mech } from './mech.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), _a = V(), _b = V(), _c = V(), HOT = [10, .9, .7], SC = 1.8;
let M = null; const eye = { value: new THREE.Color(5, .25, .2) };
export function forge(tex) { M = new Mech(tex, eye); M.remote = true; M.setPaint('cain'); M.setFrame('ronin'); M.setWeapons(['blade', 'plasma'], ['missile', 'missile']); M.size(SC); }
const pilots = () => G.net ? G.net.pilots() : [G.me], fury = e => e.hp < e.max * .35 && e.n0 > 2;
const shot = (e, dx, dy, dz, sp, dmg, r) => { const p = _a.set(e.p.x + Math.sin(e.yaw) * 6, e.p.y + 9, e.p.z + Math.cos(e.yaw) * 6); G.combat.shoot({ foe: true, p, v: _b.set(dx, dy, dz).multiplyScalar(sp), dmg: dmg * e.dmgM, k: 'orb', c: HOT, r, life: 4 }); G.fx.muzzle(p.x, p.y, p.z, dx, dy, dz, 2, 9, 1.4, .8); };
const ACTS = {
  // a burst from the arm cannon, led on the pilot
  burst(e, dt, E, P) { const n = 4 + Math.min(6, e.n0 * 1.4) | 0; E.steer(e, e.p.x + Math.cos(e.yaw) * 20 * e.side, e.p.z - Math.sin(e.yaw) * 20 * e.side, 26 * e.spd, dt, 5); if ((e.gT -= dt) <= 0) { e.gT = .15; e.cnt++; const q = E.ahead(P, Math.min(1, e.c.distanceTo(P.center) / 115)), d = _c.set(q.x - e.p.x + rand(-2, 2), q.y - e.p.y - 9, q.z - e.p.z + rand(-2, 2)).normalize(); shot(e, d.x, d.y, d.z, 115, 27, 1.1); G.audio.at('egun', e.c.x, e.c.y, e.c.z, .9, .7); } return e.cnt >= n; },
  // blades out: a line on the floor, then he is through you
  slash(e, dt, E, P) {
    if (e.st === 'wind') { e.vel.x *= Math.exp(-9 * dt); e.vel.z *= Math.exp(-9 * dt); e.sT -= dt; if (e.sT > .18) e.dir = V(P.center.x + P.vel.x * .22 - e.p.x, 0, P.center.z + P.vel.z * .22 - e.p.z).normalize(); const y = e.p.y + .6, L = 78; G.fx.s.add(e.p.x, y, e.p.z, e.p.x + e.dir.x * L, y, e.p.z + e.dir.z * L, .3 + (e.sT < .18 ? .9 : 0), 10, .7, .6, 0); if (e.sT > 0) return false; e.st = 'lunge'; e.sT = .42; e.hits = new Set(); G.audio.at('blade', e.c.x, e.c.y, e.c.z, 1.3, .6); G.audio.at('boost', e.c.x, e.c.y, e.c.z, 1, .7); return false; }
    e.vel.x = e.dir.x * 175; e.vel.z = e.dir.z * 175; if (P.pos.y > e.p.y + 5) e.vel.y = clamp((P.pos.y - e.p.y) * 5, 0, 60); G.fx.sparks(e.p.x, e.p.y + 1, e.p.z, 0, 1, 0, 5, 26); for (const q of pilots()) if (!e.hits.has(q) && Math.hypot(q.center.x - e.c.x, (q.center.y - e.c.y) * .7, q.center.z - e.c.z) < 9) { e.hits.add(q); if (q.hurt(105 * e.dmgM, e.c.x, e.c.y, e.c.z)) { q.vel.x += e.dir.x * 46; q.vel.z += e.dir.z * 46; q.vel.y = 18; q.ground = false; } }
    if ((e.sT -= dt) > 0) return false; e.vel.multiplyScalar(.25); if (--e.cnt > 0) { e.st = 'wind'; e.sT = .42; return false; } return true;
  },
  volley(e, dt, E) { e.vel.x *= Math.exp(-3 * dt); e.vel.z *= Math.exp(-3 * dt); if ((e.gT -= dt) <= 0) { e.gT = .11; e.cnt++; const s = e.cnt % 2 ? 1 : -1; E.missile(e, 'body', s * 3, 6, -1, 34); G.audio.at('missile', e.c.x, e.c.y, e.c.z, .8, .8); } return e.cnt >= 4 + Math.min(8, e.n0 * 1.5 | 0); },
  // up, over, and down on top of you
  slam(e, dt, E, P) { if (e.st === 'wind') { e.st = 'fire'; e.vel.y = 58; const q = E.ahead(P, .9); e.vel.x = clamp((q.x - e.p.x) / 1.5, -75, 75); e.vel.z = clamp((q.z - e.p.z) / 1.5, -75, 75); e.air = true; G.audio.at('boost', e.c.x, e.c.y, e.c.z, 1.1, .6); G.fx.dust(e.p.x, e.p.y, e.p.z, 0, 0, 3, 12); e.sT = 3; return false; } if (e.vel.y < 6) { e.vel.y -= 190 * dt; const g = G.world.groundAt(e.p.x, e.p.z, e.p.y + 2); G.fx.d.add(e.p.x, g, e.p.z, 16, .12, 1); } if ((e.sT -= dt) > 0 && e.air) return false; const { x, y, z } = e.p; G.fx.explode(x, y + 1, z, 11); G.fx.addShake(.8, x, y, z); G.combat.blast(x, y + 1, z, 17, 85 * e.dmgM, { foe: true }); E.shockwave(x, z, 62, 42 * e.dmgM, 56, y); return true; },
  // a railgun he took from somebody
  snipe(e, dt, E, P) { e.vel.x *= Math.exp(-7 * dt); e.vel.z *= Math.exp(-7 * dt); if (e.st === 'wind') { e.st = 'fire'; e.sT = 1.25; e.lock = P.center.clone(); G.audio.at('tele', e.c.x, e.c.y, e.c.z, 1.2, .6); } e.sT -= dt; const hot = e.sT < .28, o = _a.set(e.p.x + Math.sin(e.yaw) * 5, e.p.y + 10, e.p.z + Math.cos(e.yaw) * 5).clone(); if (!hot) e.lock.lerp(_b.copy(P.center).addScaledVector(P.vel, .1), 1 - Math.exp(-8 * dt)); const d = _b.subVectors(e.lock, o).normalize().clone(); G.fx.s.add(o.x, o.y, o.z, o.x + d.x * 320, o.y + d.y * 320, o.z + d.z * 320, hot ? .4 : .13, 10, hot ? 7 : .2, hot ? 7 : .3, 0); if (e.sT > 0) return false; G.combat.shoot({ foe: true, p: o, v: d.multiplyScalar(520), dmg: 150 * e.dmgM, k: 'shell', c: [12, .8, 1.4], r: .8, life: 1 }); G.audio.at('rail', o.x, o.y, o.z, 1.2, .7); return --e.cnt <= 0 || (e.st = 'wind', false); },
};
FOES.cain = { mini: true, cn: 9, whole: true, name: 'CAIN', defs: { body: { at: [0, 9, 0] } }, hp: 6500, armor: .18, r: 5, dmg: 24, pts: 4000, react: 30, sal: 30, boom: 9, spheres: [['body', 0, 0, 0, 4.2], ['body', 0, 4.2, 0, 3.4], ['body', 0, -5, 0, 3]],
  init(e, o) { e.n0 = Math.max(1, o.tier || 1); e.name = 'CAIN'; e.phase = Math.min(5, e.n0); e.tier = e.n0; e.act = null; e.cd = 2; e.jump = 2; e.dodgeT = 1; e.last = ''; e.p.y = o.y ?? 120; e.vel.y = -70; e.air = true; e.spd = 1 + Math.min(.45, e.n0 * .07); G.story.cain(e, 'come'); G.audio.play('horn', 1, 1.5); G.hud.toast('CAIN', ['THE INVADER', 'HE CAME BACK', 'REARMED', 'REBUILT', 'THE LAST DUEL'][e.n0 - 1] || 'REBUILT AGAIN', 'warn wave'); },
  ai(e, dt, E) {
    const P = G.player, dx = P.center.x - e.p.x, dz = P.center.z - e.p.z, d = Math.hypot(dx, dz) || 1, mad = fury(e); if (e.land !== 1) { E.ground(e, dt); if (!e.air || e.t > 14) { e.land = 1; const { x, y, z } = e.p; G.fx.explode(x, y + 2, z, 14); G.fx.dust(x, y, z, 0, 0, 5, 20); G.fx.addShake(.9, x, y, z); G.audio.at('boomL', x, y, z, 1.2, .8); E.shockwave(x, z, 40, 30 * e.dmgM, 60, y); } return; }
    if (!e.half && e.hp < e.max * .5) { e.half = 1; if (G.net?.host) G.net.emit(['cain', 'half', e.n0]); G.story.cain(e, 'half'); }
    if (e.act) { if (e.act !== 'slash' || e.st === 'wind') E.face(e, dt, 9); if (ACTS[e.act](e, dt, E, P)) { e.act = null; e.st = 'move'; e.cd = rand(.7, 1.5) * (mad ? .55 : 1) / e.spd; } }
    else {
      const s = d > 62 ? 1 : d < 30 ? -1 : 0; E.steer(e, e.p.x + (dx / d * s + dz / d * e.side) * 40, e.p.z + (dz / d * s - dx / d * e.side) * 40, (d > 120 ? 72 : 44) * e.spd, dt, 5); E.face(e, dt, 8);
      if ((e.dodgeT -= dt) <= 0) { e.dodgeT = rand(1.4, 3.2) / e.spd; e.side *= -1; const k = 95 * e.side; e.vel.x = dz / d * k; e.vel.z = -dx / d * k; G.audio.at('boost', e.c.x, e.c.y, e.c.z, .7, .9); } if ((e.jump -= dt) <= 0 && !e.air) { e.jump = rand(2.5, 5); e.vel.y = P.air > 9 ? 46 : 30; e.air = true; }
      if ((e.cd -= dt) <= 0) { const l = ['burst', 'slash', ...(e.n0 > 1 ? ['volley'] : []), ...(e.n0 > 2 ? ['slam'] : []), ...(e.n0 > 3 ? ['snipe'] : [])].filter(k => k !== e.last && !(k === 'slash' && (d > 95 || P.air > 18))); e.last = e.act = pick(l.length ? l : ['burst']); e.st = 'wind'; e.gT = .2; e.cnt = e.act === 'slash' ? e.n0 > 2 ? mad ? 3 : 2 : 1 : e.act === 'snipe' ? mad ? 2 : 1 : 0; e.sT = .6; if (e.act === 'slash') G.audio.at('tele', e.c.x, e.c.y, e.c.z, 1, 1.4); }
    }
    E.ground(e, dt); if (e.vel.y > 0 || e.p.y > G.world.groundAt(e.p.x, e.p.z, e.p.y + 2) + 1.5) e.air = true; if (mad && Math.random() < dt * 20) G.fx.sparks(e.c.x + rand(-2, 2), e.c.y + rand(-3, 3), e.c.z + rand(-2, 2), 0, 1, 0, 5, 24);
  },
  pose(e, dt) {
    e.rig.root.rotation.set(0, e.yaw, 0); if (dt <= 0 || !M) return; const g = G.world.groundAt(e.p.x, e.p.z, e.p.y + 3), up = e.p.y > g + 1.2, P = G.player.center; if (e.st === 'lunge' && e.was !== 'lunge') { M.slash(0); M.surge = 1; } e.was = e.st; M.od = damp(M.od, fury(e) ? 1 : e.st === 'lunge' ? .8 : 0, 5, dt); M.dmg = clamp(1 - e.hp / e.max - .3, 0, 1); M.size(SC); M.crouch.t = e.st === 'wind' ? .7 : 0;
    M.update(dt, { pos: e.p, vel: e.vel, yaw: e.yaw, pitch: 0, aim: _a.copy(P), ground: !up, boosting: Math.hypot(e.vel.x, e.vel.z) > 40, dash: e.st === 'lunge' ? 1 : 0, jet: up && e.vel.y > 2 });
  },
  // beaten: he leaves, or on the fifth day he does not
  exit(e) {
    G.story.cain(e, 'go'); const end = e.n0 === 5; G.sup.later.push([.5, () => G.game.gift(1, end ? 'CAIN IS DEAD' : 'CAIN DRIVEN OFF')]); leave = { p: e.p.clone(), v: V(0, end ? 0 : 14, 0), yaw: e.yaw, t: 0, end }; G.gfx.shock(e.c, 120, .06, 1); G.slow = Math.max(G.slow, .5);
  },
};
let leave = null;
export function rivalUpdate(dt) {
  const l = leave; if (!l || !M) return; l.t += dt; if (l.t > (l.end ? 3.2 : 3)) { if (l.end) { G.fx.explode(l.p.x, l.p.y + 6, l.p.z, 24); G.gfx.shock(l.p, 170, .08, 1.2); G.fx.addShake(1); G.audio.play('boomL', 1.1, .6); } leave = null; return; }
  if (l.end) { M.crouch.t = 1.8; if (Math.random() < dt * 9) G.fx.explode(l.p.x + rand(-4, 4), l.p.y + rand(2, 12), l.p.z + rand(-4, 4), rand(2, 5)); } else { M.crouch.t = 0; l.v.y += 95 * dt; G.fx.trail(l.p.x, l.p.y + 2, l.p.z, 2.4, true); } l.p.addScaledVector(l.v, dt); M.dmg = 1; M.od = 0;
  M.update(dt, { pos: l.p, vel: l.v, yaw: l.yaw, pitch: l.end ? -.5 : 0, aim: _a.set(l.p.x + Math.sin(l.yaw) * 30, l.p.y + (l.end ? -8 : 10), l.p.z + Math.cos(l.yaw) * 30), ground: l.end, boosting: false, dash: 0, jet: !l.end }); if (Math.random() < dt * 14) G.fx.p.add(T.FIRE, l.p.x + rand(-2, 2), l.p.y + rand(4, 11), l.p.z + rand(-2, 2), 0, 5, 0, .6, 1.4, 2.4, 1, .8, .6);
}
export const rivalReset = () => { leave = null; };
