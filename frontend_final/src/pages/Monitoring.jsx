import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { api } from '../api';
import { useApi } from '../hooks.jsx';
import { TrendChart } from '../charts.jsx';
import { Badge, Card, DataBanner, PageHeader, State } from '../components.jsx';
import { pct, rowsFrom, stamp } from '../utils';

export default function Monitoring() {
  const ov = useApi(api.overview, []);
  const cs = useApi(api.containers, []);
  const an = useApi(api.anomalies, []);
  const [q, setQ] = useState('');
  const [ns, setNs] = useState('all');
  const [sel, setSel] = useState(null);
  const detail = useApi(() => (sel ? api.containerDetail(sel) : Promise.resolve(null)), [sel]);

  const o = ov.data;
  const hist = o?.history || [];
  const containers = cs.data || [];
  const anomalies = an.data || [];
  const namespaces = useMemo(() => [...new Set(containers.map((c) => c.namespace))].sort(), [containers]);
  const counts = useMemo(() => anomalies.reduce((m, a) => ({ ...m, [a.container_id]: (m[a.container_id] || 0) + 1 }), {}), [anomalies]);
  const list = containers.filter((c) => (ns === 'all' || c.namespace === ns) && (`${c.container_id} ${c.pod_id}`).toLowerCase().includes(q.toLowerCase()));
  const chosen = containers.find((c) => c.container_id === sel);

  // Prefer per-container metrics from the backend; fall back to anomaly samples for that container.
  const apiRows = useMemo(() => {
    const d = detail.data;
    if (!d) return [];
    const rows = [...rowsFrom(d.metrics), ...rowsFrom(d.detail)];
    return rows.filter((r) => r && r.timestamp != null && r.cpu != null && r.memory != null).sort((a, b) => (a.timestamp > b.timestamp ? 1 : -1));
  }, [detail.data]);
  const anomRows = useMemo(() => anomalies.filter((a) => a.container_id === sel).sort((a, b) => (a.timestamp > b.timestamp ? 1 : -1)), [anomalies, sel]);
  const series = apiRows.length ? apiRows : anomRows;
  const scalars = detail.data?.detail && !Array.isArray(detail.data.detail) ? Object.entries(detail.data.detail).filter(([, v]) => v == null || typeof v !== 'object') : [];

  return (
    <>
      <PageHeader title="Monitoring" sub="Cluster trends and per-container details" reload={() => { ov.reload(); cs.reload(); an.reload(); }} loading={ov.loading} at={ov.at} />
      <DataBanner asOf={o?.timestamp} />

      <Card title="Cluster CPU and memory" sub="Average across all monitored containers, with configured limits">
        <State loading={ov.loading && !o} error={!o && ov.error} onRetry={ov.reload} empty={!hist.length} emptyText="No history returned by the backend." minH={300}>
          <div className="grid two flush">
            <TrendChart data={hist} threshold={o?.cpu_threshold} height={280} lines={[{ key: 'avg_cpu', name: 'Avg CPU', color: 'var(--blue)' }]} />
            <TrendChart data={hist} threshold={o?.memory_threshold} height={280} lines={[{ key: 'avg_memory', name: 'Avg memory', color: 'var(--cyan)' }]} />
          </div>
        </State>
      </Card>

      <div className="grid split">
        <Card title="Containers" sub={`${list.length} of ${containers.length} shown`}>
          <div className="filters">
            <label className="search"><Search size={14} /><input placeholder="Search container or pod" value={q} onChange={(e) => setQ(e.target.value)} /></label>
            <select value={ns} onChange={(e) => setNs(e.target.value)} aria-label="Namespace">
              <option value="all">All namespaces</option>
              {namespaces.map((n) => <option key={n}>{n}</option>)}
            </select>
          </div>
          <State loading={cs.loading && !cs.data} error={cs.data ? null : cs.error} onRetry={cs.reload} empty={!list.length} emptyText="No containers match your filters.">
            <div className="table-wrap">
              <table>
                <thead><tr><th>Container</th><th>Pod</th><th>Namespace</th><th>Node</th><th>Anomalies</th></tr></thead>
                <tbody>
                  {list.map((c) => (
                    <tr key={c.container_id} className={`click ${sel === c.container_id ? 'sel' : ''}`} onClick={() => setSel(c.container_id)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setSel(c.container_id)}>
                      <td><b>{c.container_id}</b></td><td>{c.pod_id}</td><td><Badge>{c.namespace}</Badge></td><td>{c.node_id}</td>
                      <td>{counts[c.container_id] ? <Badge tone="warn">{counts[c.container_id]}</Badge> : <span className="muted">0</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </State>
        </Card>

        <Card title={chosen ? chosen.container_id : 'Container details'} sub={chosen ? `${chosen.pod_id} on ${chosen.node_id}` : 'Select a container to inspect it'}>
          {!sel ? (
            <State empty emptyText="Choose a row in the table to see its CPU and memory." minH={200} />
          ) : (
            <State loading={detail.loading} error={detail.error} onRetry={detail.reload} empty={!series.length} emptyText="The backend returned no time series for this container." minH={220}>
              <p className="muted small">{apiRows.length ? 'Samples from the container endpoint.' : 'The container endpoint returned no samples, so this shows its detected anomaly samples.'}</p>
              <TrendChart data={series} height={240} lines={[
                { key: 'cpu', name: 'CPU', color: 'var(--blue)', dots: series.length < 25 },
                { key: 'memory', name: 'Memory', color: 'var(--cyan)', dots: series.length < 25 },
              ]} />
              <div className="kv tight">
                <div><span>Latest CPU</span><b>{pct(series[series.length - 1].cpu)}</b></div>
                <div><span>Latest memory</span><b>{pct(series[series.length - 1].memory)}</b></div>
                <div><span>Latest sample</span><b>{stamp(series[series.length - 1].timestamp)}</b></div>
                {series[series.length - 1].pod_status && <div><span>Pod status</span><Badge tone="ok">{series[series.length - 1].pod_status}</Badge></div>}
                {scalars.map(([k, v]) => <div key={k}><span>{k}</span><b>{String(v)}</b></div>)}
              </div>
            </State>
          )}
        </Card>
      </div>
    </>
  );
}
