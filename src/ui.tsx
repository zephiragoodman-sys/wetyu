import type { ComponentChildren } from 'preact';
import { rules } from './store';
import type { Issue, LevelKey, Product, RoutineResult } from './engine/types';

export function Dot({ type }: { type: string }) {
  return <span class="dot" style={{ background: rules.types[type]?.color ?? '#999' }} aria-hidden="true" />;
}

export function Banner({ level, children }: { level: LevelKey; children: ComponentChildren }) {
  return (
    <div class="verdict" style={{ "--verdict-color": rules.levels[level].color, borderColor: rules.levels[level].color, outlineColor: rules.levels[level].color }} role="status">
      {children}
    </div>
  );
}

export function IssueList({ issues }: { issues: Issue[] }) {
  if (!issues.length) return null;
  return (
    <ul class="issues">
      {issues.map((x, i) => (
        <li key={i} class="issue" style={{ borderColor: rules.levels[x.level].color }}>
          <span class="issue-level" style={{ color: rules.levels[x.level].color }}>
            {rules.levels[x.level].label}
          </span>
          <b>{x.title}</b>
          {x.detail && <span class="small">{x.detail}</span>}
        </li>
      ))}
    </ul>
  );
}

export function RoutineResultView({
  result,
  checked,
  onToggle,
}: {
  result: RoutineResult;
  checked?: Set<string>;
  onToggle?: (id: string) => void;
}) {
  return (
    <div class="result">
      <Banner level={result.verdict.level}>{result.verdict.label}</Banner>
      <IssueList issues={result.issues} />
      <StepList steps={result.steps} checked={checked} onToggle={onToggle} />
      {result.sunscreenReminder && <p class="small muted">{rules.sunscreenReminder}</p>}
    </div>
  );
}

export function StepList({
  steps,
  checked,
  onToggle,
}: {
  steps: Product[];
  checked?: Set<string>;
  onToggle?: (id: string) => void;
}) {
  return (
    <ol class="steps">
      {steps.map((p, i) => {
        const tip = p.note || rules.types[p.type]?.tip;
        const inner = (
          <>
            <span class="step-num" aria-hidden="true">
              {checked?.has(p.id) ? '✓' : <><i>No.</i> {i + 1}</>}
            </span>
            <Dot type={p.type} />
            <span class="step-text">
              <span class="step-name">{p.name}</span>
              {tip && <span class="small muted">{tip}</span>}
            </span>
          </>
        );
        return (
          <li key={p.id} class={checked?.has(p.id) ? 'done' : ''}>
            {onToggle ? (
              <button
                type="button"
                class="step-btn"
                aria-pressed={checked?.has(p.id) ?? false}
                onClick={() => onToggle(p.id)}
              >
                {inner}
              </button>
            ) : (
              <div class="step-btn">{inner}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: ComponentChildren }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div class="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button type="button" key={o.value} aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function ProductChips({
  products,
  selected,
  onToggle,
}: {
  products: Product[];
  selected: Set<string> | string[];
  onToggle: (id: string) => void;
}) {
  const sel = selected instanceof Set ? selected : new Set(selected);
  return (
    <div class="chips">
      {products.map((p) => (
        <button
          type="button"
          key={p.id}
          class="chip"
          aria-pressed={sel.has(p.id)}
          onClick={() => onToggle(p.id)}
        >
          <Dot type={p.type} />
          <span>
            {p.name}
            {p.paused && <span class="tag-paused"> paused</span>}
          </span>
        </button>
      ))}
    </div>
  );
}

export function Sun() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
      <circle cx="12" cy="12" r="4.5" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  );
}

export function Moon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round">
      <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
    </svg>
  );
}

export function Card({ children, class: cls = '' }: { children: ComponentChildren; class?: string }) {
  return <section class={`card ${cls}`}>{children}</section>;
}

export function toggleIn(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

/** A pressed sprig, drawn in ink. Decorative. */
export function Sprig({ class: cls = 'sprig' }: { class?: string }) {
  return (
    <svg class={cls} viewBox="0 0 120 160" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
      <path d="M62 156C58 120 60 80 70 40 74 26 80 14 88 4" />
      <path d="M64 128c-14-2-28-10-36-24 14-2 28 6 36 24z" fill="var(--leaf)" />
      <path d="M64 128c-8-6-16-16-20-24" />
      <path d="M63 104c12-4 26-14 32-28-14 0-28 10-32 28z" fill="var(--leaf-2)" />
      <path d="M63 104c6-8 14-18 22-24" />
      <path d="M66 78c-14-4-24-14-28-28 14 2 26 12 28 28z" fill="var(--leaf)" />
      <path d="M66 78c-8-8-14-18-18-24" />
      <path d="M71 54c10-6 20-18 22-30-12 2-22 14-22 30z" fill="var(--leaf-2)" />
      <path d="M71 54c4-8 10-18 16-24" />
      <circle cx="88" cy="6" r="4" fill="var(--bloom)" />
      <circle cx="80" cy="14" r="3" fill="var(--bloom)" />
    </svg>
  );
}
