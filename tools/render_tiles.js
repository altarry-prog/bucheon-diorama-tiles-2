// 부천 전체 그림 지도 조각 찍기(휴대폰용). PC 3D 화면을 정사영(위에서 비스듬히, 원근 없음)으로 덩어리째 찍는다.
// 2026-12-19: 둘레 2 km 인근 시(서울·인천·광명·시흥·김포)까지 넓혀 그림, 이웃 시·구 이름 위치를 meta.nb 에
// 2026-12-16: 사이트에서 항공사진(주요 시설 지붕 사진)을 뺀 판으로 다시 그림
// node src/render_tiles.js <url> <out dir> <방향 도(0·90·180·270)> [덩어리 범위 "시작-끝"]
// 한 덩어리 = 2048px = 조각 4×4(조각 하나 512px = 200m). 결과: <out>/b_<i>_<j>.jpg, <out>/meta.json
const {chromium}=require(process.env.PW||'playwright');const fs=require('fs');const LT=process.env.LOCAL_THREE;
const TILE_M=200,TILE_PX=512,BLK=4,POLAR=50,PAD=2000;
(async()=>{const [url,out,azs,range]=process.argv.slice(2);const az=+azs;fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const W=TILE_PX*BLK;const p=await (await b.newContext({viewport:{width:W,height:W},deviceScaleFactor:1})).newPage();
await p.addInitScript(()=>{try{localStorage.setItem('dioQual','high');localStorage.setItem('dioHint','1')}catch(e){}});
if(LT){await p.route(/cdnjs.cloudflare.com\/ajax\/libs\/three.js\/r128\/three.min.js/,r=>r.fulfill({path:LT+'/build/three.min.js',contentType:'text/javascript'}));
 await p.route(/cdn.jsdelivr.net\/npm\/three@0.128.0\/examples\/js\/(controls|loaders)\/(\w+).js/,r=>{const m=r.request().url().match(/(controls|loaders)\/(\w+).js/);r.fulfill({path:`${LT}/examples/js/${m[1]}/${m[2]}.js`,contentType:'text/javascript'})})}
await p.route(/open-meteo/,r=>r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({current:{weather_code:1,cloud_cover:10,precipitation:0,temperature_2m:5,time:'2026-12-16T12:00'}})}));
await p.route(/qrcode/,r=>r.abort());p.on('pageerror',e=>console.log('PE',e.message));
await p.goto(url+(url.includes('?')?'&':'?')+'tiles');
await p.waitForFunction(()=>window.__dio&&__dio.S&&__dio.G.roofs&&__dio.G.roofs.length,null,{timeout:300000});await p.waitForTimeout(6000);
// 인근 시(outer.json)는 도시 다 그린 뒤 따로 지어진다 → 기다림(최대 2분)
await p.waitForFunction(()=>__dio.G.outer,null,{timeout:120000}).catch(()=>console.log('인근 시 없음'));await p.waitForTimeout(2000);
await p.addStyleTag({content:'body>*:not(#gl):not(canvas){visibility:hidden!important} #gl{visibility:visible!important}'});
// 방향 벡터와 시 경계를 화면 좌표로
const meta=await p.evaluate(([az,POLAR,TILE_M,BLK,PAD])=>{const b=document.getElementById('intro');if(b)b.remove();__dio.O.autoRotate=false;__dio.O.enabled=false;__dio.setHour(11);
 const a=az*Math.PI/180,pl=POLAR*Math.PI/180,fg=[Math.sin(a),0,-Math.cos(a)],R=[Math.cos(a),0,Math.sin(a)],U=[fg[0]*Math.cos(pl),Math.sin(pl),fg[2]*Math.cos(pl)],F=[fg[0]*Math.sin(pl),-Math.cos(pl),fg[2]*Math.sin(pl)];
 const bb=[[126.74158,37.45835],[126.83351,37.45835],[126.83351,37.55413],[126.74158,37.55413]].map(([lo,la])=>{const [x,y]=__dio.P(lo,la);return [x,0,-y]});
 const dot=(q,v)=>q[0]*v[0]+q[1]*v[1]+q[2]*v[2];const xs=bb.map(q=>dot(q,R)),ys=bb.map(q=>dot(q,U));const W=TILE_M*BLK,m=PAD;
 const minX=Math.min(...xs)-m,maxX=Math.max(...xs)+m,minY=Math.min(...ys)-m,maxY=Math.max(...ys)+m+300;
 const nx=Math.ceil((maxX-minX)/W),ny=Math.ceil((maxY-minY)/W);
 // 도서관 위치(조각 지도 픽셀)
 const libs=__dio.L.filter(l=>l.lng).map(l=>{const [x,y]=__dio.P(l.lng,l.lat),q=[x,0,-y];return {id:l.id,name:l.name,kind:l.kind,px:(dot(q,R)-minX)/TILE_M*512,py:(maxY-dot(q,U))/TILE_M*512}});
 const nb=((__dio.G.outerData||{}).nb||[]).map(([name,x,y])=>{const q=[x,0,-y];return {name,px:(dot(q,R)-minX)/TILE_M*512,py:(maxY-dot(q,U))/TILE_M*512}}).filter(q=>q.px>0&&q.py>0&&q.px<(maxX-minX)/TILE_M*512&&q.py<(maxY-minY)/TILE_M*512);
 return {az,polar:POLAR,tileM:TILE_M,tilePx:512,blk:BLK,R,U,F,fg,minX,maxX,minY,maxY,nx,ny,libs,nb}},[az,POLAR,TILE_M,BLK,PAD]);
fs.writeFileSync(out+'/meta.json',JSON.stringify(meta));console.log('blocks',meta.nx,'x',meta.ny);
const all=[];for(let j=0;j<meta.ny;j++)for(let i=0;i<meta.nx;i++)all.push([i,j]);
let [s0,s1]=(range||'0-99999').split('-').map(Number);const todo=all.slice(s0,s1);
for(const pass of [0,1])for(const [i,j] of todo){const f=`${out}/b_${i}_${j}.jpg`;if(fs.existsSync(f))continue;const t0=Date.now();
 await p.evaluate(h=>{if(__dio.setHour)__dio.setHour(h)},+(process.env.HOUR||11));await p.waitForTimeout(1500);const vis=await p.evaluate(([m,i,j])=>{const W=m.tileM*m.blk,cx=m.minX+(i+.5)*W,cy=m.maxY-(j+.5)*W,cp=Math.cos(m.polar*Math.PI/180);
  const T=[cx*m.R[0]+cy/cp*m.fg[0],0,cx*m.R[2]+cy/cp*m.fg[2]];
  // 덩어리 안에 시 땅이 있는지(없으면 건너뜀): 네 모서리 중 하나라도 경계 상자 안
  window.__tileCam=[-W/2,W/2,W/2,-W/2,10,30000];const C=__dio.C,O=__dio.O;O.target.set(...T);C.up.set(0,1,0);C.position.set(T[0]-m.F[0]*12000,T[1]-m.F[1]*12000,T[2]-m.F[2]*12000);C.lookAt(O.target);C.updateMatrixWorld();return true},[meta,i,j]);
 await p.waitForTimeout(2500);
 try{await p.screenshot({path:f,type:'jpeg',quality:92,timeout:600000,animations:'allow',caret:'initial'});console.log('block',i,j,(Date.now()-t0)/1000+'s')}catch(e){console.log('skip',i,j,pass,e.message.slice(0,80))}}
await b.close()})();
