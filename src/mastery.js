// Mech Mastery: every machine keeps its own experience, and levels open up new ways to start a run with it.
import { G } from './ctx.js';
import { UPG } from './upgrades.js';
import { SUPERS } from './super.js';
export const STEPS = [0, 300, 800, 1600, 2700, 4200, 6200, 9000, 12500, 17000], TOP = STEPS.length;
const KITS = { // weapons at levels 2, 5 and 7, and the second ultimate at 6
  vanguard: { w: ['c_beam', 'c_nuke', 'c_flak'], u: 'star' }, ronin: { w: ['c_disc', 'c_blink', 'c_whirl'], u: 'phantom' }, longbow: { w: ['c_storm', 'c_prism', 'c_hole'], u: 'world' },
  lynx: { w: ['c_slug', 'c_mines', 'c_dragon'], u: 'cleave' }, bastion: { w: ['c_flak', 'c_magma', 'c_beam'], u: 'god' },
};
const AT = [2, 5, 7], own = (o, k) => Object.hasOwn(o, k), rec = () => G.game.rec, lv = x => { let n = 1; while (n < TOP && x >= STEPS[n]) n++; return n; };
export const xp = f => +rec().xp?.[f] || 0, level = f => lv(xp(f)), best = r => Math.max(1, ...Object.values(r.xp || {}).map(v => lv(+v || 0)));
export const progress = f => { const n = level(f), x = xp(f); return n >= TOP ? 1 : (x - STEPS[n - 1]) / (STEPS[n] - STEPS[n - 1]); };
export const weapons = f => KITS[f].w.map((id, i) => ({ ...UPG.find(u => u.id === id), at: AT[i], open: level(f) >= AT[i] }));
export const second = f => ({ id: KITS[f].u, at: 6, open: level(f) >= 6 });
// what is picked for this mech, ignoring anything that is not earned
export function kit(f) { const k = rec().kit?.[f] || {}; return { w: weapons(f).some(u => u.id === k.w && u.open) ? k.w : '', u: k.u === KITS[f].u && level(f) >= 6 ? k.u : '' }; }
export function setKit(f, key, v) { const r = rec(); r.kit = r.kit || {}; r.kit[f] = { ...kit(f), [key]: v }; G.game.keep(); }
export const salvage = f => level(f) >= 8 ? 90 : level(f) >= 3 ? 40 : 0;
export const ultimate = (f, sp) => kit(f).u || sp;
// at the start of a run
export function equip(f) { const S = G.S, n = level(f) - 1; S.dmg *= 1 + .01 * n; S.hp = Math.round(S.hp * (1 + .01 * n)); G.game.salvage += salvage(f); const w = kit(f).w; if (w) G.game.take(UPG.find(u => u.id === w)); }
// at the end of one; returns what changed for the results screen
export function award(f, s, wave, diff) { const r = rec(), was = level(f), k = Math.round((s.kills * .8 + wave * 18 + (s.bosses || 0) * 70) * [.8, 1, 1.3][diff]); r.xp = r.xp || {}; r.xp[f] = xp(f) + k; const now = level(f), got = []; for (let n = was + 1; n <= now; n++) got.push(reward(f, n)); return { xp: k, was, now, got, p: progress(f) }; }
export function reward(f, n) { const i = AT.indexOf(n); return i >= 0 ? { kind: 'Weapon', name: UPG.find(u => u.id === KITS[f].w[i]).name } : { 3: { kind: 'Start with', name: '40 salvage' }, 4: { kind: 'Paint', name: 'Veteran' }, 6: { kind: 'Ultimate', name: SUPERS[KITS[f].u].name }, 8: { kind: 'Start with', name: '90 salvage' }, 9: { kind: 'Paint', name: 'Aurora' }, 10: { kind: 'Paint', name: 'Apex' } }[n]; }
