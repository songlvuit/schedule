const BASE = '/api/finance';
const KEY = 'finance_token';

export const financeToken = () => sessionStorage.getItem(KEY) || '';

export class FinanceAuthError extends Error {}

async function call(path, { method = 'GET', body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${financeToken()}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) {
    sessionStorage.removeItem(KEY);
    throw new FinanceAuthError(data.error);
  }
  if (!res.ok) {
    const err = new Error(data.error || 'Không xử lý được yêu cầu.');
    err.exists = data.exists;
    throw err;
  }
  return data;
}

// Trả về true, hoặc câu báo lỗi
export async function financeLogin(password) {
  try {
    const res = await fetch(`${BASE}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return data.error || 'Không đăng nhập được.';
    sessionStorage.setItem(KEY, data.token);
    return true;
  } catch {
    return 'Không kết nối được máy chủ.';
  }
}

export async function financeLogout() {
  await call('/logout', { method: 'POST' }).catch(() => {});
  sessionStorage.removeItem(KEY);
}

export const getMonth = (m) => call(`/month/${m}`);
export const getMonths = () => call('/months');
export const getTaskStatus = () => call('/task-status');
export const saveProject = (p) =>
  p.id ? call(`/projects/${p.id}`, { method: 'PUT', body: p }) : call('/projects', { method: 'POST', body: p });
export const deleteProject = (id) => call(`/projects/${id}`, { method: 'DELETE' });
export const ignoreTask = (id) => call(`/ignore/${id}`, { method: 'POST' });
export const unignoreTask = (id) => call(`/ignore/${id}`, { method: 'DELETE' });
export const saveOverhead = (m, items) => call(`/overhead/${m}`, { method: 'PUT', body: { items } });
export const saveStaff = (items) => call('/staff', { method: 'PUT', body: { items } });
export const importMonth = (data) => call('/import', { method: 'POST', body: data });
