// Central API Client with JWT Authorization

const getAuthHeaders = () => {
  const token = localStorage.getItem('homeguard_token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

async function request(endpoint, options = {}) {
  const url = endpoint.startsWith('http') ? endpoint : endpoint;
  const config = {
    ...options,
    headers: {
      ...getAuthHeaders(),
      ...(options.headers || {}),
    },
  };

  try {
    const response = await fetch(url, config);

    // If 401 Unauthorized, clear stale token
    if (response.status === 401) {
      if (localStorage.getItem('homeguard_token')) {
        localStorage.removeItem('homeguard_token');
        localStorage.removeItem('homeguard_user');
        window.dispatchEvent(new Event('homeguard_auth_change'));
      }
    }

    const data = await response.json();
    if (!response.ok || data.success === false) {
      throw new Error(data.error || `HTTP error ${response.status}`);
    }
    return data;
  } catch (err) {
    console.error(`API Error on [${options.method || 'GET'}] ${endpoint}:`, err);
    throw err;
  }
}

function toQueryString(params = {}) {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '');
  const query = new URLSearchParams(entries).toString();
  return query ? `?${query}` : '';
}

export const api = {
  auth: {
    signup: (data) => request('/api/auth/signup', { method: 'POST', body: JSON.stringify(data) }),
    login: (data) => request('/api/auth/login', { method: 'POST', body: JSON.stringify(data) }),
    getMe: () => request('/api/auth/me'),
    logout: () => request('/api/auth/logout', { method: 'POST' }),
  },
  members: {
    getAll: () => request('/api/home/members'),
    getById: (id) => request(`/api/home/members/${id}`),
    create: (data) => request('/api/home/members', { method: 'POST', body: JSON.stringify(data) }),
    update: (id, data) => request(`/api/home/members/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id) => request(`/api/home/members/${id}`, { method: 'DELETE' }),
    getActivity: (id, params = {}) =>
      request(`/api/home/members/${id}/activity${toQueryString(params)}`),
  },
  faces: {
    getProfiles: () => request('/api/faces/profiles'),
    registerDescriptor: (data) =>
      request('/api/faces/register-descriptor', { method: 'POST', body: JSON.stringify(data) }),
    scanFolder: (folderPath) =>
      request('/api/faces/scan-folder', { method: 'POST', body: JSON.stringify({ folderPath }) }),
    syncBatch: (items) =>
      request('/api/faces/sync-batch', { method: 'POST', body: JSON.stringify({ items }) }),
    rebuildIndex: () => request('/api/faces/rebuild-index', { method: 'POST' }),
    deleteProfile: (id) => request(`/api/faces/profiles/${id}`, { method: 'DELETE' }),
  },
  security: {
    getEvents: (params = {}) =>
      request(`/api/security/events${toQueryString(params)}`),
    getEventById: (id) => request(`/api/security/events/${id}`),
    logEvent: (data) =>
      request('/api/security/events', { method: 'POST', body: JSON.stringify(data) }),
    getAlerts: () => request('/api/security/alerts'),
    dismissAlerts: () => request('/api/security/alerts/dismiss', { method: 'POST' }),
    getHomeStatus: () => request('/api/security/status'),
  },
  settings: {
    get: () => request('/api/settings'),
    update: (data) => request('/api/settings', { method: 'PUT', body: JSON.stringify(data) }),
  },
};
