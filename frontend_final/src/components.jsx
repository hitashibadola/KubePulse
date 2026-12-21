import { AlertCircle, Inbox, Info, Minus, RefreshCw, TrendingDown, TrendingUp } from 'lucide-react';
import { stamp } from './utils';

export function PageHeader({ title, sub, reload, loading, at }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {reload && (
        <button className="btn" onClick={reload} disabled={loading}>
          <RefreshCw size={14} className={loading ? 'spin' : ''} /> Refresh
          {at && <span className="muted at">{at.toLocaleTimeString()}</span>}
        </button>
      )}
    </div>
  );
}

export function DataBanner({ asOf }) {
  return (
    <div className="banner">
      <Info size={15} />
      <span>
        <b>Historical, simulated data.</b> KubePulse is replaying a timestamped public dataset and is not connected to a live
        Kubernetes cluster.{asOf ? ` Latest sample: ${stamp(asOf)}.` : ''}
      </span>
    </div>
  );
}

export function State({ loading, error, empty, onRetry, emptyText = 'Nothing to show yet.', minH = 140, children }) {
  if (loading)
    return (
      <div className="state" style={{ minHeight: minH }}>
        <div className="skeleton" />
        <span>Loading data…</span>
      </div>
    );
  if (error)
    return (
      <div className="state err" style={{ minHeight: minH }}>
        <AlertCircle size={20} />
        <b>Couldn't load this data</b>
        <span>{typeof error === 'string' ? error : 'The request failed.'}</span>
        {onRetry && <button className="btn" onClick={onRetry}>Try again</button>}
      </div>
    );
  if (empty)
    return (
      <div className="state" style={{ minHeight: minH }}>
        <Inbox size={20} />
        <span>{emptyText}</span>
      </div>
    );
  return children;
}

export function Stat({ icon: Icon, label, value, hint, delta, goodDown = true, tone = 'blue' }) {
  let t = null;
  if (delta != null) {
    const flat = Math.abs(delta) < 0.5;
    const up = delta > 0;
    const bad = goodDown ? up : !up;
    t = (
      <span className={`trend ${flat ? 'flat' : bad ? 'bad' : 'good'}`}>
        {flat ? <Minus size={13} /> : up ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
        {flat ? 'Stable' : `${up ? '+' : '−'}${Math.abs(delta).toFixed(1)} pts`}
      </span>
    );
  }
  return (
    <div className="card stat">
      <div className={`ico ${tone}`}><Icon size={18} /></div>
      <div className="stat-body">
        <span className="label">{label}</span>
        <strong>{value}</strong>
        <div className="hint">{t}{hint && <span>{hint}</span>}</div>
      </div>
    </div>
  );
}

export const Badge = ({ tone = 'muted', children }) => <span className={`badge ${tone}`}>{children}</span>;
export const SevBadge = ({ s }) => <Badge tone={s === 'critical' ? 'crit' : s === 'warning' ? 'warn' : 'muted'}>{s}</Badge>;

export const Card = ({ title, sub, right, children, className = '' }) => (
  <section className={`card ${className}`}>
    {(title || right) && (
      <header className="card-head">
        <div><h2>{title}</h2>{sub && <p>{sub}</p>}</div>
        {right}
      </header>
    )}
    {children}
  </section>
);
