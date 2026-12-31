import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import db from './db.js';
import finance from './finance.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use('/api/finance', finance);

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

// Tên khách đã dùng, gộp các cách viết chỉ khác chữ hoa/khoảng trắng, lấy cách viết phổ biến nhất
app.get('/api/customers', (req, res) => {
  const rows = db.prepare('SELECT customer AS name, COUNT(*) AS n FROM tasks GROUP BY customer ORDER BY n DESC, MIN(id)').all();
  const byKey = new Map();
  for (const { name, n } of rows) {
    const shown = (name || '').normalize('NFC').trim().replace(/\s+/g, ' ');
    if (!/\p{L}/u.test(shown)) continue; // bỏ ".", "..."
    const key = shown.toLowerCase();
    if (byKey.has(key)) byKey.get(key).count += n;
    else byKey.set(key, { name: shown, count: n });
  }
  res.json([...byKey.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'vi')));
});

app.post('/api/tasks', (req, res) => {
  const { task_date, title, time, task_type, assignee, customer, note, location, manager } = req.body;
  if (!task_date?.trim() || !title?.trim() || !time?.trim() || !task_type?.trim() ||
    !customer?.trim()) {
    return res.status(400).json({ error: 'Missing required fields' });
  }
  const stmt = db.prepare(
    'INSERT INTO tasks (task_date, title, time, task_type, assignee, customer, note, location, manager) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );
  const result = stmt.run(
    task_date.trim(),
    title.trim(),
    time.trim(),
    task_type.trim(),
    assignee?.trim() ?? '',
    customer?.trim() ?? '',
    note?.trim() ?? '',
    location?.trim() ?? '',
    manager?.trim() ?? ''
  );
  const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(task);
});

app.put('/api/tasks/:id', (req, res) => {
  const { id } = req.params;
  const existing = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Task not found' });

  const { task_date, title, time, task_type, assignee, customer, note, location, manager } = req.body;
  const resolvedCustomer = customer?.trim() ?? existing.customer ?? '';
  if (!resolvedCustomer) {
    return res.status(400).json({ error: 'Khách hàng là bắt buộc' });
  }
  db.prepare(
    'UPDATE tasks SET task_date = ?, title = ?, time = ?, task_type = ?, assignee = ?, customer = ?, note = ?, location = ?, manager = ? WHERE id = ?'
  ).run(
    task_date?.trim() ?? existing.task_date,
    title?.trim() ?? existing.title,
    time?.trim() ?? existing.time,
    task_type?.trim() ?? existing.task_type,
    assignee?.trim() ?? existing.assignee,
    resolvedCustomer,
    note?.trim() ?? existing.note ?? '',
    location?.trim() ?? existing.location ?? '',
    manager?.trim() ?? existing.manager ?? '',
    id
  );
  const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
  res.json(task);
});

//app.delete('/api/tasks/:id', (req, res) => {
//  const { id } = req.params;
//  const result = db.prepare('DELETE FROM tasks WHERE id = ?').run(id);
//  if (result.changes === 0) return res.status(404).json({ error: 'Task not found' });
//  res.status(204).send();
//});
app.delete('/api/tasks/:id', (req, res) => {
  try {
    const { id } = req.params;

    console.log('DELETE task ID:', id);

    const result = db
      .prepare('DELETE FROM tasks WHERE id = ?')
      .run(id);

    console.log('Số dòng đã xóa:', result.changes);

    if (result.changes === 0) {
      return res.status(404).json({
        error: 'Không tìm thấy công việc',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Đã xóa công việc',
      id,
    });
  } catch (error) {
    console.error('Lỗi DELETE backend:', error);

    return res.status(500).json({
      error: error.message || 'Không thể xóa công việc',
    });
  }
});

const publicDir = path.join(__dirname, 'public');
app.use(express.static(publicDir));
app.get(/^(?!\/api).*/, (req, res) => {
  res.sendFile(path.join(publicDir, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Team schedule API running on http://localhost:${PORT}`);
});