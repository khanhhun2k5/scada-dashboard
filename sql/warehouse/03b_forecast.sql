-- Dự báo nhiệt độ đỉnh theo ngày cho từng động cơ. Biến phiên: forecast_days, backtest_days, trend_days, rising_index, rising_corr, min_trend_days.
-- Ý tưởng: tắc làm mát làm chỉ số nhiệt trở tăng đều theo ngày, nên kéo dài đường thẳng của chỉ số rồi đổi ra °C.

-- Ngày máy chạy dưới 12 giờ không có đỉnh: nhiệt độ lúc nghỉ không nói gì về tình trạng máy.
CREATE OR REPLACE TABLE stg.motor_day AS
SELECT m.motor_code, d.full_date, CASE WHEN sum(f.running_minutes) >= 720 THEN max(f.winding_max_c) END AS peak_c,
    sum(f.ambient_sum_c) / sum(f.ambient_readings) AS ambient_c,
    sum(f.cooling_index_sum) / nullif(sum(f.cooling_index_readings), 0) AS cooling_index
FROM dw.fact_motor_hour f JOIN dw.dim_motor m USING (motor_key) JOIN dw.dim_date d USING (date_key)
GROUP BY ALL;

-- Mỗi ngày trong quá khứ là một gốc dự báo: chỉ dùng trend_days ngày tính đến gốc, không nhìn trước.
CREATE OR REPLACE TABLE stg.forecast_origin AS
SELECT o.motor_code, o.full_date AS origin_date,
    regr_slope(h.cooling_index, date_diff('day', o.full_date, h.full_date)) AS index_slope,
    regr_intercept(h.cooling_index, date_diff('day', o.full_date, h.full_date)) AS index_now,
    corr(h.cooling_index, date_diff('day', o.full_date, h.full_date)) AS index_corr,
    avg(h.peak_c) AS mean_peak_c, any_value(o.peak_c) AS last_peak_c, avg(h.ambient_c) AS mean_ambient_c,
    avg(h.peak_c - h.ambient_c) / avg(h.cooling_index) AS rise_per_index_c,
    coalesce(index_slope * getvariable('trend_days') > getvariable('rising_index')
             AND index_corr > getvariable('rising_corr')
             AND count(h.cooling_index) >= getvariable('min_trend_days'), false) AS is_rising,
    mean_ambient_c + rise_per_index_c * index_now AS trend_c
FROM stg.motor_day o
JOIN stg.motor_day h ON h.motor_code = o.motor_code
    AND h.full_date BETWEEN o.full_date - (getvariable('trend_days') - 1)::INTEGER AND o.full_date
WHERE o.full_date >= (SELECT min(full_date) FROM stg.motor_day) + (getvariable('trend_days') - 1)::INTEGER
GROUP BY ALL;

CREATE OR REPLACE TABLE stg.forecast_all AS
SELECT o.motor_code, o.origin_date, h.horizon_day::INTEGER AS horizon_day, o.origin_date + h.horizon_day::INTEGER AS target_date, o.is_rising,
    CASE WHEN o.is_rising THEN o.mean_ambient_c + o.rise_per_index_c * (o.index_now + o.index_slope * h.horizon_day)
         ELSE o.mean_peak_c END AS forecast_c,
    o.last_peak_c AS naive_c
FROM stg.forecast_origin o CROSS JOIN range(1, getvariable('backtest_days') + 1) h(horizon_day);

-- Thử lại trên quá khứ, so với cách đoán đơn giản nhất: giữ nguyên nhiệt độ của ngày gốc. Bỏ các gốc có lệnh sửa chữa xen vào, vì dự báo trả lời câu hỏi "nếu không xử lý".
-- Thử xa hơn khoảng dự báo (backtest_days) để thấy từ ngày nào sai số không còn chấp nhận được.
CREATE OR REPLACE TABLE dw.fact_forecast_error AS
SELECT f.is_rising, f.horizon_day, count(f.forecast_c - a.peak_c)::INTEGER AS trials,
    avg(abs(f.forecast_c - a.peak_c)) AS mean_error_c, avg(abs(f.naive_c - a.peak_c)) AS naive_error_c,
    quantile_cont(abs(f.forecast_c - a.peak_c), 0.8) AS band_c
FROM stg.forecast_all f
JOIN stg.motor_day a ON a.motor_code = f.motor_code AND a.full_date = f.target_date
WHERE NOT EXISTS (SELECT 1 FROM dw.fact_work_order w JOIN dw.dim_motor m USING (motor_key)
    WHERE m.motor_code = f.motor_code AND w.order_type = 'Sửa chữa'
      AND w.started_at::DATE BETWEEN f.origin_date - getvariable('trend_days')::INTEGER AND f.target_date)
GROUP BY ALL;

-- Hạt: một động cơ trong một ngày. Ngày đã qua có trend_c, và peak_c nếu máy chạy đủ 12 giờ; ngày sắp tới có forecast_c và khoảng 80%.
-- Ngày cuối có cả hai: forecast_c bằng trend_c để đường dự báo nối liền đường xu hướng.
-- date_key của ngày sắp tới là ngày lập dự báo, để bộ lọc tháng giữ dự báo đi cùng tháng cuối.
CREATE OR REPLACE TABLE dw.fact_motor_outlook AS
WITH last_day AS (SELECT max(full_date) AS origin_date FROM stg.motor_day)
SELECT m.motor_key, CAST(strftime(a.full_date, '%Y%m%d') AS INTEGER) AS date_key, a.full_date AS outlook_date,
    0 AS horizon_day, coalesce(o.is_rising, false) AS is_rising, a.peak_c, o.trend_c,
    CASE WHEN a.full_date = l.origin_date THEN o.trend_c END AS forecast_c,
    CASE WHEN a.full_date = l.origin_date THEN o.trend_c END AS low_c, CASE WHEN a.full_date = l.origin_date THEN o.trend_c END AS high_c
FROM stg.motor_day a CROSS JOIN last_day l
JOIN dw.dim_motor m ON m.motor_code = a.motor_code AND a.full_date >= m.valid_from AND a.full_date < m.valid_to
LEFT JOIN stg.forecast_origin o ON o.motor_code = a.motor_code AND o.origin_date = a.full_date
UNION ALL
SELECT m.motor_key, CAST(strftime(f.origin_date, '%Y%m%d') AS INTEGER), f.target_date, f.horizon_day, f.is_rising,
    NULL, NULL, f.forecast_c, f.forecast_c - e.band_c, f.forecast_c + e.band_c
FROM stg.forecast_all f JOIN last_day USING (origin_date)
JOIN dw.dim_motor m ON m.motor_code = f.motor_code AND m.is_current
JOIN dw.fact_forecast_error e USING (is_rising, horizon_day)
WHERE f.horizon_day <= getvariable('forecast_days');
