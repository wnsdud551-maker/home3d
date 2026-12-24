/* ---------- 함께 쓰기: 배치·마감·사진을 이 페이지의 공유 저장소에 두고, 바뀌면 서로 바로 반영 ---------- */
let DB=null,canW=false,ready=false,firstSync=false,pushT=0;const SY={items:{},fin:null,ph:{}};const SYNCED=KEY+'-shared';
const shareSt=t=>{$('#shareSt').textContent=t};
const syncFail=e=>{const m=String(e&&(e.code||e.message)||'');if(/denied|grant|writer|permission/i.test(m)){canW=false;shareSt('보기 전용이에요. 바꾼 내용은 이 기기에만 남아요. 공유한 사람에게 편집 권한을 받아야 해요.')}else msg('함께 쓰는 저장소에 저장하지 못했어요. 잠시 뒤 다시 바꿔 보세요.')};
function schedPush(){if(!DB||!ready||!canW)return;clearTimeout(pushT);pushT=setTimeout(push,450)}
const HELD={};/* 예시를 보는 동안 온 변경은 모아 뒀다가 끝나면 반영 */
function demoEnd(){const h={...HELD};for(const k in HELD)delete HELD[k];if(h.ph)onPhotos(h.ph);if(h.fin)onFinish(h.fin);if(h.items)onItems(h.items);schedPush()}
function push(){if(!DB||!ready||!canW||demo)return;const cur={};
 for(const it of st.items){if(it.fix)continue;cur[it.id]=1;const o=itemJSON(it),j=JSON.stringify(o);if(SY.items[it.id]!==j){SY.items[it.id]=j;DB.doc('items/'+it.id).set(o).catch(e=>{delete SY.items[it.id];syncFail(e)})}}
 for(const id of Object.keys(SY.items))if(!cur[id]){delete SY.items[id];DB.doc('items/'+id).delete().catch(syncFail)}
 const f=finOf(),fj=JSON.stringify(f);if(SY.fin!==fj){SY.fin=fj;DB.doc('home/finish').set(JSON.parse(fj)).catch(e=>{SY.fin=null;syncFail(e)})}}
function pushPhoto(id){if(!DB||!ready||!canW||!PH[id]||SY.ph[id])return;SY.ph[id]=1;DB.doc('photos/'+id).set(PH[id]).catch(e=>{delete SY.ph[id];syncFail(e);msg('사진이 커서 함께 쓰는 저장소에 올리지 못했을 수 있어요.')})}
function photoRemoved(id){if(DB&&ready&&canW){delete SY.ph[id];DB.doc('photos/'+id).delete().catch(syncFail)}}
function afterRemote(){last=snapS();undo=[];try{localStorage.setItem(KEY,last)}catch(e){}dirty=true}
function dropItem(it){const g=groups.get(it.id);if(g){itemG.remove(g);dispose(g);groups.delete(it.id)}st.items.splice(st.items.indexOf(it),1);if(selId===it.id)select(null);locksSoon()}
function onItems(snap){if(demo){HELD.items=snap;return}if(snap.metadata&&snap.metadata.fromCache)return;const rem={};for(const d of snap.docs){const it=cleanItem(d.data(),d.id);if(it)rem[d.id]=it}
 if(!firstSync){firstSync=true;const mine=st.items.filter(i=>!i.fix&&!rem[i.id]),was=localStorage.getItem(SYNCED)==='1';
  if(Object.keys(rem).length||was||!mine.length){if(mine.length&&!was){try{localStorage.setItem(KEY+'-backup',snapS())}catch(e){}$('#bRestore').hidden=!canW}ready=true;try{localStorage.setItem(SYNCED,'1')}catch(e){}}
  else{$('#bUpload').hidden=!canW;shareSt(canW?'함께 쓰는 배치가 아직 비어 있어요. 이 기기의 배치를 올리면 같이 볼 수 있어요.':'함께 쓰는 배치가 아직 비어 있어요.')}}
 for(const[id,it]of Object.entries(rem)){const j=JSON.stringify(itemJSON(it));SY.items[id]=j;if(typeof drag!=='undefined'&&drag&&drag.it.id===id)continue;const cur=find(id);
  if(!cur||JSON.stringify(itemJSON(cur))!==j){if(cur)st.items[st.items.indexOf(cur)]=it;else st.items.push(it);buildItem(it);if(selId===id)select(id)}}
 if(ready)for(const it of st.items.filter(i=>!i.fix&&!rem[i.id]))if(SY.items[it.id]!==undefined||!pushT){delete SY.items[it.id];dropItem(it)}
 for(const id of Object.keys(SY.items))if(!rem[id]&&!find(id))delete SY.items[id];
 if(ready)shareStatus();afterRemote()}
function onFinish(snap){if(demo){HELD.fin=snap;return}if(snap.metadata&&snap.metadata.fromCache)return;if(!snap.exists)return;const f=cleanFin(snap.data());if(!f)return;const fj=JSON.stringify(f);SY.fin=fj;
 if(JSON.stringify(cleanFin(finOf()))!==fj){delete st.art;delete st.artm;delete st.lc;delete st.ld;delete st.lk;Object.assign(st,JSON.parse(fj));finApplied();afterRemote()}}
function onPhotos(snap){if(demo){HELD.ph=snap;return}if(snap.metadata&&snap.metadata.fromCache)return;const seen={};let ch=false;
 for(const d of snap.docs){if(!/^[a-z0-9]{4,30}$/.test(d.id))continue;const p=cleanPhoto(d.data());if(!p)continue;seen[d.id]=1;SY.ph[d.id]=1;
  if(!PH[d.id]||PH[d.id].img!==p.img||JSON.stringify({...PH[d.id],img:0})!==JSON.stringify({...p,img:0})){PH[d.id]=p;regPhoto(d.id);if(phTex[d.id]){phTex[d.id].dispose();delete phTex[d.id]}st.items.filter(i=>i.t==='ph_'+d.id).forEach(buildItem);ch=true}}
 for(const id of Object.keys(SY.ph))if(!seen[id]){delete SY.ph[id];if(PH[id]){delPhoto(id,true);ch=true}}
 if(ch){savePH();drawCat()}}
function shareStatus(){shareSt(canW?'함께 쓰는 중이에요. 가구를 옮기거나 벽지를 바꾸면 이 페이지를 연 다른 사람 화면에도 바로 바뀌어요.':'보기 전용이에요. 다른 사람이 바꾼 내용은 보이지만, 여기서 바꾼 건 이 기기에만 남아요.')}
async function startShared(){if(!window.claude||typeof claude.use!=='function')return;let db=null,u=null;try{db=await claude.use('db')}catch(e){}if(!db)return;
 try{u=await claude.use('user')}catch(e){}try{const w=u?await u.can('data.write'):null;canW=w!==false}catch(e){canW=true}
 DB=db;shareSt('함께 쓰는 배치를 불러오는 중…');
 const err=()=>shareSt('함께 쓰는 저장소에 연결하지 못했어요. 지금은 이 기기에만 저장돼요.');
 const to=setTimeout(()=>{if(!firstSync)err()},10000);
 db.collection('photos').onSnapshot(onPhotos,()=>{});db.doc('home/finish').onSnapshot(onFinish,()=>{});
 db.collection('items').onSnapshot(s=>{clearTimeout(to);onItems(s)},()=>{clearTimeout(to);err()})}
$('#bUpload').onclick=()=>{ready=true;try{localStorage.setItem(SYNCED,'1')}catch(e){}$('#bUpload').hidden=true;for(const id of Object.keys(PH))pushPhoto(id);push();shareStatus();msg('이 기기의 배치를 올렸어요.')};
$('#bRestore').onclick=()=>{let b=null;try{b=localStorage.getItem(KEY+'-backup')}catch(e){}if(!b)return;try{const prev=snapS();load(b);undo.push(prev);commit();$('#bRestore').hidden=true;msg('예전 배치를 불러왔어요. 함께 쓰는 배치에도 반영돼요.')}catch(e){msg('예전 배치를 불러오지 못했어요.')}};

