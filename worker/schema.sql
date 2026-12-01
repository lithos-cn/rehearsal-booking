-- 树音琴行排练室预约系统 · D1 数据库初始化脚本
-- 在 Cloudflare 控制台运行：wrangler d1 execute rehearsal-db --file=schema.sql

CREATE TABLE IF NOT EXISTS users (
  openid      TEXT PRIMARY KEY,
  nick_name   TEXT DEFAULT '用户',
  phone       TEXT,
  role        TEXT DEFAULT NULL, -- NULL=普通用户 | 'operator'=运营者 | 'admin'=管理员
  created_at  INTEGER
);

CREATE TABLE IF NOT EXISTS bookings (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  openid         TEXT    NOT NULL,
  nick_name      TEXT,
  phone          TEXT,
  room_type      TEXT    NOT NULL, -- 'band' | 'drum'
  date           TEXT    NOT NULL, -- 'YYYY-MM-DD'
  start_time     TEXT    NOT NULL, -- 'HH:MM'
  end_time       TEXT    NOT NULL,
  start_minutes  INTEGER NOT NULL,
  end_minutes    INTEGER NOT NULL,
  message        TEXT    DEFAULT '',
  status         TEXT    DEFAULT 'confirmed', -- 'confirmed' | 'cancelled'
  created_at     INTEGER,
  cancelled_at   INTEGER,
  cancelled_by   TEXT    -- 'user' | 'staff'
);

CREATE TABLE IF NOT EXISTS locked_slots (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  date           TEXT    NOT NULL,
  start_time     TEXT    NOT NULL,
  end_time       TEXT    NOT NULL,
  start_minutes  INTEGER NOT NULL,
  end_minutes    INTEGER NOT NULL,
  reason         TEXT    DEFAULT '',
  created_by     TEXT,
  created_at     INTEGER
);

-- 索引：冲突检测 & 常用查询
CREATE INDEX IF NOT EXISTS idx_bookings_date   ON bookings(date, status);
CREATE INDEX IF NOT EXISTS idx_bookings_openid ON bookings(openid);
CREATE INDEX IF NOT EXISTS idx_locked_date     ON locked_slots(date);
CREATE INDEX IF NOT EXISTS idx_users_phone     ON users(phone);
