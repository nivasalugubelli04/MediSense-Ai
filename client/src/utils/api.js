import { TOKEN_KEY } from './constants';
import { handleOfflineApi } from './offlineFallback';

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export async function apiRequest(url, options = {}) {
  const token = getStoredToken();
  if (token && token.startsWith('local:')) {
    return handleOfflineApi(url, options);
  }

  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;

  const targetUrl = url.startsWith('http') ? url : `${API_BASE}${url}`;

  try {
    const resp = await fetch(targetUrl, { ...options, headers });
    const contentType = resp.headers.get('content-type') || '';

    // Static hosting (e.g. Vercel / Netlify without backend) returns HTML or 404
    if (resp.status === 404 || !contentType.includes('application/json')) {
      return handleOfflineApi(url, options);
    }

    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(data.error || `Request failed (${resp.status})`);
    }
    return data;
  } catch (err) {
    if (err.name === 'TypeError' || /failed to fetch|network/i.test(err.message)) {
      return handleOfflineApi(url, options);
    }
    throw err;
  }
}

export const apiFetch = apiRequest;
