-- 我要记点事 · Cloudflare D1（SQLite）建表语句
-- 用法：Cloudflare 控制台 → Storage & Databases → D1 → 选中数据库 → Console，
-- 粘贴本文件全部语句执行一次即可（重复执行安全，均为 IF NOT EXISTS）。
-- 只存账号哈希与会话摘要、客户端加密后的快照密文，不存任何明文口令或明文数据。

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  password_iterations INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_digest TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  revoked_at TEXT
);

-- 每个用户最多两份快照：slot = 'auto'（自动上传存档）/ 'manual'（主动上传存档）。
-- 已有旧库（单档、user_id 单主键）请执行 migrate-1.5.0.sql 一次，不要直接重跑本文件。
CREATE TABLE IF NOT EXISTS snapshots (
  user_id TEXT NOT NULL,
  slot TEXT NOT NULL DEFAULT 'auto',
  ciphertext TEXT NOT NULL,
  schema_version INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, slot)
);

CREATE TABLE IF NOT EXISTS auth_limiter (
  key TEXT PRIMARY KEY,
  window_started_at TEXT NOT NULL,
  attempt_count INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions (expires_at);
