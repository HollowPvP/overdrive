import { G, clamp } from './ctx.js';
// Pointer-lock mouse look, with an unlocked fallback (relative motion + edge turning) for sandboxed embeds.
export class Input {
  constructor(el) {
    this.k = new Set(); this.hit = new Set(); this.mb = [0, 0, 0]; this.mhit = [0, 0, 0]; this.dx = this.dy = 0; this.wheel = 0; this.el = el; this.locked = false; this.free = false; this.mx = innerWidth / 2; this.my = innerHeight / 2;
    addEventListener('keydown', e => { if (e.repeat) { if (G.state === 'play') e.preventDefault(); return; } const c = e.code; this.k.add(c); this.hit.add(c); if (G.state === 'play' && !/^F\d+$/.test(c)) e.preventDefault(); this.onKey?.(c, e); });
    addEventListener('keyup', e => this.k.delete(e.code)); addEventListener('blur', () => { this.k.clear(); this.mb = [0, 0, 0]; if (G.state === 'play') this.onUnlock?.(); });
    addEventListener('mousedown', e => { if (e.button < 3) { this.mb[e.button] = 1; if (G.state === 'play') { this.mhit[e.button] = 1; if (!this.locked) this.lock(); e.preventDefault(); } } }); addEventListener('mouseup', e => { if (e.button < 3) this.mb[e.button] = 0; });
    addEventListener('contextmenu', e => e.preventDefault()); addEventListener('wheel', e => { this.wheel += Math.sign(e.deltaY); }, { passive: true });
    addEventListener('mousemove', e => { this.mx = e.clientX; this.my = e.clientY; if ((this.locked || this.free) && G.state === 'play') { const m = 260; this.dx += clamp(e.movementX || 0, -m, m); this.dy += clamp(e.movementY || 0, -m, m); } });
    document.addEventListener('pointerlockchange', () => { const l = document.pointerLockElement === el; if (this.locked && !l) this.onUnlock?.(); this.locked = l; if (l) this.free = false; });
    document.addEventListener('pointerlockerror', () => { this.free = true; });
  }
  lock() { const go = o => { try { return this.el.requestPointerLock?.(o); } catch { this.free = true; } }; if (!this.el.requestPointerLock) { this.free = true; return; } const p = go({ unadjustedMovement: true }); p?.catch?.(e => { if (e.name === 'NotSupportedError') go()?.catch?.(() => { this.free = true; }); else if (e.name !== 'AbortError') this.free = true; }); }
  unlock() { this.free = false; const l = this.locked; this.locked = false; if (l) document.exitPointerLock?.(); }
  down(c) { return this.k.has(c); } pressed(c) { return this.hit.has(c); }
  look(dt) { if (this.free && !this.locked) { const ex = (this.mx / innerWidth - .5) * 2, ey = (this.my / innerHeight - .5) * 2, f = (v) => Math.abs(v) > .72 ? Math.sign(v) * ((Math.abs(v) - .72) / .28) ** 1.5 : 0; this.dx += f(ex) * 1500 * dt; this.dy += f(ey) * 700 * dt; } const r = [this.dx, this.dy]; this.dx = this.dy = 0; return r; }
  end() { this.hit.clear(); this.mhit[0] = this.mhit[1] = this.mhit[2] = 0; this.wheel = 0; }
}
