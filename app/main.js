// app/main.js — danh sách top đồng OKX và màn biểu đồ.
// Chỉ để xem: không thông báo, không kẻ đường, không mốc.

import { topCoins, tickers, fmtPrice, fmtUsd, decimalsOf, dropCandleCache, candles } from './okx.js?v=202612051904';
import { ChartView, TFS, tfMs } from './chart.js?v=202612051904';
import { stochTxt, stoch, keyLevels } from './ta.js?v=202612051904';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ================= danh sách coin ================= */
const TOP = {
  rows: [], px: new Map(), tm: null, n: 70,

  vao() { if (this.rows.length) this.nhip(); this.tm = this.tm || setInterval(() => this.nhip(), 4000); },

  async tai() {
    const go = $('#tpGo'); go.disabled = true; $('#tpStat').textContent = 'Đang tải…';
    try {
      this.rows = await topCoins(this.n);
      $('#tpList').innerHTML = this.rows.map((r, i) => `
        <div class="tp-r" data-id="${esc(r.id)}">
          <span class="no">${i + 1}</span>
          <span class="sy">${esc(r.base)}<span class="vo">${fmtUsd(r.vol)}</span></span>
          <span class="pz" data-px="${esc(r.id)}">${fmtPrice(r.last, decimalsOf(r.tickSz, r.last))}</span>
          <span class="ch" data-ch="${esc(r.id)}"></span>
        </div>`).join('');
      $('#tpList').querySelectorAll('.tp-r').forEach(el => el.onclick = () => CV.mo(el.dataset.id));
      this.rows.forEach(r => this.px.set(r.id, r.last));
      this.ve();
      $('#tpStat').textContent = `${this.rows.length} đồng, giá chạy mỗi 4 giây.`;
      this.vao();
    } catch (e) {
      $('#tpStat').innerHTML = `<span class="err">Không tải được: ${esc(e.message)}</span>`;
    }
    go.disabled = false;
  },

  async nhip() {
    try {
      const t = await tickers();
      for (const r of this.rows) {
        const x = t.get(r.id); if (!x) continue;
        const old = this.px.get(r.id);
        r.last = x.last; r.open24h = x.open24h;
        this.px.set(r.id, x.last);
        const el = document.querySelector(`[data-px="${CSS.escape(r.id)}"]`);
        if (el && old != null && x.last !== old) {
          el.classList.remove('fu', 'fd'); void el.offsetWidth;
          el.classList.add(x.last > old ? 'fu' : 'fd');
        }
      }
      this.ve();
      if (CV.sym) { const x = t.get(CV.sym); if (x) CV.gia(x.last, x.open24h, CV.sym); CV.canNenMoi(); }
    } catch (e) {}
  },

  ve() {
    for (const r of this.rows) {
      const p = document.querySelector(`[data-px="${CSS.escape(r.id)}"]`);
      const c = document.querySelector(`[data-ch="${CSS.escape(r.id)}"]`);
      if (p) p.textContent = fmtPrice(r.last, decimalsOf(r.tickSz, r.last));
      if (c && r.open24h) {
        const d = (r.last - r.open24h) / r.open24h * 100;
        c.textContent = (d >= 0 ? '+' : '') + d.toFixed(2) + '%';
        c.className = 'ch ' + (d >= 0 ? 'tp-up' : 'tp-dn');
      }
    }
  },
};
$('#tpGo').onclick = () => TOP.tai();
$('#tpN').onclick = () => {
  TOP.n = TOP.n === 70 ? 150 : 70;
  $('#tpN').textContent = TOP.n + ' đồng';
  if (TOP.rows.length) TOP.tai();
};

/* ================= màn biểu đồ ================= */
const CV = {
  view: null, sym: null, base: '', tf: '1H', tick: 0, dangNap: false,

  async mo(id) {
    this.sym = id; this.base = id.split('-')[0];
    const r = TOP.rows.find(x => x.id === id);
    this.tick = r ? r.tickSz : 0;
    $('#cvTtl').textContent = this.base + ' · vĩnh cửu';
    $('#cv').classList.add('on');
    document.body.style.overflow = 'hidden';
    this.thanh();
    if (!this.view) {
      this.view = new ChartView($('#chart'), {
        on: { hover: b => this.leg(b), daChua: () => { $('#cvLeg').dataset.chua = '1'; } },
      });
      window.__cv = this.view;            // để soi từ console khi cần
    }
    $('#cvErr').hidden = true;
    this.dangNap = true;
    try {
      const xong = await this.view.load(id, this.tf, this.tick);
      if (!xong || this.sym !== id) return;            // đã bấm sang đồng khác, bỏ lượt này
      this.view.layout();                              // đo lại khung, phòng khi vừa mở nó còn bằng 0
      this.view.fit();
      this.leg(null);
      this.tuKiem();
    } catch (e) {
      this.loi(`Không tải được nến ${this.base} khung ${this.tf}.\n${e.message}\n\nThường là OKX chặn tạm vì gọi quá dày. Chờ vài giây rồi thử lại.`);
    } finally { this.dangNap = false; }
    if (r) this.gia(r.last, r.open24h, id);
    TOP.vao();
  },

  dong() {
    $('#phan').classList.remove('on');
    $('#cv').classList.remove('on');
    document.body.style.overflow = '';
    this.sym = null;
  },

  thanh() {
    const el = $('#cvTf');
    const s = this.view ? this.view.show : { levels: true, ema: true };
    el.innerHTML = TFS.map(t => `<button data-tf="${t.id}" aria-pressed="${t.id === this.tf}">${t.label}</button>`).join('')
      + `<span class="sp"></span>`
      + `<button data-act="fit" class="hot">Về nến</button>`
      + `<button data-act="phan">Phân tích</button>`
      + `<span class="sp"></span>`
      + `<button data-sw="levels" aria-pressed="${s.levels}">Kháng cự</button>`
      + `<button data-sw="ema" aria-pressed="${s.ema}">EMA200</button>`;
    el.querySelector('[data-act="phan"]').onclick = () => this.phanTich();
    el.querySelector('[data-act="fit"]').onclick = () => { if (this.view) this.view.fit(); };
    el.querySelectorAll('[data-tf]').forEach(b => b.onclick = async () => {
      this.tf = b.dataset.tf;
      el.querySelectorAll('[data-tf]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      const sym = this.sym, tf = this.tf;
      try {
        const xong = await this.view.load(sym, tf, this.tick);
        if (!xong || sym !== this.sym || tf !== this.tf) return;
        this.view.fit(); this.leg(null); this.tuKiem();
      } catch (e) {}
    });
    el.querySelectorAll('[data-sw]').forEach(b => b.onclick = () => {
      const on = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', String(on));
      this.view.toggle(b.dataset.sw, on);
    });
  },

  /* Sang cây nến kế tiếp thì tải lại chuỗi nến, không thì cây cuối cứ phình mãi.
     Phải chắc biểu đồ đang thật sự đứng ở đồng này: lúc vừa bấm sang đồng khác thì v.bars
     vẫn là nến của đồng cũ, tải chen vào đây là đè mất biểu đồ vừa mở. */
  async canNenMoi() {
    const v = this.view;
    if (!v || !v.bars || this.dangNap) return;
    if (v.sym !== this.sym || v.tf !== this.tf) return;
    if (Date.now() < v.bars.t.at(-1) + tfMs(this.tf)) return;
    this.dangNap = true;
    const sym = this.sym, tf = this.tf;
    try {
      dropCandleCache();
      const giu = v.chart.timeScale().getVisibleLogicalRange();
      const xong = await v.load(sym, tf, this.tick);
      if (!xong || sym !== this.sym || tf !== this.tf) return;
      if (giu) try { v.chart.timeScale().setVisibleLogicalRange(giu); } catch (e) {}
      if (!v.coNen()) v.fit();
      this.leg(null);
    } catch (e) {} finally { this.dangNap = false; }
  },

  gia(last, open24h, sym) {
    if (sym && sym !== this.sym) return;
    const d = open24h ? (last - open24h) / open24h * 100 : 0;
    $('#cvPx').innerHTML = `<b>${fmtPrice(last, decimalsOf(this.tick, last))}</b>` +
      `<i class="${d >= 0 ? 'tp-up' : 'tp-dn'}">${d >= 0 ? '+' : ''}${d.toFixed(2)}%</i>`;
    // Biểu đồ có thể còn đang vẽ đồng CŨ trong lúc chờ tải đồng mới — đừng ghi giá
    // đồng mới vào nến đồng cũ.
    if (this.view) this.view.tick(last, this.sym);
  },

  leg(b) {
    const v = this.view; if (!v || !v.bars) return;
    const k = b || { o: v.bars.o.at(-1), h: v.bars.h.at(-1), l: v.bars.l.at(-1), c: v.bars.c.at(-1) };
    const s = v.stochNow || {};
    const f = p => fmtPrice(p, v.dec);
    const st = (o, nm, col) => o ? `<span style="color:${col}">${nm} ${o.k == null || !isFinite(o.k) ? '—' : o.k.toFixed(1)}</span>` : '';
    // Dòng cuối là chẩn đoán: bao nhiêu nến, thang giá từ đâu tới đâu, có lọc nến rác không.
    // Biểu đồ mà trông trống thì nhìn dòng này là biết hỏng ở dữ liệu hay ở khung nhìn.
    const bars = v.bars;
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < bars.c.length; i++) { if (bars.l[i] < lo) lo = bars.l[i]; if (bars.h[i] > hi) hi = bars.h[i]; }
    const rac = (bars.bo || 0) + (bars.cat || 0);
    $('#cvLeg').innerHTML =
      `<div><b>${esc(this.base)}</b> · ${esc(this.tf)}</div>` +
      `<div>M ${f(k.o)} C ${f(k.c)} · T ${f(k.h)} Đ ${f(k.l)}</div>` +
      `<div>${st(s.y, 'Stoch 32', '#E8C44A')} &nbsp; ${st(s.r, 'Stoch 10', '#E45A50')}</div>` +
      `<div style="color:#5C6773">${bars.c.length} nến · ${f(lo)}–${f(hi)}${rac ? ' · lọc ' + rac : ''}</div>`;
  },

  /* Vẽ xong thì tự soi lại: biểu đồ có thật sự hiện ra không.
     Đếm điểm ảnh sáng trên canvas — cách duy nhất biết chắc, vì mọi phép kiểm gián tiếp đều
     có thể nói "ổn" trong khi màn hình trống trơn. Rỗng thì tự chữa một lần, vẫn rỗng thì
     hiện bảng chẩn đoán để còn biết hỏng ở đâu. */
  tuKiem(lanHai) {
    setTimeout(() => {
      const v = this.view;
      if (!v || !v.bars || this.sym !== v.sym) return;
      let sang = -1;
      try {
        const c = $('#chart').querySelector('canvas');
        if (c && c.width > 10 && c.height > 10) {
          const d = c.getContext('2d').getImageData(0, 0, c.width, Math.min(400, c.height)).data;
          sang = 0;
          for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 120) sang++;
        }
      } catch (e) { return; }
      if (sang > 400) return;

      if (!lanHai) { v.layout(); v.fit(); this.tuKiem(true); return; }

      const k = v.khung || {}, b = v.bars;
      let lo = Infinity, hi = -Infinity;
      for (let i = 0; i < b.c.length; i++) { if (b.l[i] < lo) lo = b.l[i]; if (b.h[i] > hi) hi = b.h[i]; }
      let r = null; try { r = v.chart.timeScale().getVisibleLogicalRange(); } catch (e) {}
      this.loi(
        `Biểu đồ không vẽ ra được. Chụp màn hình này gửi cho Claude.\n\n` +
        `${this.base} ${this.tf} · ${b.c.length} nến · lọc ${(b.bo || 0) + (b.cat || 0)}\n` +
        `giá ${fmtPrice(lo, v.dec)}–${fmtPrice(hi, v.dec)}\n` +
        `khung ${k.wThat}×${k.hThat}${k.ep ? ' (ép ' + k.w + '×' + k.h + ')' : ''}\n` +
        `màn ${window.innerWidth}×${window.innerHeight} ·${navigator.standalone ? ' app màn hình chính' : ' trình duyệt'}\n` +
        `nhìn ${r ? r.from.toFixed(0) + '…' + r.to.toFixed(0) : '?'} · sáng ${sang}`);
    }, lanHai ? 500 : 350);
  },

  loi(txt) { $('#cvErrTxt').textContent = txt; $('#cvErr').hidden = false; },

  /* Phân tích đa khung: bảng Stoch M15 · H1 · H4, và kháng cự hỗ trợ tách riêng H1 với H4. */
  async phanTich() {
    const sym = this.sym; if (!sym) return;
    $('#phTtl').textContent = this.base + ' — phân tích';
    $('#phBody').innerHTML = '<p class="note" style="margin:0">Đang tải nến ba khung…</p>';
    $('#phan').classList.add('on');
    try {
      const [m15, h1, h4] = await Promise.all([
        candles(sym, '15m', 300), candles(sym, '1H', 300), candles(sym, '4H', 300),
      ]);
      if (this.sym !== sym) return;
      const K = { M15: m15, H1: h1, H4: h4 };
      const f1 = v => Number.isFinite(v) ? v.toFixed(1) : '—';
      const cls = v => !Number.isFinite(v) ? '' : v >= 80 ? 'tp-dn' : v <= 20 ? 'tp-up' : '';

      const hang = Object.entries(K).map(([ten, k]) => {
        const A = stoch(k, 32, 13, 5), B = stoch(k, 10, 5, 5);
        const a = A.k.at(-1), ad = A.d.at(-1), b = B.k.at(-1), bd = B.d.at(-1);
        const ket = !Number.isFinite(a) || !Number.isFinite(b) ? '—'
          : (a >= 80 && b >= 80) ? 'cả hai quá mua'
          : (a <= 20 && b <= 20) ? 'cả hai quá bán'
          : `dài hạn ${stochTxt(a)}, ngắn hạn ${stochTxt(b)}`;
        return `<tr><td>${ten}</td><td class="tp-y">${f1(a)} / ${f1(ad)}</td>` +
               `<td class="tp-rd">${f1(b)} / ${f1(bd)}</td><td class="${cls(b)}">${ket}</td></tr>`;
      }).join('');

      const mucGia = k => {
        const lv = keyLevels(k, 160, .6), gia = k.c.at(-1), dec = this.view.dec;
        const res = lv.filter(x => x.side === 'res').slice(0, 4);
        const sup = lv.filter(x => x.side === 'sup').slice(0, 4);
        const dong = (L, nhan) => `<div class="tp-lv"><span>${nhan} <b class="${L.side === 'res' ? 'tp-dn' : 'tp-up'}">${fmtPrice(L.lvl, dec)}</b> · chạm ${L.n} lần</span><span>${L.dist.toFixed(2)}%</span></div>`;
        return (res.length ? res.slice().reverse().map(L => dong(L, 'Kháng cự')).join('')
                           : '<p class="note" style="margin:0">Không có kháng cự rõ phía trên.</p>')
          + `<div class="tp-lv" style="border-top:1px solid var(--line);border-bottom:0;margin-top:4px;padding-top:7px"><span><b>Giá hiện tại</b></span><span><b>${fmtPrice(gia, dec)}</b></span></div>`
          + (sup.length ? sup.map(L => dong(L, 'Hỗ trợ')).join('')
                        : '<p class="note" style="margin:0">Không có hỗ trợ rõ phía dưới.</p>');
      };

      $('#phBody').innerHTML =
        `<table class="tp-tb"><thead><tr><th>Khung</th><th>Stoch dài hạn</th><th>Stoch ngắn hạn</th><th>Trạng thái</th></tr></thead><tbody>${hang}</tbody></table>` +
        `<p class="note" style="margin:0 0 4px">Vàng là Stoch 32·13·5 dài hạn, đỏ là 10·5·5 ngắn hạn. Số trước là %K, số sau là %D.</p>` +
        `<h3>Kháng cự – hỗ trợ H1</h3>${mucGia(h1)}` +
        `<h3>Kháng cự – hỗ trợ H4</h3>${mucGia(h4)}`;
    } catch (e) {
      $('#phBody').innerHTML = `<p class="note" style="margin:0">Không tải được: ${esc(e.message)}</p>`;
    }
  },
};
$('#cvBack').onclick = () => CV.dong();
$('#cvRetry').onclick = () => { dropCandleCache(); if (CV.sym) CV.mo(CV.sym); };
$('#phDong').onclick = () => $('#phan').classList.remove('on');
$('#phan').onclick = e => { if (e.target.id === 'phan') $('#phan').classList.remove('on'); };

/* iPhone để app chạy nền lâu thì hay xoá trắng canvas để lấy lại bộ nhớ. Quay lại app mà
   biểu đồ đang mở thì vẽ lại từ đầu, và kéo khung nhìn về nếu nó đang lạc ngoài vùng có nến. */
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  const v = CV.view;
  if (!CV.sym || !v || !v.bars) return;
  try { v.setBars(v.bars); if (!v.coNen()) v.fit(); CV.leg(null); } catch (e) {}
});

window.__CV = CV; window.__TOP = TOP;

/* ================= khởi động ================= */
TOP.tai();
