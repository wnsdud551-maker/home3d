/* ---------- 함께 쓰기: 수유노트 비공개 저장소의 home3d/ 폴더에 배치·마감·사진을 두고, 몇 초마다 서로 맞춤.
   토큰은 가족 링크(#c=…)나 이 기기 저장소에서만 오고, 이 공개 코드에는 없음 ---------- */
const CKEY='feednote-conn-v2',HKEY='home3d-conn',GDIR='home3d',GKEY=KEY+'-gh',DATA_REPO='wnsdud551-maker/feeding-note-data';
const lsG=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},lsS=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const b64url=str=>btoa(unescape(encodeURIComponent(str))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64url=s=>{const b=s.replace(/-/g,'+').replace(/_/g,'/');return decodeURIComponent(escape(atob(b+'==='.slice((b.length+3)%4))))};
const enc64=str=>{const b=new TextEncoder().encode(str);let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode.apply(null,b.subarray(i,i+8192));return btoa(s)};
const dec64=b64=>{const bin=atob(b64.replace(/\s/g,''));const u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return new TextDecoder().decode(u)};
const okConn=c=>c&&typeof c==='object'&&/^[\w.-]+\/[\w.-]+$/.test(c.r)&&typeof c.t==='string'&&c.t.length>10?{r:c.r,t:c.t}:null;
function connFrom(text){text=String(text||'').trim();const m=text.match(/[#&]c=([A-Za-z0-9_\-]+)/);
 if(m){try{return okConn(JSON.parse(unb64url(m[1])))}catch(e){return null}}
 if(/^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/.test(text))return{r:DATA_REPO,t:text};return null}
let CONN=VIEWING?null:connFrom(location.hash);if(VIEWING);else if(CONN)lsS(HKEY,CONN);else CONN=okConn(lsG(HKEY,null))||okConn(lsG(CKEY,null));
const famLink=()=>location.origin+location.pathname+'#c='+b64url(JSON.stringify({r:CONN.r,t:CONN.t}));
// 주소에 연결을 남겨 두면 "홈 화면에 추가"한 앱도 바로 연결돼요 (홈 화면 앱은 브라우저와 저장 공간이 따로라서)
function keepLink(){if(CONN&&!connFrom(location.hash)){try{history.replaceState(null,'',famLink())}catch(e){}}}

async function gh(method,path,body,hdr,conn){const c=conn||CONN;let res;
 try{res=await fetch(`https://api.github.com/repos/${c.r}/contents/${path}`,{method,cache:'no-store',
  headers:{Authorization:'Bearer '+c.t,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',...(body?{'Content-Type':'application/json'}:{}),...(hdr||{})},
  body:body?JSON.stringify(body):undefined})}catch(e){throw{code:'net'}}
 if(res.status===304)return{st:304};
 if(res.status===404&&method==='GET')return{st:404};
 if(res.status===401||res.status===404||(res.status===403&&res.headers.get('x-ratelimit-remaining')!=='0'))throw{code:'key'};
 if(res.status===409||res.status===422)throw{code:'conflict'};
 if(!res.ok)throw{code:res.status===403||res.status===429?'rate':'server'};
 return{st:res.status,j:await res.json(),etag:res.headers.get('etag')}}

/* 배치를 "항목 id → JSON 글자" 지도로 바꿔서, 마지막으로 맞춘 상태(base)와 비교해 3방향으로 합침:
   이 기기에서 바꾼 항목은 이 기기 것, 아니면 저장소 것 */
let GS=lsG(GKEY,null);if(!GS||typeof GS!=='object'||!GS.base)GS={sha:null,base:null};
let ETAG=null,busyS=false,again=false,gOn=false,pollT=0,pushT=0,lastErr='';const OLD=new Set(),UP=new Set(),FETCH=new Set();
const phMeta=p=>({n:p.n,w:p.w,d:p.d,h:p.h,shape:p.shape,e:p.e,c:p.c});
const cleanMeta=o=>{const p=o&&typeof o==='object'?cleanPhoto({...o,img:'data:image/jpeg;base64,'}):null;return p&&phMeta(p)};
const emptyMap=()=>({items:{},ph:{},fin:undefined});
function localMap(){const m=emptyMap(),f=cleanFin(finOf());if(f)m.fin=JSON.stringify(f);
 for(const it of st.items){if(it.fix)continue;const c=cleanItem(itemJSON(it),it.id);if(c)m.items[it.id]=JSON.stringify(itemJSON(c))}
 for(const[id,p]of Object.entries(PH)){const q=cleanMeta(p);if(q)m.ph[id]=JSON.stringify(q)}return m}
function remoteMap(o){const m=emptyMap();if(!o||typeof o!=='object')return m;
 for(const[id,v]of Object.entries(o.items||{})){const it=cleanItem(v,id);if(it)m.items[id]=JSON.stringify(itemJSON(it))}
 for(const[id,v]of Object.entries(o.ph||{})){if(!/^[a-z0-9]{4,30}$/.test(id))continue;const q=cleanMeta(v);if(q)m.ph[id]=JSON.stringify(q)}
 const f=cleanFin(o.fin);if(f)m.fin=JSON.stringify(f);return m}
function mergeMaps(L,B,R){const out=emptyMap(),pick=(l,b,r)=>l!==b?l:r;
 for(const k of['items','ph']){for(const id of new Set([...Object.keys(L[k]),...Object.keys(B[k]),...Object.keys(R[k])])){const v=pick(L[k][id],B[k][id],R[k][id]);if(v!==undefined)out[k][id]=v}}
 out.fin=pick(L.fin,B.fin,R.fin);return out}
const sameKV=(a,b)=>{const ka=Object.keys(a);return ka.length===Object.keys(b).length&&ka.every(k=>a[k]===b[k])};
const eqMap=(a,b)=>a.fin===b.fin&&sameKV(a.items,b.items)&&sameKV(a.ph,b.ph);
const objOf=m=>Object.fromEntries(Object.entries(m).map(([k,v])=>[k,JSON.parse(v)]));

function afterRemote(){last=snapS();undo=[];try{localStorage.setItem(KEY,last)}catch(e){}dirty=true}
function dropItem(it){const g=groups.get(it.id);if(g){itemG.remove(g);dispose(g);groups.delete(it.id)}st.items.splice(st.items.indexOf(it),1);if(selId===it.id)select(null);locksSoon()}
function rebuildPhoto(id){if(phTex[id]){phTex[id].dispose();delete phTex[id]}st.items.filter(i=>i.t==='ph_'+id).forEach(buildItem);if(selId&&find(selId))select(selId);dirty=true}
function applyMap(M,L){let ch=false,pc=false;const dragId=drag&&drag.it?drag.it.id:null;
 for(const id of Object.keys(L.ph))if(M.ph[id]===undefined&&PH[id]){delPhoto(id,true);ch=pc=true}
 for(const[id,j]of Object.entries(M.ph))if(L.ph[id]!==j){PH[id]={...JSON.parse(j),img:PH[id]&&PH[id].img};regPhoto(id);rebuildPhoto(id);ch=pc=true}
 for(const it of st.items.filter(i=>!i.fix&&M.items[i.id]===undefined&&L.items[i.id]!==undefined&&i.id!==dragId)){dropItem(it);ch=true}
 for(const[id,j]of Object.entries(M.items)){if(L.items[id]===j||id===dragId)continue;const it=cleanItem(JSON.parse(j),id);if(!it)continue;const cur=find(id);
  if(cur)st.items[st.items.indexOf(cur)]=it;else st.items.push(it);buildItem(it);if(selId===id)select(id);ch=true}
 if(M.fin!==undefined&&M.fin!==L.fin){const f=JSON.parse(M.fin);delete st.art;delete st.artm;delete st.lc;delete st.ld;delete st.lk;Object.assign(st,f);finApplied();ch=true}
 if(pc){savePH();drawCat()}if(ch)afterRemote()}
async function loadImg(id){if(FETCH.has(id)||!PH[id]||PH[id].img)return;FETCH.add(id);
 try{const r=await gh('GET',GDIR+'/photos/'+id+'.jpg');if(r.st===200&&r.j&&typeof r.j.content==='string'){const img='data:image/jpeg;base64,'+r.j.content.replace(/\s/g,'');
  if(PH[id]&&img.length<700000){PH[id].img=img;rebuildPhoto(id);drawCat()}}}catch(e){}FETCH.delete(id)}
async function upImg(id){const p=PH[id];if(UP.has(id)||!p||!p.img)return;
 try{await gh('PUT',GDIR+'/photos/'+id+'.jpg',{message:'home3d: 사진 '+id,content:p.img.split(',')[1]})}catch(e){if(e.code!=='conflict')throw e}UP.add(id)}
async function rmImg(id){try{const r=await gh('GET',GDIR+'/photos/'+id+'.jpg');if(r.st===200&&r.j.sha)await gh('DELETE',GDIR+'/photos/'+id+'.jpg',{message:'home3d: 사진 지움 '+id,sha:r.j.sha})}catch(e){}}

async function sync(){if(!CONN||!gOn)return;if(busyS||drag){again=true;return}busyS=true;again=false;
 try{for(let a=0;;a++){
  const r=await gh('GET',GDIR+'/layout.json',null,ETAG?{'If-None-Match':ETAG}:null);let sha,R;
  if(r.st===304||(r.st===200&&OLD.has(r.j.sha))){sha=GS.sha;R=GS.base||emptyMap()}
  else if(r.st===404){sha=null;R=emptyMap()}
  else{let o=null;try{o=JSON.parse(dec64(r.j.content))}catch(e){}sha=r.j.sha;R=remoteMap(o);ETAG=r.etag}
  if(drag){again=true;break}
  const L=localMap(),B=GS.base||{items:{},ph:{},fin:R.fin!==undefined?L.fin:undefined};
  const M=mergeMaps(L,B,R);
  if(!eqMap(M,L))applyMap(M,L);
  for(const id of Object.keys(M.ph))if(PH[id]&&!PH[id].img)loadImg(id);
  if(eqMap(M,R)){GS={sha,base:M};lsS(GKEY,GS);break}
  for(const id of Object.keys(M.ph))if(R.ph[id]===undefined)await upImg(id);
  const body={v:1,at:new Date().toISOString(),fin:M.fin?JSON.parse(M.fin):null,items:objOf(M.items),ph:objOf(M.ph)};
  try{const w=await gh('PUT',GDIR+'/layout.json',{message:'home3d: 배치',content:enc64(JSON.stringify(body)),...(sha?{sha}:{})});
   if(sha)OLD.add(sha);ETAG=null;GS={sha:w.j.content.sha,base:M};lsS(GKEY,GS);
   for(const id of Object.keys(R.ph))if(M.ph[id]===undefined)rmImg(id);break}
  catch(e){if(e.code!=='conflict'||a>=4)throw e;ETAG=null;await new Promise(f=>setTimeout(f,500*(a+1)))}}
  setSt('ok')}
 catch(e){ETAG=null;setSt(e&&e.code||'net')}
 finally{busyS=false;if(again&&gOn){again=false;setTimeout(sync,drag?1500:200)}}}
function schedPush(){if(!gOn)return;clearTimeout(pushT);pushT=setTimeout(sync,600)}
function pushPhoto(){schedPush()}
function photoRemoved(){}

/* ---------- 연결 화면과 상태 ---------- */
const shareSt=t=>{$('#shareSt').textContent=t};
function setSt(code){lastErr=code;$('#bFam').hidden=!CONN;$('#bConn').hidden=!!CONN&&code!=='key';
 if(code==='key'){gOn=false;clearInterval(pollT);shareSt('저장소 연결이 끊겼어요. 바꾼 내용은 이 기기에만 남아 있어요. 수유노트 가족 링크를 다시 넣어 주세요.');$('#bConn').hidden=false;return}
 shareSt(!CONN?'지금은 이 기기에만 저장돼요. 수유노트 가족 링크로 연결하면 같이 쓸 수 있어요.'
  :code==='ok'?'함께 쓰는 중이에요. 다른 사람이 바꾼 내용은 몇 초 안에 이 화면에도 보여요.'
  :code==='net'?'인터넷이 안 돼서 이 기기에만 저장해 뒀어요. 연결되면 자동으로 올라가요.'
  :code==='wait'?'함께 쓰는 배치를 불러오는 중…'
  :'저장소가 잠시 응답하지 않아요. 바꾼 내용은 이 기기에 있고, 조금 뒤 다시 맞춰요.')}
function goShared(){PH_IMG_LOCAL=false;savePH();keepLink();gOn=true;setSt('wait');clearInterval(pollT);pollT=setInterval(()=>{if(!document.hidden)sync()},8000);sync()}
function openConn(first){$('#connErr').textContent='';$('#connIn').value='';$('#connFirst').hidden=!first;$('#connBox').hidden=false;setTimeout(()=>$('#connIn').focus(),50)}
$('#bConn').onclick=()=>openConn(false);
$('#connNo').onclick=()=>{$('#connBox').hidden=true;try{localStorage.setItem('home3d-later','1')}catch(e){}};
$('#connGo').onclick=async()=>{const c=connFrom($('#connIn').value),err=t=>{$('#connErr').textContent=t};
 if(!c){err('수유노트 가족 링크(https://…#c=…)나 토큰이 아니에요. 다시 확인해 주세요.');return}
 const b=$('#connGo');b.disabled=true;err('확인하는 중…');
 try{await gh('GET',GDIR+'/layout.json',null,null,c)}catch(e){b.disabled=false;err(e.code==='key'?'이 링크로는 저장소에 들어갈 수 없어요. 수유노트에서 가족 링크를 다시 복사해 주세요.':'인터넷 연결을 확인하고 다시 눌러 주세요.');return}
 b.disabled=false;CONN=c;lsS(HKEY,c);history.replaceState(null,'',location.pathname);$('#connBox').hidden=true;goShared();msg('연결했어요. 이제 같이 쓰는 배치에 저장돼요.')};
$('#bFam').onclick=()=>{if(!CONN)return;const s=famLink();navigator.clipboard.writeText(s).then(()=>msg('가족 링크를 복사했어요. 이 링크를 받은 사람만 열어야 해요.'),()=>{const t=$('#paste');t.value=s;t.closest('details').open=true;t.select();msg('자동 복사가 막혀서 아래 칸에 넣어 뒀어요. 직접 복사해 주세요.')})};
$('#bView').onclick=async()=>{if(!st.items.some(i=>!i.fix)){msg('아직 놓은 가구가 없어요. 가구를 놓은 뒤에 눌러 주세요.');return}
 const url=location.origin+location.pathname+'#v='+viewCode();
 if(navigator.share&&matchMedia('(pointer:coarse)').matches){try{await navigator.share({url});return}catch(e){if(e&&e.name==='AbortError')return}}
 navigator.clipboard.writeText(url).then(()=>msg('구경용 링크를 복사했어요. 보낼 곳에 붙여넣으세요.'),()=>{const t=$('#paste');t.value=url;t.closest('details').open=true;t.select();msg('자동 복사가 막혀서 아래 칸에 넣어 뒀어요. 직접 복사해 주세요.')})};
document.addEventListener('visibilitychange',()=>{if(!document.hidden){sync();checkUpdate()}});
addEventListener('online',()=>sync());

/* ---------- 새 버전이 나오면 다시 불러오기 ---------- */
const APP_VERSION='0';
async function checkUpdate(){if(drag||APP_VERSION==='0')return;try{const r=await fetch('version.json?t='+Date.now(),{cache:'no-store'});const j=await r.json();
 if(j.v&&j.v!==APP_VERSION&&!drag){let tried=null;try{tried=sessionStorage.getItem('home3d-reload')}catch(e){}if(tried===j.v)return;try{sessionStorage.setItem('home3d-reload',j.v)}catch(e){}location.reload()}}catch(e){}}

function startShared(){if(CONN)goShared();else{setSt('');let later=null;try{later=localStorage.getItem('home3d-later')}catch(e){}if(!later)openConn(true)}
}

// 시험용 손잡이 (토큰은 담지 않음)
window.__h3d={sync,select,buildItem,buildWalls,commit,delPhoto,lookFrom,V3,setView,pt:RL,BK,WD,CAM,cam,R,scene,sun,sunO,amb,groups,DEF,ROOMS,WALLS,itemG,wallG,mode,camTick,goEye,moveFrame,bakeStep,showMix,realStep,realTick,onHouse,route,idle,envStep,ENVR,info:()=>({calls:R.info.render.calls,tris:R.info.render.triangles,prog:R.info.programs.length,n:RL.n,ms:Math.round(RL.ms||0),asm:Math.round(BK.ms||0),vtx:BK.nv,H:BK.H,mesh:WD.in.g.children.length+'/'+WD.out.g.children.length,Q:RL.Q,ok:RL.ok}),get st(){return st},get PH(){return PH},snapItem,get WF(){return WFACES},get ROOMS(){return ROOMS}};
