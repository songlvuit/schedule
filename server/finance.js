import { Router } from 'express';
import tasksDb from './db.js';
import fdb, { transaction } from './financeDb.js';
import { login, logout, requireFinance } from './financeAuth.js';

const router = Router();
const KINDS = ['noibo', 'ctv', 'ngoai'];
const CATEGORIES = ['thue_ngoai', 'thiet_bi', 'phat_sinh', 'phu_cap', 'bao_hiem', 'co_dinh', 'khac'];
const FIXED = ['phu_cap', 'bao_hiem', 'co_dinh']; // không tính vào chi phí trực tiếp

class BadRequest extends Error {}
const bad = (msg) => { throw new BadRequest(msg); };

// ---------- kiểm tra dữ liệu vào ----------
function vMonth(v) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(v || '')) bad('Tháng không hợp lệ.');
  return v;
}
function vMoney(v, label) {
  if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < 0) bad(`${label} phải là số nguyên không âm.`);
  return v;
}
function vText(v, label, required = false) {
  const s = String(v ?? '').trim();
  if (required && !s) bad(`Thiếu ${label}.`);
  if (s.length > 1000) bad(`${label} quá dài.`);
  return s;
}
function vList(v) {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v) || v.length > 1000) bad('Danh sách không hợp lệ.');
  return v;
}
function vLabor(row) {
  const qty = Number(row.qty);
  if (!Number.isFinite(qty) || qty <= 0 || qty > 1000) bad('Số công phải lớn hơn 0.');
  if (!KINDS.includes(row.kind)) bad('Loại nhân sự không hợp lệ.');
  const rate = vMoney(row.rate, 'Đơn giá');
  return { staff_name: vText(row.staff_name, 'tên nhân sự', true), kind: row.kind, qty, rate, amount: Math.round(qty * rate) };
}
function vExpense(row) {
  if (!CATEGORIES.includes(row.category)) bad('Loại chi phí không hợp lệ.');
  return { category: row.category, description: vText(row.description, 'nội dung chi'), amount: vMoney(row.amount, 'Số tiền chi') };
}
function vProject(b) {
  const paid_date = vText(b.paid_date, 'ngày thu');
  if (paid_date && !/^\d{4}-\d{2}-\d{2}$/.test(paid_date)) bad('Ngày thu không hợp lệ.');
  return {
    month: vMonth(b.month),
    name: vText(b.name, 'tên dự án', true),
    customer: vText(b.customer, 'khách hàng'),
    revenue: b.revenue === null || b.revenue === undefined ? null : vMoney(b.revenue, 'Doanh thu'),
    invoiced: b.invoiced ? 1 : 0,
    invoice_no: vText(b.invoice_no, 'số hoá đơn'),
    paid_amount: vMoney(b.paid_amount ?? 0, 'Số đã thu'),
    paid_date,
    note: vText(b.note, 'ghi chú'),
    task_ids: vList(b.task_ids).map((id) => (Number.isSafeInteger(id) ? id : bad('Mã việc không hợp lệ.'))),
    labor: vList(b.labor).map(vLabor),
    expenses: vList(b.expenses).map(vExpense),
  };
}

// ---------- ghi ----------
function writeProject(p, id = null) {
  const cols = [p.month, p.name, p.customer, p.revenue, p.invoiced, p.invoice_no, p.paid_amount, p.paid_date, p.note];
  if (id === null) {
    id = Number(fdb.prepare(
      `INSERT INTO projects (month, name, customer, revenue, invoiced, invoice_no, paid_amount, paid_date, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(...cols).lastInsertRowid);
  } else {
    fdb.prepare(
      `UPDATE projects SET month = ?, name = ?, customer = ?, revenue = ?, invoiced = ?, invoice_no = ?,
       paid_amount = ?, paid_date = ?, note = ? WHERE id = ?`
    ).run(...cols, id);
    for (const t of ['task_links', 'labor', 'expenses']) fdb.prepare(`DELETE FROM ${t} WHERE project_id = ?`).run(id);
  }
  const link = fdb.prepare('INSERT OR REPLACE INTO task_links (task_id, project_id) VALUES (?, ?)');
  for (const t of p.task_ids) link.run(t, id);
  const lab = fdb.prepare('INSERT INTO labor (project_id, staff_name, kind, qty, rate, amount) VALUES (?, ?, ?, ?, ?, ?)');
  for (const l of p.labor) lab.run(id, l.staff_name, l.kind, l.qty, l.rate, l.amount);
  const exp = fdb.prepare('INSERT INTO expenses (month, project_id, category, description, amount) VALUES (?, ?, ?, ?, ?)');
  for (const e of p.expenses) exp.run(p.month, id, e.category, e.description, e.amount);
  return id;
}

function writeStaff(rows) {
  const list = vList(rows).map((s) => {
    if (!KINDS.includes(s.kind)) bad('Loại nhân sự không hợp lệ.');
    return [vText(s.name, 'tên nhân sự', true), s.kind, vMoney(s.rate, 'Đơn giá'), vText(s.aliases, 'tên khác')];
  });
  if (new Set(list.map((s) => s[0].toLowerCase())).size !== list.length) bad('Có hai nhân sự trùng tên.');
  fdb.exec('DELETE FROM staff');
  const st = fdb.prepare('INSERT INTO staff (name, kind, rate, aliases) VALUES (?, ?, ?, ?)');
  for (const s of list) st.run(...s);
}

// ---------- đọc ----------
const sum = (rows, f = (r) => r.amount) => rows.reduce((t, r) => t + f(r), 0);

function monthData(month) {
  const tasks = tasksDb
    .prepare('SELECT id, task_date, title, time, task_type, assignee, customer FROM tasks WHERE task_date LIKE ? ORDER BY task_date, time')
    .all(`${month}-%`);
  const links = new Map(fdb.prepare('SELECT task_id, project_id FROM task_links').all().map((l) => [l.task_id, l.project_id]));
  const labor = fdb.prepare('SELECT l.* FROM labor l JOIN projects p ON p.id = l.project_id WHERE p.month = ? ORDER BY l.id').all(month);
  const expenses = fdb.prepare('SELECT * FROM expenses WHERE month = ? ORDER BY id').all(month);
  const findTask = tasksDb.prepare('SELECT id, task_date, title, time, task_type, assignee, customer FROM tasks WHERE id = ?');
  const byProject = new Map();
  for (const [taskId, pid] of links) {
    if (pid === null) continue;
    if (!byProject.has(pid)) byProject.set(pid, []);
    byProject.get(pid).push(taskId);
  }

  const projects = fdb.prepare('SELECT * FROM projects WHERE month = ? ORDER BY id').all(month).map((p) => {
    const pl = labor.filter((l) => l.project_id === p.id);
    const pe = expenses.filter((e) => e.project_id === p.id);
    const pt = (byProject.get(p.id) || []).map((id) => findTask.get(id)).filter(Boolean)
      .sort((a, b) => (a.task_date < b.task_date ? -1 : 1));
    const labor_total = sum(pl);
    const expense_total = sum(pe);
    return { ...p, tasks: pt, labor: pl, expenses: pe, labor_total, expense_total, profit: (p.revenue ?? 0) - labor_total - expense_total };
  });

  const overhead = expenses.filter((e) => e.project_id === null);
  const isFixed = (e) => FIXED.includes(e.category);
  const revenue = sum(projects, (p) => p.revenue ?? 0);
  const direct = sum(labor) + sum(expenses.filter((e) => !isFixed(e)));
  const fixed = sum(expenses.filter(isFixed));
  const paid = sum(projects, (p) => p.paid_amount);

  const people = new Map();
  for (const l of labor) {
    const key = `${l.kind}|${l.staff_name}`;
    const x = people.get(key) || { staff_name: l.staff_name, kind: l.kind, qty: 0, amount: 0 };
    x.qty = Math.round((x.qty + l.qty) * 100) / 100;
    x.amount += l.amount;
    people.set(key, x);
  }

  return {
    month,
    summary: {
      revenue, direct, gross: revenue - direct, fixed, result: revenue - direct - fixed, paid,
      unpaid: sum(projects, (p) => Math.max(0, (p.revenue ?? 0) - p.paid_amount)),
      labor: { noibo: 0, ctv: 0, ngoai: 0, ...Object.fromEntries(KINDS.map((k) => [k, sum(labor.filter((l) => l.kind === k))])) },
      missing_price: projects.filter((p) => p.revenue === null).length,
      missing_price_cost: sum(projects.filter((p) => p.revenue === null), (p) => p.labor_total + p.expense_total),
    },
    projects,
    overhead,
    unlinked: tasks.filter((t) => !links.has(t.id) && t.task_type !== 'nghiphep'),
    ignored: tasks.filter((t) => links.has(t.id) && links.get(t.id) === null),
    people: [...people.values()].sort((a, b) => b.amount - a.amount),
    staff: fdb.prepare('SELECT * FROM staff ORDER BY kind DESC, name').all(),
  };
}

// ---------- đường dẫn ----------
router.post('/login', login);
router.use(requireFinance);
router.post('/logout', logout);

router.get('/month/:month', (req, res) => res.json(monthData(vMonth(req.params.month))));

router.get('/months', (req, res) => {
  const months = fdb.prepare('SELECT month FROM projects UNION SELECT month FROM expenses ORDER BY month DESC LIMIT 12').all();
  res.json(months.map(({ month }) => ({ month, ...monthData(month).summary })));
});

// Tình trạng tiền của từng việc, để hiện trên thẻ ở lịch tuần
router.get('/task-status', (req, res) => {
  const rows = fdb.prepare(
    'SELECT t.task_id, p.id, p.name, p.revenue, p.paid_amount FROM task_links t JOIN projects p ON p.id = t.project_id'
  ).all();
  res.json(Object.fromEntries(rows.map((r) => [
    r.task_id,
    { project: r.name, state: r.revenue === null ? 'no_price' : r.revenue === 0 ? 'free' : r.paid_amount >= r.revenue ? 'paid' : 'unpaid' },
  ])));
});

router.post('/projects', (req, res) => {
  const p = vProject(req.body);
  res.status(201).json({ id: transaction(() => writeProject(p)) });
});

router.put('/projects/:id', (req, res) => {
  const id = Number(req.params.id);
  const p = vProject(req.body);
  if (!fdb.prepare('SELECT 1 FROM projects WHERE id = ?').get(id)) return res.status(404).json({ error: 'Không tìm thấy dự án.' });
  transaction(() => writeProject(p, id));
  res.json({ id });
});

router.delete('/projects/:id', (req, res) => {
  const r = fdb.prepare('DELETE FROM projects WHERE id = ?').run(Number(req.params.id));
  if (!r.changes) return res.status(404).json({ error: 'Không tìm thấy dự án.' });
  res.json({ success: true });
});

router.post('/ignore/:taskId', (req, res) => {
  const id = Number(req.params.taskId);
  if (!Number.isSafeInteger(id)) bad('Mã việc không hợp lệ.');
  // Không ghi đè việc đã thuộc một dự án
  fdb.prepare('INSERT OR IGNORE INTO task_links (task_id, project_id) VALUES (?, NULL)').run(id);
  res.json({ success: true });
});
router.delete('/ignore/:taskId', (req, res) => {
  fdb.prepare('DELETE FROM task_links WHERE task_id = ? AND project_id IS NULL').run(Number(req.params.taskId));
  res.json({ success: true });
});

router.put('/overhead/:month', (req, res) => {
  const month = vMonth(req.params.month);
  const rows = vList(req.body?.items).map(vExpense);
  transaction(() => {
    fdb.prepare('DELETE FROM expenses WHERE month = ? AND project_id IS NULL').run(month);
    const st = fdb.prepare('INSERT INTO expenses (month, project_id, category, description, amount) VALUES (?, NULL, ?, ?, ?)');
    for (const e of rows) st.run(month, e.category, e.description, e.amount);
  });
  res.json({ success: true });
});

router.put('/staff', (req, res) => {
  transaction(() => writeStaff(req.body?.items));
  res.json({ success: true });
});

// Nhập trọn một tháng từ file JSON. Tháng đã có số liệu thì phải gửi replace: true.
router.post('/import', (req, res) => {
  const month = vMonth(req.body?.month);
  const projects = vList(req.body.projects).map((p) => vProject({ ...p, month }));
  const overhead = vList(req.body.overhead).map(vExpense);
  const ignored = vList(req.body.ignored_task_ids).map(Number);
  const has = fdb.prepare('SELECT (SELECT COUNT(*) FROM projects WHERE month = ?) + (SELECT COUNT(*) FROM expenses WHERE month = ?) AS n').get(month, month).n;
  if (has && !req.body.replace) return res.status(409).json({ error: 'Tháng này đã có số liệu.', exists: true });

  // Chỉ nối với việc còn trên lịch và đúng tháng
  const valid = new Set(tasksDb.prepare('SELECT id FROM tasks WHERE task_date LIKE ?').all(`${month}-%`).map((t) => t.id));
  let skipped = 0;
  const keep = (ids) => ids.filter((id) => valid.has(id) || (skipped++, false));
  transaction(() => {
    fdb.prepare('DELETE FROM expenses WHERE month = ?').run(month);
    fdb.prepare('DELETE FROM projects WHERE month = ?').run(month);
    for (const p of projects) writeProject({ ...p, task_ids: keep(p.task_ids) });
    const st = fdb.prepare('INSERT INTO expenses (month, project_id, category, description, amount) VALUES (?, NULL, ?, ?, ?)');
    for (const e of overhead) st.run(month, e.category, e.description, e.amount);
    const ig = fdb.prepare('INSERT OR IGNORE INTO task_links (task_id, project_id) VALUES (?, NULL)');
    for (const id of keep(ignored)) ig.run(id);
    // Không ghi đè bảng đơn giá đã có
    if (req.body.staff && !fdb.prepare('SELECT 1 FROM staff LIMIT 1').get()) writeStaff(req.body.staff);
  });
  res.json({ projects: projects.length, skipped_tasks: skipped });
});

router.use((err, req, res, next) => {
  if (err instanceof BadRequest) return res.status(400).json({ error: err.message });
  console.error('Lỗi tài chính:', err);
  res.status(500).json({ error: 'Máy chủ gặp lỗi khi xử lý số liệu tài chính.' });
});

export default router;
