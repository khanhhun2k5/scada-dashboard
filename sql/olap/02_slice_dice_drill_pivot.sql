-- name: slice_lo_nung
-- Cắt lát: cố định khu vực = Lò nung.
SELECT d.year_number AS nam, d.month_name AS thang, round(sum(f.warning_minutes + f.critical_minutes) / 60, 1) AS gio_qua_nhiet
FROM dw.fact_motor_hour f JOIN dw.dim_motor m USING (motor_key) JOIN dw.dim_date d USING (date_key)
WHERE m.area_name = 'Lò nung'
GROUP BY d.year_number, d.month_name, d.month_number ORDER BY nam, d.month_number;

-- name: dice_cap_f_ca_dem
-- Khối con: cấp F, ca đêm, tháng 9 đến 11 năm 2026.
SELECT m.area_name AS khu_vuc, d.month_name AS thang, round(sum(f.warning_minutes + f.critical_minutes) / 60, 1) AS gio_qua_nhiet
FROM dw.fact_motor_hour f
JOIN dw.dim_motor m USING (motor_key) JOIN dw.dim_date d USING (date_key) JOIN dw.dim_hour h USING (hour_key)
WHERE m.insulation_class = 'F' AND h.shift_name = 'Ca đêm' AND d.year_number = 2026 AND d.month_number BETWEEN 9 AND 11
GROUP BY m.area_name, d.month_name, d.month_number ORDER BY d.month_number, gio_qua_nhiet DESC;

-- name: drill_down_dc15
-- Khoan sâu: DC-15, từ tuần xuống ngày trong tuần cuối.
SELECT d.full_date AS ngay, round(max(f.winding_max_c), 1) AS dinh_c, round(min(f.margin_min_c), 1) AS bien_nhiet_c,
    round(sum(f.cooling_index_sum) / sum(f.cooling_index_readings), 2) AS chi_so_nhiet_tro
FROM dw.fact_motor_hour f JOIN dw.dim_motor m USING (motor_key) JOIN dw.dim_date d USING (date_key)
WHERE m.motor_code = 'DC-15' AND d.full_date > (SELECT max(full_date) - 7 FROM dw.dim_date)
GROUP BY d.full_date ORDER BY d.full_date;

-- name: pivot_nguyen_nhan_khu_vuc
-- Xoay: nguyên nhân thành cột.
PIVOT (SELECT m.area_name AS khu_vuc, c.cause_name, e.hot_minutes / 60.0 AS gio
       FROM dw.fact_overheat_episode e JOIN dw.dim_motor m USING (motor_key) JOIN dw.dim_cause c USING (cause_key))
ON cause_name USING round(sum(gio), 1) GROUP BY khu_vuc ORDER BY khu_vuc;

-- name: drill_across_canh_bao_va_dot
-- Khoan ngang: tổng hợp từng bảng sự kiện trước, rồi nối qua chiều dùng chung.
WITH alert AS (
    SELECT m.area_name, count(*) AS canh_bao_cu, count(*) FILTER (is_actionable) AS canh_bao_dung
    FROM dw.fact_legacy_alert JOIN dw.dim_motor m USING (motor_key) GROUP BY m.area_name
), episode AS (
    SELECT m.area_name, count(*) AS dot_qua_nhiet FROM dw.fact_overheat_episode JOIN dw.dim_motor m USING (motor_key) GROUP BY m.area_name
)
SELECT a.area_name AS khu_vuc, canh_bao_cu, canh_bao_dung, dot_qua_nhiet
FROM alert a LEFT JOIN episode USING (area_name) ORDER BY canh_bao_cu DESC;
