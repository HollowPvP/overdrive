// Articulated models drawn through per-part InstancedMeshes: every bone of every enemy of a type shares one draw call.
import * as THREE from 'three';
import { G, rand } from './ctx.js';
const parts = [];
export class Part {
  constructor(geo, mat, cap, shadow = true) {
    this.fx = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.fx.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iFx', this.fx); const m = this.mesh = new THREE.InstancedMesh(geo, mat, cap); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = true; m.count = 0; this.cap = cap; this.n = 0; geo.computeBoundingSphere(); this.r = geo.boundingSphere.radius; G.scene.add(m); parts.push(this);
  }
  push(mx, flash = 0, heat = 0, glow = 1, seed = 0) { const n = this.n; if (n >= this.cap) return; mx.toArray(this.mesh.instanceMatrix.array, n * 16); const a = this.fx.array; a[n * 4] = flash; a[n * 4 + 1] = heat; a[n * 4 + 2] = glow; a[n * 4 + 3] = seed; this.n++; }
  dispose() { const i = parts.indexOf(this); if (i >= 0) parts.splice(i, 1); G.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.dispose(); }
  static begin() { for (const p of parts) p.n = 0; }
  static end() {
    for (const p of parts) {
      p.mesh.count = p.n; p.mesh.visible = p.n > 0; if (!p.n) continue;
      const a = p.mesh.instanceMatrix; a.clearUpdateRanges(); a.addUpdateRange(0, p.n * 16); a.needsUpdate = true; p.fx.clearUpdateRanges(); p.fx.addUpdateRange(0, p.n * 4); p.fx.needsUpdate = true;
    }
  }
}
// defs: { name: { p: parent, at:[x,y,z], k: kit => void } }
export class RigType {
  constructor(defs, mat, cap, shadow = true) { this.defs = defs; this.parts = {}; for (const n in defs) { const d = defs[n]; if (d.geo) this.parts[n] = new Part(d.geo, mat, cap, d.shadow ?? shadow); } }
  spawn() {
    const nodes = {}; const root = new THREE.Object3D(); root.matrixAutoUpdate = true; const list = [];
    for (const n in this.defs) { const d = this.defs[n], o = new THREE.Object3D(); o.name = n; if (d.at) o.position.set(...d.at); if (d.rot) o.rotation.set(...d.rot); o.rotation.order = 'YXZ'; (d.p ? nodes[d.p] : root).add(o); nodes[n] = o; o.userData.home = o.position.clone(); if (this.parts[n]) list.push([o, this.parts[n]]); }
    return { root, nodes, list, type: this, seed: Math.random() };
  }
}
export function drawRig(rig, flash, heat, glow) { rig.root.updateMatrixWorld(true); for (const [o, p] of rig.list) if (o.visible && visibleUp(o)) p.push(o.matrixWorld, flash, heat, glow, rig.seed); }
function visibleUp(o) { for (o = o.parent; o; o = o.parent) if (!o.visible) return false; return true; }

// Tumbling wreckage reuses the live rig's own parts, so machines really come apart.
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _dq = new THREE.Quaternion();
export class Debris {
  constructor(cap = 140) { this.a = []; this.cap = cap; }
  add(part, mw, vx, vy, vz, life = 5, smoke = true) {
    if (this.a.length >= this.cap) this.a.shift(); const d = { part, p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3(), vx, vy, vz, ax: new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(), w: rand(3, 11), t: 0, life: life * rand(.7, 1.2), smoke, r: Math.max(.25, part.r * .4), st: 0, c: null };
    mw.decompose(d.p, d.q, d.s); this.a.push(d);
  }
  shatter(rig, vel, force = 18, skip) { rig.root.updateMatrixWorld(true); _p.setFromMatrixPosition(rig.root.matrixWorld); const cx = _p.x, cz = _p.z; for (const [o, part] of rig.list) { if (!o.visible || !visibleUp(o)) continue; const e = o.matrixWorld.elements; const dx = e[12] - cx, dz = e[14] - cz, l = Math.hypot(dx, dz) || 1; this.add(part, o.matrixWorld, vel.x * .5 + dx / l * rand(.3, 1) * force + rand(-6, 6), rand(.4, 1.3) * force, vel.z * .5 + dz / l * rand(.3, 1) * force + rand(-6, 6), 5, Math.random() < .5); } }
  update(dt) {
    for (let i = this.a.length - 1; i >= 0; i--) {
      const d = this.a[i]; d.t += dt; if (d.t > d.life) { this.a.splice(i, 1); continue; }
      d.vy -= 46 * dt; d.p.x += d.vx * dt; d.p.y += d.vy * dt; d.p.z += d.vz * dt; if (d.sunk) { d.vy = Math.max(d.vy + 46 * dt, -4) ; d.vy = -4; d.vx *= .94; d.vz *= .94; } const g = d.sunk ? -99 : G.world.groundAt(d.p.x, d.p.z, d.p.y + 1.5) + d.r; if (G.world.sea && d.p.y < g) { d.sunk = true; d.smoke = false; d.life = Math.min(d.life, d.t + 2.5); G.world.sea.splash(d.p.x, d.p.z, .6 + d.r * .7); }
      if (d.p.y < g) { d.p.y = g; if (d.vy < -8) { d.vy *= -.32; if (Math.random() < .5) G.fx.sparks(d.p.x, d.p.y - d.r, d.p.z, 0, 1, 0, 4, 12); } else d.vy = 0; const f = Math.exp(-5 * dt); d.vx *= f; d.vz *= f; d.w *= Math.exp(-6 * dt); }
      if (d.w > .05) { _dq.setFromAxisAngle(d.ax, d.w * dt); d.q.premultiply(_dq); }
      if (d.smoke && d.t < 1.6) { d.st -= dt; if (d.st < 0) { d.st = .05; G.fx.trail(d.p.x, d.p.y, d.p.z, d.r * 1.2, true); } }
      const k = d.life - d.t < .6 ? Math.max(.01, (d.life - d.t) / .6) : 1; _s.copy(d.s).multiplyScalar(k); _m.compose(d.p, d.q, _s); d.part.push(_m, 0, Math.max(0, 1.6 - d.t * .5), 0, i * .13);
    }
  }
}
