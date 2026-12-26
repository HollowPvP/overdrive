import { G, pick } from './ctx.js';
export const RAR = [{ n: 'STANDARD', c: '#c9cdd2' }, { n: 'ADVANCED', c: '#4fb4ff' }, { n: 'EXPERIMENTAL', c: '#c08bff' }, { n: 'PROTOTYPE', c: '#ff9a2e' }];
export const baseStats = () => ({ dmg: 1, rate: 1, crit: .05, critMul: 2, pen: 0, explosive: 0, chain: 0, burn: 0, ricochet: 0, railSplit: 0, napalm: 0, missiles: 6, rockets: 8, blast: 1, mag: 1, reload: 1, hp: 1000, armor: 500, shield: 0, res: 0, repair: 0, drones: 0, droneDmg: 1, revive: 0, overload: 0, boost: 1, regen: 1, airDash: 1, jet: 1, boostCost: 1, dashInv: 0, dashReload: 0, ram: 0, wake: 0, slam: 1, evadeSlow: 0, odDur: 8, odGain: 1, odDmg: 1.4, breaker: 0, shatter: 0, riposte: 0, rupture: 0, stores: 0, tdmg: 0, tward: 0, medic: 0, mark: 0, share: 0, odVent: 0, odExtend: 0, chainReact: 0, leech: 0, magnet: 1, salvage: 1, melee: 1, sniper: 0, meleeHeal: 0, sec: 1, autoMis: 0, autoRoc: 0, autoFlame: 0, cluster: 0, painted: 0, reel: 0, cutwave: 0, parry: 0, breach: 0, overcoil: 0, sky: 0, choke: 0, quake: 0, bulwark: 0, pri: '', alt: '', size: 1, needle: 0, scrap: 0, collapse: 0, storms: 0, decoy: 0, rage: 0, jackpot: 0, stasis: 0, mirror: 0, mist: 0, pyro: 0, cryo: 0, sentry: 0, bombs: 0, profit: 0, giant: 0, skyfall: 0, refund: 0, exec: 0, open: 0, close: 0, combo: 0, shock: 0, cond: 0, echo: 0, spill: 0, scav: 0, retal: 0, pd: 0, wind: 0, slip: 0, anchor: 0, zero: 0, micro: 0, orbital: 0, field: 0, layer: 0, siege: 0 });
const grow = (S, k) => { S.size = k; G.player.mech.size(k); G.net?.emit(['sz', k]); };
// id, name, category, rarity, max stacks, text, effect, synergies, the mechs it fits (all of them if left out),
// and for upgrades that rule each other out, the slot they share: L and R rebuild a mouse button, size changes the frame
const GUNS = ['vanguard', 'lynx', 'bastion'], SHOTS = [...GUNS, 'longbow'], HITS = [...GUNS, 'ronin'];
export const UPG = [
  // rebuilds of the left button
  ['c_beam', 'Sunlance', 'CONVERSION', 2, 1, 'Your cannons become two solid beams. They never reload, and burn up to 2.7 times harder the longer you hold them on one machine.', S => S.pri = 'beam', ['burn', 'arc', 'rate'], ['vanguard', 'bastion'], 'L'],
  ['c_flak', 'Flak Barrage', 'CONVERSION', 2, 1, 'Your cannons fire heavy shells that burst beside anything they pass. You no longer need to hit.', S => S.pri = 'flak', ['blast', 'mag', 'rate'], ['vanguard', 'bastion'], 'L'],
  ['c_saw', 'Saw Launcher', 'CONVERSION', 2, 1, 'You fire spinning saws. They cut through machines, leap to the next one and bounce off walls.', S => S.pri = 'saw', ['arc', 'exp', 'cryo'], GUNS, 'L'],
  ['c_dragon', "Dragon's Breath", 'CONVERSION', 2, 1, 'Every shell is a wall of fire that burns everything ahead of you, including incoming shots.', S => S.pri = 'dragon', ['pyro', 'choke', 'sky'], ['lynx'], 'L'],
  ['c_slug', 'Siege Slugs', 'CONVERSION', 2, 1, 'One enormous explosive slug per shell. Your shotguns now reach right across the map.', S => S.pri = 'slug', ['blast', 'crit', 'jack'], ['lynx'], 'L'],
  ['c_disc', 'Thrown Blades', 'CONVERSION', 2, 1, 'You throw your blades. They cut everything on the way out, and again on the way back.', S => S.pri = 'disc', ['rate', 'arc', 'dmg'], ['ronin'], 'L'],
  ['c_whirl', 'Whirlwind', 'CONVERSION', 2, 1, 'Hold to spin. Cuts everything around you without stopping, and swats shots out of the air.', S => S.pri = 'whirl', ['burn', 'arc', 'parry'], ['ronin'], 'L'],
  ['c_hole', 'Singularity Cannon', 'CONVERSION', 2, 1, 'Your plasma opens black holes. They drag machines into a pile, crush them and then burst.', S => S.pri = 'hole', ['blast', 'c_prism', 'mag'], ['longbow'], 'L'],
  ['c_storm', 'Storm Caster', 'CONVERSION', 2, 1, 'Your plasma cannon becomes a lightning gun. It strikes instantly and jumps to four more machines.', S => S.pri = 'storm', ['blast', 'rate', 'mag'], ['longbow'], 'L'],
  // rebuilds of the right button
  ['c_nuke', 'The Big One', 'CONVERSION', 2, 1, 'Your missile salvo becomes a single warhead. Extra missiles make it bigger. Stand back.', S => S.alt = 'nuke', ['mis', 'blast', 'sec'], ['vanguard'], 'R'],
  ['c_mines', 'Jumping Mines', 'CONVERSION', 2, 1, 'Your rockets become mines. Scatter them, and they leap at whatever comes near.', S => S.alt = 'mines', ['mis', 'blast', 'sec'], ['lynx'], 'R'],
  ['c_blink', 'Phase Cut', 'CONVERSION', 2, 1, 'Your grapple becomes a teleport. Appear behind your target, cutting everything on the way through.', S => S.alt = 'blink', ['sec', 'dmg', 'crit'], ['ronin'], 'R'],
  ['c_prism', 'Prism Railgun', 'CONVERSION', 2, 1, 'Every beam of your Rail Volley folds off its target and strikes two more machines.', S => S.alt = 'prism', ['rail2', 'coil', 'pen'], ['longbow'], 'R'],
  ['c_magma', 'Volcano Slam', 'CONVERSION', 2, 1, 'Your slam splits the ground open. It throws lava bombs and leaves a burning crater.', S => S.alt = 'magma', ['slam', 'blast', 'quake'], ['bastion'], 'R'],
  ['dmg', 'Depleted Cores', 'OFFENSE', 0, 5, 'Everything you do deals +12% damage.', S => S.dmg += .12, ['spill', 'god', 'exec']],
  ['rate', 'Cyclic Accelerator', 'OFFENSE', 0, 4, 'Your primary attack is 12% faster.', S => S.rate += .12, ['arc', 'exp', 'echo']],
  ['mag', 'Extended Feeds', 'OFFENSE', 0, 3, '+35% magazine and heat capacity, +15% reload speed.', S => { S.mag += .35; S.reload += .15; }, ['rate', 'drel'], SHOTS],
  ['crit', 'Targeting Lattice', 'OFFENSE', 0, 4, '+9% critical chance.', S => S.crit += .09, ['critx']],
  ['pen', 'Tungsten Penetrators', 'OFFENSE', 1, 2, 'Ignore 45% of enemy armor.', S => S.pen += .45, ['rail2']],
  ['critx', 'Fracture Rounds', 'OFFENSE', 1, 3, 'Critical hits deal +80% more damage.', S => S.critMul += .8, ['crit']],
  ['exp', 'Explosive Rounds', 'OFFENSE', 1, 3, 'Your primary hits have a chance to explode.', S => S.explosive++, ['blast', 'arc'], HITS],
  ['arc', 'Arc Conductors', 'OFFENSE', 1, 3, 'Your primary hits chain lightning between machines. Each stack jumps further.', S => S.chain++, ['exp', 'rate', 'drone'], HITS],
  ['burn', 'Thermite Jackets', 'OFFENSE', 1, 3, 'Your primary hits set targets on fire.', S => S.burn++, ['rate'], HITS],
  ['mis', 'Hydra Expansion', 'OFFENSE', 1, 3, '+4 missiles or rockets in every salvo you fire.', S => { S.missiles += 4; S.rockets += 4; }, ['blast', 'sec'], ['vanguard', 'lynx']],
  ['blast', 'Overpressure Warheads', 'OFFENSE', 1, 3, '+22% blast radius on everything that explodes.', S => S.blast += .22, ['mis', 'exp', 'react']],
  ['ric', 'Ricochet Logic', 'OFFENSE', 2, 1, 'Bullets that miss bounce toward the nearest enemy.', S => S.ricochet++, ['arc', 'exp'], GUNS],
  ['rail2', 'Splitter Coils', 'OFFENSE', 2, 2, 'Rail Volley fires 2 more beams.', S => S.railSplit++, ['pen', 'breach', 'coil', 'sec'], ['longbow']],
  ['nap', 'Stellar Residue', 'OFFENSE', 2, 2, 'Plasma impacts leave burning pools.', S => S.napalm++, ['blast'], ['longbow']],
  ['armor', 'Composite Plating', 'DEFENSE', 0, 4, '+250 armor, refilled now.', S => { S.armor += 250; G.player.armor = S.armor; }, ['scav', 'res', 'retal']],
  ['hull', 'Reinforced Frame', 'DEFENSE', 0, 4, '+250 hull and repair 250.', S => { S.hp += 250; G.player.hp = Math.min(S.hp, G.player.hp + 250); }, ['rep', 'res', 'titan']],
  ['res', 'Reactive Armor', 'DEFENSE', 1, 3, 'Take 12% less damage.', S => S.res = 1 - (1 - S.res) * .88, ['armor', 'hull', 'anchor']],
  ['shield', 'Aegis Projector', 'DEFENSE', 1, 3, '+140 energy shield that recharges out of combat.', S => { S.shield += 140; G.player.shield = S.shield; }, ['pd', 'mirror', 'retal']],
  ['rep', 'Repair Nanites', 'DEFENSE', 1, 3, 'Regenerate 14 hull per second after 3s without damage.', S => S.repair += 14, ['hull', 'wind', 'shield']],
  ['leech', 'Salvage Reclaimer', 'DEFENSE', 1, 3, 'Kills repair 3 hull. Pickups fly to you from twice as far.', S => { S.leech += 3; S.magnet += 1; }, ['scav', 'profit', 'react']],
  ['drone', 'Escort Drones', 'DEFENSE', 2, 3, 'Deploy an orbiting laser drone.', S => S.drones++, ['arc', 'droned']],
  ['droned', 'Drone Uplink', 'DEFENSE', 1, 2, 'Drones deal double damage. Deploys one drone if you have none.', S => { S.droneDmg *= 2; S.drones = Math.max(1, S.drones); }, ['drone']],
  ['boost', 'Afterburner Tuning', 'MOBILITY', 0, 4, '+10% boost and dash speed.', S => S.boost += .10, ['ram']],
  ['regen', 'Capacitor Banks', 'MOBILITY', 0, 3, 'Boost energy regenerates 35% faster and costs 12% less.', S => { S.regen += .35; S.boostCost *= .88; }, ['boost', 'air', 'bombs']],
  ['air', 'Vector Nozzles', 'MOBILITY', 1, 2, '+1 air dash and +18% jump jet thrust.', S => { S.airDash++; S.jet += .18; }, ['ram', 'wake']],
  ['ram', 'Breacher Prow', 'MOBILITY', 1, 3, 'Dashing through enemies deals heavy damage and refunds energy.', S => S.ram++, ['wake', 'air', 'boost']],
  ['drel', 'Kinetic Autoloader', 'MOBILITY', 1, 1, 'Every dash reloads 35% of your weapons.', S => S.dashReload = 1, ['mag', 'air'], SHOTS],
  ['slam', 'Meteor Drop', 'MOBILITY', 1, 2, 'Your slam deals 50% more damage.', S => S.slam += 1, ['blast', 'quake'], ['bastion']],
  ['wake', 'Tesla Wake', 'MOBILITY', 2, 2, 'Dashing arcs lightning into nearby machines.', S => S.wake++, ['ram', 'arc']],
  ['evs', 'Reflex Overclock', 'MOBILITY', 2, 1, 'Evading a hit slows time for a moment.', S => S.evadeSlow = 1, ['air']],
  ['odd', 'Extended Burn', 'ULTIMATE', 0, 3, 'Overdrive lasts 2 seconds longer after your ultimate.', S => S.odDur += 2, ['ode']],
  ['odg', 'Fast Breeder', 'ULTIMATE', 0, 3, 'Your ultimate charges 25% faster.', S => S.odGain += .25, ['odd']],
  ['odx', 'Critical Mass', 'ULTIMATE', 1, 3, 'Your ultimate and Overdrive deal +35% more damage.', S => S.odDmg += .35, ['odd']],
  ['ovl', 'Emergency Overload', 'ULTIMATE', 2, 2, 'Below 30% hull, release a huge blast and fill your ultimate. 40s cooldown.', S => S.overload++, ['rage', 'wind', 'odd']],
  ['react', 'Chain Reaction', 'ULTIMATE', 2, 3, 'Destroyed machines have a 30% chance to detonate violently.', S => S.chainReact++, ['blast', 'exp']],
  ['odv', 'Terminal Vent', 'ULTIMATE', 1, 2, 'Overdrive ends with a massive explosion.', S => S.odVent++, ['blast']],
  ['ode', 'Perpetual Engine', 'ULTIMATE', 3, 1, 'Kills during Overdrive extend it by 0.6 seconds.', S => S.odExtend = .6, ['odd', 'react', 'odx']],
  ['phx', 'Phoenix Protocol', 'DEFENSE', 3, 1, 'Once per run, rebuild at 50% hull instead of dying.', S => S.revive = 1, ['rage', 'ovl', 'god']],
  ['god', 'Forbidden Core', 'OFFENSE', 3, 1, '+50% damage and a 25% faster primary, but -30% max hull.', S => { S.dmg += .5; S.rate += .25; S.hp *= .7; G.player.hp = Math.min(G.player.hp, S.hp); }, ['rate', 'leech']],
  // one of a kind
  ['needle', 'Smart Rounds', 'OFFENSE', 3, 1, 'Your bullets steer themselves into the nearest machine.', S => S.needle = 1, ['rate', 'exp', 'crit'], GUNS],
  ['cryo', 'Cryo Cells', 'OFFENSE', 2, 2, 'Your hits build up cold. A frozen machine cannot move and takes 60% more damage. Bosses take 30% more.', S => S.cryo++, ['rate', 'crit']],
  ['jack', 'Jackpot', 'OFFENSE', 2, 3, 'Every hit has a 2% chance to deal eight times the damage.', S => S.jackpot++, ['rate', 'crit']],
  ['rage', 'Last Stand', 'OFFENSE', 1, 2, 'The lower your hull, the harder you hit, up to +90%.', S => S.rage += .9, ['phx', 'ovl']],
  ['profit', 'War Profiteer', 'OFFENSE', 1, 1, 'Deal 2% more damage for every 2 salvage you are carrying, up to +60%. Spending it costs you.', S => S.profit = 1, ['leech']],
  ['giant', 'Giant Slayer', 'OFFENSE', 1, 2, 'Deal 30% more damage to bosses, sieges and elites.', S => S.giant++, ['pen', 'dmg']],
  ['pyro', 'Wildfire', 'OFFENSE', 2, 2, 'Burning machines explode when they die, and set fire to everything around them.', S => S.pyro++, ['burn', 'aflm', 'react']],
  ['mist', 'Red Mist', 'OFFENSE', 2, 1, 'For 3 seconds after a kill, you fire 35% faster and use no ammunition.', S => S.mist = 1, ['rate', 'mag']],
  ['coll', 'Collapse Protocol', 'ULTIMATE', 3, 2, 'One kill in five leaves a black hole that drags the rest of them in.', S => S.collapse++, ['react', 'blast']],
  ['refund', 'Residual Charge', 'ULTIMATE', 1, 2, 'Your next ultimate starts 25% charged.', S => S.refund += 25, ['odg', 'odx']],
  ['mirror', 'Mirror Plating', 'DEFENSE', 2, 2, 'One shot in four bounces off you and flies back at the enemy.', S => S.mirror++, ['res', 'armor']],
  ['stasis', 'Stasis Field', 'DEFENSE', 2, 1, 'Enemy shots slow to half speed when they get close to you.', S => S.stasis = 1, ['evs', 'mirror']],
  ['titan', 'Titan Frame', 'DEFENSE', 3, 1, 'Your mech grows by a third. +70% hull and armor, +25% damage, 8% slower, and much easier to hit.', S => { S.hp *= 1.7; S.armor *= 1.7; S.dmg += .25; S.boost *= .92; G.player.hp = Math.min(S.hp, G.player.hp * 1.7); G.player.armor = S.armor; grow(S, 1.34); }, ['armor', 'hull'], undefined, 'size'],
  ['pocket', 'Pocket Frame', 'MOBILITY', 3, 1, 'Your mech shrinks by a third. 20% faster, one more air dash and hard to hit, with 25% less hull.', S => { S.boost += .2; S.airDash++; S.hp *= .75; G.player.hp = Math.min(S.hp, G.player.hp); grow(S, .66); }, ['boost', 'air'], undefined, 'size'],
  ['decoy', 'Volatile Decoy', 'MOBILITY', 1, 3, 'Each dash leaves a hologram behind that explodes a moment later.', S => S.decoy++, ['ram', 'blast', 'air']],
  ['bombs', 'Bomb Bay', 'MOBILITY', 2, 2, 'Boosting drops a trail of bombs behind you.', S => S.bombs++, ['blast', 'regen', 'boost']],
  ['fall', 'Skyfall Landing', 'MOBILITY', 1, 2, 'Landing from a height hits the ground like a bomb.', S => S.skyfall++, ['air', 'blast'], ['vanguard', 'ronin', 'longbow', 'lynx']],
  ['box', 'Black Box', 'DEFENSE', 2, 3, 'Install two random upgrades, sight unseen.', () => G.game.gift(2), []],
  // the way you fight
  ['exec', 'Executioner', 'OFFENSE', 1, 2, 'Machines below 30% hull take 60% more damage.', S => S.exec++, ['burn', 'echo', 'crit', 'giant']],
  ['open', 'First Strike', 'OFFENSE', 1, 2, 'Your first hit on an undamaged machine deals 120% more damage. Bosses are not fooled.', S => S.open++, ['blast', 'spill', 'orb']],
  ['close', 'Point Blank', 'OFFENSE', 0, 3, 'Deal 22% more damage to anything within 32 meters.', S => S.close++, ['field', 'scrap', 'aflm', 'retal'], HITS],
  ['combo', 'Momentum', 'OFFENSE', 1, 1, 'Every kill in your streak adds 1% damage, up to 40%. Lose the streak and you start again.', S => S.combo++, ['micro', 'mist', 'spill', 'react']],
  ['spill', 'Overkill', 'OFFENSE', 1, 1, 'Damage left over from a kill hits the next nearest machine.', S => S.spill++, ['dmg', 'crit', 'open', 'react']],
  ['echo', 'Echo Rounds', 'OFFENSE', 2, 2, 'One hit in eight lands twice.', S => S.echo++, ['rate', 'jack', 'critx']],
  ['shock', 'Thermal Shock', 'OFFENSE', 2, 1, 'Fire on a frozen machine shatters the ice in a huge explosion.', S => S.shock++, ['cryo', 'burn', 'aflm', 'zero']],
  ['cond', 'Superconductor', 'OFFENSE', 2, 1, 'Your lightning jumps to one more machine, and hits chilled ones twice as hard.', S => S.cond++, ['cryo', 'arc', 'field', 'wake']],
  ['siege', 'Siege Mode', 'OFFENSE', 1, 2, 'Fire 35% faster after half a second on the ground without boosting.', S => S.siege++, ['anchor', 'mag', 'res'], ['vanguard', 'bastion', 'longbow']],
  ['scav', 'Scrap Plating', 'DEFENSE', 1, 3, 'Every kill bolts 6 armor back on.', S => S.scav++, ['armor', 'leech', 'micro']],
  ['retal', 'Retaliation', 'DEFENSE', 1, 3, 'Taking a hit sets off a shockwave around you. 3 second cooldown.', S => S.retal++, ['armor', 'shield', 'close', 'blast']],
  ['pd', 'Point Defense', 'DEFENSE', 2, 3, 'A laser shoots incoming fire out of the air around you.', S => S.pd++, ['stasis', 'mirror', 'shield']],
  ['wind', 'Second Wind', 'DEFENSE', 1, 2, 'Below 35% hull, you repair 26 hull per second, even under fire.', S => S.wind++, ['rage', 'rep', 'res']],
  ['anchor', 'Grounded', 'DEFENSE', 1, 2, 'With your feet on the ground, deal 18% more damage and take 12% less.', S => S.anchor++, ['siege', 'armor', 'slam']],
  ['phase', 'Phase Dash', 'MOBILITY', 1, 1, 'You stay untouchable for twice as long after every dash.', S => S.dashInv += .18, ['slip', 'evs', 'ram']],
  ['slip', 'Slipstream', 'MOBILITY', 1, 2, 'Dash through an attack to deal 35% more damage for 4 seconds.', S => S.slip++, ['phase', 'evs', 'boost']],
  ['zero', 'Absolute Zero', 'ULTIMATE', 2, 1, 'Your ultimate freezes everything around you.', S => S.zero++, ['cryo', 'shock', 'cond', 'odg']],
  ['micro', 'Swarm Missiles', 'AUTOMATIC', 2, 3, 'Each kill launches two small homing missiles at whatever is left.', S => S.micro++, ['blast', 'clus', 'combo', 'react']],
  ['orb', 'Orbital Lance', 'AUTOMATIC', 2, 2, 'Every 9 seconds a beam from orbit hits the thickest crowd.', S => S.orbital++, ['thun', 'coll', 'open', 'blast']],
  ['field', 'Tesla Field', 'AUTOMATIC', 1, 3, 'Machines that come close are struck by lightning twice a second.', S => S.field++, ['cond', 'close', 'ram', 'scrap']],
  ['layer', 'Minelayer', 'AUTOMATIC', 1, 3, 'You drop a jumping mine every 3 seconds.', S => S.layer++, ['bombs', 'blast', 'decoy']],
  // breaking armor and countering
  ['brk', 'Sledgehammer', 'OFFENSE', 1, 3, 'You break armor 40% faster.', S => S.breaker++, ['sec', 'shat', 'rupt', 'giant']],
  ['shat', 'Shatterpoint', 'OFFENSE', 2, 2, 'Broken machines stay broken 1.5 seconds longer and take even more damage.', S => S.shatter++, ['brk', 'exec', 'crit']],
  ['rupt', 'Rupture', 'OFFENSE', 1, 2, 'Breaking a machine sets off a blast that hits everything around it.', S => S.rupture++, ['brk', 'blast', 'react']],
  ['ctr', 'Riposte', 'MOBILITY', 1, 2, 'After a perfect dodge your counter lasts 1 second longer and hits 30% harder.', S => S.riposte++, ['slip', 'phase', 'evs', 'brk']],
  ['cell', 'Field Stores', 'DEFENSE', 0, 3, 'Repair cells restore 50% more.', S => S.stores++, ['hull', 'leech', 'armor']],
  // weapons that fire themselves
  ['scrap', 'Scrap Halo', 'AUTOMATIC', 1, 2, 'Each kill adds a blade of wreckage that circles you. Hold up to 7, plus 3 more with a second stack.', S => S.scrap++, ['ram', 'rate']],
  ['thun', 'Thunderhead', 'AUTOMATIC', 2, 3, 'Lightning strikes a nearby machine every few seconds.', S => S.storms++, ['arc', 'blast']],
  ['sentry', 'Sentry Dropper', 'AUTOMATIC', 1, 3, 'Every 9 seconds you set down a turret that fights for 26 seconds. More stacks, more turrets.', S => S.sentry++, ['drone', 'droned']],
  ['amis', 'Autonomous Hydra', 'AUTOMATIC', 1, 3, 'A missile rack launches homing missiles on its own.', S => S.autoMis++, ['blast', 'aroc'], ['ronin', 'longbow', 'lynx', 'bastion']],
  ['aroc', 'Hailstorm Turret', 'AUTOMATIC', 1, 3, 'A rocket pod fires at the nearest machine on its own.', S => S.autoRoc++, ['blast', 'amis'], ['vanguard', 'ronin', 'longbow', 'bastion']],
  ['aflm', 'Cinder Vents', 'AUTOMATIC', 1, 3, 'Flamethrowers burn any machine that gets close.', S => S.autoFlame++, ['burn', 'ram']],
  // changes to one mech's own attacks
  ['sec', 'Fast Cycling', 'SIGNATURE', 0, 3, 'Your secondary attack is ready 35% sooner.', S => S.sec += .35, ['mis', 'slam', 'rail2']],
  ['clus', 'Cluster Warheads', 'SIGNATURE', 1, 2, 'Your missiles burst into 2 more explosions.', S => S.cluster++, ['mis', 'blast'], ['vanguard']],
  ['paint', 'Fire Control', 'SIGNATURE', 1, 2, 'Machines you lock on to take 30% more damage for 5 seconds.', S => S.painted++, ['mis', 'drone', 'rail2'], ['vanguard', 'longbow']],
  ['reel', 'Reel In', 'SIGNATURE', 1, 1, 'Your grapple drags smaller machines to your blades.', S => { S.reel = 1; S.sec += .25; }, ['sec', 'cutw'], ['ronin']],
  ['cutw', 'Cutting Wave', 'SIGNATURE', 2, 2, 'Every third swing throws a wave that cuts at range.', S => S.cutwave++, ['rate', 'dmg'], ['ronin']],
  ['parry', 'Parry Plating', 'SIGNATURE', 1, 3, 'Each shot you cut out of the air repairs 5 hull.', S => S.parry++, ['rate', 'rep'], ['ronin']],
  ['coil', 'Overcharged Coils', 'SIGNATURE', 0, 3, 'Your railgun deals 35% more damage.', S => S.overcoil++, ['breach', 'rail2', 'pen'], ['longbow']],
  ['breach', 'Breach Rounds', 'SIGNATURE', 1, 2, 'Railgun hits explode.', S => S.breach++, ['blast', 'coil'], ['longbow']],
  ['sky', 'Skyhunter', 'SIGNATURE', 1, 2, 'Deal 30% more damage while you are in the air.', S => S.sky++, ['air', 'regen'], ['lynx']],
  ['choke', 'Choked Bores', 'SIGNATURE', 0, 2, 'Your shotguns are tighter and reach further.', S => S.choke++, ['ric', 'pen'], ['lynx']],
  ['quake', 'Aftershock', 'SIGNATURE', 1, 2, 'Your slam is followed by a second, wider one.', S => S.quake++, ['slam', 'sec'], ['bastion']],
  ['t_dmg', 'Battle Standard', 'TEAM', 1, 3, 'Teammates within 45 metres of you deal 10% more damage.', S => S.tdmg++, ['t_ward', 't_mark']],
  ['t_ward', 'Guardian Field', 'TEAM', 1, 3, 'Teammates within 45 metres of you take 9% less damage.', S => S.tward++, ['t_dmg', 't_medic']],
  ['t_medic', 'Field Medic', 'TEAM', 0, 2, 'You get a fallen teammate back up 80% faster.', S => S.medic++, ['t_ward', 't_share']],
  ['t_mark', 'Spotter', 'TEAM', 1, 3, 'Machines you mark take 12% more damage from everyone, and stay marked for longer.', S => S.mark++, ['t_dmg', 't_share']],
  ['t_share', 'Shared Reactor', 'TEAM', 2, 2, 'Using your ultimate gives everyone else 12% of theirs. Fire two together for a combined strike.', S => S.share++, ['t_mark', 't_medic']],
  ['bulw', 'Bulwark', 'SIGNATURE', 1, 2, 'Your slam restores 45 armor for each machine it hits.', S => S.bulwark++, ['slam', 'armor'], ['bastion']],
  // evolutions: the last list is the two parts
  ['e_storm', 'Endless Salvo', 'EVOLUTION', 3, 1, 'While you fire, homing missiles pour out of your back without stopping.', S => (S.evo ||= {}).storm = 1, ['mis', 'micro'], ['vanguard']],
  ['e_dawn', 'Hammer of Dawn', 'EVOLUTION', 3, 1, 'Every eighth missile that hits calls down a beam from orbit on that machine.', S => (S.evo ||= {}).dawn = 1, ['clus', 'orb'], ['vanguard']],
  ['e_phantom', 'Thousand Cuts', 'EVOLUTION', 3, 1, 'Each dash cuts everything along its path, and phantoms cut the same path twice more.', S => (S.evo ||= {}).phantom = 1, ['ram', 'phase'], ['ronin']],
  ['e_harvest', 'Harvest', 'EVOLUTION', 3, 1, 'Your blades instantly destroy any machine below 30% hull. Each one repairs you and gives back a dash. Bosses and Cain resist.', S => (S.evo ||= {}).harvest = 1, ['exec', 'leech'], ['ronin']],
  ['e_hole', 'Event Horizon', 'EVOLUTION', 3, 1, 'Your railgun tears open a black hole where it hits.', S => (S.evo ||= {}).hole = 1, ['coil', 'coll'], ['longbow']],
  ['e_winter', 'Winter Line', 'EVOLUTION', 3, 1, 'A railgun hit shatters a frozen machine, and the blast freezes everything near it.', S => (S.evo ||= {}).winter = 1, ['cryo', 'breach'], ['longbow']],
  ['e_comet', 'Red Comet', 'EVOLUTION', 3, 1, 'Keep firing in the air and you never fall. Every hit up there gives back energy and dashes.', S => (S.evo ||= {}).comet = 1, ['sky', 'air'], ['lynx']],
  ['e_hedge', 'Hedgehog', 'EVOLUTION', 3, 1, 'Every dash throws out six jumping mines.', S => (S.evo ||= {}).hedge = 1, ['decoy', 'layer'], ['lynx']],
  ['e_rift', 'Faultline', 'EVOLUTION', 3, 1, 'Your slam sends five cracks tearing along the ground to the nearest machines.', S => (S.evo ||= {}).rift = 1, ['slam', 'quake'], ['bastion']],
  ['e_fort', 'Walking Fortress', 'EVOLUTION', 3, 1, 'Stand your ground and a dome rises that stops every shot. Inside it you deal 35% more damage.', S => (S.evo ||= {}).fort = 1, ['anchor', 'pd'], ['bastion']],
].map(a => ({ id: a[0], name: a[1], cat: a[2], rar: a[3], max: a[4], text: a[5], fx: a[6], syn: a[7], fits: a[8], slot: a[9] }));
// upgrades that would do nothing for a rebuilt weapon
const DEAD = { beam: ['mag', 'ric', 'drel', 'needle'], flak: ['ric', 'needle', 'exp', 'arc'], saw: ['ric', 'needle'], dragon: ['ric', 'needle', 'exp', 'arc', 'burn'], slug: ['ric', 'needle', 'choke', 'exp', 'arc', 'burn'], disc: ['cutw', 'parry'], whirl: ['cutw'], hole: ['nap'], storm: [], nuke: ['clus'], mines: [], blink: ['reel'], prism: [], magma: [] };
// what goes well with an upgrade on this mech: the ones you already carry first
export function pairs(u, owned, mech) { const off = Object.keys(owned).flatMap(k => DEAD[k.slice(2)] || []), l = UPG.filter(x => x !== u && x.cat !== 'EVOLUTION' && (x.cat !== 'TEAM' || G.net) && x.id !== 'box' && (u.syn.includes(x.id) || x.syn.includes(u.id)) && (!x.fits || x.fits.includes(mech)) && !off.includes(x.id) && !(x.slot && x.slot === u.slot)); return l.map(x => ({ n: x.name, on: !!owned[x.id], k: (owned[x.id] ? 9 : 0) + (u.syn.includes(x.id) ? 2 : 0) + (x.syn.includes(u.id) ? 1 : 0) })).sort((a, b) => b.k - a.k); }
export const evos = mech => UPG.filter(u => u.cat === 'EVOLUTION' && u.fits.includes(mech));
export const ripe = (owned, mech) => evos(mech).filter(u => !owned[u.id] && u.syn.every(k => owned[k]));
// what a part would complete, or start
export const leads = (id, owned, mech) => evos(mech).filter(u => !owned[u.id] && u.syn.includes(id)).map(u => { const o = u.syn.find(k => k !== id); return { evo: u, other: UPG.find(x => x.id === o), on: !!owned[o] }; });
export function roll(owned, wave, n = 3, mech = 'vanguard') {
  const want = evos(mech).filter(u => !owned[u.id]).flatMap(u => u.syn.some(k => owned[k]) ? u.syn.filter(k => !owned[k]) : []);
  const has = s => UPG.some(u => u.slot === s && owned[u.id]), off = Object.entries(owned).flatMap(([k]) => DEAD[k.slice(2)] || []), fit = UPG.filter(u => u.cat !== 'EVOLUTION' && (u.cat !== 'TEAM' || G.net) && (!u.fits || u.fits.includes(mech)) && !off.includes(u.id) && !(u.slot === 'size' && has('size')) && !(u.id === 'box' && wave < 3)), conv = u => u.cat === 'CONVERSION';
  const out = [], luck = Math.min(1, wave / 18); const wt = [1 - luck * .5, .62 + luck * .35, .2 + luck * .4, .05 + luck * .16];
  if (G.net && wave % 3 === 2) { const c = fit.filter(u => u.cat === 'TEAM' && (owned[u.id] || 0) < u.max); if (c.length) out.push(pick(c)); } // co-op: a crew upgrade every third round
  if (wave % 3 === 1 || wave % 5 === 0) { const c = fit.filter(u => conv(u) && !has(u.slot)); if (c.length) out.push(pick(c)); }
  while (out.length < n) { const pool = fit.filter(u => (owned[u.id] || 0) < u.max && !out.includes(u)); if (!pool.length) break; const ws = pool.map(u => (conv(u) ? has(u.slot) ? .1 : .4 : wt[u.rar]) * (u.cat === 'SIGNATURE' ? 1.7 : 1) * (u.syn.some(s => owned[s]) ? 1.9 : 1) * (want.includes(u.id) ? 2.6 : 1)); let r = Math.random() * ws.reduce((a, b) => a + b, 0), i = 0; while ((r -= ws[i]) > 0 && i < pool.length - 1) i++; out.push(pool[i]); } return out.sort(() => Math.random() - .5);
}
