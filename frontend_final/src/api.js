// Single place for all backend calls. Paths match the existing FastAPI backend.
const BASE = import.meta.env.VITE_API_BASE ?? ''; // empty = same origin, Vite proxies /api -> 127.0.0.1:8000

// Routes below match the backend's /docs page. Change paths here only.
const TEST_PATH = '/api/test-slack';

async function req(path, opts = {}) {
  let res;
  try {
    res = await fetch(BASE + path, { headers: { 'Content-Type': 'application/json' }, ...opts });
  } catch {
    throw new Error('Cannot reach the backend. Start FastAPI on http://127.0.0.1:8000 and try again.');
  }
  if (!res.ok) {
    let detail = '';
    try { const j = await res.json(); detail = typeof j.detail === 'string' ? j.detail : JSON.stringify(j.detail ?? j); } catch { /* no body */ }
    throw new Error(`${res.status} ${res.statusText}${detail ? ` - ${detail}` : ''}`);
  }
  return res.json();
}

const enc = encodeURIComponent;

export const api = {
  health: () => req('/api/health'),
  overview: () => req('/api/overview'),
  containers: () => req('/api/containers'),
  anomalies: () => req('/api/anomalies'),
  alerts: () => req('/api/alerts'),
  // Per-container time series comes from /api/metrics/{container_id}.
  containerDetail: async (id) => {
    const metrics = await req(`/api/metrics/${enc(id)}`);
    return { detail: null, metrics };
  },
  ask: (question) => req('/api/assistant', { method: 'POST', body: JSON.stringify({ question }) }),
  testNotification: () => req(TEST_PATH, { method: 'POST' }),
};
