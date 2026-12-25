-- name: rollup_khu_vuc_dong_co
-- Cuộn lên: động cơ -> khu vực -> toàn nhà máy.
SELECT coalesce(m.area_name, 'Toàn nhà máy') AS khu_vuc, coalesce(m.motor_code, 'Tổng') AS dong_co,
    round(sum(f.warning_minutes + f.critical_minutes) / 60, 1) AS gio_qua_nhiet,
    grouping(m.area_name, m.motor_code) AS muc_tong_hop
FROM dw.fact_motor_hour f JOIN dw.dim_motor m USING (motor_key)
GROUP BY ROLLUP (m.area_name, m.motor_code)
ORDER BY muc_tong_hop DESC, gio_qua_nhiet DESC;

-- name: cube_khu_vuc_thang_ca
-- Khối ba chiều: khu vực x tháng x ca trong năm 2026, đủ mọi tổ hợp tổng.
SELECT coalesce(m.area_name, 'Tất cả') AS khu_vuc, coalesce(d.month_name, 'Tất cả') AS thang, coalesce(h.shift_name, 'Tất cả') AS ca,
    round(sum(f.warning_minutes + f.critical_minutes) / 60, 1) AS gio_qua_nhiet,
    round(sum(f.winding_sum_c) / sum(f.valid_readings), 1) AS nhiet_do_tb
FROM dw.fact_motor_hour f
JOIN dw.dim_motor m USING (motor_key) JOIN dw.dim_date d USING (date_key) JOIN dw.dim_hour h USING (hour_key)
WHERE d.year_number = 2026
GROUP BY CUBE (m.area_name, d.month_name, h.shift_name);
