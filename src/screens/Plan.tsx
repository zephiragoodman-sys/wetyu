import { useState } from 'preact/hooks';
import { backToBackStrongNights, DAY_KEYS, DAY_NAMES, nightIds, resolve } from '../engine/engine';
import type { DayKey, Theme } from '../engine/types';
import { engine, THEME_COLORS, todayKey, useStore } from '../store';
import { Banner, Card, Dot, ProductChips, RoutineResultView, toggleIn } from '../ui';

const THEMES: { value: Theme; label: string }[] = [
  { value: 'ret', label: 'Retinoid' },
  { value: 'aza', label: 'Azelaic' },
  { value: 'acid', label: 'Acid' },
  { value: 'rest', label: 'Rest' },
];

type Editing = DayKey | 'morning' | 'always' | null;

export function Plan() {
  const { data, update } = useStore();
  const [editing, setEditing] = useState<Editing>(null);
  const today = todayKey();
  const warnings = backToBackStrongNights(data, data.products);

  const setDay = (day: DayKey, patch: Partial<(typeof data.week)[DayKey]>) =>
    update((d) => ({ ...d, week: { ...d.week, [day]: { ...d.week[day], ...patch } } }));

  return (
    <div class="screen">
      <Card>
        <h2>Weekly night plan</h2>
        <p class="small muted">Tap a day to edit it.</p>
        {warnings.map((w) => (
          <p key={w.day} class="notice">{w.message} This is just a heads-up.</p>
        ))}
        <ul class="week">
          {DAY_KEYS.map((day) => {
            const plan = data.week[day];
            const r = engine.buildRoutine(resolve(nightIds(data, day), data.products), 'pm');
            const open = editing === day;
            return (
              <li key={day} class={`day${day === today ? ' today' : ''}`} style={{ borderLeftColor: THEME_COLORS[plan.theme] }}>
                <button type="button" class="day-head" aria-expanded={open} onClick={() => setEditing(open ? null : day)}>
                  <span>
                    <b>{DAY_NAMES[day]}</b>
                    {day === today && <span class="today-tag"> · today</span>}
                    <span class="day-label">{plan.label}</span>
                  </span>
                  {r.verdict.severity > 0 && (
                    <span class="day-flag" style={{ color: `var(--lvl-${r.verdict.level})` }}>{r.verdict.label}</span>
                  )}
                </button>
                {!open && (
                  <div class="tags">
                    {resolve(plan.products, data.products).map((p) => (
                      <span class="tag" key={p.id}><Dot type={p.type} />{p.name}</span>
                    ))}
                    {plan.note && <span class="small muted">{plan.note}</span>}
                  </div>
                )}
                {open && (
                  <div class="editor">
                    <label class="field">
                      <span>Name</span>
                      <input value={plan.label} onInput={(e) => setDay(day, { label: e.currentTarget.value })} />
                    </label>
                    <label class="field">
                      <span>Theme color</span>
                      <select value={plan.theme} onChange={(e) => setDay(day, { theme: e.currentTarget.value as Theme })}>
                        {THEMES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                      </select>
                    </label>
                    <label class="field">
                      <span>Note</span>
                      <input value={plan.note ?? ''} onInput={(e) => setDay(day, { note: e.currentTarget.value || undefined })} />
                    </label>
                    <p class="small muted">Products for this night (cleanser and last steps are added automatically):</p>
                    <ProductChips
                      products={data.products}
                      selected={plan.products}
                      onToggle={(id) => setDay(day, { products: toggleIn(plan.products, id) })}
                    />
                    <RoutineResultView result={r} />
                    <button type="button" onClick={() => setEditing(null)}>Done editing</button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </Card>

      <Card>
        <button type="button" class="section-toggle" aria-expanded={editing === 'morning'} onClick={() => setEditing(editing === 'morning' ? null : 'morning')}>
          <h2>Morning routine</h2>
          <span aria-hidden="true">{editing === 'morning' ? '−' : '+'}</span>
        </button>
        {editing === 'morning' ? (
          <>
            <ProductChips
              products={data.products}
              selected={data.morning}
              onToggle={(id) => update((d) => ({ ...d, morning: toggleIn(d.morning, id) }))}
            />
            <RoutineResultView result={engine.buildRoutine(resolve(data.morning, data.products), 'am')} />
          </>
        ) : (
          <MorningSummary />
        )}
      </Card>

      <Card>
        <button type="button" class="section-toggle" aria-expanded={editing === 'always'} onClick={() => setEditing(editing === 'always' ? null : 'always')}>
          <h2>Every night</h2>
          <span aria-hidden="true">{editing === 'always' ? '−' : '+'}</span>
        </button>
        {editing === 'always' ? (
          <>
            <h3>Always first</h3>
            <ProductChips
              products={data.products}
              selected={data.nightAlways.first}
              onToggle={(id) => update((d) => ({ ...d, nightAlways: { ...d.nightAlways, first: toggleIn(d.nightAlways.first, id) } }))}
            />
            <h3>Always last</h3>
            <ProductChips
              products={data.products}
              selected={data.nightAlways.last}
              onToggle={(id) => update((d) => ({ ...d, nightAlways: { ...d.nightAlways, last: toggleIn(d.nightAlways.last, id) } }))}
            />
          </>
        ) : (
          <p class="small">
            First: {resolve(data.nightAlways.first, data.products).map((p) => p.name).join(', ') || 'none'}
            <br />
            Last: {resolve(data.nightAlways.last, data.products).map((p) => p.name).join(', ') || 'none'}
          </p>
        )}
      </Card>
    </div>
  );
}

function MorningSummary() {
  const { data } = useStore();
  const r = engine.buildRoutine(resolve(data.morning, data.products), 'am');
  return (
    <>
      {r.verdict.severity > 0 && <Banner level={r.verdict.level}>{r.verdict.label}</Banner>}
      <p class="small">{r.steps.map((p) => p.name).join(' → ') || 'No products yet.'}</p>
    </>
  );
}
