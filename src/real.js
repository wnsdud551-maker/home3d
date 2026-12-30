/* ---------- 실사 화면 ----------
   움직이는 동안은 빠른 화면, 멈추면 빛을 조금씩 다르게 수십 번 계산해 겹쳐요(점점 또렷해져요).
   한 번에 쓰는 빛: 해 1 + 스포트 4(창문 한 점 · 조명 한 점 · 벽·바닥에 튕긴 빛 두 점). 모두 그림자가 있어서 겹치면 부드러운 그림자와 간접광이 돼요.
   단위: 빛 세기 I는 (휘도×넓이/π). decay가 음수면 거리 제곱 감쇠(-decay는 가까운 곳 상한), penumbra가 1이면 코사인 분포 */
{const C=THREE.ShaderChunk,sub=(k,re,b)=>{const s=C[k].replace(re,b);if(s===C[k])throw new Error('chunk '+k);C[k]=s};
 sub('lights_pars_begin',/(float getDistanceAttenuation\([^)]*\)\s*\{)/,'$1\nif(decayExponent<0.0)return 1.0/max(lightDistance*lightDistance,-decayExponent);\n');
 sub('lights_pars_begin',/(float getSpotAttenuation\([^)]*\)\s*\{)/,'$1\nif(penumbraCosine>0.99999)return max(angleCosine,0.0)*smoothstep(coneCosine,coneCosine+0.1,angleCosine);\n');
 /* 매끈한 면에는 점처럼 찍히는 빛 대신 방이 비치게 */
 sub('lights_physical_pars_fragment',/reflectedLight\.directSpecular \+= irradiance \* BRDF_GGX/g,'reflectedLight.directSpecular += smoothstep(0.35,0.65,material.roughness)*irradiance * BRDF_GGX');
 /* 주변광 색은 '방 환경 반사의 확산 성분을 얼마나 쓸지'로 바꿔 써요 */
 sub('lights_pars_begin',/(vec3 getAmbientLightIrradiance\([^)]*\)\s*\{)/,'$1\nreturn vec3(0.0);\n');
 sub('lights_fragment_maps',/iblIrradiance \+= getIBLIrradiance\( geometry\.normal \);/,'iblIrradiance += getIBLIrradiance( geometry.normal )*ambientLightColor*RECIPROCAL_PI;')}
const TONE=`vec3 h3dTone(vec3 c){float l=dot(c,vec3(.2126,.7152,.0722));vec3 a=c*(1.+c/16.)/(1.+c);float m=l*(1.+l/16.)/(1.+l);vec3 b=c*(m/max(l,1e-4));vec3 o=mix(b,a,.64);o=clamp(o*1.12,0.,1.);
  vec3 s=pow(o,vec3(1./2.2));s=mix(s,s*s*(3.-2.*s),.55);return pow(clamp(s,0.,1.),vec3(2.2));}`;
THREE.ShaderChunk.tonemapping_pars_fragment=THREE.ShaderChunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\( vec3 color \) \{ return color; \}/,TONE+'\nvec3 CustomToneMapping( vec3 color ) { return h3dTone(color*toneMappingExposure); }');
R.toneMapping=THREE.CustomToneMapping;R.toneMappingExposure=1.35;

const amb=new THREE.AmbientLight('#ffffff',1);scene.add(amb);
const SUNV=new THREE.Vector3(4.6,7.4,-8.6).normalize(),SKYL=3.1,SUNE=2.5,EXP0=1.5;
const RL={ok:false,on:false,n:0,N:96,MS:9000,done:false,t0:0,spots:[],exp:EXP0,mix:0};
const fsTri=new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3)),null);fsTri.frustumCulled=false;const fsScene=new THREE.Scene(),fsCam=new THREE.Camera();fsScene.add(fsTri);
const fsMat=(u,f)=>new THREE.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,toneMapped:false,vertexShader:'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'precision highp float;precision highp sampler2D;varying vec2 vUv;'+f});
function fsPass(m,t){fsTri.material=m;R.setRenderTarget(t);R.render(fsScene,fsCam)}
/* 바닥에 비친 모습 */
const MIR={uMir:{value:null},uMirM:{value:new THREE.Matrix4()},uMirOn:{value:0}};
const mirCam=new THREE.PerspectiveCamera();
function glossy(m,k,f0){m.onBeforeCompile=s=>{Object.assign(s.uniforms,MIR,{uMirK:{value:k},uMirF:{value:f0}});
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform mat4 uMirM;varying vec4 vMirP;varying vec3 vMirW;').replace('#include <project_vertex>','#include <project_vertex>\nvec4 mw=modelMatrix*vec4(transformed,1.);vMirP=uMirM*mw;vMirW=mw.xyz;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform highp sampler2D uMir;uniform float uMirOn,uMirK,uMirF;varying vec4 vMirP;varying vec3 vMirW;')
   .replace('#include <output_fragment>','if(uMirOn>0.){vec3 mv=normalize(cameraPosition-vMirW);float mf=(uMirF+(1.-uMirF)*pow(1.-clamp(abs(mv.y),0.,1.),5.))*uMirK;outgoingLight=mix(outgoingLight,texture2D(uMir,clamp(vMirP.xy/vMirP.w,vec2(.002),vec2(.998))).rgb,min(mf,.85)*uMirOn);}\n#include <output_fragment>')};m.customProgramCacheKey=()=>'glossy';return m}
try{
 if(!R.capabilities.isWebGL2)throw 0;R.extensions.get('EXT_color_buffer_float');R.extensions.get('EXT_color_buffer_half_float');
 for(let i=0;i<4;i++){const s=new THREE.SpotLight('#ffffff',0,0,1.33,1,-.04);s.castShadow=true;s.shadow.mapSize.set(1024,1024);s.shadow.camera.near=.06;s.shadow.camera.far=16;s.shadow.bias=-.00005;s.shadow.normalBias=.012;s.visible=false;scene.add(s,s.target);RL.spots.push(s)}
 const F=THREE.FloatType,HF=THREE.HalfFloatType,rt=(type,filter,depth)=>new THREE.WebGLRenderTarget(4,4,{type,minFilter:filter,magFilter:filter,depthBuffer:!!depth,generateMipmaps:false});
 const can=t=>{R.setRenderTarget(t);const g=R.getContext(),ok=g.checkFramebufferStatus(g.FRAMEBUFFER)===g.FRAMEBUFFER_COMPLETE;R.setRenderTarget(null);return ok};let AT=F;const tt=rt(F,THREE.NearestFilter);if(!can(tt))AT=HF;tt.dispose();
 RL.frame=rt(HF,THREE.NearestFilter,1);if(!can(RL.frame))throw 0;RL.acc=[rt(AT,THREE.NearestFilter),rt(AT,THREE.NearestFilter)];RL.mir=rt(HF,THREE.LinearFilter,1);RL.blA=rt(HF,THREE.LinearFilter);RL.blB=rt(HF,THREE.LinearFilter);RL.met=new THREE.WebGLRenderTarget(16,16,{depthBuffer:false,generateMipmaps:false});
 MIR.uMir.value=RL.mir.texture;
 RL.mAdd=fsMat({a:{value:null},b:{value:null},k:{value:1}},'uniform sampler2D a,b;uniform float k;void main(){vec3 f=clamp(texture2D(b,vUv).rgb,0.,24.);gl_FragColor=vec4(k>=1.?f:mix(texture2D(a,vUv).rgb,f,k),1.);}');
 RL.mBlur=fsMat({a:{value:null},d:{value:new THREE.Vector2()},k:{value:1},th:{value:0}},'uniform sampler2D a;uniform vec2 d;uniform float k,th;void main(){vec3 s=vec3(0.);float w=0.;for(int i=-6;i<=6;i++){float g=exp(-float(i*i)/14.);vec3 c=min(texture2D(a,vUv+d*float(i)).rgb*k,vec3(8.));if(th>0.)c*=smoothstep(th,th*2.2,max(c.r,max(c.g,c.b)));s+=c*g;w+=g;}gl_FragColor=vec4(s/w,1.);}');
 RL.mMet=fsMat({a:{value:null},k:{value:1}},'uniform sampler2D a;uniform float k;void main(){vec3 s=vec3(0.);for(int i=0;i<4;i++)for(int j=0;j<4;j++)s+=min(texture2D(a,vUv+(vec2(float(i),float(j))-1.5)/64.).rgb*k,vec3(2.5));gl_FragColor=vec4(clamp((log2(max(s/16.,vec3(1e-4)))+8.)/12.,0.,1.),1.);}');
 RL.mOut=fsMat({a:{value:null},base:{value:null},bl:{value:null},k:{value:1},ex:{value:1},wb:{value:new THREE.Vector3(1,1,1)},mx:{value:0},vg:{value:0},se:{value:0}},`uniform sampler2D a,base,bl;uniform float k,ex,mx,vg,se;uniform vec3 wb;${TONE}
  float hs(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+se)*43758.5453);}
  void main(){vec3 c=(texture2D(a,vUv).rgb*k*.975+texture2D(bl,vUv).rgb*.045)*ex*wb;vec2 q=vUv-.5;c*=1.-vg*dot(q,q);vec3 o=h3dTone(c);
   vec3 s=mix(pow(o,vec3(.41666))*1.055-.055,o*12.92,vec3(lessThanEqual(o,vec3(.0031308))));if(mx<1.)s=mix(texture2D(base,vUv).rgb,s,mx);gl_FragColor=vec4(s+(hs(gl_FragCoord.xy)-.5)/200.,1.);}`);
 RL.ok=true}catch(e){RL.ok=false}

function realSize(){if(!RL.ok)return;const v=R.getDrawingBufferSize(new THREE.Vector2()),w=v.x,h=v.y;for(const t of[RL.frame,...RL.acc])t.setSize(w,h);RL.mir.setSize(w>>1,h>>1);if(RL.base)RL.base.dispose();RL.base=new THREE.FramebufferTexture(w,h,THREE.RGBAFormat);RL.blA.setSize(Math.max(2,w>>3),Math.max(2,h>>3));RL.blB.setSize(Math.max(2,w>>3),Math.max(2,h>>3));RL.w=w;RL.h=h}

/* 고르게 퍼진 난수: 16개씩 섞은 R2 수열 */
const PERM=(()=>{const rn=rnd(77),o=[];for(let p=0;p<12;p++){const a=[...Array(16).keys()];for(let i=15;i>0;i--){const j=Math.floor(rn()*(i+1));[a[i],a[j]]=[a[j],a[i]]}o.push(a)}return o})();
const fr=v=>v-Math.floor(v);function r2(i,p){const k=(i&~15)+PERM[p%12][i&15];return[fr(.5+p*.137+(k+1)*.7548776662466927),fr(.5+p*.311+(k+1)*.5698402909980532)]}
let rs=1;const rr=()=>{rs=(rs*16807)%2147483647;return rs/2147483647};

/* 바깥으로 난 창 */
const PORTS=[];for(const w of WALLS)for(const [a,b,k] of w.ops){if(k!=='w'&&k!=='l')continue;const m=(a+b)/2,o=w.t/2+4,pa=w.hor?roomAt(m,w.c+o):roomAt(w.c+o,m),pb=w.hor?roomAt(m,w.c-o):roomAt(w.c-o,m);if(!!pa===!!pb)continue;
 const y0=k==='l'?45:90,y1=k==='l'?215:210,s=pa?1:-1,r=pa||pb;PORTS.push({hor:w.hor,c:cm(w.c),a:cm(a+5),b:cm(b-5),y0:cm(y0+5),y1:cm(y1-5),s,k:r.k,A:cm(b-a-10)*cm(y1-y0-10),x:cm(w.hor?m:w.c),z:cm(w.hor?w.c:m)})}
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
function particle(s,i){const{P,N,D,C,A}=PS,src=RL.src,[a0,a1]=r2(i,8),[b0,b1]=r2(i,9);let u=r2(i,10)[0]*RL.srcW,j=0;while(j<src.length-1&&u>src[j].w){u-=src[j].w;j++}const S=src[j],pr=S.w/RL.srcW;let k=1/pr;
 if(S.port){portPoint(S.port,a0,a1,P,N);if(S.sun){D.copy(SUNV).negate();const c=D.dot(N);if(c<=.02){s.intensity=0;return}C.set('#fff0d8');k*=SUNE*S.port.A*c/Math.PI}else{cosDir(N,b0,b1,D);C.set('#f5f8fd');k*=SKYL*S.port.A/Math.PI}}
 else{k*=lampPoint(S.lamp,a0,a1,P,N)*S.lamp.I;cosDir(N,b0,b1,D);C.copy(S.lamp.col)}
 C.multiplyScalar(k);const V=[];let E=0;for(let b=0;b<4;b++){const h=hitScene(P,D);if(!h)break;if(h.n.dot(D)>0)h.n.negate();albedo(h.m,A);C.multiply(A);const e=Math.max(C.r,C.g,C.b);E+=e;V.push([h.p.clone().addScaledVector(h.n,.02),h.n.clone(),C.clone(),e]);if(e<.03*k)break;P.copy(h.p).addScaledVector(h.n,.01);cosDir(h.n,rr(),rr(),D)}
 if(!V.length){s.intensity=0;return}let q=V[0],t=rr()*E;for(const v of V){q=v;if((t-=v[3])<=0)break}setSpot(s,q[0],q[1],q[2],E/q[3],-.4)}
function portPoint(p,u,v,P,N){const l=p.a+(p.b-p.a)*u,y=p.y0+(p.y1-p.y0)*v;if(p.hor){P.set(l,y,p.c+p.s*.06);N.set(0,0,p.s)}else{P.set(p.c+p.s*.06,y,l);N.set(p.s,0,0)}}
function setSpot(s,p,n,c,k,decay){const m=Math.max(c.r,c.g,c.b)*k;s.intensity=m;if(m<=0)return;s.color.setRGB(c.r*k/m,c.g*k/m,c.b*k/m);s.position.copy(p);s.target.position.copy(p).add(n);s.target.updateMatrixWorld();s.decay=decay;s.penumbra=1;if(s.angle!==1.33){s.shadow.bias=-.00005;s.angle=1.33;const sc=s.shadow.camera;sc.near=.06;sc.far=16;sc.fov=0}}

function realEnv(){const r=roomAt(cam.position.x*100,cam.position.z*100),k=(r?r.k:'?')+'|'+realVer;if(RL.envK===k)return;RL.envK=k;try{const c=RL.cube||(RL.cube=new THREE.CubeCamera(.05,40,new THREE.WebGLCubeRenderTarget(256,{type:THREE.HalfFloatType})));
  c.position.set(cam.position.x,1.3,cam.position.z);const q=roomN(r&&r.k)||r;if(q&&q.w)c.position.set(cm(q.x+q.w/2),1.35,cm(q.z+q.d/2));c.update(R,scene);const pm=RL.pm||(RL.pm=new THREE.PMREMGenerator(R)),t=pm.fromCubemap(c.renderTarget.texture);if(RL.env)RL.env.dispose();RL.env=t}catch(e){RL.env=null}}

/* 멈췄을 때 쓰는 합친 덩어리: 재질이 같은 조각을 하나로 모아 그리는 횟수를 줄여요 */
const batG=new THREE.Group();batG.visible=false;scene.add(batG);let batS='';
function batch(){let sg=realVer+'|'+eye+lowWall;for(const g of groups.values())sg+=`|${g.position.x},${g.position.z},${g.rotation.y},${g.visible}`;wallG.children.forEach((m,i)=>{if(!m.visible)sg+='#'+i});sg+='|'+wallG.uuid+wallG.children.length+(wallG.children[0]||sg).id;
 if(sg===batS)return;batS=sg;for(const m of batG.children)m.geometry.dispose();batG.clear();const B=new Map(),nm=new THREE.Matrix3(),v=new THREE.Vector3();
 const put=(o,m,a,b)=>{const k=m.uuid+o.castShadow+o.receiveShadow+o.renderOrder;let q=B.get(k);if(!q)B.set(k,q={m,o,l:[],n:0});q.l.push([o,a,b]);q.n+=b-a};
 const add=o=>{if(!o.visible||o.isLight)return;if(o.isMesh){const g=o.geometry,c=(g.index||g.attributes.position).count;if(Array.isArray(o.material))for(const s of g.groups)put(o,o.material[s.materialIndex],s.start,s.start+s.count);else put(o,o.material,0,c)}for(const c of o.children)add(c)};
 for(const g of[wallG,itemG,...(eye?[ceilG]:[])]){g.updateMatrixWorld();for(const c of g.children)add(c)}
 for(const{m,o,l,n}of B.values()){const P=new Float32Array(n*3),N=new Float32Array(n*3),U=new Float32Array(n*2);let w=0;
  for(const[q,a,b]of l){const g=q.geometry,ix=g.index,p=g.attributes.position,nr=g.attributes.normal,uv=g.attributes.uv,M=q.matrixWorld;nm.getNormalMatrix(M);
   for(let i=a;i<b;i++){const j=ix?ix.getX(i):i;v.fromBufferAttribute(p,j).applyMatrix4(M);P[w*3]=v.x;P[w*3+1]=v.y;P[w*3+2]=v.z;v.fromBufferAttribute(nr,j).applyMatrix3(nm).normalize();N[w*3]=v.x;N[w*3+1]=v.y;N[w*3+2]=v.z;if(uv){U[w*2]=uv.getX(j);U[w*2+1]=uv.getY(j)}w++}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(N,3));g.setAttribute('uv',new THREE.BufferAttribute(U,2));const k=new THREE.Mesh(g,m);k.castShadow=o.castShadow;k.receiveShadow=o.receiveShadow;k.renderOrder=o.renderOrder;k.frustumCulled=false;batG.add(k)}}
function realMode(on){if(RL.on===on)return;RL.on=on;hemi.visible=!on;if(on){const t=performance.now();batch();RL.bms=performance.now()-t}batG.visible=on;for(const g of[wallG,itemG])g.visible=!on;ceilG.visible=eye&&!on;for(const m of labelG.children)m.material.opacity=on?1.66:1;sun.shadow.bias=on?-.0003:-.0014;for(const g of groups.values())if(g.userData.light)g.userData.light.visible=!on;for(const s of RL.spots)s.visible=on;
 R.toneMapping=on?THREE.NoToneMapping:THREE.CustomToneMapping;R.shadowMap.type=on?THREE.BasicShadowMap:THREE.PCFSoftShadowMap;MIR.uMirOn.value=0;
 scene.environment=on&&eye&&RL.env?RL.env.texture:envTex;amb.intensity=on?(eye?.13:.42):1;
 sun.intensity=on?(eye?SUNE:2):SUNF();sky.material.color.setScalar(on?(eye?1.05:2.3):1.15);
 if(on){const seen=new Set();RL.glow=[];for(const g of groups.values())g.traverse(o=>{for(const m of[].concat(o.material||[])){if(seen.has(m))continue;seen.add(m);
   if(m.toneMapped===false&&m.emissive&&m.emissiveIntensity){RL.glow.push([m,'emissiveIntensity',m.emissiveIntensity]);m.emissiveIntensity*=1.7}else if(m.blending===THREE.AdditiveBlending){RL.glow.push([m,'opacity',m.opacity]);m.opacity*=.5}}})}
 else{for(const[m,k,v]of RL.glow||[])m[k]=v;RL.glow=[]}
 if(!on)sun.shadow.camera.up.set(0,1,0),sun.position.copy(sun.target.position).addScaledVector(SUNV,16)}
const SUNF=()=>eye?1.7:1.5;
sun.position.copy(sun.target.position).addScaledVector(SUNV,16);

function realStart(){RL.n=0;RL.done=false;RL.t0=performance.now();RL.mix=0;rs=20261230;const hidden=selBox.visible;
 R.setRenderTarget(null);R.render(scene,cam);R.copyFramebufferToTexture(tz2,RL.base);if(eye)realEnv();realMode(true);
 rayList=[];if(eye){const add=o=>{if(!o.visible)return;if(o.isMesh)rayList.push(o);for(const c of o.children)add(c)};for(const g of[wallG,floorG,ceilG,itemG])add(g)}
 /* 화면에 보이는 방에 있는 빛을 더 자주 골라요 */
 const seen={};if(eye){const o=cam.position,d=new THREE.Vector3();for(let a=0;a<8;a++)for(let b=0;b<6;b++){d.set((a+.5)/4-1,(b+.5)/3-1,.5).unproject(cam).sub(o).normalize();const h=hitScene(o,d);if(!h)continue;const q=roomAt((h.p.x+h.n.x*.05)*100,(h.p.z+h.n.z*.05)*100);if(q)seen[q.k]=(seen[q.k]||0)+1}}
 const rel=(x,z,r)=>{let v=.05;for(const k in seen)if(nearRoom(r,k))v=Math.max(v,.3+seen[k]/16);return Math.min(1,v)};
 RL.ports=eye?PORTS.map(p=>({p,w:p.A*rel(p.x,p.z,p.k)})):[];RL.portW=RL.ports.reduce((a,b)=>a+b.w,0);
 RL.lamps=eye?lampList().map(l=>({l,w:l.I*(rel(l.x,l.z,(roomAt(l.x*100,l.z*100)||{}).k)+.05)})):[];RL.lampW=RL.lamps.reduce((a,b)=>a+b.w,0);
 RL.src=[];for(const{p,w}of RL.ports){const f=w/p.A;RL.src.push({port:p,w:SKYL*p.A/Math.PI*f});const c=-(p.hor?SUNV.z:SUNV.x)*p.s;if(c>.05)RL.src.push({port:p,sun:1,w:SUNE*p.A*c/Math.PI*f*.8})}for(const{l,w}of RL.lamps)RL.src.push({lamp:l,w});RL.srcW=RL.src.reduce((a,b)=>a+b.w,0)}
function choose(L,W,u){u*=W;let j=0;while(j<L.length-1&&u>L[j].w){u-=L[j].w;j++}return[L[j],L[j].w/W,Math.min(.9999,Math.max(0,u/L[j].w))]}
const cW=new THREE.Color(),pP=new THREE.Vector3(),pN=new THREE.Vector3();
function realLights(i){const[s1,s2]=r2(i,0),th=.012*Math.sqrt(s1),ph=s2*6.2831853;tv0.copy(SUNV);tv1.set(-SUNV.z,0,SUNV.x).normalize();const t2=pP.crossVectors(SUNV,tv1);tv0.addScaledVector(tv1,Math.cos(ph)*th*(eye?1:3)).addScaledVector(t2,Math.sin(ph)*th*(eye?1:3));sun.position.copy(sun.target.position).addScaledVector(tv0,16);
 /* 그림자 격자를 매번 돌려서 계단 모양 가장자리가 겹치며 부드러워지게 */[sun,...RL.spots].forEach((s,j)=>{const a=r2(i,j)[1]*6.2831853;s.shadow.camera.up.set(Math.cos(a),.37,Math.sin(a))});
 const[A,B,V1,V2]=RL.spots;
 if(!eye){/* 전체 보기: 하늘 사방에서 오는 빛 */RL.spots.forEach((s,j)=>{const[u,v]=r2(i*4+j,1),y=Math.max(.06,v),r=Math.sqrt(1-y*y),a=u*6.2831853;s.position.set(MIDX+Math.cos(a)*r*26,y*26,MIDZ+Math.sin(a)*r*26);s.target.position.set(MIDX,0,MIDZ);s.target.updateMatrixWorld();s.color.set('#f1f5fb');s.intensity=2*.74/4;s.decay=0;s.penumbra=0;if(s.angle!==.36){s.angle=.36;const c=s.shadow.camera;c.near=14;c.far=40;c.fov=0}s.shadow.bias=-.0004;});return}
 {const[u,v]=r2(i,2);if(RL.portW>0){const[q,pr,x]=choose(RL.ports,RL.portW,r2(i,3)[0]);portPoint(q.p,u,v,pP,pN);setSpot(A,pP,pN,cW.set('#f5f8fd'),SKYL*q.p.A/Math.PI/pr,-.03)}else A.intensity=0}
 {const[u,v]=r2(i,4);if(RL.lampW>0){const[q,pr]=choose(RL.lamps,RL.lampW,r2(i,5)[0]);const k=lampPoint(q.l,u,v,pP,pN);setSpot(B,pP,pN,cW.copy(q.l.col),k*q.l.I/pr,q.l.kind==='line'?-.12:-.05)}else B.intensity=0}
 if(RL.srcW>0){particle(V1,i*2);particle(V2,i*2+1);V1.intensity*=.5;V2.intensity*=.5}else V1.intensity=V2.intensity=0}
function mirrorPass(i){/* 거친 바닥처럼 보이게 거울면을 아주 조금씩 기울여요 */const[u,v]=r2(i,6),a=u*6.2831853,r=.016*Math.sqrt(-2*Math.log(1-v*.97)),n=tv0.set(Math.cos(a)*r,1,Math.sin(a)*r).normalize();
 const f=pN.set(0,0,-1).applyQuaternion(cam.quaternion),t=Math.min(3,f.y<-.05?-cam.position.y/f.y:3),pv=pP.copy(cam.position).addScaledVector(f,t);pv.y=0;
 const refl=q=>{const d=q.clone().sub(pv).dot(n);return q.clone().addScaledVector(n,-2*d)};const e=refl(cam.position),at=refl(cam.position.clone().add(f)),up=new THREE.Vector3(0,1,0).applyQuaternion(cam.quaternion);up.addScaledVector(n,-2*up.dot(n));
 mirCam.position.copy(e);mirCam.up.copy(up);mirCam.lookAt(at);mirCam.near=cam.near;mirCam.far=cam.far;mirCam.projectionMatrix.copy(cam.projectionMatrix);mirCam.projectionMatrixInverse.copy(cam.projectionMatrixInverse);mirCam.updateMatrixWorld();
 MIR.uMirM.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(mirCam.projectionMatrix).multiply(mirCam.matrixWorldInverse);
 floorG.visible=false;ground.visible=false;const au=R.shadowMap.autoUpdate;MIR.uMirOn.value=0;R.setRenderTarget(RL.mir);R.render(scene,mirCam);R.shadowMap.autoUpdate=false;floorG.visible=true;ground.visible=!eye;MIR.uMirOn.value=1;return au}
/* 한 장 더 그려서 겹치기 */
function realStep(){const i=RL.n;realLights(i);const[jx,jy]=r2(i,7);cam.setViewOffset(RL.w,RL.h,jx-.5,jy-.5,RL.w,RL.h);
 let au=true;if(eye)au=mirrorPass(i);R.setRenderTarget(RL.frame);R.render(scene,cam);R.shadowMap.autoUpdate=true;cam.clearViewOffset();MIR.uMirOn.value=0;
 const[a,b]=RL.acc;RL.mAdd.uniforms.a.value=a.texture;RL.mAdd.uniforms.b.value=RL.frame.texture;RL.mAdd.uniforms.k.value=1/(i+1);fsPass(RL.mAdd,b);RL.acc=[b,a];RL.n++}
function realShow(){const n=RL.n,k=1,acc=RL.acc[0].texture;if(n%4===0||n===RL.N||n<4){const u=RL.mBlur.uniforms;u.a.value=acc;u.k.value=k*RL.exp;u.th.value=1.1;u.d.value.set(3/RL.w,0);fsPass(RL.mBlur,RL.blA);u.a.value=RL.blA.texture;u.k.value=1;u.th.value=0;u.d.value.set(0,14/RL.h);fsPass(RL.mBlur,RL.blB);u.a.value=RL.blB.texture;u.d.value.set(14/RL.w,0);fsPass(RL.mBlur,RL.blA)}
 if(n===8||n===24||n===48){/* 방 밝기에 맞춘 노출 */RL.mMet.uniforms.a.value=acc;RL.mMet.uniforms.k.value=k;fsPass(RL.mMet,RL.met);const d=new Uint8Array(1024);R.readRenderTargetPixels(RL.met,0,0,16,16,d);const q=[0,0,0];for(let j=0;j<1024;j+=4)for(const c of[0,1,2])q[c]+=Math.pow(2,d[j+c]/255*12-8)/256;let s=0;for(let j=0;j<1024;j+=4)s+=(d[j]*.2126+d[j+1]*.7152+d[j+2]*.0722)/255*12-8;const L=Math.pow(2,s/256);RL.lum=L;
  if(eye){RL.expT=Math.min(6.5,Math.max(.75,EXP0*Math.pow(.74/L,.8)));const m=(q[0]+q[1]+q[2])/3;RL.wbT=q.map(v=>Math.pow(m/v,.34))}}
 if(!eye){RL.exp=R.toneMappingExposure;RL.mOut.uniforms.wb.value.set(1,1,1)}else if(RL.wbT)RL.mOut.uniforms.wb.value.fromArray(RL.wbT);
 if(eye&&RL.expT)RL.exp+=(RL.expT-RL.exp)*(n<=9?1:.25);
 RL.mix=n<8?0:Math.min(1,RL.mix+.12);if(n>=RL.N)RL.mix=1;
 const o=RL.mOut.uniforms;o.a.value=acc;o.base.value=RL.base;o.bl.value=RL.blA.texture;o.k.value=k;o.ex.value=RL.exp;o.mx.value=RL.mix;o.vg.value=eye?.34:.12;o.se.value=n%7;fsPass(RL.mOut,null)}
function realTick(){if(!RL.ok||RL.done)return;try{if(!RL.w)realSize();if(!RL.on)realStart();realStep();realShow();if(RL.n>=RL.N||(RL.n>=24&&performance.now()-RL.t0>RL.MS)){RL.N0=RL.n;RL.mix=1;if(RL.n<RL.N){const o=RL.mOut.uniforms;o.mx.value=1;fsPass(RL.mOut,null)}RL.done=true;RL.ms=performance.now()-RL.t0}}
 catch(e){console.warn('real',e);RL.ok=false;R.setRenderTarget(null);realMode(false);dirty=true}}
function realStop(){if(RL.on)realMode(false);RL.done=false;RL.n=0}
