import { DatabaseSync } from 'node:sqlite';
import path from 'path';
import { fileURLToPath } from 'url';

// Số liệu tài chính nằm ở file riêng, tách khỏi schedule.db (đang được git theo dõi).
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const schedulePath = process.env.DB_PATH || path.join(__dirname, 'schedule.db');
const dbPath = process.env.FINANCE_DB_PATH || path.join(path.dirname(schedulePath), 'finance.db');

const fdb = new DatabaseSync(dbPath);
fdb.exec(`
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    month TEXT NOT NULL,                 -- "2026-11"
    name TEXT NOT NULL,
    customer TEXT NOT NULL DEFAULT '',
    revenue INTEGER,                     -- NULL = chưa có giá, 0 = không thu tiền
    invoiced INTEGER NOT NULL DEFAULT 0,
    invoice_no TEXT NOT NULL DEFAULT '',
    paid_amount INTEGER NOT NULL DEFAULT 0,
    paid_date TEXT NOT NULL DEFAULT '',
    note TEXT NOT NULL DEFAULT ''
  );
  CREATE INDEX IF NOT EXISTS idx_projects_month ON projects(month);

  -- Một việc trên lịch thuộc tối đa một dự án. project_id NULL = bỏ qua (nghỉ phép...).
  CREATE TABLE IF NOT EXISTS task_links (
    task_id INTEGER PRIMARY KEY,
    project_id INTEGER REFERENCES projects(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS labor (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    staff_name TEXT NOT NULL,
    kind TEXT NOT NULL,                  -- noibo | ctv | ngoai
    qty REAL NOT NULL,                   -- số công
    rate INTEGER NOT NULL,               -- đơn giá một công
    amount INTEGER NOT NULL
  );

  -- project_id NULL = chi phí chung của tháng
  CREATE TABLE IF NOT EXISTS expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    month TEXT NOT NULL,
    project_id INTEGER REFERENCES projects(id) ON DELETE CASCADE,
    category TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    amount INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_expenses_month ON expenses(month);

  CREATE TABLE IF NOT EXISTS staff (
    name TEXT PRIMARY KEY,
    kind TEXT NOT NULL,
    rate INTEGER NOT NULL,
    aliases TEXT NOT NULL DEFAULT ''     -- tên viết khác trên lịch, cách nhau bằng dấu phẩy
  );
`);

export function transaction(fn) {
  fdb.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    fdb.exec('COMMIT');
    return result;
  } catch (err) {
    fdb.exec('ROLLBACK');
    throw err;
  }
}

export default fdb;
