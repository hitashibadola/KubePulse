import { useMemo, useState } from 'react';
import { api } from '../api';
import { useApi } from '../hooks.jsx';
import { AnomalyBars, TrendChart } from '../charts.jsx';
import { Card, DataBanner, PageHeader, SevBadge, State, Stat } from '../components.jsx';
import { AlertTriangle, Boxes, Gauge, Clock } from 'lucide-react';
import { pct, severityOf, stamp } from '../utils';

export default function Anomalies() {
  const an = useApi(api.anomalies, []);
  const ov = useApi(api.overview, []);
  const [pick, setPick] = useState('');
  const o = ov.data;
  const rows = an.data || [];

  const byContainer = useMemo(() => rows.reduce((m, r) => ({ ...m, [r.container_id]: (m[r.container_id] || 0) + 1 }), {}), [rows]);
  const options = Object.keys(byContainer).sort((a, b) => byContainer[b] - byContainer[a]);
  const cid = pick || options[0];
  const series = useMemo(() => rows.filter((r) => r.container_id === cid).sort((a, b) => (a.timestamp > b.timestamp ? 1 : -1)), [rows, cid]);
  const maxScore = rows.reduce((m, r) => Math.max(m, r.anomaly_score), 0);
  const maxScoreRow = rows.find((r) => r.anomaly_score === maxScore);
  const hist = o?.history || [];
  const unusual = hist.filter((h) => h.anomaly_count > 0).length;

  return (
    <>
      <PageHeader title="Anomalies" sub="Where actual behaviour departs from what the model predicted" reload={() => { an.reload(); ov.reload(); }} loading={an.loading} at={an.at} />
      <DataBanner asOf={o?.timestamp || rows[0]?.timestamp} />
      <State loading={an.loading && !an.data} error={an.data ? null : an.error} onRetry={an.reload} empty={!an.error && !rows.length} emptyText="No anomalies were detected in the dataset." minH={300}>
        <div className="grid stats">
          <Stat icon={AlertTriangle} tone="warn" label="Anomalies detected" value={rows.length} hint="in the latest results" />
          <Stat icon={Boxes} label="Containers affected" value={options.length} hint={`of ${o?.containers_monitored ?? '–'} monitored`} tone="cyan" />
          <Stat icon={Gauge} tone="ai" label="Highest score" value={maxScore.toFixed(3)} hint={maxScoreRow?.container_id} />
          <Stat icon={Clock} tone="crit" label="Unusual samples" value={hist.length ? `${unusual}/${hist.length}` : '–'} hint="cluster samples with anomalies" />
        </div>

        <div className="grid two">
          <Card title="Normal vs unusual behaviour" sub="Grey = normal sample, amber = anomalies detected">
            <State empty={!hist.length} emptyText="No cluster history available.">
              <AnomalyBars data={hist} height={250} />
            </State>
          </Card>
          <Card title="Actual vs predicted" sub="Solid = measured, dashed = model prediction" right={
            <select value={cid} onChange={(e) => setPick(e.target.value)} aria-label="Container">
              {options.map((c) => <option key={c} value={c}>{c} ({byContainer[c]})</option>)}
            </select>}>
            <TrendChart data={series} height={250} threshold={o?.memory_threshold} lines={[
              { key: 'memory', name: 'Memory', color: 'var(--cyan)', dots: true },
              { key: 'predicted_memory', name: 'Predicted memory', color: 'var(--cyan)', dashed: true },
              { key: 'cpu', name: 'CPU', color: 'var(--blue)', dots: true },
              { key: 'predicted_cpu', name: 'Predicted CPU', color: 'var(--blue)', dashed: true },
            ]} />
          </Card>
        </div>

        <Card title="Detected anomalies" sub="Severity is derived here: critical if a CPU or memory limit is exceeded, warning if the score is 0.05 or more">
          <div className="table-wrap">
            <table>
              <thead><tr><th>Time</th><th>Container</th><th>Namespace</th><th>CPU (pred.)</th><th>Memory (pred.)</th><th>Score</th><th>Severity</th></tr></thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={`${r.container_id}-${r.timestamp}-${i}`}>
                    <td>{stamp(r.timestamp)}</td><td><b>{r.container_id}</b></td><td>{r.namespace}</td>
                    <td>{pct(r.cpu)} <span className="muted">({pct(r.predicted_cpu)})</span></td>
                    <td>{pct(r.memory)} <span className="muted">({pct(r.predicted_memory)})</span></td>
                    <td><div className="score"><i style={{ width: `${Math.min(100, (r.anomaly_score / (maxScore || 1)) * 100)}%` }} /><span>{r.anomaly_score.toFixed(3)}</span></div></td>
                    <td><SevBadge s={severityOf(r, o)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </State>
    </>
  );
}
