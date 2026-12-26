import { G, pick } from './ctx.js';
export const RAR = [{ n: 'STANDARD', c: '#c9cdd2' }, { n: 'ADVANCED', c: '#4fb4ff' }, { n: 'EXPERIMENTAL', c: '#c08bff' }, { n: 'PROTOTYPE', c: '#ff9a2e' }];
export const baseStats = () => ({ dmg: 1, rate: 1, crit: .05, critMul: 2, pen: 0, explosive: 0, chain: 0, burn: 0, ricochet: 0, railSplit: 0, napalm: 0, missiles: 6, rockets: 8, blast: 1, mag: 1, reload: 1, hp: 1000, armor: 500, shield: 0, res: 0, repair: 0, drones: 0, droneDmg: 1, revive: 0, overload: 0, boost: 1, regen: 1, airDash: 1, jet: 1, boostCost: 1, dashInv: 0, dashReload: 0, ram: 0, wake: 0, slam: 1, evadeSlow: 0, odDur: 8, odGain: 1, odDmg: 1.6, odVent: 0, odExtend: 0, chainReact: 0, leech: 0, magnet: 1, salvage: 1, melee: 1, ranged: 1, sniper: 0, scope: 0, meleeHeal: 0 });
// id, name, category, rarity, max stacks, text, effect, synergies
export const UPG = [
  ['dmg', 'Depleted Cores', 'OFFENSE', 0, 5, 'All weapons deal +15% damage.', S => S.dmg += .15, []],
  ['rate', 'Cyclic Accelerator', 'OFFENSE', 0, 4, '+14% fire rate on every hardpoint.', S => S.rate += .14, ['arc', 'exp']],
  ['mag', 'Extended Feeds', 'OFFENSE', 0, 3, '+35% magazine and heat capacity, +15% reload speed.', S => { S.mag += .35; S.reload += .15; }, []],
  ['crit', 'Targeting Lattice', 'OFFENSE', 0, 4, '+9% critical chance.', S => S.crit += .09, ['critx']],
  ['pen', 'Tungsten Penetrators', 'OFFENSE', 1, 2, 'Ignore 45% of enemy armor.', S => S.pen += .45, ['rail2']],
  ['critx', 'Fracture Rounds', 'OFFENSE', 1, 3, 'Critical hits deal +80% more damage.', S => S.critMul += .8, ['crit']],
  ['exp', 'Explosive Rounds', 'OFFENSE', 1, 3, 'Bullets have a +10% chance to detonate on impact.', S => S.explosive++, ['blast', 'arc']],
  ['arc', 'Arc Conductors', 'OFFENSE', 1, 3, 'Bullets have a chance to chain lightning between machines. Each stack jumps further.', S => S.chain++, ['exp', 'rate', 'drone']],
  ['burn', 'Thermite Jackets', 'OFFENSE', 1, 3, 'Bullets ignite targets, burning them over time.', S => S.burn++, ['rate']],
  ['mis', 'Hydra Expansion', 'OFFENSE', 1, 3, '+4 missile locks and +4 rockets per salvo.', S => { S.missiles += 4; S.rockets += 4; }, ['blast']],
  ['blast', 'Overpressure Warheads', 'OFFENSE', 1, 3, '+22% blast radius on everything that explodes.', S => S.blast += .22, ['mis', 'exp', 'react']],
  ['ric', 'Ricochet Logic', 'OFFENSE', 2, 1, 'Bullets that miss bounce toward the nearest enemy.', S => S.ricochet++, ['arc', 'exp']],
  ['rail2', 'Splitter Coils', 'OFFENSE', 2, 2, 'Each railgun shot forks into 2 extra beams.', S => S.railSplit++, ['pen']],
  ['nap', 'Stellar Residue', 'OFFENSE', 2, 2, 'Plasma impacts leave burning pools.', S => S.napalm++, ['blast']],
  ['armor', 'Composite Plating', 'DEFENSE', 0, 4, '+250 armor, refilled now.', S => { S.armor += 250; G.player.armor = S.armor; }, []],
  ['hull', 'Reinforced Frame', 'DEFENSE', 0, 4, '+250 hull and repair 250.', S => { S.hp += 250; G.player.hp = Math.min(S.hp, G.player.hp + 250); }, []],
  ['res', 'Reactive Armor', 'DEFENSE', 1, 3, 'Take 12% less damage.', S => S.res = 1 - (1 - S.res) * .88, []],
  ['shield', 'Aegis Projector', 'DEFENSE', 1, 3, '+220 energy shield that recharges out of combat.', S => { S.shield += 220; G.player.shield = S.shield; }, []],
  ['rep', 'Repair Nanites', 'DEFENSE', 1, 3, 'Regenerate 14 hull per second after 3s without damage.', S => S.repair += 14, []],
  ['leech', 'Salvage Reclaimer', 'DEFENSE', 1, 3, 'Kills repair 10 hull. Pickups fly to you from twice as far.', S => { S.leech += 10; S.magnet += 1; }, []],
  ['drone', 'Escort Drones', 'DEFENSE', 2, 3, 'Deploy an orbiting laser drone.', S => S.drones++, ['arc', 'droned']],
  ['droned', 'Drone Uplink', 'DEFENSE', 1, 2, 'Drones deal double damage. Deploys one drone if you have none.', S => { S.droneDmg *= 2; S.drones = Math.max(1, S.drones); }, ['drone']],
  ['boost', 'Afterburner Tuning', 'MOBILITY', 0, 4, '+10% boost and dash speed.', S => S.boost += .10, ['ram']],
  ['regen', 'Capacitor Banks', 'MOBILITY', 0, 3, 'Boost energy regenerates 35% faster and costs 12% less.', S => { S.regen += .35; S.boostCost *= .88; }, []],
  ['air', 'Vector Nozzles', 'MOBILITY', 1, 2, '+1 air dash and +18% jump jet thrust.', S => { S.airDash++; S.jet += .18; }, ['ram', 'wake']],
  ['ram', 'Breacher Prow', 'MOBILITY', 1, 3, 'Dashing through enemies deals heavy damage and refunds energy.', S => S.ram++, ['wake', 'air', 'boost']],
  ['drel', 'Kinetic Autoloader', 'MOBILITY', 1, 1, 'Every dash reloads 35% of both magazines.', S => S.dashReload = 1, ['mag', 'air']],
  ['slam', 'Meteor Drop', 'MOBILITY', 1, 2, 'Slam damage doubled and ringed with explosions.', S => S.slam += 1, ['blast']],
  ['wake', 'Tesla Wake', 'MOBILITY', 2, 2, 'Dashing arcs lightning into nearby machines.', S => S.wake++, ['ram', 'arc']],
  ['evs', 'Reflex Overclock', 'MOBILITY', 2, 1, 'Evading a hit slows time for a moment.', S => S.evadeSlow = 1, ['air']],
  ['odd', 'Extended Burn', 'REACTOR', 0, 3, 'Overdrive lasts 2 seconds longer.', S => S.odDur += 2, ['ode']],
  ['odg', 'Fast Breeder', 'REACTOR', 0, 3, 'Gain reactor charge 25% faster.', S => S.odGain += .25, ['odd']],
  ['odx', 'Critical Mass', 'REACTOR', 1, 3, 'Overdrive deals +35% more damage.', S => S.odDmg += .35, ['odd']],
  ['ovl', 'Emergency Overload', 'REACTOR', 2, 2, 'Below 30% hull, vent a huge nova and fill the reactor. 40s cooldown.', S => S.overload++, []],
  ['react', 'Chain Reaction', 'REACTOR', 2, 3, 'Destroyed machines have a 30% chance to detonate violently.', S => S.chainReact++, ['blast', 'exp']],
  ['odv', 'Terminal Vent', 'REACTOR', 1, 2, 'Overdrive ends with a massive explosion.', S => S.odVent++, ['blast']],
  ['ode', 'Perpetual Engine', 'REACTOR', 3, 1, 'Kills during Overdrive extend it by 0.6 seconds.', S => S.odExtend = .6, ['odd', 'react', 'odx']],
  ['phx', 'Phoenix Protocol', 'DEFENSE', 3, 1, 'Once per run, rebuild at 50% hull instead of dying.', S => S.revive = 1, []],
  ['god', 'Forbidden Core', 'OFFENSE', 3, 1, '+50% damage and +25% fire rate, but -30% max hull.', S => { S.dmg += .5; S.rate += .25; S.hp *= .7; G.player.hp = Math.min(G.player.hp, S.hp); }, ['rate', 'leech']],
].map(a => ({ id: a[0], name: a[1], cat: a[2], rar: a[3], max: a[4], text: a[5], fx: a[6], syn: a[7] }));
export function roll(owned, wave, n = 3, R = null) {
  const out = [], luck = Math.min(1, wave / 18); const wt = [1 - luck * .5, .62 + luck * .35, .2 + luck * .4, .05 + luck * .16];
  if (R) return UPG.map(u => [u, R() ** (1 / wt[u.rar])]).sort((a, b) => b[1] - a[1]).map(a => a[0]).filter(u => (owned[u.id] || 0) < u.max).slice(0, n); // daily: the same offer for everyone, whatever they own
  while (out.length < n) { const pool = UPG.filter(u => (owned[u.id] || 0) < u.max && !out.includes(u)); if (!pool.length) break; const ws = pool.map(u => wt[u.rar] / (u.rar === 0 ? 1 : 1) * (u.syn.some(s => owned[s]) ? 1.9 : 1)); let r = Math.random() * ws.reduce((a, b) => a + b, 0), i = 0; while ((r -= ws[i]) > 0 && i < pool.length - 1) i++; out.push(pool[i]); } return out;
}
