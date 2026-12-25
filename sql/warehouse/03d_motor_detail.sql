-- Ba bảng phục vụ trang chi tiết một động cơ. Biến phiên: recent_days.

-- Hạt: một dấu hiệu của một động cơ trong recent_days ngày cuối. Ngưỡng trùng với luật chẩn đoán trong 03_facts.sql.
-- Có giờ quá nhiệt thì tính trên các lần đo quá nhiệt, không có thì tính khi máy chạy.
CREATE OR REPLACE TABLE dw.fact_motor_sign AS
WITH recent AS (
    SELECT m.motor_code, f.* FROM dw.fact_reading f JOIN dw.dim_motor m USING (motor_key)
    WHERE f.is_running AND f.reading_ts >= (SELECT max(full_date) FROM dw.dim_date) - (getvariable('recent_days') - 1)::INTEGER
), chosen AS (
    SELECT * FROM recent QUALIFY severity_key >= 1 OR max(severity_key) OVER (PARTITION BY motor_code) = 0
), average AS (
    SELECT motor_code, avg(load_pct) AS load_pct, avg(voltage_unbalance_pct) AS unbalance_pct,
        avg(vibration_mm_s) AS vibration_mm_s, avg(cooling_index) AS cooling_index
    FROM chosen GROUP BY motor_code
)
SELECT m.motor_key, s.sign_order, s.sign_name, s.unit, s.value, s.threshold, s.value / s.threshold AS threshold_ratio
FROM average a JOIN dw.dim_motor m ON m.motor_code = a.motor_code AND m.is_current
CROSS JOIN LATERAL (VALUES
    (1, 'Tải', '%', a.load_pct, 102.0), (2, 'Lệch pha điện áp', '%', a.unbalance_pct, 2.0),
    (3, 'Độ rung', 'mm/s', a.vibration_mm_s, 3.5), (4, 'Nhiệt trở', 'lần', a.cooling_index, 1.15)
) s(sign_order, sign_name, unit, value, threshold)
WHERE s.value IS NOT NULL;

-- Hạt: một động cơ trong 4 giờ chạy liên tục. So recent_days ngày cuối với tháng đối chứng (từ 60 đến 31 ngày trước).
-- Dùng độ tăng nhiệt so với môi trường để thời tiết không làm lệch phép so sánh.
CREATE OR REPLACE TABLE dw.fact_motor_load_point AS
WITH last_day AS (SELECT max(full_date) AS d FROM dw.dim_date), labelled AS (
    SELECT m.motor_code, f.*, CASE WHEN f.reading_ts >= l.d - (getvariable('recent_days') - 1)::INTEGER THEN 'Bảy ngày cuối'
        WHEN f.reading_ts >= l.d - 59 AND f.reading_ts < l.d - 29 THEN 'Đối chứng' END AS period_name
    FROM dw.fact_reading f JOIN dw.dim_motor m USING (motor_key) CROSS JOIN last_day l
)
SELECT m.motor_key, p.period_name, p.point_ts, p.load_pct, p.rise_c
FROM (
    SELECT motor_code, period_name, time_bucket(INTERVAL 4 HOURS, reading_ts) AS point_ts,
        avg(load_pct) AS load_pct, avg(winding_c - ambient_c) AS rise_c
    FROM labelled WHERE period_name IS NOT NULL
    GROUP BY ALL HAVING bool_and(is_running) AND count(winding_c) > 0
) p JOIN dw.dim_motor m ON m.motor_code = p.motor_code AND m.is_current;

-- Hạt: một sự kiện trong đời một động cơ, gộp đợt quá nhiệt, cảnh báo sớm và lệnh bảo trì đã bắt đầu vào một dòng thời gian.
CREATE OR REPLACE TABLE dw.fact_motor_event AS
SELECT e.motor_key, e.start_date_key AS date_key, e.started_at AS event_at, 'Quá nhiệt' AS event_type,
    c.cause_name AS detail, e.hot_minutes / 60.0 AS hours, e.peak_c
FROM dw.fact_overheat_episode e JOIN dw.dim_cause c USING (cause_key)
UNION ALL
SELECT motor_key, date_key, warned_at, 'Báo sớm', CASE WHEN reached_at IS NULL THEN 'Không chạm giới hạn' ELSE 'Chạm sau ' || lead_minutes || ' phút' END, NULL, projected_c
FROM dw.fact_surge_warning
UNION ALL
SELECT motor_key, date_key, started_at, order_type, description,
    CASE WHEN order_type = 'Sửa chữa' THEN downtime_minutes / 60.0 ELSE date_diff('minute', started_at, completed_at) / 60.0 END, NULL
FROM dw.fact_work_order WHERE started_at IS NOT NULL;
