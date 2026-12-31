import { DatabaseSync } from 'node:sqlite';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = process.env.DB_PATH || path.join(__dirname, 'schedule.db');
const db = new DatabaseSync(dbPath);

db.exec(`
  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_date TEXT NOT NULL,            -- ISO date, e.g. "2026-07-06"
    title TEXT NOT NULL,
    time TEXT NOT NULL,                 -- e.g. "09:00 - 10:30"
    task_type TEXT NOT NULL,
    assignee TEXT NOT NULL,
    customer TEXT DEFAULT '',
    note TEXT DEFAULT '',
    location TEXT DEFAULT '',
    manager TEXT DEFAULT '',            -- người phụ trách, đầu mối liên hệ
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )
`);

const existingColumns = db.prepare('PRAGMA table_info(tasks)').all().map((c) => c.name);
if (!existingColumns.includes('customer')) {
  db.exec(`ALTER TABLE tasks ADD COLUMN customer TEXT DEFAULT ''`);
}
if (!existingColumns.includes('note')) {
  db.exec(`ALTER TABLE tasks ADD COLUMN note TEXT DEFAULT ''`);
}
if (!existingColumns.includes('location')) {
  db.exec(`ALTER TABLE tasks ADD COLUMN location TEXT DEFAULT ''`);
}
if (!existingColumns.includes('manager')) {
  db.exec(`ALTER TABLE tasks ADD COLUMN manager TEXT DEFAULT ''`);
}

export default db;
