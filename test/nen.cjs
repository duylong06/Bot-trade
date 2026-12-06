// Bài kiểm của bản nến vẽ tay: danh sách top, mở gập, hai khung canvas, bảng Stoch
// ba khung, kháng cự hỗ trợ H1/H4, đổi H1↔H4, đổi qua lại nhiều đồng giá lệch nhau
// trời vực, và nến rác của sàn.
//
// Cách đo duy nhất đáng tin: ĐẾM ĐIỂM ẢNH SÁNG trên canvas. Mọi phép kiểm gián tiếp
// đều có thể nói "ổn" trong khi màn hình trống trơn.
const { chromium } = require('playwright');

const PX = { BTC: 59000, ETH: 1650, SOL: 71.2, PEPE: 0.0000042, FLAT: 12.5, RAC: 100 };
const B = Object.keys(PX);

// Chuỗi nến thường
function thuong(base, bar) {
  const step = bar === '15m' ? 9e5 : bar === '4H' ? 144e5 : 36e5;
  const now = Math.floor(Date.now() / step) * step, rows = [];
  let r = base.length * 7919 + step, p = PX[base];
  const rnd = () => { r = (r * 1103515245 + 12345) & 0x7fffffff; return r / 0x7fffffff; };
  for (let i = 299; i >= 0; i--) {
    const o = p, c = Math.max(p * .5, p * (1 + Math.sin(i / 13) * .006 + (rnd() - .5) * .012));
    rows.push([String(now - i * step), String(o), String(Math.max(o, c) * 1.003),
      String(Math.min(o, c) * .997), String(c), '1000', '0', '0', i === 0 ? '0' : '1']);
    p = c;
  }
  return rows.reverse();
}

// Đỉnh và đáy BẰNG PHẲNG: nhiều cặp nến cạnh nhau cao bằng đúng nhau. Bản swings()
// cũ trả về 0 đỉnh 0 đáy trên bộ này, nên kháng cự hỗ trợ rỗng trơn.
function phang(bar) {
  const step = bar === '15m' ? 9e5 : bar === '4H' ? 144e5 : 36e5;
  const now = Math.floor(Date.now() / step) * step, rows = [];
  const TR = 13.0, DU = 12.0;              // trần và sàn chạm nhiều lần
  for (let i = 299; i >= 0; i--) {
    const pha = Math.floor(i / 12) % 2;     // 12 nến bò lên trần, 12 nến về sàn
    const o = pha ? TR - .2 : DU + .2, c = pha ? TR - .05 : DU + .05;
    const h = pha ? TR : c + .03, l = pha ? o - .03 : DU;   // chạm đúng TR / DU
    rows.push([String(now - i * step), String(o), String(h), String(l), String(c),
      '900', '0', '0', i === 0 ? '0' : '1']);
  }
  return rows.reverse();
}

// Nến rác thật hay gặp: ô trống, chữ, giá 0, giá âm, râu vọt 300 lần.
function rac(bar) {
  const rows = thuong('RAC', bar);
  rows[5][4] = '0';            // đóng cửa bằng 0
  rows[11][1] = '-3';          // mở cửa âm
  rows[23][2] = String(PX.RAC * 300);   // râu trên vọt 300 lần
  rows[37][3] = String(PX.RAC / 400);   // râu dưới thủng 400 lần
  rows[48][4] = 'x';           // chữ
  rows[60][3] = '';            // ô trống
  return rows;
}

const mk = (base, bar) => base === 'FLAT' ? phang(bar) : base === 'RAC' ? rac(bar) : thuong(base, bar);

// Đếm điểm sáng trên một canvas trong tấm đang mở
const sang = (page, cls) => page.evaluate(c => {
  const cv = document.querySelector(`.tp-d:not([hidden]) ${c}`);
  if (!cv) return { co: false, n: 0 };
  const g = cv.getContext('2d');
  const d = g.getImageData(0, 0, cv.width, cv.height).data;
  let n = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 120) n++;
  return { co: true, n, w: cv.width, h: cv.height };
}, cls);

(async () => {
  let hong = 0;
  const say = (ok, m) => { console.log((ok ? '  OK   ' : '  SAI  ') + m); if (!ok) hong++; };

  const b = await chromium.launch();
  const page = await b.newPage({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  page.on('pageerror', e => { console.log('  [LỖI JS]', e.message); hong++; });
  page.on('console', m => { if (m.type() === 'error') { console.log('  [console]', m.text().slice(0, 160)); hong++; } });

  await page.route('**www.okx.com/**', async r => {
    const u = new URL(r.request().url());
    let data = [];
    if (u.pathname.endsWith('/market/tickers'))
      data = B.map((x, i) => ({
        instId: `${x}-USDT-SWAP`, last: String(PX[x] * (1 + Math.random() * .002)),
        open24h: String(PX[x] * .98), volCcy24h: String(1e7 / (i + 1))
      }));
    else if (u.pathname.endsWith('/public/instruments'))
      data = B.map(x => ({ instId: `${x}-USDT-SWAP`, state: 'live', instCategory: '1' }));
    else if (u.pathname.endsWith('/market/candles')) {
      await new Promise(z => setTimeout(z, 120));
      data = mk((u.searchParams.get('instId') || 'BTC-X').split('-')[0], u.searchParams.get('bar') || '1H');
    }
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ code: '0', data }) });
  });

  await page.goto('http://127.0.0.1:8799/index.html', { waitUntil: 'networkidle' });

  console.log('1. Danh sách');
  say(await page.locator('#tpGo').count() === 1, 'có nút Tải danh sách');
  say(await page.locator('nav').count() === 0, 'không còn thanh tab nào');
  await page.locator('#tpGo').tap();
  await page.waitForTimeout(1200);
  const n = await page.locator('.tp-r').count();
  say(n === B.length, `${n} dòng coin`);
  const p1 = await page.locator('.tp-r .pz').first().textContent();
  say(p1 !== '—', `giá hiện lên: ${p1}`);
  await page.waitForTimeout(4600);
  say(p1 !== await page.locator('.tp-r .pz').first().textContent(), 'giá chạy liên tục mỗi 4 giây');

  console.log('2. Mở gập một đồng');
  await page.locator('.tp-r').nth(2).tap();        // SOL
  await page.waitForTimeout(1800);
  say(await page.locator('.tp-d:not([hidden])').count() === 1, 'tấm chi tiết mở ra');
  let g = await sang(page, '.cv-gia'), s = await sang(page, '.cv-st');
  say(g.co && g.n > 2000, `khung nến có ${g.n} điểm sáng (${g.w}×${g.h})`);
  say(s.co && s.n > 400, `khung Stoch có ${s.n} điểm sáng (${s.w}×${s.h})`);
  const khung = await page.locator('.tp-d:not([hidden]) .tp-tb tbody tr td:first-child').allTextContents();
  say(khung.join(',') === 'M15,1H,4H', `bảng Stoch ba khung: ${khung.join(' · ')}`);
  const hint = await page.locator('.tp-d:not([hidden]) .hint').innerText();
  say(/32·13·5/.test(hint) && /10·5·5/.test(hint), 'chú thích có cả hai bộ Stoch');

  console.log('3. Đổi khung H1 ↔ H4');
  await page.selectOption('#tpTf', '4H');
  await page.waitForTimeout(1600);
  g = await sang(page, '.cv-gia');
  say(g.co && g.n > 2000, `H4 vẽ lại: ${g.n} điểm sáng`);
  const nhan = await page.evaluate(() => {
    const cv = document.querySelector('.tp-d:not([hidden]) .cv-gia');
    return cv ? cv.width : 0;
  });
  say(nhan > 0, 'canvas vẫn đúng kích thước sau khi đổi khung');
  await page.selectOption('#tpTf', '1H');
  await page.waitForTimeout(1500);

  console.log('4. Kháng cự hỗ trợ — đỉnh đáy bằng phẳng');
  await page.locator('.tp-r').nth(2).tap();        // gập SOL lại
  await page.waitForTimeout(300);
  await page.locator(`.tp-r[data-id="FLAT-USDT-SWAP"]`).tap();
  await page.waitForTimeout(1800);
  const lv1 = await page.locator('.tp-d:not([hidden]) .lv1 .tp-lv').count();
  const lv4 = await page.locator('.tp-d:not([hidden]) .lv4 .tp-lv').count();
  say(lv1 >= 2, `H1 có ${lv1} dòng mức giá (0 là swings lại hỏng)`);
  say(lv4 >= 2, `H4 có ${lv4} dòng mức giá`);
  const tren = await page.locator('.tp-d:not([hidden]) .lv1').innerText();
  say(/Kháng cự|Hỗ trợ/.test(tren), 'ghi rõ kháng cự hay hỗ trợ');

  console.log('5. Đổi qua lại đồng giá lệch trời vực');
  const doi = ['BTC', 'PEPE', 'BTC', 'ETH', 'PEPE'];
  let xau = 0;
  for (const x of doi) {
    const cu = await page.locator('.tp-d:not([hidden])').count();
    if (cu) { await page.locator('.tp-r.open').tap(); await page.waitForTimeout(250); }
    await page.locator(`.tp-r[data-id="${x}-USDT-SWAP"]`).tap();
    await page.waitForTimeout(1500);
    const q = await sang(page, '.cv-gia');
    const ok = q.co && q.n > 2000;
    console.log(`     ${x}: ${q.n} điểm sáng ${ok ? '' : '← BẸP'}`);
    if (!ok) xau++;
  }
  say(xau === 0, `${doi.length} lượt đổi đồng, ${xau} lượt bẹp biểu đồ`);

  console.log('6. Nến rác của sàn');
  await page.locator('.tp-r.open').tap(); await page.waitForTimeout(250);
  await page.locator(`.tp-r[data-id="RAC-USDT-SWAP"]`).tap();
  await page.waitForTimeout(1800);
  const r = await sang(page, '.cv-gia');
  const loi = await page.locator('.tp-d:not([hidden]) .note').count();
  if (r.co) say(r.n > 2000, `vẫn vẽ được dù có nến rác: ${r.n} điểm sáng`);
  else say(loi > 0, 'nến hỏng quá nhiều thì báo lỗi rõ thay vì vẽ bừa');

  console.log('7. Không còn phần thông báo và kẻ đường');
  for (const [sel, ten] of [['#cvDraw', 'Kẻ đường'], ['#sheet', 'tấm lưu mốc'],
    ['#cv', 'màn biểu đồ toàn trang'], ['script[src*="lightweight"]', 'thư viện Lightweight Charts']]) {
    say(await page.locator(sel).count() === 0, `đã bỏ ${ten}`);
  }
  const xin = [];
  page.on('request', q => { const u = q.url(); if (/ntfy|raw\.github|api\.github/.test(u)) xin.push(u); });
  await page.waitForTimeout(3000);
  say(xin.length === 0, `không gọi ntfy hay github (${xin.length} lượt)`);

  await page.screenshot({ path: 'nen.png', fullPage: false });
  await b.close();
  console.log(hong ? `\n${hong} chỗ sai.` : '\nSạch.');
  process.exit(hong ? 1 : 0);
})();
