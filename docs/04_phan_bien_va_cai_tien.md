---
title: "Phản biện và cải tiến dashboard"
lang: vi
---

## Tóm tắt

Tài liệu đặt 30 câu hỏi mà người dùng thật và người phản biện có thể hỏi, rồi trả lời bằng số liệu trong kho. Kết quả: **6 câu** bản v4 đã trả lời được, **18 câu** dẫn tới sửa trong bản v5, **1 câu** được giải quyết ở bản web, **5 câu** còn mở vì cần dữ liệu hoặc người dùng thật.

Phát hiện quan trọng nhất: **dự báo theo ngày không thấy trước quá tải đột ngột.** Trong 35 lần máy chạm giới hạn, 28 lần do quá tải, và chỉ 6 trong 28 lần đó có mức Cao hoặc Khẩn cấp trong 7 ngày trước. Bản v4 không nói điều này; bản v5 nói ngay trên trang chủ.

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

## 3. Cách tính

- **Lần chạm giới hạn:** ngày có biên nhiệt dưới 0 mà 14 ngày trước đó không chạm, từ 17/01/2025 đến 30/11/2026. Nguyên nhân lấy từ đợt quá nhiệt của ngày đó. Ngoài 28 lần quá tải và 5 lần tắc làm mát còn 1 lần mòn ổ bi và 1 lần chưa xác định.
- **Báo trước:** máy có mức Cao hoặc Khẩn cấp ít nhất một ngày trong 7 ngày trước.
- **Câu 22, 52/59:** đếm theo từng lần chạm cách nhau trên 12 giờ, nên mẫu số khác 35.
- **Cảnh báo sớm trong ngày** cũng báo dư: 125 lần báo, 68 lần chạm thật.
