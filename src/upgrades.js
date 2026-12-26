import { G, pick } from './ctx.js';
export const RAR = [{ n: 'STANDARD', c: '#c9cdd2' }, { n: 'ADVANCED', c: '#4fb4ff' }, { n: 'EXPERIMENTAL', c: '#c08bff' }, { n: 'PROTOTYPE', c: '#ff9a2e' }];
export const baseStats = () => ({ dmg: 1, rate: 1, crit: .05, critMul: 2, pen: 0, explosive: 0, chain: 0, burn: 0, ricochet: 0, railSplit: 0, napalm: 0, missiles: 6, rockets: 8, blast: 1, mag: 1, reload: 1, hp: 1000, armor: 500, shield: 0, res: 0, repair: 0, drones: 0, droneDmg: 1, revive: 0, overload: 0, boost: 1, regen: 1, airDash: 1, jet: 1, boostCost: 1, dashInv: 0, dashReload: 0, ram: 0, wake: 0, slam: 1, evadeSlow: 0, odDur: 8, odGain: 1, odDmg: 1.6, odVent: 0, odExtend: 0, chainReact: 0, leech: 0, magnet: 1, salvage: 1, melee: 1, sniper: 0, meleeHeal: 0, sec: 1, autoMis: 0, autoRoc: 0, autoFlame: 0, cluster: 0, painted: 0, reel: 0, cutwave: 0, parry: 0, breach: 0, overcoil: 0, sky: 0, choke: 0, quake: 0, bulwark: 0 });
// id, name, category, rarity, max stacks, text, effect, synergies, the mechs it fits (all of them if left out)
const GUNS = ['vanguard', 'lynx', 'bastion'], SHOTS = [...GUNS, 'longbow'], HITS = [...GUNS, 'ronin'];
export const UPG = [
  ['dmg', 'Depleted Cores', 'OFFENSE', 0, 5, 'Everything you do deals +15% damage.', S => S.dmg += .15, []],
  ['rate', 'Cyclic Accelerator', 'OFFENSE', 0, 4, 'Your primary attack is 14% faster.', S => S.rate += .14, ['arc', 'exp']],
  ['mag', 'Extended Feeds', 'OFFENSE', 0, 3, '+35% magazine and heat capacity, +15% reload speed.', S => { S.mag += .35; S.reload += .15; }, [], SHOTS],
  ['crit', 'Targeting Lattice', 'OFFENSE', 0, 4, '+9% critical chance.', S => S.crit += .09, ['critx']],
  ['pen', 'Tungsten Penetrators', 'OFFENSE', 1, 2, 'Ignore 45% of enemy armor.', S => S.pen += .45, ['rail2']],
  ['critx', 'Fracture Rounds', 'OFFENSE', 1, 3, 'Critical hits deal +80% more damage.', S => S.critMul += .8, ['crit']],
  ['exp', 'Explosive Rounds', 'OFFENSE', 1, 3, 'Your primary hits have a chance to explode.', S => S.explosive++, ['blast', 'arc'], HITS],
  ['arc', 'Arc Conductors', 'OFFENSE', 1, 3, 'Your primary hits chain lightning between machines. Each stack jumps further.', S => S.chain++, ['exp', 'rate', 'drone'], HITS],
  ['burn', 'Thermite Jackets', 'OFFENSE', 1, 3, 'Your primary hits set targets on fire.', S => S.burn++, ['rate'], HITS],
  ['mis', 'Hydra Expansion', 'OFFENSE', 1, 3, '+4 missiles or rockets in every salvo you fire.', S => { S.missiles += 4; S.rockets += 4; }, ['blast', 'sec'], ['vanguard', 'lynx']],
  ['blast', 'Overpressure Warheads', 'OFFENSE', 1, 3, '+22% blast radius on everything that explodes.', S => S.blast += .22, ['mis', 'exp', 'react']],
  ['ric', 'Ricochet Logic', 'OFFENSE', 2, 1, 'Bullets that miss bounce toward the nearest enemy.', S => S.ricochet++, ['arc', 'exp'], GUNS],
  ['rail2', 'Splitter Coils', 'OFFENSE', 2, 2, 'Each railgun shot forks into 2 extra beams.', S => S.railSplit++, ['pen'], ['longbow']],
  ['nap', 'Stellar Residue', 'OFFENSE', 2, 2, 'Plasma impacts leave burning pools.', S => S.napalm++, ['blast'], ['longbow']],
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
  ['drel', 'Kinetic Autoloader', 'MOBILITY', 1, 1, 'Every dash reloads 35% of your weapons.', S => S.dashReload = 1, ['mag', 'air'], SHOTS],
  ['slam', 'Meteor Drop', 'MOBILITY', 1, 2, 'Your slam deals 50% more damage.', S => S.slam += 1, ['blast', 'quake'], ['bastion']],
  ['wake', 'Tesla Wake', 'MOBILITY', 2, 2, 'Dashing arcs lightning into nearby machines.', S => S.wake++, ['ram', 'arc']],
  ['evs', 'Reflex Overclock', 'MOBILITY', 2, 1, 'Evading a hit slows time for a moment.', S => S.evadeSlow = 1, ['air']],
  ['odd', 'Extended Burn', 'ULTIMATE', 0, 3, 'Overdrive lasts 2 seconds longer after your ultimate.', S => S.odDur += 2, ['ode']],
  ['odg', 'Fast Breeder', 'ULTIMATE', 0, 3, 'Your ultimate charges 25% faster.', S => S.odGain += .25, ['odd']],
  ['odx', 'Critical Mass', 'ULTIMATE', 1, 3, 'Your ultimate and Overdrive deal +35% more damage.', S => S.odDmg += .35, ['odd']],
  ['ovl', 'Emergency Overload', 'ULTIMATE', 2, 2, 'Below 30% hull, release a huge blast and fill your ultimate. 40s cooldown.', S => S.overload++, []],
  ['react', 'Chain Reaction', 'ULTIMATE', 2, 3, 'Destroyed machines have a 30% chance to detonate violently.', S => S.chainReact++, ['blast', 'exp']],
  ['odv', 'Terminal Vent', 'ULTIMATE', 1, 2, 'Overdrive ends with a massive explosion.', S => S.odVent++, ['blast']],
  ['ode', 'Perpetual Engine', 'ULTIMATE', 3, 1, 'Kills during Overdrive extend it by 0.6 seconds.', S => S.odExtend = .6, ['odd', 'react', 'odx']],
  ['phx', 'Phoenix Protocol', 'DEFENSE', 3, 1, 'Once per run, rebuild at 50% hull instead of dying.', S => S.revive = 1, []],
  ['god', 'Forbidden Core', 'OFFENSE', 3, 1, '+50% damage and a 25% faster primary, but -30% max hull.', S => { S.dmg += .5; S.rate += .25; S.hp *= .7; G.player.hp = Math.min(G.player.hp, S.hp); }, ['rate', 'leech']],
  // weapons that fire themselves
  ['amis', 'Autonomous Hydra', 'AUTOMATIC', 1, 3, 'A missile rack launches homing missiles on its own.', S => S.autoMis++, ['blast', 'aroc'], ['ronin', 'longbow', 'lynx', 'bastion']],
  ['aroc', 'Hailstorm Turret', 'AUTOMATIC', 1, 3, 'A rocket pod fires at the nearest machine on its own.', S => S.autoRoc++, ['blast', 'amis'], ['vanguard', 'ronin', 'longbow', 'bastion']],
  ['aflm', 'Cinder Vents', 'AUTOMATIC', 1, 3, 'Flamethrowers burn any machine that gets close.', S => S.autoFlame++, ['burn', 'ram']],
  // changes to one mech's own attacks
  ['sec', 'Fast Cycling', 'SIGNATURE', 0, 3, 'Your secondary attack is ready 35% sooner.', S => S.sec += .35, ['mis', 'slam'], ['vanguard', 'ronin', 'lynx', 'bastion']],
  ['clus', 'Cluster Warheads', 'SIGNATURE', 1, 2, 'Your missiles burst into 2 more explosions.', S => S.cluster++, ['mis', 'blast'], ['vanguard']],
  ['paint', 'Fire Control', 'SIGNATURE', 1, 2, 'Machines you lock take 30% more damage for 5 seconds after launch.', S => S.painted++, ['mis', 'drone'], ['vanguard']],
  ['reel', 'Reel In', 'SIGNATURE', 1, 1, 'Your grapple drags smaller machines to your blades.', S => { S.reel = 1; S.sec += .25; }, ['sec', 'cutw'], ['ronin']],
  ['cutw', 'Cutting Wave', 'SIGNATURE', 2, 2, 'Every third swing throws a wave that cuts at range.', S => S.cutwave++, ['rate', 'dmg'], ['ronin']],
  ['parry', 'Parry Plating', 'SIGNATURE', 1, 3, 'Each shot you cut out of the air repairs 5 hull.', S => S.parry++, ['rate', 'rep'], ['ronin']],
  ['coil', 'Overcharged Coils', 'SIGNATURE', 0, 3, 'Fully charged railgun shots deal 35% more damage.', S => S.overcoil++, ['breach', 'rail2', 'pen'], ['longbow']],
  ['breach', 'Breach Rounds', 'SIGNATURE', 1, 2, 'Railgun hits explode.', S => S.breach++, ['blast', 'coil'], ['longbow']],
  ['sky', 'Skyhunter', 'SIGNATURE', 1, 2, 'Deal 30% more damage while you are in the air.', S => S.sky++, ['air', 'regen'], ['lynx']],
  ['choke', 'Choked Bores', 'SIGNATURE', 0, 2, 'Your shotguns are tighter and reach further.', S => S.choke++, ['ric', 'pen'], ['lynx']],
  ['quake', 'Aftershock', 'SIGNATURE', 1, 2, 'Your slam is followed by a second, wider one.', S => S.quake++, ['slam', 'sec'], ['bastion']],
  ['bulw', 'Bulwark', 'SIGNATURE', 1, 2, 'Your slam restores 45 armor for each machine it hits.', S => S.bulwark++, ['slam', 'armor'], ['bastion']],
].map(a => ({ id: a[0], name: a[1], cat: a[2], rar: a[3], max: a[4], text: a[5], fx: a[6], syn: a[7], fits: a[8] }));
export function roll(owned, wave, n = 3, R = null, mech = 'vanguard') {
  const fit = UPG.filter(u => !u.fits || u.fits.includes(mech));
  const out = [], luck = Math.min(1, wave / 18); const wt = [1 - luck * .5, .62 + luck * .35, .2 + luck * .4, .05 + luck * .16];
  if (R) return fit.map(u => [u, R() ** (1 / wt[u.rar])]).sort((a, b) => b[1] - a[1]).map(a => a[0]).filter(u => (owned[u.id] || 0) < u.max).slice(0, n); // daily: the same offer for everyone, whatever they own
  while (out.length < n) { const pool = fit.filter(u => (owned[u.id] || 0) < u.max && !out.includes(u)); if (!pool.length) break; const ws = pool.map(u => wt[u.rar] * (u.cat === 'SIGNATURE' ? 1.7 : 1) * (u.syn.some(s => owned[s]) ? 1.9 : 1)); let r = Math.random() * ws.reduce((a, b) => a + b, 0), i = 0; while ((r -= ws[i]) > 0 && i < pool.length - 1) i++; out.push(pool[i]); } return out;
}
