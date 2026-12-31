Ngôn ngữ thiết kế cho thư viện cá nhân của **Quốc Tấn**, gồm ba chủ đề: **Văn** (tản văn, tự truyện, luận, ký), **Kỹ** (blog dev, khoa học công nghệ), **Nghệ** (nhiếp ảnh, video, đồ hoạ, infographic).

**Ngoài kệ, màu là bìa. Mở ra, màu là dấu.** Trang chủ là những chồng gáy sách đầy màu. Chạm vào một gáy, nó mở thành trang đọc trắng, và màu của bìa chỉ còn ở dấu tiếng Việt trong tựa.

## Trong thư mục này có gì

| Cần biết | Xem ở |
| --- | --- |
| Quy tắc chung | File này |
| Màu, cỡ chữ, khoảng cách, góc bo | [`tokens.json`](tokens.json) |
| Quy tắc từng phần, link tới code, phần nào chưa làm | `components/<Tên>/README.md` |
| Logo | [`assets/Logo/`](assets/Logo/README.md) |
| Code đang chạy | `web/src/` |
| Hình từng màn hình | [Artifact trên claude.ai](https://claude.ai/artifact/TvSYwVeKMqHvrtToDBT9zc), hiện chỉ chủ dự án mở được |

Mã React trong artifact là bản mẫu ban đầu và đã cũ. Đừng chép từ đó, hãy sửa code trong `web/`.

## Nguyên tắc

- **Rực khi chọn, yên khi đọc.** Mảng màu lớn chỉ có ở kệ sách. Trong trang đọc, `literature-mark`, `tech-mark`, `art-mark` chỉ được tô vào dấu chữ, dấu ngoặc của câu trích, biểu tượng, gạch chân ghi chú và chuỗi chữ trong khối mã.
- **Mỗi chủ đề có một dấu.** Văn là ˘, Kỹ là ~, Nghệ là •, lấy từ chính tên của chúng. Dấu nằm ở bộ lọc, đầu gáy sách, nút quay lại và con trỏ tiến độ đọc.
- **Hình dạng nói một điều thật.** Gáy dày là bài dài. Bìa đậm là bài nên đọc trước. Dải đánh dấu là bài đang đọc dở. Mỗi vệt trên kệ ép là một cuốn có thật.
- **Một khung đọc cho mọi thể loại.** Tản văn, mã nguồn, ảnh, infographic, video dùng chung lề, thang chữ và nhịp khoảng cách.
- **Màu chỉ nói về chủ đề.** Lỗi, cảnh báo, trạng thái dùng chữ và nét `ink`, không dùng đỏ hay xanh.
- **Không trang trí.** Không bóng đổ, không chuyển sắc, không bo góc lớn, không biểu tượng cảm xúc.

## Màu

Bộ màu có `light` và `dark`. Mỗi chủ đề có ba vai, không dùng lẫn:

| Vai | Token | Dùng ở đâu |
| --- | --- | --- |
| Bìa đậm | `literature-cover`, `tech-cover`, `art-cover` | Gáy sách nên đọc trước, bìa khi mở sách, ảnh chia sẻ |
| Bìa nhạt | `literature-cloth`, `tech-cloth`, `art-cloth` | Gáy sách thường |
| Dấu | `literature-mark`, `tech-mark`, `art-mark` | Dấu chữ trong tựa, biểu tượng chủ đề |

- Nền kệ là `shelf`, nền trang đọc là `ground`, nền khối mã và ghi chú là `surface`.
- Chữ đạt ít nhất 4.5:1 trên nền ghi trong từng token. Màu dấu đạt ít nhất 3:1, nên chỉ tô dấu cho chữ đậm từ 19px.
- Tên chủ đề hoặc biểu tượng luôn đi cùng màu, để người mù màu vẫn phân biệt được.
- Viền chọn bàn phím: `ink`, dày 2px, cách phần tử 2px.

## Chữ

Cả ba phông có trên Google Fonts, đủ dấu tiếng Việt, theo giấy phép SIL Open Font License 1.1: dùng miễn phí cho cá nhân và thương mại, nhúng vào web được. Điều cấm chính là bán riêng tệp phông. Tệp phông nằm ở `web/src/shared/theme/fonts/`, giấy phép ở `web/public/assets/licenses/` và phải được phát hành kèm phông.

| Phông | Dùng cho | Kiểu chữ |
| --- | --- | --- |
| Be Vietnam Pro | Tựa, gáy sách, giao diện | `title`, `heading`, `spine-lg`, `spine-md`, `meta`, `field` |
| Literata | Thân bài | `body` |
| JetBrains Mono | Mã nguồn | `code` |

- Thân bài 18px, giãn dòng 1.72 để dấu chồng như ế, ộ, ữ không chạm dòng trên. Desktop 20px, cột chữ rộng 620px.
- Văn dài canh trái, không canh đều hai bên. Mã nguồn cuộn ngang chứ không xuống dòng.
- Nút Aa đổi ba cỡ thân bài: 100%, 114%, 128%.

## Kệ sách khi có nhiều bài

Không phân trang, không cuộn vô tận. Kệ chia theo năm và **ép mỏng** những gì cũ:

- Mobile: 12 cuốn mới nhất của năm nay hiện đủ. Các cuốn còn lại, và mọi năm trước, ép thành vệt mỏng 1 cuốn một vệt. Chạm vào kệ ép để mở, chạm "Gập lại" để đóng.
- Desktop: mỗi năm là một chồng, sáu cuốn mới nhất nằm trên, phần cũ ép ở đáy.
- Tải mục lục nhẹ (tựa, thể loại, độ dài, ngày) một lần cho cả thư viện; ảnh nhỏ và nội dung bài chỉ tải khi cần.
- Ghi trạng thái tìm và lọc vào đường dẫn, để nút quay lại của trình duyệt và liên kết chia sẻ đều đúng.

## Tìm và lọc

- Ô tìm luôn nằm trên kệ. Gõ không dấu vẫn ra: "nang xien" tìm được "Nắng xiên khoai". Từ khớp được gạch chân.
- Chủ đề lọc ngay trên kệ. Thể loại, độ dài, năm, bài nên đọc trước và cách sắp xếp nằm trong "Lọc" trên mobile, ở cột trái trên desktop.
- Không có kết quả thì nói rõ và chỉ cách sửa, kèm nút về lại kệ.

## Trang đọc

- Thanh trên cùng trượt đi khi đọc xuống và hiện lại ngay khi cuộn lên, để về kệ từ bất cứ đâu trong bài.
- Tiến độ đọc là dấu của chủ đề trượt trên đường kẻ, kèm số phút còn lại.
- Đọc dở thì gáy sách ngoài kệ có dải đánh dấu; mở lại sẽ về đúng chỗ. Chỉ lưu trên máy người đọc.
- Bài từ ba phần trở lên có nút "Phần 2/4" để xem danh sách phần và nhảy tới; vạch đứng trên thanh tiến độ là chỗ bắt đầu mỗi phần.

## Trong bài viết

Người viết chọn **khối đó là gì**, không chọn cỡ chữ hay màu. Bài lưu dạng cây khối (JSON), nên đổi thiết kế thì bài cũ đổi theo.

- **Chữ cái đầu to** cao hai dòng, phông Literata, màu `ink`; chỉ dấu của nó mang màu chủ đề. Mặc định bật cho Văn, tắt cho Kỹ và Nghệ, đổi được theo từng bài. Bài nhiều phần thì mỗi phần có một chữ. Đoạn mở bằng gạch thoại hoặc con số thì không phóng to. Dấu “ mở đầu giữ cỡ thường và treo ra lề.
- **Câu trích** đứng riêng, nghiêng, cỡ 1.28 lần thân bài. Dấu “ ” do giao diện vẽ, mang màu chủ đề; người viết không gõ. Trích của người khác thì có thêm dòng nguồn.
- **Lời thoại** giữ chữ thường trong “ ” hoặc sau gạch đầu dòng. Không nghiêng, không tô màu.
- **Hình** có ba cỡ: `column` (vừa cột), `full` (tràn ngang), `side` (cạnh chữ, chỉ từ 1100px; hẹp hơn thì thành `column`). Chú thích nằm dưới hình; mô tả cho trình đọc màn hình là ô riêng.
- **Ngắt đoạn** là dấu của chủ đề, đứng giữa cột.
- **Khối mã** có tên ngôn ngữ và nút "Chép". Từ khoá đậm, chú thích `muted`, chuỗi chữ mang màu chủ đề. Không dùng bảng màu cầu vồng.
- Dùng chữ cái đầu to và câu trích **một lần mỗi loại** trong một màn hình. Nhiều hơn thì không còn gì nổi bật.

## Viết bài

- **Điện thoại là nơi viết chính.** Thanh công cụ nằm ngay trên bàn phím, trong tầm ngón cái. Mở ứng dụng là thấy bài đang viết dở.
- **Máy tính dành cho bài dài.** Cột trái quản lý các phần. Video, bản vẽ và nhúng làm ở đây; trên điện thoại chỉ chèn chỗ trống.
- Trang soạn hiện đúng kiểu của bài: chữ cái đầu, câu trích, hình. "Xem thử" mở bản y như độc giả thấy.
- Gõ `"` thành “ ”. Ở bài văn, `- ` đầu dòng thành gạch thoại; ở bài kỹ thuật thành danh sách.
- Tự lưu liên tục và đồng bộ bản nháp giữa hai máy. Nếu bài đang mở ở máy kia thì báo trước khi cho sửa.

## Chuyển động

- Mở sách: gáy phóng thành bìa 340ms, bìa lật quanh cạnh trái 460ms. Đóng sách: khép 280ms, thu về gáy 280ms.
- Mở kệ ép: các vệt dày lên thành gáy trong 300ms.
- Người bật giảm chuyển động thấy trang đổi ngay, không có hoạt cảnh.

## Giọng văn trên giao diện

- Ngắn, gọi đúng tên: "Còn 3 phút", "Cuốn kế bên", "Mở kệ 2025", "Xem 12 cuốn".
- Viết hoa chữ đầu câu, không viết hoa toàn bộ. Gọi bài trên kệ là "cuốn", trong quản trị là "bài".

## Logo

Hai chữ Quốc và Tấn mang cùng một cặp dấu: mũ và sắc. Cặp dấu đó là biểu tượng.

- Tên đầy đủ: `wordmark-ink.svg` trên nền sáng, `wordmark-white.svg` trên nền tối. Trong giao diện, viết tên bằng `heading`, một màu `ink`, không tô dấu.
- Biểu tượng đổi màu theo chỗ đứng: `ink` ngoài kệ, màu dấu của chủ đề khi ở trong bài.
- Đặt biểu tượng ở cuối mỗi bài như chữ ký, ở ảnh chia sẻ và biểu tượng ứng dụng (`app-icon.svg`).
- Khoảng trống quanh biểu tượng ít nhất bằng chiều cao nét sắc. Nhỏ nhất 16px chiều ngang.
- **Không** tách rời mũ và sắc, không tô hai màu, không xoay, không thêm viền.

## Đặt tên trong code

- Mọi thứ thành code đều bằng tiếng Anh: token, class, component, biến, tên tệp, tham số trên đường dẫn. Chữ người đọc thấy thì bằng tiếng Việt.
- Component viết `PascalCase`, class và token viết `kebab-case`. Tên thư mục trong `components/` là tên màn hình hoặc phần giao diện; mục Code trong đó chỉ tới component thật.
- Ba chủ đề trong code là `literature`, `tech`, `art`. Đường dẫn bài viết là tựa bỏ dấu, ví dụ `/can-gac-cua-ngoai`.

## Hình ảnh

Bài viết, ngày tháng và ảnh trong các màn hình là nội dung mẫu, ảnh được vẽ bằng SVG để giữ chỗ.
