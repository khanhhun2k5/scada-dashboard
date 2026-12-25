-- Trích xuất và làm sạch. Biến phiên: raw_glob. Bảng OLTP đã được nạp vào schema src.
CREATE OR REPLACE TABLE stg.reading_raw AS
SELECT * FROM read_csv(getvariable('raw_glob'), header = true, filename = 'source_file',
    types = {'reading_ts': 'TIMESTAMP', 'motor_code': 'VARCHAR', 'gateway_id': 'VARCHAR', 'run_state': 'VARCHAR',
             'winding_u_c': 'DOUBLE', 'winding_v_c': 'DOUBLE', 'winding_w_c': 'DOUBLE'});

CREATE OR REPLACE TABLE stg.reading_clean AS
WITH deduplicated AS (
    SELECT * FROM stg.reading_raw
    QUALIFY row_number() OVER (PARTITION BY motor_code, reading_ts ORDER BY source_file) = 1
), validated AS (
    -- Giá trị ngoài dải đo PT100 (-40 đến 250 °C) là lỗi cảm biến, không phải nhiệt độ.
    SELECT *,
        CASE WHEN winding_u_c BETWEEN -40 AND 250 THEN winding_u_c END AS valid_u,
        CASE WHEN winding_v_c BETWEEN -40 AND 250 THEN winding_v_c END AS valid_v,
        CASE WHEN winding_w_c BETWEEN -40 AND 250 THEN winding_w_c END AS valid_w
    FROM deduplicated
)
SELECT reading_ts, motor_code, run_state = 'RUN' AS is_running,
    -- Pha nóng nhất quyết định tuổi thọ cách điện. greatest() bỏ qua NULL.
    greatest(valid_u, valid_v, valid_w) AS winding_c,
    greatest(bearing_de_c, bearing_nde_c) AS bearing_c,
    ambient_c, load_pct, voltage_unbalance_pct, vibration_mm_s
FROM validated;

CREATE OR REPLACE TABLE etl.quality_event AS
SELECT 'Trùng (động cơ, thời điểm)' AS rule_name, 'Giữ một bản ghi' AS action,
       (SELECT count(*) FROM stg.reading_raw) - (SELECT count(*) FROM stg.reading_clean) AS affected_rows
UNION ALL
SELECT 'Nhiệt độ ngoài dải đo', 'Gán NULL cho pha lỗi, dùng các pha còn lại',
       count(*) FROM stg.reading_raw WHERE winding_u_c NOT BETWEEN -40 AND 250
UNION ALL
SELECT 'Mất cả ba pha', 'Giữ dòng, nhiệt độ NULL, không tính vào phút cảnh báo',
       count(*) FROM stg.reading_clean WHERE winding_c IS NULL;
