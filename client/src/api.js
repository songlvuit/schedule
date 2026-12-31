const BASE_URL = '/api/tasks';

export async function fetchTasks(start, end) {
  const url = start && end ? `${BASE_URL}?start=${start}&end=${end}` : BASE_URL;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to load tasks');
  return res.json();
}

export async function fetchCustomers() {
  const res = await fetch('/api/customers');
  if (!res.ok) throw new Error('Failed to load customers');
  return res.json();
}

export async function createTask(task) {
  const res = await fetch(BASE_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(task),
  });
  if (!res.ok) throw new Error('Failed to create task');
  return res.json();
}

export async function updateTask(id, task) {
  const res = await fetch(`${BASE_URL}/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(task),
  });
  if (!res.ok) throw new Error('Failed to update task');
  return res.json();
}

//export async function deleteTask(id) {
//  const res = await fetch(`${BASE_URL}/${id}`, { method: 'DELETE' });
//  if (!res.ok) throw new Error('Failed to delete task');
//}
export async function deleteTask(id) {
  const response = await fetch(`/api/tasks/${id}`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || 'Không thể xóa công việc');
  }

  return response;
}

export async function adminLogin(password) {
  const res = await fetch('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  return res.ok;
}
