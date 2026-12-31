import { useState } from 'react';
import { WEEKDAY_LABELS, formatDisplayDate } from './dateUtils';
import { taskTypeColor, taskTypeLabel } from './constants';
import { exportTasksToCsv } from './exportCsv';

export default function AdminView({ tasks, loading, onAddClick, onRowClick }) {
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [customerFilter, setCustomerFilter] = useState('');

  const uniqueCustomers = [...new Set(tasks.map((t) => t.customer).filter(Boolean))].sort();

  const sorted = [...tasks]
    .filter((t) => !dateFrom || t.task_date >= dateFrom)
    .filter((t) => !dateTo || t.task_date <= dateTo)
    .filter((t) => !customerFilter || t.customer === customerFilter)
    .sort((a, b) => {
      if (a.task_date !== b.task_date) return a.task_date < b.task_date ? -1 : 1;
      return a.time.localeCompare(b.time);
    });

  const hasFilter = dateFrom || dateTo || customerFilter;

  function resetFilters() {
    setDateFrom('');
    setDateTo('');
    setCustomerFilter('');
  }

  return (
    <div className="admin-view">
      <div className="admin-filters">
        <label>
          Từ ngày
          <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
        </label>
        <label>
          Đến ngày
          <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
        </label>
        <label>
          Khách hàng
          <select value={customerFilter} onChange={(e) => setCustomerFilter(e.target.value)}>
            <option value="">Tất cả</option>
            {uniqueCustomers.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        {hasFilter && (
          <button className="btn" onClick={resetFilters}>
            Xoá lọc
          </button>
        )}
      </div>

      <div className="admin-toolbar">
        <button className="btn" onClick={() => exportTasksToCsv(sorted)}>
          📥 Xuất Excel
        </button>
        <button className="btn primary" onClick={onAddClick}>
          + Thêm công việc
        </button>
      </div>

      <table className="admin-table">
        <thead>
          <tr>
            <th>Ngày</th>
            <th>Thứ</th>
            <th>Tên việc</th>
            <th>Thời gian</th>
            <th>Loại công việc</th>
            <th>Phụ trách</th>
            <th>Nhân sự thực hiện</th>
            <th>Khách hàng</th>
            <th>Địa điểm</th>
            <th>Ghi chú</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((task) => {
            const [y, m, d] = task.task_date.split('-').map(Number);
            const dateObj = new Date(y, m - 1, d);
            const dow = dateObj.getDay();
            return (
              <tr key={task.id} onClick={() => onRowClick(task)} className="admin-row">
                <td>{formatDisplayDate(dateObj)}</td>
                <td>{WEEKDAY_LABELS[dow === 0 ? 6 : dow - 1]}</td>
                <td className="admin-title">{task.title}</td>
                <td>{task.time}</td>
                <td>
                  <span
                    className="task-type-badge"
                    style={{ backgroundColor: taskTypeColor(task.task_type) }}
                  >
                    {taskTypeLabel(task.task_type)}
                  </span>
                </td>
                <td>{task.manager}</td>
                <td>{task.assignee}</td>
                <td>{task.customer}</td>
                <td>{task.location}</td>
                <td className="admin-note">{task.note}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {!loading && sorted.length === 0 && (
        <p className="loading-text">
          {hasFilter ? 'Không có công việc nào khớp bộ lọc.' : 'Chưa có công việc nào.'}
        </p>
      )}
      {loading && <p className="loading-text">Đang tải...</p>}
    </div>
  );
}
