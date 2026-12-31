import { useState } from 'react';

export default function AdminLoginModal({ onClose, onSuccess, title = 'Nhập mật khẩu quản lý' }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setChecking(true);
    setError('');
    const ok = await onSuccess(password);
    setChecking(false);
    if (ok !== true) setError(typeof ok === 'string' ? ok : 'Sai mật khẩu, vui lòng thử lại.');
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>{title}</h2>
        <form onSubmit={handleSubmit}>
          <label>
            Mật khẩu
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoFocus
            />
          </label>

          {error && <p className="form-error">{error}</p>}

          <div className="modal-actions">
            <div className="spacer" />
            <button type="button" className="btn" onClick={onClose}>
              Huỷ
            </button>
            <button type="submit" className="btn primary" disabled={checking}>
              {checking ? 'Đang kiểm tra...' : 'Xác nhận'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
