const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1';

const TOKEN_STORAGE_KEY = 'incidentpulse_token';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export class ApiError extends Error {
  constructor(message, status, details = null) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function request(path, { method = 'GET', body, params } = {}) {
  const url = new URL(`${API_BASE}${path}`, window.location.origin);
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '' && value !== 'all') {
        url.searchParams.set(key, String(value));
      }
    });
  }

  const headers = { 'Content-Type': 'application/json' };
  const token = getStoredToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(url.toString(), {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const message = payload?.error?.message || `Request failed (${response.status})`;
    const details = payload?.error?.details || null;
    throw new ApiError(message, response.status, details);
  }

  return payload?.data;
}

export const api = {
  // Auth
  register: (body) => request('/auth/register', { method: 'POST', body }),
  login: (body) => request('/auth/login', { method: 'POST', body }),
  getMe: () => request('/auth/me'),

  // Incidents
  getMetrics: () => request('/incidents/metrics'),
  listIncidents: (params) => request('/incidents', { params }),
  getIncident: (id) => request(`/incidents/${id}`),
  createIncident: (body) => request('/incidents', { method: 'POST', body }),
  updateIncident: (id, body) => request(`/incidents/${id}`, { method: 'PATCH', body }),
  deleteIncident: (id) => request(`/incidents/${id}`, { method: 'DELETE' }),
  addTimelineEntry: (id, body) => request(`/incidents/${id}/timeline`, { method: 'POST', body }),
  addActionItem: (id, body) => request(`/incidents/${id}/action-items`, { method: 'POST', body }),
  updateActionItem: (id, itemId, body) =>
    request(`/incidents/${id}/action-items/${itemId}`, { method: 'PATCH', body }),
  deleteActionItem: (id, itemId) =>
    request(`/incidents/${id}/action-items/${itemId}`, { method: 'DELETE' }),
  toggleRunbookStep: (id, stepId) =>
    request(`/incidents/${id}/runbook-steps/${stepId}`, { method: 'PATCH' }),

  // Runbooks
  listRunbooks: (params) => request('/runbooks', { params }),
  getRunbook: (id) => request(`/runbooks/${id}`),
  createRunbook: (body) => request('/runbooks', { method: 'POST', body }),
  updateRunbook: (id, body) => request(`/runbooks/${id}`, { method: 'PATCH', body }),
  deleteRunbook: (id) => request(`/runbooks/${id}`, { method: 'DELETE' }),
};
