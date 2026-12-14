import { useState } from 'preact/hooks';
import { expiryStatus } from '../engine/engine';
import type { Product } from '../engine/types';
import { engine, newId, rules, useStore } from '../store';
import { Card, Dot } from '../ui';

const typeEntries = Object.entries(rules.types).sort((a, b) => a[1].order - b[1].order);

interface Draft {
  name: string;
  type: string;
  typeTouched: boolean;
  openedDate: string;
  paoMonths: string;
  note: string;
}

const emptyDraft = (): Draft => ({ name: '', type: 'oth', typeTouched: false, openedDate: '', paoMonths: '', note: '' });

const fromProduct = (p: Product): Draft => ({
  name: p.name,
  type: p.type,
  typeTouched: true,
  openedDate: p.openedDate ?? '',
  paoMonths: p.paoMonths ? String(p.paoMonths) : '',
  note: p.note ?? '',
});

function ProductForm({ initial, submitLabel, onSubmit, onCancel }: {
  initial: Draft;
  submitLabel: string;
  onSubmit: (d: Draft) => void;
  onCancel?: () => void;
}) {
  const [d, setD] = useState<Draft>(initial);
  const set = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));
  return (
    <form
      class="pform"
      onSubmit={(e) => {
        e.preventDefault();
        if (!d.name.trim()) return;
        onSubmit(d);
        setD(emptyDraft());
      }}
    >
      <label class="field">
        <span>Name</span>
        <input
          value={d.name}
          required
          onInput={(e) => {
            const name = e.currentTarget.value;
            set(d.typeTouched ? { name } : { name, type: engine.guessType(name) });
          }}
        />
      </label>
      <label class="field">
        <span>Type {d.typeTouched ? '' : '(guessed from the name)'}</span>
        <select value={d.type} onChange={(e) => set({ type: e.currentTarget.value, typeTouched: true })}>
          {typeEntries.map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}
        </select>
      </label>
      <div class="two">
        <label class="field">
          <span>Opened on</span>
          <input type="date" value={d.openedDate} onInput={(e) => set({ openedDate: e.currentTarget.value })} />
        </label>
        <label class="field">
          <span>Use within (months)</span>
          <input type="number" inputMode="numeric" min="1" max="60" placeholder="e.g. 12" value={d.paoMonths} onInput={(e) => set({ paoMonths: e.currentTarget.value })} />
        </label>
      </div>
      <label class="field">
        <span>Note</span>
        <input value={d.note} onInput={(e) => set({ note: e.currentTarget.value })} />
      </label>
      <div class="row">
        <button type="submit" class="primary">{submitLabel}</button>
        {onCancel && <button type="button" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

function applyDraft(p: Product, d: Draft): Product {
  const months = parseInt(d.paoMonths, 10);
  const typeChanged = p.type !== d.type;
  return {
    ...p,
    name: d.name.trim(),
    type: d.type,
    // A custom position only makes sense for the original type.
    orderOverride: typeChanged ? undefined : p.orderOverride,
    openedDate: d.openedDate || undefined,
    paoMonths: months > 0 ? months : undefined,
    note: d.note.trim() || undefined,
  };
}

export function Products() {
  const { data, update } = useStore();
  const [editId, setEditId] = useState<string | null>(null);
  const [lastDel, setLastDel] = useState<{ p: Product; i: number } | null>(null);

  const add = (d: Draft) => {
    update((x) => ({ ...x, products: [...x.products, applyDraft({ id: newId(), name: '', type: 'oth', paused: false }, d)] }));
    setLastDel(null);
  };

  const groups = typeEntries
    .map(([type, def]) => ({ type, def, items: data.products.filter((p) => p.type === type) }))
    .filter((g) => g.items.length);

  const expiring = data.products
    .map((p) => ({ p, s: expiryStatus(p) }))
    .filter((x) => x.s && x.s.state !== 'ok');

  return (
    <div class="screen">
      {expiring.length > 0 && (
        <Card>
          <h2>Check these dates</h2>
          <ul class="plain">
            {expiring.map(({ p, s }) => (
              <li key={p.id} class={`expiry ${s!.state}`}>
                <b>{p.name}</b>{' '}
                {s!.state === 'expired'
                  ? `passed its use-by date on ${s!.expires.toLocaleDateString()}.`
                  : `should be used up by ${s!.expires.toLocaleDateString()} (${s!.daysLeft} days).`}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card>
        <h2>Add a product</h2>
        <ProductForm initial={emptyDraft()} submitLabel="Add" onSubmit={add} />
      </Card>

      <Card>
        <h2>My products</h2>
        {lastDel && (
          <p class="undo" role="status">
            Removed {lastDel.p.name}.{' '}
            <button
              type="button"
              onClick={() => {
                update((x) => {
                  const products = [...x.products];
                  products.splice(lastDel.i, 0, lastDel.p);
                  return { ...x, products };
                });
                setLastDel(null);
              }}
            >
              Undo
            </button>
          </p>
        )}
        {groups.map((g) => (
          <div key={g.type} class="group">
            <h3><Dot type={g.type} /> {g.def.name}</h3>
            <ul class="plist">
              {g.items.map((p) => {
                const s = expiryStatus(p);
                return (
                  <li key={p.id}>
                    {editId === p.id ? (
                      <ProductForm
                        initial={fromProduct(p)}
                        submitLabel="Save"
                        onCancel={() => setEditId(null)}
                        onSubmit={(d) => {
                          update((x) => ({ ...x, products: x.products.map((q) => (q.id === p.id ? applyDraft(q, d) : q)) }));
                          setEditId(null);
                        }}
                      />
                    ) : (
                      <>
                        <div class="pinfo">
                          <span class="pname">
                            {p.name}
                            {p.paused && <span class="tag-paused"> paused</span>}
                          </span>
                          {p.note && <span class="small muted">{p.note}</span>}
                          {s && (
                            <span class={`small expiry ${s.state}`}>
                              Use by {s.expires.toLocaleDateString()}
                              {s.state === 'expired' ? ' (passed)' : s.state === 'soon' ? ` (${s.daysLeft} days left)` : ''}
                            </span>
                          )}
                        </div>
                        <div class="pactions">
                          <button type="button" aria-pressed={p.paused} onClick={() => update((x) => ({ ...x, products: x.products.map((q) => (q.id === p.id ? { ...q, paused: !q.paused } : q)) }))}>
                            {p.paused ? 'Resume' : 'Pause'}
                          </button>
                          <button type="button" onClick={() => setEditId(p.id)} aria-label={`Edit ${p.name}`}>Edit</button>
                          <button
                            type="button"
                            class="danger"
                            aria-label={`Delete ${p.name}`}
                            onClick={() => {
                              const i = data.products.findIndex((q) => q.id === p.id);
                              setLastDel({ p, i });
                              update((x) => ({ ...x, products: x.products.filter((q) => q.id !== p.id) }));
                            }}
                          >
                            Delete
                          </button>
                        </div>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </Card>
    </div>
  );
}
