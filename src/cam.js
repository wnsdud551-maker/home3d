/* ---------- 카메라 ----------
   손가락은 '목표'만 옮기고, 화면은 그 목표를 부드럽게 따라가요. 손을 떼면 그 빠르기로 조금 더 미끄러져요.
   방을 드나들 때는 날아서, 방에서 방으로는 문을 지나 걸어가요 */
const ctl={enabled:true,target:V3()};
const CAM={E:0,lam:20,G:{x:MIDX,z:MIDZ,th:Math.PI,ph:.35,r:Math.log(13.5)},g:null,Q:{x:0,y:1.5,z:0,yaw:0,pit:0},q:null,fl:null,held:false,ready:false,pose:null};
CAM.g={...CAM.G};CAM.q={...CAM.Q};
const FOVO=45,FOVE=64,cl=(v,a,b)=>Math.max(a,Math.min(b,v)),ease=t=>{t=cl(t,0,1);return t*t*t*(t*(t*6-15)+10)},mixN=(a,b,t)=>a+(b-a)*t,angD=(a,b)=>{let d=(b-a)%(2*Math.PI);if(d>Math.PI)d-=2*Math.PI;if(d<-Math.PI)d+=2*Math.PI;return d};
const calm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const orbPose=o=>{const r=Math.exp(o.r),s=Math.sin(o.ph)*r;return{x:o.x+s*Math.sin(o.th),y:Math.cos(o.ph)*r,z:o.z+s*Math.cos(o.th),yaw:o.th,pit:o.ph-Math.PI/2,fov:FOVO}},eyePose=o=>({x:o.x,y:o.y,z:o.z,yaw:o.yaw,pit:o.pit,fov:FOVE});
const dirOf=(yaw,pit,v=V3())=>v.set(-Math.sin(yaw)*Math.cos(pit),Math.sin(pit),-Math.cos(yaw)*Math.cos(pit));
function setPose(p){CAM.pose=p;cam.position.set(p.x,p.y,p.z);cam.rotation.set(p.pit,p.yaw,0,'YXZ');if(cam.fov!==p.fov){cam.fov=p.fov;cam.updateProjectionMatrix()}cam.updateMatrixWorld();
 if(eye)dirOf(p.yaw,p.pit,ctl.target).multiplyScalar(.05).add(cam.position);else ctl.target.set(CAM.g.x,0,CAM.g.z)}
function clampG(){const G=CAM.G;G.x=cl(G.x,-1,cm(MAXX)+1);G.z=cl(G.z,-1,cm(MAXZ)+1);G.ph=cl(G.ph,.03,1.42);G.r=cl(G.r,Math.log(2.6),Math.log(34));const Q=CAM.Q;Q.x=cl(Q.x,-OUT,cm(MAXX)+OUT);Q.z=cl(Q.z,-OUT,cm(MAXZ)+OUT);Q.pit=cl(Q.pit,-1.12,1.2)}
const EPS={x:4e-4,y:4e-4,z:4e-4,th:2e-4,ph:2e-4,r:2e-4,yaw:1.5e-4,pit:1.5e-4};
function follow(c,G,k){let mv=false;for(const a in G){const d=G[a]-c[a];if(!d)continue;mv=true;c[a]=Math.abs(d)<EPS[a]?G[a]:c[a]+d*k}return mv}
/* 매 프레임: 움직였으면 true */
function camTick(dt){two();if(!CAM.ready)return false;const k=1-Math.exp(-dt*CAM.lam),mv=eye?follow(CAM.q,CAM.Q,k):follow(CAM.g,CAM.G,k),f=CAM.fl;
 if(f){f.t=Math.min(1,f.t+dt/f.T);const end=eye?eyePose(CAM.q):orbPose(CAM.g);let p;
  if(f.path)p=pathPose(f,end);else{/* 위에서 방으로 내려앉기 · 방에서 떠오르기 */const u=eye?f.t:1-f.t,A=eye?f.a:end,B=eye?end:f.a,dn=Math.min(A.pit,-1.18),e=ease(u/.8),h=ease(u/.72),v=ease(u/.9),w=ease((u-.42)/.58);
   /* 방을 내려다본 채 돌면서 내려가고, 천장 아래로 들어오며 고개를 들어요 */
   p={x:mixN(A.x,B.x,h),y:mixN(Math.pow(A.y,1-v)*Math.pow(Math.max(B.y,.4),v),B.y,ease((u-.8)/.2)),z:mixN(A.z,B.z,h),yaw:A.yaw+angD(A.yaw,B.yaw)*e,pit:mixN(mixN(A.pit,dn,ease(u/.4)),B.pit,w),fov:mixN(A.fov,B.fov,ease((u-.25)/.75))}}
  CAM.E=f.path?1:mixN(f.E,eye?1:0,eye?ease((f.t-.18)/.5):ease((f.t-.3)/.5));if(f.t>=1){CAM.fl=null;CAM.E=eye?1:0;p=end}setPose(p);return true}
 if(mv)setPose(eye?eyePose(CAM.q):orbPose(CAM.g));return mv}
function pathPose(f,end){const P=f.path,L=f.L,s=ease(f.t)*L,at=(q,o)=>{q=cl(q,0,L);let i=1;while(i<P.length-1&&P[i].s<q)i++;const a=P[i-1],b=P[i],t=(q-a.s)/Math.max(1e-6,b.s-a.s);o.x=mixN(a.x,b.x,t);o.z=mixN(a.z,b.z,t);return o};
 const o=at(s,{}),r={x:o.x,y:mixN(f.a.y,end.y,ease(f.t)),z:o.z,fov:mixN(f.a.fov,end.fov,ease(f.t*2)),pit:mixN(f.a.pit,end.pit,ease(f.t))};
 if(f.keep)r.yaw=f.a.yaw+angD(f.a.yaw,end.yaw)*ease(f.t);
 else{/* 걷는 쪽을 보다가, 다 와 가면 볼 곳으로 고개를 돌려요 */let vx=0,vz=0;for(const h of[.35,.7,1.05,1.4]){const n=at(s+h,{}),m=at(s-.15,{});vx+=n.x-m.x;vz+=n.z-m.z}const w=Math.atan2(-vx,-vz),near=ease((f.t-.38)/.6);const y0=f.a.yaw+angD(f.a.yaw,w)*ease(f.t/.42);r.yaw=y0+angD(y0,end.yaw)*near}
 return r}
/* 끊기지 않게: 지금 보이는 자세에서 출발 */
function fly(T,o){if(!CAM.ready){CAM.ready=true;CAM.fl=null;CAM.E=eye?1:0;setPose(eye?eyePose(CAM.q):orbPose(CAM.g));dirty=true;return}
 T*=RL.FLY;if(calm()&&T>0){T=0;if(RL.ok)dissolve(260)}const a=CAM.pose;if(T<=0){CAM.fl=null;CAM.E=eye?1:0;setPose(eye?eyePose(CAM.q):orbPose(CAM.g))}else CAM.fl={a,t:0,T,E:CAM.E,...o};dirty=true}

function setEye(on){if(eye===on)return;eye=on;$('#backBar').hidden=!on;cv.style.cursor='';hintShow();groups.forEach(g=>{if(g.userData.ceil)g.visible=on});dirty=true;if(!RL.ok)plainEye()}
/* 실사 화면을 못 쓰는 기기: 예전 방식으로 그리기 */
function plainEye(){const on=eye;ceilG.visible=roofG.visible=sky.visible=wallG.visible=on;wallL.visible=!on;labelG.visible=labelOn&&!on;R.toneMappingExposure=on?1.15:1.35;sun.intensity=SUNF();groups.forEach(applyLight)}
function goEye(p,dir,T,o){const was=eye,a=CAM.pose;dir=dir.clone().normalize();const yaw=Math.atan2(-dir.x,-dir.z),pit=Math.asin(cl(dir.y,-1,1));setEye(true);Object.assign(CAM.Q,{x:p.x,y:p.y,z:p.z,yaw,pit});clampG();Object.assign(CAM.q,CAM.Q);anchor.copy(p);
 if(was&&T>0&&a&&!(CAM.fl&&!CAM.fl.path)){const P=o&&o.keep?[{x:a.x,z:a.z},{x:p.x,z:p.z}]:route(a.x,a.z,p.x,p.z);let L=0;P[0].s=0;for(let i=1;i<P.length;i++)P[i].s=L+=Math.hypot(P[i].x-P[i-1].x,P[i].z-P[i-1].z);const turn=Math.abs(angD(a.yaw,yaw));
  fly(o&&o.keep?cl(.45+L*.16,.5,1.3):cl(.95+L*.27+turn*.12,1.1,3.3),{path:P,L,keep:(o&&o.keep)||L<.9})}
 else fly(T,{})}
/* 바로 그 자리에서 보기 (날아가지 않음) */
function lookFrom(p,dir){goEye(p,dir,0)}
function setView(v,T=1.7){view=v;const V=VIEWS[v];if(V&&V.eye){const p=V3(...V.p);goEye(p,V3(...V.t).sub(p),T)}
 else if(V){const was=eye,k=cam.aspect<1.25?1.18/Math.max(cam.aspect,.45):1,d=V3(...V.p).sub(V3(...V.t)),r=d.length()*k,D={x:V.t[0],z:V.t[2],th:v==='top'?Math.PI:Math.atan2(d.x,d.z),ph:v==='top'?.03:Math.acos(d.y/d.length()),r:Math.log(v==='top'?14*k:r)};
  if(was||!CAM.ready||v==='top'){/* 방에서 나올 때는 들어가기 전에 보던 자리로 */if(!was||!CAM.back||v==='top')Object.assign(CAM.G,D);CAM.G.th=CAM.G.th+0;clampG();Object.assign(CAM.g,CAM.G);setEye(false);fly(T,{})}
  else{CAM.lam=5;D.th=CAM.g.th+angD(CAM.g.th,D.th);Object.assign(CAM.G,D);clampG();dirty=true}}
 if(eye)CAM.back=true;document.querySelectorAll('[data-v]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===v));dirty=true}
$('#bOut').onclick=()=>setView('all');document.querySelectorAll('[data-room]').forEach(b=>b.onclick=()=>setView(b.dataset.room));
let markK='';function roomMark(){if(!eye)return;const p=CAM.Q,r=roomAt(p.x*100,p.z*100),k=r?ENTER[r.k]||'':'';if(k===markK)return;markK=k;document.querySelectorAll('[data-room]').forEach(b=>{const on=b.dataset.room===k;b.setAttribute('aria-pressed',on);if(on){const q=b.parentElement;q.scrollTo({left:b.offsetLeft-q.clientWidth/2+b.offsetWidth/2,behavior:'smooth'})}})}

/* 방에서 방으로 가는 길: 10cm 칸으로 나눠 문을 지나는 짧은 길을 찾고, 모서리를 둥글려요 */
const RGS=10,GW=Math.ceil((MAXX+300)/RGS),GH=Math.ceil((MAXZ+300)/RGS),GO=150;let wallCost=null;
function route(x0,z0,x1,z1){const ix=v=>cl(Math.round((v*100+GO)/RGS),0,GW-1),iz=v=>cl(Math.round((v*100+GO)/RGS),0,GH-1),A=iz(z0)*GW+ix(x0),Z=iz(z1)*GW+ix(x1),line=[{x:x0,z:z0},{x:x1,z:z1}];
 if(!wallCost){wallCost=new Float32Array(GW*GH).fill(1);const put=(a0,a1,b0,b1,v)=>{for(let j=Math.max(0,Math.ceil((b0+GO)/RGS));j<=Math.min(GH-1,Math.floor((b1+GO)/RGS));j++)for(let i=Math.max(0,Math.ceil((a0+GO)/RGS));i<=Math.min(GW-1,Math.floor((a1+GO)/RGS));i++){const k=j*GW+i;if(v>wallCost[k])wallCost[k]=v}};
  for(const pad of[[45,1.8],[30,3.5],[19,900]])for(const w of WALLS){let s=w.s0-w.t/2;const seg=(a,b)=>{if(b<=a)return;const p=pad[0],h=w.t/2+p;w.hor?put(a-p,b+p,w.c-h,w.c+h,pad[1]):put(w.c-h,w.c+h,a-p,b+p,pad[1])};for(const[a,b,k]of[...w.ops].sort((p,q)=>p[0]-q[0])){if(k!=='d'&&k!=='o'&&k!=='s')continue;seg(s,a);s=b}seg(s,w.s1+w.t/2)}}
 const C=wallCost.slice();for(const o of st.items){if((o.e||0)>150||(o.e||0)+o.h<125||DEF[o.t]?.b==='slide')continue;const[w,d]=ext(o);for(let j=Math.floor((o.z-d-15+GO)/RGS);j<=(o.z+d+15+GO)/RGS;j++)for(let i=Math.floor((o.x-w-15+GO)/RGS);i<=(o.x+w+15+GO)/RGS;i++)if(i>=0&&j>=0&&i<GW&&j<GH)C[j*GW+i]=Math.max(C[j*GW+i],14)}
 const D=new Float32Array(GW*GH).fill(1e9),F=new Int32Array(GW*GH).fill(-1),H=[],h=k=>Math.hypot(k%GW-Z%GW,Math.floor(k/GW)-Math.floor(Z/GW)),push=(k,f)=>{let i=H.length;H.push([f,k]);while(i>0){const p=(i-1)>>1;if(H[p][0]<=H[i][0])break;[H[p],H[i]]=[H[i],H[p]];i=p}},pop=()=>{const r=H[0],l=H.pop();if(H.length){H[0]=l;let i=0;for(;;){let c=2*i+1;if(c>=H.length)break;if(c+1<H.length&&H[c+1][0]<H[c][0])c++;if(H[i][0]<=H[c][0])break;[H[c],H[i]]=[H[i],H[c]];i=c}}return r};
 D[A]=0;push(A,h(A));while(H.length){const[f,k]=pop();if(k===Z)break;if(f-h(k)>D[k]+1e-3)continue;const i=k%GW,j=(k-i)/GW;for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){if(!a&&!b)continue;const x=i+a,y=j+b;if(x<0||y<0||x>=GW||y>=GH)continue;const n=y*GW+x,g=D[k]+(a&&b?1.414:1)*C[n];if(g<D[n]){D[n]=g;F[n]=k;push(n,g+h(n))}}}
 if(D[Z]>5000)return line;let P=[];for(let k=Z;k>=0;k=F[k])P.push([k%GW,Math.floor(k/GW)]);P.reverse();
 /* 곧게 갈 수 있는 곳은 곧게 */
 const free=(a,b)=>{const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])*2);let c=0;for(let q=0;q<=n;q++){const v=C[Math.round(mixN(a[1],b[1],q/n))*GW+Math.round(mixN(a[0],b[0],q/n))];if(v>c)c=v}return c<=2};
 const S=[P[0]];let i=0;while(i<P.length-1){let j=Math.min(P.length-1,i+60);while(j>i+1&&!free(P[i],P[j]))j--;S.push(P[j]);i=j}
 let W=S.map(([a,b])=>({x:(a*RGS-GO)/100,z:(b*RGS-GO)/100}));W[0]=line[0];W[W.length-1]=line[1];
 /* 고르게 다시 찍은 뒤 여러 번 다듬어 둥글게 */
 const R2=[];for(let q=1;q<W.length;q++){const a=W[q-1],b=W[q],n=Math.max(1,Math.round(Math.hypot(b.x-a.x,b.z-a.z)/.12));for(let t=q===1?0:1;t<=n;t++)R2.push({x:mixN(a.x,b.x,t/n),z:mixN(a.z,b.z,t/n)})}
 for(let t=0;t<14;t++)for(let q=1;q<R2.length-1;q++){R2[q].x=(R2[q-1].x+R2[q].x*2+R2[q+1].x)/4;R2[q].z=(R2[q-1].z+R2[q].z*2+R2[q+1].z)/4}
 return R2.length>1?R2:line}

/* 뒤로 물러나 벽을 지나가면, 원래 서 있던 곳 앞의 벽을 잘라 내고 보여 줘요 */
const anchor=V3(),ray2=new THREE.Raycaster();
const OUT=1.5;
function walk(dist,side=0){const Q=CAM.Q,d=dirOf(Q.yaw,0);Q.x+=d.x*dist-d.z*side;Q.z+=d.z*dist+d.x*side;clampG();CAM.fl=CAM.fl&&CAM.fl.path?null:CAM.fl;
 if(dist>0){const to=V3(anchor.x-Q.x,0,anchor.z-Q.z);if(to.dot(d)<=.05)anchor.set(Q.x,1.5,Q.z)}dirty=true}
let cutHidden=[];const CUTY=[.04,.6,1.2,2,2.2,2.27];
function cutWalls(){for(const m of cutHidden)m.visible=true;cutHidden=[];if(!eye||CAM.fl)return;const to=V3().subVectors(anchor,cam.position);to.y=0;const L=to.length();if(L<.3)return;
 const fw=V3().subVectors(ctl.target,cam.position);fw.y=0;fw.normalize();to.normalize();const dt=fw.dot(to);if(dt<.35)return;let dl=0;
 for(const y of CUTY){ray2.set(V3(cam.position.x,y,cam.position.z),to);ray2.far=L+.05;for(const h of ray2.intersectObjects(wallG.children,false))dl=Math.max(dl,h.distance*dt)}
 if(!dl)return;const px=cam.position.x,pz=cam.position.z;
 for(const m of wallG.children){const b=m.userData.bb;if(!b||!m.visible)continue;const c=(b.cx-px)*fw.x+(b.cz-pz)*fw.z,e=b.hx*Math.abs(fw.x)+b.hz*Math.abs(fw.z);
  if(c+e<-.3)continue;if(e*2<.5?c-e<dl+.05:c+e<dl-.05){m.visible=false;cutHidden.push(m)}}}
/* 그 자리로 부드럽게 걸어가기 */
function glideTo(x,z){goEye(V3(cl(x,.15,cm(MAXX)-.15),1.5,cl(z,.15,cm(MAXZ)-.15)),dirOf(CAM.Q.yaw,CAM.Q.pit),1,{keep:1})}

/* ---- 손가락·마우스 ---- */
const PT=new Map();let multi=false,ges=null,trail=[];
/* 목표 자세에서 화면의 그 점이 가리키는 바닥 */
function floorAt(px,py){const b=cv.getBoundingClientRect(),p=orbPose(CAM.G),t=Math.tan(FOVO*Math.PI/360),v=V3(((px-b.left)/b.width*2-1)*t*cam.aspect,(1-(py-b.top)/b.height*2)*t,-1).normalize().applyEuler(new THREE.Euler(p.pit,p.yaw,0,'YXZ'));v.y=Math.min(v.y,-.12);const k=Math.min(p.y/-v.y,Math.exp(CAM.G.r)*3.5);return[p.x+v.x*k,p.z+v.z*k]}
function grab(x0,y0,x1,y1,f=1,tw=0){const G=CAM.G,a=floorAt(x0,y0);G.r=cl(G.r+Math.log(f),Math.log(2.6),Math.log(34));G.th+=tw;const b=floorAt(x1,y1);G.x+=a[0]-b[0];G.z+=a[1]-b[1];clampG();dirty=true}
/* 지금 보이는 화면에서 그 점이 집 위인가: 집을 잡으면 옆으로, 집 바깥을 잡으면 빙 돌리기 */
function onHouse(px,py){const p=CAM.pose;if(!p)return false;const b=cv.getBoundingClientRect(),t=Math.tan(p.fov*Math.PI/360),v=V3(((px-b.left)/b.width*2-1)*t*cam.aspect,(1-(py-b.top)/b.height*2)*t,-1).normalize().applyEuler(new THREE.Euler(p.pit,p.yaw,0,'YXZ'));if(v.y>-.02)return false;
 for(const y of[0,.5,1]){const k=(p.y-y)/-v.y,x=(p.x+v.x*k)*100,z=(p.z+v.z*k)*100;for(const r of ROOMS)if(x>r.x-20&&x<r.x+r.w+20&&z>r.z-20&&z<r.z+r.d+20)return true}return false}
const goal=()=>eye?CAM.Q:CAM.G,curr=()=>eye?CAM.q:CAM.g;
function startG(e){const a=[...PT.values()];trail=[];if(!CAM.fl)Object.assign(goal(),curr());CAM.held=true;CAM.lam=24;
 if(a.length===1)ges={n:1,x:a[0].x,y:a[0].y,sx:a[0].x,sy:a[0].y,go:false,pan:!eye&&(onHouse(a[0].x,a[0].y)!==!!(e&&(e.button===1||e.button===2||e.shiftKey||e.ctrlKey||e.metaKey)))};
 else{const[p,q]=a;ges={n:2,a:Math.atan2(q.y-p.y,q.x-p.x),tw:0,tilt:false,p0:{...p},q0:{...q},x:(p.x+q.x)/2,y:(p.y+q.y)/2,d:Math.max(20,Math.hypot(p.x-q.x,p.y-q.y)),go:false,x0:(p.x+q.x)/2,y0:(p.y+q.y)/2,d0:Math.max(20,Math.hypot(p.x-q.x,p.y-q.y))}}}
cv.addEventListener('pointerdown',e=>{if(!ctl.enabled||(e.pointerType==='mouse'&&PT.size))return;if(PT.size>=2)return;if(!PT.size)multi=false;PT.set(e.pointerId,{x:e.clientX,y:e.clientY});if(PT.size===2)multi=true;try{cv.setPointerCapture(e.pointerId)}catch(er){}startG(e)});
cv.addEventListener('pointermove',e=>{const p=PT.get(e.pointerId);if(!p||!ges)return;p.x=e.clientX;p.y=e.clientY;if(!ctl.enabled)return;const h=cv.clientHeight||600;
 if(ges.n===1){let dx=p.x-ges.x,dy=p.y-ges.y;if(Math.hypot(p.x-ges.sx,p.y-ges.sy)>9)multi=true;if(!ges.go){const m=Math.hypot(dx,dy);if(m<4)return;ges.go=true;ges.x+=dx*4/m;ges.y+=dy*4/m;dx=p.x-ges.x;dy=p.y-ges.y}
  if(eye){if(CAM.fl&&CAM.fl.path&&!CAM.fl.keep)CAM.fl.keep=0;const s=1.3*FOVE*Math.PI/180/h;CAM.Q.yaw+=dx*s;CAM.Q.pit+=dy*s}
  else if(ges.pan)grab(ges.x,ges.y,p.x,p.y);
  else{CAM.G.th-=dx*3.7/h;CAM.G.ph-=dy*3.7/h}
  ges.x=p.x;ges.y=p.y}
 else{ges.wait=true;return}
 note()});
/* 두 손가락은 따로따로 소식이 와서, 한 화면에 한 번 둘을 모아서 봐요 */
function note(){clampG();const now=performance.now();trail.push([now,{...goal()}]);while(trail.length>2&&now-trail[0][0]>110)trail.shift();dirty=true}
function two(){if(!ges||!ges.wait)return;ges.wait=false;const h=cv.clientHeight||600;const[a,b]=[...PT.values()];if(!b)return;const x=(a.x+b.x)/2,y=(a.y+b.y)/2,d=Math.max(20,Math.hypot(a.x-b.x,a.y-b.y));if(!ges.go){const A=Math.atan2(b.y-a.y,b.x-a.x);if(Math.hypot(x-ges.x0,y-ges.y0)<5&&Math.abs(d-ges.d0)<6&&Math.abs(angD(ges.a,A))<.07)return;
   /* 두 손가락이 나란히 위아래로 가면 기울이기, 아니면 옮기기·벌리기·비틀기 */
   const u=a.y-ges.p0.y,w=b.y-ges.q0.y,ma=Math.hypot(a.x-ges.p0.x,u),mb=Math.hypot(b.x-ges.q0.x,w);if(Math.min(ma,mb)<1&&Math.max(ma,mb)<16)return;ges.tilt=!eye&&u*w>0&&Math.min(Math.abs(u),Math.abs(w))>1&&Math.abs(y-ges.y0)>1.6*Math.abs(x-ges.x0)&&Math.abs(d-ges.d0)<Math.abs(y-ges.y0)*.9;ges.go=true;Object.assign(ges,{x,y,d,a:A});return}
  if(eye)walk((d-ges.d)*5.2/h,-(x-ges.x)*3/h);else if(ges.tilt)CAM.G.ph-=(y-ges.y)*3.2/h;
  else{/* 벌릴 때 손가락이 조금 비틀리는 건 넘기고, 6도 넘게 비틀면 그때부터 따라 돌아요 */const A=Math.atan2(b.y-a.y,b.x-a.x),t0=ges.tw,TW=.1,on=v=>Math.sign(v)*Math.max(0,Math.abs(v)-TW);ges.tw+=angD(ges.a,A);ges.a=A;if(ges.free)grab(ges.x,ges.y,x,y,ges.d/d,ges.tw-t0);else{const tw=on(ges.tw);if(tw)ges.free=true;grab(ges.x,ges.y,x,y,ges.d/d,tw)}}
  Object.assign(ges,{x,y,d})
 note()}
function endG(e){if(!PT.has(e.pointerId))return;two();PT.delete(e.pointerId);if(PT.size){startG();return}CAM.held=false;
 /* 손을 뗀 빠르기로 미끄러지며 멈추기 */
 const now=performance.now(),n=trail.length;if(ges&&ges.go&&n>1&&now-trail[n-1][0]<60&&trail[n-1][0]-trail[0][0]>8&&!CAM.fl){const T=(trail[n-1][0]-trail[0][0])/1000,a=trail[0][1],b=trail[n-1][1],G=goal(),c=curr(),L=5.5,lim={x:1.6,z:1.6,th:.9,ph:.3,r:.35,yaw:.8,pit:.3};CAM.lam=L;for(const k in lim)if(k in G)G[k]=c[k]+cl((b[k]-a[k])/T/L+(G[k]-c[k])*.5,-lim[k],lim[k]);clampG()}else CAM.lam=12;ges=null;trail=[]}
cv.addEventListener('pointerup',endG);cv.addEventListener('pointercancel',endG);cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('wheel',e=>{e.preventDefault();if(CAM.held)return;const u=e.deltaMode===1?18:1,dy=cl(e.deltaY*u,-140,140);if(!CAM.fl)CAM.lam=9;if(eye)walk(-dy*.0032*(e.ctrlKey?3:1),0);else if(e.shiftKey&&!e.ctrlKey){const b=cv.getBoundingClientRect(),x=b.left+b.width/2,y=b.top+b.height/2;grab(x,y,x-(e.deltaX||e.deltaY)*u,y)}else grab(e.clientX,e.clientY,e.clientX,e.clientY,Math.exp(dy*(e.ctrlKey?.009:.0016)))},{passive:false});
/* 마우스: 집 위에서는 잡는 손, 바깥에서는 돌리는 화살표 */
cv.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse'||e.buttons||eye||CAM.fl)return;const c=onHouse(e.clientX,e.clientY)?'grab':'ew-resize';if(cv.style.cursor!==c)cv.style.cursor=c});
const seenH=k=>{try{return!!localStorage.getItem(k)}catch(e){return true}},sawH=k=>{if(!VIEWING)try{localStorage.setItem(k,'1')}catch(e){}};let eyeHint=0;
function hintShow(){const h=$('#hint');clearTimeout(eyeHint);if(eye){if(seenH('home3d-hint2')){h.hidden=true;return}h.textContent='두 손가락을 벌리면 앞으로, 옆으로 밀면 옆걸음이에요. 바닥을 두 번 누르면 그 자리로 걸어가요.';h.hidden=false;eyeHint=setTimeout(()=>{if(eye){h.hidden=true;sawH('home3d-hint2')}},9000)}
 else{h.textContent='집을 끌면 옆으로 움직이고, 집 바깥을 끌면 빙 돌아가요. 두 손가락은 벌리면 가까이, 비틀면 돌아가요. 방을 누르면 안으로 들어가요.';h.hidden=seenH('home3d-hint3')}}
hintShow();
/* 방향키: 안에서는 걷고 고개 돌리기, 전체에서는 옆으로 */
function keyMove(e){const k=e.key;if(e.ctrlKey||e.metaKey||e.altKey)return false;const u=k==='ArrowUp'||k==='w',d=k==='ArrowDown'||k==='s',l=k==='ArrowLeft'||k==='a',r=k==='ArrowRight'||k==='d';if(!(u||d||l||r))return false;CAM.lam=8;
 if(eye){if(u||d)walk(u?.3:-.3);else CAM.Q.yaw+=l?.22:-.22}else{const b=cv.getBoundingClientRect(),x=b.left+b.width/2,y=b.top+b.height/2,s=b.height*.09;grab(x,y,x+(l?s:r?-s:0),y+(u?s:d?-s:0))}dirty=true;return true}
