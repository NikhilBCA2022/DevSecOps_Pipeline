const TOKEN_KEY = 'shopsphere_token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) => (token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY));

export class ApiError extends Error {
  constructor(status, message, details, body) {
    super(message);
    this.status = status;
    this.details = details;
    this.body = body;
  }
}

// All calls go to relative /api/... URLs; Vite (dev) or nginx (Docker) routes them to the right service.
export async function api(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check that the backend is running.');
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(res.status, (data && data.error && data.error.message) || `Request failed (${res.status})`, data && data.error && data.error.details, data);
  }
  return data;
}

// "Validation failed: Password must contain a number"
export function errorText(err) {
  const detail = Array.isArray(err.details) ? err.details.map((d) => d.message).filter(Boolean).join('. ') : '';
  return detail ? `${err.message}: ${detail}` : err.message;
}

export const formatPrice = (cents) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(cents / 100);
