import { useState } from 'react';
import CustomerInput from './CustomerInput';
import MoneyInput from './MoneyInput';
import { LaborRows, ExpenseRows, cleanLabor, cleanExpenses, laborSum, expenseSum } from './FinanceRows';
import { dayLabel, laborFromTasks, money } from './financeUtils';
import { toISODate } from './dateUtils';

export default function FinanceProjectModal({ project, unlinked, staff, onClose, onSave, onDelete }) {
  const [p, setP] = useState(project);
  const [tasks, setTasks] = useState(project.tasks);
  const [notice, setNotice] = useState(project.notice || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (v) => setP((x) => ({ ...x, ...v }));

  const available = [...unlinked, ...project.tasks].filter((t) => !tasks.some((x) => x.id === t.id));
  const cost = laborSum(p.labor) + expenseSum(p.expenses);

  function refillLabor() {
    if (p.labor.length && !window.confirm('Thay danh sách nhân công hiện tại bằng nhân sự trên lịch, mỗi người 1 công một buổi?')) return;
    const { labor, unknown } = laborFromTasks(tasks, staff);
    set({ labor });
    setNotice(unknown.length ? `Chưa có trong bảng đơn giá, cần thêm tay: ${unknown.join(', ')}` : '');
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (!p.name.trim()) return setError('Nhập tên dự án.');
    if (p.labor.some((r) => r.staff_name.trim() && !(Number(r.qty) > 0))) return setError('Số công của mỗi người phải lớn hơn 0.');
    setSaving(true);
    const msg = await onSave({
      ...p,
      paid_amount: p.paid_amount ?? 0,
      task_ids: tasks.map((t) => t.id),
      labor: cleanLabor(p.labor),
      expenses: cleanExpenses(p.expenses),
    });
    setSaving(false);
    if (msg) setError(msg);
  }

  return (
    <div className="modal-backdrop">
      <div className="modal fin-modal" role="dialog" aria-modal="true" aria-label="Tài chính dự án">
        <h2>{p.id ? 'Sửa tài chính dự án' : 'Tạo dự án'}</h2>
        <form onSubmit={submit}>
          <div className="fin-grid">
            <label>Tên dự án<input value={p.name} onChange={(e) => set({ name: e.target.value })} autoFocus /></label>
            <CustomerInput label="Khách hàng" value={p.customer} onChange={(customer) => set({ customer })} snap={!p.id} />
            <label>
              Doanh thu (đ)
              <MoneyInput value={p.revenue} onChange={(revenue) => set({ revenue })} placeholder="Để trống nếu chưa có giá" />
            </label>
            <label>
              Đã thu (đ)
              <span className="fin-inline">
                <MoneyInput value={p.paid_amount} onChange={(paid_amount) => set({ paid_amount })} />
                <button type="button" className="btn" disabled={!p.revenue}
                  onClick={() => set({ paid_amount: p.revenue, paid_date: p.paid_date || toISODate(new Date()) })}>Đủ</button>
              </span>
            </label>
            <label>Ngày thu<input type="date" value={p.paid_date} onChange={(e) => set({ paid_date: e.target.value })} /></label>
            <div className="fin-field">
              <label htmlFor="fin-invoice-no">Số hoá đơn</label>
              <span className="fin-inline">
                <input id="fin-invoice-no" value={p.invoice_no} onChange={(e) => set({ invoice_no: e.target.value, invoiced: Boolean(e.target.value) || p.invoiced })} />
                <span className="fin-check">
                  <input type="checkbox" id="fin-invoiced" checked={Boolean(p.invoiced)} onChange={(e) => set({ invoiced: e.target.checked })} />
                  <label htmlFor="fin-invoiced">Đã xuất</label>
                </span>
              </span>
            </div>
          </div>

          <h3>Việc trên lịch</h3>
          <div className="fin-chips">
            {tasks.map((t) => (
              <span className="fin-chip" key={t.id}>
                {dayLabel(t.task_date)} {t.title}
                <button type="button" aria-label={`Gỡ ${t.title}`} onClick={() => setTasks(tasks.filter((x) => x.id !== t.id))}>×</button>
              </span>
            ))}
            {available.length > 0 && (
              <select aria-label="Gắn thêm việc" value="" onChange={(e) => setTasks([...tasks, available.find((t) => t.id === Number(e.target.value))])}>
                <option value="">+ Gắn thêm ngày/việc…</option>
                {available.map((t) => <option key={t.id} value={t.id}>{dayLabel(t.task_date)} {t.title}</option>)}
              </select>
            )}
          </div>

          <div className="fin-h3">
            <h3>Nhân công: {money(laborSum(p.labor))} đ</h3>
            {tasks.length > 0 && <button type="button" className="fin-link" onClick={refillLabor}>Lấy nhân sự từ lịch</button>}
          </div>
          {notice && <p className="fin-notice">{notice}</p>}
          <LaborRows rows={p.labor} staff={staff} onChange={(labor) => set({ labor })} />

          <h3>Chi phí khác: {money(expenseSum(p.expenses))} đ</h3>
          <ExpenseRows rows={p.expenses} onChange={(expenses) => set({ expenses })} />

          <label>Ghi chú<textarea rows={2} value={p.note} onChange={(e) => set({ note: e.target.value })} /></label>

          <div className="fin-total">
            <span>Chi phí {money(cost)}</span>
            <strong className={(p.revenue ?? 0) - cost < 0 ? 'neg' : ''}>Lãi gộp {money((p.revenue ?? 0) - cost)} đ</strong>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="modal-actions">
            {p.id && (
              <button type="button" className="btn danger"
                onClick={() => window.confirm(`Xoá số liệu tài chính của "${p.name}"? Việc trên lịch vẫn giữ nguyên.`) && onDelete(p.id)}>Xoá</button>
            )}
            <div className="spacer" />
            <button type="button" className="btn" onClick={onClose}>Huỷ</button>
            <button type="submit" className="btn primary" disabled={saving}>{saving ? 'Đang lưu…' : 'Lưu'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
