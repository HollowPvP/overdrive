import * as THREE from 'three';
import { G, clamp, damp, rand } from './ctx.js';
import { Gfx, makeSky } from './gfx.js';
import { makeTextures } from './textures.js';
import { uTime, uCut, uCT } from './materials.js';
import { World } from './world.js';
import { THEMES } from './shaders.js';
import { FX } from './fx.js';
import { Part, drawRig } from './rig.js';
import { Flames, FRAMES } from './mech.js';
import { Player } from './player.js';
import { Combat } from './combat.js';
import { Enemies } from './enemies.js';
import { Sunder } from './sunder.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { HUD } from './hud.js';
import { Game } from './game.js';
import { UI, loadSettings } from './ui.js';
import { baseStats } from './upgrades.js';
import { Coop } from './coop.js';
import './foes3.js';
import { forge, rivalUpdate } from './rival.js';
import { Story } from './story.js';
import { Ground } from './ground.js';
import { Halves, cutMat } from './destruct.js';
import { Supers } from './super.js';
import { Cine } from './cine.js';
const $ = i => document.getElementById(i), step = async (p, t) => { $('lb').style.width = p * 100 + '%'; $('lt').textContent = t; await new Promise(r => { const k = setTimeout(r, 60); requestAnimationFrame(() => setTimeout(() => { clearTimeout(k); r(); }, 0)); }); };
function begin() { Part.begin(); G.fx.s.n = 0; G.flames.n = 0; }
function flush() { Part.end(); G.enemies?.domes.flush(); G.fx.flush(); G.flames.flush(); uTime.value = G.time % 1000; uCT.value = G.time; if (G.state === 'photo') uCut.value.set(0, 0, 1e4); else uCut.value.copy(G.cine?.on ? G.cine.look || G.player.center : G.player.center).applyMatrix4(G.cam.matrixWorldInverse.copy(G.cam.matrixWorld).invert()); G.gfx.focusShadow(G.cine?.on && !G.cine.done ? G.cine.B : G.player.pos); }

async function boot() {
  G.settings = loadSettings(); if (matchMedia('(pointer:coarse)').matches && !matchMedia('(any-pointer:fine)').matches) { $('small').hidden = false; $('load').classList.remove('on'); return; }
  await step(.04, 'Starting renderer'); try { G.gfx = new Gfx($('gl')); } catch (e) { $('lt').textContent = 'This browser could not start WebGL 2. Turn on hardware acceleration and reload.'; throw e; }
  G.scene = G.gfx.scene; G.cam = G.gfx.cam; G.scene.add(G.cam); await step(.12, 'Machining surfaces'); const tex = makeTextures(G.gfx.r, G.settings.quality === 'low' ? 512 : 1024); const sky = makeSky(); G.scene.add(sky); G.gfx.sky = sky; if (!THEMES[G.settings.arena]) G.settings.arena = 'foundry';
  G.setArena = id => { if (G.world?.kind === id) return; const old = G.world; if (old) { G.fx?.clear(); old.dispose(); } const w = new World(tex, id); G.world = w; G.ocean = w.ocean || null; G.gfx.setTheme(id); if (G.enemies) { G.enemies.reset(); G.fx.clear(); G.combat.reset(); w.resetProps(); } }; G.hasArena = id => G.world?.kind === id;
  G.warm = () => { // draw everything once so nothing compiles in the middle of a fight
    const on = [...G.sup.sp, ...G.sup.bl, G.sup.beam, G.sup.orb, G.sup.lance, G.sup.ribbon, G.ocean?.bed, ...G.ground.warm].filter(m => m && !m.visible), g = new THREE.BoxGeometry(), tmp = ['m', 'c', 'a', 'b'].map(k => { const m = new THREE.Mesh(g, cutMat(tex, k)); m.position.set(0, -60, 0); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; G.scene.add(m); return m; }); G.sup.ph.count = 1; for (const m of on) m.visible = true; G.gfx.render(.016); for (const m of on) m.visible = false; G.sup.ph.count = 0; for (const m of tmp) G.scene.remove(m); g.dispose();
  };
  await step(.25, 'Raising ' + THEMES[G.settings.arena].name); G.setArena(G.settings.arena); await step(.45, 'Assembling the platform'); G.fx = new FX(tex); G.ground = new Ground(tex); G.halves = new Halves(tex); G.sup = new Supers(tex); G.sunder = new Sunder(tex); G.story = new Story(); forge(tex); G.flames = new Flames(); G.S = baseStats(); G.player = G.me = new Player(tex); { const f = FRAMES[G.settings.frame]; G.player.arms = [...f.arms]; G.player.pods = [...f.pods]; } G.player.mech.setPaint(G.settings.paint); G.player.mech.setFrame(G.settings.frame); G.player.mech.setWeapons(G.player.arms, G.player.pods);
  await step(.6, 'Waking the enemy'); G.combat = new Combat(); G.enemies = new Enemies(tex); G.audio = new Audio(); G.hud = new HUD(); G.input = new Input($('gl')); G.game = new Game(); G.cine = new Cine(); G.combat.reset(); G.player.reset(); G.enemies.reset(); G.world.resetProps();
  await step(.7, 'Synthesising audio'); try { await G.audio.init(p => { $('lb').style.width = 70 + p * 18 + '%'; }); } catch (e) { console.warn('audio unavailable', e); }
  G.applyQuality = () => { G.gfx.setQuality(G.settings.quality, G.settings.res); G.fx.p.mul = G.gfx.q.part; G.fx.ash.g.instanceCount = G.fx.ash.max * Math.min(1, G.gfx.q.part); $('fps').hidden = !G.settings.fps; }; G.applyQuality(); G.ui = new UI(); G.co = new Coop(tex); G.co.beat = d => tick(d);
  await step(.9, 'Compiling shaders'); begin(); G.world.update(.016); for (const t in G.enemies.types) { const r = G.enemies.types[t].spawn(); r.root.position.set(0, -200, 0); drawRig(r, 0, 0, 1); } G.enemies.droneBody(new THREE.Vector3(0, -200, 0), 0); G.enemies.salv.push(new THREE.Matrix4().makeTranslation(0, -200, 0)); G.enemies.pod.push(new THREE.Matrix4().makeTranslation(0, -200, 0)); G.player.idle(.016, 0); G.fx.s.add(0, -200, 0, 1, -200, 0, .1, 1, 1, 1); flush(); G.warm(); await step(1, 'Ready'); await document.fonts?.ready;
  const q = new URLSearchParams(location.search); if (q.has('dev')) { const d = await import('./dev.js'); d.install({ begin, flush, tick }); }
  G.ui.menu(); if (G.co.invited) G.co.lobby(); last = performance.now(); requestAnimationFrame(frame);
}
let last = 0, fN = 0, fT = 0; const heroT = new THREE.Vector3(), heroP = new THREE.Vector3(); let hx = 0;
function menuCam(dt) { // slow orbit; the hangar swings in for a closer look
  const h = G.ui.cur === 'hangar' ? 1 : 0; hx = damp(hx, h, 3, dt); const P = G.player.pos, a = 2.62 + Math.sin(G.time * .12) * .16 + hx * .12, d = 17.5 - hx * 2.5, c = G.cam; heroP.set(P.x + Math.sin(a) * d, P.y + 3.2 + Math.sin(G.time * .17) * .5 + hx * 2, P.z + Math.cos(a) * d); c.position.lerp(heroP, c.position.distanceTo(P) > 60 ? 1 : 1 - Math.exp(-4 * dt)); const s = 5.2 - hx * .6; heroT.set(P.x + Math.cos(a) * -s, P.y + 5.4, P.z - Math.sin(a) * -s); c.lookAt(heroT); if (Math.abs(c.fov - 52) > .1) { c.fov = 52; c.updateProjectionMatrix(); } c.updateMatrixWorld();
}
export function tick(raw) {
  G.player = G.me; if (G.sunder.due) G.sunder.swap(); if (G.state === 'play' || G.state === 'over') G.story.update(raw); G.co.read(); G.input.poll(raw); const st = G.state, live = st === 'play', u = G.gfx.u; G.slow = Math.max(0, G.slow - raw); G.timeScale = damp(G.timeScale, G.slow > 0 && live && !G.net ? .26 : 1, 14, raw); let dt = raw * (live ? G.timeScale : 1); if (G.fx.hitstop > 0) { G.fx.hitstop -= raw; if (live && !G.net) dt *= .06; }
  u.dmg = damp(u.dmg, 0, 4, raw); u.flash = damp(u.flash, 0, 7, raw); u.slice = Math.max(0, u.slice - raw * 4.2); u.ca = damp(u.ca, 0, 9, raw); u.fade = damp(u.fade, 0, 5, raw); u.focus = damp(u.focus, st === 'upgrade' || st === 'pause' ? 1 : 0, 9, raw);
  if (live || st === 'menu' || st === 'over') { const n = Math.min(3, Math.max(1, Math.ceil(dt / .021))); for (let i = 0; i < n; i++) { const h = dt / n; G.time += h; G.dt = h; begin(); if (live) G.sunder.update(h); G.world.update(h); if (live) { G.player.update(h); G.sup.update(h); G.game.update(h); G.net?.update(h); G.enemies.update(h); rivalUpdate(h); G.combat.update(h); G.input.end(); G.cine.camera(h); } else if (st === 'menu') { G.player.idle(h, 2.62 + .5 + hx * .3); menuCam(h); } else { G.player.update(h); G.sup.update(h); G.enemies.update(h); G.combat.update(h); } G.halves.update(h); G.ground.update(h); G.fx.update(h); } flush(); if (live) G.hud.update(raw); } else { if (st === 'photo') { G.ui.photoCam(raw); uCut.value.set(0, 0, 1e4); } G.input.end(); }
  if (G.cine.on) { G.cine.el.hidden = G.state !== 'play'; if (!['play', 'pause', 'photo'].includes(G.state)) G.cine.stop(); } G.co.write(raw);
}
function frame(t) { requestAnimationFrame(frame); const ms = t - last; last = t; if (G.hold) return; tick(clamp(ms / 1000, .001, .06)); G.gfx.render(clamp(ms / 1000, .001, .06)); G.gfx.adapt(ms); fN++; fT += ms; if (fT > 500) { if (G.settings.fps) $('fps').textContent = `${Math.round(fN * 1000 / fT)} fps, ${G.gfx.W}x${G.gfx.H}, ${G.gfx.r.info.render.calls} draws`; G.fps = fN * 1000 / fT; fN = fT = 0; } }
boot().catch(e => { console.error(e); $('lt').textContent = 'Failed to start: ' + e.message; });
