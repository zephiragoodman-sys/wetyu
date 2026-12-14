import { useEffect, useState } from 'preact/hooks';
import type { AppData } from './engine/types';
import { loadData, saveData, StoreContext } from './store';
import { Check } from './screens/Check';
import { More } from './screens/More';
import { Plan } from './screens/Plan';
import { Products } from './screens/Products';
import { Today } from './screens/Today';

type Tab = 'today' | 'check' | 'plan' | 'products' | 'more';

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'today', label: 'Today', icon: 'M12 3v2M12 19v2M5 12H3M21 12h-2M6.3 6.3 5 5M19 19l-1.3-1.3M6.3 17.7 5 19M19 5l-1.3 1.3M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z' },
  { id: 'check', label: 'Check', icon: 'M4 12l5 5L20 6' },
  { id: 'plan', label: 'Plan', icon: 'M4 6h16M4 12h16M4 18h10M4 4v16' },
  { id: 'products', label: 'Products', icon: 'M9 3h6v3H9zM8 6h8l1 4v10a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V10z' },
  { id: 'more', label: 'More', icon: 'M5 12h.01M12 12h.01M19 12h.01' },
];

export function App() {
  const [data, setData] = useState<AppData | null>(null);
  const [tab, setTab] = useState<Tab>('today');

  useEffect(() => {
    loadData().then(setData);
  }, []);

  useEffect(() => {
    if (data) saveData(data);
  }, [data]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab]);

  if (!data) return <div class="loading">Loading…</div>;

  const store = {
    data,
    update: (fn: (d: AppData) => AppData) => setData((d) => (d ? fn(d) : d)),
    replace: (d: AppData) => setData(d),
  };

  return (
    <StoreContext.Provider value={store}>
      <main id="main">
        {tab === 'today' && <Today />}
        {tab === 'check' && <Check />}
        {tab === 'plan' && <Plan />}
        {tab === 'products' && <Products />}
        {tab === 'more' && <More />}
      </main>
      <nav class="tabbar" aria-label="Sections">
        {TABS.map((t) => (
          <button type="button" key={t.id} aria-current={tab === t.id ? 'page' : undefined} onClick={() => setTab(t.id)}>
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d={t.icon} />
            </svg>
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </StoreContext.Provider>
  );
}
