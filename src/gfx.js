// Renderer + custom HDR post chain: MSAA scene -> AO -> SSR puddles -> dual-filter bloom -> god rays -> grade.
import * as THREE from 'three';
import { G, clamp, damp } from './ctx.js';
import { NOISE, WET, HAZE, SUN_VIS, SUN_KEY, moodUniform, hazeUniform, iceUniform, fogUniform, wetUniform, coverUniform, THEMES } from './shaders.js';
import { blit } from './textures.js';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

export const QUALITY = {
  low:    { scale: .75, msaa: 0, shadow: 1024, ssr: 0, ao: 0, rays: 0, lights: 3, part: .45, bloom: 5, dpr: 1, range: 90 },
  medium: { scale: .9, msaa: 2, shadow: 2048, ssr: 0, ao: 0, rays: 1, lights: 5, part: .7, bloom: 6, dpr: 1, range: 100 },
  high:   { scale: 1, msaa: 4, shadow: 3072, ssr: 18, ao: 1, rays: 1, lights: 7, part: 1, bloom: 6, dpr: 1, range: 115 },
  ultra:  { scale: 1, msaa: 4, shadow: 4096, ssr: 30, ao: 1, rays: 1, lights: 9, part: 1.3, bloom: 7, dpr: 1.5, range: 130 },
};
const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const pass = (fs, uniforms, defines = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, defines, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
const DEPTH = `uniform sampler2D tDepth;uniform mat4 iVP;uniform mat4 uVP;uniform vec3 uCam;uniform vec2 uNF;
vec3 wpos(vec2 uv,float d){vec4 p=iVP*vec4(uv*2.-1.,d*2.-1.,1.);return p.xyz/p.w;} float lin(float d){return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x));}`;

export class Gfx {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, stencil: false, depth: false, powerPreference: 'high-performance' });
    r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.info.autoReset = false;
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.FogExp2(0x222222, .0042);
    this.cam = new THREE.PerspectiveCamera(72, 1, .4, 4000);
    this.u = { od: 0, dmg: 0, speed: 0, low: 0, flash: 0, ca: 0, fade: 0, focus: 0, night: 0, dark: 0, slice: 0, sliceA: 0 };
    this.sw = Array.from({ length: 4 }, () => ({ p: new THREE.Vector3(), t: 9, life: .5, size: 1, s: 0 })); this.swI = 0;
    this.dyn = 1; this.ft = 16; this.ftT = 0; this.lights = []; this.vp = new THREE.Matrix4(); this.ivp = new THREE.Matrix4();
    this.makeLights(); this.makePasses();
    addEventListener('resize', () => this.resize());
  }
  makeLights() {
    const k = this.key = new THREE.DirectionalLight(0xffb27a, 5.2); k.castShadow = true; k.shadow.bias = -.0004; k.shadow.normalBias = .12; this.scene.add(k, k.target);
    this.hemi = new THREE.HemisphereLight(0x8fa3c8, 0x4a3426, 1.1); this.scene.add(this.hemi);
    const f = this.fill = new THREE.DirectionalLight(0x8fb0e8, 1.9); f.position.set(60, 50, -90); this.scene.add(f, f.target);
  }
  // the same battlefield under a black sun
  hell(on) { if (on === !!this.was) return; if (!on) { this.setTheme(this.was); this.was = null; return; } const t = this.was = this.theme, up = V3(t.vis.x, Math.max(.34, t.vis.y), t.vis.z).normalize(); this.setTheme({ ...t, vis: up, keyC: 0xffa288, keyI: Math.max(3.8, t.keyI * .7), hemi: [0x8d8296, 0x54241c, 1.05], fill: [0x9fb4e6, 1.8], haze: [V3(.088, .020, .016), V3(.020, .007, .011), V3(.26, .03, .012)], smoke: V3(1.15, .5, .4), sky: [V3(.016, .006, .009), V3(.34, .030, .014), V3(.62, .06, .025), V3(.20, .03, .015), V3(1.3, .10, .02), V3(.034, .009, .012)], ecl: .1, disc: .99999, aur: 0, star: 0, cov: .95, planet: [0, 1, 0, 0], ray: V3(.5, .09, .04), tint: V3(1.03, .97, .97), air: THEMES.caldera.air, fog: Math.min(t.fog, .0038) }); }
  setTheme(id) {
    if (typeof id === 'string') { this.was = null; id = THEMES[id]; } const t = id, H = hazeUniform.value; this.theme = t; SUN_VIS.copy(t.vis); SUN_KEY.copy(t.key); for (let i = 0; i < 3; i++) H[i].copy(t.haze[i]); H[4].copy(t.smoke); iceUniform.value = t.ice; fogUniform.value = this.scene.fog.density = t.fog; wetUniform.value.set(...t.wet); coverUniform.value.set(...t.cover); G.fx?.ash.air(t.air); this.key.color.set(t.keyC); this.key.intensity = t.keyI; this.hemi.color.set(t.hemi[0]); this.hemi.groundColor.set(t.hemi[1]); this.hemi.intensity = t.hemi[2]; this.fill.color.set(t.fill[0]); this.fill.intensity = t.fill[1];
    const s = this.sky.material.uniforms; t.sky.forEach((c, i) => s.uSk.value[i].copy(c)); s.uDisc.value = t.disc; s.uAur.value = t.aur; s.uEcl.value = t.ecl || 0; s.uStar.value = t.star; s.uCov.value = t.cov; s.uPl.value.set(...t.planet); s.uPc.value.set(...t.planetC); const f = this.pFin.uniforms; f.uRayC.value.copy(t.ray); f.uTint.value.copy(t.tint); this.scene.environment?.dispose(); this.setSky(this.sky);
  }
  setSky(sky) {
    this.sky = sky; const pm = new THREE.PMREMGenerator(this.r), s = new THREE.Scene(), par = sky.parent; s.add(sky); const vis = sky.material.uniforms.uEnv; vis.value = 1;
    this.scene.environment = pm.fromScene(s, .02, .1, 5000).texture; this.scene.environmentIntensity = this.theme.env; vis.value = 0; if (this.theme.cube) { this.cube ||= new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); const cc = new THREE.CubeCamera(.1, 5000, this.cube); sky.position.set(0, 0, 0); s.add(sky); vis.value = 1; cc.update(this.r, s); vis.value = 0; } par.add(sky); pm.dispose();
  }
  makePasses() {
    const D = { tDepth: { value: null }, iVP: { value: this.ivp }, uVP: { value: this.vp }, uCam: { value: this.cam.position }, uNF: { value: new THREE.Vector2(.4, 4000) } };
    this.pAO = pass(`varying vec2 vUv;${DEPTH} uniform vec2 uPx;uniform float uAsp;float by(vec2 p){p=mod(floor(p),4.);vec2 a=mod(p,2.),b=floor(p*.5);return (4.*mod(a.x*2.+a.y*3.,4.)+mod(b.x*2.+b.y*3.,4.)+.5)/16.;}
      // half-size pixels sit on the corner between four depth texels: step to a centre, or rounding draws stripes
      void main(){vec2 U=(floor(vUv/uPx+.25)+.5)*uPx;float d=texture2D(tDepth,U).r;if(d>=.99999){gl_FragColor=vec4(1);return;}vec3 p=wpos(U,d);
      vec2 e=uPx;vec3 px=wpos(U+vec2(e.x,0),texture2D(tDepth,U+vec2(e.x,0)).r)-p,mx=p-wpos(U-vec2(e.x,0),texture2D(tDepth,U-vec2(e.x,0)).r);
      vec3 py=wpos(U+vec2(0,e.y),texture2D(tDepth,U+vec2(0,e.y)).r)-p,my=p-wpos(U-vec2(0,e.y),texture2D(tDepth,U-vec2(0,e.y)).r);
      vec3 n=normalize(cross(dot(px,px)<dot(mx,mx)?px:mx,dot(py,py)<dot(my,my)?py:my));float z=lin(d);
      float R=1.9;float sr=min(R/z*.8,.12);float a=by(gl_FragCoord.xy)*6.283;float s=0.;
      for(int i=0;i<10;i++){float k=(float(i)+.5)/10.;float t=a+float(i)*2.4;vec2 o=vec2(cos(t)/uAsp,sin(t))*sr*k;vec2 q=(floor((U+o)/uPx)+.5)*uPx;vec3 v=wpos(q,texture2D(tDepth,q).r)-p;float l=dot(v,v);
        s+=max(0.,dot(v,n)-.03-z*.0008)/(l+.08)*step(l,R*R*3.);}
      float ao=clamp(1.-s*.26,0.,1.);gl_FragColor=vec4(mix(ao,1.,smoothstep(60.,220.,z)));}`, { ...D, uPx: { value: new THREE.Vector2() }, uAsp: { value: 1 } });
    this.pRes = pass(`varying vec2 vUv;uniform sampler2D tC,tAO,tSim;uniform vec2 uAPx;uniform float uT,uSea;${DEPTH}${NOISE}${WET}
      void main(){vec4 c4=texture2D(tC,vUv);vec3 c=min(c4.rgb,vec3(60.));float d=texture2D(tDepth,vUv).r;
      #if AO
      if(d<.99999){float a=0.;for(int y=0;y<2;y++)for(int x=0;x<2;x++)a+=texture2D(tAO,vUv+(vec2(x,y)*2.-1.)*uAPx).r;a*=.25;float lum=max(c.r,max(c.g,c.b));c*=mix(a,1.,smoothstep(.7,2.5,lum));}
      #endif
      #if SSR>0
      if(d<.99999){vec3 p=wpos(vUv,d);float dist=length(p-uCam);bool sea=uSea>.5;if((sea?c4.a<.98:abs(p.y)<.05+dist*.0006)&&dist<260.){float w=sea?clamp((1.-c4.a)*2.,0.,1.):wetness(p.xz);if(w>.02){
        vec3 V=(p-uCam)/dist;vec2 rp=p.xz*1.7;vec3 N=normalize(vec3((vn(rp+uT*.7)-.5)*.022,1.,(vn(rp+9.-uT*.6)-.5)*.022));if(sea){vec2 su=p.xz/400.+.5;float e=1.5/400.;vec2 g=vec2(texture2D(tSim,su+vec2(e,0.)).r-texture2D(tSim,su-vec2(e,0.)).r,texture2D(tSim,su+vec2(0.,e)).r-texture2D(tSim,su-vec2(0.,e)).r)/3.;vec2 q=p.xz*.55;g+=vec2(vn(q+uT*.5)-.5,vn(q.yx*1.1-uT*.4)-.5)*.16;N=normalize(vec3(-g.x*.6,1.,-g.y*.6));}vec3 R=reflect(V,N);R.y=abs(R.y);
        float t=.35,st=.5+dist*.012;float jit=h21(gl_FragCoord.xy);t+=st*jit;vec2 hu=vec2(-1);float pt=0.;
        for(int i=0;i<SSR;i++){vec3 q=p+R*t;vec4 cl=uVP*vec4(q,1.);vec2 uv=cl.xy/cl.w*.5+.5;if(uv.x<0.||uv.x>1.||uv.y>1.||uv.y<0.||cl.w<0.)break;float sd=texture2D(tDepth,uv).r;float zs=lin(sd);
          if(sd<.99999&&cl.w>zs+.05&&cl.w<zs+3.+st*2.){float lo=pt,hi=t;for(int k=0;k<4;k++){float m=(lo+hi)*.5;vec4 c2=uVP*vec4(p+R*m,1.);uv=c2.xy/c2.w*.5+.5;if(c2.w>lin(texture2D(tDepth,uv).r))hi=m;else lo=m;}vec4 c3=uVP*vec4(p+R*hi,1.);if(c3.w-lin(texture2D(tDepth,c3.xy/c3.w*.5+.5).r)<1.2){hu=uv;break;}}
          pt=t;st*=1.17;t+=st;}
        float fr=mix(.10,1.,pow(1.-max(dot(-V,N),0.),4.));
        if(hu.x>=0.){float ef=smoothstep(0.,.08,hu.x)*smoothstep(1.,.92,hu.x)*smoothstep(1.,.9,hu.y);vec3 rc=min(texture2D(tC,hu).rgb,vec3(3.2));c=mix(c,rc*(.35+.65*fr),w*ef*clamp(fr*1.5+.12,0.,.85)*smoothstep(260.,160.,dist));}}}}
      #endif
      gl_FragColor=vec4(c,1.);}`, { ...D, tC: { value: null }, tAO: { value: null }, uAPx: { value: new THREE.Vector2() }, uT: { value: 0 }, uWt: wetUniform, tSim: { value: null }, uSea: { value: 0 } }, { AO: 1, SSR: 18 });
    this.pDown = pass(`varying vec2 vUv;uniform sampler2D t;uniform vec2 px;uniform float uFirst;
      vec3 s(vec2 o){vec3 c=texture2D(t,vUv+o*px).rgb;if(uFirst>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.75,2.2,l);c=min(c,vec3(24.));c/=1.+.06*l;}return c;}
      void main(){vec3 c=s(vec2(0))*.125;c+=(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125;c+=(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2))+s(vec2(0,2)))*.0625;c+=(s(vec2(-2,-2))+s(vec2(2,-2))+s(vec2(-2,2))+s(vec2(2,2)))*.03125;gl_FragColor=vec4(c,1.);}`, { t: { value: null }, px: { value: new THREE.Vector2() }, uFirst: { value: 0 } });
    this.pUp = pass(`varying vec2 vUv;uniform sampler2D t,t2;uniform vec2 px;uniform float k;void main(){vec3 c=texture2D(t,vUv).rgb*4.;
      c+=(texture2D(t,vUv+vec2(px.x,0)).rgb+texture2D(t,vUv-vec2(px.x,0)).rgb+texture2D(t,vUv+vec2(0,px.y)).rgb+texture2D(t,vUv-vec2(0,px.y)).rgb)*2.;
      c+=texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+vec2(px.x,-px.y)).rgb+texture2D(t,vUv+vec2(-px.x,px.y)).rgb;gl_FragColor=vec4(texture2D(t2,vUv).rgb+c/16.*k,1.);}`, { t: { value: null }, t2: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } });
    this.pRays = pass(`varying vec2 vUv;uniform sampler2D tC,tDepth;uniform vec2 uS;uniform float uAsp;float by(vec2 p){p=mod(floor(p),4.);vec2 a=mod(p,2.),b=floor(p*.5);return (4.*mod(a.x*2.+a.y*3.,4.)+mod(b.x*2.+b.y*3.,4.)+.5)/16.;}void main(){vec2 d=(uS-vUv);float l=length(d*vec2(uAsp,1.));d*=min(1.,.75/max(l,.001))/22.;vec2 q=vUv+d*by(gl_FragCoord.xy);vec3 s=vec3(0);float w=1.;
      for(int i=0;i<22;i++){float z=texture2D(tDepth,q).r;float dd=length((q-uS)*vec2(uAsp,1.));if(z>.99999)s+=min(texture2D(tC,q).rgb,vec3(3.))*w*smoothstep(.65,.0,dd);w*=.955;q+=d;}gl_FragColor=vec4(s/22.,1.);}`, { tC: { value: null }, tDepth: D.tDepth, uS: { value: new THREE.Vector2() }, uAsp: { value: 1 } });
    this.pFin = pass(`varying vec2 vUv;uniform sampler2D tC,tB,tR;uniform vec2 uRes;uniform float uT,uOD,uDmg,uSpd,uLow,uFlash,uCA,uFade,uRay,uAsp,uFocus,uSat;uniform vec3 uRayC,uTint;uniform float uMono,uDark,uNight;uniform vec3 uSl;uniform vec4 uSw[4];uniform float uSwS[4];
      float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      vec3 aces(vec3 v){const mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777);const mat3 B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);v=A*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.432951)+.238081;return clamp(B*(a/b),0.,1.);}
      void main(){vec2 uv=vUv;vec2 c=uv-.5;float r2=dot(c*vec2(1.,.8),c*vec2(1.,.8));
      for(int i=0;i<4;i++){if(uSwS[i]>0.){vec2 d=(uv-uSw[i].xy)*vec2(uAsp,1.);float l=length(d),x=(l-uSw[i].z)/uSw[i].w;uv-=d/max(l,.001)/vec2(uAsp,1.)*exp(-x*x)*uSwS[i];}}
      float sl=0.;if(uSl.x>.001){vec2 sn=vec2(-uSl.z,uSl.y);float sd=dot(c*vec2(uAsp,1.),sn);uv-=vec2(uSl.y,uSl.z)/vec2(uAsp,1.)*sign(sd)*uSl.x*.035;sl=exp(-abs(sd)*(60.+240.*(1.-uSl.x)))*uSl.x;}
      float ca=(uCA+uDmg*.006+uOD*.0012+.0006)*(.3+r2*3.);vec3 col;
      float rb=(uSpd*.075+uOD*.018)*smoothstep(.03,.4,r2);
      if(rb>.001){col=vec3(0);float j=h(gl_FragCoord.xy+uT)*.125;for(int i=0;i<8;i++){float k=1.-rb*(float(i)/8.+j);vec2 q=.5+(uv-.5)*k;col+=vec3(texture2D(tC,q+c*ca).r,texture2D(tC,q).g,texture2D(tC,q-c*ca).b);}col/=8.;}
      else col=vec3(texture2D(tC,uv+c*ca).r,texture2D(tC,uv).g,texture2D(tC,uv-c*ca).b);
      if(uFocus>.01){vec3 b=vec3(0);for(int i=0;i<12;i++){float a=float(i)*2.4;b+=texture2D(tC,uv+vec2(cos(a)/uAsp,sin(a))*sqrt(float(i)+.5)*.0045*uFocus).rgb;}col=mix(col,b/12.,smoothstep(0.,.5,uFocus));}
      vec3 bl=texture2D(tB,uv).rgb;col+=bl*(.085+.045*uOD);
      if(uRay>0.){vec2 rq=1./vec2(textureSize(tR,0));col+=.25*(texture2D(tR,uv+rq).rgb+texture2D(tR,uv-rq).rgb+texture2D(tR,uv+vec2(rq.x,-rq.y)).rgb+texture2D(tR,uv+vec2(-rq.x,rq.y)).rgb)*uRayC*.55*uRay;}
      if(uDark>.001){float q=max(col.r,max(col.g,col.b));col=mix(col,mix(vec3(dot(col,vec3(.3,.6,.1))),col,.65)*.42,uDark*(1.-smoothstep(.7,2.4,q)));}col+=vec3(3.2,2.,4.6)*sl;
      col*=1.18*uTint;col=col*(1.+uFlash*2.2)+vec3(1.,.93,.86)*uFlash*uFlash*.9;
      if(uNight>.001){float q=dot(texture2D(tC,uv).rgb,vec3(.4,.5,.1))+dot(bl,vec3(.3,.4,.3))*.05;float g=1.-exp(-q*7.);float gr=h(floor(gl_FragCoord.xy*.7)+fract(uT*3.)*71.);g+=(gr-.5)*.13*(1.-g*.7);g*=.93+.07*sin(gl_FragCoord.y*1.6);vec3 nv=mix(vec3(.004,.03,.012),vec3(.16,.95,.3),clamp(g,0.,1.))+vec3(.75,.7,.6)*smoothstep(1.1,5.,q);vec2 e=c*vec2(uAsp,1.);nv*=smoothstep(.86,.42,length(e*vec2(.72,1.)))*.92+.08;col=mix(col,nv*.8,uNight);}
      float l=dot(col,vec3(.21,.71,.08));
      col=mix(vec3(l),col,uSat+.12*uOD-.55*uLow);
      col=mix(col,col*vec3(.86,.93,1.13),smoothstep(.35,.0,l)*.8);
      col=mix(col,col*mix(vec3(1.),vec3(1.12,.86,1.22),.7),uOD);
      col=aces(col*1.35);col=mix(col,col*col*(3.-2.*col),.28+.12*uOD);
      if(uMono>.5){float g=dot(col,vec3(.3,.6,.1));g=smoothstep(.02,.95,g);vec3 m=uMono<1.5?vec3(g):uMono<2.5?mix(vec3(.05,.02,.03),vec3(1.,.80,.55),g)*vec3(1.05,g*.4+.65,g*.7+.3):mix(vec3(.015,.05,.10),vec3(.86,.97,1.),g);col=mix(col,m,uMono<1.5?1.:.8);}
      float vg=1.-r2*(1.15+uOD*.5+uSpd*.3);col*=vg;
      col=mix(col,vec3(.75,.03,.0)*(.35+l),clamp(uDmg*smoothstep(.10,.5,r2)*1.5+uLow*(.5+.3*sin(uT*6.))*smoothstep(.16,.5,r2),0.,.8));
      col+=vec3(.45,.1,.9)*uOD*smoothstep(.16,.62,r2)*.35;
      col=mix(1.055*pow(max(col,0.),vec3(1./2.4))-.055,col*12.92,step(col,vec3(.0031308)));
      col+=(h(gl_FragCoord.xy+fract(uT)*91.)-.5)*.028;gl_FragColor=vec4(col*(1.-uFade),1.);}`, {
      tC: { value: null }, tB: { value: null }, tR: { value: null }, uRes: { value: new THREE.Vector2() }, uT: { value: 0 }, uOD: { value: 0 }, uDmg: { value: 0 }, uSpd: { value: 0 }, uLow: { value: 0 }, uFlash: { value: 0 }, uCA: { value: 0 }, uFade: { value: 0 }, uRay: { value: 0 }, uAsp: { value: 1 }, uFocus: { value: 0 }, uSat: { value: 1.08 }, uRayC: { value: new THREE.Vector3(1, .62, .36) }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uMono: { value: 0 }, uDark: { value: 0 }, uNight: { value: 0 }, uSl: { value: new THREE.Vector3() },
      uSw: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, uSwS: { value: [0, 0, 0, 0] } });
  }
  setQuality(name, resScale = 1) {
    this.q = QUALITY[name] || QUALITY.high; this.resScale = resScale; const q = this.q, k = this.key.shadow;
    k.mapSize.set(q.shadow, q.shadow); if (k.map) { k.map.dispose(); k.map = null; } const c = k.camera; c.left = c.bottom = -q.range; c.right = c.top = q.range; c.near = 10; c.far = 520; c.updateProjectionMatrix();
    for (const l of this.lights) { this.scene.remove(l.o); l.o.dispose(); }
    this.lights = Array.from({ length: q.lights }, () => { const o = new THREE.PointLight(0xffffff, 0, 60, 1.7); this.scene.add(o); return { o, t: 1, life: 1, i: 0 }; });
    this.pRes.defines.AO = q.ao; this.pRes.defines.SSR = q.ssr; this.pRes.needsUpdate = true; this.dyn = 1; this.resize();
  }
  resize() {
    const w = innerWidth, h = innerHeight, q = this.q; if (!q || !w || !h) return; const dpr = Math.min(devicePixelRatio || 1, q.dpr);
    this.r.setPixelRatio(1); const cw = Math.round(w * dpr), ch = Math.round(h * dpr); this.r.setSize(cw, ch, false);
    const s = q.scale * this.resScale * this.dyn, W = Math.max(320, Math.round(cw * s)), H = Math.max(180, Math.round(ch * s)); this.W = W; this.H = H;
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.free();
    const o = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    const dt = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); dt.minFilter = dt.magFilter = THREE.NearestFilter;
    this.rt = new THREE.WebGLRenderTarget(W, H, { ...o, depthBuffer: true, samples: q.msaa, depthTexture: dt });
    this.rRes = new THREE.WebGLRenderTarget(W, H, o); this.rAO = new THREE.WebGLRenderTarget(W >> 1, H >> 1, { ...o, type: THREE.UnsignedByteType }); this.rRay = new THREE.WebGLRenderTarget(W >> 2, H >> 2, o);
    this.bd = []; this.bu = []; let a = W, b = H; for (let i = 0; i < q.bloom; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.bd.push(new THREE.WebGLRenderTarget(a, b, o)); if (i < q.bloom - 1) this.bu.push(new THREE.WebGLRenderTarget(a, b, o)); }
  }
  free() { for (const t of [this.rt, this.rRes, this.rAO, this.rRay, ...(this.bd || []), ...(this.bu || [])]) if (t) { t.depthTexture?.dispose(); t.dispose(); } }
  // the four strongest moving lights, for surfaces that do their own shading
  lit(P, C) { const L = this.lights.filter(l => l.o.intensity > 1).sort((a, b) => b.o.intensity - a.o.intensity); for (let i = 0; i < 4; i++) { const l = L[i]; if (l) { P[i].copy(l.o.position); C[i].set(l.o.color.r, l.o.color.g, l.o.color.b).multiplyScalar(l.o.intensity); } else C[i].set(0, 0, 0); } }
  flash(x, y, z, r, g, b, i, radius = 50, life = .12) {
    let best = null, s = 1e9; for (const l of this.lights) { const rem = l.t >= l.life ? -1 : l.i * (1 - l.t / l.life); if (rem < s) { s = rem; best = l; } }
    i = Math.min(i, 1300); if (!best || s > i) return; best.o.position.set(x, y, z); best.o.color.setRGB(r, g, b); best.o.distance = radius; best.i = i; best.t = 0; best.life = life; best.o.intensity = i;
  }
  shock(p, size = 30, s = .03, life = .45) { const w = this.sw[this.swI++ % 4]; w.p.copy(p); w.t = 0; w.life = life; w.size = size; w.s = s; }
  focusShadow(p) {
    const t = this.q.range * 2 / this.q.shadow, k = this.key; // snap to texels to stop shimmer
    const x = Math.round(p.x / (t * 4)) * t * 4, z = Math.round(p.z / (t * 4)) * t * 4; k.target.position.set(x, 0, z); k.position.copy(k.target.position).addScaledVector(SUN_KEY, 260); k.target.updateMatrixWorld();
  }
  age(dt) { for (const l of this.lights) l.t += dt; for (const s of this.sw) s.t += dt; }
  render(dt) {
    const r = this.r, q = this.q, u = this.u, U = this.pFin.uniforms, c = this.cam; if (!this.rt) return; r.info.reset();
    this.hell(!!G.enemies?.list.some(e => e.B?.last && !e.dead)); this.age(dt); for (const l of this.lights) { l.o.intensity = l.t < l.life ? l.i * (1 - l.t / l.life) ** 2 : 0; }
    { const t = this.theme, n = u.night = damp(u.night, G.state !== 'menu' && G.game?.dark ? 1 : 0, 1.6, dt), k = (1 - u.dark * .5) * (1 - .93 * n), H = hazeUniform.value; if (n > .002 || this.nit) { for (let i = 0; i < 3; i++) H[i].copy(t.haze[i]).multiplyScalar(1 - .95 * n); H[4].copy(t.smoke).multiplyScalar(1 - .8 * n); fogUniform.value = this.scene.fog.density = t.fog * (1 + 1.1 * n); this.nit = n > .002; } this.sky.material.uniforms.uNight.value = n; this.key.intensity = t.keyI * k; this.hemi.intensity = t.hemi[2] * k; this.fill.intensity = t.fill[1] * k; this.scene.environmentIntensity = t.env * k; } moodUniform.value.w = u.od; this.sky?.position.copy(c.position);
    c.updateMatrixWorld(); r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, c);
    this.vp.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); this.ivp.copy(this.vp).invert();
    const asp = c.aspect, dep = this.rt.depthTexture; let src = this.rt;
    if (q.ao) { const a = this.pAO.uniforms; a.tDepth.value = dep; a.uPx.value.set(1 / this.W, 1 / this.H); a.uAsp.value = asp; blit(r, this.pAO, this.rAO); }
    if (q.ao || q.ssr) { const a = this.pRes.uniforms; a.tC.value = src.texture; a.tDepth.value = dep; a.tAO.value = this.rAO.texture; a.uAPx.value.set(2 / this.W, 2 / this.H); a.uT.value = G.time; a.uSea.value = G.world?.sea ? 1 : 0; a.tSim.value = G.world?.sea?.tex || null; blit(r, this.pRes, this.rRes); src = this.rRes; }
    let p = src; const n = this.bd.length; for (let i = 0; i < n; i++) { const a = this.pDown.uniforms; a.t.value = p.texture; a.px.value.set(1 / p.width, 1 / p.height); a.uFirst.value = i ? 0 : 1; blit(r, this.pDown, this.bd[i]); p = this.bd[i]; }
    for (let i = n - 2; i >= 0; i--) { const a = this.pUp.uniforms; a.t.value = p.texture; a.t2.value = this.bd[i].texture; a.px.value.set(1 / p.width, 1 / p.height); a.k.value = .95; blit(r, this.pUp, this.bu[i]); p = this.bu[i]; }
    const sp = _v.copy(c.position).addScaledVector(SUN_VIS, 1000).project(c); let ray = 0; const fwd = c.getWorldDirection(_w).dot(SUN_VIS);
    if (q.rays && fwd > .1) { ray = clamp((fwd - .1) * 2, 0, 1); const a = this.pRays.uniforms; a.tC.value = this.rt.texture; a.tDepth.value = dep; a.uS.value.set(sp.x * .5 + .5, sp.y * .5 + .5); a.uAsp.value = asp; blit(r, this.pRays, this.rRay); }
    for (let i = 0; i < 4; i++) { const s = this.sw[i]; let k = 0; if (s.t < s.life) { const f = s.t / s.life; _v.copy(s.p).project(c); if (_v.z < 1 && _v.z > -1) { const d = s.p.distanceTo(c.position), R = s.size / d; U.uSw.value[i].set(_v.x * .5 + .5, _v.y * .5 + .5, R * Math.sqrt(f), .02 + R * .16); k = s.s * (1 - f) * clamp(40 / d, .2, 1); } } U.uSwS.value[i] = k; }
    U.tC.value = src.texture; U.tB.value = p.texture; U.tR.value = this.rRay.texture; U.uT.value = G.time % 100; U.uOD.value = u.od; U.uDmg.value = u.dmg; U.uSpd.value = u.speed; U.uLow.value = u.low; U.uFlash.value = u.flash; U.uCA.value = u.ca; U.uFade.value = u.fade; U.uRay.value = ray; U.uAsp.value = asp; U.uFocus.value = u.focus; U.uDark.value = u.dark; U.uNight.value = u.night; U.uSl.value.set(u.slice, Math.cos(u.sliceA), Math.sin(u.sliceA));
    blit(r, this.pFin, null);
  }
  // dynamic resolution keeps frame time in budget
  adapt(ms) {
    if (!G.settings?.dynres || document.hidden || ms > 250) return; this.ft = damp(this.ft, ms, 2, .016); this.ftT += ms / 1000; if (this.ftT < 2.5) return;
    if (this.ft > 19.5 && this.dyn > .55) { this.dyn = Math.max(.55, this.dyn - .1); this.ftT = 0; this.resize(); } else if (this.ft < 12.5 && this.dyn < 1) { this.dyn = Math.min(1, this.dyn + .05); this.ftT = -3; this.resize(); } if (G.fx) G.fx.p.mul = this.q.part * clamp((this.dyn - .35) / .5, .45, 1);
  }
}
const _v = new THREE.Vector3(), _w = new THREE.Vector3();

export function makeSky() {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uMood: moodUniform, uHz: hazeUniform, uEnv: { value: 0 }, uT: { value: 0 }, uEcl: { value: 0 }, uNight: { value: 0 }, uSk: { value: Array.from({ length: 6 }, () => new THREE.Vector3()) }, uDisc: { value: .999 }, uAur: { value: 0 }, uStar: { value: 0 }, uCov: { value: 1 }, uPl: { value: new THREE.Vector4(0, 1, 0, 0) }, uPc: { value: new THREE.Vector3() } },
    vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 vD;uniform float uNight,uEnv,uT,uEcl,uDisc,uAur,uStar,uCov;uniform vec4 uPl;uniform vec3 uPc;uniform vec3 uSk[6];${NOISE}${HAZE}
    void main(){vec3 d=normalize(vD);vec3 c=haze(d);float s=max(dot(d,SUN_VIS),0.);
      float y=max(d.y,.0);vec2 p=d.xz/(y+.16);float n=fbm(p*1.1+uT*.006),n2=fbm(p*2.7-uT*.01+n*1.6);float cl=smoothstep(.38,.78,n*.65+n2*.45);
      vec3 lit=mix(uSk[0],uSk[1],pow(s,5.)*(1.-n2*.6))+uSk[5]*(1.-n);
      cl*=uCov;if(uStar>.01){vec2 sp=d.xz/(abs(d.y)+.35)*95.;vec2 si=floor(sp);float sh=h21(si);c+=vec3(.8,.9,1.1)*step(.986,sh)*smoothstep(.26,.0,length(fract(sp)-.5))*1.6*(.5+1.6*h21(si+3.))*uStar*smoothstep(uStar>1.5?-.6:.04,.25,d.y);if(uStar>1.5){float b=fbm(d.xy*3.+d.z*2.),m=pow(max(0.,1.-abs(dot(d,normalize(vec3(.4,.5,-.75))))*2.2),2.);c+=(vec3(.045,.038,.085)*b*b+vec3(.05,.07,.12)*fbm(d.zy*7.)*m)*1.5;}}
      if(uPl.w>0.){float pd=dot(d,normalize(uPl.xyz)),rr=acos(clamp(pd,-1.,1.))/uPl.w;if(rr<1.){vec3 pn=normalize(d-uPl.xyz*pd);vec3 nn=normalize(pn*rr-uPl.xyz*sqrt(1.-rr*rr));float day=smoothstep(-.12,.55,dot(nn,SUN_VIS));float bn=fbm(vec2(nn.y*7.+fbm(nn.xz*3.)*1.6,nn.x*1.7));vec3 pc=mix(uPc*.45,uPc*1.35,bn)+vec3(.10)*smoothstep(.62,.8,fbm(nn.xy*4.+9.));float cr=smoothstep(.42,.7,fbm(nn.xy*9.));pc*=.75+.35*cr;c=mix(c,pc*(day*1.3+.015)+uPc*pow(rr,7.)*day*.9,smoothstep(1.,.985,rr)*(uPl.y<.0?1.:smoothstep(-.02,.12,d.y)));cl*=smoothstep(.9,1.05,rr)*.7+.3;}else c+=uPc*exp(-(rr-1.)*16.)*.35;}
      float k=smoothstep(.0,.2,d.y);c=mix(c,lit,cl*k*.9);
      if(uAur>.5){vec2 q=d.xz/(d.y+.22);float a=0.;for(int i=0;i<3;i++){float fi=float(i);float w=q.y*.55+fi*.9+1.1*vn(vec2(q.x*.55+fi*7.,uT*.035))+.5*vn(vec2(q.x*1.7,uT*.07+fi));float r=abs(fract(w*.5)-.5);a+=smoothstep(.16,.0,r)*(.35+.65*vn(vec2(q.x*7.,uT*.25+fi*3.)));}
        float hk=smoothstep(.05,.22,d.y)*smoothstep(1.1,.35,d.y);c+=mix(vec3(.02,.42,.26),vec3(.22,.08,.42),smoothstep(.18,.75,d.y))*a*hk*.62*(1.-cl*.6);}
      float edge=smoothstep(.30,.46,n*.65+n2*.45)*(1.-smoothstep(.46,.66,n*.65+n2*.45));c+=uSk[2]*edge*k*pow(s,3.)*1.1;
      float disc=smoothstep(uDisc,uDisc+(1.-uDisc)*.29,s);if(uAur>.5)disc*=.22+.10*vn(d.xy*420.);c+=uSk[3]*(disc*22.*(1.-cl*k*.55)+pow(s,350.)*mix(3.,.5,uAur)+pow(s,60.)*mix(.55,.12,uAur));
      // war glow along the horizon
      float a=atan(d.x,d.z+1e-5);float g=pow(max(1.-abs(d.y-.01)*9.,0.),2.);c+=uSk[4]*g*(.15+.35*vn(vec2(a*6.,uT*.25)))*(.4+.6*vn(vec2(a*17.,uT*1.3)));
      if(uEcl>0.){float r=acos(clamp(dot(d,SUN_VIS),-1.,1.))/uEcl;vec2 q=normalize(vec2(d.y-SUN_VIS.y,d.x*SUN_VIS.z-d.z*SUN_VIS.x)+1e-5);c*=smoothstep(.985,1.01,r);float fl=.55+.75*vn(q*4.+vec2(uT*.35,9.))+.5*vn(q*11.+vec2(3.,uT*.6));c+=step(1.,r)*(vec3(9.,2.2,.5)*smoothstep(1.1,1.,r)+vec3(2.6,.32,.05)*fl*pow(max(0.,1.-(r-1.)/(1.6*fl)),3.));}
      if(uEnv>.5){if(d.y<0.)c=mix(c,vec3(.05,.04,.035),smoothstep(0.,-.15,d.y));c=min(c,vec3(14.));
        // softbox cards so painted armour and chrome always have something to reflect
        c+=vec3(.55,.8,1.3)*1.5*smoothstep(.08,.0,abs(d.y-.42))*smoothstep(.35,.6,dot(normalize(d.xz+1e-4),normalize(vec2(.45,-.85))));
        c+=vec3(1.4,.6,.25)*1.1*smoothstep(.05,.0,abs(d.y-.2))*smoothstep(.6,.8,dot(normalize(d.xz+1e-4),normalize(vec2(-.95,-.1))));}
      c*=1.-.95*uNight;gl_FragColor=vec4(clamp(c,0.,60.),1.);}` });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), m); sky.frustumCulled = false; sky.renderOrder = -10; return sky;
}
