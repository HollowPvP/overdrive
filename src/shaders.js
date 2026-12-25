import * as THREE from 'three';
// Visible sun sits low for silhouettes; the shadow-casting key light is steeper so the arena stays lit.
export const SUN_VIS = new THREE.Vector3(-.50, .155, .85).normalize();
export const SUN_KEY = new THREE.Vector3(-.50, .62, .72).normalize();
const f = v => v.toFixed(5);
export const NOISE = /* glsl */`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
`;
export const WET = /* glsl */`
float wetness(vec2 p){float n=vn(p*.035+7.3)*.62+vn(p*.11+3.1)*.28+vn(p*.5)*.1;return smoothstep(.50,.64,n);}
`;
export const HAZE = /* glsl */`
#define SUN_VIS uHz[3]
uniform vec3 uHz[5]; // horizon, zenith, sun glow, sun direction, lit smoke
uniform vec4 uMood; // rgb tint, a = overdrive
vec3 haze(vec3 d){
  float s=max(dot(d,SUN_VIS),0.);
  vec3 c=mix(uHz[0],uHz[1],smoothstep(-.02,.5,d.y));
  c+=uHz[2]*(.22*pow(s,3.)+.55*pow(s,14.))*smoothstep(.75,-.05,d.y);
  c=mix(c,c*vec3(.55,.42,.85)+vec3(.03,.0,.06),uMood.a);
  return c+uMood.rgb;
}`;
export const moodUniform = { value: new THREE.Vector4(0, 0, 0, 0) };
export const hazeUniform = { value: [new THREE.Vector3(.115, .098, .105), new THREE.Vector3(.05, .068, .095), new THREE.Vector3(1, .36, .10), SUN_VIS, new THREE.Vector3(1.15, .72, .45)] };
export const iceUniform = { value: 0 };
const V = (...a) => new THREE.Vector3(...a), arr = (...a) => a.map(v => V(...v));
// Each arena carries its own light, sky and air.
export const THEMES = {
  foundry: { name: 'Foundry District', sub: 'Dusk over a burning steelworks', vis: V(-.50, .155, .85).normalize(), key: V(-.50, .62, .72).normalize(), keyC: 0xffb27a, keyI: 5.2, hemi: [0x8fa3c8, 0x4a3426, 1.1], fill: [0x8fb0e8, 1.9], haze: arr([.115, .098, .105], [.05, .068, .095], [1, .36, .10]), smoke: V(1.15, .72, .45), sky: arr([.05, .045, .055], [1.5, .52, .17], [1.6, .55, .16], [1, .52, .2], [.7, .16, .03], [.055, .06, .085]), disc: .99895, aur: 0, ray: V(1, .62, .36), tint: V(1, 1, 1), ice: 0 },
  shipyard: { name: 'Frozen Shipyard', sub: 'Polar night. Geysers under the ice', vis: V(-.36, .27, .89).normalize(), key: V(-.56, .66, .50).normalize(), keyC: 0xa4c6ff, keyI: 3.5, hemi: [0x7ba0d8, 0x2b3648, 1.05], fill: [0xff9a58, 1.25], haze: arr([.052, .082, .118], [.013, .026, .056], [.20, .36, .62]), smoke: V(.78, .92, 1.15), sky: arr([.014, .022, .04], [.13, .19, .30], [.16, .30, .48], [.75, .90, 1.15], [.35, .16, .05], [.012, .022, .04]), disc: .99968, aur: 1, ray: V(.40, .62, 1), tint: V(.97, 1, 1.06), ice: 1 },
};

// Global height fog with sun in-scatter, shared by every fogged material.
THREE.ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG
varying vec3 vFogV;
#endif`;
THREE.ShaderChunk.fog_vertex = `#ifdef USE_FOG
vFogV=transpose(mat3(viewMatrix))*mvPosition.xyz;
#endif`;
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
uniform float fogDensity; uniform vec3 fogColor; varying vec3 vFogV;
${HAZE}
float fogAmount(vec3 v){float d=length(v);float k=.011*v.y;float hf=abs(k)>1e-3?(1.-exp(-k))/k:1.;return 1.-exp(-fogDensity*d*hf*exp(-max(cameraPosition.y,0.)*.011));}
#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
{float fa=fogAmount(vFogV);gl_FragColor.rgb=mix(gl_FragColor.rgb,haze(normalize(vFogV)),fa);}
#endif`;
export const addMood = sh => { sh.uniforms.uMood = moodUniform; sh.uniforms.uHz = hazeUniform; };
