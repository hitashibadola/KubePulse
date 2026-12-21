import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Boxes, Cpu, MemoryStick, ShieldAlert } from 'lucide-react';
import { api } from '../api';
import { useApi, useSettings } from '../hooks.jsx';
import { AnomalyBars, TrendChart } from '../charts.jsx';
import { Badge, Card, DataBanner, PageHeader, SevBadge, State, Stat } from '../components.jsx';
import { pct, recent, stamp, trend } from '../utils';

const STATUS = {
  healthy: { tone: 'ok', label: 'Healthy', text: 'No alerts in the recent window.' },
  watch: { tone: 'warn', label: 'Needs attention', text: 'Anomalies or warnings detected recently.' },
  critical: { tone: 'crit', label: 'Critical', text: 'Critical threshold alerts in the recent window.' },
};

export default function Overview() {
  const ov = useApi(api.overview, []);
  const al = useApi(api.alerts, []);
  const hl = useApi(api.health, []);
  const { recentMin } = useSettings();
  const o = ov.data;
  const alerts = al.data || [];
  const rec = useMemo(() => recent(alerts, recentMin), [alerts, recentMin]);
  const critical = rec.filter((a) => a.severity === 'critical').length;
  const status = critical ? 'critical' : o?.anomaly_count > 0 || rec.length ? 'watch' : 'healthy';
  const st = STATUS[status];
  const hist = o?.history || [];
  const anomaliesInWindow = hist.reduce((s, h) => s + (h.anomaly_count || 0), 0);

  const reload = () => { ov.reload(); al.reload(); hl.reload(); };
  const first = ov.loading && !o;

  return (
    <>
      <PageHeader title="Overview" sub="Cluster health, utilisation and recent activity" reload={reload} loading={ov.loading || al.loading} at={ov.at} />
      <DataBanner asOf={o?.timestamp} />
      <State loading={first} error={!o && ov.error} onRetry={ov.reload} empty={!first && !ov.error && !o} minH={300}>
        {o && (
          <>
            <div className="grid stats">
              <Stat icon={Cpu} label="CPU utilisation" value={pct(o.avg_cpu)} delta={trend(hist, 'avg_cpu')} hint={`limit ${o.cpu_threshold}%`} />
              <Stat icon={MemoryStick} label="Memory utilisation" value={pct(o.avg_memory)} delta={trend(hist, 'avg_memory')} hint={`limit ${o.memory_threshold}%`} tone="cyan" />
              <Stat icon={ShieldAlert} label="Anomalies now" value={o.anomaly_count} hint={`${anomaliesInWindow} in last ${hist.length} samples`} tone="warn" />
              <Stat icon={Bell} label="Alerts" value={o.alerts_total} hint={al.data ? `${critical} critical in last ${recentMin} min` : 'loading recent…'} tone="crit" />
            </div>

            <div className="grid two">
              <Card className="health" title="Cluster status" sub="Derived from alerts in the recent window">
                <div className={`status-pill ${st.tone}`}><span className="dot-lg" />{st.label}</div>
                <p className="muted">{st.text}</p>
                <div className="kv">
                  <div><span>Containers monitored</span><b><Boxes size={14} /> {o.containers_monitored}</b></div>
                  <div><span>Latest sample</span><b>{stamp(o.timestamp)}</b></div>
                  <div><span>Anomaly model</span><Badge tone={hl.data?.models_loaded ? 'ok' : 'muted'}>{hl.data ? (hl.data.models_loaded ? 'loaded' : 'not loaded') : '–'}</Badge></div>
                  <div><span>Slack alerts</span><Badge tone={hl.data?.slack_configured ? 'ok' : 'muted'}>{hl.data ? (hl.data.slack_configured ? 'configured' : 'off') : '–'}</Badge></div>
                  <div><span>AI assistant (Gemini)</span><Badge tone={hl.data?.gemini_configured ? 'ai' : 'muted'}>{hl.data ? (hl.data.gemini_configured ? 'configured' : 'off') : '–'}</Badge></div>
                </div>
              </Card>
              <Card title="Anomalies per sample" sub="Amber bars are samples where unusual behaviour was detected">
                <State empty={!hist.length} emptyText="No history returned by the backend.">
                  <AnomalyBars data={hist} height={210} />
                </State>
              </Card>
            </div>

            <div className="grid two">
              <Card title="CPU utilisation" sub={`Cluster average, last ${hist.length} samples`}>
                <TrendChart data={hist} threshold={o.cpu_threshold} lines={[{ key: 'avg_cpu', name: 'Avg CPU', color: 'var(--blue)' }]} />
              </Card>
              <Card title="Memory utilisation" sub={`Cluster average, last ${hist.length} samples`}>
                <TrendChart data={hist} threshold={o.memory_threshold} lines={[{ key: 'avg_memory', name: 'Avg memory', color: 'var(--cyan)' }]} />
              </Card>
            </div>
          </>
        )}
      </State>

      <Card title="Recent activity" sub={`Newest alerts from the dataset`} right={<Link className="link" to="/alerts">View all alerts</Link>}>
        <State loading={al.loading && !al.data} error={al.data ? null : al.error} onRetry={al.reload} empty={!alerts.length} emptyText="No alerts have been recorded." minH={100}>
          <ul className="feed">
            {alerts.slice(0, 6).map((a) => (
              <li key={a.id}>
                <SevBadge s={a.severity} />
                <div><b>{a.container_id}</b><span>{a.message}</span></div>
                <time>{stamp(a.timestamp)}</time>
              </li>
            ))}
          </ul>
        </State>
      </Card>
    </>
  );
}
