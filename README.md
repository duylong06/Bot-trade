# Bot-trade

Danh sách top đồng futures OKX, chạm vào là xem biểu đồ. **Một file `index.html` duy nhất**,
không thư viện ngoài, không máy chủ nào ở giữa.

**App:** https://duylong06.github.io/Bot-trade/
Thêm vào màn hình chính iPhone: mở bằng Safari → Chia sẻ → Thêm vào MH chính.

## App có gì

- **Danh sách top 70** đồng theo khối lượng USD 24 giờ, giá và % 24 giờ làm mới **mỗi 4 giây**,
  giá tăng nháy xanh giảm nháy đỏ.
- Chạm một đồng là **mở gập ngay tại dòng đó**, hiện:
  - **Biểu đồ bao quát** vẽ tay trên canvas: 170 nến, **EMA 200**, volume, và các mức
    **kháng cự / hỗ trợ** kẻ nét đứt thẳng lên chart.
  - **Khung Stoch**: **32·13·5 vàng** dài hạn, **10·5·5 đỏ** ngắn hạn. Nét đậm %K, nét mờ %D,
    mốc 80 và 20.
  - **Bảng Stoch M15 · H1 · H4** cả hai bộ số kèm kết luận quá mua / quá bán.
  - **Kháng cự – hỗ trợ tách riêng H1 với H4**, mỗi mức ghi số lần chạm và khoảng cách % tới giá.
- **Khung nến**: H1 và H4, đổi bằng ô chọn ở trên.

Không có thông báo, không kẻ đường, không mốc. Mọi tính toán chạy trên máy bạn; app không gọi
tới đâu ngoài OKX.

## Bài kiểm

```bash
python3 -m http.server 8799 &
cd test && node nen.cjs
```

Chạy Chromium thật với dữ liệu OKX giả lập. Xem `test/README.md` — trong đó ghi lại các lỗi đã
bắt được và cách chống, vì ba trong số đó vẫn còn nguyên trong code hôm nay.

## Bot thông báo Kèo Pro

`bot/keo.mjs` vẫn chạy, quét **BTC, ETH, SOL, BNB** trên **M30, H1, H4** bằng `core/keopro.js`
và đẩy kèo hạng **A+** / **A** về iPhone. Phần này độc lập với app. Muốn tắt thì gỡ lịch trong
`.github/workflows/keo.yml`.

`bot/moc.mjs` (canh đường tự kẻ) **đã nghỉ** từ 06/12/2026 cùng lúc app bỏ phần mốc. Code còn
nguyên, chỉ gỡ lịch.

## Khoá

Khoá thông báo nằm trong GitHub Secret `PUSH_CONFIG`, **không bao giờ** nằm trong code.

## Biết trước mấy điều này

- Dữ liệu là của **OKX**. Đánh bên sàn khác thì giá lệch khoảng 0,01–0,04%.
- Bản JS của Kèo Pro **không khớp 100%** với chỉ báo trên TradingView: khác nguồn dữ liệu,
  vùng OB/FVG là bản rút gọn.

## Lịch sử

- `b1b91f7` — bản nhiều tab: Phá vỡ, Sắp phá, Theo dõi, Top 70. Giao diện nến hiện nay lấy
  lại từ đây.
- `835087f` — bản kẻ trendline trong app để bot canh, có tab Bot vẽ.
- `b387fad` — bản dùng thư viện Lightweight Charts (đã thay bằng nến vẽ tay).
