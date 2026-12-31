import { useCallback, useEffect, useRef, useState } from 'react';
import './Finance.css';
import * as api from './financeApi';
import FinanceProjectModal from './FinanceProjectModal';
import MoneyInput from './MoneyInput';
import { ExpenseRows, cleanExpenses, expenseSum } from './FinanceRows';
import {
  KINDS, labelOf, money, thisMonth, shiftMonth, monthLabel, dayLabel, laborFromTasks, projectStatus, exportMonthCsv,
} from './financeUtils';

const TABS = [['projects', 'Dự án'], ['overhead', 'Chi phí chung'], ['people', 'Nhân sự'], ['months', 'So sánh tháng']];

function Card({ label, value, hint, tone }) {
  return (
    <div className="fin-card">
      <div className="fin-card-label">{label}</div>
      <div className={`fin-card-value ${tone || ''}`}>{money(value)}</div>
      {hint && <div className="fin-card-hint">{hint}</div>}
    </div>
  );
}

function OverheadEditor({ month, items, onSaved, run }) {
  const [rows, setRows] = useState(items);
  async function copyPrevious() {
    const prev = await run(() => api.getMonth(shiftMonth(month, -1)));
    if (!prev) return;
    const fixed = prev.overhead.filter((e) => ['phu_cap', 'co_dinh'].includes(e.category));
    if (!fixed.length) return window.alert('Tháng trước chưa có phụ cấp hay chi phí cố định.');
    setRows([...rows, ...fixed.map(({ category, description, amount }) => ({ category, description, amount }))]);
  }
  return (
    <div>
      <div className="fin-h3">
        <h3>Chi phí không thuộc riêng dự án nào: {money(expenseSum(rows))} đ</h3>
        <button type="button" className="fin-link" onClick={copyPrevious}>Chép phụ cấp, cố định từ tháng trước</button>
      </div>
      <ExpenseRows rows={rows} onChange={setRows} defaultCategory="co_dinh" />
      <button className="btn primary" onClick={async () => (await run(() => api.saveOverhead(month, cleanExpenses(rows)))) && onSaved()}>
        Lưu chi phí chung
      </button>
    </div>
  );
}

function StaffEditor({ staff, onSaved, run }) {
  const [rows, setRows] = useState(staff);
  const set = (i, v) => setRows(rows.map((r, j) => (j === i ? { ...r, ...v } : r)));
  return (
    <div>
      <h3>Bảng đơn giá một công</h3>
      <p className="fin-hint">Đổi đơn giá chỉ áp dụng cho dự án tạo sau, không sửa số của dự án đã lưu.</p>
      <div className="fin-rows">
        {rows.map((r, i) => (
          <div className="fin-row staff" key={i}>
            <input aria-label="Tên" placeholder="Tên" value={r.name} onChange={(e) => set(i, { name: e.target.value })} />
            <select aria-label="Loại" value={r.kind} onChange={(e) => set(i, { kind: e.target.value })}>
              {KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
            </select>
            <MoneyInput aria-label="Đơn giá" value={r.rate} onChange={(rate) => set(i, { rate })} />
            <input aria-label="Tên khác trên lịch" placeholder="Tên khác trên lịch, cách nhau dấu phẩy" value={r.aliases} onChange={(e) => set(i, { aliases: e.target.value })} />
            <button type="button" className="fin-x" aria-label={`Xoá ${r.name}`} onClick={() => setRows(rows.filter((_, j) => j !== i))}>×</button>
          </div>
        ))}
        <button type="button" className="fin-add" onClick={() => setRows([...rows, { name: '', kind: 'ctv', rate: null, aliases: '' }])}>+ Thêm nhân sự</button>
      </div>
      <button className="btn primary"
        onClick={async () => (await run(() => api.saveStaff(rows.filter((r) => r.name.trim()).map((r) => ({ ...r, rate: r.rate ?? 0 }))))) && onSaved()}>
        Lưu bảng đơn giá
      </button>
    </div>
  );
}

export default function FinanceView({ onAuthLost, onLogout }) {
  const [month, setMonth] = useState(thisMonth);
  const [data, setData] = useState(null);
  const [months, setMonths] = useState([]);
  const [tab, setTab] = useState('projects');
  const [editing, setEditing] = useState(null);
  const [filter, setFilter] = useState('');
  const [error, setError] = useState('');
  const fileRef = useRef(null);
  const monthRef = useRef(month);
  monthRef.current = month;
  const authLost = useRef(onAuthLost);
  authLost.current = onAuthLost;

  const run = useCallback(async (fn) => {
    try {
      setError('');
      return await fn();
    } catch (err) {
      if (err instanceof api.FinanceAuthError) authLost.current();
      else setError(err.message);
      return null;
    }
  }, []);

  const load = useCallback(async () => {
    const d = await run(() => api.getMonth(month));
    if (d && monthRef.current === month) setData(d); // bỏ kết quả của tháng đã chuyển đi
  }, [month, run]);

  useEffect(() => {
    setData(null);
    load();
  }, [load]);
  useEffect(() => {
    if (tab === 'months') run(api.getMonths).then((m) => m && setMonths(m));
  }, [tab, data, run]);

  function newProject(task) {
    const { labor, unknown } = task ? laborFromTasks([task], data.staff) : { labor: [], unknown: [] };
    setEditing({
      month, name: task?.title || '', customer: task?.customer || '', revenue: null, invoiced: false, invoice_no: '',
      paid_amount: 0, paid_date: '', note: '', tasks: task ? [task] : [], labor, expenses: [],
      notice: unknown.length ? `Chưa có trong bảng đơn giá, cần thêm tay: ${unknown.join(', ')}` : '',
    });
  }

  async function save(p) {
    try {
      await api.saveProject(p);
      setEditing(null);
      load();
      return '';
    } catch (err) {
      if (err instanceof api.FinanceAuthError) {
        onAuthLost();
        return '';
      }
      return err.message;
    }
  }

  async function handleFile(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    let json;
    try {
      json = JSON.parse(await file.text());
    } catch {
      return setError('File không đúng định dạng JSON.');
    }
    const done = await run(async () => {
      try {
        return await api.importMonth(json);
      } catch (err) {
        if (!err.exists || !window.confirm(`${monthLabel(json.month)} đã có số liệu. Xoá số cũ của tháng này và thay bằng file?`)) throw err;
        return api.importMonth({ ...json, replace: true });
      }
    });
    if (!done) return;
    if (done.skipped_tasks) window.alert(`Đã nhập. ${done.skipped_tasks} việc trong file không còn trên lịch nên không gắn được.`);
    if (json.month === month) load();
    else setMonth(json.month);
  }

  const s = data?.summary;
  const shown = data?.projects.filter((p) => !filter || projectStatus(p).text === filter) || [];

  return (
    <div className="admin-view">
      <div className="fin-top">
        <div className="fin-month">
          <button className="btn" aria-label="Tháng trước" onClick={() => setMonth(shiftMonth(month, -1))}>‹</button>
          <input type="month" aria-label="Chọn tháng" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />
          <button className="btn" aria-label="Tháng sau" onClick={() => setMonth(shiftMonth(month, 1))}>›</button>
        </div>
        <div className="fin-actions">
          <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={handleFile} />
          <button className="btn" onClick={() => fileRef.current.click()}>Nhập file tháng</button>
          <button className="btn" disabled={!data} onClick={() => exportMonthCsv(data)}>Xuất báo cáo</button>
          <button className="btn" onClick={onLogout}>Thoát</button>
        </div>
      </div>

      {error && <div className="banner-error" role="alert">{error}</div>}
      {!data && !error && <p className="loading-text">Đang tải...</p>}

      {data && (
        <>
          <div className="fin-cards">
            <Card label="Doanh thu" value={s.revenue} hint={s.missing_price ? `${s.missing_price} dự án chưa có giá` : null} />
            <Card label="Chi phí trực tiếp" value={s.direct} hint={`Nhân công ${money(s.labor.noibo + s.labor.ctv + s.labor.ngoai)}`} />
            <Card label="Phụ cấp, cố định" value={s.fixed} />
            <Card label="Kết quả tháng" value={s.result} tone={s.result < 0 ? 'neg' : 'pos'} hint="Trước thuế" />
            <Card label="Còn phải thu" value={s.unpaid} hint={`Đã thu ${money(s.paid)}`} />
          </div>

          {data.unlinked.length > 0 && (
            <details className="fin-todo" open>
              <summary>{data.unlinked.length} việc trên lịch chưa có tài chính</summary>
              {data.unlinked.map((t) => (
                <div className="fin-todo-row" key={t.id}>
                  <span className="fin-date">{dayLabel(t.task_date)}</span>
                  <span className="fin-todo-title"><strong>{t.title}</strong> <span>{t.assignee}</span></span>
                  <button className="btn" onClick={() => newProject(t)}>Tạo dự án</button>
                  <button className="fin-link" onClick={async () => (await run(() => api.ignoreTask(t.id))) && load()}>Bỏ qua</button>
                </div>
              ))}
            </details>
          )}

          <div className="view-tabs fin-tabs">
            {TABS.map(([v, label]) => (
              <button key={v} className={`tab-btn${tab === v ? ' active' : ''}`} onClick={() => setTab(v)}>{label}</button>
            ))}
          </div>

          {tab === 'projects' && (
            <>
              <div className="fin-bar">
                <select aria-label="Lọc tình trạng" value={filter} onChange={(e) => setFilter(e.target.value)}>
                  <option value="">Tất cả tình trạng</option>
                  {['Chưa có giá', 'Chưa thu', 'Thu một phần', 'Đã thu', 'Không thu'].map((x) => <option key={x}>{x}</option>)}
                </select>
                <button className="btn primary" onClick={() => newProject(null)}>+ Thêm dự án</button>
              </div>
              <div className="fin-scroll">
                <table className="admin-table fin-table">
                  <thead>
                    <tr><th>Dự án</th><th>Ngày</th><th className="r">Doanh thu</th><th className="r">Chi phí</th><th className="r">Lãi gộp</th><th>Hoá đơn</th><th>Tình trạng</th></tr>
                  </thead>
                  <tbody>
                    {shown.map((p) => {
                      const st = projectStatus(p);
                      return (
                        <tr key={p.id} className="admin-row" onClick={() => setEditing(p)}>
                          <td>
                            <button className="fin-name" onClick={(e) => { e.stopPropagation(); setEditing(p); }}>{p.name}</button>
                            <div className="fin-sub">{p.customer}</div>
                          </td>
                          <td className="fin-date">{p.tasks.length > 3 ? `${dayLabel(p.tasks[0].task_date)} (${p.tasks.length} việc)` : p.tasks.map((t) => dayLabel(t.task_date)).join(', ')}</td>
                          <td className="r">{p.revenue === null ? '' : money(p.revenue)}</td>
                          <td className="r">{money(p.labor_total + p.expense_total)}</td>
                          <td className={`r ${p.profit < 0 ? 'neg' : ''}`}>{money(p.profit)}</td>
                          <td>{p.invoiced ? p.invoice_no || 'Đã xuất' : ''}</td>
                          <td><span className={`fin-badge ${st.tone}`}>{st.text}</span></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {!shown.length && <p className="loading-text">{filter ? 'Không có dự án nào khớp bộ lọc.' : 'Chưa có dự án nào trong tháng này.'}</p>}
              {data.ignored.length > 0 && (
                <details className="fin-ignored">
                  <summary>{data.ignored.length} việc đã bỏ qua</summary>
                  {data.ignored.map((t) => (
                    <div className="fin-todo-row" key={t.id}>
                      <span className="fin-date">{dayLabel(t.task_date)}</span><span className="fin-todo-title">{t.title}</span>
                      <button className="fin-link" onClick={async () => (await run(() => api.unignoreTask(t.id))) && load()}>Lấy lại</button>
                    </div>
                  ))}
                </details>
              )}
            </>
          )}

          {tab === 'overhead' && <OverheadEditor key={month} month={month} items={data.overhead} onSaved={load} run={run} />}

          {tab === 'people' && (
            <>
              <h3>Tiền công trong tháng</h3>
              <p className="fin-hint">Chưa gồm phụ cấp và chưa trừ tạm ứng.</p>
              <div className="fin-scroll">
                <table className="admin-table fin-table">
                  <thead><tr><th>Nhân sự</th><th>Loại</th><th className="r">Số công</th><th className="r">Tiền công</th></tr></thead>
                  <tbody>
                    {data.people.map((x) => (
                      <tr key={x.kind + x.staff_name}><td>{x.staff_name}</td><td>{labelOf(KINDS, x.kind)}</td><td className="r">{x.qty.toLocaleString('vi-VN')}</td><td className="r">{money(x.amount)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <StaffEditor key={month} staff={data.staff} onSaved={load} run={run} />
            </>
          )}

          {tab === 'months' && (
            <div className="fin-scroll">
              <table className="admin-table fin-table">
                <thead><tr><th>Tháng</th><th className="r">Doanh thu</th><th className="r">Trực tiếp</th><th className="r">Cố định</th><th className="r">Kết quả</th><th className="r">Còn phải thu</th><th className="r">Chưa có giá</th></tr></thead>
                <tbody>
                  {months.map((m) => (
                    <tr key={m.month} className="admin-row" onClick={() => { setMonth(m.month); setTab('projects'); }}>
                      <td><button className="fin-name">{monthLabel(m.month)}</button></td>
                      <td className="r">{money(m.revenue)}</td><td className="r">{money(m.direct)}</td><td className="r">{money(m.fixed)}</td>
                      <td className={`r ${m.result < 0 ? 'neg' : ''}`}>{money(m.result)}</td><td className="r">{money(m.unpaid)}</td><td className="r">{m.missing_price}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!months.length && <p className="loading-text">Chưa có tháng nào có số liệu.</p>}
            </div>
          )}
        </>
      )}

      {editing && (
        <FinanceProjectModal
          key={editing.id || 'new'}
          project={editing}
          unlinked={data?.unlinked || []}
          staff={data?.staff || []}
          onClose={() => setEditing(null)}
          onSave={save}
          onDelete={async (id) => { if (await run(() => api.deleteProject(id))) load(); setEditing(null); }}
        />
      )}
    </div>
  );
}
