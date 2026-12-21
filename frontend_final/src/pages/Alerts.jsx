import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { api } from '../api';
import { useApi, useSettings } from '../hooks.jsx';
import { Badge, Card, DataBanner, PageHeader, SevBadge, State } from '../components.jsx';
import { latestTs, recent, stamp } from '../utils';

const TYPE = { anomaly: 'Anomaly', cpu_threshold: 'CPU limit', memory_threshold: 'Memory limit' };

export default function Alerts() {
  const al = useApi(api.alerts, []);
  const { recentMin } = useSettings();
  const [tab, setTab] = useState('recent');
  const [sev, setSev] = useState('all');
  const [type, setType] = useState('all');
  const [q, setQ] = useState('');
  const all = al.data || [];

  const base = useMemo(() => (tab === 'recent' ? recent(all, recentMin) : all), [all, tab, recentMin]);
  const types = [...new Set(all.map((a) => a.type))];
  const rows = base.filter((a) => (sev === 'all' || a.severity === sev) && (type === 'all' || a.type === type) && `${a.container_id} ${a.message} ${a.namespace}`.toLowerCase().includes(q.toLowerCase()));
  const count = (s) => base.filter((a) => a.severity === s).length;

  return (
    <>
      <PageHeader title="Alerts" sub="Threshold breaches and anomaly alerts" reload={al.reload} loading={al.loading} at={al.at} />
      <DataBanner asOf={all.length ? latestTs(all) : null} />
      <Card>
        <div className="tabs">
          <button className={tab === 'recent' ? 'on' : ''} onClick={() => setTab('recent')}>Recent ({recentMin} min of data)</button>
          <button className={tab === 'all' ? 'on' : ''} onClick={() => setTab('all')}>All history ({all.length})</button>
          <span className="spacer" />
          <Badge tone="crit">{count('critical')} critical</Badge>
          <Badge tone="warn">{count('warning')} warning</Badge>
        </div>
        <p className="muted small">The backend doesn't report whether an alert is resolved, so "recent" means raised within the chosen window before the newest sample.</p>
        <div className="filters">
          <label className="search"><Search size={14} /><input placeholder="Search alerts" value={q} onChange={(e) => setQ(e.target.value)} /></label>
          <select value={sev} onChange={(e) => setSev(e.target.value)} aria-label="Severity">
            <option value="all">All severities</option><option value="critical">Critical</option><option value="warning">Warning</option>
          </select>
          <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Type">
            <option value="all">All types</option>
            {types.map((t) => <option key={t} value={t}>{TYPE[t] || t}</option>)}
          </select>
        </div>
        <State loading={al.loading && !al.data} error={al.data ? null : al.error} onRetry={al.reload} empty={!rows.length} emptyText="No alerts match these filters.">
          <div className="table-wrap">
            <table>
              <thead><tr><th>ID</th><th>Time</th><th>Severity</th><th>Type</th><th>Container</th><th>Namespace</th><th>Description</th></tr></thead>
              <tbody>
                {rows.map((a) => (
                  <tr key={a.id}>
                    <td className="muted">#{a.id}</td><td>{stamp(a.timestamp)}</td><td><SevBadge s={a.severity} /></td>
                    <td>{TYPE[a.type] || a.type}</td><td><b>{a.container_id}</b></td><td>{a.namespace}</td><td className="msg">{a.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </State>
      </Card>
    </>
  );
}
