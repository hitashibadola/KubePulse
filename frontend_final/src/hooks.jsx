import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

const DEFAULTS = { refresh: 0, showThresholds: true, recentMin: 30 };
const Ctx = createContext({ ...DEFAULTS, update: () => {} });
export const useSettings = () => useContext(Ctx);

export function SettingsProvider({ children }) {
  const [s, setS] = useState(() => {
    try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem('kubepulse.settings') || '{}') }; } catch { return DEFAULTS; }
  });
  const update = (patch) =>
    setS((prev) => {
      const next = { ...prev, ...patch };
      try { localStorage.setItem('kubepulse.settings', JSON.stringify(next)); } catch { /* storage unavailable */ }
      return next;
    });
  return <Ctx.Provider value={{ ...s, update }}>{children}</Ctx.Provider>;
}

// Loads data on mount / when deps change, optionally auto-refreshing (see Settings).
export function useApi(fn, deps = []) {
  const { refresh } = useSettings();
  const [st, setSt] = useState({ data: null, error: null, loading: true, at: null });
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const seq = useRef(0);

  const load = useCallback(async (silent) => {
    const id = ++seq.current;
    if (!silent) setSt((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await fnRef.current();
      if (id === seq.current) setSt({ data, error: null, loading: false, at: new Date() });
    } catch (e) {
      if (id === seq.current) setSt((s) => ({ ...s, error: e.message, loading: false }));
    }
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(false); }, deps);
  useEffect(() => {
    if (!refresh) return undefined;
    const t = setInterval(() => load(true), refresh * 1000);
    return () => clearInterval(t);
  }, [refresh, load]);

  return { ...st, reload: () => load(false) };
}
