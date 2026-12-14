import { describe, expect, it } from 'vitest';
import rulesJson from '../data/rules.json';
import seedJson from '../data/products.json';
import {
  backToBackStrongNights,
  createEngine,
  expiryStatus,
  nightIds,
  resolve,
} from './engine';
import type { Product, Rules, SeedData } from './types';

const rules = rulesJson as unknown as Rules;
const seed = seedJson as unknown as SeedData;
const engine = createEngine(rules);
const P = (id: string) => seed.products.find((p) => p.id === id)!;
const names = (ps: Product[]) => ps.map((p) => p.name);

describe('pairVerdict', () => {
  it.each(rules.pairs.map((p) => [p.a, p.b, p.level]))(
    '%s + %s returns %s in both orders',
    (a, b, level) => {
      expect(engine.pairVerdict(a, b).level).toBe(level);
      expect(engine.pairVerdict(b, a).level).toBe(level);
    },
  );

  it.each([
    ['aza', 'pep'],
    ['pep', 'ret'],
    ['bpo', 'pep'],
  ])('%s + %s has no rule, so returns unk ("I don\'t know")', (a, b) => {
    expect(engine.pairVerdict(a, b).level).toBe('unk');
    expect(engine.pairVerdict(b, a).level).toBe('unk');
  });

  it('same active twice with no explicit rule → sameActive', () => {
    expect(engine.pairVerdict('nia', 'nia')).toEqual(rules.fallbacks.sameActive);
  });

  it('Other + active → otherWithActive', () => {
    expect(engine.pairVerdict('oth', 'ret')).toEqual(rules.fallbacks.otherWithActive);
    expect(engine.pairVerdict('vitc', 'oth')).toEqual(rules.fallbacks.otherWithActive);
  });

  it('non-actives → default', () => {
    expect(engine.pairVerdict('cln', 'bar')).toEqual(rules.fallbacks.default);
    expect(engine.pairVerdict('oth', 'hyd')).toEqual(rules.fallbacks.default);
  });

  it('every pair of active types without a rule is unk, never a guess', () => {
    const actives = Object.keys(rules.types).filter((t) => rules.types[t].active);
    const explicit = new Set(rules.pairs.map((p) => [p.a, p.b].sort().join('|')));
    for (const a of actives) {
      for (const b of actives) {
        if (a === b || explicit.has([a, b].sort().join('|'))) continue;
        expect(engine.pairVerdict(a, b).level, `${a}+${b}`).toBe('unk');
      }
    }
  });
});

describe('timeIssues', () => {
  it('tretinoin in the morning → split', () => {
    const issues = engine.timeIssues(P('p7'), 'am');
    expect(issues).toHaveLength(1);
    expect(issues[0].level).toBe('split');
  });

  it('azelaic acid in the morning → no issue', () => {
    expect(engine.timeIssues(P('p8'), 'am')).toEqual([]);
  });

  it('sunscreen at night → split; vitamin C at night → care; acid in the morning → care', () => {
    expect(engine.timeIssues(P('p6'), 'pm')[0].level).toBe('split');
    expect(engine.timeIssues(P('p2'), 'pm')[0].level).toBe('care');
    expect(engine.timeIssues(P('p10'), 'am')[0].level).toBe('care');
  });
});

describe('buildRoutine', () => {
  it('Monday night (cleanser, tretinoin, Illiyoon gel) → Good to go, in that order', () => {
    const r = engine.buildRoutine(resolve(nightIds(seed, 'mon'), seed.products), 'pm');
    expect(r.verdict.label).toBe('Good to go');
    expect(r.issues).toEqual([]);
    expect(names(r.steps)).toEqual([
      'COSRX low pH cleanser',
      'Tretinoin 0.025%',
      'Illiyoon Ceramide Ato Soothing Gel',
    ]);
    expect(r.sunscreenReminder).toBe(true);
  });

  it('tretinoin + Some By Mi toner → Split these up', () => {
    const r = engine.buildRoutine([P('p7'), P('p10')], 'pm');
    expect(r.verdict.label).toBe('Split these up');
    expect(r.issues[0].level).toBe('night');
  });

  it('morning routine → Good to go, eye cream after serum, sunscreen last', () => {
    // Pass them shuffled to prove the engine does the ordering.
    const shuffled = resolve(['p6', 'p4', 'p1', 'p5', 'p3', 'p2'], seed.products);
    const r = engine.buildRoutine(shuffled, 'am');
    expect(r.verdict.label).toBe('Good to go');
    expect(names(r.steps)).toEqual([
      'COSRX low pH cleanser',
      "Trader Joe's vitamin C serum",
      "Trader Joe's hyaluronic serum",
      "Trader Joe's eye cream",
      'Illiyoon Ceramide Ato Soothing Gel',
      'Round Lab Birch Juice sunscreen SPF 50+',
    ]);
    expect(r.sunscreenReminder).toBe(false);
  });

  it('skips sunscreen pair checks except retinoid + sunscreen', () => {
    const vitcSpf = engine.buildRoutine([P('p2'), P('p6')], 'am');
    expect(vitcSpf.issues).toEqual([]);
    const retSpf = engine.buildRoutine([P('p7'), P('p6')], 'pm');
    expect(retSpf.issues.some((i) => i.title.includes('Tretinoin 0.025% + Round Lab'))).toBe(true);
  });

  it('a paused product adds a care issue', () => {
    const r = engine.buildRoutine([P('p13')], 'pm');
    expect(r.verdict.label).toBe('Works, with care');
  });

  it('issues are sorted by severity, highest first', () => {
    const r = engine.buildRoutine([P('p7'), P('p13'), P('p2')], 'am');
    const sev = r.issues.map((i) => rules.levels[i.level].severity);
    expect(sev).toEqual([...sev].sort((a, b) => b - a));
    expect(sev[0]).toBe(4); // two retinoids: don't combine
  });

  it('an unknown pair gives Partly unknown', () => {
    const pep: Product = { id: 'x', name: 'Copper peptide serum', type: 'pep', paused: false };
    const r = engine.buildRoutine([P('p8'), pep], 'pm');
    expect(r.verdict.label).toBe('Partly unknown');
  });
});

describe('guessType', () => {
  it.each([
    ["Paula's Choice 2% BHA", 'acid'],
    ['Differin gel', 'ret'],
    ['CeraVe hydrating cleanser', 'cln'],
    ['Mystery potion', 'oth'],
  ])('%s → %s', (name, type) => {
    expect(engine.guessType(name)).toBe(type);
  });
});

describe('week check', () => {
  it('flags Friday tretinoin followed by Saturday acid in the seed plan', () => {
    const w = backToBackStrongNights(seed, seed.products);
    expect(w.map((x) => `${x.day}>${x.next}`)).toEqual(['fri>sat']);
  });
});

describe('expiryStatus', () => {
  const today = new Date(2026, 11, 14);
  it('soon, expired, ok and missing', () => {
    const base: Product = { id: 'e', name: 'e', type: 'bar', paused: false, paoMonths: 12 };
    expect(expiryStatus({ ...base, openedDate: '2026-01-01' }, today)?.state).toBe('soon');
    expect(expiryStatus({ ...base, openedDate: '2025-06-01' }, today)?.state).toBe('expired');
    expect(expiryStatus({ ...base, openedDate: '2026-11-01' }, today)?.state).toBe('ok');
    expect(expiryStatus({ ...base }, today)).toBeNull();
  });
});
