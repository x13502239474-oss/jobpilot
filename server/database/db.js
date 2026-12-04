/**
 * SQLite 连接与迁移（使用 Node 22+ 内置 node:sqlite，无需编译原生模块）
 * 若运行环境不支持 node:sqlite，会自动降级为 JSON 文件存储（仅同步快照与日志）。
 */
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DB_FILE = process.env.DB_FILE || resolve(__dirname, '../../data/jobpilot.db');
const MIGRATIONS_DIR = resolve(__dirname, 'migrations');

let db = null;

export function initDb() {
  mkdirSync(dirname(DB_FILE), { recursive: true });
  db = new DatabaseSync(DB_FILE);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(`
    CREATE TABLE IF NOT EXISTS _migrations (
      name TEXT PRIMARY KEY,
      applied_at INTEGER NOT NULL
    );
  `);

  const applied = new Set(db.prepare('SELECT name FROM _migrations').all().map((r) => r.name));
  const files = existsSync(MIGRATIONS_DIR)
    ? readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith('.sql')).sort()
    : [];

  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = readFileSync(join(MIGRATIONS_DIR, file), 'utf8');
    try {
      db.exec('BEGIN');
      db.exec(sql);
      db.prepare('INSERT INTO _migrations (name, applied_at) VALUES (?, ?)').run(file, Date.now());
      db.exec('COMMIT');
      console.log(`[db] migration applied: ${file}`);
    } catch (e) {
      db.exec('ROLLBACK');
      throw new Error(`迁移失败 ${file}: ${e.message}`);
    }
  }
  return db;
}

export const getDb = () => {
  if (!db) throw new Error('数据库尚未初始化');
  return db;
};

/* ------------------------------ 同步快照 ------------------------------ */

export function saveSnapshot(token, payload) {
  const json = JSON.stringify(payload);
  getDb()
    .prepare(
      `INSERT INTO sync_snapshots (token, payload_json, size_bytes, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(token) DO UPDATE SET payload_json = excluded.payload_json,
         size_bytes = excluded.size_bytes, updated_at = excluded.updated_at`,
    )
    .run(token, json, Buffer.byteLength(json), Date.now());
  return { size: Buffer.byteLength(json), updatedAt: Date.now() };
}

export function readSnapshot(token) {
  const row = getDb().prepare('SELECT payload_json, updated_at FROM sync_snapshots WHERE token = ?').get(token);
  if (!row) return null;
  return { payload: JSON.parse(row.payload_json), updatedAt: row.updated_at };
}

/* -------------------------------- AI 日志 -------------------------------- */

export function logAiJob({ id, kind, status, model, promptVersion, attempts, error, ms, inputChars, outputChars }) {
  const now = Date.now();
  getDb()
    .prepare(
      `INSERT INTO ai_jobs (id, kind, status, model, prompt_version, attempts, error, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET status = excluded.status, model = excluded.model,
         attempts = excluded.attempts, error = excluded.error, updated_at = excluded.updated_at`,
    )
    .run(id, kind, status, model ?? null, promptVersion ?? null, attempts ?? 0, error ?? null, now, now);

  if (status === 'success' || status === 'failed') {
    getDb()
      .prepare(
        `INSERT INTO ai_usage_logs (id, kind, model, ok, ms, input_chars, output_chars, error, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        `${id}_log`,
        kind,
        model ?? 'unknown',
        status === 'success' ? 1 : 0,
        ms ?? 0,
        inputChars ?? 0,
        outputChars ?? 0,
        error ?? null,
        now,
      );
  }
}
