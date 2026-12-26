// Earned paint. Everything is derived from the saved service record, so old records count too.
import { G } from './ctx.js';
import { best } from './mastery.js';
export const UNLOCKS = {
  dune: { kind: 'Paint', name: 'Dune', need: 'Destroy 100 machines', p: r => [r.tk || 0, 100] },
  jade: { kind: 'Paint', name: 'Jade', need: 'Destroy 250 machines', p: r => [r.tk || 0, 250] },
  ember: { kind: 'Paint', name: 'Ember', need: 'Reach wave 5', p: r => [r.wave || 0, 5] },
  nightwatch: { kind: 'Paint', name: 'Nightwatch', need: 'Reach wave 3', p: r => [r.wave || 0, 3] },
  hazard: { kind: 'Paint', name: 'Hazard', need: 'Destroy any boss', p: r => [Math.max(r.moloch || 0, r.bosses || 0), 1] },
  arctic: { kind: 'Paint', name: 'Arctic', need: 'Destroy a boss at the Frozen Shipyard', p: r => [(r.waveIce || 0) >= 6 ? 1 : 0, 1] },
  crimson: { kind: 'Paint', name: 'Crimson', need: 'Destroy 750 machines', p: r => [r.tk || 0, 750] },
  ultraviolet: { kind: 'Paint', name: 'Ultraviolet', need: 'Finish 10 runs', p: r => [(r.dailies || 0) >= 3 ? 10 : r.runs || 0, 10] },
  verdigris: { kind: 'Paint', name: 'Verdigris', need: 'Destroy 3 different bosses', p: r => [r.vesper ? 3 : Object.values(r.slain || {}).filter(n => n > 0).length, 3] },
  chrome: { kind: 'Paint', name: 'Mirror', need: 'Reach wave 15', p: r => [r.wave || 0, 15] },
  hellforged: { kind: 'Paint', name: 'Hellforged', need: 'Destroy Abaddon, who comes on wave 25', p: r => [r.slain?.abaddon || 0, 1] },
  veteran: { kind: 'Paint', name: 'Veteran', need: 'Mastery 4 with any mech', p: r => [best(r), 4] },
  aurora: { kind: 'Paint', name: 'Aurora', need: 'Mastery 9 with any mech', p: r => [best(r), 9] },
  apex: { kind: 'Paint', name: 'Apex', need: 'Mastery 10 with any mech', p: r => [best(r), 10] },
  gold: { kind: 'Paint', name: 'Sovereign', need: 'Score 250,000 in one run', p: r => [r.score || 0, 250000] },
};
export const has = id => { const u = UNLOCKS[id]; if (!u) return true; const [a, b] = u.p(G.game?.rec || {}); return a >= b; };
export const owned = () => Object.keys(UNLOCKS).filter(has);
