# Dashboard cảnh báo nhiệt độ động cơ

Dashboard cho biết **máy nào đang quá nóng, vì sao, cần làm gì và bao lâu nữa tới giới hạn nhiệt**. Dự án gồm bộ sinh dữ liệu, kho dữ liệu DuckDB, dự báo 14 ngày và hai bản dashboard: web và Power BI.

**[Xem bản web](https://khanhhun2k5.github.io/scada-dashboard/)** (không cần cài đặt, dùng được trên điện thoại)

[![Trang chủ của bản web: bản đồ nhà máy và các máy cần chú ý](docs/images/web_trang_chu.png)](https://khanhhun2k5.github.io/scada-dashboard/)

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
| [Trang chủ](https://khanhhun2k5.github.io/scada-dashboard/#trang-chu) | Máy nào đang quá nóng, vì sao, nằm ở đâu, đi đường nào tới, ngắt điện ở tủ nào? |
| [Dự báo](https://khanhhun2k5.github.io/scada-dashboard/#xu-huong) | Khi nào máy tới giới hạn? Tuần nào, tháng nào, lúc nào trong ngày hay quá nóng? |
| [Từng máy](https://khanhhun2k5.github.io/scada-dashboard/#dong-co) | Máy này có dấu hiệu gì bất thường, đã sửa mấy lần, sau khi sửa có mát hơn không? |

Đầu mỗi trang có một câu kết luận và bốn con số chính.

| Dự báo | Từng máy |
|---|---|
| [![Trang Dự báo: nhiệt độ 14 ngày tới và số giờ quá nóng](docs/images/web_du_bao.png)](https://khanhhun2k5.github.io/scada-dashboard/#xu-huong) | [![Trang Từng máy: thông tin, dấu hiệu bất thường và nhật ký của DC-15](docs/images/web_tung_may.png)](https://khanhhun2k5.github.io/scada-dashboard/#dong-co) |

### Cách dùng bản web

- **Lọc chéo:** bấm một máy, cột, thanh, điểm trên đường, dòng trong bảng hoặc mục chú giải có màu mức hay lý do; câu kết luận, các thẻ và biểu đồ khác trên trang đổi theo. Phần đang chọn được tô đậm. Bấm lần nữa hoặc bấm **✕** để bỏ chọn.
- **Mở chi tiết một máy (drill-through):** bấm chuột phải vào máy, chọn **Drill through**, rồi chọn trang Dự báo hoặc Từng máy. Cách khác: chọn máy rồi bấm **Xem chi tiết**. Nút mũi tên **←** trên dải tiêu đề đưa về trang trước.
- **Bộ lọc:** lọc theo năm, tháng, khu vực, mức và máy, dùng chung cho cả ba trang. Năm và tháng chỉ đổi các biểu đồ.
- **Xem từng ngày (drill-down):** ở trang Dự báo, rê chuột vào biểu đồ lý do quá nóng, bấm **↓** rồi bấm một cột tuần. Bấm **⇊** để xem mọi ngày, **↑** để về các tuần.
- **Chú thích (tooltip):** rê chuột vào cột, đường hoặc máy để xem số liệu.
- **Bảng số:** xem số liệu của biểu đồ; bấm tiêu đề cột để sắp xếp.
- **In:** mỗi trang vừa một tờ A4 ngang.
- **Điện thoại:** các thẻ xếp thành một hoặc hai cột; vuốt ngang để xem cả bản đồ.

Ba thao tác drill-down, drill-through và tooltip trên web làm theo cách hoạt động của Power BI, nên có thể dựng lại trong Power BI.

Bản Power BI cũng có ba trang với cùng số liệu, nhưng dùng thuật ngữ chuyên môn và nhiều biểu đồ hơn.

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
