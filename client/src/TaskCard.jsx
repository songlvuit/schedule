import { taskTypeColor, taskTypeLabel } from './constants';

const FINANCE_LABELS = { no_price: 'Chưa có giá', unpaid: 'Chưa thu đủ', paid: 'Đã thu' };

// finance chỉ có giá trị khi đã đăng nhập tab Tài chính
export default function TaskCard({ task, finance, onClick }) {
  return (
    <button
      className="task-card"
      style={{ borderLeftColor: taskTypeColor(task.task_type) }}
      onClick={onClick}
    >
      <div className="task-title">{task.title}</div>
      <div className="task-time">{task.time}</div>
      <div className="task-meta">
        <span className="task-type-badge" style={{ backgroundColor: taskTypeColor(task.task_type) }}>
          {taskTypeLabel(task.task_type)}
        </span>
        {task.assignee?.trim() && <span className="task-assignee">{task.assignee}</span>}
      </div>
      {task.manager?.trim() && <div className="task-manager">👤 Phụ trách: {task.manager}</div>}
      {task.customer && <div className="task-customer">🏢 {task.customer}</div>}
      {task.location?.trim() && <div className="task-location">📍 {task.location}</div>}
      {FINANCE_LABELS[finance?.state] && (
        <div className={`task-finance ${finance.state}`}>💰 {FINANCE_LABELS[finance.state]}</div>
      )}
      {task.note?.trim() && <div className="task-note">📝 {task.note}</div>}
    </button>
  );
}
