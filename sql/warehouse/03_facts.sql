-- Bảng sự kiện. Biến phiên: sample_minutes, episode_gap_minutes, baseline_days, steady_hours.

-- Chỉ số nhiệt trở chỉ có nghĩa khi máy đã chạy đủ lâu để nhiệt ổn định; lúc mới khởi động nó luôn thấp giả.
CREATE OR REPLACE TABLE stg.reading_steady AS
SELECT *, is_running AND load_pct >= 40
    AND bool_and(is_running) OVER w AND count(*) OVER w >= getvariable('steady_hours') * 60 / getvariable('sample_minutes') AS is_steady
FROM stg.reading_clean
WINDOW w AS (PARTITION BY motor_code ORDER BY reading_ts RANGE BETWEEN to_hours(getvariable('steady_hours')::INTEGER) PRECEDING AND CURRENT ROW);

-- Hệ số nền: độ tăng nhiệt chuẩn hóa theo tải trong những ngày đầu của mỗi động cơ.
CREATE OR REPLACE TABLE stg.cooling_baseline AS
SELECT motor_code, median((winding_c - ambient_c) / (0.25 + 0.75 * power(load_pct / 100, 2))) AS baseline_rise_c
FROM stg.reading_steady
WHERE is_steady
  AND reading_ts < (SELECT min(reading_ts) FROM stg.reading_clean) + to_days(getvariable('baseline_days')::INTEGER)
GROUP BY motor_code;

-- Hạt: một động cơ tại một thời điểm đo (10 phút).
CREATE OR REPLACE TABLE dw.fact_reading AS
SELECT m.motor_key, CAST(strftime(r.reading_ts, '%Y%m%d') AS INTEGER) AS date_key, hour(r.reading_ts)::INTEGER AS hour_key,
    CASE WHEN r.winding_c >= m.critical_c THEN 2 WHEN r.winding_c >= m.warning_c THEN 1 ELSE 0 END AS severity_key,
    r.reading_ts, r.is_running, r.winding_c, r.bearing_c, r.ambient_c, r.load_pct, r.voltage_unbalance_pct, r.vibration_mm_s,
    m.limit_c - r.winding_c AS margin_c,
    CASE WHEN r.is_steady
         THEN (r.winding_c - r.ambient_c) / (0.25 + 0.75 * power(r.load_pct / 100, 2)) / b.baseline_rise_c END AS cooling_index
FROM stg.reading_steady r
JOIN dw.dim_motor m ON m.motor_code = r.motor_code AND r.reading_ts >= m.valid_from AND r.reading_ts < m.valid_to
JOIN stg.cooling_baseline b ON b.motor_code = r.motor_code;

-- Hạt: một động cơ trong một giờ (periodic snapshot). Lưu tổng và số đếm để trung bình vẫn đúng khi cuộn lên.
CREATE OR REPLACE TABLE dw.fact_motor_hour AS
SELECT motor_key, date_key, hour_key,
    count(winding_c)::INTEGER AS valid_readings,
    sum(winding_c) AS winding_sum_c, max(winding_c) AS winding_max_c, min(margin_c) AS margin_min_c,
    max(bearing_c) AS bearing_max_c, sum(ambient_c) AS ambient_sum_c, count(ambient_c)::INTEGER AS ambient_readings,
    coalesce(sum(load_pct) FILTER (is_running), 0) AS load_sum_pct,
    count(*) FILTER (is_running)::INTEGER AS running_readings,
    max(vibration_mm_s) AS vibration_max_mm_s,
    (count(*) FILTER (is_running) * getvariable('sample_minutes'))::INTEGER AS running_minutes,
    (count(*) FILTER (severity_key = 1) * getvariable('sample_minutes'))::INTEGER AS warning_minutes,
    (count(*) FILTER (severity_key = 2) * getvariable('sample_minutes'))::INTEGER AS critical_minutes,
    coalesce(sum(cooling_index), 0) AS cooling_index_sum, count(cooling_index)::INTEGER AS cooling_index_readings
FROM dw.fact_reading
GROUP BY ALL;

-- Hạt: một đợt quá nhiệt (accumulating snapshot). Các lần vượt ngưỡng cách nhau <= gap được gộp.
CREATE OR REPLACE TABLE dw.fact_overheat_episode AS
WITH hot AS (
    SELECT f.*, m.motor_code,
        CASE WHEN f.reading_ts - lag(f.reading_ts) OVER w <= to_minutes(getvariable('episode_gap_minutes')::INTEGER) THEN 0 ELSE 1 END AS is_new
    FROM dw.fact_reading f JOIN dw.dim_motor m USING (motor_key)
    WHERE f.severity_key >= 1
    WINDOW w AS (PARTITION BY m.motor_code ORDER BY f.reading_ts)
), numbered AS (
    SELECT *, sum(is_new) OVER (PARTITION BY motor_code ORDER BY reading_ts) AS episode_no FROM hot
), episode AS (
    SELECT motor_code, min(motor_key) AS motor_key, min(reading_ts) AS started_at,
        max(reading_ts) + to_minutes(getvariable('sample_minutes')::INTEGER) AS ended_at,
        max(winding_c) AS peak_c, min(margin_c) AS margin_min_c, max(severity_key) AS severity_key,
        count(*) * getvariable('sample_minutes') AS hot_minutes,
        count(*) FILTER (severity_key = 2) * getvariable('sample_minutes') AS critical_minutes,
        avg(load_pct) AS load_avg_pct, avg(voltage_unbalance_pct) AS unbalance_avg_pct,
        avg(vibration_mm_s) AS vibration_avg_mm_s, avg(cooling_index) AS cooling_index_avg
    FROM numbered GROUP BY motor_code, episode_no
)
SELECT row_number() OVER (ORDER BY started_at, motor_code)::INTEGER AS episode_id, motor_key,
    CAST(strftime(started_at, '%Y%m%d') AS INTEGER) AS start_date_key, hour(started_at)::INTEGER AS start_hour_key, severity_key,
    -- Luật chẩn đoán: dấu hiệu đặc hiệu xét trước, tắc làm mát là phần nhiệt trở tăng còn lại.
    CASE WHEN load_avg_pct >= 102 THEN 1 WHEN unbalance_avg_pct >= 2 THEN 2
         WHEN vibration_avg_mm_s >= 3.5 THEN 3 WHEN cooling_index_avg >= 1.15 THEN 4 ELSE 0 END AS cause_key,
    started_at, ended_at, ended_at > (SELECT max(reading_ts) FROM dw.fact_reading) AS is_open,
    peak_c, margin_min_c, hot_minutes::INTEGER AS hot_minutes, critical_minutes::INTEGER AS critical_minutes,
    load_avg_pct, unbalance_avg_pct, vibration_avg_mm_s, cooling_index_avg
FROM episode;

-- Hạt: một cảnh báo của hệ thống cũ. is_actionable = có giao với một đợt quá nhiệt thật.
CREATE OR REPLACE TABLE dw.fact_legacy_alert AS
WITH alert AS (
    SELECT alert_id, motor_code, CAST(raised_at AS TIMESTAMP) AS raised_at, CAST(acknowledged_at AS TIMESTAMP) AS acknowledged_at,
        CAST(closed_at AS TIMESTAMP) AS closed_at, peak_c,
        coalesce(CAST(closed_at AS TIMESTAMP), (SELECT max(reading_ts) FROM stg.reading_clean)) AS effective_end
    FROM src.alert_log
)
SELECT a.alert_id::INTEGER AS alert_id, m.motor_key, CAST(strftime(a.raised_at, '%Y%m%d') AS INTEGER) AS date_key,
    hour(a.raised_at)::INTEGER AS hour_key, a.raised_at, a.acknowledged_at, a.closed_at, a.peak_c,
    date_diff('second', a.raised_at, a.acknowledged_at) / 60.0 AS ack_minutes,
    EXISTS (SELECT 1 FROM dw.fact_overheat_episode e JOIN dw.dim_motor em USING (motor_key)
            WHERE em.motor_code = a.motor_code AND e.started_at <= a.effective_end AND e.ended_at >= a.raised_at) AS is_actionable
FROM alert a
JOIN dw.dim_motor m ON m.motor_code = a.motor_code AND a.raised_at >= m.valid_from AND a.raised_at < m.valid_to;

-- Hạt: một lệnh bảo trì (accumulating snapshot: mở, nhận, bắt đầu, hoàn thành). Bước chưa tới là NULL.
-- progress_step: 1 đã mở, 2 đã nhận, 3 đang sửa, 4 xong. Lệnh chưa bắt đầu được xếp vào ngày mở.
CREATE OR REPLACE TABLE dw.fact_work_order AS
SELECT w.work_order_id::INTEGER AS work_order_id, m.motor_key, CAST(strftime(coalesce(CAST(w.started_at AS TIMESTAMP), CAST(w.opened_at AS TIMESTAMP)), '%Y%m%d') AS INTEGER) AS date_key,
    coalesce(c.cause_key, 0) AS cause_key, w.order_type, w.description,
    CAST(w.opened_at AS TIMESTAMP) AS opened_at, CAST(w.started_at AS TIMESTAMP) AS started_at,
    CAST(w.completed_at AS TIMESTAMP) AS completed_at, w.downtime_minutes::INTEGER AS downtime_minutes,
    w.assigned_to, CAST(w.accepted_at AS TIMESTAMP) AS accepted_at, CAST(w.due_at AS TIMESTAMP) AS due_at,
    CASE WHEN w.completed_at IS NOT NULL THEN 4 WHEN w.started_at IS NOT NULL THEN 3 WHEN w.accepted_at IS NOT NULL THEN 2 ELSE 1 END AS progress_step
FROM src.work_order w
JOIN dw.dim_motor m ON m.motor_code = w.motor_code
    AND coalesce(CAST(w.started_at AS TIMESTAMP), CAST(w.opened_at AS TIMESTAMP)) >= m.valid_from
    AND coalesce(CAST(w.started_at AS TIMESTAMP), CAST(w.opened_at AS TIMESTAMP)) < m.valid_to
LEFT JOIN dw.dim_cause c ON c.cause_code = w.fault_code;
