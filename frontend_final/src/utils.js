// Backend timestamps look like "2026-12-01 05:36:00" (no timezone, simulated data).
export const parseTs = (s) => new Date(String(s).replace(' ', 'T'));
export const hhmm = (s) => String(s).slice(11, 16);
export const stamp = (s) => String(s).slice(5, 16); // "12-01 05:36"
export const pct = (n, d = 1) => (n == null || Number.isNaN(Number(n)) ? '–' : `${Number(n).toFixed(d)}%`);

// Change in an average metric between the first and last quarter of the window.
export function trend(hist, key) {
  if (!hist || hist.length < 8) return null;
  const k = Math.max(3, Math.floor(hist.length / 4));
  const avg = (a) => a.reduce((s, x) => s + Number(x[key] ?? 0), 0) / a.length;
  return avg(hist.slice(-k)) - avg(hist.slice(0, k));
}

export const latestTs = (list) => list.reduce((m, x) => (x.timestamp > m ? x.timestamp : m), '');

// Items within `min` minutes of the newest item (the data is historical, so "now" is the newest sample).
export function recent(list, min) {
  if (!list?.length) return [];
  const end = parseTs(latestTs(list)).getTime();
  return list.filter((x) => end - parseTs(x.timestamp).getTime() <= min * 60000);
}

// Derived in the UI: the anomalies endpoint has no severity field.
export function severityOf(a, o) {
  if (o && (a.cpu >= o.cpu_threshold || a.memory >= o.memory_threshold)) return 'critical';
  return a.anomaly_score >= 0.05 ? 'warning' : 'low';
}

export function rowsFrom(d) {
  if (Array.isArray(d)) return d;
  if (d && typeof d === 'object') {
    for (const k of ['history', 'metrics', 'data', 'rows', 'points', 'series']) if (Array.isArray(d[k])) return d[k];
    const f = Object.values(d).find(Array.isArray);
    if (f) return f;
  }
  return [];
}
