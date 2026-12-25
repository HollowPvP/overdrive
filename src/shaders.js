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
const vec3 SUN_VIS=vec3(${f(SUN_VIS.x)},${f(SUN_VIS.y)},${f(SUN_VIS.z)});
uniform vec4 uMood; // rgb tint, a = overdrive
vec3 haze(vec3 d){
  float s=max(dot(d,SUN_VIS),0.);
  vec3 c=mix(vec3(.115,.098,.105),vec3(.05,.068,.095),smoothstep(-.02,.5,d.y));
  c+=vec3(1.,.36,.10)*(.22*pow(s,3.)+.55*pow(s,14.))*smoothstep(.75,-.05,d.y);
  c=mix(c,c*vec3(.55,.42,.85)+vec3(.03,.0,.06),uMood.a);
  return c+uMood.rgb;
}`;
export const moodUniform = { value: new THREE.Vector4(0, 0, 0, 0) };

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
export const addMood = sh => { sh.uniforms.uMood = moodUniform; };
