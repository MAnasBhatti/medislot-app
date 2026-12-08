export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:4000').replace(/\/$/, '');
export const CLINIC_TZ = 'Asia/Karachi';

// Bundled photos ship from /img (CDN-cached on Vercel); anything else is served by the API's media table.
const BUNDLED = new Set(['hero.webp', 'clinic.webp', 'dr-cardio.webp', 'dr-derma.webp', 'dr-pedia.webp', 'dr-neuro.webp']);
export const media = (name) => {
  if (!name) return null;
  if (name.startsWith('http') || name.startsWith('/')) return name;
  return BUNDLED.has(name) ? `/img/${name}` : `${API_URL}/api/media/${name}`;
};

export const getToken = () => localStorage.getItem('medislot_token');
export const setToken = (t) => (t ? localStorage.setItem('medislot_token', t) : localStorage.removeItem('medislot_token'));

export class ApiError extends Error {
  constructor(status, message, details) { super(message); this.status = status; this.details = details; }
}

export async function api(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (auth && token) headers.Authorization = `Bearer ${token}`;
  let res;
  try {
    res = await fetch(`${API_URL}/api${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError(0, 'Can’t reach the server. It may be waking up — please try again in a few seconds.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) { setToken(null); window.dispatchEvent(new Event('medislot:logout')); }
    throw new ApiError(res.status, data.error || 'Request failed', data.details);
  }
  return data;
}

// ---------- date helpers (always shown in clinic time) ----------
const fmt = (opts) => new Intl.DateTimeFormat('en-GB', { timeZone: CLINIC_TZ, ...opts });
export const fmtDate = (iso) => fmt({ weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(iso));
export const fmtLongDate = (iso) => fmt({ weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(iso));
export const fmtTime = (iso) => fmt({ hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(iso)).toUpperCase();
export const fmtDateTime = (iso) => `${fmtDate(iso)} · ${fmtTime(iso)}`;

/** YYYY-MM-DD for "today + n days" in clinic time */
export function clinicDate(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 864e5);
  const p = fmt({ year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d);
  const g = (t) => p.find((x) => x.type === t).value;
  return `${g('year')}-${g('month')}-${g('day')}`;
}
export function relativeDay(iso) {
  const d = fmt({ year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso)).split('/').reverse().join('-');
  if (d === clinicDate(0)) return 'Today';
  if (d === clinicDate(1)) return 'Tomorrow';
  return fmtDate(iso);
}
export const money = (n) => `PKR ${Number(n).toLocaleString('en-PK')}`;
export const initials = (name = '') => name.replace(/^Dr\.?\s*/i, '').split(' ').map((s) => s[0]).slice(0, 2).join('').toUpperCase();
