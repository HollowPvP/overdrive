import * as THREE from 'three';
import { addMood, NOISE, WET, iceUniform } from './shaders.js';
export const energy = { value: new THREE.Color(.25, 1.5, 2.6) };   // pilot energy colour
export const uCut = { value: new THREE.Vector3(0, 0, -1) };        // view-space pilot position: scenery between camera and mech dithers away
export const uTime = { value: 0 }, uCT = { value: 0 }; // uCT never wraps: cut edges remember when they were made
export function uber(tex, { scale = .25, instanced = false, windows = false, env = 1, glow = energy, cut = false, seam = null } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, normalMap: tex.normal, envMapIntensity: env });
  m.normalMap.repeat.set(1, 1);
  m.onBeforeCompile = sh => {
    addMood(sh); sh.uniforms.uDetail = { value: tex.detail }; sh.uniforms.uEnergy = glow; sh.uniforms.uT = uTime; sh.uniforms.uCut = uCut; sh.uniforms.uI = iceUniform; if (seam) sh.uniforms.uSeam = seam; if (cut) sh.uniforms.uCT = uCT;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aMat; attribute vec4 aCol; varying vec4 vMat; varying vec3 vCol; ${instanced ? 'attribute vec4 iFx; varying vec4 vFx;' : 'varying vec3 vWp;'} ${cut ? 'attribute vec4 aCut; varying vec4 vCut;' : ''} ${seam ? 'varying vec3 vLp;' : ''}`)
      .replace('#include <uv_vertex>', `#include <uv_vertex>
      vNormalMapUv=uv*${scale.toFixed(4)}; vMat=aMat; vCol=aCol.rgb*aCol.rgb; ${instanced ? 'vFx=iFx; vNormalMapUv+=iFx.w;' : 'vWp=(modelMatrix*vec4(position,1.)).xyz;'} ${cut ? 'vCut=aCut;' : ''} ${seam ? 'vLp=(instanceMatrix*vec4(position,1.)).xyz;' : ''}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uDetail; uniform vec3 uEnergy; uniform float uT; varying vec4 vMat; varying vec3 vCol; uniform vec3 uCut; uniform float uI; float gSn=0.; ${instanced ? 'varying vec4 vFx;' : 'varying vec3 vWp;'} ${cut ? 'varying vec4 vCut;uniform float uCT;' : ''} ${seam ? 'varying vec3 vLp;uniform float uSeam;' : ''} float gWear; ${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      ${instanced ? '' : `{vec3 vp=-vViewPosition; float cl=dot(uCut,uCut), ct=dot(vp,uCut)/cl; if(ct<.86&&cl>4.){float cd=length(vp-uCut*max(ct,0.)); float k=smoothstep(1.4,4.2,cd)+smoothstep(.62,.86,ct);
        if(k<fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))))discard;}}`}
      vec4 det=texture2D(uDetail,vNormalMapUv); vec4 det2=texture2D(uDetail,vNormalMapUv*.27+.37);
      float edge=vMat.w; float grun=mix(det.g,det2.g,.5);
      float em=abs(vMat.z);
      gWear=smoothstep(.52,.72,edge*(.35+.65*det2.g)+det.b*.75)*step(em,.01)*step(vMat.x,.72);
      float dirt=smoothstep(.62,.30,grun);
      diffuseColor.rgb*=vCol*(det.r*2.)*mix(1.12,.55,dirt)*(.9+.2*det.a);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.46,.45,.43),gWear*.85);
      ${instanced ? 'diffuseColor.rgb*=mix(1.,.35,clamp(vFx.y,0.,1.)*smoothstep(.35,.6,det2.g));' : `
      float ww=vWp.y<.6?1.:0.; diffuseColor.rgb*=mix(1.,.72,smoothstep(7.,0.,vWp.y)*(.4+.6*grun));
      if(uI>.5){float up=(vec4(normalize(vNormal),0.)*viewMatrix).y;gSn=smoothstep(.45,.85,up+(det2.g-.5)*.55)*step(em,.01);gSn=max(gSn,smoothstep(1.6,0.,vWp.y)*smoothstep(.35,.6,det2.g+.15)*.8*step(em,.01));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.62,.70)*(.86+.28*det.a),gSn);}`}
      if(em>.01)diffuseColor.rgb*=.12;`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=mix(clamp(mix(vMat.x+(.5-grun)*.45+dirt*.12,.30,gWear),.08,1.),.86,gSn);`)
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor=mix(vMat.y,1.,gWear)*(1.-gSn);`)
      .replace('#include <emissivemap_fragment>', `
      ${instanced ? `float eg=vMat.z<0.?1.:vFx.z; totalEmissiveRadiance+=(vMat.z<0.?uEnergy:vCol)*em*eg;
        totalEmissiveRadiance+=vec3(1.,.82,.62)*vFx.x*(.35+gWear);
        totalEmissiveRadiance+=vec3(3.,.5,.06)*clamp(vFx.y,0.,2.)*smoothstep(.53,.60,det2.g)*smoothstep(.66,.60,det2.g)*(.7+.3*sin(uT*17.+vFx.w*50.));`
        : cut ? `float off=vCut.y>0.?uCT-vCut.y:vCut.w<0.&&vCut.w>-9e3?uCT+vCut.w:-1.;totalEmissiveRadiance+=vCol*em*(off<0.?1.:off<1.7?step(.45+off*.2,vn(vec2(off*15.,vCol.g*9.)))*1.3:.03);` // the power fails
        : 'totalEmissiveRadiance+=vCol*em;'}
      ${seam ? `if(uSeam>.01){float gr=smoothstep(.42,.22,det.r)*step(em,.01);float fl=pow(.5+.5*sin(vLp.y*1.9-uT*11.+det2.g*7.),4.);totalEmissiveRadiance+=uEnergy*uSeam*(gr*(.03+.75*fl)+edge*(.004+.03*fl)*step(em,.01));}` : ''}
      ${cut ? `for(int i=0;i<2;i++){float cd=i==0?vCut.x:vCut.z,ct=uCT-(i==0?vCut.y:vCut.w);if(ct>=0.&&ct<45.&&abs(cd)<3.){ // molten edge: white-hot when fresh, then cooling to scorched metal
        float n1=vn(vNormalMapUv*140.+vec2(ct*.4,0.)),hh=exp(-ct*.30),ad=abs(cd)+(n1-.5)*.4;float cp=1.-smoothstep(.0,.02,abs(cd));float ln=smoothstep(.22+.7*hh,0.,ad);
        float k=mix(ln,.12+.88*smoothstep(.62,.25,abs(n1-.5)*2.+ct*.045),cp*(1.-.8*smoothstep(0.,7.,ct)));float ht=hh*k;vec3 hc=mix(vec3(1.,.16,.02),vec3(1.,.60,.22),smoothstep(.2,.85,ht))*ht*6.+vec3(1.5,.5,3.)*2.*exp(-ct*2.2)*k;
        diffuseColor.rgb*=mix(1.,.25,smoothstep(1.3,.0,ad)*(1.-cp*.5));totalEmissiveRadiance+=hc;}}` : ''}
      ${windows ? `{vec2 wu=vNormalMapUv*${(1 / scale).toFixed(3)}*vec2(.16,.24);vec2 wi=floor(wu),wf=fract(wu);float on=step(.86,h21(wi))*step(.35,vn(wi*.13+3.));
        float ms=step(abs(normalize(vNormal).y),2.);totalEmissiveRadiance+=mix(vec3(1.7,.75,.25),vec3(.5,.9,1.3),step(.93,h21(wi+5.)))*on*step(.2,wf.x)*step(wf.x,.8)*step(.3,wf.y)*step(wf.y,.7)*1.4*(1.-step(.01,em));}` : ''}`);
  };
  m.customProgramCacheKey = () => `uber${scale}${instanced}${windows}${cut}${!!seam}`;
  return m;
}
export function floorMaterial(tex) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, normalMap: tex.normal, normalScale: new THREE.Vector2(1.1, 1.1) });
  m.onBeforeCompile = sh => {
    addMood(sh); sh.uniforms.uDetail = { value: tex.detail }; sh.uniforms.uI = iceUniform;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvW=(modelMatrix*vec4(position,1.)).xz; vNormalMapUv=vW*vec2(1.,-1.)*.036;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uDetail; uniform float uI; varying vec2 vW; float gWet,gDrift=0.; ${NOISE}${WET}
      float bx(vec2 p,vec2 b){vec2 d=abs(p)-b;return max(d.x,d.y);}`)
      .replace('#include <color_fragment>', `
      if(uI>.5&&vW.y>198.5)discard; // open sea
      vec4 det=texture2D(uDetail,vNormalMapUv); vec4 det2=texture2D(uDetail,vNormalMapUv*.31+.2);
      gWet=wetness(vW); float gr=mix(det.g,det2.g,.5);
      vec3 col=vec3(.155,.148,.14)*(det.r*2.)*mix(1.25,.55,smoothstep(.62,.3,gr))*(.85+.3*det.a);
      float wearP=smoothstep(.40,.58,det2.g*.6+det.g*.4);
      vec2 aw=abs(vW); float pt=0.; vec3 pc=vec3(.55,.24,.03);
      // lane markings, landing pads, hazard strips
      float l1=min(abs(aw.x-62.),abs(aw.y-62.)); pt=max(pt,step(l1,.35)*step(max(aw.x,aw.y),150.));
      float hz=max(step(abs(max(aw.x,aw.y)-40.),1.4),step(abs(max(aw.x,aw.y)-183.),1.8)); pt=max(pt,hz*step(.5,fract((vW.x+vW.y)*.16)));
      vec2 pd=abs(aw-vec2(112.,0.)); if(aw.y>aw.x)pd=abs(aw-vec2(0.,112.)); float r=length(aw.y>aw.x?aw-vec2(0.,112.):aw-vec2(112.,0.));
      pt=max(pt,step(abs(r-17.),.5)+step(abs(r-14.6),.18)); vec3 wh=vec3(.42,.40,.36);
      if(r<12.){vec2 q=aw.y>aw.x?vec2(vW.x,vW.y-sign(vW.y)*112.):vec2(vW.y,vW.x-sign(vW.x)*112.); float hh=min(bx(vec2(abs(q.x)-4.,q.y),vec2(1.,7.)),bx(q,vec2(4.,1.))); if(hh<0.){pt=1.;pc=wh;}}
      col=mix(col,pc*(.6+.5*gr),pt*wearP*.85);
      if(uI>.5){ // wind-scoured deck, snow drifts, black ice where the foundry would have puddles
        float dr=vn(vW*.021+11.)*.6+vn(vW*.07+4.)*.28+vn(vW*.31)*.12;gDrift=smoothstep(.40,.56,dr+(det2.g-.5)*.22)*(1.-gWet);float ripple=.5+.5*sin(vW.x*.9+vW.y*.45+vn(vW*.12)*9.);
        vec3 sn=vec3(.50,.57,.67)*(.80+.22*ripple+.18*det.a);float ck=smoothstep(.022,.0,abs(vn(vW*.16+31.)-.5))+.6*smoothstep(.016,.0,abs(vn(vW*.37+7.)-.5));vec3 ic=vec3(.035,.085,.12)*(.7+.6*vn(vW*.5))+vec3(.30,.42,.50)*ck*.34;
        col=mix(col*.8,sn,gDrift);col=mix(col,ic,gWet);}
      else col*=mix(1.,.34,gWet); diffuseColor.rgb*=col;`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=clamp(mix(mix(.78-.3*(1.-gr),.9,gDrift),.07,gWet),.05,1.);`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=.05;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal=normalize(mix(normal,normalize(vNormal),gWet*.93));`);
  };
  return m;
}
