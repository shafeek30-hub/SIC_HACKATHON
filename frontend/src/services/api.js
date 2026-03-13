// ─── API Service ───────────────────────────────────────────────────────────────
// Central place for all backend communication

const BASE_URL = import.meta.env.VITE_API_URL || '/api/v1';

function getToken() {
  return localStorage.getItem('civic_token');
}

function setTokens(access, refresh) {
  localStorage.setItem('civic_token', access);
  localStorage.setItem('civic_refresh', refresh);
}

function clearTokens() {
  localStorage.removeItem('civic_token');
  localStorage.removeItem('civic_refresh');
  localStorage.removeItem('civic_user');
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });

  // Try to refresh on 401
  if (res.status === 401 && path !== '/auth/login') {
    const refreshed = await tryRefresh();
    if (refreshed) {
      const retryHeaders = { ...headers, Authorization: `Bearer ${getToken()}` };
      const retry = await fetch(`${BASE_URL}${path}`, { ...options, headers: retryHeaders });
      if (!retry.ok) throw await retry.json();
      return retry.json();
    }
    clearTokens();
    window.location.reload();
    return;
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Network error' }));
    throw new Error(err.detail || 'Request failed');
  }

  if (res.status === 204) return null;
  return res.json();
}

async function tryRefresh() {
  const refreshToken = localStorage.getItem('civic_refresh');
  if (!refreshToken) return false;
  try {
    const res = await fetch(`${BASE_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    if (!res.ok) return false;
    const data = await res.json();
    setTokens(data.access_token, data.refresh_token);
    return true;
  } catch {
    return false;
  }
}

// ── Auth ───────────────────────────────────────────────────────────────────────
export const authAPI = {
  register: (data) => request('/auth/register', { method: 'POST', body: JSON.stringify(data) }),
  login: (email, password) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  me: () => request('/auth/me'),
  setTokens,
  clearTokens,
  getToken,
};

// ── Complaints ─────────────────────────────────────────────────────────────────
export const complaintsAPI = {
  list: (params = {}) => {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => v !== undefined && v !== '' && q.append(k, v));
    return request(`/complaints?${q}`);
  },
  publicList: (skip = 0, limit = 50) =>
    request(`/complaints/public/all?skip=${skip}&limit=${limit}`),
  get: (id) => request(`/complaints/${id}`),
  create: (data) => request('/complaints', { method: 'POST', body: JSON.stringify(data) }),
  updateStatus: (id, status, comment) =>
    request(`/complaints/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, comment }),
    }),
  assign: (id, officerId) =>
    request(`/complaints/${id}/assign`, {
      method: 'PATCH',
      body: JSON.stringify({ officer_id: officerId }),
    }),
  upvote: (id) => request(`/complaints/${id}/upvote`, { method: 'POST' }),
  uploadImages: async (id, files) => {
    const token = getToken();
    const form = new FormData();
    files.forEach((f) => form.append('files', f));
    const res = await fetch(`${BASE_URL}/complaints/${id}/images`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: form,
    });
    if (!res.ok) throw new Error('Upload failed');
    return res.json();
  },
};

// ── Departments ────────────────────────────────────────────────────────────────
export const departmentsAPI = {
  list: () => request('/departments'),
  create: (data) => request('/departments', { method: 'POST', body: JSON.stringify(data) }),
  delete: (id) => request(`/departments/${id}`, { method: 'DELETE' }),
};

// ── Officers ───────────────────────────────────────────────────────────────────
export const officersAPI = {
  list: () => request('/officers'),
  get: (id) => request(`/officers/${id}`),
  create: (data) => request('/officers', { method: 'POST', body: JSON.stringify(data) }),
};

// ── Analytics ──────────────────────────────────────────────────────────────────
export const analyticsAPI = {
  get: () => request('/analytics'),
};

// ── Notifications ──────────────────────────────────────────────────────────────
export const notificationsAPI = {
  list: () => request('/notifications'),
  markRead: (id) => request(`/notifications/${id}/read`, { method: 'PATCH' }),
  markAllRead: () => request('/notifications/read-all', { method: 'PATCH' }),
};

// ── AI ─────────────────────────────────────────────────────────────────────────
export const aiAPI = {
  chat: (message, context = {}) =>
    request('/ai/chat', { method: 'POST', body: JSON.stringify({ message, context }) }),
  classify: (text) =>
    request('/ai/classify', { method: 'POST', body: JSON.stringify({ message: text }) }),
};

// ── Users ──────────────────────────────────────────────────────────────────────
export const usersAPI = {
  list: () => request('/users'),
  toggle: (id) => request(`/users/${id}/toggle`, { method: 'PATCH' }),
};
