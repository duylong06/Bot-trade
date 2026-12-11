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

## Không còn thông báo nào

Từ **12/12/2026 cả hai bot đều nghỉ**, không có gì bắn tin về iPhone nữa.

| Bot | Việc của nó | Nghỉ từ |
| --- | --- | --- |
| `bot/keo.mjs` | quét BTC, ETH, SOL, BNB trên M30/H1/H4 bằng `core/keopro.js`, đẩy kèo A+ và A | 12/12/2026 |
| `bot/moc.mjs` | canh đường trendline tự kẻ trong app | 06/12/2026 |

Code của cả hai **còn nguyên**, chỉ gỡ lịch trong `.github/workflows/`. Muốn chạy lại: vào tab
Actions bấm **Run workflow**, hoặc trả lại khối `schedule` đã chú thích sẵn ở đầu file workflow.

App (`index.html`) đã sạch mã thông báo từ 06/12 và tự gỡ service worker cũ mỗi lần mở, nên
không cần làm gì trên điện thoại.

## Trang phụ

`keo.html` — mổ xẻ cách một kênh tín hiệu kẻ mức cho kèo short BTC. Tải nến H4 thật từ OKX,
vẽ EMA 21 / EMA 200 / hai đường Stoch, rồi đo xem mỗi mức họ kẻ đứng trên đỉnh đáy thật hay
trên một tỷ lệ Fibonacci. Không liên quan tới app chính.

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
