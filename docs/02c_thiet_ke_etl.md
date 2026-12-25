---
title: "Thiết kế ETL"
lang: vi
---

## Tóm tắt

ETL gồm chín bước, chạy bằng `python -m motor_dw etl`, mất khoảng 13 giây. Bước kiểm tra đứng trước bước xuất: dữ liệu sai không tới được dashboard.

## 1. Các bước

| Bước | Việc làm | Tệp |
|---|---|---|
| `extract_oltp` | Sao chép 7 bảng SQLite vào schema `src` | `etl/pipeline.py` |
| `staging` | Đọc CSV nén (`.csv.gz`), bỏ trùng, lọc giá trị sai | `01_staging.sql` |
| `dimensions` | Tạo 5 bảng chiều, SCD loại 2 cho động cơ | `02_dimensions.sql` |
| `facts` | Tạo 5 bảng sự kiện, chẩn đoán nguyên nhân | `03_facts.sql` |
| `forecast` | Dự báo nhiệt độ đỉnh 14 ngày, thử lại trên quá khứ | `03b_forecast.sql` |
| `status` | Báo sớm tăng nhiệt đột ngột theo tải hiện tại, xếp mức cảnh báo và hạn sửa từng ngày | `03c_status.sql` |
| `motor_detail` | Dấu hiệu chẩn đoán, điểm tải và nhật ký cho trang động cơ | `03d_motor_detail.sql` |
| `checks` | Chạy 12 kiểm tra; sai một kiểm tra thì dừng | `04_checks.sql` |
| `export` | Ghi 16 tệp Parquet | `etl/pipeline.py` |

## 2. Làm sạch

| Lỗi | Số dòng | Xử lý | Lý do |
|---|---:|---|---|
| Trùng động cơ và thời điểm | 8.060 | Giữ một bản | Gateway gửi lại |
| Nhiệt độ −999 hoặc 850 °C | 3.238 | Gán NULL cho pha lỗi | Mã lỗi, ngoài dải −40 đến 250 °C |
| Mất cả ba pha | 16.175 | Giữ dòng, nhiệt độ NULL | Không đoán giá trị thay người vận hành |

Số lượng từng lỗi được ghi vào `etl.quality_event`. Nhiệt độ đại diện là **pha nóng nhất**, vì điểm nóng nhất quyết định tuổi thọ cách điện.

## 3. Ánh xạ nguồn và đích

| Cột đích | Nguồn | Quy tắc |
|---|---|---|
| `fact_reading.winding_c` | `winding_u_c`, `winding_v_c`, `winding_w_c` | Lớn nhất trong các pha hợp lệ |
| `fact_reading.motor_key` | `motor_code`, `reading_ts` | Phiên bản có hiệu lực lúc đo |
| `dim_motor.building`, `site_x_m`, `site_y_m`, `isolation_panel` và các cột vị trí khác | `mount_position` | Nối theo `position_code` của từng phiên bản động cơ |
| `fact_reading.severity_key` | `winding_c`, ngưỡng trong `dim_motor` | 2 nếu ≥ nguy hiểm, 1 nếu ≥ cảnh báo, còn lại 0 |
| `fact_reading.margin_c` | `limit_c`, `winding_c` | Giới hạn trừ nhiệt độ |
| `fact_motor_hour.warning_minutes` | `severity_key` | Số lần đo mức 1 × 10 phút |
| `fact_legacy_alert.is_actionable` | `alert_log`, đợt quá nhiệt | Đúng nếu khoảng thời gian giao nhau |
| `fact_legacy_alert.ack_minutes` | `raised_at`, `acknowledged_at` | Hiệu, tính bằng phút |

## 4. Bốn quy tắc nghiệp vụ chính

### Chỉ số nhiệt trở

Tổn hao của động cơ được xấp xỉ bằng 25% cố định cộng 75% tỷ lệ với bình phương tải. Độ tăng nhiệt chuẩn hóa là:

$$r = \frac{T_{\text{cuộn dây}} - T_{\text{môi trường}}}{0{,}25 + 0{,}75\,(\text{tải}/100)^2}$$

Chỉ số nhiệt trở bằng $r$ chia cho trung vị của $r$ trong 10 ngày đầu, chỉ tính khi máy chạy từ 40% tải. Dùng 10 ngày đầu để chỉ số không nhìn trước tương lai.

### Gộp đợt quá nhiệt

Các lần đo vượt ngưỡng cách nhau không quá 60 phút thuộc cùng một đợt. Cách này loại hiện tượng nhiệt độ dao động quanh ngưỡng tạo ra hàng chục cảnh báo cho một sự việc.

### Chẩn đoán nguyên nhân

Xét theo thứ tự, dấu hiệu đặc hiệu trước:

| Thứ tự | Điều kiện trung bình trong đợt | Nguyên nhân |
|---:|---|---|
| 1 | Tải ≥ 102% | Quá tải |
| 2 | Lệch pha điện áp ≥ 2% | Lệch pha điện áp |
| 3 | Độ rung ≥ 3,5 mm/s | Mòn ổ bi |
| 4 | Chỉ số nhiệt trở ≥ 1,15 | Tắc làm mát |
| 5 | Còn lại | Chưa xác định |

Đối chiếu với kịch bản mô phỏng, luật khớp 624 trong 649 đợt có kịch bản (96%). Cả 25 đợt không khớp đều được để "Chưa xác định", không đợt nào bị gán nhầm sang nguyên nhân khác. Ngoài ra có 23 đợt không nằm trong kịch bản nào: 16 đợt "Chưa xác định", 7 đợt "Quá tải". Mức khớp này **không phản ánh độ chính xác ngoài thực tế**, vì bộ sinh dữ liệu và luật dùng cùng dạng mô hình vật lý.

### Dự báo nhiệt độ đỉnh

Mỗi động cơ được xếp vào một trong hai nhóm, dựa trên 10 ngày cuối:

| Nhóm | Điều kiện | Cách dự báo 14 ngày tới |
|---|---|---|
| Đang nóng dần | Chỉ số nhiệt trở tăng trên 0,1 trong 10 ngày, tương quan với thời gian trên 0,8 | Kéo dài đường thẳng của chỉ số nhiệt trở, rồi đổi ra °C |
| Ổn định | Còn lại | Trung bình nhiệt độ đỉnh của 10 ngày |

Cách này được thử lại trên quá khứ: đứng ở từng ngày, dự báo tới 21 ngày sau rồi so với số đo thật. Lần thử nào có lệnh sửa chữa xen vào thì bỏ, vì dự báo giả định **không ai xử lý máy**.

- **Vì sao dừng ở 14 ngày.** Mức nguy hiểm chỉ cách giới hạn cách điện 10 °C, nên sai số lớn hơn 10 °C thì dự báo không còn giúp ra quyết định. Với máy đang nóng dần, sai số trung bình ở ngày 14 là 8,3 °C và vượt 10 °C từ ngày 17. Dừng ở 14 ngày, tức tròn hai tuần, là chừa một khoảng an toàn:

| Dự báo trước | Sai số của mô hình | Giữ nguyên nhiệt độ ngày cuối |
|---:|---:|---:|
| 1 ngày | 3,5 °C | 4,5 °C |
| 7 ngày | 4,8 °C | 12,5 °C |
| 14 ngày | 8,3 °C | 22,5 °C |
| 17 ngày | 10,5 °C | 25,8 °C |
| 21 ngày | 11,8 °C | 28,0 °C |

- Tính chung 14 ngày, theo số lần thử, dự báo lệch khoảng 5 °C; cách giữ nguyên ngày cuối lệch khoảng 11 °C.
- Càng xa càng ít lần thử (761 lần ở ngày 1, 269 lần ở ngày 14), vì nhiều máy đã được sửa trước đó.
- Với máy ổn định, mô hình chỉ hơn cách đơn giản chưa tới 1 °C: ở ngày 14, sai số là 4,4 °C so với 5,2 °C.
- Khoảng 80% trên biểu đồ lấy từ sai số của chính các lần thử này, tính riêng cho từng nhóm và từng ngày.
- Tổng giờ quá nhiệt của cả nhà máy **không** được dự báo: khi thử lại, mô hình không tốt hơn cách đoán đơn giản.

## 5. Kiểm tra chất lượng

1. Số dòng `fact_reading` bằng số dòng vùng đệm.
2. Không có hai dòng cùng động cơ và thời điểm.
3. Phút quá nhiệt theo giờ khớp chi tiết.
4. Phút quá nhiệt theo đợt khớp chi tiết.
5. Mỗi động cơ có đúng một phiên bản hiện hành.
6. Không mất cảnh báo cũ khi nối với SCD loại 2.
7. Không mất lệnh bảo trì khi nối với SCD loại 2.
8. Mỗi động cơ có đủ 14 ngày dự báo.
9. Mỗi động cơ có đúng một mức cảnh báo ở ngày cuối.
10. Nhật ký động cơ có đủ mọi đợt quá nhiệt, cảnh báo sớm và lệnh bảo trì.
11. Mỗi phiên bản động cơ có vị trí nằm đúng khu vực.
12. Không có hai động cơ cùng một vị trí hiện hành.

## 6. Kiểm thử

Bộ kiểm thử `pytest` có 39 ca, chạy trên dữ liệu sinh riêng trong thư mục tạm. Các ca quan trọng: SCD loại 2 giữ lịch sử, mức độ khớp ngưỡng, trung bình theo giờ khớp chi tiết, lỗi chất lượng chặn được bước xuất, và dự báo có đủ ngày cho mọi động cơ.

## 7. Khóa và giá trị thiếu

Khóa ngoại trong bảng sự kiện không bao giờ NULL [1, tr. 42]. Nguyên nhân không rõ trỏ tới dòng "Chưa xác định" (khóa 0) trong `dim_cause`.

## 8. Giới hạn hiện tại

- Dữ liệu dài 23 tháng, chưa đủ hai năm trọn. Mùa vụ thấy được là do bộ sinh dữ liệu đặt ra, chỉ dùng để minh họa cách phân tích.
- Nạp lại toàn bộ, chưa nạp tăng dần. Khi cần, dùng ngày cuối trong `fact_reading` làm mốc và nạp lại 2 ngày gần nhất để bắt dữ liệu đến muộn.
- Đợt vắt qua ngày thay đổi thông số được gán cho phiên bản cũ.

## Tài liệu tham khảo

[1] R. Kimball, M. Ross, *The Data Warehouse Toolkit*, ấn bản 3, 2013. Số trang in trên tài liệu.
