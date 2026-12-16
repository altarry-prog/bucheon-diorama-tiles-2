// 휴대폰용 미리 그린 장면 찍기(PC 3D 화면을 그대로 찍음)
// node src/render_still.js <url> <out-prefix> <도서관 이름> <장수> <시각> <거리m>
// LOCAL_THREE=경로 를 주면 three.js 를 내려받지 않고 그 폴더에서 읽는다(인터넷 막힌 곳)
const {chromium}=require(process.env.PW||'playwright');const LT=process.env.LOCAL_THREE;(async()=>{const [url,out,lib,nf,hour,dist]=process.argv.slice(2);const N=+nf||1;
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const ctx=await b.newContext({viewport:{width:900,height:1125},deviceScaleFactor:1.2});const p=await ctx.newPage();
await p.addInitScript(()=>{try{localStorage.setItem('dioQual','high');localStorage.setItem('dioHint','1')}catch(e){}});
if(LT){await p.route(/cdnjs.cloudflare.com\/ajax\/libs\/three.js\/r128\/three.min.js/,r=>r.fulfill({path:LT+'/build/three.min.js',contentType:'text/javascript'}));
await p.route(/cdn.jsdelivr.net\/npm\/three@0.128.0\/examples\/js\/(controls|loaders)\/(\w+).js/,r=>{const m=r.request().url().match(/(controls|loaders)\/(\w+).js/);r.fulfill({path:`${LT}/examples/js/${m[1]}/${m[2]}.js`,contentType:'text/javascript'})})}
await p.route(/open-meteo/,r=>r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({current:{weather_code:1,cloud_cover:10,precipitation:0,temperature_2m:5,time:'2026-12-16T12:00'}})}));
await p.route(/qrcode/,r=>r.abort());p.on('pageerror',e=>console.log('PE',e.message));
await p.goto(url);await p.waitForFunction(()=>window.__dio&&__dio.S&&__dio.G.roofs&&__dio.G.roofs.length,null,{timeout:180000});await p.waitForTimeout(5000);
await p.addStyleTag({content:'body>*:not(#gl):not(canvas){visibility:hidden!important} #gl{visibility:visible!important}'});
await p.evaluate(([lib,hour])=>{const b=document.getElementById('intro');if(b)b.remove();__dio.O.autoRotate=false;if(hour)__dio.setHour(+hour);const l=__dio.L.find(x=>x.name.includes(lib)&&x.lng);if(!l)throw new Error('도서관 없음 '+lib);const [x,y]=__dio.P(l.lng,l.lat);__dio.go('상동도서관',true);const t=__dio.O.target,c=__dio.C.position,dx=c.x-t.x,dy=c.y-t.y,dz=c.z-t.z;t.set(x,0,-y);c.set(x+dx,dy,-y+dz);__dio.O.update()},[lib,hour]);
await p.waitForTimeout(4000);
const base=await p.evaluate((D)=>{const t=__dio.O.target,c=__dio.C.position;let dx=c.x-t.x,dy=c.y-t.y,dz=c.z-t.z;if(D){const k=D/Math.hypot(dx,dy,dz);dx*=k;dy*=k;dz*=k}return {tx:t.x,tz:t.z,dx,dy,dz}},+dist||0);
for(let i=0;i<N;i++){const t0=Date.now();
 await p.evaluate(([b,a])=>{const r=Math.hypot(b.dx,b.dz),a0=Math.atan2(b.dx,b.dz)+a;__dio.C.position.set(b.tx+Math.sin(a0)*r,__dio.O.target.y+b.dy,b.tz+Math.cos(a0)*r);__dio.C.lookAt(__dio.O.target);__dio.O.update()},[base,i*2*Math.PI/N]);
 await p.waitForTimeout(2500);
 await p.screenshot({path:`${out}-${String(i).padStart(2,'0')}.jpg`,type:'jpeg',quality:86,timeout:300000,animations:'allow',caret:'initial',scale:'css'});console.log('frame',i,(Date.now()-t0)/1000+'s')}
await b.close()})();
