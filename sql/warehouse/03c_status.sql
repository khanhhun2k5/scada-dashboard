-- Cảnh báo sớm tăng nhiệt đột ngột và mức cảnh báo cuối ngày. Biến phiên: sample_minutes, surge_readings, surge_gap_minutes, surge_match_minutes, near_margin_c, urgent_days, high_days, high_hours, forecast_days.

-- Nhiệt độ máy sẽ dừng lại nếu giữ nguyên tải hiện tại. Quá tải làm nóng máy trong một đến hai giờ nên dự báo theo ngày không thấy được.
-- Nhiệt trở lấy của ngày gần nhất trước đó: chỉ dùng thông tin đã có vào lúc đo.
CREATE OR REPLACE TABLE stg.projection AS
WITH reading AS (
    SELECT m.motor_code, f.motor_key, f.reading_ts, f.margin_c, f.winding_c, m.limit_c,
        b.baseline_rise_c * coalesce(d.cooling_index, 1) AS rise_c,
        avg(f.ambient_c) OVER w AS ambient_c, avg(f.load_pct) OVER w AS load_pct,
        bool_and(f.is_running) OVER w AND count(*) OVER w = getvariable('surge_readings') AS is_running
    FROM dw.fact_reading f JOIN dw.dim_motor m USING (motor_key) JOIN stg.cooling_baseline b USING (motor_code)
    ASOF LEFT JOIN (SELECT * FROM stg.motor_day WHERE cooling_index IS NOT NULL) d
        ON d.motor_code = m.motor_code AND d.full_date < CAST(f.reading_ts AS DATE)
    WINDOW w AS (PARTITION BY m.motor_code ORDER BY f.reading_ts
        RANGE BETWEEN to_minutes(((getvariable('surge_readings') - 1) * getvariable('sample_minutes'))::INTEGER) PRECEDING AND CURRENT ROW)
)
SELECT *, CASE WHEN is_running THEN ambient_c + rise_c * (0.25 + 0.75 * power(load_pct / 100, 2)) END AS projected_c FROM reading;

-- Hạt: một lần cảnh báo sớm. reached_at là lúc máy chạm giới hạn thật, NULL nếu không chạm.
CREATE OR REPLACE TABLE dw.fact_surge_warning AS
WITH hit AS (
    SELECT *, CASE WHEN reading_ts - lag(reading_ts) OVER w <= to_minutes(getvariable('surge_gap_minutes')::INTEGER) THEN 0 ELSE 1 END AS is_new
    FROM stg.projection WHERE projected_c >= limit_c AND margin_c >= 0
    WINDOW w AS (PARTITION BY motor_code ORDER BY reading_ts)
), numbered AS (
    SELECT *, sum(is_new) OVER (PARTITION BY motor_code ORDER BY reading_ts) AS warning_no FROM hit
), warning AS (
    SELECT motor_code, min(motor_key) AS motor_key, min(reading_ts) AS warned_at, max(reading_ts) AS ended_at,
        max(projected_c) AS projected_c, max(load_pct) AS load_pct
    FROM numbered GROUP BY motor_code, warning_no
), matched AS (
    SELECT w.*, (SELECT min(p.reading_ts) FROM stg.projection p WHERE p.motor_code = w.motor_code AND p.margin_c < 0
        AND p.reading_ts > w.warned_at AND p.reading_ts <= w.ended_at + to_minutes(getvariable('surge_match_minutes')::INTEGER)) AS reached_at
    FROM warning w
)
SELECT motor_key, CAST(strftime(warned_at, '%Y%m%d') AS INTEGER) AS date_key, warned_at, ended_at, projected_c, load_pct, reached_at,
    date_diff('minute', warned_at, reached_at)::INTEGER AS lead_minutes
FROM matched;

-- Hạt: một động cơ tại cuối một ngày. Mức cảnh báo như người trực đã thấy vào ngày đó, nên so được tuần này với tuần trước.
-- alert_level: 1 Khẩn cấp, 2 Cao, 3 Theo dõi, 4 Bình thường. Khẩn cấp chỉ dành cho máy chạm giới hạn hôm đó hoặc sắp chạm;
-- máy đã chạm trong 7 ngày qua nhưng đã nguội xuống mức Cao, chờ kiểm tra (is_cooled).
-- is_surging: cảnh báo tăng đột ngột còn hiệu lực trong giờ cuối của ngày.
-- earliest_days và latest_days là khoảng 80% của ngày chạm giới hạn; latest_days NULL nếu xa hơn forecast_days.
CREATE OR REPLACE TABLE dw.fact_motor_status AS
WITH motor_day AS (
    SELECT m.motor_code, d.full_date, sum(f.warning_minutes + f.critical_minutes) / 60.0 AS hot_hours, min(f.margin_min_c) AS margin_c
    FROM dw.fact_motor_hour f JOIN dw.dim_motor m USING (motor_key) JOIN dw.dim_date d USING (date_key)
    GROUP BY ALL
), surge AS (
    SELECT m.motor_code, CAST(s.warned_at AS DATE) AS full_date, count(*) AS surges,
        bool_or(s.ended_at >= CAST(s.warned_at AS DATE) + INTERVAL 23 HOURS) AS is_active
    FROM dw.fact_surge_warning s JOIN dw.dim_motor m USING (motor_key) GROUP BY ALL
), recent AS (
    SELECT d.motor_code, d.full_date, d.margin_c, sum(d.hot_hours) OVER w AS hot_hours_7d, min(d.margin_c) OVER w AS margin_7d_c,
        coalesce(sum(s.surges) OVER w, 0)::INTEGER AS surges_7d,
        coalesce(s.is_active, false) AS is_surging
    FROM motor_day d LEFT JOIN surge s USING (motor_code, full_date)
    WINDOW w AS (PARTITION BY d.motor_code ORDER BY d.full_date RANGE BETWEEN INTERVAL 6 DAYS PRECEDING AND CURRENT ROW)
), reach AS (
    SELECT f.motor_code, f.origin_date, min(f.horizon_day) FILTER (f.forecast_c >= m.limit_c) AS days,
        min(f.horizon_day) FILTER (f.is_rising AND f.forecast_c + e.band_c >= m.limit_c) AS earliest,
        min(f.horizon_day) FILTER (f.is_rising AND f.forecast_c - e.band_c >= m.limit_c) AS latest
    FROM stg.forecast_all f JOIN dw.fact_forecast_error e USING (is_rising, horizon_day)
    JOIN dw.dim_motor m ON m.motor_code = f.motor_code AND f.origin_date >= m.valid_from AND f.origin_date < m.valid_to
    WHERE f.horizon_day <= getvariable('forecast_days')
    GROUP BY ALL
), status AS (
    SELECT r.*, o.is_rising, r.margin_7d_c < 0 AND r.margin_c >= 0 AS is_cooled,
        CASE WHEN r.margin_c < 0 THEN 0 ELSE reach.days END AS days_to_limit,
        CASE WHEN r.margin_c < 0 THEN 0 ELSE reach.earliest END AS earliest_days,
        CASE WHEN r.margin_c < 0 THEN 0 ELSE reach.latest END AS latest_days
    FROM recent r
    JOIN stg.forecast_origin o ON o.motor_code = r.motor_code AND o.origin_date = r.full_date
    LEFT JOIN reach ON reach.motor_code = r.motor_code AND reach.origin_date = r.full_date
), leveled AS (
    SELECT *, CASE WHEN days_to_limit <= getvariable('urgent_days') OR is_surging THEN 1
         WHEN days_to_limit <= getvariable('high_days') OR hot_hours_7d >= getvariable('high_hours') OR margin_7d_c < getvariable('near_margin_c') THEN 2
         WHEN hot_hours_7d > 0 THEN 3 ELSE 4 END AS alert_level
    FROM status
)
SELECT m.motor_key, CAST(strftime(s.full_date, '%Y%m%d') AS INTEGER) AS date_key, s.hot_hours_7d, s.margin_7d_c, s.is_rising, s.is_cooled, s.is_surging, s.surges_7d,
    s.days_to_limit, s.earliest_days, s.latest_days, s.alert_level,
    -- Hạn sửa luôn trước ngày sớm nhất có thể chạm giới hạn.
    CASE s.alert_level WHEN 1 THEN CASE WHEN s.is_surging THEN 0 ELSE greatest(least(1, s.earliest_days - 1), 0) END
         WHEN 2 THEN greatest(least(getvariable('high_days'), s.earliest_days - 1), 0) END::INTEGER AS due_in_days
FROM leveled s
JOIN dw.dim_motor m ON m.motor_code = s.motor_code AND s.full_date >= m.valid_from AND s.full_date < m.valid_to;
