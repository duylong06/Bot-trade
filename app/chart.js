// app/chart.js — biểu đồ nến kiểu TradingView, chỉ để XEM.
//
// Dùng chính thư viện mã nguồn mở của TradingView (Lightweight Charts v5, để trong vendor/),
// nên kéo ngang và phóng to thu nhỏ giống hệt bên đó.
//
// Bố cục: khung trên là nến + EMA200 + volume + mức kháng cự hỗ trợ, khung dưới là hai đường
// Stoch — 32·13·5 vàng dài hạn và 10·5·5 đỏ ngắn hạn, đúng bộ đang dùng.

import { candles, decimalsOf, fmtPrice } from './okx.js?v=202612051904';
import { ema, stoch, keyLevels } from './ta.js?v=202612051904';

const L = () => window.LightweightCharts;

/* Thư viện hiển thị giờ như UTC. Cộng sẵn lệch múi giờ để đọc ra giờ Việt Nam. */
const TZ = -new Date().getTimezoneOffset() * 60;
export const toSec = ms => Math.floor(ms / 1000) + TZ;
export const toMs = sec => (sec - TZ) * 1000;

export const C = {
  up: '#2FBE8C', dn: '#E45A50', ema: '#E5A03C',
  stY: '#E8C44A', stR: '#E45A50',
  grid: 'rgba(255,255,255,.045)', line: '#26313C', text: '#8B96A3',
};

export const TFS = [
  { id: '1H', label: '1H', ms: 36e5 },
  { id: '4H', label: '4H', ms: 144e5 },
];
export const tfMs = id => (TFS.find(t => t.id === id) || TFS[0]).ms;

/* ---------------------------------------------------------------- *
 * Lớp vẽ phủ lên nến: các mức kháng cự / hỗ trợ.
 * Là "series primitive" của thư viện nên tự vẽ lại mỗi khi kéo hay phóng.
 * ---------------------------------------------------------------- */
class Overlay {
  constructor(view) { this.v = view; }
  attached({ chart, series, requestUpdate }) { this.chart = chart; this.series = series; this.req = requestUpdate; }
  detached() { this.chart = null; }
  update() { if (this.req) this.req(); }
  updateAllViews() {}
  paneViews() { return [{ zOrder: () => 'top', renderer: () => ({ draw: t => this.draw(t) }) }]; }

  draw(target) {
    const v = this.v;
    if (!this.chart || !this.series || !v.bars || !v.show.levels || !v.levels) return;
    target.useBitmapCoordinateSpace(sc => {
      const ctx = sc.context, hr = sc.horizontalPixelRatio, vr = sc.verticalPixelRatio;
      const W = sc.bitmapSize.width;
      ctx.setLineDash([5 * hr, 4 * hr]);
      ctx.lineWidth = Math.max(1, vr);
      ctx.font = `600 ${Math.round(10.5 * vr)}px -apple-system,BlinkMacSystemFont,sans-serif`;
      ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
      for (const lv of v.levels) {
        const y = this.series.priceToCoordinate(lv.lvl);
        if (y == null) continue;
        const yy = y * vr;
        ctx.strokeStyle = lv.side === 'res' ? 'rgba(228,90,80,.5)' : 'rgba(47,190,140,.5)';
        ctx.beginPath(); ctx.moveTo(0, Math.round(yy) + .5); ctx.lineTo(W, Math.round(yy) + .5); ctx.stroke();
        const txt = v.fmt(lv.lvl);
        const w = ctx.measureText(txt).width;
        ctx.fillStyle = 'rgba(14,19,24,.78)';
        ctx.fillRect(W - w - 10 * hr, yy - 15 * vr, w + 10 * hr, 14 * vr);
        ctx.fillStyle = lv.side === 'res' ? '#F0938C' : '#63D6AC';
        ctx.fillText(txt, W - 6 * hr, yy - 3 * vr);
      }
      ctx.setLineDash([]);
    });
  }
}

/* ---------------------------------------------------------------- *
 * Biểu đồ
 * ---------------------------------------------------------------- */
export class ChartView {
  constructor(el, opts = {}) {
    this.el = el;
    this.sym = null; this.tf = '1H'; this.dec = 2;
    this.bars = null; this.step = tfMs('1H');
    this.levels = [];
    this.show = { levels: true, ema: true };
    this.on = opts.on || {};
    this.build();
  }

  fmt(p) { return fmtPrice(p, this.dec); }

  build() {
    const Lib = L();
    const chart = this.chart = Lib.createChart(this.el, {
      // KHÔNG dùng autoSize. Nó đo khung qua ResizeObserver, chạy lệch nhịp với lúc mình mở
      // màn biểu đồ; trên iPhone ở chế độ app màn hình chính, khung lúc đó có khi còn bằng 0
      // nên biểu đồ vẽ ra rỗng. Tự đo, tự đặt kích thước, và tự kiểm lại.
      width: Math.max(80, this.el.clientWidth || 360),
      height: Math.max(120, this.el.clientHeight || 420),
      layout: {
        background: { color: '#0E1318' }, textColor: C.text, fontSize: 11,
        fontFamily: '-apple-system,BlinkMacSystemFont,"SF Pro Text",Roboto,sans-serif',
        panes: { separatorColor: C.line, separatorHoverColor: 'rgba(255,255,255,.08)', enableResize: true },
        attributionLogo: false,
      },
      grid: { vertLines: { color: C.grid }, horzLines: { color: C.grid } },
      rightPriceScale: { borderColor: C.line, scaleMargins: { top: .08, bottom: .22 }, autoScale: true },
      timeScale: { borderColor: C.line, timeVisible: true, secondsVisible: false, rightOffset: 8, barSpacing: 7, minBarSpacing: .6 },
      crosshair: {
        mode: 0,
        vertLine: { color: 'rgba(139,150,163,.5)', width: 1, style: 2, labelBackgroundColor: '#26313C' },
        horzLine: { color: 'rgba(139,150,163,.5)', width: 1, style: 2, labelBackgroundColor: '#26313C' },
      },
      // vertTouchDrag PHẢI tắt. Bật thì mỗi cú vuốt dọc đều kéo thang giá, mà kéo thang giá
      // là thư viện ghim khoảng giá đó lại. Trên điện thoại không ai vuốt ngang tuyệt đối, nên
      // chỉ vài thao tác là thang giá kẹt ở khoảng của đồng cũ — sang đồng có giá khác hẳn là
      // nến nằm ngoài màn hình, nhìn như mất biểu đồ.
      handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false },
      handleScale: { axisPressedMouseMove: true, mouseWheel: true, pinch: true },
      localization: { priceFormatter: p => this.fmt(p) },
    });

    this.candle = chart.addSeries(Lib.CandlestickSeries, {
      upColor: C.up, downColor: C.dn, borderUpColor: C.up, borderDownColor: C.dn,
      wickUpColor: C.up, wickDownColor: C.dn, priceLineVisible: true, lastValueVisible: true,
      priceLineColor: 'rgba(139,150,163,.6)', priceLineStyle: 2,
    }, 0);

    this.vol = chart.addSeries(Lib.HistogramSeries, {
      priceScaleId: 'vol', priceFormat: { type: 'volume' }, lastValueVisible: false, priceLineVisible: false,
    }, 0);
    chart.priceScale('vol').applyOptions({ scaleMargins: { top: .84, bottom: 0 }, visible: false });

    this.emaL = chart.addSeries(Lib.LineSeries, {
      color: C.ema, lineWidth: 1.5, lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false,
    }, 0);

    /* Khung Stoch. Thang khoá cứng 0–100 để mốc 80 và 20 lúc nào cũng đúng chỗ. */
    const stLine = (color, w, dash) => chart.addSeries(Lib.LineSeries, {
      color, lineWidth: w, lineStyle: dash ? 2 : 0, lastValueVisible: false, priceLineVisible: false,
      crosshairMarkerVisible: false, priceFormat: { type: 'price', precision: 0, minMove: 1 },
      autoscaleInfoProvider: () => ({ priceRange: { minValue: 0, maxValue: 100 } }),
    }, 1);
    this.sYk = stLine(C.stY, 2, false);
    this.sYd = stLine('rgba(232,196,74,.55)', 1, true);
    this.sRk = stLine(C.stR, 2, false);
    this.sRd = stLine('rgba(228,90,80,.55)', 1, true);
    this.g80 = stLine('rgba(139,150,163,.3)', 1, true);
    this.g20 = stLine('rgba(139,150,163,.3)', 1, true);

    // Khung Stoch có thang riêng; để lề mặc định thì 0–100 bị đệm thành −20…120.
    try {
      chart.panes()[1].priceScale('right').applyOptions({
        scaleMargins: { top: .06, bottom: .06 }, borderColor: C.line,
      });
    } catch (e) {}

    this.ov = new Overlay(this);
    this.candle.attachPrimitive(this.ov);

    chart.subscribeCrosshairMove(p => this.on.hover && this.on.hover(this.readAt(p)));
    chart.timeScale().subscribeVisibleLogicalRangeChange(() => { this.ov.update(); this.tuChua(); });

    this.layout();
    addEventListener('resize', () => this.layout());
    addEventListener('orientationchange', () => setTimeout(() => this.layout(), 250));
    try { new ResizeObserver(() => this.layout()).observe(this.el); } catch (e) {}
    this.el.addEventListener('pointerdown', () => { this._dangCham = true; }, true);
    const nha = () => { this._dangCham = false; setTimeout(() => this.tuChua(), 60); };
    this.el.addEventListener('pointerup', nha, true);
    this.el.addEventListener('pointercancel', nha, true);

    // Canh chừng định kỳ. Thư viện chỉ báo khi khung nhìn đổi theo chiều NGANG; thang giá
    // trôi đi thì không có sự kiện nào cả, mà đó chính là kiểu hỏng khó thấy nhất.
    this._canh = setInterval(() => {
      if (this.bars && this.el.clientHeight) this.tuChua();
    }, 1500);
  }

  /* Tự đo khung rồi tự đặt kích thước cho biểu đồ.
     Trên iPhone ở chế độ app màn hình chính, lề an toàn trên dưới có thể bóp khung còn rất
     thấp, có lúc bằng 0 ngay lúc vừa mở — lúc đó biểu đồ vẽ ra rỗng. Gặp vậy thì ÉP một
     chiều cao dùng được và ghi lại để còn biết đường mà báo. */
  layout() {
    const el = this.el;
    const wThat = el.clientWidth, hThat = el.clientHeight;
    let w = wThat, h = hThat, ep = false;
    if (!(h > 120)) { h = Math.max(260, Math.round((window.innerHeight || 700) * 0.55)); ep = true; }
    if (!(w > 80)) { w = Math.max(280, window.innerWidth || 360); ep = true; }
    if (ep) el.style.minHeight = h + 'px';
    this.khung = { w, h, wThat, hThat, ep };
    try { this.chart.resize(w, h, true); } catch (e) {}
    try {
      const panes = this.chart.panes();
      if (panes[1]) { panes[0].setHeight(Math.round(h * 0.72)); panes[1].setHeight(Math.round(h * 0.28)); }
    } catch (e) {}
    if (this.ov) this.ov.update();
  }

  khungVe() {
    const k = this.khung || { w: this.el.clientWidth, h: this.el.clientHeight };
    let w = k.w, h = k.h;
    try { w -= this.chart.priceScale('right').width(); } catch (e) {}
    try { h = this.chart.panes()[0].getHeight(); } catch (e) {}
    return { w: Math.max(40, w), h: Math.max(40, h) };
  }

  readAt(p) {
    if (!p || !p.time || !this.bars) return null;
    const ms = toMs(p.time), i = Math.round((ms - this.bars.t[0]) / this.step);
    const b = this.bars;
    if (i < 0 || i >= b.c.length) return null;
    return { i, t: b.t[i], o: b.o[i], h: b.h[i], l: b.l[i], c: b.c[i], v: b.v[i] };
  }

  /* ---------- thang giá ---------- */

  /* Thang giá của chính chuỗi nến — không hỏi qua chart.priceScale('right') vì có nhiều
     khung, dễ trỏ nhầm khung Stoch. */
  thangGia() {
    try { return this.candle.priceScale(); } catch (e) {}
    try { return this.chart.priceScale('right'); } catch (e) {}
    return null;
  }

  /* Bật lại tự co giãn.
     Phải ĐẢO qua false rồi mới true. Thư viện ghim khoảng giá mà không phải lúc nào cũng đổi
     giá trị tuỳ chọn, nên gán lại đúng giá trị đang có là nó bỏ qua, không tính lại — thang
     giá cứ kẹt ở khoảng của đồng xem trước đó. */
  batTuCo() {
    const ps = this.thangGia(); if (!ps) return;
    try { ps.applyOptions({ autoScale: false }); } catch (e) {}
    try { ps.applyOptions({ autoScale: true }); } catch (e) {}
  }

  /* Phương án cuối: ép thẳng khoảng giá về đúng vùng nến đang nhìn. */
  epThangGia() {
    const b = this.bars, ps = this.thangGia();
    if (!b || !ps) return;
    let i0 = 0, i1 = b.c.length - 1;
    try {
      const r = this.chart.timeScale().getVisibleLogicalRange();
      if (r) { i0 = Math.max(0, Math.floor(r.from)); i1 = Math.min(b.c.length - 1, Math.ceil(r.to)); }
    } catch (e) {}
    if (i1 < i0) { i0 = 0; i1 = b.c.length - 1; }
    let lo = Infinity, hi = -Infinity;
    for (let i = i0; i <= i1; i++) { if (b.l[i] < lo) lo = b.l[i]; if (b.h[i] > hi) hi = b.h[i]; }
    if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi <= 0) return;
    const dem = Math.max((hi - lo) * 0.12, hi * 0.002);
    try { ps.setVisibleRange({ from: Math.max(0, lo - dem), to: hi + dem }); } catch (e) {}
  }

  /* ---------- khung nhìn ---------- */

  /* Khung nhìn có đang thấy nến không, hay đã lạc ra vùng trống?
     Phải xét CẢ HAI chiều: chỉ xét chiều ngang thì vẫn báo "ổn" trong khi thang giá đang ở
     1.500–2.200 còn nến thì nằm ở 64–80, tức là trống trơn. */
  coNen() {
    const b = this.bars; if (!b) return false;
    let r = null;
    try {
      r = this.chart.timeScale().getVisibleLogicalRange();
      if (!r) return false;
      const chung = Math.min(r.to, b.c.length) - Math.max(r.from, 0);
      if (chung / Math.max(1, r.to - r.from) <= 0.15) return false;
    } catch (e) { return false; }
    try {
      const i0 = Math.max(0, Math.floor(r.from)), i1 = Math.min(b.c.length - 1, Math.ceil(r.to));
      let lo = Infinity, hi = -Infinity;
      for (let i = i0; i <= i1; i++) { if (b.l[i] < lo) lo = b.l[i]; if (b.h[i] > hi) hi = b.h[i]; }
      if (!Number.isFinite(lo) || !Number.isFinite(hi)) return false;
      const yLo = this.candle.priceToCoordinate(lo), yHi = this.candle.priceToCoordinate(hi);
      if (yLo == null || yHi == null) return false;
      const cao = this.khungVe().h;
      const phan = Math.min(Math.max(yLo, yHi), cao) - Math.max(Math.min(yLo, yHi), 0);
      return phan > Math.min(20, cao * 0.05);
    } catch (e) { return false; }
  }

  /* Lưới an toàn: khung nhìn trôi hẳn ra chỗ không có nến thì tự kéo về.
     Không ai cố ý nhìn vào khoảng trống, nên trường hợp này luôn là hỏng — dù vì lý do gì. */
  tuChua() {
    if (this._dangCham) return;
    if (!this.bars || this.coNen()) { this._hen = null; return; }
    if (this._hen) return;
    this._hen = setTimeout(() => {
      this._hen = null;
      if (this._dangCham || this.coNen()) return;
      this.fit();
      if (this.on.daChua) this.on.daChua();
    }, 500);
  }

  /* Đưa khung nhìn về cây nến mới nhất, chừa sẵn khoảng trống bên phải.
     scrollToRealTime() không kéo về khi biểu đồ đã bị cuộn xa, nên đặt thẳng vị trí. Đặt xong
     còn kiểm lại, vẫn không thấy nến thì lần lượt dùng cách mạnh hơn. */
  fit() {
    this.batTuCo();
    const ts = this.chart.timeScale();
    try { ts.scrollToPosition(ts.options().rightOffset || 8, false); } catch (e) {}
    if (this.coNen()) return;
    try { ts.scrollToRealTime(); } catch (e) {}
    if (this.coNen()) return;
    try { ts.fitContent(); } catch (e) {}
    if (this.coNen()) return;
    this.epThangGia();            // ngang đã đúng mà vẫn trống thì hỏng ở thang giá
  }

  /* ---------- nạp dữ liệu ---------- */

  /* Mỗi lần nạp mang một số thứ tự. Nạp xong mà số đã cũ nghĩa là trong lúc chờ mạng người
     dùng đã mở đồng khác — bỏ kết quả này đi, nếu không nó đè lên biểu đồ mới. */
  async load(sym, tf, tickSz) {
    const lan = (this._lan = (this._lan || 0) + 1);
    const k = await candles(sym, tf, 300);
    if (lan !== this._lan) return false;
    this.sym = sym; this.tf = tf; this.step = tfMs(tf);
    this.dec = decimalsOf(tickSz || 0, k.c.at(-1));
    this.setBars(k);
    return true;
  }

  setBars(k) {
    this.bars = k;
    this.batTuCo();
    const n = k.c.length;
    const cd = [], vd = [];
    for (let i = 0; i < n; i++) {
      const t = toSec(k.t[i]);
      cd.push({ time: t, open: k.o[i], high: k.h[i], low: k.l[i], close: k.c[i] });
      vd.push({ time: t, value: k.v[i], color: k.c[i] >= k.o[i] ? 'rgba(47,190,140,.35)' : 'rgba(228,90,80,.35)' });
    }
    this.candle.setData(cd);
    this.vol.setData(vd);
    this.candle.applyOptions({ priceFormat: { type: 'price', precision: this.dec, minMove: Math.pow(10, -this.dec) } });

    const e = ema(k.c, 200);
    this.emaL.setData(this.show.ema ? cd.map((d, i) => ({ time: d.time, value: e[i] })).filter(d => Number.isFinite(d.value)) : []);

    const A = stoch(k, 32, 13, 5), B = stoch(k, 10, 5, 5);
    const ser = arr => cd.map((d, i) => ({ time: d.time, value: arr[i] })).filter(d => Number.isFinite(d.value));
    this.sYk.setData(ser(A.k)); this.sYd.setData(ser(A.d));
    this.sRk.setData(ser(B.k)); this.sRd.setData(ser(B.d));
    this.g80.setData(cd.map(d => ({ time: d.time, value: 80 })));
    this.g20.setData(cd.map(d => ({ time: d.time, value: 20 })));

    this.levels = keyLevels(k, 160, .6).filter(l => l.n >= 2).slice(0, 6);
    this.stochNow = { y: { k: A.k.at(-1), d: A.d.at(-1) }, r: { k: B.k.at(-1), d: B.d.at(-1) } };
    this.ov.update();
  }

  /* Cập nhật giá cây nến đang chạy mà không tải lại cả chuỗi.
     Chỉ nhận giá CỦA ĐÚNG ĐỒNG đang vẽ, và phải nằm trong khoảng hợp lý so với cây nến hiện
     tại — giá lệch cả chục lần là giá của đồng khác lọt sang, ghi vào là nến bẹp dí. */
  tick(last, sym) {
    const b = this.bars; if (!b || !Number.isFinite(last) || last <= 0) return;
    if (sym && sym !== this.sym) return;
    const truoc = b.c.at(-1);
    if (Number.isFinite(truoc) && truoc > 0) {
      const ti = last / truoc;
      if (ti > 1.5 || ti < 0.67) return;
    }
    const i = b.c.length - 1;
    b.c[i] = last;
    if (last > b.h[i]) b.h[i] = last;
    if (last < b.l[i]) b.l[i] = last;
    this.candle.update({ time: toSec(b.t[i]), open: b.o[i], high: b.h[i], low: b.l[i], close: last });
  }

  toggle(key, on) { this.show[key] = on; if (key === 'ema') this.setBars(this.bars); else this.ov.update(); }

  destroy() { clearInterval(this._canh); try { this.chart.remove(); } catch (e) {} }
}
