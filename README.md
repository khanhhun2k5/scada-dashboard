# Dashboard cảnh báo nhiệt độ động cơ

Dashboard cho biết **động cơ nào cần xử lý ngay, vì sao nóng và bao lâu nữa chạm giới hạn cách điện**. Dự án gồm bộ sinh dữ liệu, kho dữ liệu DuckDB, dự báo 14 ngày và hai bản dashboard: web và Power BI.

**[Xem bản web](https://khanhhun2k5.github.io/scada-dashboard/)** (không cần cài đặt, dùng được trên điện thoại)

[![Trang Điều hành cảnh báo nhiệt độ trên bản web](docs/images/web_trang_chu.png)](https://khanhhun2k5.github.io/scada-dashboard/)

> **Dữ liệu là mô phỏng:** 40 động cơ của một nhà máy xi măng giả định, từ 01/01/2025 đến 30/11/2026. Mặt bằng, tọa độ, GPS và các ngưỡng cảnh báo đều là giả định.

## Mục lục

- [Ba trang của dashboard](#ba-trang-của-dashboard)
- [Bắt đầu nhanh](#bắt-đầu-nhanh)
- [Sinh lại dữ liệu](#sinh-lại-dữ-liệu)
- [Kiểm thử](#kiểm-thử)
- [Cấu trúc thư mục](#cấu-trúc-thư-mục)
- [Cập nhật bản web](#cập-nhật-bản-web)
- [Tài liệu](#tài-liệu)
- [Giới hạn](#giới-hạn)
- [Ghi công và giấy phép](#ghi-công-và-giấy-phép)

## Ba trang của dashboard

| Trang | Câu hỏi được trả lời |
|---|---|
| Điều hành cảnh báo nhiệt độ | Máy nào cần sửa, nằm ở đâu, đi đường nào tới, cắt điện ở tủ nào? |
| Xu hướng, mùa vụ và dự báo | Quá nhiệt tăng hay giảm, do đâu, khi nào máy chạm giới hạn? |
| Chi tiết động cơ | Máy này bị gì, đã sửa mấy lần, sửa có hiệu quả không? |

Bấm một máy trên bản đồ hoặc trong bảng để xem riêng máy đó. Bộ lọc năm, tháng, khu vực, mức cảnh báo và động cơ dùng chung cho cả ba trang.

Bản web nói cùng nội dung bằng lời dễ hiểu hơn, ít biểu đồ hơn, và có thêm:

- **Bảng số:** xem số liệu của từng biểu đồ; bấm tiêu đề cột để sắp xếp.
- **In:** mỗi trang vừa một tờ A4 ngang.
- **Điện thoại:** các thẻ xếp thành một hoặc hai cột; vuốt ngang để xem cả bản đồ.

## Bắt đầu nhanh

| Cách xem | Cần có | Cách mở |
|---|---|---|
| Trên mạng | Trình duyệt | Mở [bản web](https://khanhhun2k5.github.io/scada-dashboard/) |
| Trên máy | Trình duyệt | Tải mã nguồn về, mở `index.html` |
| Power BI | Power BI Desktop | Mở `dashboard/dashboard.pbix`, dữ liệu đã có sẵn; giữ **Ctrl** khi bấm nút |

## Sinh lại dữ liệu

Cần Python 3.10 trở lên. Các lệnh dưới đây dành cho PowerShell.

```powershell
git clone https://github.com/khanhhun2k5/scada-dashboard.git
cd scada-dashboard
pip install -r requirements.txt
$env:PYTHONPATH = "src"
python -m motor_dw all
```

Lệnh `all` chạy khoảng một phút và làm lần lượt các bước sau. Có thể chạy riêng từng bước.

| Lệnh | Việc làm |
|---|---|
| `python -m motor_dw generate` | Sinh khoảng 100 MB dữ liệu nguồn vào `data/` |
| `python -m motor_dw map` | Vẽ lại `dashboard/ban_do_nha_may.svg` |
| `python -m motor_dw etl` | Nạp kho dữ liệu và xuất Parquet cho Power BI |
| `python -m motor_dw web` | Gộp Parquet thành `web/data.js` cho bản web |

Với Power BI, bấm **Refresh** sau khi chạy xong. Lần đầu trên máy khác, vào **Transform data > Edit parameters** và sửa `DataFolder` thành đường dẫn tới `data\warehouse\powerbi`.

## Kiểm thử

```powershell
python -m pytest
```

Có 47 kiểm thử cho bộ sinh dữ liệu, ETL, dự báo, bản đồ và bản web. Một kiểm thử đối chiếu các chỉ số của bản web với bản Power BI; kiểm thử này cần Node.js và được bỏ qua nếu máy chưa cài.

## Cấu trúc thư mục

```text
index.html           Trang web, GitHub Pages phục vụ từ đây
web/                 Độ đo, biểu đồ, giao diện, dữ liệu và biểu tượng của bản web
dashboard/           Tệp Power BI và bản đồ nhà máy
src/motor_dw/        Sinh dữ liệu, ETL, vẽ bản đồ, xuất dữ liệu web
sql/                 Lược đồ nguồn, biến đổi của kho, truy vấn OLAP
notebooks/           Phân tích khám phá dữ liệu
tests/               Kiểm thử
docs/                Tài liệu Markdown, ảnh và bản Word
```

Thư mục `data/` không có trên GitHub; lệnh `all` sẽ tạo lại.

## Cập nhật bản web

GitHub Pages tự đăng lại mỗi khi nhánh `main` có thay đổi. Sau khi sinh lại dữ liệu, chỉ cần commit `web/data.js` rồi push.

Bản web viết bằng HTML, CSS và JavaScript thuần, không dùng thư viện ngoài và không có bước build.

## Tài liệu

| Nội dung | Markdown | Word |
|---|---|---|
| Khảo sát và phân tích nghiệp vụ | [01](docs/01_khao_sat_va_phan_tich_nghiep_vu.md) | [Tải](docs/word/01_khao_sat_va_phan_tich_nghiep_vu.docx) |
| Phân tích khám phá dữ liệu | [Notebook](notebooks/01_eda_nhiet_do_dong_co.ipynb) | |
| Kiến trúc hệ thống | [02b](docs/02b_kien_truc_he_thong.md) | [Tải](docs/word/02b_kien_truc_he_thong.docx) |
| Thiết kế ETL | [02c](docs/02c_thiet_ke_etl.md) | [Tải](docs/word/02c_thiet_ke_etl.docx) |
| Thiết kế OLAP | [02d](docs/02d_thiet_ke_olap.md) | [Tải](docs/word/02d_thiet_ke_olap.docx) |
| Thiết kế giao diện | [03](docs/03_thiet_ke_giao_dien_dashboard.md) | [Tải](docs/word/03_thiet_ke_giao_dien_dashboard.docx) |
| 30 câu hỏi phản biện và cải tiến | [04](docs/04_phan_bien_va_cai_tien.md) | [Tải](docs/word/04_phan_bien_va_cai_tien.docx) |

## Giới hạn

- Kết quả chưa được kiểm chứng trên nhà máy thật; kỹ sư điện cần duyệt các ngưỡng trước khi dùng.
- Dự báo theo ngày không thấy trước quá tải đột ngột.
- Dashboard không cập nhật theo thời gian thực, không gửi cảnh báo và không thay rơ-le bảo vệ nhiệt.

## Ghi công và giấy phép

- Dự án dùng [giấy phép MIT](LICENSE): được dùng, sửa và chia sẻ lại, miễn là giữ thông báo bản quyền.
- Riêng biểu tượng là UIcons của [Flaticon](https://www.flaticon.com/uicons), theo giấy phép của Flaticon, không thuộc giấy phép MIT.
