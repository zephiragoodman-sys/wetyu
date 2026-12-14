import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import { get, set } from 'idb-keyval';
import rulesJson from './data/rules.json';
import seedJson from './data/products.json';
import { createEngine, DAY_KEYS } from './engine/engine';
import type { AppData, Product, Rules, SeedData } from './engine/types';

export const rules = rulesJson as unknown as Rules;
export const engine = createEngine(rules);
const seed = seedJson as unknown as SeedData;

const KEY = 'skincare-data-v1';

export function seedData(): AppData {
  return { version: 1, ...structuredClone(seed), log: [] };
}

export async function loadData(): Promise<AppData> {
  try {
    const saved = await get<AppData>(KEY);
    if (saved && isAppData(saved)) return saved;
  } catch {
    /* IndexedDB unavailable (private mode): fall back to seed */
  }
  return seedData();
}

export async function saveData(data: AppData): Promise<void> {
  try {
    await set(KEY, data);
  } catch {
    /* ignore; data still lives in memory */
  }
}

/** Light validation for imported files. */
export function isAppData(x: unknown): x is AppData {
  if (!x || typeof x !== 'object') return false;
  const d = x as AppData;
  const okProducts =
    Array.isArray(d.products) &&
    d.products.every(
      (p: Product) => p && typeof p.id === 'string' && typeof p.name === 'string' && !!rules.types[p.type],
    );
  return (
    okProducts &&
    Array.isArray(d.morning) &&
    !!d.nightAlways &&
    Array.isArray(d.nightAlways.first) &&
    Array.isArray(d.nightAlways.last) &&
    !!d.week &&
    DAY_KEYS.every((k) => d.week[k] && Array.isArray(d.week[k].products)) &&
    Array.isArray(d.irritationFallback) &&
    Array.isArray(d.log)
  );
}

export interface Store {
  data: AppData;
  update: (fn: (d: AppData) => AppData) => void;
  replace: (d: AppData) => void;
}

export const StoreContext = createContext<Store>(null as unknown as Store);
export const useStore = () => useContext(StoreContext);

export function todayKey(d = new Date()) {
  return DAY_KEYS[d.getDay()];
}

export function isoDate(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export const THEME_COLORS: Record<string, string> = {
  ret: 'var(--theme-ret)',
  aza: 'var(--theme-aza)',
  acid: 'var(--theme-acid)',
  rest: 'var(--theme-rest)',
};

export const newId = () => 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
