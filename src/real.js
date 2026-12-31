/* ---------- 실사 화면 ----------
   움직이는 동안: 미리 구워 둔 빛(아래 '빛 굽기')으로 그려서 가볍고, 멈춘 화면과 밝기가 같아요.
   멈추면: 빛을 조금씩 다르게 수십 번 계산해 겹쳐요(점점 또렷해져요).
   한 번에 쓰는 빛: 해 1 + 스포트 4(창문 한 점 · 조명 한 점 · 벽·바닥에 튕긴 빛 두 점). 모두 그림자가 있어서 겹치면 부드러운 그림자와 간접광이 돼요.
   단위: 빛 세기 I는 (휘도×넓이/π). decay가 음수면 거리 제곱 감쇠(-decay는 가까운 곳 상한), penumbra가 1이면 코사인 분포 */
{const C=THREE.ShaderChunk,sub=(k,re,b)=>{const s=C[k].replace(re,b);if(s===C[k])throw new Error('chunk '+k);C[k]=s};
 /* 그림자 경계를 픽셀마다 조금씩 흩뿌려요: 여러 장이 겹치면 계단 대신 부드러운 번짐이 돼요 */
 sub('shadowmap_pars_fragment','shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );','vec2 jq=fract(sin(vec2(dot(gl_FragCoord.xy+shadowCoord.xy*913.,vec2(12.9898,78.233)),dot(gl_FragCoord.xy+shadowCoord.yx*771.,vec2(39.346,11.135))))*43758.5453)-.5;shadow = texture2DCompare( shadowMap, shadowCoord.xy+jq*1.8/shadowMapSize, shadowCoord.z );');
 sub('lights_pars_begin',/(float getDistanceAttenuation\([^)]*\)\s*\{)/,'$1\nif(decayExponent<0.0)return 1.0/max(lightDistance*lightDistance,-decayExponent);\n');
 sub('lights_pars_begin',/(float getSpotAttenuation\([^)]*\)\s*\{)/,'$1\nif(penumbraCosine>0.99999)return max(angleCosine,0.0)*smoothstep(coneCosine,coneCosine+0.1,angleCosine);\n');
 /* 매끈한 면에는 점처럼 찍히는 빛 대신 방이 비치게 */
 sub('lights_physical_pars_fragment',/reflectedLight\.directSpecular \+= irradiance \* BRDF_GGX/g,'reflectedLight.directSpecular += smoothstep(0.35,0.65,material.roughness)*irradiance * BRDF_GGX');
 sub('bumpmap_pars_fragment',/return normalize\( abs\( fDet \) \* surf_norm - vGrad \);/,'return normalize(abs(fDet)*surf_norm-vGrad+surf_norm*1e-14);');
 /* 주변광 색은 '방 환경 반사의 확산 성분을 얼마나 쓸지'로 바꿔 써요 */
 sub('lights_pars_begin',/(vec3 getAmbientLightIrradiance\([^)]*\)\s*\{)/,'$1\nreturn vec3(0.0);\n');
 sub('lights_fragment_maps',/iblIrradiance \+= getIBLIrradiance\( geometry\.normal \);/,'iblIrradiance += getIBLIrradiance( geometry.normal )*ambientLightColor*RECIPROCAL_PI;')}
/* 구워 둔 빛: 꼭짓점마다 번호(aI)가 있고, 그 번호 칸의 빛을 읽어요 */
const BKU={uBk:{value:null},uBkOn:{value:0}};
if(R.capabilities.isWebGL2){for(const k of['standard','physical']){const L=THREE.ShaderLib[k];if(!L)continue;const ed=(s,a,b)=>{const r=s.replace(a,()=>b);if(r===s)throw new Error('lib '+a);return r};
  L.vertexShader=ed(L.vertexShader,'void main() {','attribute float aI;uniform highp sampler2D uBk;uniform float uBkOn;varying vec3 vBk;\nvoid main() {\nvBk=uBkOn>0.?texelFetch(uBk,ivec2(int(aI+.5)&1023,int(aI+.5)>>10),0).rgb:vec3(0.);');
  /* 계산이 깨진 점(NaN)이 번지면 화면이 까매져요: 여기서 끊어요 */L.fragmentShader=ed(L.fragmentShader,'#include <output_fragment>','#include <output_fragment>\nif(!(gl_FragColor.r+gl_FragColor.g+gl_FragColor.b<1e4))gl_FragColor.rgb=diffuseColor.rgb*vBk*RECIPROCAL_PI;gl_FragColor.rgb=max(gl_FragColor.rgb,vec3(0.));');
  L.fragmentShader=ed(ed(L.fragmentShader,'void main() {','varying vec3 vBk;\nvoid main() {'),'#include <lights_fragment_begin>',ed(THREE.ShaderChunk.lights_fragment_begin,'getAmbientLightIrradiance( ambientLightColor )','max(vBk,vec3(0.))'))}
 THREE.MeshStandardMaterial.prototype.onBeforeCompile=function(s){Object.assign(s.uniforms,BKU)}}
const TONE=`vec3 h3dTone(vec3 c){float l=dot(c,vec3(.2126,.7152,.0722));vec3 a=c*(1.+c/16.)/(1.+c);float m=l*(1.+l/16.)/(1.+l);vec3 b=c*(m/max(l,1e-4));vec3 o=mix(b,a,.64);o=clamp(o*1.12,0.,1.);
  vec3 s=pow(o,vec3(1./2.2));s=mix(s,s*s*(3.-2.*s),.55);return pow(clamp(s,0.,1.),vec3(2.2));}`;
THREE.ShaderChunk.tonemapping_pars_fragment=THREE.ShaderChunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\( vec3 color \) \{ return color; \}/,TONE+'\nvec3 CustomToneMapping( vec3 color ) { return h3dTone(color*toneMappingExposure); }');
R.toneMapping=THREE.CustomToneMapping;R.toneMappingExposure=1.35;

const amb=new THREE.AmbientLight('#ffffff',1);scene.add(amb);
const SUNV=new THREE.Vector3(4.6,7.4,-8.6).normalize(),SKYL=3.1,SUNE=2.5,EXP0=1.5;
const RL={ok:false,on:false,n:0,N:96,NB:72,MS:9000,done:false,t0:0,spots:[],mix:0,FLY:1,Q:1,dis:0};
const fsTri=new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3)),null);fsTri.frustumCulled=false;const fsScene=new THREE.Scene(),fsCam=new THREE.Camera();fsScene.add(fsTri);
const fsMat=(u,f)=>new THREE.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,toneMapped:false,vertexShader:'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'precision highp float;precision highp sampler2D;varying vec2 vUv;'+f});
function fsPass(m,t){fsTri.material=m;R.setRenderTarget(t);R.render(fsScene,fsCam)}
/* 바닥에 비친 모습 */
const MIR={uMir:{value:null},uMirM:{value:new THREE.Matrix4()},uMirOn:{value:0}};
const mirCam=new THREE.PerspectiveCamera();
function glossy(m,k,f0){m.userData.gl=[k,f0];m.onBeforeCompile=s=>{Object.assign(s.uniforms,BKU,MIR,{uMirK:{value:k},uMirF:{value:f0}});
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform mat4 uMirM;varying vec4 vMirP;varying vec3 vMirW;').replace('#include <project_vertex>','#include <project_vertex>\nvec4 mw=modelMatrix*vec4(transformed,1.);vMirP=uMirM*mw;vMirW=mw.xyz;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform highp sampler2D uMir;uniform float uMirOn,uMirK,uMirF;varying vec4 vMirP;varying vec3 vMirW;')
   .replace('#include <output_fragment>','if(uMirOn>0.){vec3 mv=normalize(cameraPosition-vMirW);float mf=(uMirF+(1.-uMirF)*pow(1.-clamp(abs(mv.y),0.,1.),5.))*uMirK;outgoingLight=mix(outgoingLight,texture2D(uMir,clamp(vMirP.xy/vMirP.w,vec2(.002),vec2(.998))).rgb,min(mf,.85)*uMirOn);}\n#include <output_fragment>')};m.customProgramCacheKey=()=>'glossy';return m}
/* 벽거울·화장대 거울: 눈에 가장 크게 들어오는 거울 한 면에 방을 진짜로 비춰요 (나머지는 방 풍경으로 어림) */
const WMR={uWm:{value:null},uWmM:{value:new THREE.Matrix4()},uWmP:{value:new THREE.Vector4()},uWmOn:{value:0}};
function mirrored(m){m.userData.mr=1;m.onBeforeCompile=s=>{Object.assign(s.uniforms,BKU,WMR);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform mat4 uWmM;varying vec4 vWmP;varying vec3 vWmW;').replace('#include <project_vertex>','#include <project_vertex>\nvec4 wq=modelMatrix*vec4(transformed,1.);vWmP=uWmM*wq;vWmW=wq.xyz;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform highp sampler2D uWm;uniform float uWmOn;uniform vec4 uWmP;varying vec4 vWmP;varying vec3 vWmW;').replace('#include <output_fragment>','if(uWmOn>0.&&abs(dot(vWmW,uWmP.xyz)-uWmP.w)<.012)outgoingLight=texture2D(uWm,clamp(vWmP.xy/vWmP.w,vec2(.001),vec2(.999))).rgb*vec3(.93,.945,.94);\n#include <output_fragment>')};m.customProgramCacheKey=()=>'wallmirror';return m}
try{
 if(!R.capabilities.isWebGL2)throw 0;R.extensions.get('EXT_color_buffer_float');R.extensions.get('EXT_color_buffer_half_float');
 for(let i=0;i<4;i++){const s=new THREE.SpotLight('#ffffff',0,0,1.33,1,-.04);s.castShadow=true;s.shadow.mapSize.set(1024,1024);s.shadow.camera.near=.06;s.shadow.camera.far=16;s.shadow.bias=-.00005;s.shadow.normalBias=.002;s.visible=false;scene.add(s,s.target);RL.spots.push(s)}
 const F=THREE.FloatType,HF=THREE.HalfFloatType,rt=(type,filter,depth)=>new THREE.WebGLRenderTarget(4,4,{type,minFilter:filter,magFilter:filter,depthBuffer:!!depth,stencilBuffer:!!depth/* 깊이를 24비트로: 16비트면 몇 m 떨어진 얇은 틈이 점선·줄무늬로 깨져요 */,generateMipmaps:false});
 const can=t=>{R.setRenderTarget(t);const g=R.getContext(),ok=g.checkFramebufferStatus(g.FRAMEBUFFER)===g.FRAMEBUFFER_COMPLETE;R.setRenderTarget(null);return ok};let AT=F;const tt=rt(F,THREE.NearestFilter);if(!can(tt))AT=HF;tt.dispose();
 RL.frame=rt(HF,THREE.NearestFilter,1);if(!can(RL.frame))throw 0;RL.acc=[rt(AT,THREE.NearestFilter),rt(AT,THREE.NearestFilter)];RL.mir=rt(HF,THREE.LinearFilter,1);RL.mirB=[rt(HF,THREE.LinearFilter,1),rt(HF,THREE.LinearFilter)];RL.blA=rt(HF,THREE.LinearFilter);RL.blB=rt(HF,THREE.LinearFilter);RL.met=rt(HF,THREE.NearestFilter);RL.met.setSize(16,16);RL.ad=[0,1].map(()=>{const t=rt(HF,THREE.NearestFilter);t.setSize(1,1);return t});
 RL.mv=new THREE.WebGLRenderTarget(4,4,{type:HF,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:false,stencilBuffer:true,samples:4});if(!can(RL.mv)||R.getContext().getError()){RL.mv.dispose();RL.mv=rt(HF,THREE.LinearFilter,1)}RL.mvO=rt(HF,THREE.LinearFilter,1);RL.HF=HF;RL.rt=rt;
 MIR.uMir.value=RL.mir.texture;
 const ADG=`uniform sampler2D ad;vec3 expo(float e){vec4 m=texture2D(ad,vec2(.5));float x=clamp(${EXP0.toFixed(2)}*pow(.74/exp2(m.a),.8),.75,6.5);return mix(vec3(1.35),x*pow(vec3((m.r+m.g+m.b)/3.)/max(m.rgb,vec3(1e-4)),vec3(.34)),e);}`;
 RL.mAdd=fsMat({a:{value:null},b:{value:null},k:{value:1}},'uniform sampler2D a,b;uniform float k;void main(){vec3 f=clamp(texture2D(b,vUv).rgb,0.,24.);gl_FragColor=vec4(k>=1.?f:mix(texture2D(a,vUv).rgb,f,k),1.);}');
 RL.mBlur=fsMat({a:{value:null},ad:{value:null},d:{value:new THREE.Vector2()},th:{value:0},E:{value:0}},ADG+'uniform sampler2D a;uniform vec2 d;uniform float th,E;void main(){vec3 s=vec3(0.),x=th>0.?expo(E):vec3(1.);float w=0.;for(int i=-6;i<=6;i++){float g=exp(-float(i*i)/14.);vec3 c=min(texture2D(a,vUv+d*float(i)).rgb*x,vec3(8.));if(th>0.)c*=smoothstep(th,th*2.2,max(c.r,max(c.g,c.b)));s+=c*g;w+=g;}gl_FragColor=vec4(s/w,1.);}');
 RL.mMet=fsMat({a:{value:null}},'uniform sampler2D a;void main(){vec3 s=vec3(0.);for(int i=0;i<4;i++)for(int j=0;j<4;j++)s+=min(texture2D(a,vUv+(vec2(float(i),float(j))-1.5)/64.).rgb,vec3(2.5));s/=16.;gl_FragColor=vec4(s,log2(max(dot(s,vec3(.2126,.7152,.0722)),1e-3)));}');
 RL.mAd=fsMat({a:{value:null},b:{value:null},k:{value:1}},'uniform sampler2D a,b;uniform float k;void main(){vec4 s=vec4(0.);for(int i=0;i<16;i++)for(int j=0;j<16;j++)s+=texture2D(a,(vec2(float(i),float(j))+.5)/16.);s/=256.;gl_FragColor=k>=1.?s:mix(texture2D(b,vec2(.5)),s,k);}');
 /* 마지막 한 장: a=전체 보기 쪽, b=안쪽. E만큼 섞고(드나들 때), 노출·색온도·번짐·비네트 */
 RL.mOut=fsMat({a:{value:null},b:{value:null},base:{value:null},bl:{value:null},ad:{value:null},E:{value:0},mx:{value:1},se:{value:0}},`${ADG}uniform sampler2D a,b,base,bl;uniform float E,mx,se;${TONE}
  float hs(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+se)*43758.5453);}
  vec3 enc(vec3 o){return mix(pow(o,vec3(.41666))*1.055-.055,o*12.92,vec3(lessThanEqual(o,vec3(.0031308))));}
  void main(){vec2 q=vUv-.5;float r=dot(q,q);vec3 g=texture2D(bl,vUv).rgb*.045,s=vec3(0.);
   if(E<1.)s+=(1.-E)*enc(h3dTone((texture2D(a,vUv).rgb*.975*expo(0.)+g)*(1.-.12*r)));
   if(E>0.)s+=E*enc(h3dTone((texture2D(b,vUv).rgb*.975*expo(1.)+g)*(1.-.34*r)));
   s*=mix(vec3(1.),vec3(1.-.2*smoothstep(.17,.5,r)),E);if(mx<1.)s=mix(texture2D(base,vUv).rgb,s,mx);gl_FragColor=vec4(s+(hs(gl_FragCoord.xy)-.5)/200.,1.);}`);
 RL.ok=true}catch(e){console.warn('real off',e);RL.ok=false}

function realSize(){if(!RL.ok)return;const v=R.getDrawingBufferSize(new THREE.Vector2()),w=v.x,h=v.y;for(const t of[RL.frame,...RL.acc])t.setSize(w,h);RL.mir.setSize(w>>1,h>>1);if(RL.base)RL.base.dispose();RL.base=new THREE.FramebufferTexture(w,h,THREE.RGBAFormat);RL.blA.setSize(Math.max(2,w>>3),Math.max(2,h>>3));RL.blB.setSize(Math.max(2,w>>3),Math.max(2,h>>3));RL.w=w;RL.h=h;moveSize()}
function moveSize(){const w=Math.max(4,Math.round(RL.w*RL.Q)),h=Math.max(4,Math.round(RL.h*RL.Q));RL.mv.setSize(w,h);RL.mvO.setSize(w,h);RL.mirF=false;for(const t of RL.mirB)t.setSize(Math.max(2,w>>2),Math.max(2,h>>2))}

/* 고르게 퍼진 난수: 16개씩 섞은 R2 수열 */
const PERM=(()=>{const rn=rnd(77),o=[];for(let p=0;p<12;p++){const a=[...Array(16).keys()];for(let i=15;i>0;i--){const j=Math.floor(rn()*(i+1));[a[i],a[j]]=[a[j],a[i]]}o.push(a)}return o})();
const fr=v=>v-Math.floor(v);function r2(i,p){const k=(i&~15)+PERM[p%12][i&15];return[fr(.5+p*.137+(k+1)*.7548776662466927),fr(.5+p*.311+(k+1)*.5698402909980532)]}
let rs=1;const rr=()=>{rs=(rs*16807)%2147483647;return rs/2147483647};

/* 바깥으로 난 창 */
const PORTS=[];for(const w of WALLS)for(const [a,b,k] of w.ops){if(k!=='w'&&k!=='l'&&k!=='s')continue;const m=(a+b)/2,o=w.t/2+4,pa=w.hor?roomAt(m,w.c+o):roomAt(w.c+o,m),pb=w.hor?roomAt(m,w.c-o):roomAt(w.c-o,m);if(!!pa===!!pb)continue;
 const y0=k==='s'?0:k==='l'?45:90,y1=k==='w'?210:215,s=pa?1:-1,r=pa||pb;PORTS.push({hor:w.hor,c:cm(w.c),a:cm(a+5),b:cm(b-5),y0:cm(y0+5),y1:cm(y1-5),s,k:r.k,A:cm(b-a-10)*cm(y1-y0-10),x:cm(w.hor?m:w.c),z:cm(w.hor?w.c:m)})}
const nearRoom=(r,k)=>r===k||(r==='안방 발코니'&&(k==='안방'||k==='드레스룸2'))||(r==='실외기실'&&k==='드레스룸2')||(r==='다용도실'&&k==='주방·식당');
const texAvg=t=>{if(t.userData.avg)return t.userData.avg;let c=new THREE.Color(.75,.75,.75);try{const im=t.image;if(im&&im.width){const q=document.createElement('canvas');q.width=q.height=1;const x=q.getContext('2d');x.drawImage(im,0,0,1,1);const d=x.getImageData(0,0,1,1).data;c.setRGB(d[0]/255,d[1]/255,d[2]/255).convertSRGBToLinear()}}catch(e){}return t.userData.avg=c};

/* 천장 위 그늘막: 벽과 천장 틈으로 햇빛이 새지 않게 (그림자만 있고 보이지 않아요) */
const roofG=new THREE.Group();{const m=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false,side:THREE.DoubleSide});for(const r of ROOMS){const b=new THREE.Mesh(new THREE.BoxGeometry(cm(r.w+20),.12,cm(r.d+20)),m);b.position.set(cm(r.x+r.w/2),cm(H)+.075,cm(r.z+r.d/2));b.castShadow=true;roofG.add(b)}}roofG.visible=false;scene.add(roofG);
/* 켜져 있는 조명을 '빛나는 면'으로 */
function lampList(){const out=[];for(const[id,g]of groups){const u=g.userData;if(!u.light||!u.on||!g.visible)continue;const it=st.items.find(i=>i.id===id);if(!it)continue;const b=DEF[it.t].b,w=cm(it.w),d=cm(it.d),col=new THREE.Color(KEL[it.L.k]||KEL[4000]).lerp(new THREE.Color('#ffffff'),.5),p=it.L.p,e=it.e||0;
  const L={g,w,d,col,kind:'rect',y:cm(H-8),I:.6*p,x:g.position.x,z:g.position.z};
  if(b==='panel'){L.y=cm(H-it.h-2);L.I=1.2*p}
  else if(b==='cove'||b==='ind'){L.kind='ring';L.y=cm(H-3);L.I=1.1*p}
  else if(b==='down'||b==='down3'){L.kind='down';L.y=cm((it.top??H)-3);L.I=(b==='down3'?.5:.22)*p}
  else if(b==='wash'){L.kind='line';L.y=cm(DEF[it.t].up?12:H-10);L.I=.6*p}
  else if(b==='line'){L.kind='line';L.y=cm(H-it.h-1);L.I=.6*p}
  else if(b==='pendant'){L.kind='ball';L.y=cm((it.e??145)+3);L.I=.3*p}
  else if(b==='floorlamp'){L.kind='ball';L.y=cm(it.h-16);L.I=.25*p}
  else if(b==='tablelamp'){L.kind='ball';L.y=cm(e+it.h*.7);L.I=.12*p}
  out.push(L)}return out}
const tz2=new THREE.Vector2(),tv0=new THREE.Vector3(),tv1=new THREE.Vector3(),tq=new THREE.Quaternion(),UPV=new THREE.Vector3(0,1,0);
/* 반구 위 코사인 분포 방향 */
function cosDir(n,u,v,out){const a=u*6.2831853,r=Math.sqrt(v),z=Math.sqrt(Math.max(0,1-v));out.set(Math.cos(a)*r,z,Math.sin(a)*r);tq.setFromUnitVectors(UPV,n);return out.applyQuaternion(tq)}
function lampPoint(L,u,v,P,N){const g=L.g;let x=(u-.5)*L.w,z=(v-.5)*L.d;N.set(0,-1,0);
  if(L.kind==='ring'){const per=2*(L.w+L.d),q=u*per,ins=.18+v*.35;if(q<L.w){x=q-L.w/2;z=-L.d/2+ins}else if(q<2*L.w){x=q-1.5*L.w;z=L.d/2-ins}else if(q<2*L.w+L.d){z=q-2*L.w-L.d/2;x=-L.w/2+ins}else{z=q-2*L.w-1.5*L.d;x=L.w/2-ins}}
  else if(L.kind==='down'){x=(u-.5)*.06;z=(v-.5)*.06}
  else if(L.kind==='line'){const D=1;z=-L.d/2+.05+v*.06*D;N.set(0,L.y<.5?1:-1,.35).normalize()}
  else if(L.kind==='ball'){x=(u-.5)*.1;z=(v-.5)*.1;N.set(0,v>.5?1:-1,0)}
  P.set(x,0,z).applyAxisAngle(UPV,g.rotation.y).add(tv0.set(L.x,L.y,L.z));N.applyAxisAngle(UPV,g.rotation.y);return L.kind==='ball'?2:1}

const rayB=new THREE.Raycaster();let rayList=[];
function hitScene(o,d){rayB.set(o,d);rayB.near=.01;rayB.far=30;const hs=rayB.intersectObjects(rayList,false);for(const h of hs){const m=Array.isArray(h.object.material)?h.object.material[h.face.materialIndex]:h.object.material;if(m.transparent)continue;return{p:h.point,n:h.face.normal.clone().transformDirection(h.object.matrixWorld),m}}return null}
const albedo=(m,c)=>{c.copy(m.color||c.set(.7,.7,.7));if(m.map)c.multiply(texAvg(m.map));if(m.metalness>.3)c.multiplyScalar(.6);c.r=Math.min(c.r,.88);c.g=Math.min(c.g,.88);c.b=Math.min(c.b,.88);return c};

/* 빛 한 줄기를 쏘아 부딪힌 곳들 가운데 하나를 새 빛으로 */
const PS={P:new THREE.Vector3(),N:new THREE.Vector3(),D:new THREE.Vector3(),C:new THREE.Color(),A:new THREE.Color()};
function particle(s,i,src=RL.src,srcW=RL.srcW){const{P,N,D,C,A}=PS,[a0,a1]=r2(i,8),[b0,b1]=r2(i,9);let u=r2(i,10)[0]*srcW,j=0;while(j<src.length-1&&u>src[j].w){u-=src[j].w;j++}const S=src[j],pr=S.w/srcW;let k=1/pr;
 if(S.port){portPoint(S.port,a0,a1,P,N);if(S.sun){D.copy(SUNV).negate();const c=D.dot(N);if(c<=.02){s.intensity=0;return}C.set('#fff0d8');k*=SUNE*S.port.A*c/Math.PI}else{cosDir(N,b0,b1,D);C.set('#f5f8fd');k*=SKYL*S.port.A/Math.PI}}
 else{k*=lampPoint(S.lamp,a0,a1,P,N)*S.lamp.I;cosDir(N,b0,b1,D);C.copy(S.lamp.col)}
 C.multiplyScalar(k);const V=[];let E=0;for(let b=0;b<4;b++){const h=hitScene(P,D);if(!h)break;if(h.n.dot(D)>0)h.n.negate();albedo(h.m,A);C.multiply(A);const e=Math.max(C.r,C.g,C.b);E+=e;V.push([h.p.clone().addScaledVector(h.n,.02),h.n.clone(),C.clone(),e]);if(e<.03*k)break;P.copy(h.p).addScaledVector(h.n,.01);cosDir(h.n,rr(),rr(),D)}
 if(!V.length){s.intensity=0;return}let q=V[0],t=rr()*E;for(const v of V){q=v;if((t-=v[3])<=0)break}/* 센 빛이 벽 바로 앞에 놓이면 그 벽만 하얗게 타요: 셀수록 가까운 곳을 더 눌러요 */const kk=E/q[3];setSpot(s,q[0],q[1],q[2],kk,-Math.max(.4,Math.max(q[2].r,q[2].g,q[2].b)*kk/150))}
function portPoint(p,u,v,P,N){const l=p.a+(p.b-p.a)*u,y=p.y0+(p.y1-p.y0)*v;if(p.hor){P.set(l,y,p.c+p.s*.06);N.set(0,0,p.s)}else{P.set(p.c+p.s*.06,y,l);N.set(p.s,0,0)}}
function setSpot(s,p,n,c,k,decay){const m=Math.max(c.r,c.g,c.b)*k;s.intensity=m;if(m<=0)return;s.color.setRGB(c.r*k/m,c.g*k/m,c.b*k/m);s.position.copy(p);s.target.position.copy(p).add(n);s.target.updateMatrixWorld();s.decay=decay;s.penumbra=1;if(s.angle!==1.33){s.shadow.bias=-.00005;s.angle=1.33;const sc=s.shadow.camera;sc.near=.06;sc.far=16;sc.fov=0}}

/* ---------- 빛 굽기 ----------
   집 전체를 재질·방별 덩어리로 합치고, 꼭짓점마다 간접광(창·조명·벽에 튕긴 빛)을 계산해 텍스처에 담아요.
   움직이는 동안은 이 빛 + 해 그림자 한 장만 쓰니 가볍고, 멈춘 화면과 밝기가 같아요.
   세계는 둘: in=방 안에서(온벽·천장), out=전체 보기(낮은 벽). 가구·바닥은 같은 덩어리를 같이 써요 */
const BK={H:0,units:new Map(),cl:new Map(),spots:[],sig:'',stamp:0,geos:[],wallGeos:[],env:{},envQ:[],src:[],srcW:0,rays:[],sun:true,cut:''};
const WD={};for(const k of['in','out']){WD[k]={k,g:new THREE.Group(),p:new THREE.Group(),n:0,first:true,fade:0};scene.add(WD[k].g,WD[k].p);WD[k].g.visible=WD[k].p.visible=false}
const liftG=new THREE.Group();scene.add(liftG);
const sunO=new THREE.DirectionalLight('#fff1dc',2);sunO.position.copy(sun.position);sunO.target.position.copy(sun.target.position);sunO.castShadow=true;sunO.shadow.mapSize.set(2048,2048);Object.assign(sunO.shadow.camera,{left:-10,right:10,top:10,bottom:-10,near:1,far:45});sunO.shadow.normalBias=.02;sunO.shadow.radius=3;sunO.visible=false;scene.add(sunO,sunO.target);
if(RL.ok)try{
 for(let i=0;i<8;i++){const s=new THREE.SpotLight('#ffffff',0,0,1.33,1,-.04);s.castShadow=true;s.shadow.mapSize.set(512,512);s.shadow.camera.near=.06;s.shadow.camera.far=16;s.shadow.bias=-.00005;s.shadow.normalBias=0;s.visible=false;scene.add(s,s.target);BK.spots.push(s)}
 const nt=()=>RL.rt(RL.HF,THREE.NearestFilter);BK.fr=nt();for(const k in WD){WD[k].acc=[nt(),nt()];WD[k].show=[nt(),nt()]}
 BK.cam=new THREE.OrthographicCamera(-1001,-1000,1,-1,.001,.002);
 const PV=`attribute float aI;uniform float uH;void dot1(){int k=int(aI+.5);gl_Position=vec4((float(k&1023)+.5)/512.-1.,(float(k>>10)+.5)/uH*2.-1.,0.,1.);gl_PointSize=1.;}`;BK.uH={value:1};
 BK.mPt=new THREE.ShaderMaterial({lights:true,depthTest:false,depthWrite:false,toneMapped:false,uniforms:THREE.UniformsUtils.clone(THREE.UniformsLib.lights),vertexShader:`${PV}
  attribute vec3 aN;varying vec3 vP;varying vec3 vN;
  #include <common>
  #include <shadowmap_pars_vertex>
  void main(){dot1();vP=position;vN=aN;
  #if NUM_SPOT_LIGHT_COORDS > 0
   #pragma unroll_loop_start
   for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
    vSpotLightCoord[ i ] = spotLightMatrix[ i ] * vec4( position, 1. );
   }
   #pragma unroll_loop_end
  #endif
  }`,fragmentShader:`varying vec3 vP;varying vec3 vN;
  #include <common>
  #include <packing>
  #include <lights_pars_begin>
  #include <shadowmap_pars_fragment>
  void main(){vec3 E=vec3(0.);GeometricContext g;g.position=vP;g.normal=normalize(vN);IncidentLight L;
  #if NUM_SPOT_LIGHTS > 0
   #pragma unroll_loop_start
   for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
    getSpotLightInfo( spotLights[ i ], g, L );
    #if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
    if( L.visible ) L.color *= getShadow( spotShadowMap[ i ], spotLightShadows[ i ].shadowMapSize, spotLightShadows[ i ].shadowBias, spotLightShadows[ i ].shadowRadius, vSpotLightCoord[ i ] );
    #endif
    E += max( dot( g.normal, L.direction ), 0. ) * L.color;
   }
   #pragma unroll_loop_end
  #endif
  gl_FragColor=vec4(E,1.);}`});BK.mPt.uniforms.uH=BK.uH;
 BK.mFill=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:false,uniforms:{uH:BK.uH,c:{value:new THREE.Color()}},vertexShader:PV+'void main(){dot1();}',fragmentShader:'uniform vec3 c;void main(){gl_FragColor=vec4(c,1.);}'});
 BK.mCon=fsMat({c:{value:new THREE.Color()}},'uniform vec3 c;void main(){gl_FragColor=vec4(c,1.);}');
 /* 원래 조각들은 고르기·빛 계산에만 쓰고, 그리지는 않아요 */
 scene.remove(itemG,wallG,wallL,floorG,ceilG);sun.shadow.autoUpdate=sunO.shadow.autoUpdate=false;hemi.visible=false;for(const m of labelG.children)m.material.opacity=1.66}catch(e){console.warn('bake off',e);RL.ok=false;scene.add(itemG,wallG,wallL,floorG,ceilG)}
const offReal=e=>{console.warn('real',e);RL.ok=false;R.setRenderTarget(null);scene.add(itemG,wallG,wallL,floorG,ceilG);for(const k in WD)scene.remove(WD[k].g,WD[k].p);scene.remove(liftG,sunO);for(const s of[...RL.spots,...BK.spots])s.visible=false;BKU.uBkOn.value=0;MIR.uMirOn.value=0;hemi.visible=sun.visible=true;sun.shadow.autoUpdate=true;sun.shadow.bias=-.0014;amb.intensity=1;R.shadowMap.type=THREE.PCFSoftShadowMap;R.toneMapping=THREE.CustomToneMapping;scene.environment=envTex;sky.material.color.setScalar(1.15);plainEye();dirty=true};

/* 벽 속인지 (벽 속에 든 꼭짓점은 까맣게 나오니 옆 꼭짓점의 빛을 빌려요) */
const SOL=[];for(const w of WALLS){const h=w.t/2-.3,sg=(a,b,y0,y1)=>{if(b-a>1)SOL.push(w.hor?[a,b,y0,y1,w.c-h,w.c+h]:[w.c-h,w.c+h,y0,y1,a,b])};let s=w.s0-w.t/2;
 for(const[a,b,k]of[...w.ops].sort((p,q)=>p[0]-q[0])){sg(s,a,0,H);if(k==='d'||k==='e'||k==='s')sg(a,b,215,H);if(k==='w'){sg(a,b,0,90);sg(a,b,210,H)}if(k==='l'){sg(a,b,0,45);sg(a,b,215,H)}s=b}sg(s,w.s1+w.t/2,0,H)}
const inWall=(x,y,z,top)=>{x*=100;y*=100;z*=100;if(y>top)return false;for(const s of SOL)if(x>s[0]&&x<s[1]&&y>=s[2]-.5&&y<s[3]&&z>s[4]&&z<s[5])return true;return false};
/* 겹치는 꼭짓점 합치기 */
function weld(g,a,b){const p=g.attributes.position.array,n=g.attributes.normal.array,uv=g.attributes.uv&&g.attributes.uv.array,ix=g.index&&g.index.array,P=[],N=[],U=[],I=new Array(b-a);let c=0;
 const put=j=>{P.push(p[j*3],p[j*3+1],p[j*3+2]);N.push(n[j*3],n[j*3+1],n[j*3+2]);U.push(uv?uv[j*2]:0,uv?uv[j*2+1]:0);return c++};
 if(ix){const mp=new Int32Array(g.attributes.position.count).fill(-1);for(let i=a;i<b;i++){const j=ix[i];I[i-a]=mp[j]<0?(mp[j]=put(j)):mp[j]}}
 else{let cap=256;while(cap<(b-a)*2)cap<<=1;const T=new Int32Array(cap).fill(-1),mk=cap-1,A=Math.abs;for(let j=a;j<b;j++){let h=((Math.round(p[j*3]*5e3)*73856093)^(Math.round(p[j*3+1]*5e3)*19349663)^(Math.round(p[j*3+2]*5e3)*83492791))&mk,v;
   while((v=T[h])>=0){if(A(P[v*3]-p[j*3])<3e-5&&A(P[v*3+1]-p[j*3+1])<3e-5&&A(P[v*3+2]-p[j*3+2])<3e-5&&A(N[v*3]-n[j*3])<.02&&A(N[v*3+1]-n[j*3+1])<.02&&A(N[v*3+2]-n[j*3+2])<.02&&(!uv||(A(U[v*2]-uv[j*2])<2e-3&&A(U[v*2+1]-uv[j*2+1])<2e-3)))break;h=(h+1)&mk}
   if(v<0)v=T[h]=put(j);I[j-a]=v}}
 return{P,N,U,I}}
/* 큰 면은 잘게 나눠야 빛이 부드럽게 번져요. 변의 길이만 보고 나누니 이웃한 삼각형과 어긋나지 않아요 */
function split(q,mx){const m2=mx*mx,{P,N,U}=q,d2=(a,b)=>{const x=P[a*3]-P[b*3],y=P[a*3+1]-P[b*3+1],z=P[a*3+2]-P[b*3+2];return x*x+y*y+z*z};
 for(let it=0;it<7;it++){const I=q.I;let any=false;for(let i=0;i<I.length&&!any;i+=3)any=d2(I[i],I[i+1])>m2||d2(I[i+1],I[i+2])>m2||d2(I[i+2],I[i])>m2;if(!any)return;const E=new Map(),O=[];
  const mid=(a,b)=>{if(d2(a,b)<=m2)return-1;const k=a<b?a*4194304+b:b*4194304+a;let v=E.get(k);if(v===undefined){v=P.length/3;for(let c=0;c<3;c++){P.push((P[a*3+c]+P[b*3+c])/2);N.push((N[a*3+c]+N[b*3+c])/2)}for(let c=0;c<2;c++)U.push((U[a*2+c]+U[b*2+c])/2);E.set(k,v)}return v};
  for(let i=0;i<I.length;i+=3){let a=I[i],b=I[i+1],c=I[i+2],x=mid(a,b),y=mid(b,c),z=mid(c,a);const n=(x>=0)+(y>=0)+(z>=0);if(!n){O.push(a,b,c);continue}if(n===3){O.push(a,x,z,x,b,y,z,y,c,x,y,z);continue}
   while(n===1?x<0:z>=0){[a,b,c,x,y,z]=[b,c,a,y,z,x]}
   if(n===1)O.push(a,x,c,x,b,c);else if(d2(a,y)<d2(x,c))O.push(x,b,y,a,x,y,a,y,c);else O.push(x,b,y,a,x,c,x,y,c)}
  q.I=O}}
const mA=new THREE.Matrix4(),mB=new THREE.Matrix4(),nA=new THREE.Matrix3(),bv=new THREE.Vector3();
/* 물건 하나(또는 벽·바닥 한 벌)의 조각들. 모양이 그대로면 다시 만들지 않아요 */
/* 속이 찬 물건과 벽 속에 넣는 보이지 않는 빛가림막: 바닥과 맞닿은 틈으로 빛이 새지 않게 해요 */
const coreM=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false,side:THREE.DoubleSide});coreM.shadowSide=THREE.DoubleSide;
/* 그림자 격자 한 칸 안에서 깊이가 변하는 만큼 뒤로 물려요: 제 면에 그림자를 드리우지 않게 */
const coreD=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});coreD.onBeforeCompile=s=>{const k='gl_FragColor = packDepthToRGBA( fragCoordZ );';if(!s.fragmentShader.includes(k))throw new Error('coreD');s.fragmentShader=s.fragmentShader.replace(k,'gl_FragColor=packDepthToRGBA(min(.99999,fragCoordZ+.8*fwidth(fragCoordZ)));')};
const CI=[0,1,3,0,3,2,4,6,7,4,7,5,0,4,5,0,5,1,2,3,7,2,7,6,0,2,6,0,6,4,1,5,7,1,7,3];
function core(u,m){const g=m.geometry,k=m.userData.solid;if(!g.boundingBox)g.computeBoundingBox();const a=g.boundingBox.min,b=g.boundingBox.max,sx=m.scale.x,sz=m.scale.z,D=[(b.x-a.x)*sx,b.y-a.y,(b.z-a.z)*sz],mn=Math.min(...D);if(mn<cm(8))return;mA.multiplyMatrices(mB,m.matrixWorld);const f=k==='c'?.3:k==='s'?.24:0,q=Math.min(cm(3.2),mn*.3),Q=[q,k==='s'?D[1]*.34:q,q],low=mA.elements[5]>.999&&a.y+mA.elements[13]<.012,ix=(Q[0]+D[0]*f*.5)/sx,iz=(Q[2]+D[2]*f*.5)/sz,V=new Float32Array(24);
 for(let i=0;i<8;i++){bv.set(i&4?b.x-ix:a.x+ix,i&2?b.y-Q[1]:a.y+(low?cm(.25):Q[1]),i&1?b.z-iz:a.z+iz).applyMatrix4(mA);V[i*3]=bv.x;V[i*3+1]=bv.y;V[i*3+2]=bv.z}u.co.push([m,V])}
function unit(key,ver,root,o={}){let u=BK.units.get(key);if(u&&u.ver===ver){u.live=BK.stamp;return u}const old=u;u={key,ver,ps:[],co:[],n:0,live:BK.stamp,base:-1};root.updateMatrixWorld(true);mB.copy(root.matrixWorld).invert();
 const add=m=>{if(m.isLight||(!m.visible&&!o.all))return;if(m.isMesh&&m.castShadow&&m.userData.solid)core(u,m);if(m.isMesh)for(const[mt,s,c]of Array.isArray(m.material)?m.geometry.groups.map(q=>[m.material[q.materialIndex],q.start,q.count]):[[m.material,0,(m.geometry.index||m.geometry.attributes.position).count]]){
   const q=weld(m.geometry,s,s+c),{P,N}=q;mA.multiplyMatrices(mB,m.matrixWorld);nA.getNormalMatrix(mA);for(let i=0;i<P.length;i+=3){bv.set(P[i],P[i+1],P[i+2]).applyMatrix4(mA);P[i]=bv.x;P[i+1]=bv.y;P[i+2]=bv.z;bv.set(N[i],N[i+1],N[i+2]).applyMatrix3(nA).normalize();N[i]=bv.x;N[i+1]=bv.y;N[i+2]=bv.z}
   if(o.ceil){/* 천장에 붙은 것의 윗면은 위에서 내려다볼 때 방을 가려요 */const I=[];for(let i=0;i<q.I.length;i+=3){const a=q.I[i];if(N[a*3+1]>.5&&P[a*3+1]>cm(H-14))continue;I.push(a,q.I[i+1],q.I[i+2])}if(!I.length)continue;q.I=I}
   let room=null,con=false;if(o.wall){let x=0,y=0,z=0,k=P.length/3;for(let i=0;i<P.length;i+=3){x+=P[i];y+=P[i+1];z+=P[i+2]}x/=k;y/=k;z/=k;if(mt!==glassM&&q.I.length<=6){let hid=N[1]<-.5&&y<.01;/* 벽 속에 다 묻힌 면만 빼요. 두께가 다른 벽이 만나 조금이라도 드러나면 남겨요 */if(!hid){hid=true;for(let i=0;i<P.length&&hid;i+=3)hid=inWall(P[i]+(x-P[i])*.03+N[0]*.01,P[i+1]+(y-P[i+1])*.03+N[1]*.01,P[i+2]+(z-P[i+2])*.03+N[2]*.01,o.top)}if(hid)continue}const r=roomAt((x+N[0]*.08)*100,(z+N[2]*.08)*100);room=r?r.k:'';con=o.top===H&&N[1]>.5&&y>cm(H)-.01}
   if(o.room)room=o.room(m);
   if(!mt.transparent&&!con)split(q,o.wall&&(mt===frameM||mt===caseM||mt===leafM||mt===handleM)?.7:o.mx);
   /* 빛을 재는 자리: 면에서 조금 띄우고, 모서리는 안쪽으로 조금 들여요 */
   const n=P.length/3,S=new Float32Array(n*3),W=new Float32Array(n),I=q.I;let mn=1;for(let i=0;i<I.length;i+=3){const t=[I[i],I[i+1],I[i+2]],cx=(P[t[0]*3]+P[t[1]*3]+P[t[2]*3])/3,cy=(P[t[0]*3+1]+P[t[1]*3+1]+P[t[2]*3+1])/3,cz=(P[t[0]*3+2]+P[t[1]*3+2]+P[t[2]*3+2])/3;for(const v of t){const x=cx-P[v*3],y=cy-P[v*3+1],z=cz-P[v*3+2],L=Math.hypot(x,y,z)||1,k=Math.min(.016,L*.4)/L;S[v*3]+=x*k;S[v*3+1]+=y*k;S[v*3+2]+=z*k;W[v]++}}
   for(let v=0;v<n;v++){const w=W[v]||1;for(let c=0;c<3;c++)S[v*3+c]=P[v*3+c]+S[v*3+c]/w+N[v*3+c]*.014}
   let R0=null;if(o.wall||o.flat){const bad=new Uint8Array(n);let any=0,ok=0;for(let v=0;v<n;v++){if(inWall(S[v*3],S[v*3+1],S[v*3+2],o.top||H)){bad[v]=1;any++}else ok++}if(any&&ok){R0=new Int32Array(n);for(let v=0;v<n;v++)R0[v]=bad[v]?-1:v;for(let t=0;t<10&&any;t++){const pr=R0.slice();for(let i=0;i<I.length;i+=3)for(let c=0;c<3;c++){const a=I[i+c],b=I[i+(c+1)%3];if(pr[a]<0&&pr[b]>=0&&R0[a]<0){R0[a]=pr[b];any--}if(pr[b]<0&&pr[a]>=0&&R0[b]<0){R0[b]=pr[a];any--}}}for(let v=0;v<n;v++)if(R0[v]<0)R0[v]=v}}
   u.ps.push({m:mt,o:m,room,con,cs:m.castShadow,rs:m.receiveShadow,ro:m.renderOrder,P,N,U:q.U,I,S,R0,off:u.n,n});u.n+=n}
  for(const c of m.children)add(c)};for(const c of root.children)add(c);
 if(old&&old.n===u.n){u.base=old.base;u.live=BK.stamp}BK.units.set(key,u);return u}
/* 덩어리용 재질 사본: 방마다 비치는 풍경이 달라요 */
function clone(m,tag){const k=m.uuid+tag;let c=BK.cl.get(k);if(!c){c=m.clone();if(m.userData.gl)glossy(c,...m.userData.gl);if(m.userData.mr)mirrored(c);BK.cl.set(k,c);c.h3r=tag[0]==='i'?tag.slice(1):null;if(c.h3r!=null&&c.isMeshStandardMaterial&&BK.env[c.h3r])c.envMap=BK.env[c.h3r].texture;
   if(m.toneMapped===false&&m.emissive&&m.emissiveIntensity)c.emissiveIntensity=m.emissiveIntensity*1.7;else if(m.blending===THREE.AdditiveBlending)c.opacity=m.opacity*.5}c.h3s=BK.stamp;return c}
const liftId=()=>drag&&drag.moved?drag.it.id:null;
/* 바뀐 것이 있으면 덩어리를 다시 묶기 */
function assemble(){const lift=liftId();let sg=wallVer+'|'+floorVer+'|'+lift;for(const[id,g]of groups)sg+=id===lift?'':`|${id},${g.userData.ver},${g.position.x},${g.position.z},${g.rotation.y}`;if(sg===BK.sig)return false;BK.sig=sg;const t0=performance.now();BK.stamp++;
 const list=[],IDM=new THREE.Matrix4();list.push([unit('F',floorVer,floorG,{all:1,flat:1,mx:.3,room:m=>{const r=roomAt(m.position.x*100,m.position.z*100);return r?r.k:''}}),'F',IDM],[unit('C',floorVer,ceilG,{all:1,flat:1,mx:.4,room:m=>{const r=roomAt(m.position.x*100,m.position.z*100);return r?r.k:''}}),'I',IDM],[unit('W',wallVer,wallG,{all:1,wall:1,mx:.38,top:H}),'I',IDM],[unit('L',wallVer,wallL,{all:1,wall:1,mx:.42,top:100}),'O',IDM]);
 for(const[id,g]of groups){const u=unit(id,g.userData.ver,g,{ceil:g.userData.ceil,mx:.46});if(id!==lift)list.push([u,g.userData.ceil?'I':'S',g.matrixWorld])}
 for(const[k,u]of BK.units)if(u.live!==BK.stamp)BK.units.delete(k);
 /* 빛 텍스처에서 칸 나눠 주기 (0번 칸은 늘 같은 밝기) */
 const fresh=[];let top=BK.top||1;for(const u of BK.units.values())if(u.base<0){u.base=top;top+=u.n;fresh.push(u)}BK.top=top;
 if(top>BK.H*1024){let q=1;for(const u of BK.units.values()){u.base=q;q+=u.n}BK.top=q;BK.H=Math.ceil(q*1.4/16384)*16;for(const t of[BK.fr,...WD.in.acc,...WD.in.show,...WD.out.acc,...WD.out.show])t.setSize(1024,BK.H);BK.uH.value=BK.H;for(const k in WD){const w=WD[k];w.first=true;BK.mCon.uniforms.c.value.setScalar(k==='in'?1.6:2.6);for(const t of w.show)fsPass(BK.mCon,t)}}
 else if(fresh.length){const n=fresh.reduce((a,u)=>a+u.n,0),A=new Float32Array(n);let q=0;for(const u of fresh)for(let i=0;i<u.n;i++)A[q++]=u.base+i;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3));g.setAttribute('aI',new THREE.BufferAttribute(A,1));const pt=new THREE.Points(g,BK.mFill),sc=new THREE.Scene();pt.frustumCulled=false;sc.add(pt);R.autoClear=false;for(const k in WD){BK.mFill.uniforms.c.value.setScalar(k==='in'?1.6:2.6);for(const t of WD[k].show){R.setRenderTarget(t);R.render(sc,BK.cam)}}R.autoClear=true;g.dispose()}
 for(const g of BK.geos)g.dispose();BK.geos=[];BK.wallGeos=[];for(const k in WD){WD[k].g.clear();WD[k].p.clear()}
 const bins=new Map(),cnt={S:0,F:0,I:0,O:0};for(const[u,part,M]of list){let room=null;if(!'FCWL'.includes(u.key)){const x=M.elements[12]*100,z=M.elements[14]*100,a=u.key&&groups.get(u.key).rotation.y||0,r=roomAt(x,z)||roomAt(x+Math.sin(a)*25,z+Math.cos(a)*25)||roomAt(x-Math.sin(a)*25,z-Math.cos(a)*25);room=r?r.k:''}
  cnt[part]+=u.n;for(const p of u.ps){const rm=room??p.room,wl=u.key==='W',k=part+wl+p.m.uuid+rm+p.cs+p.rs+p.ro;let b=bins.get(k);if(!b)bins.set(k,b={part,wl,p,rm,l:[],nv:0,ni:0});b.l.push([p,u,M]);b.nv+=p.n;b.ni+=p.I.length}}
 for(const b of bins.values()){const P=new Float32Array(b.nv*3),N=new Float32Array(b.nv*3),U=new Float32Array(b.nv*2),A=new Float32Array(b.nv),I=new Uint32Array(b.ni),rg=[];let v=0,j=0;
  for(const[p,u,M]of b.l){const e=M.elements,id=M===IDM,p0=p.P,n0=p.N;for(let i=0;i<p.n;i++){const x=p0[i*3],y=p0[i*3+1],z=p0[i*3+2],a=n0[i*3],c=n0[i*3+1],d=n0[i*3+2],o=(v+i)*3;if(id){P[o]=x;P[o+1]=y;P[o+2]=z;N[o]=a;N[o+1]=c;N[o+2]=d}else{P[o]=e[0]*x+e[8]*z+e[12];P[o+1]=y+e[13];P[o+2]=e[2]*x+e[10]*z+e[14];N[o]=e[0]*a+e[8]*d;N[o+1]=c;N[o+2]=e[2]*a+e[10]*d}A[v+i]=p.con?0:u.base+p.off+(p.R0?p.R0[i]:i)}
   U.set(p.U,v*2);if(b.wl)rg.push([p.o,j,p.I.length]);for(let i=0;i<p.I.length;i++)I[j+i]=p.I[i]+v;v+=p.n;j+=p.I.length}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(N,3));g.setAttribute('uv',new THREE.BufferAttribute(U,2));g.setAttribute('aI',new THREE.BufferAttribute(A,1));g.setIndex(new THREE.BufferAttribute(I,1));BK.geos.push(g);if(b.wl)BK.wallGeos.push({g,rg,full:I.slice()});
  const put=(w,tag)=>{const m=new THREE.Mesh(g,clone(b.p.m,tag));m.castShadow=b.p.cs;m.receiveShadow=b.p.rs;m.renderOrder=b.p.ro;m.userData.floor=b.part==='F';m.userData.ceil=b.part==='I'&&!b.wl;m.matrixAutoUpdate=false;w.g.add(m)};if(b.part!=='O')put(WD.in,'i'+b.rm);if(b.part!=='I')put(WD.out,'o')}
 /* 빛가림막 */
 for(const part of['S','I','O']){const L=list.filter(q=>q[1]===part&&q[0].co.length),n=L.reduce((a,q)=>a+q[0].co.length,0);if(!n)continue;const P=new Float32Array(n*24),I=new Uint32Array(n*36),rg=[];let c=0;for(const[u,,M]of L){const e=M.elements;for(const[o,V]of u.co){for(let i=0;i<8;i++){const x=V[i*3],z=V[i*3+2],k=(c*8+i)*3;P[k]=e[0]*x+e[8]*z+e[12];P[k+1]=V[i*3+1]+e[13];P[k+2]=e[2]*x+e[10]*z+e[14]}for(let i=0;i<36;i++)I[c*36+i]=CI[i]+c*8;if(u.key==='W')rg.push([o,c*36,36]);c++}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setIndex(new THREE.BufferAttribute(I,1));BK.geos.push(g);if(rg.length)BK.wallGeos.push({g,rg,full:I.slice()});const put=w=>{const m=new THREE.Mesh(g,coreM);m.customDepthMaterial=coreD;m.castShadow=true;m.frustumCulled=false;m.matrixAutoUpdate=false;w.g.add(m)};if(part!=='O')put(WD.in);if(part!=='I')put(WD.out)}
 /* 빛을 잴 점들 */
 for(const part of['S','I','O']){const L=list.filter(q=>q[1]===part||(part==='S'&&q[1]==='F')),n=L.reduce((a,q)=>a+q[0].n,0),P=new Float32Array(n*3),N=new Float32Array(n*3),A=new Float32Array(n);let v=0;
  for(const[u,,M]of L){const e=M.elements;for(const p of u.ps)for(let i=0;i<p.n;i++,v++){const x=p.S[i*3],y=p.S[i*3+1],z=p.S[i*3+2],a=p.N[i*3],d=p.N[i*3+2];P[v*3]=e[0]*x+e[8]*z+e[12];P[v*3+1]=y+e[13];P[v*3+2]=e[2]*x+e[10]*z+e[14];N[v*3]=e[0]*a+e[8]*d;N[v*3+1]=p.N[i*3+1];N[v*3+2]=e[2]*a+e[10]*d;A[v]=u.base+p.off+i}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('aN',new THREE.BufferAttribute(N,3));g.setAttribute('aI',new THREE.BufferAttribute(A,1));BK.geos.push(g);const put=w=>{const m=new THREE.Points(g,BK.mPt);m.frustumCulled=false;m.matrixAutoUpdate=false;w.p.add(m)};if(part!=='O')put(WD.in);if(part!=='I')put(WD.out)}
 for(const[k,c]of BK.cl)if(c.h3s!==BK.stamp){c.dispose();BK.cl.delete(k)}
 /* 빛 계산용: 부딪힐 물체와 빛나는 것들 */
 const rays=[],add=o=>{if(o.isLight||!o.visible)return;if(o.isMesh)rays.push(o);for(const c of o.children)add(c)};for(const g of[wallG,floorG,ceilG])for(const c of g.children){const v=c.visible;c.visible=true;add(c);c.visible=v}for(const[id,g]of groups)if(id!==lift){const v=g.visible;g.visible=true;add(g);g.visible=v}rayList=rays;
 BK.src=[];for(const p of PORTS){BK.src.push({port:p,w:SKYL*p.A/Math.PI});const c=-(p.hor?SUNV.z:SUNV.x)*p.s;if(c>.05)BK.src.push({port:p,sun:1,w:SUNE*p.A*c/Math.PI*.8})}BK.lamps=lampList().map(l=>({l,w:l.I}));for(const{l,w}of BK.lamps)BK.src.push({lamp:l,w});BK.srcW=BK.src.reduce((a,b)=>a+b.w,0);BK.ports=PORTS.map(p=>({p,w:p.A}));BK.portW=BK.ports.reduce((a,b)=>a+b.w,0);BK.lampW=BK.lamps.reduce((a,b)=>a+b.w,0);
 BK.mirs=[];for(const[id,g]of groups)if(id!==lift)g.traverse(o=>{if(!o.isMesh||!o.material.userData||!o.material.userData.mr)return;const G=o.geometry;if(!G.boundingBox)G.computeBoundingBox();const b=G.boundingBox;o.updateWorldMatrix(true,false);BK.mirs.push({p:new THREE.Vector3((b.min.x+b.max.x)/2,(b.min.y+b.max.y)/2,b.max.z).applyMatrix4(o.matrixWorld),n:new THREE.Vector3(0,0,1).transformDirection(o.matrixWorld),u:new THREE.Vector3(1,0,0).transformDirection(o.matrixWorld),w:b.max.x-b.min.x,h:b.max.y-b.min.y})});BK.wm=null;BK.wmT=0;
 for(const k in WD)WD[k].n=0;BK.envQ=null;BK.sun=true;BK.cut='';BK.ms=performance.now()-t0;BK.nv=BK.top;return true}
/* 끌고 있는 물건: 덩어리에서 꺼내 따로 움직여요 (빛은 원래 자리 것) */
function lift(){const id=liftId(),g=id&&groups.get(id);if(!g){if(liftG.children.length){for(const m of liftG.children)m.geometry.dispose();liftG.clear();BK.lv=null}return}
 const u=unit(id,g.userData.ver,g,{ceil:g.userData.ceil,mx:.46}),k=id+u.ver+eye+u.base;if(u.base<0)return;if(BK.lv!==k){for(const m of liftG.children)m.geometry.dispose();liftG.clear();BK.lv=k;const r=roomAt(g.position.x*100,g.position.z*100);
  for(const p of u.ps){const q=new THREE.BufferGeometry(),A=new Float32Array(p.n);for(let i=0;i<p.n;i++)A[i]=u.base+p.off+i;q.setAttribute('position',new THREE.BufferAttribute(new Float32Array(p.P),3));q.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(p.N),3));q.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(p.U),2));q.setAttribute('aI',new THREE.BufferAttribute(A,1));q.setIndex(p.I);const m=new THREE.Mesh(q,clone(p.m,eye?'i'+(r?r.k:''):'o'));m.castShadow=p.cs;m.receiveShadow=p.rs;m.renderOrder=p.ro;liftG.add(m)}}
 g.updateMatrixWorld();liftG.position.copy(g.position);liftG.rotation.copy(g.rotation);liftG.updateMatrixWorld(true);BK.sun=true}
/* 잘라 낸 벽 반영 */
function applyCut(){const s=cutHidden.map(m=>m.id).join();if(s===BK.cut)return;if(BK.cut!==''||s)dissolve(200);BK.cut=s;for(const{g,rg,full}of BK.wallGeos){const a=g.index.array;a.set(full);for(const[o,i,n]of rg)if(!o.visible)a.fill(0,i,i+n);g.index.needsUpdate=true}}

/* 무엇을 그릴지: mv=움직이는 화면, st=멈춘 화면, bk=빛 굽기 */
let MD='';
function mode(m,k){if(RL.lab!==labelG.children[0]){RL.lab=labelG.children[0];for(const q of labelG.children)q.material.opacity=1.66}labelG.visible=k==='out'&&labelOn&&m!=='bk';BKU.uBk.value=WD[k].show[0].texture;if(MD===m+k)return;MD=m+k;const I=k==='in',bk=m==='bk';WD.in.g.visible=I;WD.out.g.visible=!I;WD.in.p.visible=bk&&I;WD.out.p.visible=bk&&!I;roofG.visible=I;sky.visible=I&&!bk;ground.visible=!I&&!bk;
 sun.visible=I&&!bk;sunO.visible=!I&&!bk;for(const s of RL.spots)s.visible=m==='st';for(const s of BK.spots)s.visible=bk;R.shadowMap.type=m==='mv'?THREE.PCFSoftShadowMap:THREE.BasicShadowMap;BKU.uBkOn.value=m==='mv'?1:0;MIR.uMirOn.value=0;
 amb.intensity=I?.13:.42;sky.material.opacity=1;sun.intensity=SUNE;sunO.intensity=2;sky.material.color.setScalar(1.05);R.toneMapping=THREE.NoToneMapping;scene.environment=envTex;for(const s of[sun,sunO]){s.shadow.bias=m==='st'||s===sun?-.0003:-.0014;s.shadow.autoUpdate=m==='st'}
 if(m==='st')BK.sun=true;else if(m==='mv'&&BK.sunJ){BK.sunJ=false;for(const s of[sun,sunO]){s.shadow.camera.up.set(0,1,0);s.position.copy(s.target.position).addScaledVector(SUNV,16)}}}
const skySpot=(s,q,n)=>{const[u,v]=r2(q,1),y=Math.max(.06,v),r=Math.sqrt(1-y*y),a=u*6.2831853;s.position.set(MIDX+Math.cos(a)*r*26,y*26,MIDZ+Math.sin(a)*r*26);s.target.position.set(MIDX,0,MIDZ);s.target.updateMatrixWorld();s.color.set('#f1f5fb');s.intensity=2*.74/n;s.decay=0;s.penumbra=0;if(s.angle!==.36){s.angle=.36;const c=s.shadow.camera;c.near=14;c.far=40;c.fov=0}s.shadow.bias=-.0004};
function choose(L,W,u){u*=W;let j=0;while(j<L.length-1&&u>L[j].w){u-=L[j].w;j++}return[L[j],L[j].w/W,Math.min(.9999,Math.max(0,u/L[j].w))]}
const cW=new THREE.Color(),pP=new THREE.Vector3(),pN=new THREE.Vector3();
const portSpot=(s,i,L,W,k)=>{const[u,v]=r2(i,2);if(!(W>0)){s.intensity=0;return}const[q,pr]=choose(L,W,r2(i,3)[0]);portPoint(q.p,u,v,pP,pN);setSpot(s,pP,pN,cW.set('#f5f8fd'),SKYL*q.p.A/Math.PI/pr*k,-.03)};
const lampSpot=(s,i,L,W,k)=>{const[u,v]=r2(i,4);if(!(W>0)){s.intensity=0;return}const[q,pr]=choose(L,W,r2(i,5)[0]),f=lampPoint(q.l,u,v,pP,pN);setSpot(s,pP,pN,cW.copy(q.l.col),f*q.l.I/pr*k,q.l.kind==='line'?-.12:-.05)};
/* 빛 여덟 줄기로 모든 꼭짓점을 한 번 비추고 평균에 더하기 */
function bakeStep(w){const i=w.n,S=BK.spots;mode('bk',w.k);if(!i)rs=20261230;S.forEach((s,j)=>{const a=r2(i,j)[1]*6.2831853;s.shadow.camera.up.set(Math.cos(a),.37,Math.sin(a))});
 if(w.k==='out')S.forEach((s,j)=>skySpot(s,i*8+j,8));else{for(let j=0;j<2;j++){portSpot(S[j],i*2+j,BK.ports,BK.portW,.5);lampSpot(S[2+j],i*2+j,BK.lamps,BK.lampW,.5)}for(let j=0;j<4;j++){particle(S[4+j],i*4+j,BK.src,BK.srcW);S[4+j].intensity*=.25}}
 R.setRenderTarget(BK.fr);R.render(scene,BK.cam);const[a,b]=w.acc,u=RL.mAdd.uniforms;u.a.value=a.texture;u.b.value=BK.fr.texture;u.k.value=1/(i+1);fsPass(RL.mAdd,b);w.acc=[b,a];w.n++;if(w.n>=RL.NB)w.fade=w.first?12:45}
/* 계산한 빛을 화면에 쓰는 빛으로 부드럽게 옮기기 */
function showMix(w,k){const[a,b]=w.show,u=RL.mAdd.uniforms;u.a.value=a.texture;u.b.value=w.acc[0].texture;u.k.value=k;fsPass(RL.mAdd,b);w.show=[b,a]}

/* 방마다 비치는 풍경 */
const ENVR=ROOMS.filter(r=>r.w*r.d>15000);
function envStep(){const r=BK.envQ.shift();try{const c=BK.cube||(BK.cube=new THREE.CubeCamera(.05,40,new THREE.WebGLCubeRenderTarget(128,{type:THREE.HalfFloatType})));mode('mv','in');c.position.set(cm(r.x+r.w/2),1.35,cm(r.z+r.d/2));c.updateMatrixWorld();const lv=liftG.visible,sb=selBox.visible;liftG.visible=selBox.visible=false;c.update(R,scene);liftG.visible=lv;selBox.visible=sb;
  const pm=RL.pm||(RL.pm=new THREE.PMREMGenerator(R)),had=BK.env[r.k];BK.env[r.k]=pm.fromCubemap(c.renderTarget.texture,had||null);if(!had)for(const m of BK.cl.values())if(m.h3r===r.k&&m.isMeshStandardMaterial)m.envMap=BK.env[r.k].texture}catch(e){console.warn('env',e);BK.envQ=[]}}

/* ---- 움직이는 화면 ---- */
function mirrorPass(i,rt){/* 멈춘 화면은 거울면을 아주 조금씩 기울여 거친 바닥처럼, 움직이는 화면은 작게 그려 흐려요 */const[u,v]=r2(i,6),a=u*6.2831853,r=i<0?0:.016*Math.sqrt(-2*Math.log(1-v*.97)),n=tv0.set(Math.cos(a)*r,1,Math.sin(a)*r).normalize();
 const f=pN.set(0,0,-1).applyQuaternion(cam.quaternion),t=Math.min(3,f.y<-.05?-cam.position.y/f.y:3),pv=pP.copy(cam.position).addScaledVector(f,t);pv.y=0;
 const refl=q=>{const d=q.clone().sub(pv).dot(n);return q.clone().addScaledVector(n,-2*d)};const e=refl(cam.position),at=refl(cam.position.clone().add(f)),up=new THREE.Vector3(0,1,0).applyQuaternion(cam.quaternion);up.addScaledVector(n,-2*up.dot(n));
 mirCam.position.copy(e);mirCam.up.copy(up);mirCam.lookAt(at);mirCam.near=cam.near;mirCam.far=cam.far;mirCam.projectionMatrix.copy(cam.projectionMatrix);mirCam.projectionMatrixInverse.copy(cam.projectionMatrixInverse);mirCam.updateMatrixWorld();
 MIR.uMirM.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(mirCam.projectionMatrix).multiply(mirCam.matrixWorldInverse);
 for(const m of WD.in.g.children)if(m.userData.floor)m.visible=false;MIR.uMirOn.value=0;R.setRenderTarget(rt);R.render(scene,mirCam);for(const m of WD.in.g.children)if(m.userData.floor)m.visible=true;MIR.uMir.value=rt.texture;MIR.uMirOn.value=1}
/* 어느 거울을 비출까: 앞에 있고, 화면에 들어오고, 가리지 않은 것 가운데 가장 크게 보이는 것 */
const wmF=new THREE.Frustum(),wmV=new THREE.Vector3(),wmS=new THREE.Sphere(),wmB=new THREE.Vector4(),wmQ=new THREE.Vector4(),wmPl=new THREE.Plane();
function pickMirror(now){if(!BK.mirs||!BK.mirs.length||!eye||cam.position.y>cm(H))return null;const t=performance.now();if(!now&&t-(BK.wmT||0)<160)return BK.wm&&wmV.copy(cam.position).sub(BK.wm.p).dot(BK.wm.n)>.03?BK.wm:null;BK.wmT=t;wmF.setFromProjectionMatrix(mA.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));let best=null,bs=.012;
 for(const m of BK.mirs){const v=wmV.copy(cam.position).sub(m.p),d=v.dot(m.n),L=v.length();if(d<.05)continue;const sc=m.w*m.h*d/(L*L*L);if(sc<=bs)continue;wmS.set(m.p,Math.hypot(m.w,m.h)*.5);if(!wmF.intersectsSphere(wmS))continue;
  let see=false;for(const[a,b]of[[0,0],[-.38,.3],[.38,.3],[-.38,-.3],[.38,-.3]]){const q=m.p.clone().addScaledVector(m.u,a*m.w);q.y+=b*m.h;q.addScaledVector(m.n,.02);const e=q.sub(cam.position),l=e.length(),h=hitScene(cam.position,e.divideScalar(l));if(!h||h.p.distanceTo(cam.position)>l-.04){see=true;break}}if(see){best=m;bs=sc}}
 return BK.wm=best}
function wallMirror(m,still){const w=still?RL.w:Math.max(2,Math.round(RL.w*RL.Q*.55)),h=still?RL.h:Math.max(2,Math.round(RL.h*RL.Q*.55)),k=still?'wmS':'wmM',rt=RL[k]||(RL[k]=RL.rt(RL.HF,THREE.LinearFilter,1));if(rt.width!==w||rt.height!==h)rt.setSize(w,h);
 const n=m.n,rf=q=>q.addScaledVector(n,-2*wmV.copy(q).sub(m.p).dot(n)),f=new THREE.Vector3(0,0,-1).applyQuaternion(cam.quaternion),e=rf(cam.position.clone()),at=rf(cam.position.clone().add(f)),up=new THREE.Vector3(0,1,0).applyQuaternion(cam.quaternion);up.addScaledVector(n,-2*up.dot(n));
 mirCam.position.copy(e);mirCam.up.copy(up);mirCam.lookAt(at);mirCam.near=cam.near;mirCam.far=cam.far;mirCam.projectionMatrix.copy(cam.projectionMatrix);mirCam.updateMatrixWorld();WMR.uWmM.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(mirCam.projectionMatrix).multiply(mirCam.matrixWorldInverse);WMR.uWmP.value.set(n.x,n.y,n.z,m.p.dot(n));
 /* 거울 뒤에 있는 벽과 장은 잘라 내기. 거울 바로 뒤판이 섞여 줄무늬가 생기지 않게 5mm 앞에서 잘라요 */const E=mirCam.projectionMatrix.elements;wmPl.setFromNormalAndCoplanarPoint(n,wmV.copy(m.p).addScaledVector(n,.005)).applyMatrix4(mirCam.matrixWorldInverse);wmB.set(wmPl.normal.x,wmPl.normal.y,wmPl.normal.z,wmPl.constant);wmQ.set((Math.sign(wmB.x)+E[8])/E[0],(Math.sign(wmB.y)+E[9])/E[5],-1,(1+E[10])/E[14]);wmB.multiplyScalar(2/wmB.dot(wmQ));E[2]=wmB.x;E[6]=wmB.y;E[10]=wmB.z+1-.003;E[14]=wmB.w;mirCam.projectionMatrixInverse.copy(mirCam.projectionMatrix).invert();
 /* 화면에서 거울이 차지하는 네모만 그려요 */let x0=1,x1=-1,y0=1,y1=-1,all=false;const vv=wmV.clone().crossVectors(n,m.u);for(const a of[-.5,.5])for(const b of[-.5,.5]){wmQ.set(m.p.x+m.u.x*a*m.w+vv.x*b*m.h,m.p.y+m.u.y*a*m.w+vv.y*b*m.h,m.p.z+m.u.z*a*m.w+vv.z*b*m.h,1).applyMatrix4(mirCam.matrixWorldInverse).applyMatrix4(mirCam.projectionMatrix);if(wmQ.w<.02)all=true;const X=wmQ.x/wmQ.w,Y=wmQ.y/wmQ.w;x0=Math.min(x0,X);x1=Math.max(x1,X);y0=Math.min(y0,Y);y1=Math.max(y1,Y)}
 const px=v=>Math.min(1,Math.max(0,v*.5+.5)),sx=all?0:Math.max(0,Math.floor(px(x0)*w)-3),sy=all?0:Math.max(0,Math.floor(px(y0)*h)-3);rt.scissorTest=true;rt.scissor.set(sx,sy,all?w:Math.max(1,Math.min(w,Math.ceil(px(x1)*w)+3)-sx),all?h:Math.max(1,Math.min(h,Math.ceil(px(y1)*h)+3)-sy));
 WMR.uWmOn.value=0;MIR.uMirOn.value=0;R.setRenderTarget(rt);R.render(scene,mirCam);WMR.uWm.value=rt.texture}
function blur(s,d,tmp,dx,dy){const u=RL.mBlur.uniforms;u.th.value=0;u.a.value=s.texture;u.d.value.set(dx/s.width,0);fsPass(RL.mBlur,tmp);u.a.value=tmp.texture;u.d.value.set(0,dy/s.height);fsPass(RL.mBlur,d)}
function bloom(t,E){const u=RL.mBlur.uniforms;u.ad.value=RL.ad[0].texture;u.E.value=E;u.a.value=t;u.th.value=1.1;u.d.value.set(3/RL.w,0);fsPass(RL.mBlur,RL.blA);u.a.value=RL.blA.texture;u.th.value=0;u.d.value.set(0,14/RL.h);fsPass(RL.mBlur,RL.blB);u.a.value=RL.blB.texture;u.d.value.set(14/RL.w,0);fsPass(RL.mBlur,RL.blA)}
/* 방 밝기에 눈이 천천히 적응하듯 노출 맞추기 (읽어 오지 않고 그래픽 쪽에서만) */
function meter(t,k){RL.mMet.uniforms.a.value=t;fsPass(RL.mMet,RL.met);const[a,b]=RL.ad,u=RL.mAd.uniforms;u.a.value=RL.met.texture;u.b.value=a.texture;u.k.value=k;fsPass(RL.mAd,b);RL.ad=[b,a]}
/* 화면에 내보내기. last에 적어 두면 같은 장을 다시 낼 수 있어요 */
function present(a,b,E,mx,se){RL.last=[a,b,E];const o=RL.mOut.uniforms;o.a.value=a;o.b.value=b;o.E.value=E;o.base.value=RL.base;o.bl.value=RL.blA.texture;o.ad.value=RL.ad[0].texture;o.mx.value=mx;o.se.value=se;fsPass(RL.mOut,null)}
/* 지금 화면을 찍어 두고, 다음 장들과 짧게 겹쳐 넘기기 */
function dissolve(T){if(!RL.last||!RL.base)return;present(...RL.last,RL.on&&RL.mix<1?RL.mix:1,0);R.copyFramebufferToTexture(tz2.set(0,0),RL.base);RL.dis={t:performance.now(),T}}
function drawWorld(k,t){mode('mv',k);if(BK.sun){(k==='in'?sun:sunO).shadow.needsUpdate=true}
 if(k==='in'){sky.material.opacity=1-ease((cam.position.y-2.5)/3);sky.visible=sky.material.opacity>.01;/* 천장 위에서 내려다볼 때는 천장에 달린 것을 숨겨요 */const up=cam.position.y<cm(H)-.02;for(const m of WD.in.g.children)if(m.userData.ceil)m.visible=up;const wm=up&&CAM.E===1?pickMirror():null;if(wm)wallMirror(wm);/* 거울이 보일 때는 흐릿한 바닥 반사를 두 장에 한 번만 새로 그려요 */if(wm&&RL.mirF){RL.mirF=false;MIR.uMir.value=RL.mirB[0].texture;MIR.uMirOn.value=1}else{mirrorPass(-1,RL.mirB[0]);blur(RL.mirB[0],RL.mirB[0],RL.mirB[1],1.1,1.1);RL.mirF=true}if(wm)WMR.uWmOn.value=1}R.setRenderTarget(t);R.render(scene,cam);MIR.uMirOn.value=WMR.uWmOn.value=0}
function moveFrame(dt){if(!RL.w)realSize();if(RL.on)realStop();assemble();lift();cutWalls();applyCut();const E=CAM.E,w=WD[eye?'in':'out'];
 /* 처음 열 때는 빛을 조금이라도 계산하고 보여 줘요 */
 for(const k of E<=0?['out']:E>=1?['in']:['out','in']){const q=WD[k];if(q.first&&q.n<Math.min(6,RL.NB)){while(q.n<Math.min(6,RL.NB))bakeStep(q);showMix(q,1)}}
 const two=E>0&&E<1;if(E<1)drawWorld('out',two?RL.mvO:RL.mv);if(E>0)drawWorld('in',RL.mv);BK.sun=two?BK.sun:false;if(!two&&!drag)BK.sunK=E;const a=(two?RL.mvO:RL.mv).texture,b=RL.mv.texture;
 if(E>0)meter(b,E<.3||RL.fresh?1:1-Math.exp(-dt/.3));RL.fresh=false;bloom(E>.5?b:a,E>.5?1:0);let mx=1;if(RL.dis){mx=(performance.now()-RL.dis.t)/RL.dis.T;if(mx>=1){mx=1;RL.dis=null}else mx=mx*mx*(3-2*mx)}present(a,b,E,mx,RL.fc=(RL.fc||0)+1&7)}

/* ---- 멈춘 화면 ---- */
function realStart(){RL.n=0;RL.done=false;RL.t0=performance.now();RL.mix=0;RL.on=true;rs=20261230;if(RL.dis||!RL.last)moveFrame(0),RL.on=true;RL.dis=null;present(...RL.last,1,0);R.copyFramebufferToTexture(tz2.set(0,0),RL.base);
 /* 화면에 보이는 방에 있는 빛을 더 자주 골라요 */
 const seen={};if(eye){const o=cam.position,d=new THREE.Vector3();for(let a=0;a<8;a++)for(let b=0;b<6;b++){d.set((a+.5)/4-1,(b+.5)/3-1,.5).unproject(cam).sub(o).normalize();const h=hitScene(o,d);if(!h)continue;const q=roomAt((h.p.x+h.n.x*.05)*100,(h.p.z+h.n.z*.05)*100);if(q)seen[q.k]=(seen[q.k]||0)+1}}
 const rel=(x,z,r)=>{let v=.05;for(const k in seen)if(nearRoom(r,k))v=Math.max(v,.3+seen[k]/16);return Math.min(1,v)};
 RL.ports=eye?PORTS.map(p=>({p,w:p.A*rel(p.x,p.z,p.k)})):[];RL.portW=RL.ports.reduce((a,b)=>a+b.w,0);
 RL.lamps=eye?lampList().map(l=>({l,w:l.I*(rel(l.x,l.z,(roomAt(l.x*100,l.z*100)||{}).k)+.05)})):[];RL.lampW=RL.lamps.reduce((a,b)=>a+b.w,0);
 RL.src=[];for(const{p,w}of RL.ports){const f=w/p.A;RL.src.push({port:p,w:SKYL*p.A/Math.PI*f});const c=-(p.hor?SUNV.z:SUNV.x)*p.s;if(c>.05)RL.src.push({port:p,sun:1,w:SUNE*p.A*c/Math.PI*f*.8})}for(const{l,w}of RL.lamps)RL.src.push({lamp:l,w});RL.srcW=RL.src.reduce((a,b)=>a+b.w,0)}
function realLights(i){const S=eye?sun:sunO,[s1,s2]=r2(i,0),th=.012*Math.sqrt(s1),ph=s2*6.2831853;BK.sunJ=BK.sun=true;tv0.copy(SUNV);tv1.set(-SUNV.z,0,SUNV.x).normalize();const t2=pP.crossVectors(SUNV,tv1);tv0.addScaledVector(tv1,Math.cos(ph)*th*(eye?1:3)).addScaledVector(t2,Math.sin(ph)*th*(eye?1:3));S.position.copy(S.target.position).addScaledVector(tv0,16);
 /* 그림자 격자를 매번 돌려서 계단 모양 가장자리가 겹치며 부드러워지게 */[S,...RL.spots].forEach((s,j)=>{const a=r2(i,j)[1]*6.2831853;s.shadow.camera.up.set(Math.cos(a),.37,Math.sin(a))});
 const[A,B,V1,V2]=RL.spots;if(!eye){/* 전체 보기: 하늘 사방에서 오는 빛 */RL.spots.forEach((s,j)=>skySpot(s,i*4+j,4));return}
 portSpot(A,i,RL.ports,RL.portW,1);lampSpot(B,i,RL.lamps,RL.lampW,1);if(RL.srcW>0){particle(V1,i*2);particle(V2,i*2+1);V1.intensity*=.5;V2.intensity*=.5}else V1.intensity=V2.intensity=0}
/* 한 장 더 그려서 겹치기 */
function realStep(){const i=RL.n;mode('st',eye?'in':'out');realLights(i);const[jx,jy]=r2(i,7);cam.setViewOffset(RL.w,RL.h,jx-.5,jy-.5,RL.w,RL.h);
 if(eye){const wm=i?BK.wm:pickMirror(true);if(wm){wallMirror(wm,true);R.shadowMap.autoUpdate=false}mirrorPass(i,RL.mir);RL.mirF=false;if(wm)WMR.uWmOn.value=1;R.shadowMap.autoUpdate=false}R.setRenderTarget(RL.frame);R.render(scene,cam);R.shadowMap.autoUpdate=true;cam.clearViewOffset();MIR.uMirOn.value=WMR.uWmOn.value=0;
 const[a,b]=RL.acc;RL.mAdd.uniforms.a.value=a.texture;RL.mAdd.uniforms.b.value=RL.frame.texture;RL.mAdd.uniforms.k.value=1/(i+1);fsPass(RL.mAdd,b);RL.acc=[b,a];RL.n++}
function realShow(){const n=RL.n,t=RL.acc[0].texture;if(n<8&&n<RL.N)return;if(eye)meter(t,n>=RL.N?.5:.12);if(n%4===0||n>=RL.N)bloom(t,eye?1:0);RL.mix=n>=RL.N?1:Math.min(1,RL.mix+.07);present(t,t,eye?1:0,RL.mix,n%7)}
function realTick(){if(RL.done)return;if(!RL.on)realStart();realStep();realShow();if(RL.n>=RL.N||(RL.n>=24&&performance.now()-RL.t0>RL.MS)){RL.mix=1;present(...RL.last,1,0);RL.done=true;RL.ms=performance.now()-RL.t0}}
function realStop(){/* 또렷한 그림에서 움직이는 그림으로 살짝 겹쳐 넘어가요 */if(RL.on&&RL.mix>.3&&RL.last){dissolve(170)}RL.on=false;RL.done=false;RL.n=0;if(RL.last&&!RL.dis)RL.last=null}
/* 멈춰 있을 때 할 일: 빛 굽기 → 비치는 풍경 → 실사 화면 */
function idle(dt,since){const w=WD[eye?'in':'out'],o=WD[eye?'out':'in'],N=RL.NB,q=Math.min(20,N);
 const again=()=>{BK.sun=BK.sunJ?true:BK.sun;moveFrame(dt)};
 if(w.n<N&&(w.n<q||o.n>=q)){bakeStep(w);if(w.first){showMix(w,1);again()}else if(w.n>=Math.min(16,N)){showMix(w,.1);again()}return}
 if(w.fade>0){w.fade--;showMix(w,w.fade?.14:1);if(!w.fade)w.first=false;again();return}
 if(o.n<q||(RL.done&&o.n<N)){bakeStep(o);if(o.n===q||o.n>=N){showMix(o,1);if(o.n>=N){o.fade=0;o.first=false}}return}
 if(WD.in.n>=(eye?N:q)&&(!BK.envQ||BK.envQ.length||(BK.envN<N&&WD.in.n>=N&&RL.done))){if(!BK.envQ||!BK.envQ.length){BK.envQ=ENVR.slice();BK.envN=WD.in.n}envStep();if(!BK.envQ.length&&!RL.done){BK.envQ=[];again()}return}
 if(since>180)realTick()}
const SUNF=()=>eye?1.7:1.5;
sun.position.copy(sun.target.position).addScaledVector(SUNV,16);sunO.position.copy(sun.position);
