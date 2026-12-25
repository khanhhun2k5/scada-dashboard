---
title: "Thiết kế OLAP"
lang: vi
---

## Tóm tắt

Khối phân tích có năm chiều và bốn nhóm số đo. Nó tồn tại ở hai nơi: SQL trong kho để kiểm chứng, và mô hình Power BI để tương tác. Hai nơi cùng cho 3.404 giờ quá nhiệt, từ 01/2025 đến 11/2026.

## 1. Chiều và phân cấp

| Chiều | Phân cấp từ trên xuống | Dùng để |
|---|---|---|
| Thời gian | Năm, tháng, kỳ 7 ngày, ngày | Tìm xu hướng, mùa vụ |
| Giờ | Ca, khung 4 giờ, giờ | Tìm khung giờ nóng |
| Động cơ | Khu vực, động cơ | Tìm nơi tập trung |
| Cấp cách điện | Cấp, động cơ | Đánh giá ngưỡng |
| Nguyên nhân | Nguyên nhân | Chọn hành động |

Kỳ 7 ngày được tính lùi từ ngày dữ liệu cuối, để kỳ cuối luôn đủ 7 ngày. Một kỳ có thể vắt qua hai tháng. Vì vậy mỗi cấp là một cách gộp riêng trên cùng các ngày; tổng ở mọi cấp vẫn bằng nhau.

## 2. Số đo và tính cộng được

| Số đo | Tính chất | Cách tổng hợp đúng |
|---|---|---|
| Phút cảnh báo, phút nguy hiểm | Cộng được theo mọi chiều | SUM |
| Số đợt, số cảnh báo | Cộng được theo mọi chiều | COUNT |
| Nhiệt độ trung bình, chỉ số nhiệt trở | Không cộng được | Tổng chia số lần đo |
| Nhiệt độ cao nhất, biên nhiệt nhỏ nhất | Không cộng được | MAX, MIN |
| Nhiệt độ đỉnh dự báo | Không cộng được | MAX |
| Thời gian xác nhận | Không cộng được | Trung vị trên chi tiết |
| Tỷ lệ cảnh báo đúng | Không cộng được | Chia hai tổng, không lấy trung bình các tỷ lệ |

## 3. Các phép OLAP

Truy vấn nằm trong `sql/olap` và đều được kiểm thử tự động.

| Phép | Truy vấn | Câu hỏi | Kết quả |
|---|---|---|---|
| Cuộn lên | `rollup_khu_vuc_dong_co` | Khu nào quá nhiệt nhiều nhất? | Lò nung 2.058 giờ, 60% toàn nhà máy |
| Khối đầy đủ | `cube_khu_vuc_thang_ca` | Tổng theo mọi tổ hợp khu, tháng, ca trong 2026? | Lò nung có nhiệt độ trung bình cao nhất, 99 °C |
| Cắt lát | `slice_lo_nung` | Lò nung theo tháng ra sao? | Cao nhất vào tháng 11/2026, 446 giờ; kế tiếp là tháng 6/2025, 245 giờ |
| Khối con | `dice_cap_f_ca_dem` | Cấp F, ca đêm, tháng 9 đến 11 năm 2026? | Lò nung cao nhất, 32 giờ trong tháng 11 |
| Khoan sâu | `drill_down_dc15` | DC-15 trong tuần cuối? | Chỉ số nhiệt trở tăng từ 1,45 lên 1,51 |
| Xoay | `pivot_nguyen_nhan_khu_vuc` | Nguyên nhân nào ở khu nào? | Tắc làm mát ở Lò nung: 1.927 giờ |
| Khoan ngang | `drill_across_canh_bao_va_dot` | Cảnh báo so với đợt thật? | Lò nung: 4.114 cảnh báo, 296 đợt |

Ví dụ phép cuộn lên:

```sql
SELECT coalesce(m.area_name, 'Toàn nhà máy') AS khu_vuc,
       coalesce(m.motor_code, 'Tổng') AS dong_co,
       round(sum(f.warning_minutes + f.critical_minutes) / 60, 1) AS gio_qua_nhiet
FROM dw.fact_motor_hour f
JOIN dw.dim_motor m USING (motor_key)
GROUP BY ROLLUP (m.area_name, m.motor_code);
```

Phép khoan ngang tổng hợp **từng bảng sự kiện trước**, rồi mới nối qua chiều dùng chung. Nối thẳng hai bảng sự kiện sẽ nhân số dòng và làm sai tổng.

## 4. Mô hình trong Power BI

- Quan hệ một-nhiều, lọc một chiều từ bảng chiều sang bảng sự kiện.
- 183 độ đo nằm trong bảng `Chỉ số`, gồm độ đo số liệu và độ đo cho giao diện (câu nhận xét, mũi tên tăng giảm, màu). Cột khóa và cột tổng trung gian được ẩn.
- Tắt bảng ngày tự động; dùng `dim_date`.

| Độ đo | DAX |
|---|---|
| Giờ quá nhiệt | `DIVIDE(SUM(fact_motor_hour[warning_minutes]) + SUM(fact_motor_hour[critical_minutes]), 60) + 0` |
| Chỉ số nhiệt trở | `DIVIDE(SUM(fact_motor_hour[cooling_index_sum]), SUM(fact_motor_hour[cooling_index_readings]))` |
| Tỷ lệ cảnh báo đúng | `DIVIDE([Cảnh báo đúng], [Cảnh báo cũ])` |
| Động cơ khẩn cấp | `CALCULATE([Số động cơ], KEEPFILTERS(dim_motor[thu_tu_muc] = 1)) + 0` |

Mức cảnh báo là cột tính `dim_motor[muc_canh_bao]`, nên dùng được làm bộ lọc và chú giải.

### Khoan trên dashboard

| Thao tác | Nơi dùng | Đường đi |
|---|---|---|
| Khoan xuống (drill down) | Giờ quá nhiệt theo tuần và nguyên nhân | Kỳ 7 ngày, rồi ngày |
| Khoan sang trang (drill-through) | Bản đồ và biểu đồ có động cơ hoặc khu vực | Sang trang Chi tiết động cơ, giữ nguyên bộ lọc |

## 5. Lưu ý khi đọc số

- Giờ theo nguyên nhân được tính theo **ngày bắt đầu đợt**. Khi lọc một tháng, tổng này có thể lệch nhẹ so với giờ quá nhiệt theo giờ thực tế. Không lọc thì hai tổng bằng nhau.
- Các độ đo "7 ngày cuối", "14 ngày cuối" và "30 ngày cuối" luôn tính từ ngày cuối của dữ liệu, không đổi theo bộ lọc năm và tháng.
- Mũi tên tăng giảm so 7 ngày cuối với 7 ngày liền trước, riêng thẻ 30 ngày so với cùng kỳ năm 2025. Kỳ trước bằng 0 thì ghi "từ 0", vì không tính được phần trăm.
