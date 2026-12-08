const API_BASE = (typeof process !== 'undefined' ? process.env.NEXT_PUBLIC_API_URL || '' : '').replace(/\/$/, '');

const TOKEN_STORAGE_KEY = 'crafty-auth-token';

export function getAuthToken() {
  if (typeof window === 'undefined') return '';
  return localStorage.getItem(TOKEN_STORAGE_KEY) || '';
}

export function setAuthToken(token) {
  if (typeof window === 'undefined') return;
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export function resolveAssetUrl(pathOrUrl) {
  if (!pathOrUrl) return '';
  if (/^https?:\/\//i.test(pathOrUrl) || pathOrUrl.startsWith('blob:') || pathOrUrl.startsWith('data:')) {
    return pathOrUrl;
  }
  return `${API_BASE}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
}

async function request(path, options = {}) {
  const token = getAuthToken();
  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    const err = new Error(data?.error || `Request failed (${response.status})`);
    err.status = response.status;
    throw err;
  }

  return data;
}

export const craftyApi = {
  health: () => request('/api/health'),
  listCrafts: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/api/crafts${suffix}`);
  },
  getCraft: (id) => request(`/api/crafts/${encodeURIComponent(id)}`),
  register: (payload) =>
    request('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) =>
    request('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  me: () => request('/api/auth/me'),
  switchRole: (role) =>
    request('/api/auth/role', { method: 'PATCH', body: JSON.stringify({ role }) }),
  listFavorites: () => request('/api/favorites'),
  toggleFavorite: (craftId) =>
    request(`/api/favorites/${encodeURIComponent(craftId)}`, { method: 'POST' }),
  listScans: () => request('/api/scans'),
  deleteScan: (id) => request(`/api/scans/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  clearScans: () => request('/api/scans', { method: 'DELETE' }),
  verifyCraft: (formData) => request('/api/verify', { method: 'POST', body: formData }),
  escalateScan: (id, payload) =>
    request(`/api/scans/${encodeURIComponent(id)}/escalate`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  lookupCertificate: (code) => request(`/api/certificates/${encodeURIComponent(code)}`),
  listArtisans: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/api/artisans${suffix}`);
  },
  applyArtisan: (payload) =>
    request('/api/artisans/apply', {
      method: 'POST',
      body: payload instanceof FormData ? payload : JSON.stringify(payload),
    }),
  getAdminOverview: () => request('/api/admin/overview'),
  reviewScan: (id, payload) =>
    request(`/api/admin/scans/${encodeURIComponent(id)}/review`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  reviewArtisan: (id, payload) =>
    request(`/api/admin/artisans/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
};
