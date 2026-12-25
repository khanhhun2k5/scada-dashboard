-- Mỗi dòng là một kiểm tra; violations phải bằng 0, nếu không lô nạp bị dừng.
SELECT 'Tổng số dòng fact_reading khớp vùng đệm' AS check_name,
    abs((SELECT count(*) FROM dw.fact_reading) - (SELECT count(*) FROM stg.reading_clean)) AS violations
UNION ALL SELECT 'Hạt fact_reading là duy nhất',
    (SELECT count(*) FROM (SELECT 1 FROM dw.fact_reading GROUP BY motor_key, reading_ts HAVING count(*) > 1))
UNION ALL SELECT 'Phút nóng theo giờ khớp chi tiết',
    abs((SELECT sum(warning_minutes + critical_minutes) FROM dw.fact_motor_hour)
      - (SELECT count(*) * getvariable('sample_minutes') FROM dw.fact_reading WHERE severity_key >= 1))
UNION ALL SELECT 'Phút nóng theo đợt khớp chi tiết',
    abs((SELECT sum(hot_minutes) FROM dw.fact_overheat_episode)
      - (SELECT count(*) * getvariable('sample_minutes') FROM dw.fact_reading WHERE severity_key >= 1))
UNION ALL SELECT 'Mỗi động cơ có đúng một phiên bản hiện hành',
    (SELECT count(*) FROM (SELECT motor_code FROM dw.dim_motor GROUP BY motor_code HAVING count(*) FILTER (is_current) <> 1))
UNION ALL SELECT 'Mỗi phiên bản động cơ có vị trí nằm đúng khu vực',
    (SELECT count(*) FROM src.motor_spec_history h LEFT JOIN src.mount_position p USING (position_code) WHERE p.area_id IS DISTINCT FROM h.area_id)
UNION ALL SELECT 'Không có hai động cơ cùng một vị trí hiện hành',
    (SELECT count(*) FROM (SELECT 1 FROM dw.dim_motor WHERE is_current GROUP BY position_code HAVING count(*) > 1))
UNION ALL SELECT 'Không mất cảnh báo cũ khi nối SCD2',
    abs((SELECT count(*) FROM dw.fact_legacy_alert) - (SELECT count(*) FROM src.alert_log))
UNION ALL SELECT 'Không mất lệnh bảo trì khi nối SCD2',
    abs((SELECT count(*) FROM dw.fact_work_order) - (SELECT count(*) FROM src.work_order))
UNION ALL SELECT 'Mỗi động cơ có đủ số ngày dự báo',
    abs((SELECT count(*) FROM dw.fact_motor_outlook WHERE horizon_day > 0)
      - (SELECT count(DISTINCT motor_code) FROM dw.dim_motor) * getvariable('forecast_days'))
UNION ALL SELECT 'Mỗi động cơ có đúng một mức cảnh báo ở ngày cuối',
    abs((SELECT count(*) FROM dw.fact_motor_status WHERE date_key = (SELECT max(date_key) FROM dw.dim_date))
      - (SELECT count(DISTINCT motor_code) FROM dw.dim_motor))
UNION ALL SELECT 'Nhật ký động cơ đủ đợt quá nhiệt, cảnh báo sớm và lệnh bảo trì',
    abs((SELECT count(*) FROM dw.fact_motor_event) - (SELECT count(*) FROM dw.fact_overheat_episode) - (SELECT count(*) FROM dw.fact_surge_warning)
      - (SELECT count(*) FROM dw.fact_work_order WHERE started_at IS NOT NULL));
