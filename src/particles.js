// GPU particles (single draw call, premultiplied blending so fire and smoke share a buffer), streak beams, ground decals, ambient ash.
import * as THREE from 'three';
import { G, rand } from './ctx.js';
import { addMood, HAZE, moodUniform, hazeUniform, fogUniform } from './shaders.js';
const FOGV = `varying vec3 vFogV;`, FOGF = `uniform float fogDensity;varying vec3 vFogV;${HAZE}
float fogA(vec3 v){float d=length(v);float k=.011*v.y;float hf=abs(k)>1e-3?(1.-exp(-k))/k:1.;return 1.-exp(-fogDensity*d*hf*exp(-max(cameraPosition.y,0.)*.011));}`;
const quadGeo = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9); return g; };
export const T = { GLOW: 0, SMOKE: 1, FIRE: 2, SPARK: 3, RING: 4, FLARE: 5, CHUNK: 6, ARING: 7, PLASMA: 8, DUST: 9, WATER: 10 }; // DUST: dense, long-lived billows for collapsing masonry
const ST = 20;
export class Particles {
  constructor(noise, cap = 9000) {
    this.cap = cap; this.i = 0; this.d = new Float32Array(cap * ST); this.dirty0 = -1; this.cnt = 0; this.mul = 1;
    const g = quadGeo(), b = this.b = new THREE.InstancedInterleavedBuffer(this.d, ST); b.setUsage(THREE.DynamicDrawUsage);
    ['aP', 'aV', 'aS', 'aC', 'aK'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(b, 4, i * 4))); g.instanceCount = cap;
    for (let i = 0; i < cap; i++) this.d[i * ST + 3] = -999;
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide,
      uniforms: { uT: { value: 0 }, tN: { value: noise }, fogDensity: fogUniform, uMood: moodUniform, uHz: hazeUniform },
      vertexShader: `uniform float uT;attribute vec4 aP,aV,aS,aC,aK;varying vec2 vQ;varying vec4 vC;varying float vA,vS;varying float vWy;flat varying int vTy;varying vec2 vRot;${FOGV}
      void main(){float a=(uT-aP.w)/aV.w;if(a<0.||a>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}float t=uT-aP.w;float k=aK.y;vec3 vel=aV.xyz;float ek=exp(-k*t);
        vec3 p=aP.xyz+vel*(k>.01?(1.-ek)/k:t);p.y+=.5*aK.z*t*t;int ty=int(aK.x+.5);vTy=ty;float e=1.-pow(1.-a,ty==4||ty==7?3.:2.2);float sz=mix(aS.x,aS.y,e);
        vQ=position.xy;vA=a;vC=aC;vS=aS.z;float rot=aS.z*6.283+aS.w*t;vRot=vec2(cos(rot),sin(rot));vec3 wp;
        if(ty==3||(ty==6&&aK.w>0.)){vec3 v=vel*ek+vec3(0.,aK.z*t,0.);float sp=length(v);vec3 d=v/max(sp,.001);vec3 vw=normalize(cameraPosition-p);vec3 s=normalize(cross(d,vw));float l=aK.w*sp*.02+sz;wp=p+d*position.y*l+s*position.x*sz;}
        else if(ty==4){wp=p+vec3(position.x,0.,position.y)*sz;}
        else{vec2 q=mat2(vRot.x,vRot.y,-vRot.y,vRot.x)*position.xy;vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),U=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);if(ty==5||ty==7)q=position.xy;wp=p+(R*q.x+U*q.y)*sz;
          if(ty==5||ty==0)wp+=normalize(cameraPosition-p)*min(sz*.4,2.);}
        vWy=wp.y;vFogV=wp-cameraPosition;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
      fragmentShader: `uniform sampler2D tN;uniform float uT;varying vec2 vQ;varying vec4 vC;varying float vA,vS;varying float vWy;flat varying int vTy;varying vec2 vRot;${FOGF}
      vec3 heat(float t){return vec3(1.,.36,.07)*smoothstep(0.,.35,t)*1.6+vec3(1.,.62,.18)*smoothstep(.3,.75,t)*3.8+vec3(.7,.85,1.)*smoothstep(.72,1.,t)*7.;}
      void main(){float r=length(vQ);float soft=smoothstep(0.,1.,vWy*.9+.08);vec3 col=vec3(0);float al=0.;float f=fogA(vFogV);vec3 fc=haze(normalize(vFogV));
        if(vTy==0){float g=max(0.,1.-r);g=g*g*g*(1.-vA)*(1.-vA);col=vC.rgb*g;}
        else if(vTy==1||vTy==9){bool D=vTy==9;if(r>1.)discard;vec2 u=vQ*.23+vec2(vS*7.3,vS*3.1);vec3 n=texture2D(tN,u+vA*.05).rgb;float n2=texture2D(tN,u*2.3-vA*.08).b;float body=(1.-r*r)*1.25+(n.r-.5)*1.5+(n2-.55)*.7;float d=D?smoothstep(.12+vA*.5,.5+vA*.55,body):smoothstep(.25+vA*.55,1.05+vA*.35,body);
          float fade=smoothstep(0.,.08,vA)*(1.-smoothstep(D?.5:.35,1.,vA));al=d*fade*vC.a*soft;vec2 q=mat2(vRot.x,vRot.y,-vRot.y,vRot.x)*vQ;float li=.55+.45*dot(q,normalize(vec2(-.3,.8)))+(n2-.5)*.9;
          col=(vC.rgb*mix(vec3(.13,.14,.19),uHz[4],clamp(li,0.,1.)));col=mix(col,fc,f)*al;}
        else if(vTy==10){if(r>1.)discard;vec2 u=vQ*vec2(.42,.26)+vec2(vS*7.3,vS*3.1);vec3 n=texture2D(tN,u+vA*vec2(.02,.16)).rgb;float n2=texture2D(tN,u*2.9+vA*.2).b,n3=texture2D(tN,u*7.3-vA*.3).b;float body=(1.-r)*1.75+(n.r-.5)*1.5+(n2-.5)*1.5+(n3-.5)*.9-.25;float d=smoothstep(.10+vA*.75,.95+vA*.75,body);d=d*.75+.5*smoothstep(.62,.86,n3)*smoothstep(1.,.5,r)*step(.02,d);al=min(d,1.)*vC.a*(1.-smoothstep(.55,1.,vA))*soft;float li=.45+.75*n2+.35*vQ.y;col=mix(vC.rgb*mix(vec3(.35,.42,.48),uHz[4],clamp(li,0.,1.))*(.75+.5*smoothstep(.75,.45,body)),fc,f)*al;}
        else if(vTy==2){if(r>1.)discard;vec2 u=vQ*.27+vec2(vS*5.3,vS*9.1);vec3 n=texture2D(tN,u-vA*.06).rgb;float n2=texture2D(tN,u*2.1+vA*.12).b;float body=(1.-r)*1.35+(n.r-.5)*1.3+(n2-.5)*1.1;
          float d=smoothstep(.12+vA*.75,.55+vA*.75,body);float tmp=clamp(body*1.05-vA*1.55+.18,0.,1.);vec3 fire=heat(tmp)*vC.rgb;float sm=smoothstep(.22,.8,vA);al=d*(1.-smoothstep(.65,1.,vA))*mix(.35,.8,sm)*soft;
          col=fire*d*(1.-smoothstep(.6,1.,vA))*soft*(1.-f*.6)+mix(vec3(.05,.045,.05),fc,f)*al*sm;}
        else if(vTy==3){float g=exp(-r*r*0.+-vQ.x*vQ.x*5.)*smoothstep(1.,.2,abs(vQ.y));col=vC.rgb*g*(1.-vA*vA);}
        else if(vTy==4){if(r>1.)discard;float w=mix(.35,.1,vA);float g=smoothstep(1.-w,1.-w*.25,r)*smoothstep(1.,.96,r);float n=texture2D(tN,vec2(atan(vQ.y,vQ.x)*.5,vS)).g;g+=.25*r*r*step(r,1.)*n;col=vC.rgb*g*(1.-vA)*(1.-vA);al=0.;}
        else if(vTy==5){float g=max(0.,1.-r);float st=max(0.,1.-abs(vQ.y)*14.)*max(0.,1.-abs(vQ.x));float s2=max(0.,1.-abs(vQ.x)*18.)*max(0.,1.-abs(vQ.y)*1.6);col=vC.rgb*(g*g*g*g*3.+st*st*.9+s2*s2*.6)*(1.-vA)*(1.-vA);}
        else if(vTy==6){float n=texture2D(tN,vQ*.3+vS*9.).b;if(max(abs(vQ.x),abs(vQ.y))>.35+n*.55)discard;al=1.-smoothstep(.8,1.,vA);col=(mix(vec3(.03),fc,f)+vC.rgb*max(0.,1.-vA*2.5)*n)*al;}
        else if(vTy==7){if(r>1.)discard;float g=smoothstep(.72,.95,r)*smoothstep(1.,.95,r);col=vC.rgb*g*(1.-vA)*(1.-vA);}
        else {if(r>1.)discard;vec2 u=vQ*.35+vec2(vS*5.,vS*3.)+uT*vec2(.2,.13);float n=texture2D(tN,u).b;float n2=texture2D(tN,u*1.9-uT*.21).b;float g=pow(max(0.,1.-abs(n-n2)*3.2),6.)*(1.-r)+pow(max(0.,1.-r),3.)*.8;col=vC.rgb*g*(1.-vA);}
        gl_FragColor=vec4(col*(1.-(vTy==1||vTy==9||vTy==6||vTy==2||vTy==10?0.:f*.75)),al);}` });
    this.mesh = new THREE.Mesh(g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 20; G.scene.add(this.mesh);
  }
  // type, pos, vel, life, size0,size1, rgb, alpha, {drag,grav,stretch,spin}
  add(ty, x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a = 1, drag = 0, grav = 0, stretch = 1, spin = 0, delay = 0) {
    if (ty === T.DUST && y < 9 && r < .56 && G.world?.sea) { r = .60; g = .70; b = .76; a *= .55; s1 *= .8; life *= .7; } // over water every dust cloud is spray
    const o = this.i * ST, d = this.d; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = G.time + delay; d[o + 4] = vx; d[o + 5] = vy; d[o + 6] = vz; d[o + 7] = life; d[o + 8] = s0; d[o + 9] = s1; d[o + 10] = Math.random(); d[o + 11] = spin; d[o + 12] = r; d[o + 13] = g; d[o + 14] = b; d[o + 15] = a; d[o + 16] = ty; d[o + 17] = drag; d[o + 18] = grav; d[o + 19] = stretch;
    if (this.dirty0 < 0) this.dirty0 = this.i; this.cnt++; this.i = (this.i + 1) % this.cap;
  }
  n(c) { const f = c * this.mul; return (f | 0) + (Math.random() < f % 1 ? 1 : 0); }
  update() {
    this.m.uniforms.uT.value = G.time; if (this.dirty0 < 0) return; const b = this.b; b.clearUpdateRanges();
    if (this.cnt >= this.cap) b.addUpdateRange(0, this.cap * ST); else { const e = this.dirty0 + this.cnt; if (e <= this.cap) b.addUpdateRange(this.dirty0 * ST, this.cnt * ST); else { b.addUpdateRange(this.dirty0 * ST, (this.cap - this.dirty0) * ST); b.addUpdateRange(0, (e - this.cap) * ST); } }
    b.needsUpdate = true; this.dirty0 = -1; this.cnt = 0;
  }
  clear() { for (let i = 0; i < this.cap; i++) this.d[i * ST + 3] = -999; this.dirty0 = 0; this.cnt = this.cap; }
}
export class Streaks { // immediate-mode camera-facing beams
  constructor(cap = 900) {
    this.cap = cap; this.n = 0; this.d = new Float32Array(cap * 12); const g = quadGeo(), b = this.b = new THREE.InstancedInterleavedBuffer(this.d, 12); b.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aA', new THREE.InterleavedBufferAttribute(b, 4, 0)); g.setAttribute('aB', new THREE.InterleavedBufferAttribute(b, 4, 4)); g.setAttribute('aC', new THREE.InterleavedBufferAttribute(b, 4, 8)); this.g = g;
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide, uniforms: { fogDensity: fogUniform, uMood: moodUniform, uHz: hazeUniform, uT: { value: 0 } },
      vertexShader: `attribute vec4 aA,aB,aC;varying vec2 vQ;varying vec3 vC;varying float vT,vL;${FOGV}void main(){vec3 a=aA.xyz,b=aB.xyz;vec3 d=b-a;float l=length(d);d/=max(l,1e-4);vec3 p=mix(a,b,position.y*.5+.5);float ty=aC.w;vec3 vw=normalize(cameraPosition-p);vec3 s=normalize(cross(d,vw)+1e-5);
        float px=length(cameraPosition-p)*.0011;float w=max(aA.w,px);p+=s*position.x*w+d*position.y*w*(ty<.5?1.:0.);vQ=position.xy;vL=l;vC=aC.rgb*aA.w/w;vT=ty;vFogV=p-cameraPosition;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `uniform float uT;varying vec2 vQ;varying vec3 vC;varying float vT,vL;${FOGF}void main(){float x=abs(vQ.x);float core=smoothstep(.34,.0,x),gl=pow(max(0.,1.-x),2.5);float v=vQ.y*.5+.5;float e=1.;
        if(vT<.5)e=v*v*smoothstep(1.,.93,v);else if(vT<1.5)e=.85+.15*sin(v*vL*2.-uT*60.);else e=smoothstep(0.,.04,v)*smoothstep(1.,.96,v);
        vec3 c=(vC*gl*.6+mix(vC,vec3(max(vC.r,max(vC.g,vC.b))),.65)*core)*e;gl_FragColor=vec4(c*(1.-fogA(vFogV)*.75),0.);}` });
    this.mesh = new THREE.Mesh(g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 21; G.scene.add(this.mesh);
  }
  // ty 0 tracer (hot head at b), 1 beam, 2 even segment
  add(ax, ay, az, bx, by, bz, w, r, g, b, ty = 0) { if (this.n >= this.cap) return; const o = this.n++ * 12, d = this.d; d[o] = ax; d[o + 1] = ay; d[o + 2] = az; d[o + 3] = w; d[o + 4] = bx; d[o + 5] = by; d[o + 6] = bz; d[o + 8] = r; d[o + 9] = g; d[o + 10] = b; d[o + 11] = ty; }
  update() { this.m.uniforms.uT.value = G.time % 100; this.g.instanceCount = this.n; this.mesh.visible = this.n > 0; if (this.n) { this.b.clearUpdateRanges(); this.b.addUpdateRange(0, this.n * 12); this.b.needsUpdate = true; } this.n = 0; }
}
export class Decals { // scorch marks + telegraph rings on the ground
  constructor(noise, cap = 220) {
    this.cap = cap; this.i = 0; this.d = new Float32Array(cap * 8); const g = quadGeo(), b = this.b = new THREE.InstancedInterleavedBuffer(this.d, 8); g.setAttribute('aP', new THREE.InterleavedBufferAttribute(b, 4, 0)); g.setAttribute('aK', new THREE.InterleavedBufferAttribute(b, 4, 4)); g.instanceCount = cap; for (let i = 0; i < cap; i++) this.d[i * 8 + 4] = -999;
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide, uniforms: { tN: { value: noise }, uT: { value: 0 }, fogDensity: fogUniform, uMood: moodUniform, uHz: hazeUniform },
      vertexShader: `uniform float uT;attribute vec4 aP,aK;varying vec2 vQ;varying float vA,vS,vT;${FOGV}void main(){float a=(uT-aK.x)/aK.y;if(a<0.||a>1.){gl_Position=vec4(2.);return;}vA=a;vS=aK.z;vT=aK.w;vQ=position.xy;vec3 p=aP.xyz+vec3(position.x,.06,position.y)*vec3(aP.w,1.,aP.w);vFogV=p-cameraPosition;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `uniform sampler2D tN;uniform float uT;varying vec2 vQ;varying float vA,vS,vT;${FOGF}void main(){float r=length(vQ);if(r>1.)discard;float f=1.-fogA(vFogV);
        if(vT<.5){float n=texture2D(tN,vQ*.4+vS*7.).r,n2=texture2D(tN,vec2(atan(vQ.y,vQ.x)*.9,vS)).g;float a=smoothstep(1.,.15,r+(n-.5)*.7+(n2-.5)*.4)*.86*(1.-smoothstep(.7,1.,vA));vec3 h=vec3(1.,.22,.03)*4.*smoothstep(.06,.0,vA)*smoothstep(.55,.7,n)*smoothstep(.7,.1,r);gl_FragColor=vec4(h,a*f);}
        else{float fill=step(r,vA)*.16;float ring=smoothstep(.93,.95,r)*smoothstep(1.,.98,r)+smoothstep(.03,.0,abs(r-vA))*.8;float x=step(min(abs(vQ.x),abs(vQ.y)),.02)*step(.6,r)*.8;vec3 c=vec3(3.4,.32,.06)*(fill+ring+x)*(.75+.25*sin(uT*26.));gl_FragColor=vec4(c*f,0.);}}` });
    this.mesh = new THREE.Mesh(g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; G.scene.add(this.mesh);
  }
  add(x, y, z, size, life = 22, ty = 0) { const sea = G.world?.sea; if (sea && y < 5) { if (ty !== 1) { sea.stir(x, z, size * .8, 0, .8, 0, .5); return; } y += 1.1; } const o = this.i * 8, d = this.d; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = size; d[o + 4] = G.time; d[o + 5] = life; d[o + 6] = Math.random(); d[o + 7] = ty; this.i = (this.i + 1) % this.cap; this.b.needsUpdate = true; }
  clear() { for (let i = 0; i < this.cap; i++) this.d[i * 8 + 4] = -999; this.b.needsUpdate = true; }
  update() { this.m.uniforms.uT.value = G.time; }
}
export class Ash { // ambient embers wrapped around the camera; they stretch as you move through them
  constructor(n = 1400) {
    const g = quadGeo(), a = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) a[i] = Math.random(); g.setAttribute('aR', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n; this.g = g; this.max = n;
    // uAv: drift and random lift, uAc: colour and opacity, uAh: glowing share, uAs: size, wobble, streak, leaf shape
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uT: { value: 0 }, uV: { value: new THREE.Vector3() }, uAv: { value: new THREE.Vector4() }, uAc: { value: new THREE.Vector4() }, uAh: { value: new THREE.Vector4() }, uAs: { value: new THREE.Vector4() } },
      vertexShader: `uniform float uT;uniform vec3 uV;uniform vec4 uAv,uAs;attribute vec4 aR;varying vec2 vQ;varying vec4 vR;varying float vF,vL;void main(){vec3 B=vec3(90.,50.,90.);vec3 vel=uAv.xyz*(.7+.6*aR.w)+vec3(0.,aR.w*uAv.w,0.);vec3 p=aR.xyz*B+vel*uT+vec3(sin(uT*.9+aR.x*40.),.3*sin(uT*1.3+aR.z*30.),cos(uT*.7+aR.y*40.))*1.2*uAs.y;p=mod(p-cameraPosition+B*.5,B)-B*.5;vF=smoothstep(45.,20.,length(p))*smoothstep(2.,8.,length(p));vec3 w=p+cameraPosition;
        vec3 v=vel*uAs.z-uV*.012;float l=length(v);vec3 d=l>.01?v/l:vec3(0,1,0);vec3 s=normalize(cross(d,normalize(p)));float sz=(.028+.05*aR.w*aR.w)*uAs.x;vL=1.;if(uAs.w>.5){float a=uT*(1.+aR.x*3.)+aR.y*40.;vec3 up=normalize(cross(s,normalize(p)));vec3 e1=s*cos(a)+up*sin(a),e2=normalize(up*cos(a)-s*sin(a)+normalize(p)*sin(a*1.7));w+=(e1*position.x*.6+e2*position.y)*sz;vL=.65+.35*sin(a*1.7);}else w+=d*position.y*(sz+l)+s*position.x*sz;vQ=position.xy;vR=aR;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
      fragmentShader: `uniform float uT;uniform vec4 uAc,uAh;varying vec2 vQ;varying vec4 vR;varying float vF,vL;void main(){float g=smoothstep(1.,.2,length(vQ))*vF;float hot=step(1.-uAh.w,vR.w);vec3 c=mix(uAc.rgb*vL*uAc.a,uAh.rgb*(.6+.4*sin(uT*9.+vR.x*60.)),hot);gl_FragColor=vec4(c*g,g*(1.-hot)*uAc.a);}` });
    this.mesh = new THREE.Mesh(g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 22; G.scene.add(this.mesh); this.air(G.gfx.theme.air);
  }
  air(a) { const u = this.m.uniforms; u.uAv.value.set(...a.v); u.uAc.value.set(...a.c); u.uAh.value.set(...a.hot); u.uAs.value.set(...a.s); this.mesh.visible = a.c[3] + a.hot[3] > 0; }
}
