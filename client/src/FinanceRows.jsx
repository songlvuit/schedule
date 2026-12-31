import MoneyInput from './MoneyInput';
import { CATEGORIES, KINDS, money } from './financeUtils';

const patch = (rows, i, v) => rows.map((r, j) => (j === i ? { ...r, ...v } : r));
const drop = (rows, i) => rows.filter((_, j) => j !== i);
const laborAmount = (r) => Math.round((Number(r.qty) || 0) * (r.rate || 0));

export function LaborRows({ rows, onChange, staff }) {
  function setName(i, name) {
    const s = staff.find((x) => x.name === name);
    onChange(patch(rows, i, s ? { staff_name: name, kind: s.kind, rate: s.rate } : { staff_name: name }));
  }
  return (
    <div className="fin-rows">
      <datalist id="fin-staff">
        {staff.map((s) => <option key={s.name} value={s.name} />)}
      </datalist>
      {rows.map((r, i) => (
        <div className="fin-row labor" key={i}>
          <input aria-label="Tên nhân sự" list="fin-staff" placeholder="Tên" value={r.staff_name} onChange={(e) => setName(i, e.target.value)} />
          <select aria-label="Loại nhân sự" value={r.kind} onChange={(e) => onChange(patch(rows, i, { kind: e.target.value }))}>
            {KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
          </select>
          <input aria-label="Số công" type="number" min="0" step="0.1" value={r.qty} onChange={(e) => onChange(patch(rows, i, { qty: e.target.value }))} />
          <MoneyInput aria-label="Đơn giá một công" value={r.rate} onChange={(rate) => onChange(patch(rows, i, { rate }))} />
          <span className="fin-num">{money(laborAmount(r))}</span>
          <button type="button" className="fin-x" aria-label={`Xoá ${r.staff_name || 'dòng'}`} onClick={() => onChange(drop(rows, i))}>×</button>
        </div>
      ))}
      <button type="button" className="fin-add" onClick={() => onChange([...rows, { staff_name: '', kind: 'ngoai', qty: 1, rate: null }])}>
        + Thêm người
      </button>
    </div>
  );
}

export function ExpenseRows({ rows, onChange, defaultCategory = 'thue_ngoai' }) {
  return (
    <div className="fin-rows">
      {rows.map((r, i) => (
        <div className="fin-row expense" key={i}>
          <select aria-label="Loại chi phí" value={r.category} onChange={(e) => onChange(patch(rows, i, { category: e.target.value }))}>
            {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
          <input aria-label="Nội dung chi" placeholder="Nội dung" value={r.description} onChange={(e) => onChange(patch(rows, i, { description: e.target.value }))} />
          <MoneyInput aria-label="Số tiền" value={r.amount} onChange={(amount) => onChange(patch(rows, i, { amount }))} />
          <button type="button" className="fin-x" aria-label={`Xoá ${r.description || 'dòng'}`} onClick={() => onChange(drop(rows, i))}>×</button>
        </div>
      ))}
      <button type="button" className="fin-add" onClick={() => onChange([...rows, { category: defaultCategory, description: '', amount: null }])}>
        + Thêm khoản chi
      </button>
    </div>
  );
}

export const cleanLabor = (rows) =>
  rows.filter((r) => r.staff_name.trim()).map((r) => ({ staff_name: r.staff_name, kind: r.kind, qty: Number(r.qty), rate: r.rate ?? 0 }));
export const cleanExpenses = (rows) =>
  rows.filter((r) => r.amount).map((r) => ({ category: r.category, description: r.description, amount: r.amount }));
export const laborSum = (rows) => rows.reduce((t, r) => t + laborAmount(r), 0);
export const expenseSum = (rows) => rows.reduce((t, r) => t + (r.amount || 0), 0);
