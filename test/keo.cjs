// Kiểm trang mổ xẻ kèo: vẽ được nến, đo được mức, không lỗi JS.
// Dữ liệu giả dựng theo đúng hình dạng thật của BTC tháng 12: sập về 41.541,
// hồi lên quá 50.600, rồi rơi lại vùng 46.500.
const { chromium } = require('playwright');

function nen() {
  const step = 144e5;                       // 4 giờ
  const now = Math.floor(Date.now() / step) * step;
  const moc = [                             // [tỉ lệ quãng đường, giá]
    [0, 58000], [.18, 52000], [.30, 41541], [.42, 47000],
    [.55, 45500], [.72, 50650], [.84, 47465], [1, 46530]
  ];
  const N = 200, rows = [];
  let r = 20261211;
  const rnd = () => { r = (r * 1103515245 + 12345) & 0x7fffffff; return r / 0x7fffffff; };
  for (let i = 0; i < N; i++) {
    const u = i / (N - 1);
    let a = moc[0], b = moc[moc.length - 1];
    for (let j = 0; j < moc.length - 1; j++) if (u >= moc[j][0] && u <= moc[j + 1][0]) { a = moc[j]; b = moc[j + 1]; }
    const t = (u - a[0]) / ((b[0] - a[0]) || 1);
    const mid = a[1] + (b[1] - a[1]) * t;
    const o = mid * (1 + (rnd() - .5) * .004), c = mid * (1 + (rnd() - .5) * .004);
    const h = Math.max(o, c) * (1 + rnd() * .004), l = Math.min(o, c) * (1 - rnd() * .004);
    rows.push([String(now - (N - 1 - i) * step), String(o), String(h), String(l), String(c),
      String(800 + rnd() * 900), '0', '0', i === N - 1 ? '0' : '1']);
  }
  return rows.reverse();                    // OKX trả mới nhất trước
}

(async () => {
  let hong = 0;
  const say = (ok, m) => { console.log((ok ? '  OK   ' : '  SAI  ') + m); if (!ok) hong++; };

  const b = await chromium.launch();
  const page = await b.newPage({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  page.on('pageerror', e => { console.log('  [LỖI JS]', e.message); hong++; });
  page.on('console', m => { if (m.type() === 'error') { console.log('  [console]', m.text().slice(0, 160)); hong++; } });

  await page.route('**www.okx.com/**', r =>
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ code: '0', data: nen() }) }));

  await page.goto('http://127.0.0.1:8799/keo.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);

  const sang = async sel => page.evaluate(s => {
    const cv = document.querySelector(s); if (!cv) return { co: false, n: 0 };
    const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
    let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 120) n++;
    return { co: true, n, w: cv.width, h: cv.height };
  }, sel);

  console.log('1. Vẽ');
  const g = await sang('#gia'), s = await sang('#st');
  say(g.co && g.n > 3000, `khung nến ${g.n} điểm sáng (${g.w}×${g.h})`);
  say(s.co && s.n > 400, `khung Stoch ${s.n} điểm sáng`);
  say(!(await page.locator('.err').count()), 'không có bảng báo lỗi');

  console.log('2. Số liệu điền vào');
  const sub = await page.locator('#sub').innerText();
  say(/BTC [\d.]+/.test(sub), `tiêu đề phụ: ${sub.slice(0, 60)}`);
  const ghi = await page.locator('#ghi').innerText();
  say(/ký quỹ/.test(ghi) && /%/.test(ghi), `dòng ghi chú dài ${ghi.length} ký tự`);
  say(!/—/.test(await page.locator('#e200gap').innerText()), 'ô lệch EMA200 có số');

  console.log('3. Bảng đo');
  const hang = await page.locator('#dobang tbody tr').count();
  say(hang === 3, `${hang} hàng mức`);
  const bang = await page.locator('#dobang tbody').innerText();
  say(!/Đang đo/.test(bang), 'đã thay chỗ "Đang đo…"');
  say((bang.match(/lệch/g) || []).length === 6, 'mỗi mức có hai phép đo lệch');
  console.log('     ' + bang.replace(/\n+/g, ' | '));
  const fibmo = await page.locator('#fibmo').innerText();
  say(/đỉnh/.test(fibmo) && /đáy/.test(fibmo), 'có ghi chú gốc đo Fib');
  console.log('     ' + fibmo.slice(0, 150));

  console.log('4. Trang không tràn ngang');
  const tran = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  say(tran <= 1, `tràn ${tran}px`);

  await page.screenshot({ path: 'keo.png', fullPage: true });
  await b.close();
  console.log(hong ? `\n${hong} chỗ sai.` : '\nSạch.');
  process.exit(hong ? 1 : 0);
})();
