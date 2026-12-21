import { useState } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import { api } from '../api';
import { useApi, useSettings } from '../hooks.jsx';
import { Badge, Card, PageHeader } from '../components.jsx';

export default function Settings() {
  const s = useSettings();
  const health = useApi(api.health, []);
  const [test, setTest] = useState({ state: 'idle' });

  async function run() {
    setTest({ state: 'busy' });
    try {
      const r = await api.testNotification();
      setTest({ state: r?.sent ? 'ok' : 'warn', text: r?.sent ? 'Test notification sent.' : 'The backend answered but did not confirm sending.' });
    } catch (e) {
      setTest({ state: 'err', text: e.message });
    }
  }

  const h = health.data;
  return (
    <>
      <PageHeader title="Settings" sub="Dashboard preferences are saved in this browser" />
      <div className="grid two">
        <Card title="Dashboard preferences">
          <div className="field">
            <label htmlFor="r">Auto-refresh</label>
            <select id="r" value={s.refresh} onChange={(e) => s.update({ refresh: Number(e.target.value) })}>
              <option value={0}>Off</option><option value={15}>Every 15 seconds</option><option value={30}>Every 30 seconds</option><option value={60}>Every minute</option>
            </select>
            <small>The data is a replay, so refreshing only helps if the backend dataset changes.</small>
          </div>
          <div className="field">
            <label htmlFor="w">Recent alerts window</label>
            <select id="w" value={s.recentMin} onChange={(e) => s.update({ recentMin: Number(e.target.value) })}>
              <option value={15}>15 minutes</option><option value={30}>30 minutes</option><option value={60}>60 minutes</option><option value={180}>3 hours</option>
            </select>
            <small>Measured back from the newest sample in the dataset.</small>
          </div>
          <label className="toggle"><input type="checkbox" checked={s.showThresholds} onChange={(e) => s.update({ showThresholds: e.target.checked })} /> Show limit lines on charts</label>
        </Card>

        <Card title="Backend">
          <div className="kv">
            <div><span>API address</span><b>http://127.0.0.1:8000</b></div>
            <div><span>Status</span>{health.loading ? <Badge>checking</Badge> : h?.status === 'ok' ? <Badge tone="ok">ok</Badge> : <Badge tone="crit">unreachable</Badge>}</div>
            <div><span>Anomaly model</span><Badge tone={h?.models_loaded ? 'ok' : 'muted'}>{h ? (h.models_loaded ? 'loaded' : 'not loaded') : '–'}</Badge></div>
            <div><span>Slack</span><Badge tone={h?.slack_configured ? 'ok' : 'muted'}>{h ? (h.slack_configured ? 'configured' : 'off') : '–'}</Badge></div>
            <div><span>Gemini</span><Badge tone={h?.gemini_configured ? 'ai' : 'muted'}>{h ? (h.gemini_configured ? 'configured' : 'off') : '–'}</Badge></div>
          </div>
          <div className="test">
            <button className="btn" onClick={run} disabled={test.state === 'busy'}><Send size={14} /> {test.state === 'busy' ? 'Sending…' : 'Send test notification'}</button>
            {test.text && <span className={`note ${test.state}`}>{test.state === 'ok' && <CheckCircle2 size={14} />} {test.text}</span>}
          </div>
        </Card>
      </div>
    </>
  );
}
