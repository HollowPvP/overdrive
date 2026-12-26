// Boss bodies built from the same hard-surface parts as the pilots' mechs, at several times the size and in the
// Legion's own liveries. The bones the bosses move and shoot with stay where they were: this only changes what hangs on them.
import * as THREE from 'three';
import { Kit, PAL } from './kit.js';
import { defs } from './mech.js';
import { FOES } from './foes.js';
import './foes2.js';
const PI = Math.PI, RED = [1, .1, .025], HOT = [1, .34, .06], GOLD = [1, .62, .16], K = fn => { const k = new Kit(); fn(k); return k.geo(); };
const enc = c => c.map(v => Math.min(255, Math.round(Math.sqrt(v) * 255))), H16 = v => typeof Float16Array !== 'undefined' ? v : THREE.DataUtils.toHalfFloat(v), cache = {};
const src = F => cache[F] ||= defs(F);
// one mech part, scaled and painted; optics and energy lines burn in the boss's own colour
function part(geo, sc, C, eye) {
  const g = new THREE.BufferGeometry(); for (const n in geo.attributes) g.setAttribute(n, geo.attributes[n].clone()); if (geo.userData.sol) g.userData.sol = geo.userData.sol; const p = g.attributes.position.array, u = g.attributes.uv.array, c = g.attributes.aCol, m = g.attributes.aMat, map = new Map(), e = enc(eye);
  for (let i = 0; i < p.length; i++) p[i] *= sc; for (let i = 0; i < u.length; i++) u[i] *= 1.7; for (const n of ['bone', 'bone2', 'orange']) map.set(enc(PAL[n][0]).join(), [enc(C[n][0]), H16(C[n][1]), H16(C[n][2])]);
  for (let i = 0; i < c.count; i++) { const em = m.getZ(i); if (em < 0) { c.array.set(e, i * 4); m.setZ(i, -em); } else if (!em) { const k = map.get(c.array[i * 4] + ',' + c.array[i * 4 + 1] + ',' + c.array[i * 4 + 2]); if (k) { c.array.set(k[0], i * 4); m.array[i * 4] = k[1]; m.array[i * 4 + 1] = k[2]; } } }
  g.computeBoundingSphere(); return g;
}
// hang a chain of mech parts on a bone: names whose own parent is in the list follow it, the first one sits at `at`
function mount(D, pre, bone, F, sc, C, eye, list, at = [0, 0, 0], rot = [0, 0, 0], turn = {}) {
  const S = src(F); D[pre] = { p: bone, at, rot }; for (const n of list) { const d = S[n], up = list.includes(d.p); D[pre + n] = { p: up ? pre + d.p : pre, at: up || d.p ? (d.at || [0, 0, 0]).map((v, i) => up || i !== 3 ? v * sc : 0) : [0, 0, 0], rot: turn[n] || d.rot }; if (!up) { if (list.indexOf(n) === 0) D[pre + n].at = [0, 0, 0]; } if (d.geo) D[pre + n].geo = part(d.geo, sc, C, eye); }
}
const both = l => l.flatMap(n => [n + '0', n + '1']), UPPER = ['torso', 'head', ...both(['pauld', 'bst', 'vern'])];
const wipe = (D, l) => l.forEach(n => delete D[n].geo);

{ // ASURA: a crimson blademaster, two and a half times the size of yours
  const D = FOES.asura.defs, s = 2.55, C = { bone: [[.40, .018, .014], .3, .3], bone2: [[.035, .033, .04], .36, .6], orange: [[.80, .50, .12], .24, .95] }, eye = [1, .12, .03], F = 'ronin', own = D.pack.geo;
  wipe(D, ['hips', 'torso', 'head', ...both(['pauld', 'arm', 'fore', 'th', 'sh', 'ft'])]); const one = (b, n, at, rot) => mount(D, 'x' + b, b, F, s, C, eye, [n], at, rot);
  D.torso.at = [0, s, 0]; D.head.at = [0, 2.75 * s, .6]; D.core.at = [0, 3.7, 3.5]; D.pack.at = [0, 4, -4.6]; D.crest.at = [0, 2.5, .8]; one('hips', 'hips'); one('torso', 'torso'); one('head', 'head');
  D.core.geo = K(k => { k.set('gold').at(0, 0, -.2, PI / 2).ring(1.35, .3, .5, 28); k.glow([1, .22, .04], 5).at(0, 0, 0, PI / 2).lathe([[0, -.5], [.8, -.3], [1.05, 0], [.7, .3], [0, .45]], 22); });
  for (const [q, m] of [[0, 1], [1, -1]]) {
    D['pauld' + q].at = [m * 2.1 * s, 1.85 * s, -.1]; D['arm' + q].at = [m * 2.62 * s, 1.55 * s, -.1]; D['fore' + q].at = [0, -1.45 * s, 0]; D['blade' + q].at = [0, -1.5 * s, 0]; D['th' + q].at = [m * 1.08 * s, -.13, 0]; D['sh' + q].at = [0, -2.2 * s, 0]; D['ft' + q].at = [0, -2.3 * s, 0];
    one('pauld' + q, 'pauld' + q); one('arm' + q, 'arm' + q); one('fore' + q, 'fore' + q, [0, 0, 0], [PI / 2, 0, 0]); one('th' + q, 'thigh' + q); one('sh' + q, 'shin' + q); one('ft' + q, 'foot' + q); mount(D, 'xsk' + q, 'hips', F, s, C, eye, ['skirt' + q], [m * 1.3 * s, .3 * s, .1 * s]); mount(D, 'xb' + q, 'torso', F, s, C, eye, ['bst' + q], [m * 1.02 * s, 1.35 * s, -1.85 * s]);
  }
}
{ // SERAPH: a white and gold mech hung in the air inside its halo
  const D = FOES.seraph.defs, s = 2.5, C = { bone: [[.74, .74, .72], .3, .05], bone2: [[.80, .52, .14], .24, .95], orange: [[.09, .10, .13], .4, .5] }, eye = [1, .55, .14];
  wipe(D, ['body', 'ringA', 'ringB']); const L = ['hips', 'torso', 'head', ...both(['pauld', 'arm', 'fore', 'bst', 'vern', 'skirt', 'thigh', 'shin', 'foot'])]; const T = {}; for (const [q, m] of [[0, 1], [1, -1]]) { T['arm' + q] = [-.25, 0, m * .62]; T['fore' + q] = [.7, m * .3, 0]; T['thigh' + q] = [q ? -.35 : .12, 0, m * .1]; T['shin' + q] = [q ? .75 : .35, 0, 0]; T['foot' + q] = [.75, 0, 0]; }
  mount(D, 'x', 'body', 'longbow', s, C, eye, L, [0, -4.6, 0], [0, 0, 0], T); D.eye.at = [0, 1.6, 3.6]; D.eye.geo = K(k => { k.set('gold').at(0, 0, -.2, PI / 2).ring(1.7, .36, .7, 32); k.glow([1, .5, .12], 5).at(0, 0, 0, PI / 2).lathe([[1.35, -.4], [1.2, .2], [.7, .5], [0, .6]], 28); k.set('gold').at(0, 0, .55).box(.18, 2.6, .14, .03); });
  for (let i = 0; i < 6; i++) D['wing' + i].at = [(i < 3 ? 1 : -1) * 2.6, 3.4 - (i % 3) * 1.5, -5]; D.halo.at = [0, 1, -3];
}
{ // IXION: a heavy gunner riding its own siege wheel
  const D = FOES.ixion.defs, s = 2.7, C = { bone: [[.62, .30, .03], .42, .2], bone2: [[.10, .105, .115], .44, .5], orange: [[.42, .025, .018], .4, .2] }, eye = [1, .2, .03], T = {}; for (const [q, m] of [[0, 1], [1, -1]]) T['arm' + q] = [-.15, 0, m * .3];
  mount(D, 'x', 'body', 'bastion', s, C, eye, ['torso', 'head', ...both(['pauld', 'arm', 'fore', 'bst'])], [0, 15.2, 0], [0, 0, 0], T);
  D.yoke = { p: 'body', geo: K(k => { k.set('metalD').at(0, 14.6, 0).box(9, 1.6, 4.4, .4); k.set('steel').at(0, 15, 0).cyl(2.6, 1.2, 28, .2); k.mirrorX(m => { k.set('hull2').bar([m * 7.6, 0, 0], [m * 7.3, 13.6, 0], 1.7); k.set('hull').at(m * 7.6, 7.4, 0).box(2.1, 9, 3.2, .4, { tz: .7 }); k.set('yellow').at(m * 8.7, 8.6, 0).box(.2, 3.4, 1.8, .06); k.set('steel').at(m * 6, 14.2, 0, 0, 0, m * .9).box(4.4, 1.6, 3, .3); k.set('chrome').bar([m * 6.6, 3, 1.6], [m * 4, 14, 1.6], .3, true, 10); }); }) };
}
{ // VESPER: a flying mech, laid out along the line of flight between its wings
  const D = FOES.vesper.defs, s = 2.35, C = { bone: [[.075, .08, .10], .34, .6], bone2: [[.40, .022, .016], .36, .25], orange: [[.62, .64, .68], .24, .9] }, eye = [1, .12, .03], T = {}; for (const [q, m] of [[0, 1], [1, -1]]) { T['arm' + q] = [-1.35, 0, m * .16]; T['fore' + q] = [1.35, 0, 0]; T['thigh' + q] = [.18 + q * .2, 0, m * .1]; T['shin' + q] = [.35, 0, 0]; T['foot' + q] = [.8, 0, 0]; }
  D.body.geo = K(k => { k.set('hull').at(0, 1.6, -1).box(3.4, 2, 7, .5, { tx: .7, tz: .8 }); k.set('blood').at(0, 2.66, -1).box(.8, .2, 4.4, .06); k.set('metalD').at(0, 1, 0, 0, 0, PI / 2).cyl(1.1, 5, 20, .12); k.mirrorX(m => { k.set('hull').at(m * 1.5, 3.2, -5, -.6, 0, m * -.45).box(.3, 5.4, 2.6, .08, { tz: .45 }); k.set('blood').at(m * 2.3, 5, -6.2, -.6, 0, m * -.45).box(.34, 1.1, 1.6, .05); k.set('steel').at(m * .9, 1.3, -4.8, -PI / 2).nozzle(.7, .95, 1.6, .16, 18); k.glow(HOT, 6).at(m * .9, 1.3, -4.9, PI / 2).cyl(.6, .2, 16, .03); }); });
  mount(D, 'x', 'body', 'lynx', s, C, eye, ['hips', 'torso', 'head', ...both(['pauld', 'arm', 'fore', 'skirt', 'thigh', 'shin', 'foot'])], [0, -.6, -4.4], [1.02, 0, 0], { ...T, head: [-.8, 0, 0] });
  D.core.at = [0, -1.1, 1.5]; D.core.rot = [.35, 0, 0]; for (const [q, m] of [[0, 1], [1, -1]]) D['gun' + q].at = [m * 6.4, -2, 5];
}
{ // MOLOCH: the fortress gets a pilot's silhouette: a torso, shoulders and a head rising out of the front deck
  const D = FOES.boss.defs, s = 3, C = { bone: [[.13, .13, .14], .42, .55], bone2: [[.40, .024, .018], .4, .2], orange: [[.75, .36, .03], .45, .1] }, eye = [1, .13, .03];
  mount(D, 'x', 'body', 'bastion', s, C, eye, ['torso', ...both(['pauld', 'arm'])], [0, 5.6, 5.4]); D.head.at = [0, 5.6 + 2.75 * s, 6.4]; D.head.geo = part(src('bastion').head.geo, s * 1.25, C, eye);
  for (const [q, m] of [[0, 1], [1, -1]]) { D['gun' + q].at = [m * 9.4, 7.2, 6.4]; D['rack' + q].at = [m * 5.6, 8.4, -6.4]; }
}

// the new bodies can be hit wherever there is a body to see
FOES.ixion.spheres.push(['xtorso', 0, 3.6, 0, 5], ['xhead', 0, 1, 0, 2.4, 1.4], ['xarm0', 0, -2, 0, 2.6], ['xarm1', 0, -2, 0, 2.6]);
FOES.seraph.spheres.push(['xtorso', 0, 4, 0, 4.4, .8], ['xhead', 0, 1, 0, 2, 1.3], ['xhips', 0, -3, 0, 4, .8], ['xshin0', 0, -2, 0, 2.2, .8], ['xshin1', 0, -2, 0, 2.2, .8]);
FOES.boss.spheres.push(['xtorso', 0, 3.4, 0, 5.4], ['xpauld0', 0, -1, 0, 4], ['xpauld1', 0, -1, 0, 4]);
FOES.vesper.spheres = FOES.vesper.spheres.filter(s => !(s[0] === 'body' && s[3] === 10)); FOES.vesper.spheres.push(['xtorso', 0, 3.4, 0, 3.6], ['xhead', 0, 1, 0, 2, 1.4], ['xthigh0', 0, -2.6, 0, 2.2], ['xthigh1', 0, -2.6, 0, 2.2]);
