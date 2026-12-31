import { useEffect, useState } from 'react';
import './App.css';
import {
  WEEKDAY_LABELS,
  getMonday,
  addDays,
  getWeekDates,
  toISODate,
  formatDisplayDate,
  formatWeekRange,
  getTimePeriod,
} from './dateUtils';
import { fetchTasks, createTask, updateTask, deleteTask, adminLogin } from './api';
import TaskModal from './TaskModal';
import TaskCard from './TaskCard';
import AdminView from './AdminView';
import AdminLoginModal from './AdminLoginModal';
import FinanceView from './FinanceView';
import { financeToken, financeLogin, financeLogout, getTaskStatus } from './financeApi';

function App() {
  const [view, setView] = useState('week'); // 'week' | 'admin' | 'finance'
  const [weekStart, setWeekStart] = useState(() => getMonday(new Date()));
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalState, setModalState] = useState(null); // { date, task? }
  const [isAdminAuthed, setIsAdminAuthed] = useState(
    () => sessionStorage.getItem('admin_authed') === 'true'
  );
  const [showLoginModal, setShowLoginModal] = useState(false);

  const [financeAuthed, setFinanceAuthed] = useState(() => Boolean(financeToken()));
  const [showFinanceLogin, setShowFinanceLogin] = useState(false);
  const [financeStatus, setFinanceStatus] = useState({});

  const weekDates = getWeekDates(weekStart);

  // Nhãn tình trạng tiền trên thẻ việc, chỉ tải khi đã đăng nhập tài chính
  useEffect(() => {
    if (!financeAuthed) {
      setFinanceStatus({});
      return;
    }
    if (view !== 'week') return;
    getTaskStatus()
      .then(setFinanceStatus)
      .catch(() => setFinanceAuthed(Boolean(financeToken())));
  }, [financeAuthed, view, tasks]);

  useEffect(() => {
    if (view === 'finance') return;
    loadTasks();
  }, [weekStart, view]);

  async function loadTasks() {
    try {
      setLoading(true);
      const data =
        view === 'admin'
          ? await fetchTasks()
          : await fetchTasks(toISODate(weekDates[0]), toISODate(weekDates[6]));
      setTasks(data);
      setError('');
    } catch (err) {
      setError('Không tải được dữ liệu. Kiểm tra server backend đã chạy chưa (http://localhost:4000).');
    } finally {
      setLoading(false);
    }
  }

  async function handleSave(taskData) {
    try {
      if (modalState.task) {
        await updateTask(modalState.task.id, taskData);
      } else {
        await createTask(taskData);
      }
      setModalState(null);
      await loadTasks();
    } catch (err) {
      alert('Lưu công việc thất bại.');
    }
  }

async function handleDelete(id) {
  console.log("Đang xóa task ID:", id);

  try {
    const response = await deleteTask(id);

    console.log("Xóa thành công:", response.status, response.data);

    setModalState(null);
    alert("Đã xóa công việc.");
  } catch (err) {
    console.error("DELETE thất bại:", err);
    console.error("URL:", err.config?.url);
    console.error("Status:", err.response?.status);
    console.error("Response:", err.response?.data);
    console.error("Message:", err.message);

    alert(
      err.response?.data?.error ||
      `Không thể xóa công việc (${err.response?.status || err.message})`
    );

    return;
  }

  try {
    await loadTasks();
  } catch (err) {
    console.error("Xóa thành công nhưng tải lại danh sách lỗi:", err);
  }
}

  function handleAdminTabClick() {
    if (isAdminAuthed) {
      setView('admin');
    } else {
      setShowLoginModal(true);
    }
  }

  async function handleAdminLogin(password) {
    const ok = await adminLogin(password);
    if (ok) {
      setIsAdminAuthed(true);
      sessionStorage.setItem('admin_authed', 'true');
      setShowLoginModal(false);
      setView('admin');
    }
    return ok;
  }

  function handleFinanceTabClick() {
    if (financeAuthed) setView('finance');
    else setShowFinanceLogin(true);
  }

  async function handleFinanceLogin(password) {
    const ok = await financeLogin(password);
    if (ok === true) {
      setFinanceAuthed(true);
      setShowFinanceLogin(false);
      setView('finance');
    }
    return ok;
  }

  function handleFinanceAuthLost() {
    setFinanceAuthed(false);
    setView('week');
    setShowFinanceLogin(true);
  }

  async function handleFinanceLogout() {
    await financeLogout();
    setFinanceAuthed(false);
    setView('week');
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1>📅 Lịch làm việc nhóm</h1>
        <p>Xem và quản lý công việc theo tuần</p>
      </header>

      <div className="view-tabs">
        <button
          className={`tab-btn${view === 'week' ? ' active' : ''}`}
          onClick={() => setView('week')}
        >
          Lịch tuần
        </button>
        <button
          className={`tab-btn${view === 'admin' ? ' active' : ''}`}
          onClick={handleAdminTabClick}
        >
          🔒 Quản lý danh sách
        </button>
        <button
          className={`tab-btn${view === 'finance' ? ' active' : ''}`}
          onClick={handleFinanceTabClick}
        >
          💰 Tài chính
        </button>
      </div>

      {view === 'week' && (
        <div className="week-nav">
          <button className="btn" onClick={() => setWeekStart((d) => addDays(d, -7))}>
            ‹ Tuần trước
          </button>
          <div className="week-nav-center">
            <span className="week-range">{formatWeekRange(weekStart)}</span>
            <button className="btn" onClick={() => setWeekStart(getMonday(new Date()))}>
              Hôm nay
            </button>
          </div>
          <button className="btn" onClick={() => setWeekStart((d) => addDays(d, 7))}>
            Tuần sau ›
          </button>
        </div>
      )}

      {error && <div className="banner-error">{error}</div>}

      {view === 'finance' ? (
        <FinanceView onAuthLost={handleFinanceAuthLost} onLogout={handleFinanceLogout} />
      ) : view === 'week' ? (
        <div className="board">
          {weekDates.map((date, dayIndex) => {
            const isoDate = toISODate(date);
            const dayTasks = tasks.filter((t) => t.task_date === isoDate);
            const morningTasks = dayTasks.filter((t) => getTimePeriod(t.time) === 'morning');
            const afternoonTasks = dayTasks.filter((t) => getTimePeriod(t.time) === 'afternoon');
            const isToday = isoDate === toISODate(new Date());
            return (
              <div className={`day-column${isToday ? ' today' : ''}`} key={isoDate}>
                <div className="day-header">
                  <div>{WEEKDAY_LABELS[dayIndex]}</div>
                  <div className="day-date">{formatDisplayDate(date)}</div>
                </div>
                <div className="day-body">
                  <div className="period-label">☀️ Sáng</div>
                  <div className="period-section">
                    {morningTasks.map((task) => (
                      <TaskCard key={task.id} task={task} finance={financeStatus[task.id]} onClick={() => setModalState({ date, task })} />
                    ))}
                  </div>

                  <div className="period-divider" />

                  <div className="period-label">🌙 Chiều</div>
                  <div className="period-section">
                    {afternoonTasks.map((task) => (
                      <TaskCard key={task.id} task={task} finance={financeStatus[task.id]} onClick={() => setModalState({ date, task })} />
                    ))}
                  </div>

                  <button
                    className="add-task-slot"
                    onClick={() => setModalState({ date, task: null })}
                  >
                    + Thêm việc
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <AdminView
          tasks={tasks}
          loading={loading}
          onAddClick={() => setModalState({ date: new Date(), task: null })}
          onRowClick={(task) => setModalState({ date: new Date(), task })}
        />
      )}

      {view === 'week' && loading && <p className="loading-text">Đang tải...</p>}

      {modalState && (
        <TaskModal
          date={modalState.date}
          task={modalState.task}
          onClose={() => setModalState(null)}
          onSave={handleSave}
          onDelete={handleDelete}
        />
      )}
      {showLoginModal && (
        <AdminLoginModal
          onClose={() => setShowLoginModal(false)}
          onSuccess={handleAdminLogin}
        />
      )}
      {showFinanceLogin && (
        <AdminLoginModal
          title="Nhập mật khẩu tài chính"
          onClose={() => setShowFinanceLogin(false)}
          onSuccess={handleFinanceLogin}
        />
      )}
    </div>
  );
}

export default App;
