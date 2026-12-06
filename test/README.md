# Bài kiểm chạy trong trình duyệt thật

Chạy Chromium thật với dữ liệu OKX giả lập, để bắt lỗi mà đọc code không thấy.

```bash
cd ..                               # thư mục gốc repo
python3 -m http.server 8799 &
cd test
npm i -D playwright && npx playwright install chromium   # lần đầu
node nen.cjs
```

`nen.cjs` kiểm: danh sách top và giá chạy, mở gập một đồng, **đếm điểm ảnh sáng** trên hai
khung canvas, bảng Stoch ba khung, kháng cự hỗ trợ H1/H4 trên bộ dữ liệu **đỉnh đáy bằng
phẳng**, đổi H1↔H4, đổi qua lại các đồng giá lệch trời vực (59 000 ↔ 0,0000042), và **nến rác
của sàn**.

Cách đo duy nhất đáng tin là **đếm điểm ảnh sáng trên canvas**. Mọi phép kiểm gián tiếp đều có
thể nói "ổn" trong khi màn hình trống trơn — đã mất bốn lần sửa hụt mới học được điều này.

## Bốn lỗi đã bắt được

Hai lỗi đầu vẫn còn nguyên khả năng xảy ra trong code hôm nay, cách chống vẫn nằm trong
`index.html`. Hai lỗi sau thuộc về thư viện Lightweight Charts, đã gỡ cùng thư viện ngày
06/12/2026 — giữ lại đây để sau này có quay lại thư viện thì biết đường.

### 1. Giá đồng mới ghi đè nến đồng cũ

1. `candles()` giữ kết quả trong bộ đệm 20 giây và **trả thẳng mảng trong đệm ra**.
2. Biểu đồ **sửa chính mảng đó** mỗi nhịp 4 giây, cho cây nến cuối chạy theo giá.
3. Bấm sang đồng khác thì tên đồng đổi ngay, nhưng mảng nến vẫn là của đồng cũ cho tới khi
   mạng trả về. Nhịp giá rơi đúng lúc đó sẽ ghi **giá đồng mới vào nến đồng cũ**.
4. Quay lại đồng cũ trong 20 giây là lấy phải mảng đã hỏng. Thang giá phải kéo từ 1650 tới
   60657 nên nến thật bị bẹp thành một vạch — nhìn như mất biểu đồ.

Số đo: 7264 điểm sáng lúc lành → **1922** lúc hỏng.

Chống: `candles()` luôn trả **bản sao** (`chep()`), bộ đệm không ai sửa được. Bản nến vẽ tay
hiện nay còn an toàn hơn vì nhịp giá 4 giây chỉ đổi chữ trên dòng danh sách, không đụng tới
mảng nến.

### 2. Nến rác của sàn

Dữ liệu thật của OKX có lúc lẫn nến hỏng, mà dữ liệu giả "đẹp" không bao giờ có. Chỉ **một**
cây là đủ làm bẹp cả biểu đồ:

| Kiểu nến rác | Tỉ lệ cao/thấp | Điểm sáng |
| --- | --- | --- |
| lành | 1,1 | 6709 |
| một cây giá 0 | 102 000 tỉ | **1560** |
| một giá âm | 109 000 tỉ | 6709 (thang hỏng) |
| râu vọt 300 lần | 319 | 6709 (thang hỏng) |
| ô chữ / NaN | — | 4 ô hỏng |

Chống: `loc()` trong `index.html` bỏ cây hỏng và cắt râu dài quá 3 lần thân, giữ nguyên thân
để hình nến vẫn thật. Còn dưới 20 cây dùng được thì báo lỗi hẳn thay vì vẽ bừa.

### 3. Không có đỉnh đáy nào khi hai nến cao bằng nhau

Bảng kháng cự hỗ trợ ra **rỗng hoàn toàn**. Lần ngược lại thì `swings()` trả về 0 đỉnh, 0 đáy
trên 300 nến.

`swings()` đòi nến đỉnh phải cao hơn **hẳn** cả hai bên (`>=` là loại). Khi hai nến cạnh nhau
cao bằng nhau — chuyện rất thường ở coin thanh khoản thấp, hoặc khi sàn làm tròn giá — thì cả
hai cùng bị loại, nên một đỉnh bằng phẳng biến mất sạch.

Sửa: bên trái cho phép bằng, bên phải bắt buộc thấp hơn. Một vùng bằng phẳng cho đúng **một**
đỉnh. Trên cùng bộ dữ liệu: 0 đỉnh → 8 đỉnh, 0 đáy → 10 đáy, 0 mức → 4 mức chạm từ 2 lần.
Phần 4 của `nen.cjs` canh chính chỗ này bằng bộ dữ liệu đỉnh đáy bằng phẳng.

### 4. Thang giá bị khoá (chỉ có ở bản dùng Lightweight Charts)

`handleScroll.vertTouchDrag` bật mặc định. Mỗi cú vuốt dọc đều kéo thang giá, mà kéo thang giá
thì thư viện **tắt luôn tự co giãn** và giữ nguyên khoảng giá đó. Trên điện thoại không ai vuốt
ngang tuyệt đối, nên chỉ vài thao tác là thang giá khoá ở khoảng của đồng cũ. Sang đồng có giá
khác hẳn là trống trơn.

Đặt lại `autoScale: true` **không chữa được**: `priceScale.setAutoScale(t)` chỉ là
`applyOptions({autoScale:t})`, gán lại đúng giá trị đang có thì thư viện bỏ qua. Phải đảo
`false` rồi `true` mới buộc nó tính lại.

Nến vẽ tay không có lỗi này: mỗi lần vẽ là tính lại cao nhất thấp nhất của đúng 170 cây đang
hiện, không giữ trạng thái gì giữa hai lần vẽ.
