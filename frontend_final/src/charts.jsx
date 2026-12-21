import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { hhmm, stamp } from './utils';
import { useSettings } from './hooks.jsx';

const axis = { stroke: 'var(--muted)', fontSize: 11, tickLine: false, axisLine: { stroke: 'var(--line)' } };

function Tip({ active, payload, label, unit = '%' }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="tip">
      <b>{stamp(label)}</b>
      {payload.map((p) => (
        <div key={p.dataKey}><i style={{ background: p.color }} />{p.name}<span>{Number(p.value).toFixed(unit === '%' ? 1 : 0)}{unit}</span></div>
      ))}
    </div>
  );
}

// lines: [{ key, name, color, dashed?, dots? }]
export function TrendChart({ data, lines, threshold, height = 260, domain = [0, 100], unit = '%', xKey = 'timestamp' }) {
  const { showThresholds } = useSettings();
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
        <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey={xKey} tickFormatter={hhmm} minTickGap={36} {...axis} />
        <YAxis domain={domain} tickFormatter={(v) => `${v}${unit}`} {...axis} />
        <Tooltip content={<Tip unit={unit} />} cursor={{ stroke: 'var(--muted)', strokeDasharray: '3 3' }} />
        <Legend iconType="plainline" wrapperStyle={{ fontSize: 12, color: 'var(--muted)' }} />
        {threshold != null && showThresholds && (
          <ReferenceLine y={threshold} stroke="var(--crit)" strokeDasharray="5 4" label={{ value: `Limit ${threshold}%`, fill: 'var(--crit)', fontSize: 11, position: 'insideTopRight' }} />
        )}
        {lines.map((l) => (
          <Line key={l.key} dataKey={l.key} name={l.name} stroke={l.color} strokeWidth={2} strokeDasharray={l.dashed ? '5 4' : undefined} dot={l.dots ? { r: 3 } : false} activeDot={{ r: 5 }} isAnimationActive={false} />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}

// Anomalies detected per sample: minutes with 0 are normal, anything above is unusual.
export function AnomalyBars({ data, height = 220 }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
        <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="timestamp" tickFormatter={hhmm} minTickGap={36} {...axis} />
        <YAxis allowDecimals={false} {...axis} />
        <Tooltip content={<Tip unit=" anomalies" />} cursor={{ fill: 'rgba(255,255,255,.04)' }} />
        <Bar dataKey="anomaly_count" name="Anomalies" radius={[3, 3, 0, 0]} isAnimationActive={false}>
          {data.map((d) => <Cell key={d.timestamp} fill={d.anomaly_count > 0 ? 'var(--warn)' : 'var(--line)'} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
