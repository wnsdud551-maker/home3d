/* 목록에 보이는 작은 그림 만들기 → src/thumbs.json (종류: webp 데이터 주소)
   node tools/thumbs.js          그림이 없거나 크기·색이 바뀐 것만
   node tools/thumbs.js all      전부 다시 · node tools/thumbs.js sofaL,tv75  고른 것만
   가구는 빈 배경에 따로 놓고, 조명은 빈방에 놓고 찍어요.
   필요한 것: playwright, three@0.147.0 (THREE_DIR=…/node_modules/three), python3 + Pillow */
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process'),{chromium}=require('playwright');
const ROOT=path.join(__dirname,'..'),OUT=path.join(ROOT,'src/thumbs.json'),T3=process.env.THREE_DIR||path.join(ROOT,'node_modules/three'),arg=process.argv[2]||'';
const old=fs.existsSync(OUT)?JSON.parse(fs.readFileSync(OUT,'utf8')):{};
/* 방에 놓고 찍는 것: [크기 바꾸기, 놓는 자리, 도는 각도, 카메라 자리와 방향] (침실2: x 0~325, z 143~504). 불빛이 잘 보이게 창은 가려요 */
const up=[2.75,1.15,2.3,-.8,.42,.95],wl=[1.05,1.3,2.9,-.12,.16,1];
const ROOM={panel:[{},150,370,0,[2.5,1.35,2.5,-.85,.72,1]],down:[{},110,440,0,[1.25,1.72,3.6,-.1,.55,1]],down3:[{},110,440,0,[1.25,1.72,3.6,-.1,.55,1]],line:[{},150,380,0,[2.3,1.45,2.6,-.7,.72,1]],
 cove:[{w:270,d:310},162,327,0,up],ind:[{w:300,d:345},162,327,0,up],curtain:[{w:318},162,496,180,wl],wallwash:[{w:318},162,499.5,180,wl],floorwash:[{w:318},162,500.5,180,[1.05,1.1,2.9,-.12,-.3,1]]};
/* 앞모습이 반대쪽에 있는 것은 왼쪽에서 봐요 */
const SIDE={swingJ:-.6,robeL:-.5};
const open=async(b,gl1)=>{const p=await b.newPage({viewport:{width:360,height:640}});p.setDefaultTimeout(55000);p.on('pageerror',e=>{console.log('ERR',e.message);process.exit(1)});
 await p.route('**/*',r=>{const u=r.request().url(),m=u.match(/three@0\.147\.0\/(.*)$/);if(m)return r.fulfill({body:fs.readFileSync(path.join(T3,m[1])),contentType:'application/javascript'});return u.startsWith('file:')?r.continue():r.abort()});
 await p.addInitScript(gl1=>{const g=HTMLCanvasElement.prototype.getContext;window.__gl=g;if(gl1)HTMLCanvasElement.prototype.getContext=function(k,o){return k==='webgl2'?null:g.call(this,k,o)};const r=window.requestAnimationFrame.bind(window);window.__go=1;window.requestAnimationFrame=f=>window.__go?r(f):0},gl1);
 await p.goto('file://'+path.join(ROOT,'index.html'));await p.waitForFunction(()=>window.__h3d);await p.evaluate(()=>{__go=0});await p.click('#connNo');await p.addStyleTag({content:'.bar,.hint{display:none!important}'});return p};
/* 가구: 판마다 따로 그려요 */
const solo=async(b,L)=>{const p=await open(b,true),o={};await p.evaluate(()=>{HTMLCanvasElement.prototype.getContext=__gl;const c=document.createElement('canvas'),R=new THREE.WebGLRenderer({canvas:c,antialias:true,preserveDrawingBuffer:true});R.setSize(432,432,false);R.outputEncoding=THREE.sRGBEncoding;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=.78;R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;
  const S=new THREE.Scene();S.background=new THREE.Color('#cfd5db');const pm=new THREE.PMREMGenerator(R);S.environment=pm.fromScene(new THREE.RoomEnvironment(),.04).texture;S.add(new THREE.AmbientLight('#ffffff',1.15));const d=new THREE.DirectionalLight('#fff4e6',1.5);d.castShadow=true;d.shadow.mapSize.set(2048,2048);d.shadow.radius=5;d.shadow.normalBias=.012;S.add(d,d.target);
  const f=new THREE.Mesh(new THREE.PlaneGeometry(60,60),new THREE.ShadowMaterial({opacity:.2}));f.rotation.x=-Math.PI/2;f.receiveShadow=true;S.add(f);window.__solo={c,R,S,d,f,up:new Map()}});
 for(const t of L){o[t]=await p.evaluate(([t,sd])=>{const h=__h3d,{c,R,S,d,f}=__solo,D=h.DEF[t],it={id:'th',t,x:0,z:0,r:0,w:D.w,d:D.d,h:D.h,c:D.c,n:D.n};if(D.e!=null)it.e=D.top?0:D.e;h.buildItem(it);const g=h.groups.get('th');g.parent.remove(g);h.groups.delete('th');g.position.set(0,0,0);g.visible=true;/* 작은 그림이라 잔결은 빼요(소프트웨어 그리기에서 검게 깨져요) */g.traverse(m=>{if(m.isLight)m.visible=false;if(m.isMesh&&m.material.map&&m.material.map.image){/* 앱이 이미 쓴 무늬는 여기 안 올라와서 새로 만들어요 */const q=m.material.map,U=__solo.up;let n=U.get(q);if(!n){n=new THREE.CanvasTexture(q.image);for(const k of['encoding','wrapS','wrapT','anisotropy','flipY'])n[k]=q[k];n.repeat.copy(q.repeat);n.offset.copy(q.offset);U.set(q,n)}m.material=m.material.clone();m.material.map=n}if(m.isMesh&&m.material.bumpMap){m.material=m.material.clone();m.material.bumpMap=null}});S.add(g);g.updateMatrixWorld(true);
   if(D.b==='art'){/* 벽 마감은 무늬를 가까이: 옅어서 조금 진하게 */let q;g.traverse(m=>{if(m.isMesh&&m.material.map)q=m.material.map.image});S.remove(g);const k=document.createElement('canvas'),s=Math.min(q.width,q.height);k.width=k.height=432;const x=k.getContext('2d');x.filter=t==='artMarble'?'saturate(.45) brightness(.6) contrast(2.1) brightness(1.48)':'saturate(.6) brightness(.72) contrast(1.9) brightness(1.24)';x.drawImage(q,0,0,s,s,0,0,432,432);return k.toDataURL('image/png')}
   const B=new THREE.Box3().setFromObject(g),C=B.getCenter(new THREE.Vector3()),z=B.getSize(new THREE.Vector3()),wall=D.e>0&&!D.top,flat=z.z<.12;f.position.y=B.min.y-.002;f.visible=!wall;
   const a=sd||(flat?.42:z.x>z.z*1.9?.5:.62),e=wall?.06:z.y<.6*Math.max(z.x,z.z)?.42:.2,v=new THREE.Vector3(Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e)),cam=new THREE.PerspectiveCamera(22,1,.05,80),q=new THREE.Vector3();
   /* 물건이 판에 꽉 차게: 꼭짓점을 비춰 보며 거리와 가운데를 맞춰요 */let T=C.clone(),L=z.length()*3;const P=[];g.traverse(m=>{if(!m.isMesh)return;const A=m.geometry.attributes.position,k=Math.max(1,Math.floor(A.count/400));for(let i=0;i<A.count;i+=k)P.push(new THREE.Vector3().fromBufferAttribute(A,i).applyMatrix4(m.matrixWorld))});
   for(let n=0;n<8;n++){cam.position.copy(T).addScaledVector(v,L);cam.lookAt(T);cam.updateMatrixWorld();cam.updateProjectionMatrix();let x0=9,x1=-9,y0=9,y1=-9;for(const s of P){q.copy(s).project(cam);x0=Math.min(x0,q.x);x1=Math.max(x1,q.x);y0=Math.min(y0,q.y);y1=Math.max(y1,q.y)}const k=L*Math.tan(11*Math.PI/180);T.addScaledVector(new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld,0),(x0+x1)/2*k).addScaledVector(new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld,1),(y0+y1)/2*k);L*=Math.max(x1-x0,y1-y0)/2/.88}
   const r=z.length()*.62;d.position.copy(C).add(new THREE.Vector3(-.55,1.15,.8).multiplyScalar(r*2));d.target.position.copy(C);Object.assign(d.shadow.camera,{left:-r,right:r,top:r,bottom:-r,near:.05,far:r*5});d.shadow.camera.updateProjectionMatrix();R.render(S,cam);R.render(S,cam);S.remove(g);return c.toDataURL('image/png')},[t,SIDE[t]])}
 await p.close();return o};
/* 조명: 앱 그림 그대로 */
const room=async(b,L)=>{const p=await open(b,false),o={};for(const t of L){const[sz,x,z,r,v]=ROOM[t];await p.evaluate(({t,sz,x,z,r,v})=>{const h=__h3d;for(const g of h.groups.values())g.parent&&g.parent.remove(g);h.groups.clear();h.st.items.length=0;
   const D=h.DEF[t],it={id:'th',t,x,z,r,w:D.w,d:D.d,h:D.h,c:D.c,n:D.n,...sz};if(D.e!=null)it.e=D.e;if(D.L)it.L={on:true,k:3000,p:1.3};h.st.items.push(it);{const c={id:'cv',t:'wardrobe',x:162,z:147,r:0,w:322,d:6,h:229,c:'#eeede9',n:''};h.st.items.push(c);h.buildItem(c)}h.pt.FLY=0;h.setView('room2');h.buildItem(it);h.lookFrom(h.V3(v[0],v[1],v[2]),h.V3(v[3],v[4],v[5]));
   h.pt.NB=12;h.pt.N=28;h.moveFrame(.016);while(h.WD.in.n<h.pt.NB)h.bakeStep(h.WD.in);h.showMix(h.WD.in,1);h.BK.envQ=h.ENVR.filter(e=>e.k==='침실2');while(h.BK.envQ.length)h.envStep();h.moveFrame(.016);h.pt.done=false;h.pt.n=0;while(!h.pt.done)h.realTick()},{t,sz,x,z,r,v});o[t]='data:image/png;base64,'+(await p.locator('#cv').screenshot()).toString('base64')}
 await p.close();return o};
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
 const p=await open(b,true),all=await p.evaluate(()=>Object.values(__h3d.DEF).filter(d=>document&&!d.hide&&!d.mine).map(d=>[d.t,[d.w,d.d,d.h,d.c].join()]));await p.close();
 const shown=all.filter(([t])=>!['tray','tall','syscl','slide','vanityB'].includes(t)),key=Object.fromEntries(shown),want=arg==='all'?Object.keys(key):arg?arg.split(','):Object.keys(key).filter(t=>!old[t]||old[t].k!==key[t]);
 const A=want.filter(t=>!ROOM[t]),R=want.filter(t=>ROOM[t]),half=(L,i)=>L.filter((_,k)=>k%2===i),res=Object.assign({},...await Promise.all([A.length?solo(b,A):{},...[0,1].map(i=>half(R,i).length?room(b,half(R,i)):{})]));await b.close();
 const small=JSON.parse(execFileSync('python3',['-c',`
import sys,json,io,base64
from PIL import Image
o={}
for t,u in json.load(sys.stdin).items():
    a=Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGB');w,h=a.size;s=min(w,h);a=a.crop(((w-s)//2,(h-s)//2,(w+s)//2,(h+s)//2)).resize((144,144),Image.LANCZOS);f=io.BytesIO();a.save(f,'WEBP',quality=78,method=6);o[t]='data:image/webp;base64,'+base64.b64encode(f.getvalue()).decode()
print(json.dumps(o))`],{input:JSON.stringify(res),maxBuffer:1e9}).toString());
 const out={};for(const t of Object.keys(key)){if(small[t])out[t]={k:key[t],s:small[t]};else if(old[t])out[t]=old[t]}fs.writeFileSync(OUT,'{\n'+Object.entries(out).map(([t,v])=>JSON.stringify(t)+':'+JSON.stringify(v)).join(',\n')+'\n}\n');
 console.log('그림',want.length,'개 만듦 · 모두',Object.keys(out).length+'개',Math.round(fs.statSync(OUT).size/1024)+'KB')})();
