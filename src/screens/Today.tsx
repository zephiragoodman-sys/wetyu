import { useState } from 'preact/hooks';
import { DAY_NAMES, IRRITATION_ACTIVE_TYPES, nightIds, resolve } from '../engine/engine';
import type { SkinFeel, TimeOfDay } from '../engine/types';
import { engine, isoDate, newId, THEME_COLORS, todayKey, useStore } from '../store';
import { Card, Moon, RoutineResultView, Segmented, Sprig, Sun } from '../ui';

export function defaultTime(now = new Date()): TimeOfDay {
  return now.getHours() < 15 ? 'am' : 'pm';
}

const FEELS: { value: SkinFeel; label: string }[] = [
  { value: 'fine', label: 'Fine' },
  { value: 'dry', label: 'Dry' },
  { value: 'irritated', label: 'Irritated' },
];

export function Today() {
  const { data, update } = useStore();
  const now = new Date();
  const day = todayKey(now);
  const [time, setTime] = useState<TimeOfDay>(defaultTime(now));
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [feel, setFeel] = useState<SkinFeel | undefined>();
  const [note, setNote] = useState('');
  const [saved, setSaved] = useState<string | null>(null);

  const ids = time === 'am' ? data.morning : nightIds(data, day);
  const products = resolve(ids, data.products);
  const result = engine.buildRoutine(products, time);
  const plan = data.week[day];

  const hasActive = products.some((p) => IRRITATION_ACTIVE_TYPES.includes(p.type));
  const showRest = time === 'pm' && hasActive && (feel === 'dry' || feel === 'irritated');
  const fallbackNames = resolve(data.irritationFallback, data.products).map((p) => p.name);

  const already = data.log.find((l) => l.date === isoDate(now) && l.time === time);

  const toggle = (id: string) =>
    setChecked((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });

  const switchTime = (t: TimeOfDay) => {
    setTime(t);
    setChecked(new Set());
    setSaved(null);
  };

  const done = () => {
    const used = result.steps.filter((p) => checked.size === 0 || checked.has(p.id));
    update((d) => ({
      ...d,
      log: [
        ...d.log.filter((l) => !(l.date === isoDate(now) && l.time === time)),
        {
          id: newId(),
          date: isoDate(now),
          time,
          products: used.map((p) => p.name),
          feel,
          note: note.trim() || undefined,
        },
      ],
    }));
    setSaved(time === 'am' ? 'Morning saved.' : 'Night saved.');
  };

  const dateText = now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

  return (
    <div class="screen">
      <Card class="greeting">
        <Sprig />
        <p class="label-no">Specimen of the day · No. {String(Math.floor((now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / 86_400_000)).padStart(3, '0')}</p>
        <div class="greet-row">
          <span class="greet-icon">{time === 'am' ? <Sun /> : <Moon />}</span>
          <div>
            <h1>{time === 'am' ? 'Good morning' : 'Good evening'}</h1>
            <p class="muted">{dateText}</p>
          </div>
        </div>
        <Segmented
          label="Time of day"
          value={time}
          onChange={switchTime}
          options={[
            { value: 'am', label: <><Sun /> Morning</> },
            { value: 'pm', label: <><Moon /> Night</> },
          ]}
        />
        {time === 'pm' && (
          <p class="plan-pill" style={{ borderColor: THEME_COLORS[plan.theme] }}>
            {DAY_NAMES[day]}: <b>{plan.label}</b>
            {plan.note && <span class="muted"> · {plan.note}</span>}
          </p>
        )}
      </Card>

      <Card>
        <h2>{time === 'am' ? "This morning's routine" : "Tonight's routine"}</h2>
        {products.length ? (
          <>
            <p class="small muted">Tap a step to check it off.</p>
            <RoutineResultView result={result} checked={checked} onToggle={toggle} />
          </>
        ) : (
          <p class="muted">Nothing planned. Add products in the Plan tab.</p>
        )}
      </Card>

      <Card>
        <h2>How does my skin feel?</h2>
        <Segmented label="How does my skin feel?" value={feel ?? ('' as SkinFeel)} onChange={setFeel} options={FEELS} />
        {showRest && (
          <p class="suggest" role="status">
            Consider a rest night: skip the active, use {fallbackNames.join(' or ')}.
          </p>
        )}
        <label class="field">
          <span>Note (optional)</span>
          <textarea rows={2} value={note} onInput={(e) => setNote(e.currentTarget.value)} />
        </label>
        <button type="button" class="primary" onClick={done}>
          Done
        </button>
        {saved ? (
          <p class="small" role="status">{saved}</p>
        ) : (
          already && <p class="small muted">Already logged. Saving again replaces it.</p>
        )}
      </Card>
    </div>
  );
}
