// Co-op for up to four pilots. The host's browser runs the enemies, the waves and any bots; each browser runs its own pilot
// and decides what hits it, so dashing through fire feels the same as in solo. Everything the host's machines do is mirrored as small events.
// G.co is the lobby and the link. G.net is the same object, but only while a shared run is in progress.
import { SUPERS } from './super.js';
import * as THREE from 'three';
import { G, clamp, damp, dampAngle, rand, pick, diff } from './ctx.js';
import { Link, CODE, coopReady } from './net.js';
import { Mech, FRAMES, PAINTS, ARMW, SHW } from './mech.js';
import { offer, valid } from './routes.js';
import { chosen } from './danger.js';
import { THEMES } from './shaders.js';
import { ARENA } from './mapkit.js';
import { T } from './particles.js';
import { FOES } from './foes.js';
import { LINE } from './mods.js';
import { shatter } from './breaks.js';
import { breach } from './boss.js';
import { CORES, reseal } from './bosses.js';
import { Brain, NAMES, TINT } from './bots.js';
const $ = i => document.getElementById(i), VER = 14, way = m => Array.isArray(m[1]) && m[1].length === 2 && m[1].every(valid) && Array.isArray(m[3]), r2 = v => typeof v === 'number' ? Math.round(v * 100) / 100 : v?.isVector3 ? [r2(v.x), r2(v.y), r2(v.z)] : v, own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k), num = v => Number.isFinite(v) ? v : 0;
const ST = ['move', 'wind', 'fire', 'lunge', 'back', 'stomp', 'main', 'in', 'out'], _a = new THREE.Vector3(), _b = new THREE.Vector3(), _z = new THREE.Vector3();
// thruster and marker colours by seat
const HUE = [[2.3, 1.1, .2], [.3, 2.3, .55], [.3, 1.4, 3], [2.6, .4, 1.3]].map(c => new THREE.Color(...c));
const VIOLET = new THREE.Color(3.4, .75, 4.2), OC = [9, 1.3, .35];
const GUN = { vulcan: ['bullet', 13, .17, .9, [9, 4.6, 1.2], 'vulcan', .5, .85], plasma: ['plasma', 9, .16, 3, [.5, 2.6, 1.5], 'plasma', .8, 1.7], missile: ['missile', 9, .16, 4.5, [6, 2.6, .7], 'missile', .55, 1.1], rocket: ['rocket', 9, .16, 3, [7, 2.2, .5], 'rocket', .6, 1.6],
  flak: ['flak', 9, .16, .8, [10, 5, 1.2], 'rocket', .5, 1.9, 'prox', 9], saw: ['saw', 9, .16, 3, [9, 5, 1.6], 'blade', .8, 1.4, 'saw'], slug: ['slug', 14, .5, 1.2, [11, 6, 2], 'shotgun', .9, 3.4, '', 8], disc: ['disc', 9, .16, 3, [.8, 8, 2], 'blade', .8, 0, 'disc'], hole: ['void', 9, .16, 1.9, [4.5, 1, 8], 'plasma', .9, 2.6, 'hole', 12], nuke: ['missile', 9, .16, 6, [10, 4, .8], 'rocket', 1, 3.4, 'nuke', 27], mine: ['mine', 9, .16, 6, [10, 3, .6], 'missile', .3, 0, 'mine', 9], lava: ['lava', 9, .16, 5, [10, 3, .5], '', 0, 0, 'lava', 9], dragon: ['dragon'] };
// Another pilot, as the enemy AI and the renderer see them.
class Ally {
  constructor(tex, id = 0) { this.id = id; this.hue = HUE[id] || HUE[0]; this.en = { value: this.hue.clone() }; this.mech = new Mech(tex, this.en); this.mech.remote = true; for (const k of ['pos', 'vel', 'aim', 'center', 'np', 'gp']) this[k] = new THREE.Vector3(); this.arms = ['shot', 'vulcan']; this.pods = ['missile', 'rocket']; this.drones = []; this.ts = [0, 0, 0, 0]; this.reset(0); this.name = 'Pilot'; }
  reset(x) { this.pos.set(x, 0, -62); this.np.copy(this.pos); this.vel.set(0, 0, 0); this.center.set(x, 5, -62); this.aim.set(x, 5, 100); this.yaw = this.ny = 0; this.pitch = this.npi = 0; this.fl = 1; this.hp = this.ar = 1; this.rv = 0; this.dead = this.down = false; this.age = 0; this.seq = -1; this.seen = false; this.nd = 0; this.rt = -1; this.upT = 0; this.mech.od = 0; this.mech.crouch.t = 0; this.inv = 0; }
  get dashT() { return this.fl & 4 ? 1 : 0; } get odT() { return this.fl & 16 ? 1 : 0; }
  hurt(d, x, y, z) { if (this.brain) return this.brain.hurt(d); if (!this.dead) G.co.to(this.id, ['h', r2(d), r2(num(x)), r2(num(y)), r2(num(z))]); return false; }
  evade() { } gain() { }
  pack(seq) { const w = (L, k) => L.indexOf(k); return ['p', this.id, seq, ...[this.pos.x, this.pos.y, this.pos.z, this.nv.x, this.nv.y, this.nv.z, this.yaw, this.pitch, this.aim.x, this.aim.y, this.aim.z].map(r2), this.fl, r2(this.hp), 0, w(ARMW, this.arms[0]), w(ARMW, this.arms[1]), w(SHW, this.pods[0]), w(SHW, this.pods[1]), r2(this.rv), 0, this.rt]; }
  state(m) {
    const [, , seq, x, y, z, vx, vy, vz, yaw, pit, ax, ay, az, fl, hp, ar, a0, a1, p0, p1, rv, nd, rt, gx, gy, gz] = m; if (!(seq > this.seq) || ![x, y, z, vx, vy, vz, yaw, pit, ax, ay, az].every(Number.isFinite)) return; this.seq = seq; this.rt = num(rt); this.np.set(x, y, z); this.nv = this.nv || new THREE.Vector3(); this.nv.set(vx, vy, vz); this.ny = yaw; this.npi = pit; (this.na = this.na || new THREE.Vector3()).set(ax, ay, az); this.hp = num(hp); this.ar = num(ar); this.rv = num(rv); this.nd = clamp(num(nd), 0, 4); this.age = 0; if (gx !== undefined) this.gp.set(num(gx), num(gy), num(gz));
    const A = [ARMW[a0] || 'vulcan', ARMW[a1] || 'vulcan'], P = [SHW[p0] || 'missile', SHW[p1] || 'rocket']; if (A.join() !== this.arms.join() || P.join() !== this.pods.join()) { this.arms = A; this.pods = P; this.mech.setWeapons([...A], [...P]); } if (!this.seen) { this.seen = true; this.pos.copy(this.np); } this.flags(fl | 0);
  }
  flags(fl) {
    if (this.upT > 0) fl &= ~32; const was = this.fl, { x, y, z } = this.pos; this.fl = fl; const c = this.center, on = b => fl & b && !(was & b); if (on(4)) { G.audio.at('dash', c.x, c.y, c.z, .8); if (fl & 1) G.fx.dust(x, y, z, 0, 0, 1.6, 6); } if (on(16)) { G.audio.at('odOn', c.x, c.y, c.z, 1); G.me.transform(c.clone(), this.mech, y); G.hud.tick(this.name + ' OVERDRIVE', 2); } if (on(32)) { G.fx.explode(c.x, c.y, c.z, 8); G.hud.toast(this.name.toUpperCase() + ' IS DOWN', 'STAND NEXT TO THEM TO REPAIR', 'warn'); G.audio.play('alarm', .6); } this.down = this.dead = !!(fl & 32);
  }
  update(dt) {
    if (!this.nv) return; const f = this.fl, m = this.mech; this.upT -= dt; if (this.brain) { this.nv.copy(this.vel); this.na.copy(this.aim); _a.subVectors(this.aim, this.center); this.ny = Math.atan2(_a.x, _a.z); this.npi = Math.atan2(_a.y, Math.hypot(_a.x, _a.z)); this.np.copy(this.pos); this.age = 0; } else this.age += dt; if (!this.brain && this.age < .35) this.np.addScaledVector(this.nv, dt); if (this.pos.distanceTo(this.np) > 34) this.pos.copy(this.np); else this.pos.lerp(this.np, 1 - Math.exp(-15 * dt)); this.vel.copy(this.age < .35 ? this.nv : _z); this.yaw = dampAngle(this.yaw, this.ny, 18, dt); this.pitch = damp(this.pitch, this.npi, 18, dt); this.aim.lerp(this.na, 1 - Math.exp(-18 * dt)); this.center.set(this.pos.x, this.pos.y + 5, this.pos.z);
    if (f & 16 && !this.dead) G.me.burning(dt, m, this.pos, this.vel, !!(f & 1)); m.od = damp(m.od, f & 16 ? 1 : 0, 6, dt); this.en.value.copy(this.hue).lerp(VIOLET, clamp(m.od * 1.3, 0, 1)); m.dmg = clamp(1 - this.hp - .25, 0, 1) * 1.1; m.crouch.t = this.down ? 1.8 : 0; if (f & 64) m.spinV[0] = Math.max(m.spinV[0], 30); if (f & 128) m.spinV[1] = Math.max(m.spinV[1], 30);
    m.update(dt, { pos: this.pos, vel: this.vel, yaw: this.yaw, pitch: this.down ? -.5 : this.pitch, aim: this.down ? _a.set(this.pos.x + Math.sin(this.yaw) * 30, this.pos.y - 12, this.pos.z + Math.cos(this.yaw) * 30) : this.aim, ground: !!(f & 1), boosting: !!(f & 2), dash: f & 4 ? 1 : 0, jet: !!(f & 8) });
    const e = this.en.value, c = this.center; for (const q of [0, 1]) { const on = f & (q ? 128 : 64) && this.arms[q] === 'flame' && !this.down; G.audio.loop('flame' + (q + 4 + this.id * 2), on, .2, 1); if (on) { const o = m.muzzle(q, _a), d = _b.subVectors(this.aim, o).normalize(); for (let i = G.fx.p.n(2); i > 0; i--) { const k = rand(62, 86); G.fx.p.add(T.FIRE, o.x, o.y, o.z, d.x * k + rand(-5, 5), d.y * k + rand(-3, 6), d.z * k + rand(-5, 5), rand(.38, .62), .5, rand(2.6, 4.4), 1, .9, .75, 1, 1.1, 8, 1, rand(-3, 3)); } } }
    if (f & 256) { const q = this.pods[0] === 'grapple' ? 0 : 1, o = m.nodeWorld('grapple' + q, 0, .72, 1.6, _a); G.fx.s.add(o.x, o.y, o.z, this.gp.x, this.gp.y, this.gp.z, .16, .35, .36, .4, 2); G.fx.s.add(o.x, o.y, o.z, this.gp.x, this.gp.y, this.gp.z, .07, e.r * 2, e.g * 2, e.b * 2, 1); }
    for (let i = 0; i < this.nd; i++) { const a = G.time * 1.3 + i * 2.1; G.enemies.droneBody(_a.set(c.x + Math.cos(a) * 6, c.y + 4.5, c.z + Math.sin(a) * 6), a); }
    if (m.dmg > .3 && Math.random() < dt * 14 * m.dmg) G.fx.trail(c.x + rand(-1.4, 1.4), c.y + rand(0, 3), c.z + rand(-1.4, 1.4), 1.1, Math.random() < .4); if (this.down && Math.random() < dt * 12) G.fx.sparks(c.x + rand(-1, 1), c.y - 1, c.z + rand(-1, 1), 0, 1, 0, 5, 20);
  }
}
export class Coop {
  constructor(tex) {
    this.tex = tex; this.on = false; this.link = null; this.inv = null; this.mates = []; this.id = 0; this.out = []; this.inq = []; this.host = false; this.cap = 0; this.seq = 0; this.acc = 0; this.dmg = new Map(); this.pulls = new Map(); this.ready = null; this.rv = 0; this.rt = -1; this.pings = []; this.ts = [0, 0, 0, 0]; this.aura = [0, 0]; this.last = {}; const on = (i, f) => $(i).addEventListener('click', f);
    on('b-coop', () => this.lobby()); on('c-host', () => this.open()); on('c-join', () => this.enter()); on('c-copy', () => this.copy()); on('c-bot', () => this.addBot()); on('c-go', () => this.pledge('go')); on('c-back', () => { this.leave(); G.ui.menu(!G.player.dead); }); on('w-quit', () => { this.leave(); G.ui.menu(); }); $('c-code').addEventListener('input', e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); }); $('b-coop').hidden = !coopReady();
    const inv = () => { const h = /[#&]join=([A-Za-z0-9]{6})\b/.exec(location.hash); if (h) { this.invited = h[1].toUpperCase(); history.replaceState(null, '', location.pathname + location.search); } return !!h; }; inv(); addEventListener('hashchange', () => { if (inv() && G.state === 'menu' && !this.on) this.lobby(); });
    // a hidden tab gets no animation frames, which would freeze everybody else's game: a worker keeps the simulation ticking
    try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),33)'], { type: 'text/javascript' }))); let l = 0; w.onmessage = () => { const t = performance.now(), d = t - l; l = t; if (document.hidden && this.linked && (!this.host || this.people.length) && !G.hold) this.beat(clamp(d / 1000, .001, .06)); }; } catch { }
  }
  // in a crew: hosting one, or connected to one
  get linked() { return this.on && (this.host || !!this.link?.up); }
  get people() { return this.mates.filter(s => !s.bot); }
  get allies() { return this.mates.map(s => s.ally); }
  get peerIn() { return this.people.every(s => s.in); }
  seat(id) { return this.mates.find(s => s.id === id); }
  who(id) { return id === this.id ? G.me : this.seat(id)?.ally; }
  idOf(p) { return p === G.me || !p ? this.id : p.id; }
  // how much bigger the fight gets: h for every extra person, b for every bot
  extra(h, b) { let k = 0; for (const s of this.mates) k += s.bot ? b : h; return k; }
  // ---- lobby ----
  view(k, msg = '') { for (const v of ['idle', 'room']) $('c-' + v).hidden = v !== k; $('c-msg').textContent = msg; this.vw = k; if (G.ui.cur !== 'coop') G.ui.show('coop'); }
  lobby() { if (this.linked) { this.room(); return; } this.view('idle'); if (this.invited) { $('c-code').value = this.invited; this.invited = null; $('c-msg').textContent = 'Your friend is waiting. Press Join to connect.'; $('c-join').focus(); } }
  why(e) { return { offline: 'Could not reach the matchmaking service. Check your connection and try again.', quota: 'Matchmaking is full up for today. Try again tomorrow.', refused: 'The matchmaking service turned this down. Try again in a moment.', noroom: 'No game with that code. It may have started already, or the code may be old.', full: 'That game has no free seat.', expired: 'That code has expired. Host again for a new one.', blocked: 'The two networks would not connect to each other. Try a different network, or turn off a VPN.' }[e.why] || 'Something went wrong. Try again.'; }
  hear(l, s) { const o = s || this; l.onmsg = t => { if (l.dead) return; o.heard = performance.now(); if (t.length > 262144) return; try { const m = JSON.parse(t), id = s ? s.id : 0; if (m[0] === 'p' || m[0] === 'e') this.inq.push([id, m]); else for (const x of m) this.inq.push([id, x]); } catch { } }; }
  profile(id, s) { return [id, s.name, s.frame, s.paint, s.arms, s.pods, s.bot ? 1 : 0]; }
  mine() { const s = G.settings; return { name: s.callsign || '', frame: s.frame, paint: s.paint, arms: FRAMES[s.frame].arms, pods: FRAMES[s.frame].pods }; }
  // Fills in a seat from what the other side says about itself. Nothing here is trusted.
  fill(s, r) {
    const [, name, frame, paint, arms, pods, bot] = r, A = s.ally = s.ally || new Ally(this.tex, s.id); s.bot = !!bot; s.name = String(name || '').replace(/[^A-Za-z0-9 _.-]/g, '').slice(0, 16) || 'Pilot ' + (s.id + 1); s.frame = own(FRAMES, frame) ? frame : 'vanguard'; s.paint = own(PAINTS, paint) ? paint : 'foundry'; if (Array.isArray(arms) && Array.isArray(pods)) { A.arms = arms.filter(w => ARMW.includes(w)).slice(0, 2); A.pods = pods.filter(w => SHW.includes(w)).slice(0, 2); while (A.arms.length < 2) A.arms.push('vulcan'); while (A.pods.length < 2) A.pods.push('rocket'); } A.name = s.name; return s;
  }
  async open() { G.audio.resume(); this.leave(); this.on = this.host = true; this.id = 0; this.code = null; this.note = ''; this.room(); this.invite(); }
  // One waiting link at a time; whoever takes it gets a seat, and the next link goes up under the same code.
  async invite() {
    if (this.inv || !this.on || !this.host || G.net || this.mates.length > 2) return; const l = this.inv = new Link(), gone = () => this.inv !== l || !this.on; l.onup = () => { if (gone()) { l.close(); return; } this.inv = null; this.seated(l); };
    try { await l.host(c => { if (gone()) return; this.code = c; this.note = ''; this.room(true); }, this.code); } catch (e) { if (gone()) return; this.inv = null; l.close(); if (e.why === 'expired' || e.why === 'blocked') { this.again = (this.again || 0) + 1; if (this.again < 12) { this.invite(); return; } } this.note = this.why(e) + ' You can still play with bots.'; this.code = null; this.room(true); }
  }
  uninvite() { const l = this.inv; this.inv = null; l?.close(); }
  free() { for (let i = 1; i < 4; i++) if (!this.seat(i)) return i; return 0; }
  seated(l) {
    const id = this.free(); if (!id) { l.close(); return; } const s = { id, link: l, out: [], ready: null, in: false, heard: performance.now(), name: '' }; this.wait = this.wait || []; this.wait.push(s); this.hear(l, s); l.ondown = () => this.lost(s); this.mates.push(this.fill(s, [id])); this.mates.sort((a, b) => a.id - b.id); s.out.push(['hi', VER]); this.flush();
  }
  addBot() { const id = this.free(); if (!id || !this.host) return; const used = [G.settings.frame, ...this.mates.map(s => s.frame)], f = Object.keys(FRAMES).find(k => !used.includes(k)) || pick(Object.keys(FRAMES)), P = Object.keys(PAINTS); this.mates.push(this.fill({ id, ready: null, in: true }, [id, NAMES.find(n => !this.mates.some(s => s.name === n)), f, P[(id * 2) % P.length], FRAMES[f].arms, FRAMES[f].pods, 1])); this.mates.sort((a, b) => a.id - b.id); if (this.mates.length > 2) this.uninvite(); G.audio.play('odReady', .4); this.roster(); this.room(true); }
  kick(s) { if (!this.host) return; if (s.bot) { this.mates.splice(this.mates.indexOf(s), 1); this.gone(s); this.roster(); this.room(true); this.invite(); } }
  swapBot(s) { const F = Object.keys(FRAMES), f = F[(F.indexOf(s.frame) + 1) % F.length]; this.fill(s, [s.id, s.name, f, s.paint, FRAMES[f].arms, FRAMES[f].pods, 1]); this.roster(); this.room(true); }
  // Host to every guest: who is sitting where.
  roster() { if (!this.host) return; for (const s of this.people) s.out.push(['ros', s.id, [this.profile(0, this.mine()), ...this.mates.map(t => this.profile(t.id, { ...t, arms: t.ally.arms, pods: t.ally.pods }))], diff()]); this.flush(); }
  async enter() {
    const c = $('c-code').value.trim().toUpperCase(); if (!CODE.test(c)) { $('c-msg').textContent = 'Codes are 6 letters and numbers, and never use I, O, 0 or 1.'; return; } G.audio.resume(); this.leave(); $('c-join').disabled = true; $('c-msg').textContent = 'Connecting'; const run = this.run = {};
    // the host needs a few seconds between two arrivals before the code works again
    for (let i = 0; ; i++) { const l = this.link = new Link(); this.hear(l); l.onup = () => { if (this.link !== l) return; this.on = true; this.host = false; this.heard = performance.now(); this.hello(); }; l.ondown = () => { if (this.link === l) this.lost(); }; try { await l.join(c); break; } catch (e) { if (this.link !== l || this.run !== run) break; l.ondown = null; l.close(); this.link = null; if (['noroom', 'full'].includes(e.why) && i < 4) { await new Promise(r => setTimeout(r, 2500)); if (this.run !== run) break; continue; } this.drop(); this.view('idle', this.why(e)); break; } } $('c-join').disabled = false;
  }
  url() { return (/^https?:$/.test(location.protocol) ? location.origin + location.pathname : 'https://hollowpvp.github.io/overdrive/') + '#join=' + this.code; }
  async copy() { let ok = false; try { await navigator.clipboard.writeText(this.url()); ok = true; } catch { } $('c-copy').textContent = ok ? 'Copied. Send it to your friends' : 'Copying is blocked. Read out the code'; }
  hello() { if (this.host) { this.roster(); return; } this.emit(['hi', VER, ...this.profile(0, this.mine()).slice(1, 6)]); this.flush(); }
  room(keep) {
    if (keep && (G.ui.cur !== 'coop' || this.vw !== 'room')) return; const box = $('c-pilots'), me = this.mine(), el = (t, x, c) => { const d = document.createElement(t); if (x) d.textContent = x; if (c) d.className = c; return d; }; if (!keep) this.view('room'); box.textContent = '';
    const row = (n, f, rdy, s) => { const d = el('div'), a = el('span', n), m = el(this.host && s?.bot ? 'button' : 'b', FRAMES[f].name); if (rdy) a.append(el('em', 'Ready')); if (s?.bot) a.append(el('em', 'Bot')); d.append(a, m); if (this.host && s?.bot) { m.title = 'Change this bot\'s mech'; m.onclick = () => this.swapBot(s); const x = el('button', 'Remove', 'rm'); x.setAttribute('aria-label', 'Remove ' + n); x.onclick = () => this.kick(s); d.append(x); } box.append(d); };
    const all = [[this.id, (me.name || 'You') + (me.name ? ' (you)' : ''), me.frame, this.ready === 'go'], ...this.mates.map(s => [s.id, s.name, s.frame, s.ready === 'go', s])].sort((a, b) => a[0] - b[0]); for (const [, ...r] of all) row(...r); for (let i = all.length; i < 4; i++) box.append(el('div', 'Open seat', 'open'));
    const full = this.mates.length > 2; $('c-inv').hidden = !this.host || full; $('c-bot').hidden = !this.host || full; $('c-show').textContent = this.code || '······'; $('c-copy').disabled = !this.code; if (!keep) $('c-copy').textContent = 'Copy invite link'; $('c-note').textContent = this.note || (this.code ? 'Send friends the link, or read them this code. Keep this page open.' : 'Getting a code');
    const d = this.host ? diff() : this.df; $('c-info').textContent = `${['Recruit', 'Standard', 'Nightmare'][d] || 'Standard'} difficulty${this.host && chosen() ? ', danger ' + chosen() : ''}. ${this.host ? 'Your setting is used.' : 'The host picks this.'}`; this.label(); if (!keep) this.invite();
  }
  // back from choosing a mech: tell the others
  picked() { if (!this.linked) { this.lobby(); return; } this.hello(); this.room(); }
  label() { const w = this.ready === 'go', L = this.people.filter(s => s.ready !== 'go'), n = L.length === 1 ? L[0].name : 'the others', none = !this.mates.length; $('c-go').textContent = none ? 'Add a bot or wait for a friend' : w && L.length ? 'Waiting for ' + n : L.length ? 'Ready' : 'Deploy'; $('c-go').disabled = w || none; $('c-mech').disabled = w; const re = $('o-re'); re.innerHTML = this.linked ? '' : 'Redeploy <kbd>R</kbd>'; if (this.linked) re.textContent = w ? $('c-go').textContent : 'Play again'; re.disabled = w && this.linked; }
  // everybody must say yes before a run starts, or before leaving the upgrade screen; the host counts
  pledge(k) { if (this.ready === k || k === 'go' && !this.mates.length) return; this.ready = k; this.emit(['rdy', k]); if (k === 'go') G.input.lock(); this.label(); if (G.ui.cur === 'coop') this.room(true); this.check(); }
  check() {
    const k = this.ready; if (!this.host || k === null || !this.people.every(s => s.ready === k)) return; if (k === 'go') { this.clearReady(); this.launch(); } else if (G.state === 'upgrade' && G.ui.cur === 'cowait') { this.clearReady(); if (G.game.wave % 5) { this.emit(['res']); this.flush(); G.ui.resume(); } else { this.leap('hop'); G.ui.resume(); this.leapt(); } }
  }
  clearReady() { this.ready = null; for (const s of this.mates) s.ready = null; }
  // every machine travels to the next battlefield; the fight starts once all have arrived
  leap(k) { const L = this.lp = [offer(), Math.random() * 233280 | 0, G.sunder.aim()]; this.emit([k, ...L]); this.flush(); }
  leapt() { G.sunder.start(...this.lp); }
  launch() { this.uninvite(); G.ui.travel(); const s = G.settings, o = { arena: s.arena, dl: chosen(), diff: diff(), wave: G.startWave || 1 }; this.roster(); this.emit(['start', o]); this.flush(); this.begin(o); }
  spot(id) { return [-8, 8, -24, 24][id] ?? 0; }
  async begin(o) {
    this.loading = true; this.dl = clamp(o.dl | 0, 0, 10); this.diff = [0, 1, 2].includes(o.diff) ? o.diff : 1; for (const s of this.people) s.in = false; G.audio.resume(); G.input.free = false; if (!G.bot) G.input.lock(); if (own(THEMES, o.arena) && G.world.kind !== o.arena) await G.ui.arena(o.arena); if (!this.linked) { this.loading = false; return; }
    G.net = this; this.x = this.spot(this.id); this.rv = 0; this.rt = -1; this.wipe = 0; this.dmg.clear(); this.pulls.clear(); this.left = 0; this.pings = []; this.ts = [0, 0, 0, 0]; this.last = {}; this.fuT = 0;
    for (const s of this.mates) { const a = s.ally, m = a.mech; a.reset(this.spot(s.id)); a.ts = [0, 0, 0, 0]; m.rig.root.visible = true; m.setPaint(s.paint); m.setFrame(s.frame); m.setWeapons([...a.arms], [...a.pods]); a.brain = null; }
    if (this.host) this.tap(); G.ui.launch(clamp(num(o.wave) | 0, 1, 199)); if (this.host) { for (const s of this.mates) if (s.bot) this.wake(s); this.emitProps(); } this.loading = false; this.emit(['in']);
  }
  wake(s) { const a = s.ally; a.seen = true; a.nv = a.nv || new THREE.Vector3(); a.na = a.na || new THREE.Vector3(); a.brain = new Brain(a); }
  // ---- link lifetime ----
  gone(s) { const a = s.ally; if (a) a.mech.rig.root.visible = true; for (const q of [0, 1]) G.audio.stopLoop('flame' + (4 + q + s.id * 2)); }
  drop() { this.uninvite(); this.run = null; for (const s of this.mates) { if (s.link) { s.link.ondown = null; s.link.close(); } this.gone(s); } this.mates = []; const l = this.link; this.link = null; if (l) { l.ondown = null; l.close(); } this.on = this.host = false; this.id = 0; this.code = null; this.again = 0; this.out = []; this.inq = []; this.ready = null; this.label(); }
  leave() { if (this.linked) { this.emit(['bye']); this.flush(); const L = [this.link, ...this.mates.map(s => s.link)].filter(Boolean); this.link = null; for (const s of this.mates) s.link = null; for (const l of L) { l.ondown = null; l.onmsg = null; } setTimeout(() => { for (const l of L) l.close(); }, 250); } this.end(); this.drop(); }
  end() { if (!G.net) return; G.net = null; this.untap(); this.cap = 0; for (const s of this.mates) { this.gone(s); s.ally.brain = null; } }
  // Somebody's link went down. On the host a bot takes over their machine. A guest who loses the host fights on alone,
  // and takes over the enemies already on the field.
  lost(s, bye) {
    if (s) {
      if (!this.mates.includes(s)) return; const n = s.name; if (s.link) { s.link.ondown = null; s.link.close(); s.link = null; } this.out = [];
      if (G.net) { this.fill(s, [s.id, n, s.frame, s.paint, s.ally.arms, s.ally.pods, 1]); s.in = true; const a = s.ally, hp = a.hp, d = a.dead; this.wake(s); a.brain.hp *= d ? 0 : clamp(hp, .3, 1); G.hud.toast(bye ? n.toUpperCase() + ' LEFT' : 'LOST CONTACT WITH ' + n.toUpperCase(), 'A BOT HAS TAKEN OVER THEIR MACHINE', 'warn'); this.roster(); }
      else { this.mates.splice(this.mates.indexOf(s), 1); this.gone(s); this.roster(); this.room(true); if (G.ui.cur === 'coop') { $('c-msg').textContent = bye ? n + ' left.' : 'The connection to ' + n + ' was lost.'; this.invite(); } } this.label(); this.check(); return;
    }
    if (!this.link) return; const run = G.net, name = this.seat(0)?.name || 'The host'; if (run) this.end(); this.drop(); if (!run) { if (G.ui.cur === 'coop') this.view('idle', bye ? name + ' closed the game.' : 'The connection to the host was lost.'); return; }
    G.ui.coopMenus(); const P = G.player, g = G.game; for (const e of G.enemies.list) { if (e.dying) continue; e.st = 'move'; e.act = null; e.aT = 1; e.wp = null; e.ln = null; e.tgt = null; e.strikes = e.strikes || []; e.B?.resume?.(e); if (e.type === 'interceptor') { e.wp = e.p.clone(); e.st = 'in'; } } for (const q of G.enemies.queue) q.net = false; g.pending = []; if (g.phase !== 'clear') { g.phase = G.enemies.alive || g.endless ? 'fight' : 'wait'; g.pt = 2; } g.spT = 0; g.grp = 0;
    if (G.state === 'upgrade' && G.ui.cur === 'cowait' && !this.loading) G.ui.onward(); if (P.dead && !g.over_) { P.down = false; P.die(); } else if (!g.over_) G.hud.toast(bye ? 'THE HOST LEFT' : 'LOST CONTACT', 'YOU ARE ON YOUR OWN', 'warn');
  }
  // The host talks to everybody; a guest only to the host, who passes on what the rest should see.
  emit(m) { if (!this.linked) return; if (this.host) { for (const s of this.mates) if (s.link) s.out.push(m); } else this.out.push(m); }
  to(id, m) { const s = this.seat(id); if (this.host) { if (s?.link) s.out.push(m); } else this.out.push(m); }
  relay(from, m) { for (const s of this.mates) if (s.link && s.id !== from) s.out.push(['@', from, m]); }
  // what a bot does: shown here, and passed on
  say(id, m) { this.relay(id, m); const s = this.seat(id); if (s) this.handle(s, m); }
  handle(s, m) { if (!own(ON, m[0]) || !G.net && !LOBBY.has(m[0])) return; try { ON[m[0]](this, m, s); } catch (e) { console.warn('co-op event', m[0], e); } }
  flush() {
    if (!this.linked) return; if (this.host) { this.dmg.clear(); this.pulls.clear(); for (const s of this.mates) if (s.link?.up && s.out.length) { s.link.send(s.out); s.out = []; } return; }
    for (const [k, a] of this.dmg) this.out.push(['d', ...k.split('|').map(Number), ...a.map(r2)]); this.dmg.clear(); for (const [id, v] of this.pulls) this.out.push(['g', id, ...v.map(r2)]); this.pulls.clear(); if (this.out.length) { this.link.send(this.out); this.out = []; }
  }
  // Main-loop entry, every frame in every state: read, then (after the simulation) write.
  read() {
    if (!this.on) return; const q = this.inq;
    while (q.length && !this.loading) {
      const [id, m] = q.shift(); if (!Array.isArray(m)) continue; const k = m[0], s = this.seat(id);
      if (k === 'p') { const from = this.host ? id : m[1]; if (G.net) this.seat(from)?.ally?.state(m); if (this.host) { m[1] = id; const t = JSON.stringify(m); for (const o of this.mates) if (o.link && o.id !== id) o.link.fast(t); } continue; }
      if (k === 'e') { if (G.net && !this.host) this.snap(m); continue; } if (this.host && !s) continue;
      if (k === '@') { if (!this.host && Array.isArray(m[2]) && PASS.has(m[2][0])) { const t = this.seat(m[1]); if (t) this.handle(t, m[2]); } continue; }
      if (s || k === 'hi' || k === 'ros') { if (this.host && PASS.has(k)) this.relay(id, m); this.handle(s, m); } if (!this.on) return;
    }
    const t = performance.now(), old = o => t - o.heard > 15000; if (this.host) { this.lag = null; for (const s of [...this.mates]) if (s.link) { if (old(s)) s.link.down(); else if (t - s.heard > 2500) this.lag = s.name; } } else if (this.linked) { if (old(this)) this.link.down(); else this.lag = t - this.heard > 2500 ? this.seat(0)?.name || 'the host' : null; }
  }
  write(raw) {
    if (!this.linked || this.loading) return; this.acc += raw; if (this.acc >= 1 / 31) { this.acc = Math.min(this.acc - 1 / 31, .03); const L = this.host ? this.mates.map(s => s.link).filter(Boolean) : [this.link]; if (G.net) { if (L.length) { const a = [JSON.stringify(this.me())]; if (this.host) { for (const s of this.mates) if (s.ally.brain) a.push(JSON.stringify(s.ally.pack(++this.seq))); a.push(JSON.stringify(this.world())); } for (const l of L) for (const t of a) l.fast(t); } } else if ((this.hb = (this.hb || 0) + 1) % 30 === 0) this.emit(['hb']); } this.flush();
  }
  me() { const P = G.player, C = G.combat, S = G.S, fire = q => { const w = P.arms[q], s = C.arm[q][w]; return w === 'flame' ? this.trig?.[q] && s.ammo > 0 && s.rl <= 0 : w === 'vulcan' && s.spin > .3; }, f = (P.ground ? 1 : 0) | (P.boosting ? 2 : 0) | (P.dashT > 0 ? 4 : 0) | (P.jetOn ? 8 : 0) | (P.odT > 0 ? 16 : 0) | (P.dead ? 32 : 0) | (!P.dead && fire(0) ? 64 : 0) | (!P.dead && fire(1) ? 128 : 0) | (P.grap ? 256 : 0); const m = ['p', this.id, ++this.seq, ...[P.pos.x, P.pos.y, P.pos.z, P.vel.x, P.vel.y, P.vel.z, P.yaw, P.pitch, P.aim.x, P.aim.y, P.aim.z].map(r2), f, r2(P.hp / S.hp), r2(P.armor / S.armor), ARMW.indexOf(P.arms[0]), ARMW.indexOf(P.arms[1]), SHW.indexOf(P.pods[0]), SHW.indexOf(P.pods[1]), r2(this.rv), S.drones, this.rt]; if (P.grap) m.push(r2(P.grap.p.x), r2(P.grap.p.y), r2(P.grap.p.z)); return m; }
  // ---- host: snapshots and capture ----
  world() {
    const l = [], n0 = G.enemies.list.length, many = n0 > 60 ? 3 : n0 > 26 ? 2 : 1, odd = this.hf = ((this.hf || 0) + 1) % many; for (const e of G.enemies.list) { if (e.dying || e.dead || !e.boss && e.id % many !== odd) continue; // a crowd is sent a part at a time
      const n = e.n, x = [r2(e.pitch || 0), r2(e.roll || 0)]; if (e.type === 'siege') x.push(r2(e.turY ?? e.yaw), r2(e.stomp || 0)); else if (e.type === 'boss') x.push(r2(e.lift || 0), r2(e.rx || 0), r2(e.lift2 || 0), e.phase, r2(n.head.rotation.y), r2(n.head.rotation.x), r2(n.gun0.rotation.y), r2(n.gun0.rotation.x), r2(n.gun1.rotation.y), r2(n.gun1.rotation.x), r2(e.spinV)); else if (e.type === 'vesper') x.push(r2(e.wg), r2(Math.max(0, e.down)), e.phase, e.act === 'strafe' ? 1 : 0); else if (e.own) x.push(e.phase, Math.max(0, e.B.acts.indexOf(e.act || '')), r2(Math.max(0, e.down)), e.spheres.find(s => CORES.includes(s.name)).m, ...e.B.snap(e).map(r2)); l.push([e.id, r2(e.p.x), r2(e.p.y), r2(e.p.z), r2(e.yaw), r2(e.vel.x), r2(e.vel.y), r2(e.vel.z), Math.round(e.hp / e.max * 1e3) / 1e3, e.sh > 0 ? r2(e.sh / e.shM) : 0, Math.max(0, ST.indexOf(e.st)), r2(e.sT || 0), r2(e.glow), this.idOf(e.tgt), x, e.ln?.length ? e.ln.map(q => q.map(r2)) : 0, r2(e.pz || 0)]); }
    return ['e', ++this.seq, G.enemies.alive + G.game.pending.length, G.game.score, l];
  }
  pilots() { const o = []; if (!G.me.dead) o.push(G.me); for (const a of this.allies) if (!a.dead && a.seen) o.push(a); return o; }
  target(e, dt) { const L = this.pilots(); if (!L.length) return null; e.tT = (e.tT || 0) - dt; if (!L.includes(e.tgt) || (e.tT <= 0 && !(e.boss && e.act) && e.st !== 'wind' && e.st !== 'fire')) { e.tT = rand(2.5, 5); let b = 1e9; for (const p of L) { const d = p.center.distanceTo(e.p) * rand(.65, 1.35); if (d < b) { b = d; e.tgt = p; } } } return e.tgt; }
  capture(f, e) { const c = this.cap, o = this.capE; this.cap = 1; this.capE = e; if (e) e.ln = []; try { return f(); } finally { this.cap = c; this.capE = o; } }
  mute(f) { const c = this.cap; this.cap = 0; try { return f(); } finally { this.cap = c; } }
  // While hosting, anything the enemy code draws, says or plays inside capture() is repeated on the partner's side.
  tap() {
    if (this.taps) return; this.taps = []; const put = (o, k, w) => { this.taps.push([o, k]); o[k] = w; }; for (const id in FXT) { const [o, k, ok] = FXT[id](), f = o[k].bind(o); put(o, k, (...a) => { if (!this.cap || (ok && !ok(a))) return f(...a); this.emit(['f', id, ...a.map(r2)]); return this.mute(() => f(...a)); }); }
    const s = G.fx.s, f = s.add; put(s, 'add', (a, b, c, d, e, g, w, r, h, i, t) => { if (this.cap && this.capE && this.capE.ln.length < 6) this.capE.ln.push([a, b, c, d, e, g, w, r, h, i, t || 0]); f.call(s, a, b, c, d, e, g, w, r, h, i, t); });
  }
  untap() { for (const [o, k] of this.taps || []) delete o[k]; this.taps = null; }
  spawned(e, o) { this.emit(['sp', e.id, e.type, r2(e.p.x), r2(e.p.y), r2(e.p.z), r2(e.yaw), o.elite || 0, o.tier || 0, Math.round(e.max)]); }
  shot(o, who) { const k = o.k; this.emit(['s', k, r2(o.p), r2(o.v), r2(o.dmg), r2(o.r ?? .2), o.blast ?? 0, o.g ?? 0, r2(o.life ?? 2), o.turn ?? 0, o.acc ?? 0, o.max ?? 0, this.idOf(who), k === 'orb' && o.c[0] === 9 ? 0 : o.c]); }
  emitProps() { this.emit(['props', G.world.props.filter(p => p.alive && !p.fix).map(p => [p.id, p.k, r2(p.x), r2(p.z), r2(p.seed)])]); }
  // ---- both: what this pilot does ----
  fired(o) { if (o.w === 'shot' || !own(GUN, o.w)) return; this.emit(['a', o.w, r2(o.p), r2(o.v), o.tgt?.id ?? 0, G.player.odT > 0 ? 1 : 0]); }
  dealt(e, d, o, pz = 0) { const k = e.id + '|' + (o.comp ?? -1), a = this.dmg.get(k); if (a) { a[0] += d; if ((o.knock || 0) > a[1]) { a[1] = o.knock; a[2] = o.dx || 0; a[3] = o.dy || 0; a[4] = o.dz || 0; } a[5] = a[5] || (o.crit ? 1 : 0); if (o.cut) { a[6] = o.cut.x; a[7] = o.cut.y; a[8] = o.cut.z; } if (o.burnt) a[9] = 1; a[10] += pz; } else this.dmg.set(k, [d, o.knock || 0, o.dx || 0, o.dy || 0, o.dz || 0, o.crit ? 1 : 0, o.cut?.x || 0, o.cut?.y || 0, o.cut?.z || 0, o.burnt ? 1 : 0, pz]); }
  // ---- guest: puppets ----
  snap(m) {
    if (!(m[1] > (this.eseq ?? -1)) || !Array.isArray(m[4])) return; this.eseq = m[1]; this.sn = G.time; this.left = num(m[2]) | 0; G.game.score = num(m[3]); for (const r of m[4]) { const e = G.enemies.list.find(q => q.id === r[0]); if (!e || e.dying || e.cut) continue; const x = r[14]; e.tp.set(num(r[1]), num(r[2]), num(r[3])); e.ty = num(r[4]); e.vel.set(num(r[5]), num(r[6]), num(r[7])); e.hp = Math.max(1, num(r[8]) * e.max); if (e.shM) e.sh = num(r[9]) * e.shM; e.st = ST[r[10]] || 'move'; e.sT = num(r[11]); e.glow = Math.max(e.glow, num(r[12])); e.tgt = this.who(r[13]) || G.me; e.x = Array.isArray(x) ? x.map(num) : [0, 0]; e.tl = Array.isArray(r[15]) ? r[15] : null; e.age = 0; e.pz = num(r[16]); e.pzT = 5;
      if (e.type === 'boss' && e.x[5] > e.phase) { for (let p = e.phase + 1; p <= Math.min(3, e.x[5]); p++) { e.phase = p; breach(e, p); } } else if (e.type === 'vesper') { if (e.x[4] > e.phase) { e.phase = Math.min(3, e.x[4]); G.game.dropSalvage(e.c.x, e.c.y, e.c.z, 14, true); } e.down = e.x[3]; e.wg = e.x[2]; e.act = e.x[5] ? 'strafe' : null; e.core.m = e.down > 0 ? 2.8 : 2; } else if (e.own) { const p = Math.min(e.B.bars || 3, e.x[2]); if (p > e.phase) { e.phase = p; G.game.dropSalvage(e.c.x, Math.max(3, e.c.y), e.c.z, 14, true); } e.act = e.B.acts[e.x[3]] || null; e.down = e.x[4]; for (const s of e.spheres) if (CORES.includes(s.name)) s.m = e.x[5]; } }
  }
  puppet(e, dt) {
    e.age += dt; if (e.age > 2.5 && G.time - this.sn < .3) { G.enemies.list.splice(G.enemies.list.indexOf(e), 1); e.dead = true; return; } if (e.age < .35) e.tp.addScaledVector(e.vel, dt); if (e.p.distanceTo(e.tp) > 45) e.p.copy(e.tp); else e.p.lerp(e.tp, 1 - Math.exp(-15 * dt)); e.yaw = dampAngle(e.yaw, e.ty, 16, dt); e.sT -= dt; const x = e.x; if (!x) return; e.pitch = damp(e.pitch, x[0], 14, dt); if (e.type === 'vesper' || e.type === 'interceptor') e.roll = dampAngle(e.roll || 0, x[1], 16, dt);
    if (e.own) e.B.pup(e, x.slice(6), dt); else if (e.type === 'siege') { e.turY = dampAngle(e.turY ?? e.yaw, x[2], 14, dt); e.stomp = x[3]; } else if (e.type === 'boss') { const n = e.n, k = (o, a, v) => { o.rotation[a] = damp(o.rotation[a], v, 14, dt); }; e.lift = damp(e.lift || 0, x[2], 16, dt); e.rx = x[3]; e.lift2 = damp(e.lift2 || 0, x[4], 16, dt); k(n.head, 'y', x[6]); k(n.head, 'x', x[7]); k(n.gun0, 'y', x[8]); k(n.gun0, 'x', x[9]); k(n.gun1, 'y', x[10]); k(n.gun1, 'x', x[11]); for (const q of [0, 1]) n['brl' + q].rotation.z += num(x[12]) * dt; n.core.rotation.z += dt * e.phase * 1.4; n.core.scale.setScalar(e.phase === 1 ? .8 : 1 + .07 * Math.sin(e.t * (e.phase === 3 ? 22 : 9))); }
    if (e.tl) { if (e.ln?.length === e.tl.length) { const k = 1 - Math.exp(-24 * dt); for (let i = 0; i < e.ln.length; i++) for (let j = 0; j < 11; j++) e.ln[i][j] = j > 9 ? e.tl[i][j] : e.ln[i][j] + (num(e.tl[i][j]) - e.ln[i][j]) * k; } else e.ln = e.tl.map(l => l.slice(0, 11).map(num)); for (const l of e.ln) G.fx.s.add(...l); } else e.ln = null;
  }
  // ---- everybody: revive, wipe, teamwork, markers ----
  fallen(a) { let b = null, bd = 170; for (const p of [G.me, ...this.allies]) { if (p === a || !p.dead) continue; const id = this.idOf(p); if (this.mates.some(s => s.ally !== a && s.ally.rt === id && !s.ally.dead) || this.rt === id) continue; const d = p.pos.distanceTo(a.pos); if (d < bd) { bd = d; b = p; } } return b && { pos: b.pos, center: b.center, id: this.idOf(b) }; }
  leader(a) { let b = null, bd = 1e9; for (const p of [G.me, ...this.people.map(s => s.ally)]) { const d = p.pos.distanceTo(a.pos); if (!p.dead && d < bd) { bd = d; b = p; } } return b; }
  repaired(id, by) { const m = ['rev', id]; if (by === this.id) this.emit(m); else this.relay(by, m); this.up(id, by); }
  up(id, by) { const p = this.who(id); if (!p) return; if (p === G.me) { if (p.down) { p.rise(.45); G.hud.tick('REPAIRED BY ' + (this.seat(by)?.name || 'YOUR CREW').toUpperCase(), 2); } return; } p.down = p.dead = false; p.fl &= ~32; p.upT = .7; p.brain?.rise(.5); if (by === this.id) { G.audio.play('reloadDone', 1); G.hud.tick(p.name.toUpperCase() + ' REPAIRED', 2); } }
  near(p, i, r = 45) { let k = 0; for (const o of [G.me, ...this.allies]) if (o !== p && !o.dead && o.pos.distanceTo(p.pos) < r) k += (o === G.me ? this.ts : o.ts || [0, 0])[i] || 0; return k; }
  update(dt) {
    const P = G.me; for (const s of this.mates) { const a = s.ally; if (a.brain && !G.cine.on) { a.ts0 = this.near(a, 0); a.wd = this.near(a, 1); a.brain.think(dt); } a.update(dt); } if (G.game.over_) return; this.aura = [this.near(P, 0), this.near(P, 1)]; for (let i = this.pings.length - 1; i >= 0; i--) { const g = this.pings[i]; if ((g.t -= dt) <= 0 || g.e && (g.e.dead || g.e.dying)) this.pings.splice(i, 1); }
    let a = null, bd = 13; if (!P.dead) for (const o of this.allies) { const d = o.pos.distanceTo(P.pos); if (o.down && d < bd) { bd = d; a = o; } } this.rt = a ? a.id : -1;
    if (a) { this.rv = Math.min(1, this.rv + dt / (2.6 / (1 + .8 * (G.S.medic || 0)))); if (Math.random() < dt * 16) G.fx.bolt(P.center.x, P.center.y, P.center.z, a.center.x + rand(-2, 2), a.center.y + rand(-3, 2), a.center.z + rand(-2, 2), .8, 5, 1.6, .12, .12); if (this.rv >= 1) { this.rv = 0; this.repaired(a.id, this.id); if (G.S.medic) { P.hp = Math.min(G.S.hp, P.hp + G.S.hp * .2); } } } else this.rv = Math.max(0, this.rv - dt * .7);
    if (this.host && P.dead && this.allies.every(o => o.down)) { this.wipe += dt; if (this.wipe > .5) { this.emit(['over']); this.finish(); } } else this.wipe = 0;
  }
  finish() { const P = G.me; if (G.game.over_) return; for (const a of this.allies) { const c = a.center; G.fx.explode(c.x, c.y, c.z, 14); a.mech.rig.root.visible = false; } P.down = false; P.die(); }
  // Marks what you aim at for the whole crew. A marked enemy takes more damage from everyone.
  ping() { const P = G.me; if (this.pgT > G.time) return; this.pgT = G.time + .35; const e = P.aimE && !P.aimE.dead ? P.aimE : null, m = ['pg', e ? e.id : 0, r2(P.aim), G.S.mark || 0]; this.emit(m); this.marked(m, this.id); }
  marked(m, id) { const e = m[1] ? foe(m[1]) : null, p = V(m[2]).clone(), k = clamp(num(m[3]), 0, 4); this.pings = this.pings.filter(g => g.id !== id); if (e) { e.pingT = G.time + 8 + k * 2; e.pingK = .15 + .12 * k; e.flash = 1; } this.pings.push({ id, e, p, t: e ? 8 + k * 2 : 6, n: id === this.id ? '' : this.seat(id)?.name || '' }); G.audio.play('reloadDone', .5, e ? 1.5 : 1.15); for (const s of this.mates) if (s.ally.brain) { if (e) { s.ally.brain.e = e; s.ally.brain.tT = 4; } } }
  // Two ultimates inside four seconds set each other off.
  charged(id) { const t = G.time; this.last[id] = t; if (!this.host || t < (this.fuT || 0)) return; for (const k in this.last) if (+k !== id && t - this.last[k] < 4) { this.fuT = t + 12; const A = this.who(id), c = A.center; let b = null, bs = -1; for (const e of G.enemies.list) { if (e.dead || e.dying || e.hid || e.c.distanceTo(c) > 170) continue; let n = e.boss ? 14 : 0; G.enemies.within(e.c, 50, () => n++); if (n > bs) { bs = n; b = e; } } const p = b ? b.c : _a.copy(c).setZ(c.z + 40), m = ['fu', r2(p.clone())]; this.emit(m); this.fuse(m); return; } }
  fuse(m) {
    const p = V(m[1]).clone(), g = G.world.groundAt(p.x, p.z, p.y + 2), gy = Number.isFinite(g) ? g : 0; G.hud.toast('FUSION STRIKE', 'TWO ULTIMATES, ONE BLAST', 'sup'); G.audio.play('odReady', 1, .7); G.fx.p.add(T.RING, p.x, gy + 1, p.z, 0, 0, 0, 1, 90, 6, 4, 7, 9);
    G.sup.later.push([1, () => { if (!G.net) return; const V = G.ground, C = [3, 5, 8]; V.dome(p.x, gy + 4, p.z, 66, 1, [1.2, 2.2, 4.4]); V.ring(p.x, gy + .4, p.z, 4, 110, 9, 1.2, C); V.ring(p.x, gy + 6, p.z, 2, 70, 3, .8, [6, 4, 9]); for (let i = 0; i < 9; i++) { const a = i * .7, r = i * 5; G.sup.later.push([i * .05, () => G.fx.explode(p.x + Math.cos(a) * r, gy + 3, p.z + Math.sin(a) * r, 15)]); } G.gfx.shock(p, 190, .1, 1); G.gfx.flash(p.x, gy + 12, p.z, 1.2, 1.8, 3.4, 3000, 190, .6); G.fx.addShake(1.1); G.audio.play('boomL', 1, .7); if (!this.host) return; for (const e of [...G.enemies.list]) { const d = Math.hypot(e.c.x - p.x, e.c.z - p.z) - e.r; if (e.dead || e.dying || d > 66) continue; const k = 1 - .5 * clamp(d / 66, 0, 1); G.enemies.damage(e, (1400 + e.max * (e.boss ? .035 : .8)) * k, { net: true, by: this.id, aux: true, blast: true, x: e.c.x, y: e.c.y, z: e.c.z, knock: 55, dx: e.c.x - p.x, dy: 22, dz: e.c.z - p.z }); } let n = 0; for (const s of [...G.world.structs]) if (!s.down && Math.hypot(s.x - p.x, s.z - p.z) < 52 && ++n < 7) G.world.ruins.collapse(s, { x: (s.x - p.x) / 40, z: (s.z - p.z) / 40 }); }]);
  }
  hud(x, h) {
    const u = h.u, W = h.W, H = h.H; x.save(); x.textAlign = 'center'; x.globalAlpha = 1;
    const mark = (p, dy) => { const [px, py, v] = h.proj(_a.copy(p).setY(p.y + dy)); if (v && px > 40 && px < W - 40 && py > 40 && py < H - 40) return [px, py, true]; _a.applyMatrix4(G.cam.matrixWorldInverse); const t = Math.atan2(-_a.y * .6, _a.x); return [W / 2 + Math.cos(t) * Math.min(W * .43, H * .7), H / 2 + Math.sin(t) * H * .4, false]; };
    for (const a of this.allies) {
      const d = Math.round(a.pos.distanceTo(G.me.pos)), col = a.down ? '#ff5138' : TINT[a.id], [cx, cy] = mark(a.center, 6.5), w = (a.down ? 84 : 66) * u, label = a.down ? 'REPAIR ' + a.name.toUpperCase() : a.name; x.font = `700 ${(a.down ? 15 : 13) * u}px SC, sans-serif`;
      for (const [o, c] of [[1.5, '#000b'], [0, col]]) { x.fillStyle = c; x.fillText(`${label}  ${d}m`, cx + o, cy - 9 * u + o); } x.fillStyle = '#000a'; x.fillRect(cx - w / 2 - 1, cy - 1, w + 2, 5 * u + 2); x.fillStyle = col; x.fillRect(cx - w / 2, cy, w * clamp(a.down ? (this.rt === a.id ? this.rv : Math.max(0, ...this.allies.map(o => o.rt === a.id ? o.rv : 0))) : a.hp, 0, 1), 5 * u); if (!a.down && a.ar > 0) { x.fillStyle = '#c9cdd2'; x.fillRect(cx - w / 2, cy + 6 * u, w * clamp(a.ar, 0, 1), 2 * u); }
    }
    for (const g of this.pings) { const p = g.e ? g.e.c : g.p, [cx, cy] = mark(p, g.e ? g.e.r + 3 : 2), s = (11 + 3 * Math.sin(G.time * 9)) * u; x.strokeStyle = '#000c'; x.lineWidth = 6 * u; for (let i = 0; i < 2; i++) { x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx - s, cy - s * 1.3); x.lineTo(cx, cy - s * .8); x.lineTo(cx + s, cy - s * 1.3); x.closePath(); x.stroke(); x.strokeStyle = TINT[g.id]; x.lineWidth = 3 * u; } x.font = `700 ${14 * u}px SC, sans-serif`; x.fillStyle = TINT[g.id]; x.fillText((g.n ? g.n + '  ' : '') + Math.round(p.distanceTo(G.me.pos)) + 'm', cx, cy - s * 1.3 - 6 * u); }
    const big = (s, t, k) => { x.font = `800 ${44 * u}px SX, sans-serif`; x.fillStyle = '#000b'; x.fillText(s, W / 2 + 2, H * .66 + 2); x.fillStyle = '#f3efe7'; x.fillText(s, W / 2, H * .66); x.font = `700 ${18 * u}px SC, sans-serif`; x.fillText(t, W / 2, H * .66 + 26 * u); if (k > 0) { const b = 260 * u; x.fillStyle = '#000a'; x.fillRect(W / 2 - b / 2, H * .66 + 40 * u, b, 9 * u); x.fillStyle = '#6df59a'; x.fillRect(W / 2 - b / 2, H * .66 + 40 * u, b * clamp(k, 0, 1), 9 * u); } }, doc = this.allies.find(a => a.rt === this.id && a.rv > 0 && !a.dead);
    if (G.me.down) big('YOU ARE DOWN', doc ? doc.name + ' is repairing you' : 'Your crew can repair you. You also get back up when the ' + (G.game.endless ? 'threat level rises.' : 'wave ends.'), doc?.rv); else if (this.rt >= 0 && this.rv > 0) big('REPAIRING', 'Stay close', this.rv); if (this.lag) { x.fillStyle = '#ffde59'; x.font = `700 ${17 * u}px SC, sans-serif`; x.fillText('Connection trouble. Waiting for ' + this.lag, W / 2, H * .2); } x.restore();
  }
}
const FXT = {
  ex: () => [G.fx, 'explode'], bo: () => [G.fx, 'bolt'], mz: () => [G.fx, 'muzzle'], du: () => [G.fx, 'dust'], sh: () => [G.fx, 'addShake', a => a[0] > .05], de: () => [G.fx.d, 'add'], pa: () => [G.fx.p, 'add', a => a[0] === T.FLARE || a[0] === T.RING],
  at: () => [G.audio, 'at'], pl: () => [G.audio, 'play'], lo: () => [G.audio, 'loop'], sl: () => [G.audio, 'stopLoop'], to: () => [G.hud, 'toast'], ti: () => [G.hud, 'tick'], ph: () => [G.hud, 'phase'], sk: () => [G.gfx, 'shock'],
};
// what one pilot does that all the others should see: the host passes these on
const PASS = new Set(['pr', 'su', 'cut', 'br', 'oc', 'a', 'ln', 'sz', 'sg', 'r', 'sl', 'nv', 'sm', 'rdy', 'cs', 'pg', 'ts', 'rev', 'bn']);
const LOBBY = new Set(['hi', 'ros', 'rdy', 'start', 'bye', 'hb']), foe = id => G.enemies.list.find(e => e.id === id), hostOnly = f => (c, m, A) => { if (c.host) f(c, m, A); }, guestOnly = f => (c, m, A) => { if (!c.host) f(c, m, A); }, V = a => _a.set(num(a?.[0]), num(a?.[1]), num(a?.[2])), V2 = a => _b.set(num(a?.[0]), num(a?.[1]), num(a?.[2]));
const ON = {
  hi(c, m, s) {
    const old = 'One of you has an older version of the game. Everyone refresh the page and try again.'; if (m[1] !== VER) { if (c.host) { if (s) { s.link.send([['hi', VER]]); c.lost(s); c.view('room', old); } } else { c.leave(); c.view('idle', old); } return; }
    if (!c.host) return; const first = !s.met; s.met = true; c.fill(s, [s.id, ...m.slice(2, 7)]); if (first) { G.audio.play('odReady', .5); c.ready = null; } c.roster(); c.room(true); c.label(); c.invite();
  },
  ros(c, m) { if (c.host || !Array.isArray(m[2])) return; c.id = clamp(num(m[1]) | 0, 1, 3); c.df = [0, 1, 2].includes(m[3]) ? m[3] : 1; const L = []; for (const r of m[2]) { const id = r?.[0]; if (![0, 1, 2, 3].includes(id) || id === c.id) continue; const s = c.seat(id) || { id, ready: null, in: false }; if (s.frame && s.ally && G.net) { s.bot = !!r[6]; s.name = s.ally.name; } else c.fill(s, r); L.push(s); } for (const s of c.mates) if (!L.includes(s)) c.gone(s); c.mates = L; if (!G.net) { if (G.ui.cur === 'coop') { if (c.vw === 'room') c.room(true); else c.room(); } c.label(); } },
  hb() { }, bye(c, m, A) { c.lost(c.host ? A : undefined, true); },
  rdy(c, m, A) { A.ready = m[1]; c.label(); c.room(true); if (m[1] !== 'go' && G.ui.cur === 'upgrade') G.hud.tick(A.name + ' is ready', 1); if (G.ui.cur === 'cowait') G.ui.waiting(); c.check(); },
  res: guestOnly(c => { c.clearReady(); if (G.state === 'upgrade') G.ui.resume(); }),
  start: guestOnly((c, m) => { c.clearReady(); c.eseq = -1; for (const a of c.allies) a.seq = -1; c.begin(m[1] || {}); }),
  in(c, m, A) { A.in = true; },
  cain: guestOnly((c, m) => { if (m[1] === 'half') G.story.cain({ n0: num(m[2]) }, 'half'); }),
  sun: guestOnly((c, m) => { if (way(m) && G.game.endless) G.sunder.start(m[1], num(m[2]), m[3].map(num)); }),
  hop: guestOnly((c, m) => { if (way(m) && G.state === 'upgrade') { c.clearReady(); G.ui.resume(); G.sunder.start(m[1], num(m[2]), m[3].map(num)); } }),
  pit(c, m, A) { if (c.host && (m[1] === 0 || m[1] === 1)) { c.emit(['pv', A.id, m[1]]); G.sunder.vote(A.id, m[1], A.name); } },
  pv: guestOnly((c, m) => { if (m[1] !== c.id && (m[2] === 0 || m[2] === 1) && G.sunder.on) G.sunder.vote(num(m[1]), m[2], m[1] === 0 ? c.seat(0)?.name : c.seat(m[1])?.name); }),
  fall: guestOnly(() => { if (G.sunder.stage === 'quake') G.sunder.open(); G.sunder.drop(); }),
  go: guestOnly((c, m) => { if (m[1] === 0 || m[1] === 1) G.sunder.pickd = m[1]; }),
  br(c, m) { const s = G.world.structs.find(s => s.id === m[1]); if (s?.small) G.world.ruins.burst(s, { x: clamp(num(m[2]), -1, 1), z: clamp(num(m[3]), -1, 1) }, true); },
  // host to guest
  f: guestOnly((c, m) => { const [, id, ...a] = m; if (!own(FXT, id)) return; const [o, k] = FXT[id](); if (id === 'sk') a[0] = V(a[0]).clone(); if ((id === 'at' || id === 'pl' || id === 'lo') && typeof a[0] !== 'string') return; o[k](...a); }),
  sp: guestOnly((c, m) => { const [, id, ty, x, y, z, yaw, elite, tier, max] = m; if (!own(FOES, ty) || foe(id)) return; const e = G.enemies.spawn(ty, num(x), num(z), { y: num(y), elite: ['SHIELDED', 'OVERCLOCKED', 'VOLATILE'].includes(elite) ? elite : undefined, tier: num(tier) || undefined }); e.id = id; const k = num(max) / e.max || 1; e.max = e.hp = num(max) || e.max; if (e.shM) e.sh = e.shM = e.max * .6; if (e.comps) for (const q of e.comps) q.hp = q.max = q.max * k; e.p.set(num(x), num(y), num(z)); e.tp = e.p.clone(); e.yaw = e.ty = num(yaw); e.age = -1; e.tgt = G.me; e.pitch = e.pitch || 0; if (e.boss) G.game.endless ? G.cine.quick(e) : G.cine.start(e); if (e.F.fly && !e.boss) G.fx.plasmaBurst(e.p.x, e.p.y, e.p.z, 2.4, 1.6, .5, .3); }),
  cs(c, m, A) { G.cine.vote(A.id); },
  q: guestOnly((c, m) => { if (own(FOES, m[1])) { G.enemies.queueSpawn(m[1], num(m[2]), num(m[3]), { delay: num(m[4]) }); G.enemies.queue.at(-1).net = true; } }),
  k: guestOnly((c, m) => { const e = foe(m[1]); if (!e || e.dead) return; e.p.set(num(m[3]), num(m[4]), num(m[5])); G.enemies.kill(e, { net: m[2] !== c.id, cut: Array.isArray(m[6]) ? V(m[6]).clone().normalize() : undefined, w: m[7] === 1 ? 'rubble' : undefined, burnt: m[7] === 2 }); }),
  bd: guestOnly((c, m) => { const e = foe(m[1]); if (e && !e.dying) G.enemies.bossDeath(e); }),
  c: guestOnly((c, m) => { const e = foe(m[1]), q = e?.comps?.[m[2]]; if (q && !q.dead) G.enemies.breakComp(e, q); }),
  rs: guestOnly((c, m) => { const e = foe(m[1]); if (e?.type === 'seraph') reseal(e); }),
  clr: guestOnly(() => { G.enemies.flak = []; G.combat.pool.push(...G.combat.ep); G.combat.ep.length = 0; }),
  s: guestOnly((c, m) => { const [, k, p, v, dmg, r, blast, g, life, turn, acc, max, who, col] = m; if (!['orb', 'emissile', 'shell'].includes(k)) return; G.combat.shoot({ foe: true, k, p: V(p), v: V2(v), dmg: num(dmg), r: num(r), blast: num(blast), g: num(g), life: num(life), turn: num(turn), acc: num(acc), max: num(max), who: c.who(who) || G.me, c: Array.isArray(col) ? col.map(num) : OC }); if (k === 'orb') { G.fx.p.add(T.GLOW, _a.x, _a.y, _a.z, 0, 0, 0, .1, r * 4.5, r * 5, 6, 1.4, .4); G.audio.at('egun', _a.x, _a.y, _a.z, .4); } else if (k === 'emissile') { G.fx.muzzle(_a.x, _a.y, _a.z, 0, .8, 0, 1.2, 6, 1.6, .4); G.audio.at('missile', _a.x, _a.y, _a.z, .6); } }),
  w: guestOnly((c, m) => { const a = m.slice(1).map(num); G.enemies.shockwave(...a); }),
  fk: guestOnly((c, m) => { G.enemies.puff(...m.slice(1, 10).map(num)); }),
  b: guestOnly((c, m) => { const a = m.slice(1).map(num); G.combat.blast(a[0], a[1], a[2], a[3], a[4], { foe: true, local: true }); }),
  h: guestOnly((c, m) => { const a = m.slice(1).map(num); G.player.hurt(a[0], a[1], a[2], a[3]); }),
  v: guestOnly((c, m) => { const v = G.world.vents[m[1]]; if (v && v.s === 0) { v.s = 1; v.t = 1.25; } }),
  wave: guestOnly((c, m) => { G.game.called(num(m[1]) | 0, String(m[2]).slice(0, 40), m[3], m[4]); }),
  clear: guestOnly((c, m) => { G.game.wave = num(m[1]) | 0; G.game.clear(); }),
  props: guestOnly((c, m) => { if (Array.isArray(m[1])) G.world.setProps(m[1]); }),
  over: guestOnly(c => c.finish()),
  // guest to host
  d: hostOnly((c, m, A) => { const e = foe(m[1]); if (!e) return; const a = m.slice(2).map(num); G.enemies.damage(e, Math.max(0, a[1]), { net: true, by: A.id, aux: true, comp: a[0], knock: a[2], dx: a[3], dy: a[4], dz: a[5], crit: !!a[6], cut: a[7] || a[8] || a[9] ? V(a.slice(7, 10)).clone().normalize() : undefined, burnt: !!a[10], pz: clamp(a[11] || 0, 0, 60) }); }),
  g: hostOnly((c, m) => { const e = foe(m[1]); if (!e || e.boss) return; e.vel.set(num(m[2]), num(m[3]), num(m[4])); e.stag = Math.max(e.stag, num(m[5])); }),
  // either way
  pr(c, m) { const p = G.world.props.find(p => p.id === m[1]); if (p) G.world.hitProp(p, 1e9, true); },
  su(c, m, A) { if (own(SUPERS, m[1]) && !A.ally.dead) { G.sup.start(m[1], A.ally, clamp(num(m[2]), 0, 1)); G.hud.tick(A.name + ': ' + SUPERS[m[1]].name, 2); c.charged(A.id); } },
  fu: guestOnly((c, m) => c.fuse(m)), pg(c, m, A) { c.marked(m, A.id); }, ts(c, m, A) { if (Array.isArray(m[1])) A.ally.ts = m[1].slice(0, 4).map(v => clamp(num(v), 0, 5)); }, bn(c, m) { G.me.gain?.(clamp(num(m[1]), 0, 40)); },
  cut(c, m) { const s = G.world.structs.find(s => s.id === m[1]), n = V(m[2]).clone(); if (s && !s.down && n.lengthSq() > .5) G.world.ruins.cut(s, n.normalize(), num(m[3]), { x: num(m[4]?.[0]), z: num(m[4]?.[1]) }, { hot: !!m[5], net: true }); },
  oc(c, m) { G.ocean?.split(clamp(num(m[1]), -ARENA - 8, ARENA + 8), num(m[2])); },
  rev(c, m, A) { c.up(m[1], A.id); },
  a(c, m, S) { const w = m[1]; if (!own(GUN, w)) return; const [k, len, wide, life, col, snd, vol, mz, beh, bl] = GUN[w], p = V(m[2]).clone(), v = V2(m[3]).clone(), l = v.length() || 1, od = m[5], A = S.ally; if (w === 'dragon') { for (let i = G.fx.p.n(40); i > 0; i--) { const s = rand(50, 125) / l; G.fx.p.add(T.FIRE, p.x, p.y, p.z, v.x * s + rand(-17, 17), v.y * s + rand(-9, 13), v.z * s + rand(-17, 17), rand(.35, .7), 1, rand(4, 8), 1, .85, .7, 1, 2.2, 9, 1, rand(-3, 3)); } G.audio.at('shotgun', p.x, p.y, p.z, .8, .8); return; } G.combat.shoot({ ghost: true, by: A, p, v, dmg: 0, k, len, wide, life, c: od ? (k === 'plasma' ? [4, 1, 5] : [7, 1.6, 9]) : col, w, r: k === 'plasma' ? 1.3 : .7, beh: beh || '', pierce: beh === 'disc' || beh === 'saw' ? 99 : 0, big: w === 'nuke' ? 3.2 : 1, blast: bl || { plasma: 8.5, missile: 7, rocket: 8 }[w] || 0, tgt: foe(m[4]) || null, turn: 5.5, acc: w === 'missile' ? 150 : w === 'nuke' ? 95 : w === 'rocket' ? 190 : 0, max: w === 'missile' ? 165 : w === 'nuke' ? 120 : 260 }); if (mz) G.fx.muzzle(p.x, p.y, p.z, v.x / l, v.y / l, v.z / l, mz); if (snd) G.audio.at(snd, p.x, p.y, p.z, vol); for (const q of [0, 1]) if (A.arms[q] === w) A.mech.rec[q].kick(w === 'vulcan' ? 2.6 : 13); if (w === 'missile' || w === 'rocket') { const q = A.pods.indexOf(w); if (q >= 0) { A.mech.podRec[q].kick(7); A.mech.hatch[q] = 1; } } },
  ln(c, m) { if (!own(LINE, m[1])) return; const [col, ty] = LINE[m[1]], a = V(m[2]).clone(), b = V2(m[3]).clone(); if (ty) G.fx.beam(a, b, m[1] === 'sun' ? .9 : 2, col, m[1] === 'sun' ? .1 : .3); else G.fx.bolt(a.x, a.y, a.z, b.x, b.y, b.z, ...col, .5, .14); },
  sz(c, m, A) { A.ally.mech.size(clamp(num(m[1]), .5, 1.6)); },
  bk: guestOnly((c, m) => { const e = foe(m[1]); if (e) shatter(e, clamp(num(m[2]), 0, 8)); }),
  sg(c, m, A) { const p = V(m[1]).clone(), d = V2(m[2]).clone(); for (let i = 0; i < 12; i++) { const v = _b.set(d.x + rand(-.055, .055), d.y + rand(-.045, .045), d.z + rand(-.055, .055)).multiplyScalar(340); G.combat.shoot({ ghost: true, p, v, dmg: 0, k: 'pellet', c: m[3] ? [8, 1.8, 9] : [10, 3.6, .8], len: 7, wide: .15, life: .32, w: 'shot' }); } G.fx.muzzle(p.x, p.y, p.z, d.x, d.y, d.z, 2.5); G.audio.at('shotgun', p.x, p.y, p.z, .9); for (const q of [0, 1]) if (A.ally.arms[q] === 'shot') { A.ally.mech.rec[q].kick(24); A.ally.mech.pump[q] = 1; } },
  r(c, m, A) { const o = V(m[1]).clone(), d = V2(m[2]).normalize().clone(), k = clamp(num(m[3]), .1, 1), t = G.world.ray(o.x, o.y, o.z, d.x, d.y, d.z, 650), e = o.clone().addScaledVector(d, t < 0 ? 650 : t), col = m[4] ? [9, 2, 11] : [1.6, 5, 11]; G.fx.beam(o, e, .85 * k + .15, col, .42); G.fx.beam(o, e, 2.4 * k, col.map(v => v * .12), .22); G.fx.muzzle(o.x, o.y, o.z, d.x, d.y, d.z, 2.6, .8, 2.6, 6); if (t >= 0) G.fx.explode(e.x - d.x, e.y - d.y, e.z - d.z, 3.2 * k + 1, { tint: [.5, 1, 2.4] }); G.audio.at('rail', o.x, o.y, o.z, 1); for (const q of [0, 1]) if (A.ally.arms[q] === 'rail') A.ally.mech.rec[q].kick(24 * k); },
  sl(c, m, A) { const q = m[1] ? 1 : 0, p = A.ally.center; A.ally.mech.slash(q); G.audio.at('blade', p.x, p.y, p.z, .8); },
  nv(c, m) { const p = V(m[1]).clone(), r = clamp(num(m[2]), 1, 60); G.fx.plasmaBurst(p.x, p.y, p.z, r * .22, 1.2, .5, 1.6); G.fx.p.add(T.RING, p.x, p.y - 4.5, p.z, 0, 0, 0, .7, 4, r * 1.3, 5, 1.6, 7); },
  sm(c, m) { const p = V(m[1]).clone(), r = clamp(num(m[2]), 1, 60); G.fx.p.add(T.RING, p.x, p.y + .4, p.z, 0, 0, 0, .5, 3, r * 1.2, 4, 2.4, 1.2); G.fx.dust(p.x, p.y, p.z, 0, 0, 4, 16); G.audio.at('boomM', p.x, p.y, p.z, .9, .8); },
};
