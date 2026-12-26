// All surface textures are generated on the GPU at load: height field -> normal + detail maps.
import * as THREE from 'three';
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); const qs = new THREE.Scene(); qs.add(quad); const qc = new THREE.Camera();
export function blit(r, mat, target) { quad.material = mat; r.setRenderTarget(target); r.render(qs, qc); }
const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const COMMON = /* glsl */`
varying vec2 vUv; 
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float tn(vec2 p,float per){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h1(mod(i,per)),h1(mod(i+vec2(1,0),per)),f.x),mix(h1(mod(i+vec2(0,1),per)),h1(mod(i+vec2(1,1),per)),f.x),f.y);}
float tf(vec2 uv,float per){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*tn(uv*per+float(i)*17.,per);per*=2.;a*=.5;}return s;}
// binary-space-partitioned panel layout. returns (edge distance, panel id, local uv)
vec4 bsp(vec2 uv,int n,float seed){vec2 a=vec2(0),b=vec2(1);float id=seed;
 for(int i=0;i<12;i++){if(i>=n)break;vec2 s=b-a;float r=h1(vec2(id,float(i)*1.7+seed));float t=.3+.4*h1(vec2(id*1.3,float(i)+seed));
  if(s.x*(.75+.5*r)>s.y){float c=a.x+s.x*t;if(uv.x<c)b.x=c;else a.x=c;id=fract(id*7.13+(uv.x<c?.31:.77)+r);}
  else{float c=a.y+s.y*t;if(uv.y<c)b.y=c;else a.y=c;id=fract(id*5.71+(uv.y<c?.17:.59)+r);}}
 vec2 e=min(uv-a,b-uv);return vec4(min(e.x,e.y),id,(uv-a)/(b-a));}
float scratch(vec2 uv,float s){float o=0.;for(int i=0;i<4;i++){float k=float(i);vec2 q=uv*vec2(4.+k*3.,2.+k);q+=vec2(tn(uv*4.+k*9.,4.)*.25,0.);
 float l=tn(vec2(q.x*24.+q.y*(k<2.?8.:-8.)+k*31.,floor(q.y*2.)+k*5.),256.);o=max(o,smoothstep(.90,.985,l)*smoothstep(.45,.75,tn(uv*8.+k*7.,8.)));}return o;}
`;
const H = {
  armor: /* glsl */`vec4 p=bsp(vUv,6,.37);float g=smoothstep(.0,.006,p.x-.0015);h=.7+.3*g+(h1(vec2(p.y,3.))-.5)*.10;
    ao=mix(.42,1.,smoothstep(0.,.008,p.x));tint=.9+.2*h1(vec2(p.y,9.));
    if(h1(vec2(p.y,5.))>.84){float s=smoothstep(.25,.4,abs(fract(p.w*7.)-.5));float m=step(.12,p.z)*step(p.z,.88)*step(.12,p.w)*step(p.w,.88);h-=.3*s*m;ao*=1.-.5*s*m;}
    vec2 q=min(p.zw,1.-p.zw);`,
  metal: /* glsl */`vec4 p=bsp(vUv,7,.71);float g=smoothstep(.0,.008,p.x-.0015);h=.6+.35*g+(h1(vec2(p.y,3.))-.5)*.12;
    ao=mix(.45,1.,smoothstep(0.,.011,p.x));tint=.86+.24*h1(vec2(p.y,9.));float k=h1(vec2(p.y,5.));
    if(k>.72){float s=smoothstep(.2,.35,abs(fract(p.w*9.)-.5));float m=step(.1,p.z)*step(p.z,.9)*step(.1,p.w)*step(p.w,.9);h-=.4*s*m;ao*=1.-.55*s*m;}
    else if(k<.12){float s=.5+.5*cos(p.z*40.);h+=s*.18;ao*=.8+.2*s;}
    vec2 c=fract(vUv*24.)-.5;if(p.x<.024&&p.x>.012){float d=length(c);h+=.25*smoothstep(.28,.18,d);}`,
  // armour of the big machines: broad smooth plates, thin joints, a vent or a line of bolts here and there
  titan: /* glsl */`vec4 p=bsp(vUv,4,.53);vec4 s=bsp(vUv,7,.19);float r=h1(vec2(p.y,7.)),sub=step(.74,r);float g=smoothstep(0.,.005,p.x-.0012),gs=mix(1.,smoothstep(0.,.0035,s.x-.0006),sub*.7);
    h=.66+.3*min(g,gs)+(h1(vec2(p.y,3.))-.5)*.09;ao=mix(.5,1.,smoothstep(0.,.008,p.x))*mix(.82,1.,gs);tint=.93+.14*h1(vec2(p.y,9.));
    if(r<.14){float v=smoothstep(.25,.4,abs(fract(p.w*8.)-.5));float m=step(.2,p.z)*step(p.z,.8)*step(.25,p.w)*step(p.w,.75);h-=.3*v*m;ao*=1.-.5*v*m;}
    vec2 c=fract(vUv*32.)-.5;if(p.x<.02&&p.x>.009&&r>.3&&r<.6){h+=.2*smoothstep(.28,.16,length(c));}`,
  concrete: /* glsl */`vec2 q=vUv*vec2(2.,4.);vec2 e=min(fract(q),1.-fract(q));float d=min(e.x*.5,e.y*.25);float g=smoothstep(.002,.006,d);
    float n=tf(vUv,8.);float cr=abs(tf(vUv+.31,5.)-.5);float ck=smoothstep(.012,.0,cr)*smoothstep(.45,.62,tn(vUv*5.,5.));
    h=.55+.22*g+.25*n-.5*ck-.3*smoothstep(.72,.8,tn(vUv*48.,48.));ao=mix(.55,1.,g)*(1.-.6*ck);tint=.85+.3*h1(floor(q)+3.);
    vec2 t=fract(q*vec2(2.,1.))-.5;float td=length(t*vec2(.25,.25)*4.);h-=.35*smoothstep(.075,.055,td);ao*=mix(.5,1.,smoothstep(.05,.09,td));`,
  floor: /* glsl */`vec4 p=bsp(vUv,5,.13);float g=smoothstep(.0,.004,p.x-.0008);float n=tf(vUv,10.);float cr=abs(tf(vUv+.17,6.)-.5);float ck=smoothstep(.010,.0,cr)*smoothstep(.4,.6,tn(vUv*6.,6.));
    float pl=step(.62,h1(vec2(p.y,4.)));h=.5+.3*g+.2*n-.45*ck*(1.-pl);
    vec2 dp=vUv*96.;vec2 dc=fract(dp)-.5;float s=mod(floor(dp.x)+floor(dp.y),2.);dc=s>.5?vec2(dc.x+dc.y,dc.x-dc.y):vec2(dc.x-dc.y,dc.x+dc.y);
    h+=pl*.2*smoothstep(.5,.3,length(dc*vec2(.7,2.6)));ao=mix(.4,1.,smoothstep(0.,.006,p.x))*(1.-.6*ck*(1.-pl));tint=mix(.95+.15*h1(vec2(p.y,8.)),.6,pl);`,
};
export function makeTextures(r, size = 1024) {
  const out = {}, aniso = Math.min(8, r.capabilities.getMaxAnisotropy());
  const opt = (type) => ({ type, format: THREE.RGBAFormat, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  const strength = { armor: 1.1, metal: 1.5, titan: 1.2, concrete: 2.2, floor: 2.6 };
  for (const k in H) {
    const hrt = new THREE.WebGLRenderTarget(size, size, { ...opt(THREE.HalfFloatType), minFilter: THREE.LinearFilter });
    const m1 = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: COMMON + `void main(){float h=.5,ao=1.,tint=1.;${H[k]} gl_FragColor=vec4(h,ao,tint,1.);}`, depthTest: false });
    blit(r, m1, hrt);
    const mk = () => new THREE.WebGLRenderTarget(size, size, { ...opt(THREE.UnsignedByteType), minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: aniso });
    const nrt = mk(), drt = mk();
    const m2 = new THREE.ShaderMaterial({ uniforms: { t: { value: hrt.texture } }, vertexShader: VS, fragmentShader: `varying vec2 vUv;uniform sampler2D t;void main(){vec2 e=vec2(1./${size}.,0.);
      float dx=texture2D(t,vUv+e).r-texture2D(t,vUv-e).r,dy=texture2D(t,vUv+e.yx).r-texture2D(t,vUv-e.yx).r;gl_FragColor=vec4(normalize(vec3(-dx*${strength[k].toFixed(1)},-dy*${strength[k].toFixed(1)},1.))*.5+.5,1.);}`, depthTest: false });
    blit(r, m2, nrt);
    // detail: r = groove AO * tint/2, g = grunge, b = scratches, a = fine noise
    const m3 = new THREE.ShaderMaterial({ uniforms: { t: { value: hrt.texture } }, vertexShader: VS, fragmentShader: COMMON + `uniform sampler2D t;void main(){vec4 h=texture2D(t,vUv);
      float g=tf(vUv+tf(vUv,4.)*.15,6.);float st=tf(vec2(vUv.x*6.,vUv.y*.5),8.);gl_FragColor=vec4(h.g*h.b*.5,clamp(g*.75+st*.35,0.,1.),scratch(vUv,1.),tn(vUv*256.,256.));}`, depthTest: false, blending: THREE.NoBlending });
    blit(r, m3, drt);
    out[k] = { normal: nrt.texture, detail: drt.texture }; hrt.dispose(); m1.dispose(); m2.dispose(); m3.dispose();
  }
  // tileable noise used by smoke / fire
  const nrt = new THREE.WebGLRenderTarget(512, 512, { ...opt(THREE.UnsignedByteType), minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true });
  blit(r, new THREE.ShaderMaterial({ vertexShader: VS, blending: THREE.NoBlending, fragmentShader: COMMON + `void main(){float a=tf(vUv,4.),b=tf(vUv+.37,8.);float w=0.;float am=.6,pe=6.;for(int i=0;i<3;i++){vec2 p=vUv*pe,ip=floor(p),f=fract(p);float d=1.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y);vec2 c=o+vec2(h1(mod(ip+o,pe)),h1(mod(ip+o,pe)+9.))-f;d=min(d,dot(c,c));}w+=am*(1.-sqrt(d));am*=.5;pe*=2.;}
    gl_FragColor=vec4(a,b,w,1.);}`, depthTest: false }), nrt);
  out.noise = nrt.texture; r.setRenderTarget(null); return out;
}
