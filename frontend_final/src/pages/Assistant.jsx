import { useEffect, useRef, useState } from 'react';
import { Bot, Send, Sparkles, User } from 'lucide-react';
import { api } from '../api';
import { PageHeader } from '../components.jsx';

const SUGGESTED = [
  'What is the highest CPU utilisation?',
  'Which containers breached their memory limit?',
  'Why was ctr-042-spark-executor flagged as an anomaly?',
  'Summarise the most recent critical alerts.',
];

let saved = []; // keeps the conversation when you switch pages (cleared on reload)

// The assistant replies in plain text; show "Command: kubectl ..." parts as code.
function Answer({ text }) {
  return text.split('\n').filter((l) => l.trim()).map((line, i) => {
    const m = line.match(/^(.*?)Command:\s*(.+)$/);
    return m ? (
      <p key={i}>{m[1]}<code>{m[2]}</code></p>
    ) : (
      <p key={i}>{line}</p>
    );
  });
}

export default function Assistant() {
  const [msgs, setMsgs] = useState(saved);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef(null);

  useEffect(() => { saved = msgs; end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [msgs, busy]);

  async function send(q) {
    const question = (q ?? text).trim();
    if (!question || busy) return;
    setText('');
    setMsgs((m) => [...m, { role: 'user', text: question }]);
    setBusy(true);
    try {
      const r = await api.ask(question);
      setMsgs((m) => [...m, { role: 'ai', text: r.answer || 'The assistant returned an empty answer.' }]);
    } catch (e) {
      setMsgs((m) => [...m, { role: 'ai', error: true, text: e.message }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="AI Assistant" sub="Ask about alerts, anomalies and resource usage in the dataset" />
      <section className="card chat">
        <div className="chat-log">
          {!msgs.length && (
            <div className="chat-empty">
              <div className="ai-orb"><Sparkles size={22} /></div>
              <h2>What would you like to investigate?</h2>
              <p>Answers are based on the simulated dataset, not a live cluster. Verify commands before running them.</p>
              <div className="chips">{SUGGESTED.map((s) => <button key={s} className="chip" onClick={() => send(s)}>{s}</button>)}</div>
            </div>
          )}
          {msgs.map((m, i) => (
            <div key={i} className={`msg-row ${m.role}`}>
              <div className="avatar">{m.role === 'ai' ? <Bot size={16} /> : <User size={16} />}</div>
              <div className={`bubble ${m.error ? 'error' : ''}`}>{m.role === 'ai' ? (m.error ? <p><b>Couldn't get an answer.</b> {m.text}</p> : <Answer text={m.text} />) : m.text}</div>
            </div>
          ))}
          {busy && (
            <div className="msg-row ai"><div className="avatar"><Bot size={16} /></div><div className="bubble"><span className="typing"><i /><i /><i /></span></div></div>
          )}
          <div ref={end} />
        </div>
        {!!msgs.length && <div className="chips inline">{SUGGESTED.slice(0, 3).map((s) => <button key={s} className="chip" disabled={busy} onClick={() => send(s)}>{s}</button>)}</div>}
        <div className="composer">
          <textarea rows={1} value={text} placeholder="Ask about a container, alert or metric…" onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
          <button className="btn ai" onClick={() => send()} disabled={busy || !text.trim()}><Send size={15} /> Send</button>
        </div>
      </section>
    </>
  );
}
