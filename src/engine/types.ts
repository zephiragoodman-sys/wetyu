export type TimeOfDay = 'am' | 'pm';
export type LevelKey = 'ok' | 'unk' | 'care' | 'split' | 'night' | 'no';
export type TimeRule = 'any' | 'am-only' | 'pm-only' | 'am-preferred' | 'pm-preferred';

export interface TypeDef {
  name: string;
  color: string;
  order: number;
  active: boolean;
  time: TimeRule;
  timeNote?: string;
  tip?: string;
  unknownWithActives?: boolean;
}

export interface LevelDef {
  label: string;
  color: string;
  severity: number;
}

export interface PairRule {
  a: string;
  b: string;
  level: LevelKey;
  title: string;
  detail: string;
}

export interface Verdict {
  level: LevelKey;
  title: string;
  detail: string;
}

export interface Rules {
  types: Record<string, TypeDef>;
  levels: Record<LevelKey, LevelDef>;
  pairs: PairRule[];
  fallbacks: {
    sameActive: Verdict;
    otherWithActive: Verdict;
    unknownActives: Verdict;
    default: Verdict;
  };
  typeGuessKeywords: [string, string][];
  sunscreenReminder: string;
  disclaimer: string;
}

export interface Product {
  id: string;
  name: string;
  type: string;
  paused: boolean;
  orderOverride?: number;
  note?: string;
  /** ISO date (yyyy-mm-dd) the product was opened. */
  openedDate?: string;
  /** Period after opening, in months (the jar icon, e.g. 12M). */
  paoMonths?: number;
}

export type DayKey = 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat';
export type Theme = 'ret' | 'aza' | 'acid' | 'rest';

export interface DayPlan {
  theme: Theme;
  label: string;
  products: string[];
  note?: string;
}

export interface SeedData {
  products: Product[];
  morning: string[];
  nightAlways: { first: string[]; last: string[] };
  week: Record<DayKey, DayPlan>;
  irritationFallback: string[];
}

export interface Issue {
  level: LevelKey;
  title: string;
  detail: string;
}

export interface RoutineResult {
  verdict: { label: string; level: LevelKey; severity: number };
  issues: Issue[];
  steps: Product[];
  sunscreenReminder: boolean;
}

export type SkinFeel = 'fine' | 'dry' | 'irritated';

export interface LogEntry {
  id: string;
  date: string; // yyyy-mm-dd
  time: TimeOfDay;
  products: string[]; // product names at the time of logging
  feel?: SkinFeel;
  note?: string;
}

export interface AppData extends SeedData {
  version: 1;
  log: LogEntry[];
}
