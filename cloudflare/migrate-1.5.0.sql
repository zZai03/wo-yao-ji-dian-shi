-- 我要记点事 · 1.5.0 双云存档迁移（已有 D1 数据库执行一次；全新数据库直接用 schema.sql）
-- 旧表每个用户只有一份快照（user_id 单主键），迁移后归入「自动存档」槽 slot='auto'；
-- 之后同一用户可再并存一份「主动存档」slot='manual'。
-- 执行顺序：先在 D1 Console 执行本文件，再部署新版 _worker.js（旧 Worker 兼容新表，新 Worker 不兼容旧表）。

ALTER TABLE snapshots RENAME TO snapshots_legacy;

CREATE TABLE snapshots (
  user_id TEXT NOT NULL,
  slot TEXT NOT NULL DEFAULT 'auto',
  ciphertext TEXT NOT NULL,
  schema_version INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, slot)
);

INSERT OR IGNORE INTO snapshots (user_id, slot, ciphertext, schema_version, updated_at)
  SELECT user_id, 'auto', ciphertext, schema_version, updated_at FROM snapshots_legacy;

DROP TABLE snapshots_legacy;
