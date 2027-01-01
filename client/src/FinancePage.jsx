import { useState } from 'react';
import './App.css';
import AdminLoginModal from './AdminLoginModal';
import FinanceView from './FinanceView';
import { financeToken, financeLogin, financeLogout } from './financeApi';

export default function FinancePage() {
  const [authed, setAuthed] = useState(() => Boolean(financeToken()));

  async function handleLogin(password) {
    const ok = await financeLogin(password);
    if (ok === true) setAuthed(true);
    return ok;
  }

  async function handleLogout() {
    await financeLogout();
    setAuthed(false);
  }

  return (
    <div className="app">
      {authed ? (
        <>
          <header className="app-header">
            <h1>Tài chính</h1>
            <p>
              <a href="/">‹ Về lịch làm việc</a>
            </p>
          </header>
          <FinanceView onAuthLost={() => setAuthed(false)} onLogout={handleLogout} />
        </>
      ) : (
        <AdminLoginModal
          title="Nhập mật khẩu"
          onClose={() => window.location.assign('/')}
          onSuccess={handleLogin}
        />
      )}
    </div>
  );
}
