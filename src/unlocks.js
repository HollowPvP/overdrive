// Earned hardware. Everything is derived from the saved service record, so old records count too.
import { G } from './ctx.js';
import { FRAMES } from './mech.js';
export const UNLOCKS = {
  // weapons
  flame: { kind: 'Weapon', name: 'Incinerator', need: 'Destroy 100 machines', p: r => [r.tk || 0, 100] },
  grapple: { kind: 'Weapon', name: 'Grappling hook', need: 'Destroy 250 machines', p: r => [r.tk || 0, 250] },
  blade: { kind: 'Weapon', name: 'Arc blade', need: 'Reach wave 5', p: r => [r.wave || 0, 5] },
  // paint
  nightwatch: { kind: 'Paint', name: 'Nightwatch', need: 'Reach wave 3', p: r => [r.wave || 0, 3] },
  hazard: { kind: 'Paint', name: 'Hazard', need: 'Destroy Moloch', p: r => [Math.max(r.moloch || 0, r.bosses || 0), 1] },
  arctic: { kind: 'Paint', name: 'Arctic', need: 'Reach wave 6 at the shipyard', p: r => [r.waveIce || 0, 6] },
  crimson: { kind: 'Paint', name: 'Crimson', need: 'Destroy 750 machines', p: r => [r.tk || 0, 750] },
  ultraviolet: { kind: 'Paint', name: 'Ultraviolet', need: 'Finish 3 daily challenges', p: r => [r.dailies || 0, 3] },
  verdigris: { kind: 'Paint', name: 'Verdigris', need: 'Shoot down Vesper', p: r => [r.vesper || 0, 1] },
  chrome: { kind: 'Paint', name: 'Mirror', need: 'Reach wave 15', p: r => [r.wave || 0, 15] },
  gold: { kind: 'Paint', name: 'Sovereign', need: 'Score 250,000 in one run', p: r => [r.score || 0, 250000] },
};
export const has = id => { const u = UNLOCKS[id]; if (!u) return true; const [a, b] = u.p(G.game?.rec || {}); return a >= b; };
// a mech can always use the weapons it was built around
export const can = w => { const f = FRAMES[G.player?.mech.frame]; return has(w) || !!f && (f.arms.includes(w) || f.pods.includes(w)); };
export const owned = () => Object.keys(UNLOCKS).filter(has);
