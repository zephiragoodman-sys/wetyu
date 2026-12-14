import type {
  DayKey,
  Issue,
  LevelKey,
  Product,
  RoutineResult,
  Rules,
  SeedData,
  TimeOfDay,
  Verdict,
} from './types';

export const DAY_KEYS: DayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

/** Builds the engine around a rule set. The app passes in data/rules.json. */
export function createEngine(rules: Rules) {
  const keywordRegexes = rules.typeGuessKeywords.map(
    ([type, pattern]) => [type, new RegExp(pattern, 'i')] as const,
  );

  const pairIndex = new Map<string, Verdict>();
  for (const p of rules.pairs) {
    pairIndex.set(pairKey(p.a, p.b), { level: p.level, title: p.title, detail: p.detail });
  }

  const isActive = (type: string) => rules.types[type]?.active === true;
  const severity = (level: LevelKey) => rules.levels[level].severity;
  const order = (p: Product) => p.orderOverride ?? rules.types[p.type]?.order ?? 99;

  function guessType(name: string): string {
    const hit = keywordRegexes.find(([, re]) => re.test(name));
    return hit ? hit[0] : 'oth';
  }

  function pairVerdict(typeA: string, typeB: string): Verdict {
    const explicit = pairIndex.get(pairKey(typeA, typeB));
    if (explicit) return { ...explicit };
    if (typeA === typeB && isActive(typeA)) return { ...rules.fallbacks.sameActive };
    const unknownA = rules.types[typeA]?.unknownWithActives === true;
    const unknownB = rules.types[typeB]?.unknownWithActives === true;
    if ((unknownA && isActive(typeB)) || (unknownB && isActive(typeA))) {
      return { ...rules.fallbacks.otherWithActive };
    }
    if (isActive(typeA) && isActive(typeB)) return { ...rules.fallbacks.unknownActives };
    return { ...rules.fallbacks.default };
  }

  function timeIssues(product: Product, time: TimeOfDay): Issue[] {
    const t = rules.types[product.type];
    if (!t) return [];
    const when = time === 'am' ? 'in the morning' : 'at night';
    const note = t.timeNote ?? '';
    const wrongStrict = (t.time === 'pm-only' && time === 'am') || (t.time === 'am-only' && time === 'pm');
    if (wrongStrict) return [{ level: 'split', title: `${product.name} ${when}`, detail: note }];
    const wrongPreferred =
      (t.time === 'pm-preferred' && time === 'am') || (t.time === 'am-preferred' && time === 'pm');
    if (wrongPreferred) return [{ level: 'care', title: `${product.name} ${when}`, detail: note }];
    return [];
  }

  function buildRoutine(products: Product[], time: TimeOfDay): RoutineResult {
    const issues: Issue[] = [];
    for (const p of products) issues.push(...timeIssues(p, time));
    for (const p of products) {
      if (p.paused) {
        issues.push({
          level: 'care',
          title: `${p.name} is paused`,
          detail: 'You paused this one. Check before adding it back.',
        });
      }
    }
    for (let i = 0; i < products.length; i++) {
      for (let j = i + 1; j < products.length; j++) {
        const a = products[i];
        const b = products[j];
        const oneIsSpf = (a.type === 'spf') !== (b.type === 'spf');
        const hasRet = a.type === 'ret' || b.type === 'ret';
        if (oneIsSpf && !hasRet) continue;
        const v = pairVerdict(a.type, b.type);
        if (v.level !== 'ok') {
          issues.push({ level: v.level, title: `${a.name} + ${b.name}: ${v.title}`, detail: v.detail });
        }
      }
    }
    // Stable sort: highest severity first.
    issues.sort((x, y) => severity(y.level) - severity(x.level));
    const worst = issues.reduce((m, x) => Math.max(m, severity(x.level)), 0);
    const steps = [...products].sort((a, b) => order(a) - order(b));
    const sunscreenReminder = products.some((p) => p.type === 'ret' || p.type === 'acid');
    return { verdict: overallVerdict(worst), issues, steps, sunscreenReminder };
  }

  /** The order two products go on, thinner first. */
  function applyOrder(a: Product, b: Product): [Product, Product] {
    return order(a) <= order(b) ? [a, b] : [b, a];
  }

  return { rules, guessType, pairVerdict, timeIssues, buildRoutine, applyOrder, order };
}

export type Engine = ReturnType<typeof createEngine>;

export function pairKey(a: string, b: string): string {
  return [a, b].sort().join('|');
}

export function overallVerdict(worst: number): RoutineResult['verdict'] {
  if (worst >= 3) return { label: 'Split these up', level: 'no', severity: worst };
  if (worst === 2) return { label: 'Works, with care', level: 'care', severity: worst };
  if (worst === 1) return { label: 'Partly unknown', level: 'unk', severity: worst };
  return { label: 'Good to go', level: 'ok', severity: 0 };
}

/** Night routine for a day: "always first" + that day's products + "always last", no repeats. */
export function nightIds(data: Pick<SeedData, 'nightAlways' | 'week'>, day: DayKey): string[] {
  const ids = [...data.nightAlways.first, ...data.week[day].products, ...data.nightAlways.last];
  return [...new Set(ids)];
}

export function resolve(ids: string[], products: Product[]): Product[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  return ids.map((id) => byId.get(id)).filter((p): p is Product => !!p);
}

export interface StrongNightWarning {
  day: DayKey;
  next: DayKey;
  message: string;
}

/**
 * Informational week check: a retinoid night directly followed by an acid night
 * or another retinoid night (the week wraps from Saturday to Sunday).
 */
export function backToBackStrongNights(
  data: Pick<SeedData, 'nightAlways' | 'week'>,
  products: Product[],
): StrongNightWarning[] {
  const types = (day: DayKey) =>
    new Set(resolve(nightIds(data, day), products).filter((p) => !p.paused).map((p) => p.type));
  const out: StrongNightWarning[] = [];
  DAY_KEYS.forEach((day, i) => {
    const next = DAY_KEYS[(i + 1) % 7];
    if (!types(day).has('ret')) return;
    const n = types(next);
    if (n.has('ret') || n.has('acid')) {
      const what = n.has('ret') ? 'another retinoid night' : 'an acid night';
      out.push({
        day,
        next,
        message: `Back-to-back strong nights: ${DAY_NAMES[day]}'s retinoid is followed by ${what} on ${DAY_NAMES[next]}.`,
      });
    }
  });
  return out;
}

export const DAY_NAMES: Record<DayKey, string> = {
  sun: 'Sunday',
  mon: 'Monday',
  tue: 'Tuesday',
  wed: 'Wednesday',
  thu: 'Thursday',
  fri: 'Friday',
  sat: 'Saturday',
};

export type ExpiryStatus = { state: 'ok' | 'soon' | 'expired'; expires: Date; daysLeft: number } | null;

/** Expiry from opened date + period after opening. "soon" means within 30 days. */
export function expiryStatus(p: Product, today: Date = new Date()): ExpiryStatus {
  if (!p.openedDate || !p.paoMonths) return null;
  const [y, m, d] = p.openedDate.split('-').map(Number);
  if (!y || !m || !d) return null;
  const expires = new Date(y, m - 1 + p.paoMonths, d);
  // If the day overflowed (e.g. Jan 31 + 1 month), clamp to the last day of the target month.
  if (expires.getDate() !== d) expires.setDate(0);
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const daysLeft = Math.round((expires.getTime() - start.getTime()) / 86_400_000);
  const state = daysLeft < 0 ? 'expired' : daysLeft <= 30 ? 'soon' : 'ok';
  return { state, expires, daysLeft };
}

/** Types that make a night "active" for the irritation suggestion. */
export const IRRITATION_ACTIVE_TYPES = ['ret', 'acid', 'aza'];
