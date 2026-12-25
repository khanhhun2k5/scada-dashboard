# Dashboard cảnh báo nhiệt độ động cơ

Mở `dashboard/CanhBaoNhietDoDongCo_v4.pbix` bằng Power BI Desktop. Tệp đã chứa sẵn dữ liệu.

Dữ liệu là **mô phỏng**: 40 động cơ của một nhà máy xi măng giả định, từ 01/01/2025 đến 30/11/2026.

Báo cáo có ba trang: Điều hành cảnh báo nhiệt độ; Xu hướng, mùa vụ và dự báo; Chi tiết động cơ. Trang đầu có bản đồ nhà máy chỉ vị trí máy cần sửa và đường đi từ xưởng cơ điện; mặt bằng, tọa độ và GPS là **giả định**. Trong Power BI Desktop, giữ **Ctrl** khi bấm nút.

## Sinh lại dữ liệu

```powershell
pip install -r requirements.txt
$env:PYTHONPATH = "src"
python -m motor_dw all      # sinh 103 MB CSV nén (.csv.gz) rồi chạy ETL, khoảng 1 phút
python -m motor_dw map      # chỉ vẽ lại dashboard/ban_do_nha_may.svg
python -m pytest            # 39 kiểm thử
```

Sau đó bấm **Refresh** trong Power BI. Nếu chuyển thư mục dự án, vào **Transform data > Edit parameters** và sửa `DataFolder` thành đường dẫn mới của `data\warehouse\powerbi`.

## Tài liệu

| Nội dung | Tệp |
|---|---|
| Khảo sát và phân tích nghiệp vụ | `docs/01_khao_sat_va_phan_tich_nghiep_vu` |
| EDA | `notebooks/01_eda_nhiet_do_dong_co.ipynb` |
| Kiến trúc hệ thống | `docs/02b_kien_truc_he_thong` |
| ETL | `docs/02c_thiet_ke_etl` |
| OLAP | `docs/02d_thiet_ke_olap` |
| Thiết kế giao diện | `docs/03_thiet_ke_giao_dien_dashboard` |

Mỗi tài liệu có bản `.md` và bản Word trong `docs/word`.
