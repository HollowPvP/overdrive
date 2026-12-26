// Every battlefield: how to build it, what covers its floor and what drifts through it. Light and sky are in themes.js.
import { buildShipyard } from './shipyard.js';
import { MAPS1 } from './maps1.js';
import { MAPS2 } from './maps2.js';
export const MAPS = {
  foundry: { seed: 9177, build: W => { W.layout(); W.perimeter(); W.skyline(); }, dust: [.36, .31, .26], cone: [1, .66, .36], molten: true, war: true },
  shipyard: { seed: 4411, build: buildShipyard, dust: [.42, .47, .54], cone: [.62, .80, 1.05], light: [0xffb070, 620, 110, -6, 34, 0], war: true, harbour: true },
  ...MAPS1, ...MAPS2,
};
