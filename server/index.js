import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import db from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 4000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';

app.post('/api/admin/login', (req, res) => {
  const { password } = req.body;
  if (password === ADMIN_PASSWORD) {
    return res.json({ success: true });
  }
  res.status(401).json({ success: false, error: 'Sai mật khẩu' });
});

app.get('/api/tasks', (req, res) => {
  const { start, end } = req.query;
  if (start && end) {
    const tasks = db
      .prepare('SELECT * FROM tasks WHERE task_date BETWEEN ? AND ? ORDER BY task_date, time')
      .all(start, end);
    return res.json(tasks);
  }
  const tasks = db.prepare('SELECT * FROM tasks ORDER BY task_date, time').all();
  res.json(tasks);
});

app.post('/api/tasks', (req, res) => {
  const { task_date, title, time, task_type, assignee, customer, note } = req.body;
  if (!task_date?.trim() || !title?.trim() || !time?.trim() || !task_type?.trim() || !assignee?.trim() ||
    !customer?.trim()) {
    return res.status(400).json({ error: 'Missing required fields' });
  }
  const stmt = db.prepare(
    'INSERT INTO tasks (task_date, title, time, task_type, assignee, customer, note) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  const result = stmt.run(
    task_date.trim(),
    title.trim(),
    time.trim(),
    task_type.trim(),
    assignee.trim(),
    customer?.trim() ?? '',
    note?.trim() ?? ''
  );
  const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(task);
});

app.put('/api/tasks/:id', (req, res) => {
  const { id } = req.params;
  const existing = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Task not found' });

  const { task_date, title, time, task_type, assignee, customer, note } = req.body;
  db.prepare(
    'UPDATE tasks SET task_date = ?, title = ?, time = ?, task_type = ?, assignee = ?, customer = ?, note = ? WHERE id = ?'
  ).run(
    task_date?.trim() ?? existing.task_date,
    title?.trim() ?? existing.title,
    time?.trim() ?? existing.time,
    task_type?.trim() ?? existing.task_type,
    assignee?.trim() ?? existing.assignee,
    customer?.trim() ?? existing.customer ?? '',
    note?.trim() ?? existing.note ?? '',
    id
  );
  const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
  res.json(task);
});

app.delete('/api/tasks/:id', (req, res) => {
  const { id } = req.params;
  const result = db.prepare('DELETE FROM tasks WHERE id = ?').run(id);
  if (result.changes === 0) return res.status(404).json({ error: 'Task not found' });
  res.status(204).send();
});

const publicDir = path.join(__dirname, 'public');
app.use(express.static(publicDir));
app.get(/^(?!\/api).*/, (req, res) => {
  res.sendFile(path.join(publicDir, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Team schedule API running on http://localhost:${PORT}`);
});