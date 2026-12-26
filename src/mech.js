// The OVERDRIVE platform: hard-surface model, IK legs, pistons, thruster plumes, transformation.
import * as THREE from 'three';
import { G, clamp, lerp, damp, dampAngle, wrapPi, Spring, rand, smooth } from './ctx.js';
import { Kit, PAL } from './kit.js';
import { uber, energy } from './materials.js';
import { RigType, Part, drawRig } from './rig.js';
import { T } from './particles.js';
const PI = Math.PI, L1 = 2.2, L2 = 2.3, HX = 1.08, ANK = .62;
const kit = fn => { const k = new Kit(); fn(k); return k.geo(); };

export class Flames { // shared instanced exhaust plumes: +Y is the exhaust direction
  constructor(cap = 160) {
    const g = new THREE.CylinderGeometry(.08, 1, 1, 14, 6, true).translate(0, .5, 0); this.a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('iC', this.a); this.cap = cap; this.n = 0;
    const m = this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { uT: { value: 0 } },
      vertexShader: `attribute vec4 iC;varying float vY,vF;varying vec3 vC;uniform float uT;void main(){vY=position.y;vec3 p=position;float w=1.+.55*sin(vY*3.1);p.xz*=w;p.x+=sin(uT*70.+vY*7.+iC.w*9.)*.09*vY;p.z+=cos(uT*83.+vY*6.+iC.w*5.)*.09*vY;vec4 wp=instanceMatrix*vec4(p,1.);vec3 n=normalize(mat3(instanceMatrix)*vec3(position.x,0.,position.z));vF=abs(dot(n,normalize(cameraPosition-wp.xyz)));vC=iC.rgb;gl_Position=projectionMatrix*viewMatrix*wp;}`,
      fragmentShader: `varying float vY,vF;varying vec3 vC;uniform float uT;void main(){float f=pow(vF,1.6);float a=pow(max(1.-vY,0.),1.7);float d=.62+.38*sin(vY*22.-uT*34.)*(1.-vY);vec3 c=mix(vC,vec3(max(vC.r,max(vC.g,vC.b))),pow(f,3.)*pow(max(1.-vY,0.),3.));gl_FragColor=vec4(c*f*a*d*1.5,0.);}` });
    this.mesh = new THREE.InstancedMesh(g, m, cap); this.mesh.frustumCulled = false; this.mesh.renderOrder = 18; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); G.scene.add(this.mesh);
  }
  // node world matrix, local position + direction, radius, length
  push(mw, px, py, pz, dx, dy, dz, r, l, cr, cg, cb) { if (this.n >= this.cap || l < .05) return; _q.setFromUnitVectors(_up, _a.set(dx, dy, dz).normalize()); _m.compose(_b.set(px, py, pz), _q, _c.set(r, l, r)).premultiply(mw); _m.toArray(this.mesh.instanceMatrix.array, this.n * 16); const a = this.a.array, o = this.n * 4; a[o] = cr; a[o + 1] = cg; a[o + 2] = cb; a[o + 3] = this.n; this.n++; }
  flush() { this.mat.uniforms.uT.value = G.time % 100; this.mesh.count = this.n; this.mesh.visible = this.n > 0; this.mesh.instanceMatrix.needsUpdate = this.a.needsUpdate = true; this.n = 0; }
}
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _e = new THREE.Euler();

export class Pistons { // chrome rod sliding in a steel sleeve, stretched between two bones
  constructor(mat, cap) { this.s = new Part(kit(k => { k.set('frame').at(0, .5, 0).cyl(1, 1, 12, .04); k.set('steel').at(0, .93, 0).cyl(1.25, .12, 12, .03); k.at(0, .04, 0).cyl(1.3, .1, 12, .03); }), mat, cap); this.r = new Part(kit(k => { k.set('chrome').at(0, .5, 0).cyl(.55, 1, 10, .02); k.set('steel').at(0, .05, 0).cyl(1.1, .1, 10, .03); }), mat, cap); }
  put(A, B, r, len) { _d.subVectors(B, A); const l = _d.length() || .01; _d.divideScalar(l); _q.setFromUnitVectors(_up, _d); this.s.push(_m.compose(A, _q, _c.set(r, len, r))); _q.setFromUnitVectors(_up, _d.negate()); this.r.push(_m.compose(B, _q, _c.set(r, len, r))); }
}

// Frames share one skeleton and one set of weapon mounts; the armour, proportions and silhouette differ.
// Two attacks and an ultimate each. arms and pods: what is mounted. prim: the arms the left button fires. sec: what the right button does.
// atk: how both are described. sp: the ultimate. bars: armor, speed, flight, melee, range.
export const FRAMES = {
  vanguard: { name: 'VANGUARD', cls: 'Commander', sp: 'god', desc: 'The all-rounder. Never fights alone, and has something in orbit that listens to it.', pro: ['Escort drone fires on its own', 'Energy shield that recharges'], con: ['No specialty at any range', 'Ultimate charges 10% slower'], sc: 1, arms: ['vulcan', 'vulcan'], pods: ['missile', 'missile'], prim: [1, 0], sec: 'missile', atk: [['TWIN VULCANS', 'Rotary cannons on both arms. They spin up into a wall of tracer.'], ['HOMING MISSILES', 'Hold to paint targets, release to launch the salvo.']], st: { drones: 1, dmg: 1.2, shield: 260, odGain: .9 }, bars: [3, 3, 3, 3, 3] },
  ronin: { name: 'RONIN', cls: 'Blademaster', sp: 'cleave', desc: 'Two blades and no patience. Closes the gap, cuts, and is gone before the wreck lands.', pro: ['Lunging blades that hit everything in front', 'Every blade hit repairs hull'], con: ['No ranged attack at all', 'Has to be close to win'], sc: 1, arms: ['blade', 'blade'], pods: ['grapple', 'grapple'], prim: [1, 0], sec: 'grapple', atk: [['TWIN BLADES', 'Left, right, left. Each swing lunges at what you aim at and cuts fire out of the air.'], ['GRAPPLE', 'Hook a machine or a wall and fly to it. Release early to keep the speed.']], st: { hp: 950, armor: 500, boost: 1.1, melee: 1.5, meleeHeal: 7, boostCost: .9 }, bars: [3, 4, 3, 5, 1], c: { bone: [[.036, .034, .04], .34, .4], bone2: [[.40, .02, .018], .36, .2], orange: [[.82, .52, .14], .22, 1] } },
  longbow: { name: 'LONGBOW', cls: 'Artillery', sp: 'star', desc: 'A gun platform that learned to walk. Finds the far side of the arena and empties the near one.', pro: ['Up to 50% more damage at long range', 'Railgun finds its own targets, and goes through them'], con: ['Up to 35% less damage up close', 'Slow, with thin armor'], sc: 1.05, arms: ['plasma', 'rail'], pods: ['missile', 'missile'], prim: [0], sec: 'volley', atk: [['PLASMA CANNON', 'Slow, incandescent, explosive. Overheats if you never let go.'], ['RAIL VOLLEY', 'Puts a railgun beam through the five machines nearest your aim. Hold to keep firing.']], st: { hp: 1000, armor: 480, res: .1, boost: .96, dmg: 1.4, sniper: 1, blast: 1.2 }, bars: [2, 2, 2, 1, 5], c: { bone: [[.23, .235, .13], .5, .12], bone2: [[.50, .43, .30], .5, .1], orange: [[.03, .42, .40], .36, .25] } },
  lynx: { name: 'LYNX', cls: 'Skirmisher', sp: 'phantom', desc: 'Quick, hot-tempered and mostly airborne. The safest place to be is somewhere else.', pro: ['Fastest mech, with two air dashes', 'Hits critically twice as often'], con: ['Least hull and armor of the five', 'Mistakes end runs'], sc: .9, arms: ['shot', 'shot'], pods: ['rocket', 'rocket'], prim: [1, 0], sec: 'rocket', atk: [['TWIN SHOTGUNS', 'Alternating fire. Get close, stay close, leave.'], ['ROCKET BURST', 'Ripples a pack of rockets at your aim.']], st: { hp: 700, armor: 320, boost: 1.17, airDash: 2, regen: 1.3, boostCost: .85, jet: 1.12, odGain: 1.15, crit: .12 }, bars: [1, 5, 5, 2, 3], c: { bone: [[.62, .70, .78], .34, .1], bone2: [[.05, .11, .24], .4, .2], orange: [[.02, .46, .80], .34, .2] } },
  bastion: { name: 'BASTION', cls: 'Juggernaut', sp: 'world', desc: 'Siege plating and two cannons. Turns fights by refusing to leave them.', pro: ['Most hull and armor by far', 'The only mech that can slam the ground'], con: ['Slowest mech, heavy in the air', 'Boost energy returns slowly'], sc: 1.13, arms: ['vulcan', 'vulcan'], pods: ['rocket', 'rocket'], prim: [1, 0], sec: 'slam', atk: [['SIEGE VULCANS', 'Heavy rotary cannons. Some rounds explode on impact.'], ['GROUND SLAM', 'Stomps the ground around you. In the air, dives straight down and hits harder.']], st: { hp: 1550, armor: 950, boost: .84, regen: .85, jet: .92, res: .28, mag: 1.25, explosive: 1, rate: .95, dmg: 1.1, slam: 2 }, bars: [5, 1, 1, 3, 2], c: { bone: [[.20, .215, .235], .46, .45], bone2: [[.10, .105, .115], .44, .5], orange: [[.88, .50, .02], .42, .1] } },
};
export function defs(F = 'vanguard') {
  const D = {}, LY = F === 'lynx', BA = F === 'bastion', RO = F === 'ronin', LB = F === 'longbow';
  D.hips = { at: [0, 4.6, 0], geo: kit(k => {
    k.set('frame').at(0, .1, 0).box(1.7, .9, 1.5, .12); k.set('steel').at(0, 0, 0, 0, 0, PI / 2).cyl(.52, 2.5, 18, .08); k.set('black').at(0, .62, 0).cyl(.82, .4, 20, .08); k.set('steel').at(0, .84, 0).cyl(.66, .2, 20, .04);
    k.set('bone').at(0, -.2, .92, -.12).plate([[-.62, .55], [-.42, -.85], [0, -1.15], [.42, -.85], [.62, .55]], .3, .07); k.set('orange').at(0, .02, 1.08, -.12).plate([[-.26, .3], [-.18, -.4], [.18, -.4], [.26, .3]], .12, .04); k.set('black').at(0, -.55, 1.08, -.12).box(.3, .1, .14, .03);
    k.set('bone').at(0, .02, -.98, .16).plate([[-.85, .5], [-.62, -.62], [.62, -.62], [.85, .5]], .28, .07); k.set('frame').at(0, -.05, -1.16, .16).box(.8, .4, .18, .05); for (let i = -1; i <= 1; i++) k.set('black').at(i * .24, -.05, -1.27, .16).box(.14, .3, .08, .02);
    k.mirrorX(s => { k.set('bone2').at(s * .95, .42, .25).box(.55, .36, 1.35, .09); k.set('rubber').at(0, 0, 0).tube([[s * .5, .5, -.8], [s * .9, .2, -.95], [s * 1.0, -.2, -.5]], .07); });
  }) };
  D.torso = { p: 'hips', at: [0, 1, 0], geo: kit(k => {
    // abdomen
    k.set('frame').at(0, .35, 0).box(1.35, .8, 1.15, .1); for (let i = 0; i < 3; i++) k.set('black').at(0, .12 + i * .24, .1).box(1.5 + i * .12, .15, 1.15, .05); k.mirrorX(s => { k.set('steel').at(s * .78, .4, .1).cyl(.13, .85, 10, .03); });
    // chest block
    k.set('black').at(0, 1.55, -.05).box(3, 1.55, 1.9, .16, { bx: .72, bz: .85 });
    k.set('bone').at(0, 1.5, 1.05, .16).plate([[-.52, -.72], [.52, -.72], [.78, .1], [.62, .68], [-.62, .68], [-.78, .1]], .5, .1);
    k.mirrorX(s => {
      k.set('bone').at(s * 1.12, 1.78, .82, .1, s * .42, 0).plate([[-.66, -.52], [.4, -.62], [.74, -.1], [.62, .52], [-.62, .52]], .5, .1); k.set('orange').at(s * 1.16, 2.0, 1.12, .1, s * .42, 0).box(.72, .16, .1, .03);
      k.set('bone2').at(s * .98, 1.02, .82, -.25, s * .38, 0).plate([[-.42, .4], [.44, .4], [.24, -.42], [-.3, -.42]], .38, .08); for (let i = 0; i < 3; i++) k.set('black').at(s * 1.18, 1.62 - i * .13, 1.12, .1, s * .42, 0).box(.5, .06, .12, .015);
      k.set('bone').at(s * 1.1, 2.42, -.1, 0, 0, s * -.16).box(1.05, .34, 1.7, .1); k.set('frame').at(s * 1.65, 1.8, -.05, 0, 0, PI / 2).cyl(.62, .7, 18, .08); k.set('steel').at(s * 1.98, 1.8, -.05, 0, 0, PI / 2).cyl(.48, .3, 18, .05);
      k.set('rubber').at(0, 0, 0).tube([[s * .4, .3, -.6], [s * .95, .6, -.95], [s * 1.2, 1.2, -.95]], .1); k.tube([[s * .55, .2, .55], [s * .95, .6, .85], [s * .9, 1, .8]], .065);
    });
    // chest reactor aperture
    k.set('steel').at(0, 1.5, 1.33, PI / 2 + .16).ring(.36, .1, .14, 24); k.energy(7).at(0, 1.5, 1.31, PI / 2 + .16).cyl(.25, .1, 20, .03);
    // backpack: exposed reactor drum, heat sinks, conduits (this is what the pilot camera sees)
    k.set('frame').at(0, 1.7, -1.2).box(1.9, 1.9, .9, .14, { tx: .85 }); k.set('bone').at(0, 2.62, -1.15, .22).box(1.5, .34, 1.15, .1); k.set('orange').at(0, 2.82, -1.18, .22).box(.42, .1, 1, .03);
    k.set('steel').at(0, 1.62, -1.72, PI / 2).ring(.74, .16, .34, 32); k.set('black').at(0, 1.62, -1.66, PI / 2).cyl(.6, .2, 28, .05); k.energy(5).at(0, 1.62, -1.79, PI / 2).ring(.5, .1, .06, 32); k.energy(8).at(0, 1.62, -1.78, PI / 2).cyl(.2, .1, 20, .03);
    for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2 + PI / 8; k.set(i % 2 ? 'steel' : 'orange').at(Math.cos(a) * .68, 1.62 + Math.sin(a) * .68, -1.88, 0, 0, a).box(.24, .13, .16, .03); if (i % 2) k.set('steel').at(Math.cos(a) * .32, 1.62 + Math.sin(a) * .32, -1.8, 0, 0, a).box(.3, .06, .08, .015); }
    k.mirrorX(s => { for (let i = 0; i < 6; i++) k.set('metalD').at(s * .98, 1.02 + i * .23, -1.3, 0, s * .3, 0).box(.42, .1, .85, .025); k.set('brass').at(0, 0, 0).tube([[s * .5, 1.05, -1.7], [s * .75, .7, -1.5], [s * .6, .35, -.8]], .085, 8); k.set('rubber').tube([[s * .72, 1.9, -1.75], [s * 1.05, 2.25, -1.55], [s * 1.1, 2.4, -.9]], .08, 8); k.set('bone2').at(s * .78, .72, -1.35, -.3).box(.6, .5, .5, .08); });
    k.set('steel').at(0, 2.6, -.1).cyl(.42, .5, 16, .06);
  }) };
  D.head = { p: 'torso', at: [0, 2.75, .25], geo: kit(k => {
    k.set('frame').at(0, .02, 0).box(.62, .42, .7, .08); k.set('bone').at(0, .36, -.02).box(.86, .5, 1.05, .13, { tx: .68, tz: .72, sz: -.08 }); k.set('bone2').at(0, .1, .46, .3).box(.5, .34, .4, .08, { bx: .7 });
    k.set('black').at(0, .3, .5).box(.76, .2, .16, .04); k.energy(11).at(0, .3, .58).box(.6, .075, .05, .015); k.energy(9).at(.2, .3, .585).cyl(.07, .06, 10, .01);
    k.set('orange').at(0, .62, .05, .12).plate([[-.06, -.1], [.06, -.1], [.05, .26], [-.05, .26]], .9, .025); k.mirrorX(s => { k.set('bone').at(s * .48, .3, -.1, 0, s * -.12, 0).box(.16, .46, .8, .05); k.set('steel').at(s * .54, .36, -.1, 0, 0, PI / 2).cyl(.17, .1, 14, .03); k.set('metalD').at(s * .56, .92, -.32, -.3, 0, s * -.16).box(.05, 1.15, .1, .015); }); k.set('metalD').at(.3, 1, -.42, -.42, 0, 0).cube(.03, .9, .03);
  }) };
  for (const [q, s] of [[0, 1], [1, -1]]) {
    const hz = (k, x, y, z, w, n) => { for (let i = 0; i < n; i++) k.set(i % 2 ? 'black' : 'yellow').at(x + (i - (n - 1) / 2) * w, y, z).box(w, .12, .06, .01); };
    D['pauld' + q] = { p: 'torso', at: [s * 2.1, 1.85, -.05] };
    D['pauld' + q].geo = kit(k => {
      k.set('bone').at(s * .55, .52, 0, 0, 0, s * -.16).box(1.7, .4, 2.25, .13, { tx: .84, tz: .84 }); k.set('bone2').at(s * .3, .78, 0, 0, 0, s * -.16).box(.7, .16, 1.5, .05);
      k.push(s * 1.36, -.1, 0, 0, s * PI / 2, 0); k.at(0, 0, 0, -.16).plate([[-1.15, .6], [1.15, .6], [1.05, -.45], [.45, -1.1], [-.45, -1.1], [-1.05, -.45]], .32, .09); k.set('orange').at(0, .28, .2, -.16).box(1.6, .26, .1, .03); k.set('bone2').at(0, -.35, .22, -.16).plate([[-.55, .28], [.55, .28], [.3, -.42], [-.3, -.42]], .14, .04); k.set('black').at(-.72, -.02, .19, -.16).box(.3, .1, .08, .02); k.at(.72, -.02, .19, -.16).box(.3, .1, .08, .02); k.pop();
      k.set('frame').at(s * .6, .1, 0).box(1.1, .5, 1.5, .1); k.set('steel').at(s * .55, -.1, 0, PI / 2).cyl(.42, 1.7, 16, .06); hz(k, s * .55, .5, 1.12, .16, 7); k.energy(4).at(s * 1.18, .5, -1.08).box(.5, .07, .06, .015);
      k.set('metalD').at(s * .75, .3, -1.05, .3).box(.9, .3, .35, .06);
    });
    D['arm' + q] = { p: 'torso', at: [s * 2.62, 1.55, -.05], geo: kit(k => {
      k.set('frame').at(0, 0, 0).cyl(.46, .8, 16, .06); k.at(0, -.7, 0).box(.52, 1.2, .62, .09); k.set('bone').at(s * .27, -.72, 0).box(.26, 1.05, .85, .08); k.set('bone2').at(0, -.75, -.38).box(.5, .8, .2, .06); k.set('steel').at(0, -1.45, 0, 0, 0, PI / 2).cyl(.36, .85, 16, .06); k.set('black').at(s * .44, -1.45, 0, 0, 0, PI / 2).cyl(.22, .12, 12, .03); k.set('rubber').at(0, 0, 0).tube([[-s * .2, -.2, .36], [-s * .3, -.8, .5], [-s * .1, -1.3, .4]], .06);
    }) };
    D['fore' + q] = { p: 'arm' + q, at: [0, -1.45, 0], geo: kit(k => {
      k.set('frame').at(0, 0, .55).box(.5, .52, 1.6, .08); k.set('bone').at(s * .3, .04, .7).box(.24, .82, 1.75, .09, { tz: .86 }); k.set('bone').at(0, .4, .72, .04).box(.72, .24, 1.5, .08); k.set('orange').at(s * .43, .22, .95).box(.05, .16, .7, .02); k.set('steel').at(0, 0, -.36, .1).cyl(.3, .5, 12, .05); k.set('metalD').at(0, -.32, .65).box(.34, .22, 1.1, .05); k.energy(4).at(s * .43, -.12, .45).box(.04, .06, .5, .01);
    }) };
    D['gun' + q] = { p: 'fore' + q, at: [0, -.12, 1.35] };
    // --- arm weapons ---
    D['vulcan' + q] = { p: 'gun' + q, geo: kit(k => {
      k.set('black').at(0, 0, .35).box(.86, .92, 1.7, .1); k.set('bone2').at(0, .5, .3).box(.62, .2, 1.4, .06); k.set('orange').at(s * .45, .12, .3).box(.06, .22, 1, .02); k.set('metalD').at(0, 0, 1.3, PI / 2).ring(.56, .1, .5, 20); k.set('steel').at(0, -.75, .15, 0, 0, PI / 2).cyl(.58, .72, 20, .07); k.set('metalD').at(0, -.75, .15, 0, 0, PI / 2).cyl(.62, .2, 20, .04); k.set('brass').at(0, 0, 0).tube([[s * .32, -.5, .4], [s * .5, -.1, .7], [s * .36, .2, .6]], .1, 6); k.greeble && k.set('metalD').at(0, .66, .1).box(.2, .16, .8, .03);
    }) };
    D['spin' + q] = { p: 'vulcan' + q, at: [0, 0, 1.45], geo: kit(k => { for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; k.set('steel').at(Math.cos(a) * .3, Math.sin(a) * .3, 1.1, PI / 2).cyl(.095, 2.5, 10, .02); k.set('black').at(Math.cos(a) * .3, Math.sin(a) * .3, 2.38, PI / 2).cyl(.11, .22, 10, .02); } k.set('metalD').at(0, 0, .5, PI / 2).cyl(.46, .16, 18, .03); k.at(0, 0, 1.5, PI / 2).cyl(.46, .14, 18, .03); k.set('orange').at(0, 0, 2.05, PI / 2).cyl(.45, .1, 18, .03); k.set('black').at(0, 0, .8, PI / 2).cyl(.14, 1.8, 10, .03); }) };
    D['rail' + q] = { p: 'gun' + q, geo: kit(k => {
      k.set('black').at(0, 0, .3).box(.8, .95, 2, .1); k.set('bone').at(0, .5, .1).box(.56, .22, 1.7, .07); k.set('bone').at(s * .44, 0, .2).box(.14, .7, 1.4, .05); for (const y of [-1, 1]) { k.set('metalD').at(0, y * .27, 3.2).box(.42, .24, 4.6, .06, null); k.set('bone2').at(0, y * .4, 2.3).box(.32, .12, 2.6, .04); k.set('steel').at(0, y * .2, 5.6).box(.36, .3, .5, .06); } k.energy(4).at(0, 0, 3.1).box(.1, .12, 4.4, .02); for (let i = 0; i < 6; i++) k.set('steel').at(0, 0, 1.6 + i * .66).box(.56, .74, .14, .04); for (let i = 0; i < 3; i++) { k.set('brass').at(-s * .2, -.62, -.3 + i * .52).cyl(.2, .5, 12, .04); k.energy(5).at(-s * .2, -.9, -.3 + i * .52).cyl(.13, .08, 10, .02); } k.set('orange').at(0, .66, 1.1).box(.12, .14, .9, .03); k.set('black').at(0, .74, .2).box(.24, .26, .7, .05);
    }) };
    D['shot' + q] = { p: 'gun' + q, geo: kit(k => {
      k.set('black').at(0, 0, .2).box(1, 1, 1.6, .12); k.set('bone').at(0, .52, .25).box(.8, .2, 1.3, .07); for (const x of [-1, 1]) for (const y of [-1, 1]) { k.set('steel').at(x * .24, y * .22, 1.9, PI / 2).cyl(.21, 2.3, 14, .04); k.set('black').at(x * .24, y * .22, 3.02, PI / 2).nozzle(.21, .25, .22, .05, 14); } k.set('metalD').at(0, 0, 2.75).box(1.08, 1, .3, .08); k.at(0, 0, 1.15).box(1.12, 1.06, .3, .08); for (let i = 0; i < 4; i++) k.set('brass').at(s * .56, .28 - i * .2, .1, PI / 2).cyl(.085, .5, 10, .02); k.set('orange').at(0, .64, .3).box(.3, .08, 1, .03);
    }) };
    D['pump' + q] = { p: 'shot' + q, at: [0, -.42, 1.7], geo: kit(k => { k.set('bone2').at(0, 0, 0).box(.9, .34, 1, .08); for (let i = 0; i < 4; i++) k.set('black').at(0, -.16, -.33 + i * .22).box(.94, .12, .1, .02); }) };
    D['plasma' + q] = { p: 'gun' + q, geo: kit(k => {
      k.set('black').at(0, 0, .2).box(.95, 1.05, 1.5, .12); k.set('bone').at(0, .56, .15, -.05).box(.7, .24, 1.4, .08); k.set('orange').at(s * .49, .1, .2).box(.06, .3, .8, .02); k.energy(5).at(0, 0, 1.75, PI / 2).cyl(.3, 1.8, 18, .1); for (let i = 0; i < 4; i++) k.set(i % 2 ? 'steel' : 'brass').at(0, 0, 1.1 + i * .42, PI / 2).ring(.56 - i * .02, .16, .2, 22); k.set('metalD').at(0, 0, 2.95, PI / 2).nozzle(.42, .62, .7, .12, 20); for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2 + PI / 2; k.set('bone2').at(Math.cos(a) * .56, Math.sin(a) * .56, 2.1, 0, 0, a - PI / 2).box(.24, .14, 2, .04); } k.set('steel').at(0, -.72, .1, PI / 2).cyl(.26, 1.2, 14, .1); k.set('rubber').at(0, 0, 0).tube([[0, -.72, .7], [0, -.8, 1.2], [0, -.5, 1.4]], .1);
    }) };
    D['blade' + q] = { p: 'gun' + q, geo: kit(k => {
      k.set('black').at(0, 0, .25).box(.8, .7, 1.5, .1); k.set('bone').at(0, .42, .2).box(.6, .2, 1.3, .06); k.set('bone2').at(s * .43, 0, .3).box(.1, .5, 1.1, .03); k.set('orange').at(0, .55, .2).box(.16, .08, 1, .02); k.set('metalD').at(0, 0, 1.15).box(1.5, .5, .4, .08, { tx: .8 }); k.mirrorX(e => { k.set('steel').at(e * .62, 0, 1.6, 0, e * .16, 0).box(.18, .36, 1.1, .05); k.energy(5).at(e * .5, 0, 1.55, 0, e * .16, 0).box(.05, .2, .8, .01); });
      k.push(0, 0, 1.3, PI / 2, 0, 0); k.energy(4.5).at(0, 3.2, 0).plate([[-.4, -3.1], [.4, -3.1], [.46, 1.6], [0, 3.5], [-.46, 1.6]], .1, .03); k.energy(9).at(0, 2.9, 0).plate([[-.13, -3], [.13, -3], [.15, 1.8], [0, 3], [-.15, 1.8]], .17, .04); k.pop();
    }) };
    D['flame' + q] = { p: 'gun' + q, geo: kit(k => {
      k.set('black').at(0, 0, .2).box(.85, .9, 1.6, .1); k.set('bone').at(0, .5, .2, -.04).box(.64, .2, 1.4, .06); k.set('orange').at(s * .44, .1, .2).box(.06, .26, 1, .02); k.set('metalD').at(0, .05, 1.9, PI / 2).cyl(.24, 2, 14, .04); for (let i = 0; i < 5; i++) k.set('steel').at(0, .05, 1.3 + i * .28, PI / 2).cyl(.36, .1, 16, .02); k.set('black').at(0, .05, 3.05, PI / 2).nozzle(.3, .5, .6, .08, 16); k.glow([1, .42, .08], 7).at(0, .05, 2.95, PI / 2).cyl(.2, .1, 12, .02); k.glow([1, .5, .15], 9).at(0, -.42, 3.1).cube(.1, .1, .3); k.set('steel').at(0, -.38, 2.4, PI / 2).cyl(.07, 1.4, 8, .02);
      for (const x of [-.26, .26]) { k.set('redC').at(x, -.78, .15, PI / 2).cyl(.27, 1.7, 16, .12); k.set('yellow').at(x, -.78, .55, PI / 2).cyl(.28, .12, 16, .02); } k.set('rubber').at(0, 0, 0).tube([[0, -.8, 1], [0, -.7, 1.5], [0, -.2, 1.7]], .1, 7);
    }) };
    // --- shoulder hardpoints ---
    D['pod' + q] = { p: 'torso', at: [s * 1.35, 2.75, -.75] };
    D['missile' + q] = { p: 'pod' + q, geo: kit(k => { k.set('frame').at(0, .05, 0).box(.4, .5, .6, .06); k.set('bone').at(0, .75, .05).box(1.25, 1.15, 1.9, .13, { tx: .9 }); k.set('orange').at(s * .62, .85, .1).box(.05, .24, 1.2, .02); k.set('metalD').at(0, .75, -.98).box(1, .85, .16, .05); for (let i = 0; i < 6; i++) { const x = (i % 3 - 1) * .36, y = .52 + (i / 3 | 0) * .42; k.set('black').at(x, y, 1.02, PI / 2).cyl(.17, .1, 12, .02); k.set('redC').at(x, y, 1.05, PI / 2).cyl(.1, .16, 10, .05, .03); k.set('black').at(x, y, -1.07, PI / 2).cyl(.12, .06, 10, .02); } }) };
    D['hatch' + q] = { p: 'missile' + q, at: [0, 1.32, .98], geo: kit(k => { k.set('bone2').at(0, -.55, .06).box(1.2, 1.08, .12, .04); k.set('orange').at(0, -.55, .13).box(.5, .12, .04, .01); }) };
    D['rocket' + q] = { p: 'pod' + q, geo: kit(k => { k.set('frame').at(0, .1, 0).box(.4, .55, .7, .06); k.set('olive').at(0, .82, .1, PI / 2).cyl(.68, 2.1, 20, .1); k.set('bone').at(0, 1.42, .05).box(.8, .18, 1.7, .06); k.set('metalD').at(0, .82, 1.1, PI / 2).cyl(.72, .22, 20, .05); k.at(0, .82, -.85, PI / 2).cyl(.72, .22, 20, .05); k.set('yellow').at(0, .82, .6, PI / 2).cyl(.7, .14, 20, .03); for (let i = 0; i < 7; i++) { const a = i / 6 * PI * 2, r = i < 6 ? .42 : 0; k.set('black').at(Math.cos(a) * r, .82 + Math.sin(a) * r, 1.2, PI / 2).cyl(.16, .06, 12, .02); k.set('orange').at(Math.cos(a) * r, .82 + Math.sin(a) * r, 1.21, PI / 2).cyl(.08, .14, 8, .03, .02); } }) };
    D['grapple' + q] = { p: 'pod' + q, geo: kit(k => { k.set('frame').at(0, .1, 0).box(.4, .55, .7, .06); k.set('bone').at(s * .1, .62, -.1).box(.9, .8, 1.5, .1, { tx: .85 }); k.set('steel').at(0, .7, -.35, 0, 0, PI / 2).cyl(.62, .8, 22, .08); k.set('brass').at(0, .7, -.35, 0, 0, PI / 2).cyl(.5, .9, 22, .04); k.set('orange').at(s * .56, .75, .3).box(.05, .22, .7, .02); k.set('black').at(0, .72, .95, PI / 2).nozzle(.26, .4, .7, .07, 16); k.set('steel').at(0, .72, 1.45, PI / 2).cyl(.14, .8, 10, .03, .04); for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2; k.set('steel').at(Math.cos(a) * .24, .72 + Math.sin(a) * .24, 1.35, 0, 0, a).box(.3, .08, .5, .02, { bx: .6 }); } k.energy(5).at(0, 1.05, .25).box(.4, .05, .7, .01); }) };
    // --- main boosters ---
    D['bst' + q] = { p: 'torso', at: [s * 1.02, 1.35, -1.85], geo: kit(k => {
      k.set('frame').at(0, .1, .05).cyl(.36, .7, 14, .06); k.set('bone').at(s * .1, .12, -.32, .5).box(.95, 1.5, .75, .13, { bx: .82, bz: .85 }); k.set('orange').at(s * .1, .55, -.68, .5).box(.6, .12, .08, .03); k.set('steel').at(s * .05, -.72, -.62, PI + .5).nozzle(.34, .52, .85, .09, 20); k.set('black').at(s * .05, -.5, -.5, PI + .5).cyl(.42, .3, 18, .06); k.energy(5).at(s * .05, -.7, -.6, PI + .5).cyl(.3, .1, 16, .03); for (let i = 0; i < 3; i++) k.set('black').at(s * .1, .2 - i * .16, -.76, .5).box(.6, .07, .1, .02);
    }) };
    D['vern' + q] = { p: 'pauld' + q, at: [s * .8, .05, -1.2], geo: kit(k => { k.set('metalD').at(0, 0, -.1, -PI / 2).nozzle(.2, .3, .45, .06, 14); k.energy(4).at(0, 0, -.1, -PI / 2).cyl(.17, .06, 12, .02); }) };
    for (const f of [0, 1]) D['fin' + q + f] = { p: 'torso', at: [s * (.55 + f * .35), 2.25 - f * .55, -1.45], geo: kit(k => { k.set('metalD').at(0, .85, -.12).plate([[-.18, -.85], [.18, -.85], [.13, .7], [0, 1.0], [-.13, .7]], .09, .03); k.energy(6).at(0, .8, -.18).box(.09, 1.25, .04, .01); k.set('bone').at(0, .1, -.05).box(.42, .5, .2, .05); }) };
    // --- legs ---
    D['skirt' + q] = { p: 'hips', at: [s * 1.3, .3, .1], geo: kit(k => { k.push(0, 0, 0, 0, s * PI / 2, 0); k.set('bone').at(0, -.62, .34, -.12).plate([[-.68, .62], [.68, .62], [.82, -.2], [.45, -.85], [-.45, -.85], [-.82, -.2]], .24, .07); k.set('orange').at(0, -.2, .5, -.12).box(.9, .14, .06, .02); k.set('black').at(0, -.75, .47, -.12).box(.5, .08, .08, .02); k.pop(); k.set('frame').at(s * .1, 0, 0).box(.4, .3, .8, .06); }) };
    D['thigh' + q] = { p: 'hips', at: [s * HX, -.05, 0], geo: kit(k => {
      k.set('steel').at(0, 0, 0, 0, 0, PI / 2).cyl(.5, .8, 18, .07); k.set('frame').at(0, -1.05, -.05).box(.62, 1.9, .74, .1); k.set('bone').at(0, -1.0, .3, -.03).box(.92, 1.55, .5, .12, { bx: .8 }); k.set('bone2').at(s * .4, -1.0, -.05).box(.24, 1.4, .8, .07); k.set('orange').at(s * .2, -.5, .56, -.03).box(.34, .14, .05, .02); k.set('black').at(0, -1.45, .55, -.03).box(.5, .08, .08, .02); k.set('steel').at(0, -L1, 0, 0, 0, PI / 2).cyl(.44, 1, 18, .07); k.set('black').at(s * .52, -L1, 0, 0, 0, PI / 2).cyl(.28, .1, 14, .03); k.set('rubber').at(0, 0, 0).tube([[-s * .3, -.3, -.35], [-s * .42, -1, -.55], [-s * .3, -1.8, -.4]], .07); k.set('metalD').at(0, -1, -.45).box(.5, 1.1, .2, .06);
    }) };
    D['shin' + q] = { p: 'thigh' + q, at: [0, -L1, 0], geo: kit(k => {
      k.set('frame').at(0, -1.1, -.08).box(.55, 2, .66, .1); k.set('bone').at(0, .1, .42, -.12).plate([[-.44, -.45], [.44, -.45], [.5, .2], [.26, .52], [-.26, .52], [-.5, .2]], .36, .09); k.set('orange').at(0, .14, .62, -.12).box(.3, .3, .06, .03);
      k.set('bone').at(0, -1.12, .3, .05).plate([[-.36, -1], [.36, -1], [.56, -.1], [.48, .68], [-.48, .68], [-.56, -.1]], .5, .12); k.set('black').at(0, -1.0, .57, .05).box(.1, 1.1, .06, .02); k.set('bone2').at(0, -1.0, -.46, -.08).box(.72, 1.35, .46, .1, { bx: .7 }); k.set('metalD').at(0, -1.62, -.62, -2.6).nozzle(.17, .27, .4, .05, 12); k.energy(4).at(0, -1.62, -.62, -2.6).cyl(.14, .06, 10, .02); k.mirrorX(e => { k.set('steel').at(e * .37, -1.1, -.05).cyl(.075, 1.5, 8, .02); }); k.energy(3).at(s * .37, -.75, .22).box(.05, .5, .1, .01); k.set('steel').at(0, -L2, 0, 0, 0, PI / 2).cyl(.32, .82, 16, .05);
    }) };
    D['foot' + q] = { p: 'shin' + q, at: [0, -L2, 0], geo: kit(k => {
      k.set('frame').at(0, -.2, .05).box(.56, .42, .9, .08); k.set('bone').at(0, -.14, .52, .32).box(.86, .3, 1.05, .1, { tx: .74 }); k.mirrorX(e => { k.set('black').at(e * .27, -.48, .95, 0, e * .08, 0).box(.44, .27, 1.05, .07, { tz: .72, sz: -.12 }); k.set('steel').at(e * .27, -.36, 1.12, .2, e * .08, 0).box(.36, .14, .5, .04); }); k.set('black').at(0, -.48, -.55).box(.66, .27, .72, .07); k.set('bone2').at(0, -.24, -.55, -.25).box(.56, .24, .6, .06); k.set('metalD').at(0, -.5, .2).box(.8, .2, .8, .05); k.set('steel').at(s * .42, -.05, 0, 0, 0, PI / 2).cyl(.2, .1, 12, .03);
    }) };
    const LS = LY ? .82 : BA ? 1.22 : RO ? .92 : 1; for (const [n, a, b] of [['thigh', 1.16, 1.2], ['shin', 1.2, 1.2], ['foot', 1.24, 1.18], ['fore', 1.12, 1], ['arm', 1.12, 1.12]]) D[n + q].geo.scale(a * (n === 'fore' ? 1 : LS), 1, b * (n === 'fore' ? 1 : LS));
  }
  // frame-specific armour is modelled on top of (or instead of) the reference parts
  const add = (n, fn) => { const g = D[n].geo, h = kit(fn), out = g.clone(); for (const a of ['position', 'normal', 'uv', 'aCol', 'aMat']) { const A = g.attributes[a], B = h.attributes[a], arr = new A.array.constructor(A.array.length + B.array.length); arr.set(A.array); arr.set(B.array, A.array.length); const C = a === 'aMat' ? new THREE.Float16BufferAttribute(0, 4) : new THREE.BufferAttribute(arr, A.itemSize, A.normalized); if (a === 'aMat') { C.array = arr; C.count = arr.length / 4; } out.setAttribute(a, C); } D[n].geo = out; };
  if (LY) {
    D.torso.geo.scale(.84, 1, .92); D.hips.geo.scale(.86, 1, .9);
    D.head.geo = kit(k => { k.set('frame').at(0, .02, 0).box(.5, .4, .6, .07); k.set('bone').at(0, .34, .12, .1).plate([[-.34, -.2], [.34, -.2], [.26, .22], [-.26, .22]], 1.3, .08); k.set('bone').at(0, .3, .95, .16).box(.42, .28, .8, .08, { tx: .5, tz: .7 }); k.set('black').at(0, .2, .72).box(.62, .16, .5, .04); k.energy(12).at(0, .22, .98).box(.5, .06, .06, .012); k.mirrorX(s => { k.energy(9).at(s * .32, .24, .7, 0, s * .5, 0).box(.05, .06, .34, .01); k.set('bone').at(s * .36, .62, -.45, -.95, 0, s * -.28).plate([[-.1, -.4], [.12, -.4], [.05, 1.5], [-.02, 1.7]], .07, .02); k.set('orange').at(s * .3, .5, -.1, -.95, 0, s * -.28).box(.05, .5, .1, .01); }); });
    for (const [q, s] of [[0, 1], [1, -1]]) {
      D['pauld' + q].geo = kit(k => { k.set('frame').at(s * .5, .1, 0).box(.9, .42, 1.1, .08); k.set('steel').at(s * .5, -.1, 0, PI / 2).cyl(.36, 1.3, 16, .05); k.push(s * .7, .35, -.1, 0, 0, s * -.34); k.set('bone').at(0, 0, 0, PI / 2, 0, 0).plate(s > 0 ? [[-.75, 1], [.5, .9], [.95, -.2], [1.05, -2.2], [.3, -1.3], [-.7, -1]] : [[.7, -1], [-.3, -1.3], [-1.05, -2.2], [-.95, -.2], [-.5, .9], [.75, 1]], .22, .06); k.set('orange').at(s * .35, .15, .1).box(.14, .06, 1.2, .02); k.energy(4).at(s * .98, .02, -.7).box(.05, .08, 1.3, .01); k.pop(); k.set('bone2').at(s * 1.15, -.35, 0, 0, 0, s * .1).box(.16, .8, .9, .05, { bz: .5 }); });
      D['skirt' + q].geo = kit(k => { k.push(s * .1, 0, 0, 0, s * PI / 2, 0); k.set('bone').at(0, -.45, .2, -.14).plate([[-.42, .45], [.42, .45], [.3, -.5], [0, -.95], [-.3, -.5]], .16, .05); k.set('orange').at(0, -.1, .3, -.14).box(.4, .1, .05, .01); k.pop(); });
      add('bst' + q, k => { k.set('bone').at(s * .3, .75, -.55, -.75, 0, s * -.5).plate([[-.2, -.7], [.3, -.7], [.18, 1.3], [0, 1.9], [-.12, 1.2]], .1, .03); k.energy(5).at(s * .42, .95, -.75, -.75, 0, s * -.5).box(.05, 1.4, .05, .01); });
      add('shin' + q, k => { k.set('bone').at(0, -.55, -.62, .3).plate([[-.1, -.8], [.1, -.8], [.06, .9], [-.06, .9]], .6, .04); k.energy(4).at(s * .5, -1.1, .1).box(.04, 1, .08, .01); });
    }
    add('torso', k => { k.mirrorX(s => { k.set('black').at(s * .62, 2.05, 1.02, .2, s * .3, 0).box(.7, .3, .5, .05); k.set('bone').at(s * .5, 2.3, .85, .35, s * .3, 0).box(.8, .16, .9, .05, { tz: .7 }); }); k.set('orange').at(0, 1.35, 1.42, .16).box(.1, 1, .1, .02); });
  }
  if (BA) {
    D.torso.geo.scale(1.12, 1.02, 1.1); D.hips.geo.scale(1.14, 1, 1.14);
    D.head.geo = kit(k => { k.set('frame').at(0, -.05, 0).box(1, .5, 1, .1); k.set('bone').at(0, .22, -.05).box(1.15, .5, 1.25, .12, { tx: .72, tz: .8 }); k.set('black').at(0, .16, .52).box(.95, .2, .24, .04); k.energy(10).at(-.2, .16, .65).cyl(.11, .08, 14, .02); k.energy(10).at(.12, .16, .65).box(.26, .06, .05, .01); k.set('bone2').at(0, -.1, .55, .2).box(.8, .28, .4, .06); k.set('orange').at(0, .5, -.05).box(.24, .08, 1, .02); k.set('metalD').at(.45, .8, -.4).cube(.05, 1.1, .05); });
    for (const [q, s] of [[0, 1], [1, -1]]) {
      add('pauld' + q, k => { k.set('bone').at(s * .75, .9, 0, 0, 0, s * -.2).box(2.1, .4, 2.7, .13, { tx: .86, tz: .86 }); k.push(s * 1.72, -.15, 0, 0, s * PI / 2, 0); k.set('bone').at(0, 0, 0, -.1).plate([[-1.45, 1.05], [1.45, 1.05], [1.5, -.6], [1, -1.6], [-1, -1.6], [-1.5, -.6]], .34, .1); k.set('orange').at(0, .55, .2, -.1).box(2.3, .24, .1, .03); k.set('bone2').at(0, -.55, .2, -.1).box(1.5, .9, .14, .05); for (const e of [-1, 1]) k.set('steel').at(e * 1.15, .75, .22, PI / 2).cyl(.12, .12, 10, .02); for (let i = 0; i < 5; i++) k.set(i % 2 ? 'black' : 'yellow').at((i - 2) * .3, -1.2, .22, -.1).box(.3, .14, .06, .01); k.pop(); });
      add('thigh' + q, k => { k.set('bone').at(s * .72, -1, .05).box(.3, 1.7, 1.2, .1, { bz: .8 }); k.set('orange').at(s * .88, -.6, .05).box(.05, .16, .8, .02); });
      add('shin' + q, k => { k.set('bone').at(0, -1.05, .78, .05).plate([[-.55, -1.05], [.55, -1.05], [.75, .1], [.5, .75], [-.5, .75], [-.75, .1]], .34, .1); k.set('black').at(0, -.8, .97, .05).box(.6, .1, .08, .02); k.at(0, -1.05, .97, .05).box(.6, .1, .08, .02); k.set('bone2').at(s * .72, -1.15, .1).box(.26, 1.5, 1, .08); });
      add('foot' + q, k => { k.set('bone').at(0, -.12, .75, .3).box(1.35, .34, 1.1, .1, { tx: .8 }); k.set('black').at(0, -.5, 1.35).box(1.25, .26, .7, .07, { tz: .8 }); });
      add('skirt' + q, k => { k.push(s * .3, 0, 0, 0, s * PI / 2, 0); k.set('bone').at(0, -.8, .36, -.12).plate([[-.95, .8], [.95, .8], [1.05, -.3], [.6, -1.1], [-.6, -1.1], [-1.05, -.3]], .24, .07); k.set('bone2').at(0, -.8, .52, -.12).box(1, .8, .1, .03); k.pop(); });
    }
    add('torso', k => { k.set('bone').at(0, 2.55, .95, -.35).box(2, .3, .9, .09); k.mirrorX(s => { k.set('bone').at(s * .95, 1.35, 1.35, .05, s * .3, 0).plate([[-.75, -.85], [.6, -.85], [.85, .3], [.6, .8], [-.75, .8]], .34, .09); k.set('orange').at(s * 1, 1.75, 1.56, .05, s * .3, 0).box(.9, .14, .08, .02); k.set('metalD').at(s * 1.35, 2.9, -1.6, -.12).cyl(.2, 1.7, 14, .04); k.set('black').at(s * 1.35, 3.85, -1.72, -.12).nozzle(.2, .27, .3, .05, 12); }); });
  }
  if (F === 'vanguard') add('torso', k => { // command set: masts and a dish
    k.set('metalD').at(-.95, 3.7, -1.55, -.1).cyl(.05, 2.6, 8, .01); k.set('orange').at(-.95, 4.6, -1.64, -.1).cyl(.09, .3, 8, .02); k.set('metalD').at(-.6, 3.4, -1.55, -.1).cyl(.035, 1.8, 6, .01); k.set('bone').at(.8, 3.2, -1.6, -1.1, 0, .2).cyl(.62, .1, 22, .04, .3); k.set('steel').at(.8, 2.9, -1.6).cyl(.1, .6, 10, .02); k.energy(6).at(.84, 3.34, -1.72, -1.1, 0, .2).cyl(.1, .16, 10, .02);
  });
  if (RO) { // lacquered plate, crested helm, long tassets, a sheathed greatsword across the back
    D.torso.geo.scale(.92, 1, .94); D.hips.geo.scale(.9, 1, .95);
    D.head.geo = kit(k => {
      k.set('frame').at(0, .02, 0).box(.58, .42, .66, .08); k.set('bone').at(0, .46, -.04).cyl(.58, .5, 18, .12, .3); k.set('bone').at(0, .3, .1).box(.98, .14, 1.15, .05); k.set('bone2').at(0, .02, .48, .12).plate([[-.36, .16], [.36, .16], [.28, -.2], [.1, -.42], [-.1, -.42], [-.28, -.2]], .26, .06); k.energy(13).at(0, .2, .62).box(.6, .07, .06, .012);
      k.set('orange').at(0, .55, .56, -.1).cyl(.14, .1, 14, .03); k.mirrorX(s => { k.set('orange').at(s * .1, .62, .5, -.12, 0, 0).plate(s > 0 ? [[0, 0], [.3, .12], [.62, .55], [.78, 1.35], [.5, .78], [.2, .36], [0, .24]] : [[0, 0], [0, .24], [-.2, .36], [-.5, .78], [-.78, 1.35], [-.62, .55], [-.3, .12]], .08, .025);
        for (let i = 0; i < 3; i++) k.set(i % 2 ? 'bone2' : 'bone').at(s * (.6 + i * .13), .2 - i * .2, -.18, 0, s * .25, s * .55).box(.09, .3, .9 - i * .06, .025); }); for (let i = 0; i < 3; i++) k.set(i % 2 ? 'bone2' : 'bone').at(0, .2 - i * .2, -.66 - i * .12, .5).box(1.05 + i * .16, .3, .09, .025);
    });
    for (const [q, s] of [[0, 1], [1, -1]]) {
      D['pauld' + q].geo = kit(k => { k.set('frame').at(s * .5, .1, 0).box(.95, .45, 1.3, .08); k.set('steel').at(s * .5, -.1, 0, PI / 2).cyl(.38, 1.5, 16, .05); k.set('bone').at(s * .5, .48, 0, 0, 0, s * -.2).box(1.5, .3, 1.9, .1, { tx: .8, tz: .84 }); k.set('orange').at(s * .45, .66, 0, 0, 0, s * -.2).box(.2, .08, 1.5, .02);
        for (let i = 0; i < 4; i++) { const x = s * (1.22 + i * .13), y = .12 - i * .5; k.set(i % 2 ? 'bone2' : 'bone').at(x, y, 0, 0, 0, s * .26).box(.16, .58, 2.15 - i * .06, .05); k.set('orange').at(x + s * .09, y - .2, 0, 0, 0, s * .26).box(.04, .07, 1.85, .01); } k.energy(4).at(s * 1.18, .42, 0, 0, 0, s * .26).box(.05, .06, 1.6, .01); });
      D['skirt' + q].geo = kit(k => { k.set('frame').at(s * .1, 0, 0).box(.4, .3, .8, .06); for (let i = 0; i < 3; i++) { k.set(i % 2 ? 'bone2' : 'bone').at(s * (.28 + i * .12), -.4 - i * .52, .06, 0, 0, s * .16).box(.14, .62, 1.35 + i * .1, .05); k.set('orange').at(s * (.37 + i * .12), -.6 - i * .52, .06, 0, 0, s * .16).box(.04, .06, 1.1, .01); } });
      add('fore' + q, k => { k.set('bone').at(s * .5, .06, .2, 0, s * -.1, 0).plate(s > 0 ? [[-.1, -.5], [.12, -.3], [.16, .55], [0, .75], [-.1, .4]] : [[.1, -.5], [.1, .4], [0, .75], [-.16, .55], [-.12, -.3]], 1.5, .05); k.set('orange').at(0, .55, .7).box(.12, .06, 1.2, .015); });
      add('shin' + q, k => { k.set('bone2').at(0, .35, .58, -.35).plate([[-.3, -.4], [.3, -.4], [.16, .5], [0, 1.0], [-.16, .5]], .2, .05); k.set('orange').at(0, -.55, .62, .05).box(.7, .08, .08, .02); k.at(0, -1.35, .62, .05).box(.62, .08, .08, .02); });
    }
    add('hips', k => { for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { k.set(i % 2 ? 'bone2' : 'bone').at(s * .5, -.35 - i * .55, -1.2 - i * .16, .28).box(.85 - i * .06, .64, .13, .05); k.set('orange').at(s * .5, -.56 - i * .55, -1.32 - i * .16, .28).box(.66, .06, .05, .01); } });
    add('torso', k => {
      for (let i = 0; i < 3; i++) { k.set(i % 2 ? 'bone' : 'bone2').at(0, .95 - i * .24, 1.0 - i * .1, -.2).box(1.9 - i * .18, .22, .16, .04); } k.set('orange').at(0, 2.16, 1.3, .3).box(1.5, .09, .1, .02);
      k.push(.1, 1.75, -2.35, .08, 0, -.72); k.set('bone').at(0, -.7, 0).box(.62, 5, .3, .1, { bx: .7 }); k.set('orange').at(0, 1.5, 0).box(.7, .24, .38, .05); k.at(0, -2.9, 0).box(.54, .3, .36, .05); for (const y of [.5, -.6, -1.7]) k.set('bone2').at(0, y, 0).box(.68, .16, .36, .04); k.set('steel').at(0, 2.0, 0).box(1.35, .18, .5, .05); k.set('black').at(0, 2.95, 0).cyl(.15, 1.7, 12, .03); for (let i = 0; i < 4; i++) k.set('bone2').at(0, 2.4 + i * .36, 0).cyl(.18, .1, 12, .02); k.set('orange').at(0, 3.86, 0).cyl(.22, .24, 12, .05); k.energy(6).at(.32, -.7, 0).box(.04, 4.2, .1, .01); k.pop();
    });
  }
  if (LB) { // hooded optics, twin siege barrels on the spine, ammunition drums, ground spades
    D.torso.geo.scale(.96, 1, 1.02);
    D.head.geo = kit(k => {
      k.set('frame').at(0, 0, 0).box(.8, .5, .8, .08); k.set('bone').at(0, .36, .1).box(1.25, .62, 1.7, .12, { tx: .72, tz: .88 }); k.set('black').at(0, .32, .95).box(1.05, .46, .2, .05); k.set('steel').at(-.12, .32, 1.1, PI / 2).cyl(.27, .4, 20, .04); k.energy(12).at(-.12, .32, 1.31, PI / 2).cyl(.19, .04, 18, .01); k.energy(9).at(.32, .42, 1.06, PI / 2).cyl(.08, .06, 10, .01); k.at(.32, .22, 1.06, PI / 2).cyl(.06, .06, 10, .01);
      k.set('bone').at(0, .72, .25, .06).box(1.1, .12, 1.95, .04); k.set('orange').at(0, .8, .2, .06).box(.22, .06, 1.3, .015); k.set('steel').at(.78, .5, .1, PI / 2).cyl(.17, 1.5, 14, .04); k.energy(8).at(.78, .5, .87, PI / 2).cyl(.11, .04, 12, .01); k.set('metalD').at(-.68, 1.0, -.4).cube(.05, 1.3, .05);
    });
    for (const [q, s] of [[0, 1], [1, -1]]) {
      D['pauld' + q].geo = kit(k => { k.set('frame').at(s * .5, .1, 0).box(1, .5, 1.4, .1); k.set('steel').at(s * .55, -.1, 0, PI / 2).cyl(.4, 1.6, 16, .05);
        if (!q) { k.set('olive').at(s * .95, .2, -.05, PI / 2).cyl(.82, 1.7, 22, .1); k.set('bone').at(s * .95, .2, .86, PI / 2).cyl(.62, .12, 20, .04); k.set('bone').at(s * .95, .2, -.95, PI / 2).cyl(.62, .12, 20, .04); for (const z of [-.5, .4]) k.set('steel').at(s * .95, .2, z, PI / 2).cyl(.87, .14, 22, .03); k.set('orange').at(s * .95, .2, -.05, PI / 2).cyl(.85, .22, 22, .02); }
        else { k.push(s * 1.3, -.1, .1, 0, s * PI / 2, 0); k.set('bone').at(0, 0, 0, -.2).plate([[-1.35, 1.1], [1.05, 1.1], [1.35, .3], [1.05, -1.7], [-.8, -1.7], [-1.35, -.5]], .3, .09); k.set('bone2').at(-.1, -.4, .19, -.2).box(1.5, 1.3, .12, .04); k.set('orange').at(-.05, .7, .2, -.2).box(1.8, .2, .08, .02); k.set('black').at(-.1, -.4, .27, -.2).box(1.1, .1, .06, .01); k.pop(); } });
      D['skirt' + q].geo = kit(k => { k.set('frame').at(s * .1, 0, 0).box(.4, .3, .8, .06); k.set('bone').at(s * .36, -.42, .05).box(.42, .8, 1.25, .08); k.set('bone2').at(s * .6, -.42, .05).box(.08, .55, .95, .03); for (let i = 0; i < 3; i++) k.set('brass').at(s * .4, .04, -.3 + i * .34).cyl(.11, .34, 10, .04, .06); });
      add('shin' + q, k => { k.set('steel').at(0, -1.1, -.85, .2).cyl(.13, 1.7, 12, .03); k.set('bone').at(0, -1.95, -1.15, .5).plate([[-.5, .6], [.5, .6], [.62, -.2], [0, -.75], [-.62, -.2]], .2, .06); k.set('orange').at(0, -1.7, -1.24, .5).box(.6, .1, .08, .02); k.energy(3).at(s * .5, -1, .2).box(.05, .8, .1, .01); });
      add('foot' + q, k => { k.set('bone').at(0, -.2, .6, .22).box(1.15, .3, 1.2, .1, { tx: .8 }); k.mirrorX(e => { k.set('black').at(e * .55, -.5, .75, 0, e * .4, 0).box(.3, .24, 1.3, .06, { tz: .7 }); }); });
    }
    add('torso', k => {
      k.set('bone').at(0, 2.35, 1.0, -.3).box(2.1, .24, .9, .07); k.set('orange').at(0, 1.2, 1.42, .16).box(.7, .12, .1, .02); k.set('frame').at(0, 2.5, -2.05, -.2).box(1.9, .8, .7, .1); k.set('bone').at(0, 3.0, -2.2, -.2).box(1.7, .5, .8, .1);
      k.mirrorX(s => { k.push(s * .48, 2.6, -2.15, -.2, 0, s * -.05); k.set('metalD').at(0, 1.7, 0).cyl(.27, 3.9, 16, .05); k.set('steel').at(0, .7, 0).cyl(.36, .5, 16, .05); k.set('bone').at(0, 1.6, -.1).box(.62, 1.2, .5, .08); for (let i = 0; i < 4; i++) k.set('steel').at(0, 2.4 + i * .28, 0).cyl(.33, .1, 16, .02); k.energy(4).at(0, 1.6, -.38).box(.1, 1, .06, .01); k.set('black').at(0, 3.75, 0).cyl(.38, .7, 16, .06); k.set('orange').at(0, 3.42, 0).cyl(.39, .1, 16, .02); k.energy(5).at(0, 4.12, 0).cyl(.2, .05, 14, .01); k.pop(); });
    });
  }
  return D;
}
// Paint: every body colour is swapped in place, so changing a scheme costs nothing at run time.
export const PAINTS = {
  foundry: { name: 'Factory', c: {} },
  nightwatch: { name: 'Nightwatch', c: { bone: [[.035, .042, .06], .36, .35], bone2: [[.10, .115, .15], .42, .35], orange: [[.05, .5, .62], .35, .2] } },
  arctic: { name: 'Arctic', c: { bone: [[.86, .9, .94], .34, .05], bone2: [[.30, .40, .50], .42, .12], orange: [[.03, .20, .60], .36, .2] } },
  crimson: { name: 'Crimson', c: { bone: [[.40, .018, .016], .32, .25], bone2: [[.075, .07, .075], .42, .4], orange: [[.85, .72, .5], .4, .2] } },
  hazard: { name: 'Hazard', c: { bone: [[.86, .46, .02], .4, .1], bone2: [[.05, .05, .052], .5, .3], orange: [[.03, .03, .032], .45, .3] } },
  verdigris: { name: 'Verdigris', c: { bone: [[.045, .20, .16], .38, .4], bone2: [[.36, .22, .08], .32, .9], orange: [[.70, .46, .17], .26, 1] } },
  ultraviolet: { name: 'Ultraviolet', c: { bone: [[.15, .035, .34], .34, .4], bone2: [[.58, .55, .66], .4, .15], orange: [[.95, .12, .45], .36, .2] } },
  chrome: { name: 'Mirror', c: { bone: [[.82, .84, .87], .10, 1], bone2: [[.24, .25, .27], .2, 1], orange: [[.86, .06, .025], .3, .3] } },
  ember: { name: 'Ember', c: { bone: [[.055, .05, .048], .5, .3], bone2: [[.62, .13, .02], .4, .2], orange: [[.95, .62, .10], .34, .3] } },
  dune: { name: 'Dune', c: { bone: [[.60, .42, .22], .55, .08], bone2: [[.20, .12, .07], .5, .1], orange: [[.10, .36, .42], .4, .2] } },
  jade: { name: 'Jade', c: { bone: [[.10, .34, .20], .3, .2], bone2: [[.72, .70, .60], .4, .08], orange: [[.80, .58, .20], .25, 1] } },
  hellforged: { name: 'Hellforged', c: { bone: [[.030, .028, .034], .26, .85], bone2: [[.30, .018, .010], .3, .5], orange: [[1, .26, .03], .3, .2] } },
  veteran: { name: 'Veteran', c: { bone: [[.15, .17, .09], .62, .12], bone2: [[.07, .075, .06], .55, .3], orange: [[.88, .80, .62], .5, .1] } },
  aurora: { name: 'Aurora', c: { bone: [[.02, .34, .42], .16, .9], bone2: [[.36, .06, .46], .2, .9], orange: [[.25, 1, .62], .25, .5] } },
  apex: { name: 'Apex', c: { bone: [[.018, .018, .02], .12, 1], bone2: [[.92, .92, .95], .16, .3], orange: [[1, .03, .06], .2, .4] } },
  cain: { name: 'Cain', hide: 1, c: { bone: [[.022, .02, .024], .3, .85], bone2: [[.24, .010, .012], .3, .5], orange: [[.62, .60, .56], .3, .3] } },
  gold: { name: 'Sovereign', c: { bone: [[.90, .56, .16], .17, 1], bone2: [[.045, .04, .04], .3, .6], orange: [[.80, .80, .78], .15, 1] } },
};
const enc = c => c.map(v => Math.min(255, Math.round(Math.sqrt(v) * 255))), H16 = v => typeof Float16Array !== 'undefined' ? v : THREE.DataUtils.toHalfFloat(v); // three stores half floats as Float16Array where the browser has it
export const livery = (id, f) => PAINTS[id] && id !== 'foundry' ? PAINTS[id].c : FRAMES[f]?.c || {}; // unpainted, every machine wears its own colours
export function repaint(type, id, f) {
  const P = livery(id, f), map = new Map(); for (const n of ['bone', 'bone2', 'orange']) { const t = P[n] || PAL[n]; map.set(enc(PAL[n][0]).join(), [enc(t[0]), H16(t[1]), H16(t[2])]); }
  for (const n in type.parts) { const g = type.parts[n].mesh.geometry, C = g.attributes.aCol, M = g.attributes.aMat; const o = g.userData.o || (g.userData.o = [C.array.slice(), M.array.slice()]); C.array.set(o[0]); M.array.set(o[1]); for (let i = 0; i < C.count; i++) { const k = map.get(o[0][i * 4] + ',' + o[0][i * 4 + 1] + ',' + o[0][i * 4 + 2]); if (!k || o[1][i * 4 + 2]) continue; C.array.set(k[0], i * 4); M.array[i * 4] = k[1]; M.array[i * 4 + 1] = k[2]; } C.needsUpdate = M.needsUpdate = true; }
}
const PIST = [ // boneA, offsetA, boneB, offsetB, radius, sleeve length (offsets mirrored for side 1)
  ['thigh', [.12, -.7, -.62], 'shin', [.12, -.75, -.62], .1, 1.05], ['thigh', [-.2, -.7, -.6], 'shin', [-.2, -.75, -.6], .1, 1.05], ['hips', [.75, .55, .75], 'thigh', [.0, -.95, .62], .09, 1.0], ['shin', [.24, -1.35, -.5], 'foot', [.2, -.2, -.72], .085, .62], ['shin', [-.24, -1.35, -.5], 'foot', [-.2, -.2, -.72], .085, .62],
  ['torso', [1.3, 1.15, .75], 'arm', [-.1, -.85, .42], .085, .85], ['arm', [0, -.45, -.4], 'fore', [0, .15, -.45], .08, .7], ['torso', [.72, .55, .55], 'hips', [.72, .3, .5], .085, .55], ['torso', [.72, .55, -.6], 'hips', [.72, .3, -.55], .085, .55], ['torso', [1.0, 2.5, -1.0], 'pod', [.0, .3, -.5], .07, .4],
];
export const ARMW = ['vulcan', 'rail', 'shot', 'plasma', 'flame', 'blade'], SHW = ['missile', 'rocket', 'grapple'];
export const MUZZLE = { vulcan: 4.0, rail: 5.9, shot: 3.2, plasma: 3.4, flame: 3.4, blade: 5 };

export class Mech {
  constructor(tex, en = energy) {
    this.en = en; this.mat = uber(tex.armor, { scale: .30, instanced: true, env: 1.15, glow: en, seam: this.seam = { value: 0 } }); this.rigs = {}; this.paint = 'foundry'; this.setFrame('vanguard'); this.pist = new Pistons(this.mat, 44); this.swing = [0, 0]; this.swDir = [1, 1];
    this.hipYaw = 0; this.phase = 0; this.w = { run: 0, boost: 0, air: 0 }; this.crouch = new Spring(150, 15); this.leanX = new Spring(120, 17); this.leanZ = new Spring(120, 17); this.rec = [new Spring(320, 22), new Spring(320, 22)]; this.podRec = [new Spring(260, 20), new Spring(260, 20)]; this.torsoKick = new Spring(200, 18); this.spin = [0, 0]; this.spinV = [0, 0]; this.hatch = [0, 0]; this.pump = [0, 0]; this.od = 0; this.fl = { main: 0, jet: 0, side: 0 }; this.swap = [1, 1]; this.show = ['vulcan', 'shot']; this.flash = 0; this.dmg = 0; this.stepSide = 0; this.gimbal = [0, 0]; this.vPrev = new THREE.Vector3(); this.t = 0; this.idleTwist = 0; this.podShow = ['missile', 'rocket'];
  }
  size(k) { this.sc = FRAMES[this.frame].sc * k; this.rig.root.scale.setScalar(this.sc); }
  setFrame(f) { if (!FRAMES[f]) f = 'vanguard'; let r = this.rigs[f]; if (!r) { r = this.rigs[f] = new RigType(defs(f), this.mat, 2).spawn(); for (const q of [0, 1]) r.nodes['thigh' + q].rotation.order = 'ZXY'; repaint(r.type, this.paint, f); } this.frame = f; this.sc = FRAMES[f].sc; r.root.scale.setScalar(this.sc); r.root.visible = true; this.rig = r; this.n = r.nodes; }
  setPaint(p) { this.paint = PAINTS[p] ? p : 'foundry'; for (const f in this.rigs) repaint(this.rigs[f].type, this.paint, f); }
  slash(q) { this.swing[q] = 1; this.swDir[q] *= -1; }
  setWeapons(arms, pods) { this.next = arms; for (const q of [0, 1]) { if (this.show[q] !== arms[q]) { this.swap[q] = 0; } } this.podShow = pods; }
  nodeWorld(name, x, y, z, out) { return out.set(x, y, z).applyMatrix4(this.n[name].matrixWorld); }
  muzzle(q, out) { return this.nodeWorld('gun' + q, 0, 0, MUZZLE[this.show[q]] ?? 3, out); }
  // s: {pos, vel, yaw, pitch, aim:Vector3, ground, boosting, dash, jet, wish:{x,z}}
  update(dt, s) {
    this.t += dt; const n = this.n, W = this.w, v = s.vel, sp = Math.hypot(v.x, v.z) / this.sc, od = this.od; this.seam.value = od * (.85 + .15 * Math.sin(this.t * 23)) + (this.surge = Math.max(0, (this.surge || 0) - dt * 1.1)) * 2.6;
    // on open water it does not walk: it stands on its own thrust and carves
    const sea = G.world?.sea, wy = sea ? s.pos.y - sea.y(s.pos.x, s.pos.z) : 9, glide = sea && s.ground && wy < 1.2; if (glide && dt) sea.wake(this, s.pos.x, s.pos.z, v.x, v.z, 2.6 * this.sc, dt, s.boosting || s.dash > 0); else if (sea && s.jet && wy < 18 && Math.random() < dt * 30) { sea.stir(s.pos.x, s.pos.z, 4, 0, .22, -4 * (1 - wy / 18), .3); sea.mist(s.pos.x, s.pos.z, 3.5, 1, 4); }
    const wa = s.ground ? 0 : 1, wb = glide ? .55 + .45 * clamp(sp / 24, 0, 1) : s.ground && (s.boosting || s.dash > 0) && sp > 20 ? 1 : 0, wr = s.ground && !wb && sp > 2 ? clamp(sp / 16, 0, 1) : 0;
    W.air = damp(W.air, wa, 14, dt); W.boost = damp(W.boost, wb, 13, dt); W.run = damp(W.run, wr, 13, dt);
    // hips follow travel direction; walk backwards rather than spin round
    let dir = 1, ty = s.yaw; if (sp > 3) { const my = Math.atan2(v.x, v.z), d = wrapPi(my - s.yaw); if (Math.abs(d) > 1.9) { dir = -1; ty = my + PI; } else ty = my; ty = s.yaw + clamp(wrapPi(ty - s.yaw), -1.05, 1.05); } else if (Math.abs(wrapPi(s.yaw - this.hipYaw)) < .5 && !this.turning) ty = this.hipYaw;
    const hd = wrapPi(ty - this.hipYaw); this.turning = sp <= 3 && Math.abs(hd) > .06; this.hipYaw = dampAngle(this.hipYaw, ty, sp > 3 ? 13 : 8, dt); const turnStep = this.turning ? 1 : 0; W.turn = damp(W.turn || 0, turnStep, 12, dt);
    // acceleration-driven lean
    const cy = Math.cos(this.hipYaw), sy = Math.sin(this.hipYaw), ax = (v.x - this.vPrev.x) / Math.max(dt, .001), az = (v.z - this.vPrev.z) / Math.max(dt, .001); this.vPrev.copy(v); const af = ax * sy + az * cy, as = ax * cy - az * sy, vf = v.x * sy + v.z * cy, vs = v.x * cy - v.z * sy;
    this.leanX.t = clamp(af * .0011 + vf * .0045 * (1 + W.boost * .6), -.42, .5) + W.air * clamp(vf * .002, -.2, .2); this.leanZ.t = clamp(-as * .0011 - vs * .005, -.4, .4); this.leanX.step(dt); this.leanZ.step(dt); this.crouch.step(dt); this.torsoKick.step(dt);
    // gait
    const cyc = 10.5, p0 = this.phase; this.phase += (sp / cyc * dir + turnStep * 1.3) * dt; const root = this.rig.root; root.position.copy(s.pos); root.rotation.y = this.hipYaw;
    const bob = Math.abs(Math.sin(this.phase * PI * 2)) * .34 * W.run, breathe = Math.sin(this.t * 1.7) * .035; const hipH = 4.55 + bob - .1 * W.run - W.boost * 1.05 - clamp(this.crouch.x, -.6, 1.9) + breathe * (1 - W.run) + W.air * .15 - (this.pose ? this.pose.cr * this.pose.w : 0);
    n.hips.position.y = hipH; n.hips.rotation.set(this.leanX.x, 0, this.leanZ.x + Math.sin(this.phase * PI * 2) * .035 * W.run); n.hips.updateMatrix(); _m2.copy(n.hips.matrix).invert();
    for (const q of [0, 1]) {
      const sd = q ? -1 : 1, ph = ((this.phase + q * .5) % 1 + 1) % 1, half = clamp(sp / cyc * 1.35, .5, 1) * 2.45 * W.run + W.turn * .25; let fz, fy = 0, pit = 0; if (ph < .5) { fz = lerp(half, -half, ph * 2); pit = ph > .36 ? (ph - .36) * 3 : 0; } else { const u = (ph - .5) * 2; fz = lerp(-half, half, u * u * (3 - 2 * u)); fy = Math.sin(u * PI) * (1.5 * W.run + W.turn * .5); pit = lerp(.55, -.45, u); }
      if (W.run + W.turn > .4) { const o = ((p0 + q * .5) % 1 + 1) % 1; if ((dir > 0 ? (o > .5 && ph < .5) : (o < .5 && ph > .5 && sp > 3))) this.step(q, sp); }
      let x = sd * (1.3 - W.run * .25), y = ANK + fy, z = fz + (1 - W.run) * (q ? -.3 : .35), rp = pit * W.run * dir;
      const bz = q ? -1.75 : 1.35, bx = sd * 1.5 + clamp(-vs * .008, -.5, .5); x = lerp(x, bx, W.boost); y = lerp(y, ANK + .12 + (q ? .22 : 0), W.boost); z = lerp(z, bz, W.boost); rp = lerp(rp, q ? .35 : -.12, W.boost);
      const fall = smooth(8, -26, v.y), tuck = q ? .55 : 0; x = lerp(x, sd * 1.25, W.air); y = lerp(y, .95 + tuck + (1 - fall) * .25, W.air); z = lerp(z, lerp(-1.1 - tuck * 1.2, .55 - tuck * 1.6, fall) - clamp(vf * .012, -.6, .8), W.air); rp = lerp(rp, lerp(.85, .1, fall), W.air);
      this.leg(q, _a.set(x, y, z).applyMatrix4(_m2), rp); n['skirt' + q].rotation.z = sd * clamp(.06 + Math.abs(n['thigh' + q].rotation.z) * .5 + W.boost * .22 + od * .12, 0, .6); n['skirt' + q].rotation.x = n['thigh' + q].rotation.x * .32;
    }
    // torso: twist to aim, counter-lean, recoil
    const tw = wrapPi(s.yaw - this.hipYaw); n.torso.rotation.set(-s.pitch * .32 - this.leanX.x * .45 - this.torsoKick.x * .12, tw, -this.leanZ.x * .35 + Math.sin(this.phase * PI * 2) * .03 * W.run); const X = this.pose; if (X) { n.torso.rotation.x += X.pit * X.w; n.torso.rotation.y += X.tw * X.w; } n.torso.position.y = 1 + breathe * .4;
    n.head.rotation.set(clamp(-s.pitch * .5, -.5, .5), clamp(tw * .15, -.3, .3), 0);
    for (const q of [0, 1]) {
      const sd = q ? -1 : 1, r = this.rec[q].step(dt); n['arm' + q].rotation.set(.32 - s.pitch * .3 + r * .22 + W.boost * .15 + Math.sin(this.phase * PI * 2 + q * PI) * .05 * W.run, 0, sd * (.1 + W.air * .1 + od * .06)); const pr = this.podRec[q].step(dt); n['pod' + q].rotation.x = -s.pitch * .5 - pr * .18; n['pod' + q].position.z = -.75 - pr * .22;
      n['pauld' + q].rotation.z = sd * (.03 + od * .26 + W.boost * .07 + r * .03); n['pauld' + q].position.y = 1.85 + od * .22 + r * .06; n['pauld' + q].rotation.x = -this.leanX.x * .3 - r * .06;
      this.swap[q] = Math.min(1, this.swap[q] + dt * 7); if (this.next && this.show[q] !== this.next[q] && this.swap[q] >= .5) this.show[q] = this.next[q]; const sw = Math.sin(this.swap[q] * PI); n['gun' + q].position.set(0, -.12 - sw * .9, 1.35 - r * .55 - sw * .8);
      for (const w of ARMW) n[w + q].visible = this.show[q] === w; for (const w of SHW) n[w + q].visible = this.podShow[q] === w;
      this.spinV[q] = damp(this.spinV[q], 0, 2.2, dt); this.spin[q] += this.spinV[q] * dt; n['spin' + q].rotation.z = this.spin[q]; this.pump[q] = Math.max(0, this.pump[q] - dt * 3.4); n['pump' + q].position.z = 1.7 - Math.sin(this.pump[q] * PI) * .62; this.hatch[q] = Math.max(0, this.hatch[q] - dt * 1.4); n['hatch' + q].rotation.x = -Math.min(1, this.hatch[q] * 3) * 2.2;
      for (const f of [0, 1]) { const o = smooth(.1 + f * .25, .6 + f * .3, od); n['fin' + q + f].rotation.set(lerp(-.12, -.75 - f * .3, o), 0, sd * lerp(-.02, -.45 - f * .42, o)); n['fin' + q + f].scale.setScalar(lerp(.55, 1.25, o)); }
      this.gimbal[q] = damp(this.gimbal[q], clamp(vs * .012 * -1, -.5, .5), 10, dt); n['bst' + q].rotation.set(lerp(-.15, .62, Math.max(W.boost, clamp(sp / 60, 0, 1) * W.air)) - (s.jet ? .5 : 0) + Math.sin(this.t * 31 + q) * .012 * this.fl.main, 0, sd * .12 + this.gimbal[q]);
    }
    root.updateMatrixWorld(true);
    for (const q of [0, 1]) { // guns converge exactly on the aim point
      const f = n['fore' + q]; _b.setFromMatrixPosition(f.matrixWorld); _d.subVectors(s.aim, _b); if (_d.lengthSq() < 60) _d.set(Math.sin(s.yaw) * Math.cos(s.pitch), Math.sin(s.pitch), Math.cos(s.yaw) * Math.cos(s.pitch)); _d.normalize(); const p = Math.asin(_d.y), y = Math.atan2(_d.x, _d.z); const sw = this.swing[q] = Math.max(0, this.swing[q] - dt * 3.1), u = 1 - sw, D = this.swDir[q] * (q ? 1 : -1), k = sw > 0 ? Math.cos(smooth(.02, .55, u) * PI) * (1 - smooth(.7, 1, u)) : 0; const rest = this.show[q] === 'blade' && !sw ? .35 : 0; _q.setFromEuler(_e.set(-p - this.rec[q].x * .07 - rest - k * .25, y + k * 1.75 * D, sw > 0 ? D * 1.35 * (1 - smooth(.75, 1, u)) : 0, 'YXZ')); if (X && X.y[q] !== null) _q.slerp(_q2.setFromEuler(_e.set(-X.p[q], s.yaw + X.y[q], 0, 'YXZ')), X.w); f.parent.getWorldQuaternion(_q2).invert(); f.quaternion.copy(_q2.multiply(_q)); f.updateMatrixWorld(true);
    }
    this.flames(dt, s, sp);
    this.flash = Math.max(0, this.flash - dt * 7); drawRig(this.rig, this.flash * .7, this.dmg, 1); for (const [A, oa, B, ob, r, l] of PIST) for (const q of [0, 1]) { const m = q ? -1 : 1, na = n[A + q] || n[A], nb = n[B + q] || n[B]; if (B === 'pod' && !nb) continue; this.pist.put(_b.set(oa[0] * m, oa[1], oa[2]).applyMatrix4(na.matrixWorld).clone(), _a.set(ob[0] * m, ob[1], ob[2]).applyMatrix4(nb.matrixWorld).clone(), r * this.sc, l * this.sc); }
  }
  step(q, sp) { const f = this.n['foot' + q]; _b.setFromMatrixPosition(f.matrixWorld); this.crouch.kick(1.1); if (this.remote) G.audio.at('step', _b.x, _b.y, _b.z, .4); else { G.audio?.play('step', .34 + sp * .006, rand(.9, 1.08), q ? .12 : -.12); if (G.state === 'play') G.fx.addShake(.035); } G.fx.dust(_b.x, _b.y - ANK, _b.z, 0, 0, .7, 2); }
  leg(q, t, footPitch) {
    const n = this.n, sd = q ? -1 : 1, dx = t.x - sd * HX, dy = t.y + .05, dz = t.z, rz = Math.atan2(dx, -dy), dv = Math.hypot(dx, dy); let D = clamp(Math.hypot(dv, dz), 1.2, L1 + L2 - .03); const a0 = Math.atan2(-dz, dv), h = Math.acos(clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1)), k = PI - Math.acos(clamp((L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2), -1, 1));
    n['thigh' + q].rotation.set(a0 - h, sd * .1, rz); n['shin' + q].rotation.x = k; n['foot' + q].rotation.set(-(a0 - h + k) + footPitch - n.hips.rotation.x, 0, -rz * .8);
  }
  flames(dt, s, sp) {
    const f = this.fl, F = G.flames, n = this.n, od = this.od, e = this.en.value, bo = s.boosting || s.dash > 0; f.main = damp(f.main, (bo ? 1 : 0) + (s.dash > 0 ? .9 : 0) + od * .28 + (s.jet ? .75 : 0) + clamp(sp / 260, 0, .12), 20, dt); f.jet = damp(f.jet, s.jet ? 1 : s.ground ? 0 : .16, 20, dt); f.side = damp(f.side, s.dash > 0 ? 1 : 0, 26, dt); const c = [e.r * 1.5, e.g * 1.5, e.b * 1.5], fk = () => rand(.86, 1.14) * (1 + od * .75), wd = 1 + od * .55;
    for (const q of [0, 1]) { const sd = q ? -1 : 1; F.push(n['bst' + q].matrixWorld, sd * .05, -1.0, -.78, 0, -.88, -.48, .46 * wd, 5.6 * f.main * fk(), ...c); F.push(n['bst' + q].matrixWorld, sd * .05, -1.0, -.78, 0, -.88, -.48, .24 * wd, 7.6 * f.main * fk(), 1.6, 1.9, 2.3); F.push(n['shin' + q].matrixWorld, 0, -1.78, -.72, 0, -.86, -.5, .24, (2.9 * f.jet + 1.5 * f.main * (s.ground ? 1 : .6)) * fk(), ...c); F.push(n['vern' + q].matrixWorld, 0, 0, -.3, 0, 0, -1, .26, (3.4 * f.side + 1.1 * f.main) * fk(), ...c); F.push(n['foot' + q].matrixWorld, 0, -.55, 0, 0, -1, 0, .3, 2.2 * f.jet * fk(), ...c); }
    if (!this.remote) { const L = this.light || (this.light = (() => { const l = new THREE.PointLight(0x55aaff, 0, 34, 1.6); G.scene.add(l); return l; })()); L.position.copy(s.pos); L.position.y += 1.6; L.position.x -= Math.sin(s.yaw) * 5.5; L.position.z -= Math.cos(s.yaw) * 5.5; L.color.setRGB(e.r, e.g, e.b); L.intensity = 8 + 46 * f.main + od * 30; }
    if (f.main > .4 && Math.random() < dt * 90 * G.fx.p.mul) { const q = Math.random() < .5 ? 0 : 1; this.nodeWorld('bst' + q, 0, -2.6, -1.7, _b); G.fx.p.add(T.GLOW, _b.x, _b.y, _b.z, v3(s.vel.x * .3), rand(-4, 2), v3(s.vel.z * .3), .28, 1, 2.3, c[0] * .5, c[1] * .5, c[2] * .5); if (s.ground && Math.random() < .6) { this.nodeWorld('foot' + q, 0, -.5, -.3, _b); G.fx.sparks(_b.x, _b.y, _b.z, -s.vel.x / 70, .3, -s.vel.z / 70, 3, 30, 6, 3, .9, .06); G.fx.dust(_b.x, _b.y - .3, _b.z, s.vel.x * .2, s.vel.z * .2, 1.1, 1); } }
  }
}
const v3 = x => x;
