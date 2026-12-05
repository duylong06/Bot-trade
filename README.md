# Bot-trade

Danh sách top đồng futures OKX, chạm vào là xem biểu đồ. Chạy thẳng trong trình duyệt,
không có máy chủ nào ở giữa.

**App:** https://duylong06.github.io/Bot-trade/
Thêm vào màn hình chính iPhone: mở bằng Safari → Chia sẻ → Thêm vào MH chính.

## App có gì

- **Danh sách top 70** đồng theo khối lượng USD 24 giờ, giá và % 24 giờ làm mới **mỗi 4 giây**,
  giá tăng nháy xanh giảm nháy đỏ. Đổi được sang 150 đồng.
- **Biểu đồ** dùng **Lightweight Charts v5.2.1** — thư viện mã nguồn mở của chính TradingView,
  để trong `vendor/` nên không phụ thuộc mạng ngoài. Kéo ngang và phóng to thu nhỏ như bên đó.
  - Khung trên: nến, **EMA 200**, volume, các mức **kháng cự / hỗ trợ** vẽ thẳng lên chart.
  - Khung dưới: hai đường **Stoch** — **32·13·5 vàng** dài hạn, **10·5·5 đỏ** ngắn hạn.
    Nét đậm %K, nét mờ %D, thang khoá 0–100 với mốc 80 và 20.
  - Khung nến: **H1 và H4**.
- **Phân tích**: bảng Stoch **M15 · H1 · H4** cả hai bộ số kèm kết luận quá mua / quá bán, và
  **kháng cự – hỗ trợ tách riêng H1 với H4**, mỗi mức ghi số lần chạm và khoảng cách % tới giá.
- **Về nến**: một chạm là kéo khung nhìn về cây nến mới nhất.

Không có thông báo, không kẻ đường, không mốc. Mọi tính toán chạy trên máy bạn; app không gọi
tới đâu ngoài OKX.

## Đẩy bản mới

Chạy `node tools/ver.mjs` **trước khi commit**. Nó đánh `?v=<số>` vào mọi đường dẫn JS trong
`index.html` và các lệnh import. Không có bước này thì app trên màn hình chính giữ cache tới 10
phút, mở ra vẫn chạy file cũ — hoặc tệ hơn, `index.html` mới ghép với `app/chart.js` cũ.

## Bài kiểm

`test/` chạy Chromium thật với dữ liệu OKX giả lập, kèm ghi chép bốn lỗi đã bắt được. Xem
`test/README.md`.

## Bot thông báo Kèo Pro

`bot/keo.mjs` vẫn chạy, quét **BTC, ETH, SOL, BNB** trên **M30, H1, H4** bằng `core/keopro.js`
và đẩy kèo hạng **A+** / **A** về iPhone. Phần này độc lập với app, không liên quan tới màn hình
nào ở trên. Muốn tắt thì gỡ lịch trong `.github/workflows/keo.yml`.

`bot/moc.mjs` (canh đường tự kẻ) **đã nghỉ** từ 06/12/2026 cùng lúc app bỏ phần mốc. Code còn
nguyên, chỉ gỡ lịch — muốn chạy lại thì bấm tay trong tab Actions.

## Khoá

Khoá thông báo nằm trong GitHub Secret `PUSH_CONFIG`, **không bao giờ** nằm trong code.

## Biết trước mấy điều này

- Dữ liệu là của **OKX**. Đánh bên sàn khác thì giá lệch khoảng 0,01–0,04%.
- Bản JS của Kèo Pro **không khớp 100%** với chỉ báo trên TradingView: khác nguồn dữ liệu,
  vùng OB/FVG là bản rút gọn.

## Lịch sử

Repo này từng có các tab Phá vỡ, Sắp phá, Theo dõi (gỡ 25/11/2026), rồi kẻ trendline để bot canh
và tab Bot vẽ (gỡ 06/12/2026). Code cũ còn trong lịch sử git: bản nhiều tab ở `b1b91f7`, bản có
kẻ mốc ở `835087f`.
