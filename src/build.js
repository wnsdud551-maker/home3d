const fs=require('fs'),path=require('path'),SRC=__dirname,OUT=path.join(__dirname,'..'),P=f=>fs.readFileSync(path.join(SRC,f.replace(/^parts\//,'')),'utf8');
const head=P('head.html'),b1_=P('parts/body1.html')+P('parts/gear.js')+P('parts/home.js')+P('parts/cam.js')+P('parts/real.js'),b2=P('parts/body2.html');
// 목록 그림(tools/thumbs.js 가 만듦)을 한 줄로 넣어요
const TH=JSON.parse(P('thumbs.json')),thumbs='const THUMB='+JSON.stringify(Object.fromEntries(Object.entries(TH).map(([t,v])=>[t,v.s.replace('data:image/webp;base64,','')])))+';\n',b1=b1_.replace('/*THUMBS*/',()=>thumbs);if(b1===b1_)throw new Error('miss THUMBS');
for(const m of b1_.matchAll(/^ \{t:'(\w+)',b:/gm))if(!TH[m[1]])console.warn('그림 없음:',m[1],'→ node tools/thumbs.js');
// claude.ai 아티팩트 판(공유 저장소 사용)은 build/artifact.html 로
fs.mkdirSync(path.join(OUT,'build'),{recursive:true});fs.writeFileSync(path.join(OUT,'build/artifact.html'),head+b1+P('parts/sync-artifact.js')+b2);
let h=head;const rep=(a,b)=>{if(h.split(a).length!==2)throw new Error('miss '+a.slice(0,60));h=h.replace(a,()=>b)};
h=h.replace(/<meta name="claude:search"[^>]*>\n/,'');
rep('<title>우리집 3D 인테리어</title>',`<title>우리집 3D 인테리어</title>
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="icon" href="icon-192.png">
<meta name="theme-color" content="#2557c9">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="우리집 3D">`);
rep('</style>',`.modal{position:fixed;inset:0;z-index:50;display:grid;place-items:center;padding:16px;background:rgb(0 0 0/.35)}
.modal .card{width:min(440px,100%);background:var(--bg);color:var(--ink);border-radius:16px;padding:20px;box-shadow:0 10px 40px rgb(0 0 0/.25)}
.modal h2{margin:0 0 6px;font-size:18px}.modal .err{min-height:1.4em;margin:8px 0 0;font-size:13px;color:var(--danger)}
</style>`);
rep(/<p class="note" style="margin:0 0 10px" id="shareSt">[^<]*<\/p>\n\s*<div class="row"><button class="chip pri" id="bUpload"[^\n]*\n/.exec(h)[0],
`<p class="note" style="margin:0 0 10px" id="shareSt">지금은 이 기기에만 저장돼요.</p>
      <div class="row"><button class="chip pri" id="bConn">같이 쓰기 연결</button><button class="chip" id="bFam" hidden>가족 링크 복사</button></div>
      <div class="row"><button class="chip pri" id="bView">구경용 링크 보내기</button></div>
      <p class="note" style="margin:0 0 12px">구경용 링크는 지금 꾸민 모습을 보기만 할 수 있어요. 나중에 바꾼 내용은 새 링크를 보내야 보여요. 가족 링크는 배치를 고치고 수유노트도 열 수 있으니 가족에게만 보내세요.</p>
`);
const i=h.lastIndexOf('<script src=');const j=h.indexOf('<script src=');
h=h.slice(0,j)+`<div class="modal" id="connBox" hidden role="dialog" aria-modal="true" aria-labelledby="connH"><div class="card">
  <h2 id="connH">같이 쓰기 연결</h2>
  <p class="note" id="connFirst" style="margin:0 0 8px">연결하면 배치와 사진이 수유노트 저장소에 같이 저장돼서, 가족이 각자 휴대폰에서 같은 집을 꾸밀 수 있어요.</p>
  <p class="note" style="margin:0 0 10px">수유노트 설정의 「가족에게 보낼 링크 복사」로 복사한 링크나, 이 앱에서 복사한 가족 링크를 붙여넣어 주세요.</p>
  <textarea id="connIn" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://…#c=…"></textarea>
  <p class="err" id="connErr" role="status"></p>
  <div class="row" style="margin-top:8px"><button class="chip pri" id="connGo">연결</button><button class="chip" id="connNo">나중에</button></div>
</div></div>

`+h.slice(j);
const v=process.argv[2]||'0';
fs.writeFileSync(path.join(OUT,'index.html'),h+b1+P('parts/sync-gh.js').replace("const APP_VERSION='0'",`const APP_VERSION='${v}'`)+b2);
fs.writeFileSync(path.join(OUT,'version.json'),JSON.stringify({v})+'\n');
console.log('built',v);
