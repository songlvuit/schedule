import { taskTypeColor, taskTypeLabel } from './constants';

export default function TaskCard({ task, onClick }) {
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
        <span className="task-assignee">{task.assignee}</span>
      </div>
      {task.customer && <div className="task-customer">🏢 {task.customer}</div>}
      {task.note?.trim() && <div className="task-note">📝 {task.note}</div>}
    </button>
  );
}
