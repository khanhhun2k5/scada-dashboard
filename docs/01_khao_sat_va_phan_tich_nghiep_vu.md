---
title: "Khảo sát và phân tích nghiệp vụ: dashboard cảnh báo nhiệt độ động cơ"
lang: vi
---

## Tóm tắt

Dashboard hiện có dùng một ngưỡng 100 °C cho mọi động cơ. Trong sáu tháng, từ 06/2026 đến 11/2026, nó phát 5.962 cảnh báo, chỉ 133 cảnh báo (2,2%) trùng với quá nhiệt thật. Đề xuất: đặt ngưỡng theo cấp cách điện, gộp các lần vượt ngưỡng thành đợt, và để trang đầu trả lời câu hỏi "cần xử lý máy nào, làm gì".

**Phạm vi giả định.** Nhà máy xi măng, 40 động cơ điện, dashboard hiện có, vai trò người dùng và mọi số liệu đều là giả định hoặc mô phỏng. Chưa có phỏng vấn thực tế. Các mục cần kiểm chứng nằm ở phần 9.

**Khoảng thời gian.** Tài liệu này khảo sát sáu tháng 06/2026 đến 11/2026. Kho dữ liệu và dashboard mới có thêm dữ liệu mô phỏng từ 01/2025, để so được với cùng kỳ và xem mùa vụ, nên tổng số trên dashboard lớn hơn các số ở đây.

## 1. Bối cảnh

Nhà máy có bốn khu: Nghiền (12 động cơ), Lò nung (10), Đóng bao (10), Khí nén và bơm (8). Cảm biến ghi nhiệt độ ba pha cuộn dây, ổ bi, môi trường, tải, dòng điện và độ rung mỗi 10 phút.

Cuộn dây quá nóng làm lớp cách điện lão hóa nhanh, dẫn tới cháy máy và dừng dây chuyền. Mỗi cấp cách điện chịu được một mức nhiệt khác nhau:

| Cấp | Giới hạn (IEC 60085) | Ngưỡng nguy hiểm | Ngưỡng cảnh báo |
|---|---:|---:|---:|
| B | 130 °C | 120 °C | 105 °C |
| F | 155 °C | 145 °C | 130 °C |
| H | 180 °C | 170 °C | 155 °C |

Hai ngưỡng vận hành là giả định của dự án: thấp hơn giới hạn 10 °C và 25 °C. Kỹ sư điện cần duyệt trước khi áp dụng.

## 2. Người dùng và quyết định họ phải ra

| Vai trò | Khi nào xem | Quyết định | Câu hỏi |
|---|---|---|---|
| Trưởng ca | Đầu ca, khi có cảnh báo | Kiểm tra máy nào trước | Máy nào đang nguy hiểm, cần làm gì? |
| Kỹ sư bảo trì | Hằng ngày | Lên lịch vệ sinh, thay ổ bi | Vì sao nóng, có lặp lại không? |
| Quản đốc | Hằng tuần | Phân bổ người và ngân sách | Quá nhiệt tăng hay giảm, do đâu? |

Trưởng ca là người dùng chính: họ có ít thời gian nhất và chịu hậu quả trực tiếp khi bỏ sót.

## 3. Quy trình hiện tại

1. Nhiệt độ vượt 100 °C, hệ thống phát cảnh báo và tô đỏ một dòng.
2. Người trực bấm xác nhận. Thời gian chờ trung vị là 19 phút, riêng ca đêm là 31 phút.
3. Người trực tự tra hồ sơ để biết máy thuộc cấp cách điện nào.
4. Nếu thấy nghiêm trọng, họ gọi kỹ sư và mở lệnh bảo trì.

Điểm nghẽn nằm ở bước 1 và bước 3. Hệ thống báo quá nhiều, còn thông tin để phân biệt thật giả lại nằm ở nơi khác.

## 4. Đánh giá dashboard hiện có

![Dashboard hiện có (hình dựng lại theo giả định, dùng dữ liệu mô phỏng)](images/dashboard_cu_gia_dinh.png)

| Vấn đề | Hậu quả với người dùng | Nguyên tắc bị vi phạm |
|---|---|---|
| Mọi dòng trong bảng đều đỏ | Không dòng nào nổi bật | Làm nổi thông tin quan trọng [1, tr. 17] |
| 40 đường màu trong một biểu đồ | Không đọc được máy nào | Đơn giản hóa, bỏ yếu tố thừa [2, tr. 71] |
| Biểu đồ tròn 12 lát, nổi 3D | Không so được các lát | Tối đa 5 nhóm; ưu tiên cột [1, tr. 32] [2, tr. 61] |
| Cột 3D, trục bắt đầu từ 60 | Phóng đại chênh lệch | Cột phải bắt đầu từ 0 [1, tr. 27] |
| Hai trục tung trong một biểu đồ | Gợi ra liên hệ không có thật | Tránh trục phụ [2, tr. 66] |
| Đồng hồ chỉ 6 trong 40 máy, bốn chữ số thập phân | Tốn chỗ, chính xác giả | Tránh chi tiết thừa [1, tr. 17] |
| Nền tối, màu huỳnh quang, đỏ cạnh xanh lá | Mỏi mắt; người mù màu khó phân biệt | Tránh nền và màu chói [1, tr. 14] |
| Nhãn ngày xoay dọc | Phải nghiêng đầu để đọc | Nhãn nằm ngang [1, tr. 27] |
| Không có kết luận hay việc cần làm | Người xem tự suy luận | Có lời kêu gọi hành động [1, tr. 11] |

### Vì sao đây là vấn đề tâm lý, không chỉ thẩm mỹ

- **Phát hiện tín hiệu.** Phát hiện một kích thích lẫn trong nền nhiễu phụ thuộc cả vào tín hiệu lẫn vào nền [3, PDF tr. 160]. Ở đây có khoảng 44 cảnh báo thừa cho mỗi cảnh báo đúng.
- **Mù do không chú ý.** Người ta có thể không thấy một vật hiện rõ trước mắt vì chú ý đang đặt ở chỗ khác [3, PDF tr. 184]. Khi mọi thứ cùng đỏ, màu đỏ mất tác dụng định hướng.
- **Giới hạn trí nhớ ngắn hạn.** George Miller ước lượng sức chứa khoảng 7 ± 2 mục [3, PDF tr. 263]. Không ai giữ được 40 đường và chú giải trong đầu.
- **Duy trì chú ý.** Từ năm 1913, Münsterberg đã xem khả năng giữ chú ý liên tục và cưỡng lại xao nhãng là năng lực cốt lõi của người lái tàu điện [4, PDF tr. 84]. Người trực phòng điều khiển làm một công việc tương tự.

## 5. Mục tiêu

**Câu hỏi thiết kế:** làm sao để trưởng ca biết trong 10 giây máy nào cần xử lý và phải làm gì?

| Mục tiêu | Hiện tại | Đích | Cách đo |
|---|---:|---:|---|
| Tỷ lệ cảnh báo đúng | 2,2% | trên 80% | Cảnh báo giao với đợt quá nhiệt thật |
| Số lần phải xác nhận mỗi ngày | 33 | dưới 3 | Số cảnh báo chia số ngày |
| Thời gian chờ xác nhận | 19 phút | dưới 10 phút | Trung vị |
| Thời gian tìm ra máy cần xử lý | chưa đo | dưới 10 giây | Thử với 5 người trực |

Quy tắc mới tạo 322 đợt trong 183 ngày, tức khoảng 1,8 đợt mỗi ngày, nên đích thứ hai là khả thi.

## 6. Yêu cầu

### Chức năng

| Mã | Yêu cầu | Ưu tiên | Trang đáp ứng |
|---|---|---|---|
| F1 | Hiện số động cơ khẩn cấp và việc cần làm, kèm hạn | Bắt buộc | Điều hành, Chi tiết động cơ |
| F2 | Dùng ngưỡng theo cấp cách điện tại thời điểm đo | Bắt buộc | Mọi trang |
| F3 | Xếp hạng động cơ theo giờ quá nhiệt và khoảng cách tới giới hạn | Bắt buộc | Điều hành (máy cần chú ý), Xu hướng (vị trí rủi ro) |
| F4 | Tách giờ quá nhiệt theo nguyên nhân | Bắt buộc | Xu hướng, mùa vụ và dự báo |
| F5 | Cho thấy máy nào quá nhiệt lặp lại | Nên có | Chi tiết động cơ |
| F6 | So cảnh báo cũ với quá nhiệt thật | Nên có | Một phần: chú thích của biểu đồ thời gian ghi số cảnh báo cũ; tỷ lệ đúng chỉ có trong kho |
| F7 | Xem lịch sử một động cơ so với ngưỡng | Bắt buộc | Chi tiết động cơ |
| F8 | Lọc theo năm, tháng, khu vực, mức cảnh báo và động cơ | Bắt buộc | Mọi trang |
| F9 | Cho thấy xu hướng, mùa vụ và so với cùng kỳ năm trước | Bắt buộc | Xu hướng, mùa vụ và dự báo |
| F10 | Dự báo nhiệt độ đỉnh 14 ngày tới, kèm sai số | Bắt buộc | Xu hướng, mùa vụ và dự báo |
| F11 | Đi từ tổng thể xuống từng máy, từng ngày | Bắt buộc | Mọi trang |
| F12 | Mỗi chỉ số chính cho biết tăng hay giảm so với kỳ trước | Bắt buộc | Mọi trang |
| F13 | Chỉ vị trí chi tiết của máy cần sửa trên bản đồ: công trình, cao độ, tủ cắt điện, đường đi | Bắt buộc | Điều hành |

### Phi chức năng

- Mỗi trang vừa một màn hình 16:9, không cuộn trang.
- Không dùng màu làm cách phân biệt duy nhất.
- Chạy lại ETL cho cùng kết quả; dữ liệu sai thì không được xuất.
- Trạng thái chỉ mới bằng lần nạp gần nhất. Dashboard này **không thay thế** rơ-le bảo vệ nhiệt.

## 7. Chỉ số

| Chỉ số | Định nghĩa | Lưu ý khi đọc |
|---|---|---|
| Giờ quá nhiệt | Tổng thời gian nhiệt độ từ ngưỡng cảnh báo trở lên | Cộng được theo mọi chiều |
| Giờ nguy hiểm | Phần nằm từ ngưỡng nguy hiểm trở lên | Là một phần của giờ quá nhiệt |
| Biên nhiệt | Giới hạn cấp cách điện trừ nhiệt độ cuộn dây | Âm nghĩa là đã vượt giới hạn |
| Chỉ số nhiệt trở | Độ tăng nhiệt chuẩn hóa theo tải, chia cho mức 10 ngày đầu | 1,0 là bình thường |
| Đợt quá nhiệt | Các lần vượt ngưỡng cách nhau không quá 60 phút | Đơn vị đếm thay cho "cảnh báo" |
| Mức cảnh báo | Khẩn cấp: vượt giới hạn trong ngày, dự báo chạm trong 3 ngày, hoặc đang tăng đột ngột vì quá tải. Cao: chạm trong 7 ngày, quá nhiệt từ 12 giờ, hoặc từng cách giới hạn dưới 5 °C trong 7 ngày cuối. Theo dõi: có quá nhiệt trong 7 ngày cuối. Còn lại: Bình thường | Các mốc 3 ngày, 7 ngày, 12 giờ và 5 °C là giả định |
| Nhiệt độ đỉnh dự báo | Nhiệt độ cao nhất trong ngày, dự báo cho 14 ngày tới | Giả định không ai xử lý máy |
| Tỷ lệ cảnh báo đúng | Cảnh báo cũ giao với một đợt quá nhiệt, chia tổng | Chỉ đánh giá hệ thống cũ |

## 8. Phạm vi và tiêu chí nghiệm thu

**Trong phạm vi:** dữ liệu lịch sử, kho dữ liệu, báo cáo Power BI gồm ba trang, dự báo 14 ngày cho từng động cơ. **Ngoài phạm vi:** gửi tin nhắn cảnh báo, dữ liệu thời gian thực, điều khiển động cơ.

Dashboard được chấp nhận khi:

1. Tổng giờ quá nhiệt trên báo cáo khớp với bảng chi tiết trong kho.
2. Cả mười hai kiểm tra chất lượng dữ liệu đều đạt.
3. Ít nhất 4 trong 5 người trực thử nghiệm chỉ đúng máy cần xử lý trong 10 giây.

## 9. Điều cần kiểm chứng

- Ngưỡng cảnh báo và nguy hiểm: hỏi kỹ sư điện và nhà sản xuất động cơ.
- Quan hệ giữa số cảnh báo và thời gian xác nhận: do bộ sinh dữ liệu đặt ra, cần đo trên nhật ký thật.
- Nhu cầu người dùng: phỏng vấn ít nhất hai người mỗi vai trò và quan sát một ca đêm. Đồng cảm với người dùng cụ thể là bước đầu của tư duy thiết kế [5, PDF tr. 3].

## Tài liệu tham khảo

[1] InfoCepts, *Guide to Becoming a Data Storyteller*. Số trang in trên tài liệu.

[2] C. N. Knaflic, *Storytelling with Data*, 2015. Số trang in trên tài liệu.

[3] OpenStax, *Psychology 2e*, 2020.

[4] H. Münsterberg, *Psychology and Industrial Efficiency*, 1913.

[5] Stanford d.school, *Design Thinking Bootleg*, 2018.
