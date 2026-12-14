import { useState } from 'preact/hooks';
import { nightIds, resolve } from '../engine/engine';
import type { TimeOfDay } from '../engine/types';
import { engine, rules, todayKey, useStore } from '../store';
import { Banner, Card, Dot, Moon, ProductChips, RoutineResultView, Segmented, Sun } from '../ui';
import { defaultTime } from './Today';

export function Check() {
  const { data } = useStore();
  const [time, setTime] = useState<TimeOfDay>(defaultTime());
  const [sel, setSel] = useState<string[]>([]);
  const [a, setA] = useState('p7');
  const [b, setB] = useState('p2');

  const items = resolve(sel, data.products);
  const result = engine.buildRoutine(items, time);

  const loadToday = () =>
    setSel(time === 'am' ? [...data.morning] : nightIds(data, todayKey()));

  const pa = data.products.find((p) => p.id === a) ?? data.products[0];
  const pb = data.products.find((p) => p.id === b) ?? data.products[1];

  return (
    <div class="screen">
      <Card>
        <h2>Build a routine</h2>
        <Segmented
          label="Time of day"
          value={time}
          onChange={setTime}
          options={[
            { value: 'am', label: <><Sun /> Morning</> },
            { value: 'pm', label: <><Moon /> Night</> },
          ]}
        />
        <div class="row">
          <button type="button" onClick={loadToday}>Load today's plan</button>
          <button type="button" onClick={() => setSel([])}>Clear</button>
        </div>
        <ProductChips
          products={data.products}
          selected={sel}
          onToggle={(id) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))}
        />
        {items.length ? (
          <RoutineResultView result={result} />
        ) : (
          <p class="muted">Tap products to build a {time === 'am' ? 'morning' : 'night'} routine.</p>
        )}
      </Card>

      <Card>
        <h2>Compare two products</h2>
        {data.products.length < 2 ? (
          <p class="muted">Add at least two products first.</p>
        ) : (
          <>
            <label class="field">
              <span>First product</span>
              <select value={pa.id} onChange={(e) => setA(e.currentTarget.value)}>
                {data.products.map((p) => <option value={p.id} key={p.id}>{p.name}</option>)}
              </select>
            </label>
            <label class="field">
              <span>Second product</span>
              <select value={pb.id} onChange={(e) => setB(e.currentTarget.value)}>
                {data.products.map((p) => <option value={p.id} key={p.id}>{p.name}</option>)}
              </select>
            </label>
            <PairResult aId={pa.id} bId={pb.id} />
          </>
        )}
      </Card>
    </div>
  );
}

function PairResult({ aId, bId }: { aId: string; bId: string }) {
  const { data } = useStore();
  const a = data.products.find((p) => p.id === aId)!;
  const b = data.products.find((p) => p.id === bId)!;
  if (a.id === b.id) return <p class="muted">Pick two different products.</p>;
  const v = engine.pairVerdict(a.type, b.type);
  const [first, second] = engine.applyOrder(a, b);
  return (
    <div class="result">
      <Banner level={v.level}>{rules.levels[v.level].label}</Banner>
      <p>
        <b>{v.title}.</b> {v.detail}
      </p>
      {(v.level === 'ok' || v.level === 'care') && (
        <p>
          {v.level === 'care' ? 'If you use them together, apply ' : 'Apply '}
          <b>{first.name}</b> first, then <b>{second.name}</b>.
        </p>
      )}
      <p class="small muted">
        <Dot type={a.type} /> {rules.types[a.type].name} &nbsp; <Dot type={b.type} /> {rules.types[b.type].name}
      </p>
    </div>
  );
}
