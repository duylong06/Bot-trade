// Bài kiểm chính của bản gọn: danh sách top 70, mở biểu đồ, đổi H1/H4, Stoch, phân tích.
const { chromium } = require('playwright');
const B=['BTC','ETH','SOL','WLD','PUMP'];
const PX={BTC:59000,ETH:1650,SOL:71,WLD:.23,PUMP:.0042};
const TICK={BTC:'0.1',ETH:'0.01',SOL:'0.001',WLD:'0.0001',PUMP:'0.0000001'};
function mk(base,bar){const step=bar==='15m'?9e5:bar==='4H'?144e5:36e5;
const now=Math.floor(Date.now()/step)*step,rows=[];let r=base.length*7919+step,p=PX[base];
const rnd=()=>{r=(r*1103515245+12345)&0x7fffffff;return r/0x7fffffff;};
for(let i=299;i>=0;i--){const o=p,c=Math.max(p*.5,p*(1+Math.sin(i/13)*.006+(rnd()-.5)*.012));
rows.push([String(now-i*step),String(o),String(Math.max(o,c)*1.003),String(Math.min(o,c)*.997),String(c),'1000','0','0',i===0?'0':'1']);p=c;}
return rows.reverse();}
const son = page => page.evaluate(()=>{
  const c=document.querySelector('#chart canvas'),g=c.getContext('2d');
  const d=g.getImageData(0,0,c.width,Math.min(400,c.height)).data;
  let n=0; for(let i=0;i<d.length;i+=4) if(d[i]+d[i+1]+d[i+2]>120)n++;
  const v=window.__cv;
  return {sang:n, sym:v.sym, tf:v.tf, coNen:v.coNen(), muc:v.levels.length,
    loi:!document.querySelector('#cvErr').hidden};
});
(async()=>{
let hong=0; const say=(ok,m)=>{console.log((ok?'  OK   ':'  SAI  ')+m); if(!ok)hong++;};
const b=await chromium.launch();
const page=await b.newPage({viewport:{width:393,height:852},deviceScaleFactor:3,isMobile:true,hasTouch:true});
page.on('pageerror',e=>{console.log('  [LỖI JS]',e.message);hong++;});
page.on('console',m=>{if(m.type()==='error'){console.log('  [console]',m.text().slice(0,160));hong++;}});
await page.route('**www.okx.com/**',async r=>{const u=new URL(r.request().url());let data=[];
 if(u.pathname.endsWith('/market/tickers'))data=B.map((x,i)=>({instId:`${x}-USDT-SWAP`,last:String(PX[x]*(1+Math.random()*.001)),open24h:String(PX[x]*.98),volCcy24h:String(1e7/(i+1))}));
 else if(u.pathname.endsWith('/public/instruments'))data=B.map(x=>({instId:`${x}-USDT-SWAP`,state:'live',instCategory:'1',tickSz:TICK[x]}));
 else if(u.pathname.endsWith('/market/candles')){await new Promise(z=>setTimeout(z,150));
  data=mk((u.searchParams.get('instId')||'BTC-X').split('-')[0],u.searchParams.get('bar')||'1H');}
 r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({code:'0',data})});});
await page.goto('http://127.0.0.1:8799/index.html',{waitUntil:'networkidle'});
await page.waitForTimeout(1500);

console.log('1. Danh sách');
say(await page.locator('.tp-r').count()===5,`${await page.locator('.tp-r').count()} dòng coin`);
const p1=await page.locator('[data-px]').first().textContent();
await page.waitForTimeout(4500);
say(p1!==await page.locator('[data-px]').first().textContent(),'giá chạy liên tục');
say(await page.locator('nav').count()===0,'không còn thanh tab nào');
say(await page.locator('#tpGo').count()===1,'có nút tải lại danh sách');

console.log('2. Mở biểu đồ');
await page.locator('.tp-r').nth(2).tap(); await page.waitForTimeout(2200);
let s=await son(page);
say(s.sang>2000 && s.coNen,`biểu đồ hiện: ${s.sang} điểm sáng`);
say(s.sym==='SOL-USDT-SWAP','đúng đồng SOL');
say(s.muc>0,`có ${s.muc} mức kháng cự hỗ trợ vẽ trên chart`);
const leg=await page.locator('#cvLeg').innerText();
say(/Stoch 32/.test(leg)&&/Stoch 10/.test(leg),'chú thích có cả hai Stoch: '+leg.replace(/\n/g,' | ').slice(0,80));
const cv=await page.locator('#chart canvas').count();
say(cv>=2,`${cv} lớp canvas (khung nến + khung Stoch)`);

console.log('3. Chỉ có H1 và H4');
const tf=await page.locator('#cvTf [data-tf]').allTextContents();
say(tf.join(',')==='1H,4H',`nút khung: ${tf.join(' · ')}`);
await page.locator('[data-tf="4H"]').tap(); await page.waitForTimeout(1800);
s=await son(page);
say(s.tf==='4H' && s.sang>2000,`đổi sang 4H vẫn vẽ: ${s.sang} điểm sáng`);
say((await page.locator('#cvLeg').innerText()).includes('4H'),'chú thích đổi theo');
await page.locator('[data-tf="1H"]').tap(); await page.waitForTimeout(1600);

console.log('4. Không còn phần thông báo');
for(const [sel,ten] of [['#cvDraw','Kẻ đường'],['#sheet','tấm lưu mốc'],['[data-act="phan"]','Phân tích']]){
  const co=await page.locator(sel).count();
  if(ten==='Phân tích') say(co===1,'vẫn còn nút Phân tích');
  else say(co===0,`đã bỏ ${ten}`);
}
const xin=[]; page.on('request',r=>{const u=r.url(); if(/ntfy|raw\.github|api\.github/.test(u)) xin.push(u);});
await page.waitForTimeout(3000);
say(xin.length===0,`không gọi ntfy hay github nữa (${xin.length} lượt)`);

console.log('5. Phân tích đa khung');
await page.locator('[data-act="phan"]').tap(); await page.waitForTimeout(2500);
say(await page.locator('#phan.on').count()===1,'tấm phân tích mở');
const khung=await page.locator('#phBody .tp-tb tbody tr td:first-child').allTextContents();
say(khung.join(',')==='M15,H1,H4',`bảng Stoch: ${khung.join(' · ')}`);
say(await page.locator('#phBody .tp-lv').count()>=4,`${await page.locator('#phBody .tp-lv').count()} dòng kháng cự hỗ trợ`);
await page.locator('#phDong').tap(); await page.waitForTimeout(400);
say(await page.locator('#phan.on').count()===0,'đóng được');

console.log('6. Đổi qua lại nhiều đồng');
for(const [i,ten] of [[0,'BTC'],[4,'PUMP'],[3,'WLD'],[1,'ETH'],[0,'BTC']]){
  await page.locator('#cvBack').tap(); await page.waitForTimeout(400);
  await page.locator('.tp-r').nth(i).tap(); await page.waitForTimeout(2000);
  s=await son(page);
  say(s.sang>2000 && s.coNen && !s.loi, `${ten}: ${s.sang} điểm sáng`);
}
await page.screenshot({path:'co.png'});
console.log(hong?`\n==> ${hong} chỗ sai`:'\n==> Tất cả đạt');
await b.close(); process.exit(hong?1:0);})();
