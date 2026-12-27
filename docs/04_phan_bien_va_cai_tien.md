---
title: "Phản biện và cải tiến dashboard"
lang: vi
---

## Tóm tắt

Tài liệu đặt 30 câu hỏi mà người dùng thật và người phản biện có thể hỏi, rồi trả lời bằng số liệu trong kho. Kết quả: **6 câu** bản v4 đã trả lời được, **18 câu** dẫn tới sửa trong bản v5, **1 câu** được giải quyết ở bản web, **5 câu** còn mở vì cần dữ liệu hoặc người dùng thật.

Phát hiện quan trọng nhất: **dự báo theo ngày không thấy trước quá tải đột ngột.** Trong 35 lần máy chạm giới hạn, 28 lần do quá tải, và chỉ 6 trong 28 lần đó có mức Cao hoặc Khẩn cấp trong 7 ngày trước. Bản v4 không nói điều này; bản v5 nói ngay trên trang chủ.

Phần 3 là vòng phản biện thứ hai, làm bằng cách thao tác thật trên bản web. Lỗi nặng nhất: biểu đồ theo ngày có thể ghi một máy nóng 46,7 giờ trong một ngày, và lịch sử của DC-02 dùng sai ngưỡng. Cả hai đã sửa.

Mọi câu hỏi do nhóm tự đặt theo vai trò giả định, chưa phải từ phỏng vấn. Dữ liệu là mô phỏng.

## 1. Ba mươi câu hỏi phản biện

Trạng thái: **Đạt** là v4 đã trả lời được; **Đã sửa** là có thay đổi trong v5, hoặc trong bản web nếu có ghi; **Còn mở** là chưa giải quyết.

### Trưởng ca: phải làm gì ngay bây giờ?

| # | Câu hỏi | Trả lời | Trạng thái |
|---|---|---|---|
| 1 | Tôi có phải dừng DC-15 không? Trang 1 chỉ ghi "vệ sinh ngay", trang 3 lại ghi "Dừng máy". | Có. Hai trang nay cùng ghi dừng máy. | Đã sửa |
| 2 | Ngoài DC-15, tôi còn phải làm gì? | Mở lệnh sửa cho DC-22: máy còn cách giới hạn 9,2 °C, hạn sửa còn 1 ngày, chưa ai nhận. Câu kết luận nay nêu cả hai việc. | Đã sửa |
| 3 | Ai đang giữ việc sửa DC-15? | Tổ cơ điện Lò nung, nhận ngày 27/11. Tên tổ nay có trong thẻ chỉ đường. | Đã sửa |
| 4 | Dừng máy thì mất bao lâu? | Hai lần sửa trước mất 9 và 11 giờ. Thẻ chỉ đường nay ghi "9–11 giờ". | Đã sửa |
| 5 | Máy nằm ở đâu, cắt điện ở tủ nào? | Ô G2, cao độ +12 m, tủ MCC-L1, cách xưởng 410 m. | Đạt |
| 6 | Số "3" trong cột "Chạm sau" là 3 giờ hay 3 ngày? | 3 ngày. Tiêu đề cột nay là "Chạm (ngày)". | Đã sửa |
| 7 | Chỉ có một tổ thợ thì sửa máy nào trước? | DC-15: còn cách giới hạn 0,5 °C và dễ chạm nhất sau 3 ngày. DC-22 là 9,2 °C và 6 ngày, dù bị tắc nặng hơn (chỉ số nhiệt trở 1,9 so với 1,5). | Đạt |
| 8 | Nếu cảm biến hỏng, máy có hiện là "Bình thường" không? | Trước đây có thể, mà không ai biết. Dòng đầu trang nay ghi "40/40 máy có số đo". | Đã sửa |

### Kỹ sư bảo trì: chẩn đoán có đúng không?

| # | Câu hỏi | Trả lời | Trạng thái |
|---|---|---|---|
| 9 | Đỉnh 155 °C, giới hạn 155 °C, sao vẫn "còn cách 1 °C"? | Do làm tròn. Số thật là 154,5 và 0,5. Hai thẻ này nay giữ một chữ số thập phân. | Đã sửa |
| 10 | Nhật ký ghi 159 °C mà "không chạm giới hạn" 155 °C? | 159 là nhiệt độ **dự tính** của cảnh báo sớm, không phải số đo. Nay ghi "Dự tính 159 °C, chưa tới" và để trống cột °C. | Đã sửa |
| 11 | DC-28 từng chạm giới hạn ngày 27/10, sao hồ sơ ghi "Trên 14 ngày"? | Dự báo chỉ theo dõi xu hướng làm mát, không thấy quá tải. Nay ghi "Khi quá tải". | Đã sửa |
| 12 | Máy nào "Bình thường" hôm nay nhưng vẫn dễ nóng đột ngột? | Bốn máy chạm giới hạn vì quá tải trong 90 ngày: DC-06, DC-09, DC-23, DC-28. Ba máy đầu đang ở mức Bình thường. Trang chủ nay liệt kê cả bốn. | Đã sửa |
| 13 | Sao biết DC-15 tắc làm mát chứ không phải quá tải? | Tải bằng 86% ngưỡng, nhiệt trở bằng 129% ngưỡng; ở cùng mức tải, máy nóng hơn tháng đối chứng. | Đạt |
| 14 | Sao nhiệt trở có hai mốc, 1,15 và 1,2? | 1,15 dùng để **chẩn đoán** khi máy đã quá nhiệt; 1,2 là mốc **lên lịch** vệ sinh. Cả hai là giả định, cần kỹ sư duyệt. Dòng phụ nay ghi rõ "ngưỡng chẩn đoán". | Đã sửa |
| 15 | Sửa xong có hết bệnh không? | Hai lần sửa trước đều đưa DC-15 về mức cũ, nhưng máy tắc lại sau khoảng 6 đến 11 tháng. Báo cáo chưa chỉ ra nguyên nhân gốc. | Còn mở |

### Quản đốc: có đáng chi tiền và người không?

| # | Câu hỏi | Trả lời | Trạng thái |
|---|---|---|---|
| 16 | "Tăng 731%" là nhiều thật hay do số gốc nhỏ? | Từ 59 lên 493 giờ. Thẻ nay ghi "▲ 434 giờ" và số cùng kỳ, thay cho phần trăm. | Đã sửa |
| 17 | Tăng do mùa nóng hay do máy? | Do máy: tháng 11/2025 chỉ có 59 giờ, và phần lớn giờ quá nhiệt gần đây là do tắc làm mát. | Đạt |
| 18 | Tháng 12/2026 không có cột, vậy là không quá nhiệt? | Không, là chưa có số liệu. Dòng phụ nay ghi "năm 2026 mới có đến tháng 11". | Đã sửa |
| 19 | Nếu không sửa thì thiệt hại bao nhiêu tiền? | Kho chưa có giá dừng máy hay giá sửa chữa. | Còn mở |
| 20 | Hệ thống mới có báo nhầm như hệ thống cũ không? | Có 16 đợt được dự báo chạm trong 3 ngày: 9 đợt chạm thật trong 7 ngày, 6 đợt được sửa trước đó, 1 đợt là DC-15 hiện tại. Mẫu còn nhỏ. | Đạt |

### Người phân tích: số liệu có tin được không?

| # | Câu hỏi | Trả lời | Trạng thái |
|---|---|---|---|
| 21 | Dự báo sai bao nhiêu? | Với máy đang nóng dần: 3,5 °C ở ngày 1, 8,3 °C ở ngày 14. Dải mờ trên biểu đồ là khoảng 80%. | Đạt |
| 22 | Hệ thống bỏ sót bao nhiêu lần chạm giới hạn? | Mức theo ngày báo trước 5/5 lần do tắc làm mát nhưng chỉ 6/28 lần do quá tải. Cảnh báo sớm trong ngày bắt được 52/59 lần, trung vị trước 70 phút. | Đã sửa |
| 23 | Thay đổi 1 °C có đáng tô đỏ không? | Không, vì nhỏ hơn sai số dự báo. Đỉnh dự báo lệch dưới 4 °C nay ghi "Không đổi", màu xám. | Đã sửa |
| 24 | Dữ liệu dừng ở 30/11 mà biểu đồ ghi "Hôm nay"? | Sai nghĩa khi mở báo cáo vào ngày khác. Nhãn nay là "Số đo cuối". | Đã sửa |
| 25 | Kết quả này có đúng với nhà máy thật không? | Chưa biết. Dữ liệu, ngưỡng và bản đồ đều là giả định. | Còn mở |

### Người dùng và người chấm giao diện

| # | Câu hỏi | Trả lời | Trạng thái |
|---|---|---|---|
| 26 | Người mù màu có phân biệt được các mức không? | Có. Bản đồ và bảng đã dùng hình riêng cho mỗi mức; biểu đồ vị trí rủi ro trước chỉ dùng màu, nay cũng có hình. | Đã sửa |
| 27 | Sao lọc theo năm mà trang chủ không đổi? | Trang chủ luôn là tình trạng ngày cuối. Dòng phạm vi nay ghi "Tình trạng ngày 30/11/2026" thay cho "Mọi tháng". | Đã sửa |
| 28 | Đi hiện trường, tôi xem trên điện thoại được không? | Được, bằng bản web: các thẻ tự xếp thành một cột. Bản Power BI chưa có bố cục cho điện thoại. | Đã sửa (web) |
| 29 | Trưởng ca có tìm ra máy cần sửa trong 10 giây không? | Chưa đo. Kế hoạch thử với 5 người ở tài liệu thiết kế giao diện, phần 10. | Còn mở |
| 30 | Người ở phòng điều khiển có được báo khi không nhìn màn hình không? | Không. Báo cáo không gửi tin nhắn và không thay rơ-le bảo vệ nhiệt. | Còn mở |

## 2. Hướng cải tiến giao diện và quyết định

Mỗi đề xuất được cân nhắc theo ba câu: có đổi quyết định của người xem không, dữ liệu đã có chưa, có giữ được giới hạn ba trang không.

### Đã làm trong v5

| Hướng | Thay đổi | Câu hỏi |
|---|---|---|
| Nói rõ việc phải làm | Câu kết luận nêu cả máy cần dừng và máy cần mở lệnh; thêm tổ phụ trách và thời gian dừng | 1–4 |
| Nói rõ giới hạn của dự báo | Dòng cảnh báo quá tải trên trang chủ; "Khi quá tải" thay cho "Trên 14 ngày" | 11, 12, 22 |
| Sửa số gây hiểu lầm | Một chữ số thập phân, số gốc thay phần trăm, tách số dự tính khỏi số đo | 9, 10, 16, 23 |
| Để màu đỏ chỉ nghĩa là nguy hiểm | Đường dự báo màu xanh đậm; điểm "Bảy ngày cuối" màu xanh; số 0 không còn màu đỏ | 23 |
| Không để thẻ trống khó hiểu | Biểu đồ không có số liệu ghi rõ "Không có giờ quá nhiệt" | 18 |
| Nhãn không đè lên hình | Trục nhiệt độ có khoảng trống phía trên giới hạn; nhãn máy tránh đường đi trên bản đồ | |

### Đã cân nhắc nhưng không làm

| Đề xuất | Lý do |
|---|---|
| Hiện tên cả 40 máy trên biểu đồ vị trí rủi ro | Đã thử: nhãn chồng nhau. Thay bằng tên ba máy cần chú ý ở dòng phụ |
| Thêm trang thứ tư về độ chính xác | Vượt giới hạn ba trang; số liệu nằm ở tài liệu này |
| Tự ghi "dữ liệu cũ N ngày" theo đồng hồ máy | Dữ liệu mô phỏng dừng cố định nên con số sẽ tăng mãi. Nên bật khi nối dữ liệu thật |
| Gộp hai mốc nhiệt trở thành một | Làm đổi kết quả chẩn đoán; cần kỹ sư quyết định |

### Nên làm tiếp, theo thứ tự

1. **Thử với 5 người trực** (câu 29). Đây là cách duy nhất biết giao diện có hiệu quả.
2. **Kỹ sư điện duyệt các ngưỡng** (câu 14, 25).
3. **Thêm giá dừng máy và giá sửa** (câu 19) để quản đốc so được chi phí.
4. **Gửi cảnh báo quá tải trong ngày** (câu 22, 30). Báo cáo xem theo ngày không kịp cho lỗi xảy ra trong khoảng một giờ.

## 3. Phản biện vòng hai: thao tác thật trên bản web

Vòng này không đặt câu hỏi trên giấy mà điều khiển trình duyệt: mở và đổi bộ lọc, bấm cột, rê chuột, dùng phím, chạm trên màn hình điện thoại, mở thẳng liên kết. Mọi lỗi dưới đây đều tái hiện được trước khi sửa.

### Nghiệp vụ

| Phản biện | Bằng chứng | Quyết định |
|---|---|---|
| Dashboard nói máy nào nguy hiểm nhưng không nói việc đã bị bỏ lâu chưa | DC-22 ở mức Cao từ 21/11, sau 10 ngày vẫn chưa có lệnh sửa. Trong 28 lệnh sửa mở sau khi máy lên mức Cao, trung vị chờ là 4 ngày, lâu nhất 20 ngày | Đã sửa: bảng ghi "chờ 10 ngày" |
| Không thấy máy có quan trọng với dây chuyền không | DC-15 và DC-22 thuộc nhóm A, DC-28 thuộc nhóm C, nhưng chỉ trang 3 ghi điều này | Đã sửa: bảng và chú thích ghi nhóm. Thứ tự ưu tiên chưa đổi, vì cách cân nhóm với nhiệt độ là việc của kỹ sư |
| "Dừng DC-15" có phải lệnh dừng không? | DC-15 là truyền động lò. Dashboard chỉ biết nhiệt độ, không biết kế hoạch sản xuất. Thời gian dừng 9–11 giờ chưa gồm làm nguội và sấy lại lò | Còn mở: cần trưởng ca và phòng sản xuất duyệt câu chữ |
| Chưa dừng được thì làm gì? | Theo mô hình nhiệt của dự án, giữ tải DC-15 dưới khoảng 79% (hiện trung bình 86%) thì đỉnh về dưới 130 °C | Chưa đưa lên màn hình: mô hình này cũng chính là mô hình sinh dữ liệu, nên phép tính khớp không chứng minh được gì cho máy thật |
| Định nghĩa mức trong tài liệu thiếu điều kiện | Mã còn hai điều kiện: đang tăng đột ngột, và từng cách giới hạn dưới 5 °C | Đã sửa tài liệu 01 và 03 |
| Yêu cầu F6 ghi "thẻ tỷ lệ cảnh báo đúng", nhưng trang chủ không có thẻ này | Bốn thẻ trang chủ không có thẻ nào về cảnh báo cũ | Đã sửa tài liệu: đáp ứng một phần. Không thêm thẻ, vì trưởng ca không cần nó để hành động |

### Kiến trúc

| Phản biện | Đánh giá |
|---|---|
| Hai bản dashboard, hai bộ công thức (DAX và JavaScript) | Rủi ro lớn nhất về lâu dài: sửa một bên mà quên bên kia. Kiểm thử chỉ so 12 thẻ và 3 câu kết luận của trạng thái mặc định, không so khi có bộ lọc. Nếu phát triển tiếp, nên tính sẵn các chỉ số trong kho hoặc giữ một bản |
| Lược đồ sao giữ đúng lịch sử, nhưng bản web làm mất lịch sử | Bản web chỉ xuất ngưỡng hiện tại của DC-02. **Đã sửa**: xuất ngưỡng theo thời gian |
| Dữ liệu nằm công khai trên GitHub Pages | Chấp nhận được vì là mô phỏng. Có dữ liệu thật thì **không** dùng cách này: trang không có đăng nhập |
| Nạp mỗi ngày một lần | Đủ cho tắc làm mát (tiến triển nhiều ngày), không đủ cho quá tải (khoảng một giờ). Cần luồng cảnh báo riêng, xem tài liệu 02b, phần 7 |

### Bộ lọc

| Lỗi | Sửa |
|---|---|
| Lọc năm 2025 thì dòng phạm vi ghi "Đang xem: năm 2025", nhưng câu kết luận và bốn thẻ vẫn là tháng 11/2026 | Ghi tách: "Kết luận và thẻ: đến 30/11/2026, Biểu đồ: 2025". Menu lọc cũng giải thích điều này |
| Chọn DC-15 rồi lọc khu Đóng bao thì ra trang trống | Danh sách động cơ chỉ còn máy khớp khu vực và mức; lựa chọn không khớp được bỏ |
| Máy đang chọn bị bộ lọc loại ra thì biến mất, rồi tự hiện lại khi bỏ lọc | Bỏ chọn hẳn |
| Menu mở che câu kết luận và thẻ "Động cơ khẩn cấp" | Menu đẩy nội dung sang phải khi cửa sổ rộng từ 1280 px |
| Menu đóng thì không biết đang lọc hay không | Nút lọc hiện số bộ lọc đang dùng |

### Khoan xuống và khoan sang trang

| Lỗi | Sửa |
|---|---|
| Khoan xuống ngày: cột tính cả đợt vào ngày bắt đầu, chú thích tính theo ngày thật. 11 trong 84 ngày lệch nhau từ nửa giờ, nhiều nhất 23 giờ; trong toàn bộ dữ liệu có ngày một máy "nóng" 46,7 giờ | Chia giờ nóng vào đúng ngày. Mỗi giờ nóng thuộc đúng một đợt nên phép chia là chính xác |
| Tiêu đề "12 kỳ 7 ngày" nhưng lọc năm 2025 hiện 13 cột, hai cột đầu cuối thiếu ngày | Đúng 12 kỳ; dòng phụ ghi kỳ nào thiếu ngày |
| Quay lên bằng cách bấm lại một cột bất kỳ; phím không làm được | Nút **Về các kỳ**, dùng được bằng phím |
| Mở thẳng liên kết tới một máy rồi bấm **Quay lại** thì ra khỏi dashboard | Về trang chủ |
| Liên kết sai mã, ví dụ DC-99, lặng lẽ hiện DC-15 | Báo "Không có máy DC-99" |

### Chú thích khi rê chuột

| Lỗi | Sửa |
|---|---|
| "3 động cơ quá nhiệt" nhưng không nói máy nào | Ghi tên ba máy nóng nhất và số giờ |
| Trên điện thoại, chạm vào cột không hiện gì | Chạm để hiện, chạm chỗ khác để ẩn |
| "Giới hạn: 1 đến hơn 14 ngày" khác cách ghi trong bảng | Dùng cùng một cách ghi, kèm ngày dễ chạm nhất |
| "Tải 120,71 %, ngưỡng 102,00 %" chính xác giả | Một chữ số thập phân; riêng nhiệt trở giữ hai chữ số vì ngưỡng là 1,15 |

### Biểu đồ

Lịch sử của DC-02 trước ngày quấn lại 14/09/2026 từng được vẽ với ngưỡng mới 155 và 180 °C, nên trông an toàn hơn thật. Nay vạch ngưỡng đổi bậc đúng ngày: trước đó là 130 và 155 °C.

### Đối chiếu với tiêu chí dựng dashboard HTML

Bộ tiêu chí gồm: thẻ chỉ số, bộ lọc chung, bảng sắp xếp được, tốc độ, in ấn, mở không cần mạng.

| Tiêu chí | Đo được | Kết luận |
|---|---|---|
| 2–4 thẻ chỉ số, 1–3 biểu đồ | Bốn thẻ mỗi trang; trang 2 có bốn biểu đồ, trang 3 có hai biểu đồ | Trang 2 hơn một biểu đồ. Giữ lại vì mỗi biểu đồ trả lời một câu hỏi riêng |
| Bộ lọc đổi mọi biểu đồ cùng lúc | Vẽ lại mất 5–26 ms trên máy phát triển | Đạt |
| Bảng sắp xếp được | Không bảng nào có, kể cả bảng 713 dòng | **Đã sửa**: bấm tiêu đề cột để xếp tăng, giảm, rồi về thứ tự gốc |
| In được | Ba trang in ra 4, 6 và 20 tờ | **Đã sửa**: mỗi trang một tờ A4 ngang. Bảng dài chỉ in các dòng đầu |
| Mở không cần mạng | Không tải tài nguyên nào từ bên ngoài | Đạt |
| Một tệp duy nhất | Gồm nhiều tệp trong `index.html` và `web/` | Chưa đạt: phải gửi cả thư mục hoặc gửi liên kết |

### Rà soát hình thức bản web

Ba trang được chụp ở bốn cỡ màn hình (390, 820, 1366 và 1920 px); màu được đo bằng công cụ.

| Phát hiện | Cách sửa |
|---|---|
| Màu "Quá tải" và "Lệch pha điện áp" gần như một với người mù màu (ΔE 4,9) | Đổi hai màu; mọi cặp trong bốn nguyên nhân đạt ít nhất ΔE 10,1 |
| Chữ trên bản đồ chỉ khoảng 5 px ở điện thoại | Bản đồ rộng 680 px, vuốt ngang, tự cuộn tới máy đang xem |
| Hai nút lọc chỉ có biểu tượng, khó đoán | Thêm chữ dưới biểu tượng |
| Hình phóng to cắt mất nhãn máy ở mép | Khung nhìn tính theo đúng tỉ lệ của thẻ |
| Mức thay đổi nằm xa con số trên màn hình rộng | Đặt ngay cạnh con số |
| Màn hình 1920 px còn nhiều khoảng trắng quanh bản đồ và bảng | Cột bản đồ rộng thêm; bảng cao vừa đủ nội dung |
| Nút "Bảng số" và tên máy trong bảng thấp hơn 24 px | Cao ít nhất 24 px |
| Lưới nét đứt dễ lẫn với vạch ngưỡng và dự báo | Lưới nét liền, nhạt |

### Bỏ phần thừa trên bản web

Mỗi phần phải trả lời được câu hỏi: người không chuyên mất gì nếu bỏ nó?

| Đã bỏ | Lý do |
|---|---|
| Biểu đồ vị trí rủi ro | Chỉ ba máy đáng chú ý, và cả ba đã có trong bảng ở trang chủ |
| Biểu đồ độ nóng theo tải | Cùng kết luận với phần dấu hiệu bất thường |
| Biểu đồ chỉ số nhiệt trở | Đã có một con số trên thẻ và một dấu hiệu bất thường |
| Hình phóng to vị trí máy | Lặp lại bản đồ ngay bên cạnh |
| Tọa độ, GPS, cao độ, nhóm quan trọng, hãng sản xuất | Không giúp quyết định việc cần làm |
| Hầu hết dòng chú thích dưới tiêu đề | Tiêu đề đã nói đủ |

Vẫn giữ ngày sớm nhất có thể tới giới hạn và danh sách máy dễ nóng đột ngột, vì bỏ đi sẽ khiến người xem yên tâm nhầm.

### Đã cân nhắc nhưng không làm

| Đề xuất | Lý do |
|---|---|
| Chuyển sang thư viện Chart.js | Phải tải từ mạng ngoài, làm mất khả năng mở ngoại tuyến. Biểu đồ hiện tại đã đủ nhanh |
| Biểu đồ vành khuyên cho nguyên nhân | Khó so các phần gần bằng nhau; cột chồng theo tuần còn cho thấy thay đổi theo thời gian |
| Bấm cột tháng để lọc cả trang | Biểu đồ sẽ chỉ còn một cột, mất phép so cùng kỳ. Menu lọc đã có tháng |
| Lưu bộ lọc trong địa chỉ trang | Tiện khi chia sẻ, nhưng chưa có người dùng nào cần. Làm sau thử nghiệm với người trực |
| Tự động thêm số phiên bản vào tệp JavaScript | Người mở trang ngay lúc đăng bản mới có thể gặp tệp cũ trong vài phút; tải lại là hết |

### Bản Power BI

Vòng này đọc cấu hình trong tệp, **chưa sửa và chưa thao tác** trên bản Power BI. Theo cấu hình: năm slicer đồng bộ giữa ba trang, khoan sang trang và hai trang chú thích đã được thiết lập. Hai điểm cần sửa bằng Power BI Desktop:

1. Biểu đồ theo tuần vẫn dùng độ đo "Giờ theo đợt 12 kỳ", nên nhiều khả năng lệch theo ngày như bản web trước khi sửa.
2. Dòng "Đang xem" cần tách phạm vi của thẻ và của biểu đồ.

## 4. Cách tính

- **Lần chạm giới hạn:** ngày có biên nhiệt dưới 0 mà 14 ngày trước đó không chạm, từ 17/01/2025 đến 30/11/2026. Nguyên nhân lấy từ đợt quá nhiệt của ngày đó. Ngoài 28 lần quá tải và 5 lần tắc làm mát còn 1 lần mòn ổ bi và 1 lần chưa xác định.
- **Báo trước:** máy có mức Cao hoặc Khẩn cấp ít nhất một ngày trong 7 ngày trước.
- **Câu 22, 52/59:** đếm theo từng lần chạm cách nhau trên 12 giờ, nên mẫu số khác 35.
- **Cảnh báo sớm trong ngày** cũng báo dư: 125 lần báo, 68 lần chạm thật.
