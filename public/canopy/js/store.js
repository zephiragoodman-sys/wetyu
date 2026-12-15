// Canopy data layer: everything lives in this browser's localStorage. No servers, no accounts.
(function (root) {
  'use strict';

  const KEY = 'canopy.v1';

  const HABITS = [
    { id: 'water',    label: 'Water',    unit: 'glasses', color: '#7fb8d6' },
    { id: 'vitamins', label: 'Vitamins', unit: '',        color: '#e6c27a' },
    { id: 'exercise', label: 'Exercise', unit: 'min',     color: '#e39a8a' },
    { id: 'steps',    label: 'Steps',    unit: 'steps',   color: '#8fc27a' },
  ];

  const pad = (n) => String(n).padStart(2, '0');
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const parseDay = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

  function defaults() {
    const now = new Date();
    return {
      settings: { name: '', city: '', units: 'f', samples: true, targets: { water: 8, vitamins: 1, exercise: 30, steps: 10000 } },
      habits: {},   // { 'YYYY-MM-DD': { water: 3, vitamins: 1, exercise: 20, steps: 6500 } }
      events: [],   // { id, title, start: ISO, end: ISO, who }
      goals: [
        { id: 'g1', title: 'New Year', note: 'Jan 1', date: `${now.getFullYear() + 1}-01-01`, created: dayKey(now) },
        { id: 'g2', title: '30 days of 10k steps', note: 'Edit me', date: dayKey(addDays(now, 30)), created: dayKey(now) },
      ],
    };
  }

  function merge(base, saved) {
    if (!saved || typeof saved !== 'object') return base;
    const out = { ...base, ...saved };
    out.settings = { ...base.settings, ...(saved.settings || {}) };
    out.settings.targets = { ...base.settings.targets, ...((saved.settings || {}).targets || {}) };
    return out;
  }

  let state;
  function load() {
    try { state = merge(defaults(), JSON.parse(root.localStorage.getItem(KEY))); }
    catch { state = defaults(); }
    return state;
  }
  function save() { try { root.localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage full or blocked */ } }
  function get() { return state || load(); }
  function replaceAll(obj) { state = merge(defaults(), obj); save(); }

  // ---- Habits ----
  function dayHabits(key = dayKey()) {
    const s = get();
    return s.habits[key] || { water: 0, vitamins: 0, exercise: 0, steps: 0 };
  }
  function setHabit(id, value, key = dayKey()) {
    const s = get();
    const d = { ...dayHabits(key) };
    d[id] = Math.max(0, Math.round(value));
    s.habits[key] = d;
    save();
    return d[id];
  }
  function bumpHabit(id, delta, key = dayKey()) { return setHabit(id, (dayHabits(key)[id] || 0) + delta, key); }

  function target(id) { return get().settings.targets[id] || 1; }
  function progress(id, key = dayKey()) { return Math.min(1, (dayHabits(key)[id] || 0) / target(id)); }
  function met(id, key) { return (dayHabits(key)[id] || 0) >= target(id); }

  // Streak = days in a row the target was met, ending today (or yesterday if today isn't done yet).
  function streak(id, today = new Date()) {
    let d = met(id, dayKey(today)) ? today : addDays(today, -1);
    let n = 0;
    while (met(id, dayKey(d)) && n < 3650) { n++; d = addDays(d, -1); }
    return n;
  }
  function lastDays(id, count = 7, today = new Date()) {
    const out = [];
    for (let i = count - 1; i >= 0; i--) { const d = addDays(today, -i); out.push({ key: dayKey(d), met: met(id, dayKey(d)), p: progress(id, dayKey(d)) }); }
    return out;
  }

  // ---- Events ----
  function sampleEvents(base = new Date()) {
    const at = (h, m, dayOffset = 0) => { const d = addDays(base, dayOffset); d.setHours(h, m, 0, 0); return d.toISOString(); };
    return [
      { id: 's1', title: 'Morning walk', start: at(7, 30), end: at(8, 0), who: '', sample: true },
      { id: 's2', title: 'Lab meeting', start: at(9, 30), end: at(10, 30), who: 'Research team', sample: true },
      { id: 's3', title: 'Coffee with a friend', start: at(12, 0), end: at(13, 0), who: 'Jordan', sample: true },
      { id: 's4', title: 'Focus block', start: at(14, 0), end: at(16, 0), who: '', sample: true },
      { id: 's5', title: 'Yoga', start: at(18, 0), end: at(19, 0), who: '', sample: true },
      { id: 's6', title: 'Weekly planning', start: at(9, 0, 1), end: at(9, 30, 1), who: '', sample: true },
    ];
  }
  function allEvents(now = new Date()) {
    const s = get();
    const list = [...s.events, ...(s.settings.samples ? sampleEvents(now) : [])];
    return list.sort((a, b) => new Date(a.start) - new Date(b.start));
  }
  function addEvent(ev) { const s = get(); s.events.push({ id: 'e' + Date.now(), ...ev }); save(); }
  function clearEvents() { get().events = []; save(); }
  function pruneEvents(now = new Date()) {
    const s = get(); const cut = addDays(now, -2);
    s.events = s.events.filter((e) => new Date(e.end || e.start) > cut); save();
  }

  // ---- Goals ----
  function upsertGoal(g) {
    const s = get();
    const i = s.goals.findIndex((x) => x.id === g.id);
    if (i >= 0) s.goals[i] = { ...s.goals[i], ...g };
    else s.goals.push({ id: 'g' + Date.now(), created: dayKey(), ...g });
    save();
  }
  function deleteGoal(id) { const s = get(); s.goals = s.goals.filter((g) => g.id !== id); save(); }
  function daysLeft(goal, today = new Date()) {
    const t = parseDay(goal.date); const d = parseDay(dayKey(today));
    return Math.round((t - d) / 86400000);
  }
  // Ring fill = share of the time between "created" and the goal date that is still left.
  function ringLeft(goal, today = new Date()) {
    const total = Math.max(1, Math.round((parseDay(goal.date) - parseDay(goal.created || dayKey(today))) / 86400000));
    return Math.max(0, Math.min(1, daysLeft(goal, today) / total));
  }

  // ---- Commands typed or spoken in the bar ----
  const NUM_WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, a: 1, an: 1 };
  function parseCommand(text) {
    const t = String(text || '').toLowerCase().replace(/,(?=\d{3})/g, '').trim();
    if (!t) return null;
    const num = (() => {
      const m = t.match(/(\+|-)?\s*(\d+(?:\.\d+)?)\s*(k)?/);
      if (m) { let n = parseFloat(m[2]) * (m[3] ? 1000 : 1); return { n, sign: m[1] || '' }; }
      const w = t.split(/\s+/).find((x) => NUM_WORDS[x] !== undefined);
      return w ? { n: NUM_WORDS[w], sign: '' } : null;
    })();
    const undo = /\b(undo|remove|minus|less)\b/.test(t) || (num && num.sign === '-');

    if (/\b(brief|summary|how am i doing|status)\b/.test(t)) return { type: 'brief' };
    if (/\b(water|drink|drank|glass|glasses|hydrat)/.test(t)) return { type: 'habit', id: 'water', mode: 'add', value: (undo ? -1 : 1) * (num ? num.n : 1) };
    if (/\b(vitamin|vitamins|supplement|pill|multivitamin)/.test(t)) return { type: 'habit', id: 'vitamins', mode: 'set', value: undo || /\bnot\b/.test(t) ? 0 : 1 };
    if (/\b(steps?|walked|walk)\b/.test(t)) {
      if (!num) return { type: 'habit', id: 'steps', mode: 'add', value: 1000 };
      const rel = num.sign || /\b(more|another|add|plus)\b/.test(t);
      return { type: 'habit', id: 'steps', mode: rel ? 'add' : 'set', value: (undo ? -1 : 1) * num.n };
    }
    if (/\b(exercise|exercised|workout|worked out|work out|run|ran|gym|yoga|swim|bike|cycl|lift)/.test(t)) {
      let n = num ? num.n : 10;
      if (/\b(hour|hours|hr|hrs)\b/.test(t)) n *= 60;
      return { type: 'habit', id: 'exercise', mode: 'add', value: (undo ? -1 : 1) * n };
    }
    return { type: 'unknown' };
  }

  root.Store = {
    HABITS, dayKey, addDays, parseDay, load, save, get, replaceAll,
    dayHabits, setHabit, bumpHabit, target, progress, streak, lastDays,
    allEvents, addEvent, clearEvents, pruneEvents, sampleEvents,
    upsertGoal, deleteGoal, daysLeft, ringLeft, parseCommand,
  };
})(typeof window !== 'undefined' ? window : globalThis);
