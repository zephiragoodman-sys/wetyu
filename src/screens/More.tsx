import { useRef, useState } from 'preact/hooks';
import type { LogEntry } from '../engine/types';
import { isAppData, isoDate, rules, seedData, useStore } from '../store';
import { Card, Dot } from '../ui';

const FEEL_COLOR: Record<string, string> = {
  fine: 'var(--lvl-ok)',
  dry: 'var(--lvl-care)',
  irritated: 'var(--lvl-no)',
};
const FEEL_LABEL: Record<string, string> = { fine: 'Fine', dry: 'Dry', irritated: 'Irritated' };

export function More() {
  return (
    <div class="screen">
      <History />
      <RulesReference />
      <DataTools />
      <Card>
        <p class="small muted">{rules.disclaimer}</p>
        <p class="small muted">Where a pair says "I don't know", there is no rule in this app for it.</p>
      </Card>
    </div>
  );
}

function History() {
  const { data } = useStore();
  const now = new Date();
  const [month, setMonth] = useState(new Date(now.getFullYear(), now.getMonth(), 1));
  const [picked, setPicked] = useState<string | null>(null);

  const byDate = new Map<string, LogEntry[]>();
  for (const l of data.log) byDate.set(l.date, [...(byDate.get(l.date) ?? []), l]);

  const first = month.getDay();
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  const shift = (n: number) => {
    setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));
    setPicked(null);
  };
  const todayIso = isoDate(now);
  const entries = picked ? byDate.get(picked) ?? [] : [];

  return (
    <Card>
      <h2>History</h2>
      <div class="cal-head">
        <button type="button" onClick={() => shift(-1)} aria-label="Previous month">‹</button>
        <b>{month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</b>
        <button type="button" onClick={() => shift(1)} aria-label="Next month">›</button>
      </div>
      <div class="cal" role="grid">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <span key={'h' + i} class="cal-dow" aria-hidden="true">{d}</span>)}
        {cells.map((n, i) => {
          if (!n) return <span key={i} />;
          const iso = isoDate(new Date(month.getFullYear(), month.getMonth(), n));
          const logs = byDate.get(iso) ?? [];
          return (
            <button
              type="button"
              key={i}
              class={`cal-day${iso === todayIso ? ' today' : ''}`}
              aria-pressed={picked === iso}
              aria-label={`${iso}${logs.length ? `, ${logs.length} logged` : ''}`}
              onClick={() => setPicked(picked === iso ? null : iso)}
            >
              {n}
              <span class="cal-dots">
                {logs.map((l) => (
                  <span key={l.id} class="cal-dot" style={{ background: l.feel ? FEEL_COLOR[l.feel] : 'var(--muted)' }} />
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <p class="small muted legend">
        <span class="cal-dot" style={{ background: FEEL_COLOR.fine }} /> Fine{' '}
        <span class="cal-dot" style={{ background: FEEL_COLOR.dry }} /> Dry{' '}
        <span class="cal-dot" style={{ background: FEEL_COLOR.irritated }} /> Irritated
      </p>
      {picked && (
        <div class="day-detail">
          <h3>{new Date(picked + 'T12:00').toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</h3>
          {entries.length === 0 && <p class="muted">Nothing logged.</p>}
          {entries
            .sort((a, b) => (a.time === b.time ? 0 : a.time === 'am' ? -1 : 1))
            .map((l) => (
              <div key={l.id} class="log">
                <b>{l.time === 'am' ? 'Morning' : 'Night'}</b>
                {l.feel && <span> · skin felt {FEEL_LABEL[l.feel].toLowerCase()}</span>}
                <div class="small">{l.products.join(', ')}</div>
                {l.note && <div class="small muted">{l.note}</div>}
              </div>
            ))}
        </div>
      )}
    </Card>
  );
}

function RulesReference() {
  const [open, setOpen] = useState(false);
  return (
    <Card>
      <button type="button" class="section-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        <h2>Rules reference</h2>
        <span aria-hidden="true">{open ? '−' : '+'}</span>
      </button>
      {open && (
        <ul class="rules">
          {rules.pairs.map((r, i) => (
            <li key={i}>
              <div class="small b">
                <Dot type={r.a} /> {rules.types[r.a].name} + <Dot type={r.b} /> {rules.types[r.b].name}
              </div>
              <div class="small">
                <span style={{ color: rules.levels[r.level].color, fontWeight: 700 }}>{rules.levels[r.level].label}.</span>{' '}
                {r.title}. {r.detail}
              </div>
            </li>
          ))}
          <li>
            <div class="small">
              Any two actives not listed above: <b>I don't know</b>. {rules.fallbacks.unknownActives.detail}
            </div>
          </li>
        </ul>
      )}
    </Card>
  );
}

function DataTools() {
  const { data, replace } = useStore();
  const [msg, setMsg] = useState('');
  const [confirming, setConfirming] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const exportData = async () => {
    const name = `skincare-backup-${isoDate()}.json`;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const file = new File([blob], name, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'Skincare backup' });
        setMsg('Shared.');
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMsg('Downloaded ' + name + '.');
  };

  const importFile = async (f: File) => {
    try {
      const parsed = JSON.parse(await f.text());
      if (!isAppData(parsed)) throw new Error('bad');
      replace(parsed);
      setMsg('Imported. Everything is restored from the file.');
    } catch {
      setMsg("That file isn't a skincare backup.");
    }
  };

  return (
    <Card>
      <h2>Data</h2>
      <p class="small muted">Your data stays on this phone. Export a backup now and then.</p>
      <div class="row wrap">
        <button type="button" onClick={exportData}>Export</button>
        <button type="button" onClick={() => fileRef.current?.click()}>Import</button>
        <button type="button" class="danger" onClick={() => setConfirming(true)}>Reset</button>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const f = e.currentTarget.files?.[0];
          if (f) importFile(f);
          e.currentTarget.value = '';
        }}
      />
      {confirming && (
        <div class="confirm" role="alertdialog" aria-labelledby="reset-q">
          <p id="reset-q"><b>Reset everything to the starting data?</b> Your products, plan and history will be replaced. Export first if you want to keep them.</p>
          <div class="row">
            <button
              type="button"
              class="danger"
              onClick={() => {
                replace(seedData());
                setConfirming(false);
                setMsg('Reset to the starting data.');
              }}
            >
              Yes, reset
            </button>
            <button type="button" onClick={() => setConfirming(false)}>Cancel</button>
          </div>
        </div>
      )}
      {msg && <p class="small" role="status">{msg}</p>}
    </Card>
  );
}
