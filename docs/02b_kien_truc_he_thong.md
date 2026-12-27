---
title: "Kiến trúc hệ thống: kho dữ liệu và đường ống dữ liệu"
lang: vi
---

## Tóm tắt

Hệ thống nạp theo lô, một chiều: nguồn, vùng đệm, kho dữ liệu, tệp Parquet, Power BI. Kho dùng lược đồ sao chạy trên DuckDB, đủ cho 40 động cơ trên một máy tính. Phần 7 nêu mốc cần đổi sang kiến trúc lớn hơn.

![Luồng dữ liệu từ nguồn tới người dùng](images/kien_truc_he_thong.png)

## 1. Yêu cầu và ước lượng tải

| Hạng mục | Giá trị |
|---|---|
| Số bản ghi | 40 động cơ × 144 lần đo mỗi ngày × 699 ngày = 4.026.240 (chưa kể bản ghi trùng) |
| Dung lượng nguồn | 99 MB CSV nén gzip cho 23 tháng, khoảng 0,14 MB mỗi ngày |
| Dung lượng kho | 523 MB (gồm cả vùng đệm); Parquet xuất ra 16 MB; tệp .pbix 21 MB |
| Thời gian ETL | Khoảng 10 giây trên máy phát triển |
| Độ trễ chấp nhận | Một lần nạp mỗi ngày |
| Ràng buộc | Một người vận hành, không có máy chủ |

## 2. Các lớp

| Lớp | Schema hoặc vị trí | Trách nhiệm | Không được làm |
|---|---|---|---|
| Nguồn | `data/raw`, `data/oltp` | Giữ nguyên dữ liệu gốc | Sửa dữ liệu |
| Đệm | `src`, `stg` | Sao chép, làm sạch | Áp quy tắc nghiệp vụ |
| Kho | `dw` | Lược đồ sao, quy tắc nghiệp vụ | Đọc thẳng từ nguồn |
| Giám sát | `etl` | Nhật ký lô, lỗi dữ liệu, kết quả kiểm tra | Chứa dữ liệu nghiệp vụ |
| Phân phối | `data/warehouse/powerbi` | Tệp Parquet cho BI | Chứa phép tính riêng |
| Trình bày | `dashboard/*.pbix`; `index.html` và `web/` | Độ đo (DAX hoặc JavaScript), biểu đồ | Làm sạch dữ liệu |

## 3. Tổ chức mã nguồn

```
src/motor_dw/
  config.py          Đường dẫn, cấp cách điện, tham số
  simulation/        Bộ sinh dữ liệu nguồn; site_plan.py giữ mặt bằng và chỗ lắp giả định
  site_map.py        Vẽ mặt bằng thành SVG cho bản đồ
  web_export.py      Gộp Parquet thành web/data.js cho bản web
  etl/pipeline.py    Điều phối và chạy SQL
  olap.py            Đọc truy vấn OLAP có tên
sql/oltp/            Lược đồ nguồn CMMS
sql/warehouse/       Đệm, chiều, sự kiện, dự báo, chi tiết động cơ, kiểm tra
sql/olap/            Truy vấn phân tích
```

- `simulation` và `etl` **không gọi lẫn nhau**; chúng chỉ gặp nhau qua tệp dữ liệu. Có dữ liệu thật thì thay `data/raw`, ETL không phải sửa.
- Phép biến đổi nằm trong SQL. Python chỉ điều phối, nên người biết SQL đọc được toàn bộ quy tắc.
- Kịch bản sự cố (`fault_truth.csv`) chỉ dùng để kiểm định. ETL không đọc tệp này.

## 4. Mô hình kho dữ liệu

Thiết kế theo bốn bước của Kimball: chọn quy trình, khai báo hạt, chọn chiều, chọn số đo [1, tr. 38].

![Lược đồ sao trong Power BI](images/luoc_do_sao.png)

### Ma trận bus

| Quy trình | Hạt | Loại bảng | Động cơ | Ngày | Giờ | Nguyên nhân | Mức độ |
|---|---|---|:-:|:-:|:-:|:-:|:-:|
| Đo nhiệt độ | Động cơ × 10 phút | Giao dịch | x | x | x | | x |
| Tình trạng theo giờ | Động cơ × giờ | Ảnh chụp định kỳ | x | x | x | | |
| Đợt quá nhiệt | Một đợt | Ảnh chụp tích lũy | x | x | x | x | x |
| Cảnh báo cũ | Một cảnh báo | Ảnh chụp tích lũy | x | x | x | | |
| Bảo trì | Một lệnh | Ảnh chụp tích lũy | x | x | | x | |
| Dự báo nhiệt độ đỉnh | Động cơ × ngày | Ảnh chụp định kỳ | x | x | | | |
| Mức cảnh báo cuối ngày | Động cơ × ngày | Ảnh chụp định kỳ | x | x | | | |
| Nhật ký động cơ | Một sự kiện | Giao dịch | x | x | | | |
| Dấu hiệu chẩn đoán | Động cơ × dấu hiệu | Ảnh chụp ngày cuối | x | | | | |
| Điểm tải và độ nóng | Động cơ × 4 giờ | Ảnh chụp định kỳ | x | | | | |

Các chiều dùng chung cho phép so cảnh báo cũ với đợt quá nhiệt mà không nối trực tiếp hai bảng sự kiện.

### Bảng chi tiết và bảng theo giờ

`fact_reading` giữ hạt nhỏ nhất và nằm lại trong kho. Power BI chỉ nạp `fact_motor_hour`, ít dòng hơn sáu lần. Bảng theo giờ lưu **tổng và số đếm**, không lưu trung bình, nên mọi phép cuộn lên vẫn đúng.

### Lịch sử thông số động cơ

`dim_motor` theo SCD loại 2 [1, tr. 54]. DC-02 được quấn lại ngày 14/09/2026, từ cấp F lên cấp H. Số đo trước ngày đó vẫn so với ngưỡng 130 °C, sau đó mới dùng 155 °C. Nếu ghi đè, lịch sử cảnh báo sẽ bị viết lại.

Vị trí lắp đặt cũng nằm trong `dim_motor` và theo cùng cơ chế. DC-33 chuyển từ Trạm khí nén sang Nhà nghiền xi măng, nên bản đồ hiện chỗ mới còn số đo cũ vẫn gắn với chỗ cũ.

## 5. Độ tin cậy

| Sự cố | Cách xử lý |
|---|---|
| Lỗi giữa chừng | Chạy lại từ đầu; mọi bảng được tạo lại nên không nhân đôi dữ liệu |
| Dữ liệu nguồn sai | Kiểm tra sau nạp phát `DataQualityError`, không xuất Parquet; dashboard giữ bản tốt gần nhất |
| Cảm biến hỏng một pha | Dùng hai pha còn lại |
| Mất cả ba pha | Giữ dòng với giá trị NULL, không tính là an toàn hay quá nhiệt |

## 6. Quyết định và đánh đổi

| Quyết định | Lý do | Cái giá |
|---|---|---|
| DuckDB thay cho SQL Server | Không cần máy chủ, một tệp, SQL phân tích đầy đủ | Mỗi lúc chỉ một tiến trình ghi |
| Xuất Parquet thay cho kết nối trực tiếp | Power BI đọc sẵn, không cần cài trình điều khiển | Có thêm một bản sao |
| Import thay cho DirectQuery | Phản hồi nhanh, đủ hàm DAX | Dữ liệu chỉ mới bằng lần nạp cuối |
| Nạp lại toàn bộ thay cho nạp tăng dần | Đơn giản, dễ kiểm chứng; chỉ mất khoảng 10 giây | Không hợp khi dữ liệu tăng hàng chục lần |

## 7. Khi nào cần xem lại

- **Trên 500 động cơ hoặc đo mỗi phút:** nạp tăng dần theo ngày, phân vùng Parquet theo tháng.
- **Cần cảnh báo trong vài phút:** thêm hàng đợi (MQTT hoặc Kafka) và bộ phát cảnh báo riêng. Không ép kho theo lô làm việc này.
- **Nhiều người cùng ghi hoặc cần phân quyền theo khu:** chuyển sang PostgreSQL hoặc SQL Server và dùng bảo mật cấp dòng của Power BI.

## Tài liệu tham khảo

[1] R. Kimball, M. Ross, *The Data Warehouse Toolkit*, ấn bản 3, 2013. Số trang in trên tài liệu.
