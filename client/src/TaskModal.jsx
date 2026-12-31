import { useState } from 'react';
import CustomerInput from './CustomerInput';
import { TASK_TYPES } from './constants';
import { WEEKDAY_LABELS, toISODate } from './dateUtils';

export default function TaskModal({ date, task, onClose, onSave, onDelete }) {
  const [taskDate, setTaskDate] = useState(task?.task_date || toISODate(date));
  const [title, setTitle] = useState(task?.title || '');
  const [time, setTime] = useState(task?.time || '');
  const [taskType, setTaskType] = useState(task?.task_type || TASK_TYPES[0].value);
  const [assignee, setAssignee] = useState(task?.assignee || '');
  const [manager, setManager] = useState(task?.manager || '');
  const [customer, setCustomer] = useState(task?.customer || '');
  const [location, setLocation] = useState(task?.location || '');
  const [note, setNote] = useState(task?.note || '');
  const [error, setError] = useState('');

  const isEditing = Boolean(task);

  function handleSubmit(e) {
    e.preventDefault();
    if (!taskDate || !title.trim() || !time.trim() || !customer.trim()) {
      setError('Vui lòng điền ngày, tên việc, thời gian và khách hàng.');
      return;
    }
    onSave({
      task_date: taskDate,
      title: title.trim(),
      time: time.trim(),
      task_type: taskType,
      assignee: assignee.trim(),
      manager: manager.trim(),
      customer: customer.trim(),
      location: location.trim(),
      note: note.trim(),
    });
  }

  const weekdayLabel = (() => {
    const [y, m, d] = taskDate.split('-').map(Number);
    const dow = new Date(y, m - 1, d).getDay();
    return WEEKDAY_LABELS[dow === 0 ? 6 : dow - 1];
  })();

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>
          {isEditing ? 'Sửa công việc' : 'Thêm công việc'} — {weekdayLabel}
        </h2>
        <form onSubmit={handleSubmit}>
          <label>
            Ngày
            <input
              type="date"
              value={taskDate}
              onChange={(e) => setTaskDate(e.target.value)}
            />
          </label>

          <label>
            Tên việc
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="VD: Livestream"
              autoFocus
            />
          </label>

          <label>
            Thời gian
            <input
              type="text"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              placeholder="VD: 09:00 - 10:30"
            />
          </label>

          <label>
            Loại công việc
            <select value={taskType} onChange={(e) => setTaskType(e.target.value)}>
              {TASK_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>

          <label>
            Phụ trách
            <input
              type="text"
              value={manager}
              onChange={(e) => setManager(e.target.value)}
              placeholder="Người làm đầu mối của việc này (không bắt buộc)"
            />
          </label>

          <label>
            Nhân sự thực hiện
            <input
              type="text"
              value={assignee}
              onChange={(e) => setAssignee(e.target.value)}
              placeholder="VD: Song, Kỷ (không bắt buộc)"
            />
          </label>

          <CustomerInput
            label="Khách hàng *"
            value={customer}
            onChange={setCustomer}
            snap={!isEditing}
            placeholder="Gõ để tìm khách đã có hoặc nhập mới"
            required
          />

          <label>
            Địa điểm
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="VD: Hội trường B, KHTN Thủ Đức (không bắt buộc)"
            />
          </label>

          <label>
            Ghi chú
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ghi chú thêm (không bắt buộc)"
              rows={3}
            />
          </label>

          {error && <p className="form-error">{error}</p>}

          <div className="modal-actions">
            {isEditing && (
              <button
                type="button"
                className="btn danger"
                onClick={() => onDelete(task.id)}
              >
                Xoá
              </button>
            )}
            <div className="spacer" />
            <button type="button" className="btn" onClick={onClose}>
              Huỷ
            </button>
            <button type="submit" className="btn primary">
              Lưu
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
