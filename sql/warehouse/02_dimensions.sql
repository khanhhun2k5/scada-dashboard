-- Bảng chiều. Khóa thay thế là số nguyên; dim_motor theo SCD loại 2.
CREATE OR REPLACE TABLE dw.dim_date AS
SELECT CAST(strftime(d, '%Y%m%d') AS INTEGER) AS date_key, CAST(d AS DATE) AS full_date,
    CAST(date_trunc('week', d) AS DATE) AS week_start,
    CAST(date_trunc('month', d) AS DATE) AS month_start,
    'Tháng ' || month(d) AS month_name, month(d) AS month_number, year(d) AS year_number,
    isodow(d) AS weekday_number,
    ['Thứ 2','Thứ 3','Thứ 4','Thứ 5','Thứ 6','Thứ 7','Chủ nhật'][isodow(d)] AS weekday_name
FROM (SELECT unnest(generate_series(
        (SELECT min(reading_ts)::DATE FROM stg.reading_clean),
        (SELECT max(reading_ts)::DATE FROM stg.reading_clean), INTERVAL 1 DAY)) AS d);

CREATE OR REPLACE TABLE dw.dim_hour AS
SELECT h::INTEGER AS hour_key, printf('%02d:00', h) AS hour_label,
    CASE WHEN h BETWEEN 6 AND 13 THEN 'Ca sáng' WHEN h BETWEEN 14 AND 21 THEN 'Ca chiều' ELSE 'Ca đêm' END AS shift_name,
    CASE WHEN h BETWEEN 6 AND 13 THEN 1 WHEN h BETWEEN 14 AND 21 THEN 2 ELSE 3 END AS shift_order
FROM range(24) t(h);

CREATE OR REPLACE TABLE dw.dim_severity AS
SELECT * FROM (VALUES (0, 'Bình thường'), (1, 'Cảnh báo'), (2, 'Nguy hiểm')) t(severity_key, severity_name);

CREATE OR REPLACE TABLE dw.dim_cause AS
SELECT * FROM (VALUES
    (0, 'UNKNOWN',  'Chưa xác định',      'Kiểm tra tại chỗ'),
    (1, 'OVERLOAD', 'Quá tải',            'Giảm tải, kiểm tra cấp liệu'),
    (2, 'VOLTAGE',  'Lệch pha điện áp',   'Đo lại ba pha, siết đầu cực'),
    (3, 'BEARING',  'Mòn ổ bi',           'Thay ổ bi, bôi trơn lại'),
    (4, 'COOLING',  'Tắc làm mát',        'Vệ sinh đường gió và quạt')
) t(cause_key, cause_code, cause_name, recommended_action);

CREATE OR REPLACE TABLE dw.dim_motor AS
WITH versions AS (
    SELECT h.*, CAST(h.effective_from AS TIMESTAMP) AS valid_from,
        lead(CAST(h.effective_from AS TIMESTAMP)) OVER (PARTITION BY h.motor_code ORDER BY h.effective_from) AS next_from
    FROM src.motor_spec_history h
)
SELECT row_number() OVER (ORDER BY v.motor_code, v.valid_from)::INTEGER AS motor_key,
    v.motor_code, m.equipment, v.motor_code || ': ' || m.equipment AS motor_label, a.area_name,
    m.manufacturer, m.power_kw::INTEGER AS power_kw, m.criticality, CAST(m.install_date AS DATE) AS install_date,
    v.insulation_class, c.warning_c::INTEGER AS warning_c, c.critical_c::INTEGER AS critical_c, c.limit_c::INTEGER AS limit_c,
    v.valid_from, coalesce(v.next_from, TIMESTAMP '9999-12-31') AS valid_to, v.next_from IS NULL AS is_current,
    v.reason AS change_reason,
    -- Vị trí thuộc về từng phiên bản: động cơ chuyển chỗ thì lịch sử vẫn ở chỗ cũ.
    p.position_code, p.building, p.floor_name, p.elevation_m, p.site_x_m, p.site_y_m, p.grid_ref,
    p.latitude, p.longitude, p.isolation_panel, p.walk_from_workshop_m::INTEGER AS walk_from_workshop_m, p.walk_route
FROM versions v
JOIN src.motor m USING (motor_code)
JOIN src.area a ON a.area_id = v.area_id
LEFT JOIN src.mount_position p ON p.position_code = v.position_code
JOIN src.insulation_class c ON c.class_code = v.insulation_class;
