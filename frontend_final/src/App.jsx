import { useState } from 'react';
import { NavLink, Route, Routes } from 'react-router-dom';
import { Activity, AlertTriangle, Bell, Bot, LayoutDashboard, Menu, Settings as Cog, X } from 'lucide-react';
import { api } from './api';
import { useApi } from './hooks.jsx';
import Overview from './pages/Overview.jsx';
import Monitoring from './pages/Monitoring.jsx';
import Anomalies from './pages/Anomalies.jsx';
import Alerts from './pages/Alerts.jsx';
import Assistant from './pages/Assistant.jsx';
import Settings from './pages/Settings.jsx';

const NAV = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/monitoring', label: 'Monitoring', icon: Activity },
  { to: '/anomalies', label: 'Anomalies', icon: AlertTriangle },
  { to: '/alerts', label: 'Alerts', icon: Bell },
  { to: '/assistant', label: 'AI Assistant', icon: Bot, ai: true },
  { to: '/settings', label: 'Settings', icon: Cog },
];

export default function App() {
  const [open, setOpen] = useState(false);
  const health = useApi(api.health, []);
  const up = health.data?.status === 'ok';

  return (
    <div className="shell">
      <aside className={`side ${open ? 'open' : ''}`}>
        <div className="brand">
          <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true"><path d="M3 17h6l3-8 5 15 3-7h8" fill="none" stroke="var(--cyan)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <span>KubePulse</span>
        </div>
        <nav>
          {NAV.map(({ to, label, icon: Icon, ai }) => (
            <NavLink key={to} to={to} end={to === '/'} onClick={() => setOpen(false)} className={({ isActive }) => `nav ${isActive ? 'on' : ''} ${ai ? 'ai' : ''}`}>
              <Icon size={17} /> {label}
            </NavLink>
          ))}
        </nav>
        <div className="side-foot">
          <span className={`dot ${health.loading ? 'idle' : up ? 'ok' : 'bad'}`} />
          <div>
            <b>{health.loading ? 'Checking backend…' : up ? 'Backend connected' : 'Backend unreachable'}</b>
            <small>Simulated dataset replay</small>
          </div>
        </div>
      </aside>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <div className="main">
        <div className="topbar">
          <button className="icon-btn" onClick={() => setOpen(!open)} aria-label="Toggle navigation">{open ? <X size={20} /> : <Menu size={20} />}</button>
          <b>KubePulse</b>
        </div>
        <main className="content">
          <Routes>
            <Route path="/" element={<Overview />} />
            <Route path="/monitoring" element={<Monitoring />} />
            <Route path="/anomalies" element={<Anomalies />} />
            <Route path="/alerts" element={<Alerts />} />
            <Route path="/assistant" element={<Assistant />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Overview />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
