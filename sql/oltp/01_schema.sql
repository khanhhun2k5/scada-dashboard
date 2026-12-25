-- Hệ thống bảo trì CMMS và nhật ký cảnh báo cũ (SQLite), chuẩn hóa 3NF.
CREATE TABLE area (
    area_id   INTEGER PRIMARY KEY,
    area_name TEXT NOT NULL UNIQUE
);
CREATE TABLE insulation_class (
    class_code TEXT PRIMARY KEY,
    limit_c    INTEGER NOT NULL,
    warning_c  INTEGER NOT NULL,
    critical_c INTEGER NOT NULL,
    CHECK (warning_c < critical_c AND critical_c < limit_c)
);
-- Chỗ lắp động cơ trên mặt bằng nhà máy. Tọa độ tính bằng mét từ góc tây nam hàng rào.
CREATE TABLE mount_position (
    position_code        TEXT PRIMARY KEY,
    area_id              INTEGER NOT NULL REFERENCES area (area_id),
    building             TEXT NOT NULL,
    floor_name           TEXT NOT NULL,
    elevation_m          REAL NOT NULL,
    site_x_m             REAL NOT NULL,
    site_y_m             REAL NOT NULL,
    isolation_panel      TEXT NOT NULL,
    grid_ref             TEXT NOT NULL,
    latitude             REAL NOT NULL,
    longitude            REAL NOT NULL,
    walk_from_workshop_m INTEGER NOT NULL,
    walk_route           TEXT NOT NULL,
    UNIQUE (site_x_m, site_y_m, elevation_m)
);
CREATE TABLE motor (
    motor_code       TEXT PRIMARY KEY,
    area_id          INTEGER NOT NULL REFERENCES area (area_id),
    position_code    TEXT NOT NULL UNIQUE REFERENCES mount_position (position_code),
    equipment        TEXT NOT NULL,
    manufacturer     TEXT NOT NULL,
    power_kw         INTEGER NOT NULL,
    rated_voltage_v  INTEGER NOT NULL,
    rated_current_a  REAL NOT NULL,
    rated_speed_rpm  INTEGER NOT NULL,
    insulation_class TEXT NOT NULL REFERENCES insulation_class (class_code),
    criticality      TEXT NOT NULL CHECK (criticality IN ('A', 'B', 'C')),
    install_date     TEXT NOT NULL
);
CREATE TABLE motor_spec_history (
    motor_code       TEXT NOT NULL REFERENCES motor (motor_code),
    effective_from   TEXT NOT NULL,
    insulation_class TEXT NOT NULL REFERENCES insulation_class (class_code),
    area_id          INTEGER NOT NULL REFERENCES area (area_id),
    position_code    TEXT NOT NULL REFERENCES mount_position (position_code),
    reason           TEXT NOT NULL,
    PRIMARY KEY (motor_code, effective_from)
);
CREATE TABLE alert_log (
    alert_id        INTEGER PRIMARY KEY,
    motor_code      TEXT NOT NULL REFERENCES motor (motor_code),
    raised_at       TEXT NOT NULL,
    acknowledged_at TEXT,
    closed_at       TEXT,
    threshold_c     REAL NOT NULL,
    peak_c          REAL NOT NULL
);
CREATE TABLE work_order (
    work_order_id    INTEGER PRIMARY KEY,
    motor_code       TEXT NOT NULL REFERENCES motor (motor_code),
    order_type       TEXT NOT NULL CHECK (order_type IN ('Sửa chữa', 'Định kỳ')),
    fault_code       TEXT,
    description      TEXT NOT NULL,
    assigned_to      TEXT NOT NULL,
    opened_at        TEXT NOT NULL,
    accepted_at      TEXT,
    due_at           TEXT NOT NULL,
    started_at       TEXT,
    completed_at     TEXT,
    downtime_minutes INTEGER NOT NULL
);
