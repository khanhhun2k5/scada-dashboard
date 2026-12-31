---
title: "Thiết kế giao diện dashboard"
lang: vi
---

## Tóm tắt

Dashboard có ba trang, theo đúng thứ tự ra quyết định: **máy nào cần xử lý ngay**, **tình hình sắp tới ra sao**, **chi tiết của một máy**. Bộ lọc nằm trong menu bên trái, bấm để mở rộng hoặc thu gọn. Mỗi trang mở đầu bằng một câu kết luận tự cập nhật theo bộ lọc. Có hai bản cùng nội dung: Power BI (`dashboard/dashboard.pbix`) và web (<https://khanhhun2k5.github.io/scada-dashboard/>). Các phần dưới mô tả bản Power BI; phần 8 nêu điểm khác của bản web.

## 1. Câu chuyện dữ liệu

Câu chuyện dữ liệu gồm dữ liệu, hình ảnh và lời dẫn [1, tr. 2], có mở đầu, diễn biến và kết thúc [1, tr. 3].

**Ý chính trong một câu:** vệ sinh đường gió cho DC-15 và DC-22 ngay, vì tắc làm mát gây 71% giờ quá nhiệt và DC-15 đã sát giới hạn cách điện.

| Phần | Nội dung | Bằng chứng | Trang |
|---|---|---|---|
| Mở đầu | Hai máy đang nguy hiểm | Trong 7 ngày cuối, DC-15 chỉ còn cách giới hạn 0,5 °C; DC-22 còn cách 9 °C | Điều hành |
| Diễn biến | Quá nhiệt đang tăng nhanh | 233 giờ trong 7 ngày cuối, tăng 63% so với 7 ngày trước; 223 giờ do tắc làm mát | Điều hành; Xu hướng, mùa vụ và dự báo |
| Trở ngại | Hệ thống cũ che mất tín hiệu | 7 ngày cuối chỉ 3% cảnh báo cũ là đúng | Số liệu trong kho |
| Sắp tới | Để yên thì nóng thêm | Sau 14 ngày: DC-15 tới 166 °C, DC-22 tới 165 °C, giới hạn là 155 °C | Xu hướng, mùa vụ và dự báo |
| Lối ra | Bệnh cũ tái phát, đã từng sửa được | DC-15 sửa hai lần, sau mỗi lần nhiệt độ về mức cũ; nay chỉ số nhiệt trở lại lên 1,5 | Chi tiết động cơ |

**Lời kêu gọi hành động**

1. Vệ sinh đường gió và quạt của DC-15, rồi DC-22.
2. Đưa chỉ số nhiệt trở 1,2 vào lịch vệ sinh thay cho chu kỳ cố định.
3. Thay ngưỡng 100 °C bằng ngưỡng theo cấp cách điện.

Chỉ số nhiệt trở báo sớm hơn mức nguy hiểm, trung vị 11 ngày, nhưng không phải lúc nào cũng đến trước **ngưỡng cảnh báo**. EDA trên giai đoạn 06/2026 đến 11/2026 có 12 lần tắc; trong đó 3 lần chỉ số đến cùng ngày hoặc muộn hơn một ngày.

## 2. Loại dashboard

Hướng dẫn của InfoCepts chia dashboard thành chiến lược, phân tích và vận hành [1, tr. 6].

- **Trang 1 là trang điều hành:** bốn chỉ số lớn, một bản đồ, một bảng ngắn các máy cần chú ý và một thẻ chỉ đường. Người xem biết có việc gấp hay không, ở đâu và đi tới đó thế nào.
- **Trang 2 và 3 là trang phân tích:** có lọc, so sánh, lịch sử và dự báo, nên nhiều biểu đồ hơn.

Ba trang nằm trong mức khuyến nghị 3–4 màn hình [1, tr. 11].

## 3. Bố cục chung

```
+-----------------------------+-----------------------------+
| Logo | Tên trang            | Trang chủ và menu biểu tượng|
|      | Ngày dữ liệu, đơn vị |                             |
+---+-------------------------+-----------------------------+
| M | Câu kết luận            | Phạm vi đang xem            |
| E +-------------+-----------+-+-------------+-------------+
| N | Chỉ số 1    | Chỉ số 2    | Chỉ số 3    | Chỉ số 4    |
| U +-------------+-------------+-------------+-------------+
|   | Phần chính: bản đồ hoặc biểu đồ xu hướng, dự báo      |
| L +------------------+-----------------+------------------+
| Ọ | Biểu đồ phụ 1    | Biểu đồ phụ 2   | Biểu đồ phụ 3    |
| C +------------------+-----------------+------------------+
|   | Nguồn dữ liệu, nguồn biểu tượng           | Số trang  |
+---+-------------------------------------------------------+
```

- **Menu lọc bên trái.** Khi thu gọn, nó chỉ là một dải hẹp có nút mở và nút xóa lọc, nhường chỗ cho biểu đồ. Khi mở, nó có Năm, Tháng, Khu vực, Mức cảnh báo và Động cơ.
- Thanh tiêu đề và menu trang nằm cùng chỗ trên mọi trang; trang đang mở được tô sáng. Bấm logo cũng về trang chủ.
- Tiêu đề biểu đồ là **cụm danh từ** nói rõ biểu đồ đo gì; đơn vị và cách đọc nằm ở dòng phụ. Kết luận chỉ nằm ở câu đầu trang.
- Góc trên bên trái dành cho điều quan trọng nhất [1, tr. 16].
- Khoảng cách và nền thẻ tạo nhóm theo nguyên tắc gần nhau của Gestalt [2, PDF tr. 181], không cần đường viền. Mỗi thẻ là một ô trắng, bo góc, có **đổ bóng nhẹ** trên nền xám nhạt để tách khỏi nền.
- **Thẻ chỉ số** có số lớn 34 điểm. Bên phải là mũi tên ▲ hoặc ▼ kèm mức thay đổi và mốc so sánh. Màu mũi tên cho biết tốt hay xấu: đỏ là xấu đi, xanh lá là tốt lên, xám là không đổi.
- Khung 1280 × 720, mọi thứ thấy ngay mà không cuộn trang.

![Menu lọc khi mở rộng](images/menu_mo_rong.png)

## 4. Từng trang

### Trang 1: Điều hành cảnh báo nhiệt độ

![Trang Điều hành cảnh báo nhiệt độ](images/trang_1_canh_bao.png)

| Thành phần | Dạng | Câu hỏi được trả lời |
|---|---|---|
| 4 thẻ chỉ số | Số lớn kèm mũi tên | Có bao nhiêu máy khẩn cấp, tình hình tốt lên hay xấu đi? |
| Bản đồ vị trí động cơ | Mặt bằng nhà máy, mỗi máy một điểm | Máy cần sửa nằm ở đâu, đi đường nào tới? |
| Máy cần chú ý | Bảng có biểu tượng | Lỗi gì, bao lâu nữa chạm giới hạn, lệnh sửa tới đâu? |
| Tới máy đang chọn | Thẻ vị trí kèm hình phóng to | Tầng nào, ô nào, cắt điện ở tủ nào, ai phụ trách, dừng máy bao lâu? |

**Bản đồ.** Nhà máy giả định rộng 480 × 280 m, chia ô 40 m: cột A đến L, hàng 1 đến 7. Tọa độ tính bằng mét từ góc tây nam. Tên công trình, tọa độ, GPS và đường đi đều là **giả định**, không phải một nhà máy có thật.

- **Chỉ máy có cảnh báo mới to, có màu và có nhãn.** Máy bình thường là chấm xám nhỏ. Nếu cả 40 máy đều có nhãn đậm thì máy khẩn cấp bị chìm.
- **Nền ít màu.** Nhà có động cơ màu trắng có viền; nhà khác và đường màu xám nhạt. Không vẽ cây, vạch đường hay thiết bị.
- **Mỗi mức một hình:** tam giác, hình thoi, hình tròn. Người xem không phải chỉ dựa vào màu.
- **Đường nét đứt** đi từ xưởng cơ điện, theo đường nội bộ, tới máy đang chọn. Khi chưa chọn, đó là máy nguy hiểm nhất.
- Khi lọc còn từ 14 máy bình thường trở xuống, ví dụ một khu vực, mã của chúng cũng hiện ra.
- Quãng đường đo trên mặt đất, chưa tính cầu thang; thời gian tính theo 75 m mỗi phút.

**Quá tải đột ngột.** Dòng chữ vàng dưới bảng liệt kê máy đã chạm giới hạn vì quá tải trong 90 ngày. Dự báo theo ngày không thấy trước loại lỗi này (tài liệu 04, câu 22).

Mức cảnh báo quyết định việc phải làm:

| Mức | Điều kiện | Hạn xử lý |
|---|---|---|
| Khẩn cấp | Vượt giới hạn trong ngày, dự báo chạm trong 3 ngày, hoặc đang tăng đột ngột vì quá tải | 1 ngày; trong ngày nếu đang tăng đột ngột |
| Cao | Dự báo chạm trong 7 ngày, quá nhiệt từ 12 giờ, hoặc từng cách giới hạn dưới 5 °C trong 7 ngày cuối | 7 ngày, nhưng luôn trước ngày sớm nhất có thể chạm |
| Theo dõi | Có quá nhiệt trong 7 ngày cuối | Không đặt hạn |
| Bình thường | Còn lại | Không có |

### Trang 2: Xu hướng, mùa vụ và dự báo

![Trang Xu hướng, mùa vụ và dự báo](images/trang_2_xu_huong_du_bao.png)

| Thành phần | Câu hỏi được trả lời |
|---|---|
| Nhiệt độ đỉnh và dự báo 14 ngày | Máy đang đi về đâu, khi nào chạm giới hạn? |
| Giờ quá nhiệt theo tuần và nguyên nhân | Quá nhiệt tăng hay giảm, do đâu? |
| Mùa vụ theo tháng, so cùng kỳ | Tháng này cao do mùa hay do máy? |
| Khung giờ quá nhiệt | Nên kiểm tra máy vào lúc nào? |
| Vị trí rủi ro của 40 động cơ | Máy nào vừa sát giới hạn vừa tắc làm mát? |

- **Một biểu đồ cho cả ba phần.** Đường nhạt là số đo thực tế, đường đậm là xu hướng, nét đứt là dự báo. Vạch "Số đo cuối" và nền tô màu tách phần đã xảy ra khỏi phần dự báo. Dải mờ là khoảng 80%.
- **Vì sao 14 ngày.** Với máy đang nóng dần, sai số chạm 10 °C ở ngày 14, bằng khoảng cách từ mức nguy hiểm tới giới hạn cách điện.
- **Mùa vụ.** Quá nhiệt cao từ tháng 5 đến tháng 11 và thấp từ tháng 12 đến tháng 4. Khung 12-20h chiếm 51% giờ quá nhiệt. Các thứ trong tuần gần như nhau. Riêng tháng 10 và 11 năm 2026 cao hơn nhiều so với cùng kỳ, nên mùa vụ không giải thích được đợt tăng này.
- **Chọn một điểm** ở biểu đồ vị trí rủi ro để đổi động cơ trong biểu đồ dự báo.

Mùa vụ này do bộ sinh dữ liệu đặt ra, dựa trên nhiệt độ môi trường và lịch tải giả định.

### Trang 3: Chi tiết động cơ

![Trang Chi tiết động cơ](images/trang_3_chi_tiet_dong_co.png)

| Thành phần | Câu hỏi được trả lời |
|---|---|
| Hồ sơ động cơ | Máy gì, cấp cách điện nào, đã sửa mấy lần, bao lâu nữa chạm giới hạn? |
| Lịch sử nhiệt độ đỉnh, sửa chữa và dự báo | Bệnh này đã từng xảy ra chưa, sửa có hiệu quả không? |
| Dấu hiệu chẩn đoán | Trong bốn dấu hiệu, dấu hiệu nào vượt ngưỡng? |
| Độ nóng hơn môi trường theo tải | Máy nóng vì tải cao, hay nóng hơn ở cùng mức tải? |
| Chỉ số nhiệt trở | Khả năng làm mát xấu đi từ khi nào? |
| Nhật ký quá nhiệt và bảo trì | Từng đợt kéo dài bao lâu, ai đã làm gì? |

Trang này là đích của drill-through. Khi chưa chọn máy, trang hiện máy đang nguy hiểm nhất. Nút Quay lại đưa về trang vừa rời.

**Cách đọc với DC-15:** tải chỉ bằng 86% ngưỡng quá tải, độ rung và điện áp đều dưới ngưỡng, riêng nhiệt trở bằng 129% ngưỡng. Ở cùng mức tải, bảy ngày cuối nóng hơn hẳn giai đoạn đối chứng. Vì vậy nguyên nhân là tắc làm mát, không phải quá tải.

## 5. Màu và chữ

| Vai trò | Màu | Chỉ dùng cho |
|---|---|---|
| Thanh tiêu đề | `#0D2F52` | Thanh tiêu đề, chữ tiêu đề, đường dự báo |
| Nguy hiểm | `#B3261E` | Mức nguy hiểm, đường giới hạn cách điện, máy khẩn cấp, mũi tên xấu đi |
| Tốt lên | `#1B7F5C` | Chỉ mũi tên tốt lên trên thẻ chỉ số |
| Cảnh báo | `#E09600` | Ngưỡng cảnh báo, mức Cao, nguyên nhân quá tải |
| Nhấn | `#2370CD` | Dữ liệu chính, máy cần xử lý trong biểu đồ, biểu tượng, nút |
| Bối cảnh | `#8A94A0` | Mọi thứ còn lại |

- Cặp cảnh báo và nguy hiểm đã được kiểm tra bằng công cụ: phân biệt được với người mù màu đỏ-xanh (ΔE 23,1).
- Màu cảnh báo có độ tương phản thấp trên nền trắng (2,46:1), nên luôn đi kèm chú giải.
- Xanh lá chỉ dùng cho mũi tên tốt lên, theo gợi ý ở [1, tr. 20]. Đỏ và xanh lá dễ lẫn với người mù màu [1, tr. 14], nên hướng mũi tên và con số luôn đi kèm; không biểu đồ nào dùng hai màu này cạnh nhau.
- Một phông chữ Segoe UI: 15 điểm cho tên trang, 12 cho câu nhận xét, 34 cho số lớn, 17 cho mức tăng giảm, 13 cho tên biểu đồ, 8,5–11 cho bảng, nhãn và dòng phụ.
- Biểu tượng nét mảnh, cùng một bộ: UIcons của Flaticon, kiểu thin rounded. Biểu tượng luôn đi cùng chữ, trừ nút mở menu và nút xóa lọc có chú thích khi rê chuột.
- Số viết kiểu Việt Nam: 4.549 và 1,2. Giờ và phần trăm làm tròn đến số nguyên. Nhiệt độ đỉnh đo được, khoảng cách tới giới hạn, chỉ số nhiệt trở và giờ của từng đợt giữ một chữ số thập phân; nhiệt độ dự báo làm tròn đến số nguyên.

## 6. Đối chiếu nguyên tắc vẽ biểu đồ

| Nguyên tắc | Nguồn | Áp dụng |
|---|---|---|
| Cột bắt đầu từ 0 | [1, tr. 27] | Tất cả biểu đồ cột và thanh |
| Nhãn nằm ngang | [1, tr. 27] | Dùng thanh ngang cho tên dài |
| Một màu, thêm màu nhấn | [1, tr. 27] | Xám làm nền, xanh làm nhấn |
| Đường liền nét, không làm mượt | [1, tr. 30] | Tất cả biểu đồ đường |
| Không dùng nhiều lát tròn | [1, tr. 32] | Không có biểu đồ tròn |
| Tránh trục tung phụ | [3, tr. 66] | Không có biểu đồ nào dùng hai trục tung |
| Loại yếu tố thừa | [1, tr. 19] [3, tr. 71] | Không viền, lưới nhạt |
| Rút gọn số | [1, tr. 17] | Làm tròn đến số nguyên, trừ chỗ một chữ số thập phân có ích |
| Thanh tiêu đề, trang chủ, menu | [1, tr. 10–11] | Có trên cả ba trang |

**Ngoại lệ có chủ ý.** Biểu đồ đường của chỉ số nhiệt trở không bắt đầu từ 0 vì giá trị bình thường là 1,0. Đường biểu diễn vị trí chứ không phải chiều dài như cột. Biểu đồ nhiệt độ cũng không bắt đầu từ 0, vì 0 °C không có ý nghĩa vận hành.

## 7. Tương tác

| Thao tác | Cách dùng |
|---|---|
| Mở hoặc thu gọn menu lọc | Bấm biểu tượng bộ lọc ở góc trái; bấm mũi tên kép để thu gọn |
| Drill down | Rê chuột vào biểu đồ, bấm mũi tên xuống đôi ở góc trên. Kỳ 7 ngày xuống ngày |
| Tooltip | Rê chuột vào một thanh hoặc một ô để xem mức cảnh báo, việc cần làm và biểu đồ nhỏ của máy. Trên biểu đồ thời gian, tooltip cho biết giờ quá nhiệt, nguyên nhân chính và môi trường |
| Drill-through | Chọn một động cơ trên bản đồ hoặc biểu đồ rồi bấm **Xem chi tiết**, hoặc bấm chuột phải rồi chọn Drill through |
| Lọc chéo | Bấm một thanh hoặc một dòng để lọc phần còn lại của trang |
| Xóa lọc | Bấm phễu gạch chéo, hoặc nút Xóa mọi bộ lọc trong menu |

- Bộ lọc đồng bộ giữa ba trang. Dòng "Đang xem" luôn ghi rõ phạm vi hiện tại.
- Trong Power BI Desktop phải giữ **Ctrl** khi bấm nút; trên bản đã xuất bản thì bấm bình thường.
- Các chỉ số 7, 14 và 30 ngày cuối luôn tính từ ngày cuối của dữ liệu, không đổi theo bộ lọc năm và tháng.

## 8. Bản web

![Trang chủ của bản web](images/web_trang_chu.png)

Bản web dành cho người không chuyên: cùng số liệu với bản Power BI nhưng ít biểu đồ, ít chữ phụ và không dùng thuật ngữ. Một kiểm thử tự động giữ cho các con số chính không bị đổi ngoài ý muốn.

| Điểm khác | Bản Power BI | Bản web |
|---|---|---|
| Cách mở | Cần Power BI Desktop | Trình duyệt bất kỳ, gửi được liên kết tới từng máy |
| Tên trang | Điều hành cảnh báo nhiệt độ; Xu hướng, mùa vụ và dự báo; Chi tiết động cơ | Cảnh báo nhiệt độ động cơ; Xu hướng và dự báo nhiệt độ động cơ; Chi tiết động cơ |
| Thuật ngữ | Quá nhiệt, tắc làm mát, mòn ổ bi, lệch pha điện áp, chỉ số nhiệt trở 1,5 | Quá nóng, tắc gió làm mát, vòng bi mòn, điện không đều, nóng hơn lúc máy còn tốt 48% |
| Ngày tới giới hạn | Khoảng, ví dụ 1–14+ | Ngày dễ xảy ra nhất và ngày sớm nhất |
| Biểu đồ chỉ có ở một bản | Vị trí rủi ro, độ nóng theo tải, chỉ số nhiệt trở, hình phóng to vị trí | Không có |
| Điện thoại | Chưa có bố cục | Các thẻ tự xếp thành một cột |
| Xem số liệu của biểu đồ | Rê chuột | Rê chuột, hoặc bấm **Bảng số** |
| Bấm nút | Giữ Ctrl trong bản Desktop | Bấm bình thường; dùng được bàn phím |
| Màu "Mòn ổ bi" | Hồng `#D65CA8` | Tím đỏ `#A8327A`, vì người mù màu đỏ-xanh khó phân biệt màu hồng với màu "Tắc làm mát" (ΔE 2,2; màu mới đạt 12,6) |
| Khu vực của máy đã điều chuyển (DC-33) | Theo thời điểm đo | Luôn theo khu vực hiện tại |
| Giờ theo nguyên nhân | Cả đợt tính vào ngày bắt đầu | Tính vào ngày thật sự nóng, nên cột luôn khớp chú thích |
| Mũi tên xấu đi | Đỏ | Xanh đậm; đỏ chỉ dành cho con số nguy hiểm |
| Màu "Quá tải" | Vàng `#E09600` | Tím `#6A3FB5`, để không lẫn với mức Cao |
| Màu "Lệch pha điện áp" | Giữ như cũ | Xanh ngọc `#1A9BA8`. Màu xanh dương cũ của bản web khó phân biệt với màu tím (ΔE 4,9) và trùng màu mức Theo dõi. Bốn màu nguyên nhân nay cách nhau ít nhất ΔE 10,1 với người mù màu |
| Màu bốn mức cảnh báo | Đỏ, vàng cam, xanh dương, xám | Đỏ `#C62828`, cam `#F07C00`, vàng `#F5C400`, xanh lá `#4C9A6A`; mỗi mức cần chú ý có thêm hình riêng (tam giác, thoi, tròn lớn) và nhãn mã máy |
| Bản đồ | Tỉ lệ cố định | Giãn theo chiều cao để kín khung, chữ và biểu tượng không méo; đường đi màu xanh dương |
| Nút quay lại | Trong trang | Mũi tên trên dải tiêu đề, có ở trang Dự báo và Từng máy |
| Nút lọc khi thu gọn | Chỉ có biểu tượng | Biểu tượng kèm chữ |
| Bản đồ trên điện thoại | Chưa có bố cục | Phóng to, vuốt ngang; tự cuộn tới máy đang xem |
| Chân trang | Nguồn dữ liệu, nguồn biểu tượng, số trang | Chỉ nguồn biểu tượng |
| Menu lọc | Che phần bên trái | Đẩy nội dung sang phải khi cửa sổ rộng từ 1280 px; nút lọc ghi số bộ lọc đang dùng |

**Tương tác theo khuôn Power BI.** Các thao tác của bản web chỉ dùng những gì Power BI làm được, để có thể dựng lại y hệt [4]–[6].

| Thao tác | Trên bản web | Cách dựng trong Power BI |
|---|---|---|
| Drill-down | Ba nút ở góc biểu đồ: ↑ lên một cấp, ↓ bật chế độ drill, ⇊ sang cấp tiếp theo. Bấm chuột phải vào cột cũng có các lệnh này | Phân cấp Tuần > Ngày trên trục X; tắt nút Expand all |
| Lọc chéo | Bấm máy, khu vực, mức, tuần, tháng, khung giờ, lý do, ngày hoặc dòng nhật ký; cả trang đổi theo, phần đang chọn tô đậm | Edit interactions: Highlight cho biểu đồ cột, Filter cho thẻ, bảng và biểu đồ đường |
| Vùng xanh trên đường nhiệt độ | Đánh dấu những ngày đang chọn, vẫn giữ các ngày xung quanh | Bảng ngày riêng cho trục X, thêm measure đánh dấu ngày đang chọn |
| Máy trên biểu đồ nhiệt độ | Tự chuyển sang máy nóng nhiều giờ nhất trong phần đang chọn | Measure dùng TOPN |
| Drill-through | Bấm chuột phải vào máy, chọn Drill through, rồi chọn trang | Đặt mã động cơ vào ô Drill through của hai trang Dự báo và Từng máy |
| Nút Xem chi tiết | Mờ cho tới khi chọn đúng một máy | Nút có Action là Drill through |
| Tooltip của biểu đồ | Từng dòng gồm tên trường và giá trị | Tooltip mặc định, thêm measure vào ô Tooltips |
| Tooltip của máy | Trang nhỏ 320 × 240, không bấm được bên trong | Trang ẩn loại Tooltip |

## 9. Trước và sau

| | Dashboard cũ | Dashboard mới |
|---|---|---|
| Câu hỏi được trả lời | Nhiệt độ hiện tại là bao nhiêu? | Cần xử lý máy nào, làm gì? |
| Ngưỡng | 100 °C cho mọi máy | Theo cấp cách điện tại thời điểm đo |
| Đơn vị đếm | 19.629 lần vượt ngưỡng | 853 đợt quá nhiệt |
| Màu đỏ | Mọi dòng | Chỉ mức khẩn cấp và giới hạn cách điện |
| Nhận xét | Không có | Đầu mỗi trang |
| Nhìn về phía trước | Không có | Dự báo 14 ngày, kèm khoảng 80% |
| Vị trí máy | Không có | Bản đồ, đường đi và tủ cắt điện |

## 10. Kế hoạch thử với người dùng

Mời 5 người trực, mỗi người 10 phút, dùng cả hai bản theo thứ tự xáo trộn:

1. "Máy nào cần xử lý trước?" Đo thời gian và đúng sai.
2. "Phải làm gì với máy đó?" Ghi câu trả lời.
3. "Vì sao máy đó nóng?" Ghi các bước bấm.

Đạt nếu ít nhất 4 trong 5 người trả lời đúng câu 1 trong 10 giây trên bản mới. Thử nghiệm này **chưa được thực hiện**.

## Tài liệu tham khảo

[1] InfoCepts, *Guide to Becoming a Data Storyteller*. Số trang in trên tài liệu.

[2] OpenStax, *Psychology 2e*, 2020.

[3] C. N. Knaflic, *Storytelling with Data*, 2015. Số trang in trên tài liệu.

[4] Microsoft Learn, *Drill mode in Power BI*, <https://learn.microsoft.com/en-us/power-bi/consumer/end-user-drill>.

[5] Microsoft Learn, *Drillthrough in Power BI reports*, <https://learn.microsoft.com/en-us/power-bi/create-reports/desktop-drillthrough>.

[6] Microsoft Learn, *Report page tooltips*, <https://learn.microsoft.com/en-us/power-bi/create-reports/desktop-tooltips>.
