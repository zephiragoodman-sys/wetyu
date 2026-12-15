// Canopy: wires the screen together.
(function () {
  'use strict';
  const S = window.Store;
  S.load();
  { const st = S.get().settings; if (st.layoutV !== 2) { st.cards.goals = false; st.layoutV = 2; S.save(); } } // Goals card off by request
  S.pruneEvents();

  const $ = (sel) => document.querySelector(sel);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtTime = (d) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const shortTime = (d) => fmtTime(d).replace(/\s?[AP]M$/i, '');

  // ---------- Toast ----------
  let toastTimer;
  function toast(msg, ms = 2600) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms);
  }

  // ---------- Header: greeting, clock, weather ----------
  function greetingWord(h) { return h < 5 ? 'Still up' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; }
  function renderClock() {
    const now = new Date();
    const name = S.get().settings.name.trim();
    $('#greeting').textContent = `${greetingWord(now.getHours())}${name ? ', ' + name : ''}.`;
    const parts = fmtTime(now).split(' ');
    $('#clock').textContent = parts[0];
    $('#ampm').textContent = parts[1] || '';
    const dateStr = now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
    $('#today-line').textContent = [dateStr, weatherText.today].filter(Boolean).join(' · ');
    $('#tomorrow-line').textContent = weatherText.tomorrow || '';
  }

  const WMO = { 0: 'clear', 1: 'mostly clear', 2: 'partly cloudy', 3: 'cloudy', 45: 'fog', 48: 'fog', 51: 'drizzle', 53: 'drizzle', 55: 'drizzle', 56: 'freezing drizzle', 57: 'freezing drizzle', 61: 'light rain', 63: 'rain', 65: 'heavy rain', 66: 'freezing rain', 67: 'freezing rain', 71: 'light snow', 73: 'snow', 75: 'heavy snow', 77: 'snow grains', 80: 'showers', 81: 'showers', 82: 'heavy showers', 85: 'snow showers', 86: 'snow showers', 95: 'thunderstorms', 96: 'thunderstorms', 99: 'thunderstorms' };
  const weatherText = { today: '', tomorrow: '' };

  async function coords() {
    const city = S.get().settings.city.trim();
    if (city) {
      const r = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&name=' + encodeURIComponent(city));
      const j = await r.json();
      if (j.results && j.results[0]) return { lat: j.results[0].latitude, lon: j.results[0].longitude, name: j.results[0].name };
      throw new Error('city not found');
    }
    const cached = JSON.parse(localStorage.getItem('canopy.geo') || 'null');
    if (cached) return cached;
    return new Promise((res, rej) => {
      if (!navigator.geolocation) return rej(new Error('no geolocation'));
      navigator.geolocation.getCurrentPosition((p) => {
        const c = { lat: +p.coords.latitude.toFixed(2), lon: +p.coords.longitude.toFixed(2), name: '' };
        localStorage.setItem('canopy.geo', JSON.stringify(c)); res(c);
      }, rej, { timeout: 10000, maximumAge: 6 * 3600 * 1000 });
    });
  }

  async function loadWeather() {
    try {
      const c = await coords();
      const unit = S.get().settings.units === 'c' ? 'celsius' : 'fahrenheit';
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lon}&current=temperature_2m,weather_code&hourly=precipitation_probability,weather_code&daily=weather_code,temperature_2m_max,precipitation_probability_max&temperature_unit=${unit}&timezone=auto&forecast_days=2`;
      const w = await (await fetch(url)).json();
      const temp = Math.round(w.current.temperature_2m);
      let rainNote = '';
      const nowISO = w.current.time;
      const today = nowISO.slice(0, 10);
      for (let i = 0; i < w.hourly.time.length; i++) {
        const t = w.hourly.time[i];
        if (t.slice(0, 10) !== today || t < nowISO.slice(0, 13)) continue;
        if (w.hourly.precipitation_probability[i] >= 50) {
          const code = w.hourly.weather_code[i]; const snow = code >= 71 && code <= 86 && code !== 80 && code !== 81 && code !== 82;
          const hh = new Date(t); rainNote = `${snow ? 'snow' : 'rain'} likely at ${hh.toLocaleTimeString([], { hour: 'numeric' })}`; break;
        }
      }
      weatherText.today = [`${temp}° ${WMO[w.current.weather_code] || ''}`.trim(), rainNote].filter(Boolean).join(' · ');
      const hi = Math.round(w.daily.temperature_2m_max[1]);
      const pp = w.daily.precipitation_probability_max[1];
      weatherText.tomorrow = `Tomorrow: high ${hi}°, ${WMO[w.daily.weather_code[1]] || ''}${pp >= 40 ? ` · ${pp}% chance of rain` : ''}`;
      $('#place').textContent = c.name || '';
    } catch (e) {
      weatherText.today = '';
      weatherText.tomorrow = S.get().settings.city ? 'Weather: couldn’t find that city. Check Settings.' : 'Weather: allow location, or set a city in Settings.';
    }
    renderClock();
  }

  // ---------- Calendar ----------
  function renderCalendar() {
    const now = new Date();
    const events = S.allEvents(now);
    const todayKey = S.dayKey(now);
    const todays = events.filter((e) => S.dayKey(new Date(e.start)) === todayKey);
    const upcoming = events.filter((e) => new Date(e.end || e.start) > now);
    const current = upcoming.find((e) => new Date(e.start) <= now);
    const next = upcoming.find((e) => new Date(e.start) > now);
    const box = $('#next-up');
    let featured = null;

    if (!next && !current) {
      box.innerHTML = `<div class="countdown"><span class="big">Clear</span></div><div class="nu-title">Nothing else on the calendar</div><div class="nu-sub">Enjoy the open time.</div>`;
    } else {
      const ev = current && (!next || new Date(next.start) - now > 15 * 60000) ? current : next;
      featured = ev;
      const st = new Date(ev.start);
      const mins = Math.round((st - now) / 60000);
      let big, small;
      if (st <= now) { big = 'Now'; small = ''; }
      else if (mins < 60) { big = String(mins); small = 'min'; }
      else if (S.dayKey(st) === todayKey) { const h = Math.floor(mins / 60), m = mins % 60; big = `${h}h`; small = m ? `${m}m` : ''; }
      else { big = st.toLocaleDateString([], { weekday: 'short' }); small = ''; }
      box.innerHTML = `<div class="countdown"><span class="big">${esc(big)}</span><span class="small">${esc(small)}</span></div>
        <div class="nu-title"><button class="nu-edit" data-id="${esc(ev.id)}" title="Edit">${esc(ev.title)}</button><button class="x" data-id="${esc(ev.id)}" title="Remove" aria-label="Remove ${esc(ev.title)}">×</button></div>
        <div class="nu-sub">${esc(fmtTime(st))}${ev.who ? ' · with ' + esc(ev.who) : ''}</div>`;
    }

    // Day timeline 7 AM–9 PM
    const dayStart = new Date(now); dayStart.setHours(7, 0, 0, 0);
    const dayEnd = new Date(now); dayEnd.setHours(21, 0, 0, 0);
    const span = dayEnd - dayStart;
    const pct = (d) => Math.max(0, Math.min(100, ((d - dayStart) / span) * 100));
    let html = '';
    for (const e of todays) {
      const s = new Date(e.start), en = new Date(e.end || +s + 30 * 60000);
      if (en <= dayStart || s >= dayEnd) continue;
      const past = en < now;
      html += `<span class="tl-block ${past ? 'past' : ''}" style="left:${pct(s)}%;width:${Math.max(1.2, pct(en) - pct(s))}%" title="${esc(e.title)}"></span>`;
    }
    if (now >= dayStart && now <= dayEnd) html += `<span class="tl-now" style="left:${pct(now)}%"></span>`;
    $('#timeline').innerHTML = html;
    $('#meeting-count').textContent = `${todays.length} ${todays.length === 1 ? 'event' : 'events'} today`;

    // Biggest free gap from now until 9 PM
    let cursor = new Date(Math.max(+now, +dayStart)), best = null;
    for (const e of todays) {
      const s = new Date(e.start), en = new Date(e.end || +s + 30 * 60000);
      if (en <= cursor) continue;
      if (s > cursor && (!best || s - cursor > best[1] - best[0])) best = [new Date(cursor), s];
      if (en > cursor) cursor = en;
    }
    if (cursor < dayEnd && (!best || dayEnd - cursor > best[1] - best[0])) best = [new Date(cursor), dayEnd];
    $('#free-slot').textContent = best && best[1] - best[0] >= 30 * 60000 ? `Free ${shortTime(best[0])} to ${shortTime(best[1])}` : '';

    // List of the rest
    const shown = upcoming.filter((e) => e !== featured && !(e === current && new Date(e.end) - now < 5 * 60000)).slice(0, 4);
    $('#event-list').innerHTML = shown.map((e) => {
      const s = new Date(e.start);
      const day = S.dayKey(s) === todayKey ? '' : s.toLocaleDateString([], { weekday: 'short' }) + ' ';
      return `<li data-id="${esc(e.id)}"><button class="ev" title="Edit"><span class="t">${esc(day + shortTime(s))}</span><span class="ev-t">${esc(e.title)}${e.who ? ' · ' + esc(e.who) : ''}</span></button><button class="x" title="Remove" aria-label="Remove ${esc(e.title)}">×</button></li>`;
    }).join('') || '<li class="muted">Nothing else coming up.</li>';
    $('#cal-sample-note').style.display = S.get().settings.samples ? '' : 'none';
  }

  // ---------- Inbox (sample until Gmail is connected) ----------
  function renderInbox() {
    const items = [
      { who: 'Sample sender', init: 'SS', text: 'This is example mail. Gmail isn’t connected yet.' },
      { who: 'Library', init: 'LB', text: 'Your hold is ready for pickup' },
      { who: 'Dr. Lee’s office', init: 'DL', text: 'Confirm your appointment for Thursday' },
    ];
    $('#inbox-count').textContent = items.length;
    $('#inbox-list').innerHTML = items.map((m) => `<li><span class="avatar">${esc(m.init)}</span><div><div class="who">${esc(m.who)}</div><div class="sub">${esc(m.text)}</div></div></li>`).join('');
  }

  // ---------- Habits ----------
  const ICONS = {
    water: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
    vitamins: '<rect x="4" y="9" width="16" height="7" rx="3.5" transform="rotate(-35 12 12.5)"/><path d="M10 8.5l4 7"/>',
    exercise: '<path d="M5 9v6M19 9v6M2.5 10.5v3M21.5 10.5v3M5 12h14"/>',
    steps: '<path d="M8 3c2 0 3 2 3 5s-1 5-3 5-3-2-3-5 1-5 3-5zM8 15c1.5 0 2 1 2 2.5S9 20 8 20s-2-1-2-2.5.5-2.5 2-2.5zM16 7c2 0 3 2 3 5s-1 5-3 5-3-2-3-5 1-5 3-5zM16 19c1.5 0 2 .5 2 1.5"/>',
  };
  function ring(p, color, size = 46) {
    const r = size / 2 - 4, c = 2 * Math.PI * r;
    return `<svg class="ring" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="ring-bg"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="${color}" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}" transform="rotate(-90 ${size / 2} ${size / 2})" class="ring-fg"/></svg>`;
  }
  function renderHabits() {
    const d = S.dayHabits();
    const t = S.get().settings.targets;
    $('#habits').innerHTML = S.HABITS.map((h) => {
      const v = d[h.id] || 0, p = S.progress(h.id);
      let value, controls, sub;
      if (h.id === 'vitamins') {
        value = v ? 'Taken' : 'Not yet'; sub = 'once a day';
        controls = `<button class="hb wide ${v ? 'done' : ''}" data-h="vitamins" data-act="toggle">${v ? '✓ Taken today' : 'Mark taken'}</button>`;
      } else if (h.id === 'steps') {
        value = v.toLocaleString(); sub = `of ${t.steps % 1000 === 0 ? t.steps / 1000 + 'k' : t.steps.toLocaleString()} steps`;
        controls = `<button class="hb" data-h="steps" data-act="-1000" aria-label="Minus 1000 steps">−</button><input class="steps-in" type="number" min="0" step="100" value="${v}" aria-label="Steps today"><button class="hb" data-h="steps" data-act="+1000" aria-label="Plus 1000 steps">+</button>`;
      } else {
        const step = h.id === 'water' ? 1 : 5;
        value = String(v); sub = `of ${t[h.id]} ${h.unit}`;
        controls = `<button class="hb" data-h="${h.id}" data-act="-${step}" aria-label="Less">−</button><button class="hb" data-h="${h.id}" data-act="+${step}" aria-label="More">+${h.id === 'water' ? '' : step}</button>`;
      }
      return `<div class="habit ${p >= 1 ? 'complete' : ''}" style="--c:${h.color}">
        <div class="habit-top">
          <div class="habit-ring">${ring(p, h.color)}<svg class="habit-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="${h.color}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICONS[h.id]}</svg></div>
          <div><div class="habit-name">${h.label}</div><div class="habit-val">${value}</div><div class="habit-sub">${sub}</div></div>
        </div>
        <div class="habit-controls">${controls}</div>
      </div>`;
    }).join('');
    renderStreaks();
    $('#mini-rings').innerHTML = S.HABITS.map((h) => ring(S.progress(h.id), h.color, 18)).join('');
    if (sphere) sphere.setLevels(Object.fromEntries(S.HABITS.map((h) => [h.id, S.progress(h.id)])));
  }
  function renderStreaks() {
    $('#streaks').innerHTML = S.HABITS.map((h) => {
      const cur = S.streak(h.id), best = Math.max(cur, S.bestStreak(h.id));
      const days = S.lastDays(h.id, 14).map((x) => `<i class="${x.met ? 'on' : x.p > 0 ? 'part' : ''}" title="${x.key}"></i>`).join('');
      return `<div class="streak-cell" style="--c:${h.color}">
        <div class="streak-num"><b>${cur}</b><span>day${cur === 1 ? '' : 's'} in a row</span></div>
        <div class="streak-days">${days}</div>
        <div class="streak-best">${h.label} · best ${best}</div></div>`;
    }).join('');
  }
  function applyHabit(id, mode, value, quiet) {
    const before = S.progress(id);
    if (mode === 'set') S.setHabit(id, value); else S.bumpHabit(id, value);
    renderHabits();
    if (S.progress(id) > before && sphere) sphere.burst(id);
    if (!quiet && S.progress(id) >= 1 && before < 1) toast(`${S.HABITS.find((h) => h.id === id).label} goal reached for today. Lovely.`);
  }
  $('#habits').addEventListener('click', (e) => {
    const b = e.target.closest('.hb'); if (!b) return;
    const id = b.dataset.h, act = b.dataset.act;
    if (act === 'toggle') applyHabit(id, 'set', S.dayHabits()[id] ? 0 : 1);
    else applyHabit(id, 'add', Number(act));
  });
  $('#habits').addEventListener('change', (e) => {
    if (e.target.classList.contains('steps-in')) applyHabit('steps', 'set', Number(e.target.value) || 0);
  });

  // ---------- Goals ----------
  function renderGoals() {
    const goals = [...S.get().goals].sort((a, b) => S.daysLeft(a) - S.daysLeft(b));
    $('#goals').innerHTML = goals.map((g) => {
      const n = S.daysLeft(g), p = S.ringLeft(g);
      const size = 96, r = 40, c = 2 * Math.PI * r;
      const label = n > 1 ? 'days' : n === 1 ? 'day' : n === 0 ? 'today' : 'days ago';
      const by = S.parseDay(g.date).toLocaleDateString([], { month: 'short', day: 'numeric', year: S.parseDay(g.date).getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined });
      return `<button class="goal" data-id="${esc(g.id)}" title="Edit goal">
        <span class="goal-ring"><svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}"><circle cx="48" cy="48" r="${r}" class="ring-bg"/><circle cx="48" cy="48" r="${r}" class="ring-fg gold" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}" transform="rotate(-90 48 48)"/></svg>
        <span class="goal-num">${n === 0 ? '★' : Math.abs(n)}<small>${label}</small></span></span>
        <span class="goal-title">${esc(g.title)}</span><span class="goal-by">${esc(g.note || 'By ' + by)}</span></button>`;
    }).join('') || '<p class="muted">Add a goal to start a countdown.</p>';
  }
  let editingGoal = null;
  function openGoal(g) {
    editingGoal = g ? g.id : null;
    const f = $('#form-goal').elements;
    f.title.value = g ? g.title : ''; f.date.value = g ? g.date : S.dayKey(S.addDays(new Date(), 30)); f.note.value = g ? g.note || '' : '';
    $('#goal-dlg-title').textContent = g ? 'Edit goal' : 'Add goal';
    $('#goal-delete').style.display = g ? '' : 'none';
    $('#dlg-goal').showModal();
  }
  $('#add-goal').addEventListener('click', () => openGoal(null));
  $('#goals').addEventListener('click', (e) => { const b = e.target.closest('.goal'); if (b) openGoal(S.get().goals.find((g) => g.id === b.dataset.id)); });
  $('#dlg-goal').addEventListener('close', () => {
    const v = $('#dlg-goal').returnValue, f = $('#form-goal').elements;
    if (v === 'ok') S.upsertGoal({ ...(editingGoal ? { id: editingGoal } : {}), title: f.title.value.trim(), date: f.date.value, note: f.note.value.trim() });
    if (v === 'delete' && editingGoal) S.deleteGoal(editingGoal);
    renderGoals();
  });

  // ---------- Events dialog ----------
  let editingEvent = null;
  function openEvent(ev) {
    editingEvent = ev || null;
    $('#form-event').reset(); const f = $('#form-event').elements;
    const two = (n) => String(n).padStart(2, '0');
    const hm = (d) => `${two(d.getHours())}:${two(d.getMinutes())}`;
    if (ev) {
      const st = new Date(ev.start), en = new Date(ev.end || +st + 3600000);
      f.title.value = ev.title; f.date.value = S.dayKey(st); f.start.value = hm(st); f.end.value = hm(en); f.who.value = ev.who || '';
    } else {
      const n = new Date(); n.setMinutes(0, 0, 0); n.setHours(n.getHours() + 1);
      f.date.value = S.dayKey(n); f.start.value = `${two(n.getHours())}:00`;
    }
    $('#event-dlg-title').textContent = ev ? 'Edit event' : 'Add event';
    $('#event-delete').style.display = ev ? '' : 'none';
    $('#dlg-event').showModal();
  }
  const findEvent = (id) => S.allEvents().find((e) => e.id === id);
  $('#add-event').addEventListener('click', () => openEvent(null));
  $('#calendar-card').addEventListener('click', (e) => {
    const x = e.target.closest('.x'); const ed = e.target.closest('.ev, .nu-edit');
    const id = (x || ed) && ((x || ed).dataset.id || (x || ed).closest('li')?.dataset.id);
    if (!id) return;
    const ev = findEvent(id); if (!ev) return;
    if (x) { S.removeEvent(id); renderCalendar(); toast(`Removed “${ev.title}”.`); }
    else openEvent(ev);
  });
  $('#dlg-event').addEventListener('close', () => {
    const v = $('#dlg-event').returnValue;
    if (v === 'delete' && editingEvent) { S.removeEvent(editingEvent.id); renderCalendar(); return; }
    if (v !== 'ok') return;
    const f = $('#form-event').elements;
    const start = new Date(`${f.date.value}T${f.start.value}`);
    const end = f.end.value ? new Date(`${f.date.value}T${f.end.value}`) : new Date(+start + 60 * 60000);
    const data = { title: f.title.value.trim(), start: start.toISOString(), end: (end > start ? end : new Date(+start + 30 * 60000)).toISOString(), who: f.who.value.trim() };
    if (editingEvent && !editingEvent.sample) S.updateEvent(editingEvent.id, data);
    else { if (editingEvent) S.removeEvent(editingEvent.id); S.addEvent(data); }
    renderCalendar(); toast(editingEvent ? 'Event updated.' : 'Event added.');
  });

  // ---------- Favorite places ----------
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const t12 = (hm) => { const [h, m] = hm.split(':').map(Number); const d = new Date(); d.setHours(h, m, 0, 0); return d.toLocaleTimeString([], { hour: 'numeric', minute: m ? '2-digit' : undefined }); };
  function renderPlaces() {
    const list = S.get().places;
    $('#places').innerHTML = list.map((p) => {
      const st = S.placeStatus(p);
      const text = {
        open: `Open now · until ${st.closes && t12(st.closes)}`,
        later: `Opens ${st.opens && t12(st.opens)} today`,
        'closed-now': 'Closed for today',
        'closed-today': 'Closed today',
        unknown: 'Hours not set',
      }[st.state];
      const cls = { open: 'open', later: 'later', 'closed-now': 'closed', 'closed-today': 'closed', unknown: 'unknown' }[st.state];
      const maps = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(p.where || p.name);
      return `<li><span class="dot ${cls}"></span><button class="place-name" data-id="${esc(p.id)}" title="Edit hours">${esc(p.name)}</button>
        <span class="place-status ${cls}">${esc(text)}</span><a class="maps" href="${maps}" target="_blank" rel="noopener" title="Check on Google Maps">Maps</a></li>`;
    }).join('') || '<li class="muted">Add a place to see if it’s open.</li>';
  }
  let editingPlace = null;
  function openPlace(p) {
    editingPlace = p ? p.id : null;
    const f = $('#form-place').elements;
    f.pname.value = p ? p.name : ''; f.where.value = p ? p.where || '' : '';
    const h = (p && p.hours) || {};
    $('#hours-rows').innerHTML = DAYS.map((d, i) => {
      const v = h[i];
      return `<div class="hrow" data-d="${i}"><span class="dname">${d.slice(0, 3)}</span>
        <input type="time" class="ho" value="${Array.isArray(v) ? v[0] : ''}" aria-label="${d} opens">
        <span class="muted">to</span>
        <input type="time" class="hc" value="${Array.isArray(v) ? v[1] : ''}" aria-label="${d} closes">
        <label class="check small"><input type="checkbox" class="hx" ${v === 'closed' ? 'checked' : ''}> Closed</label></div>`;
    }).join('') + '<button type="button" class="link-btn" id="copy-mon">Copy Monday to every day</button>';
    $('#place-dlg-title').textContent = p ? p.name : 'Add place';
    $('#place-delete').style.display = p ? '' : 'none';
    $('#dlg-place').showModal();
  }
  $('#hours-rows').addEventListener('click', (e) => {
    if (e.target.id !== 'copy-mon') return;
    const rows = [...document.querySelectorAll('.hrow')]; const m = rows[1];
    rows.forEach((r) => { r.querySelector('.ho').value = m.querySelector('.ho').value; r.querySelector('.hc').value = m.querySelector('.hc').value; r.querySelector('.hx').checked = m.querySelector('.hx').checked; });
  });
  $('#add-place').addEventListener('click', () => openPlace(null));
  $('#places').addEventListener('click', (e) => { const b = e.target.closest('.place-name'); if (b) openPlace(S.get().places.find((p) => p.id === b.dataset.id)); });
  $('#dlg-place').addEventListener('close', () => {
    const v = $('#dlg-place').returnValue;
    if (v === 'delete' && editingPlace) S.deletePlace(editingPlace);
    if (v === 'ok') {
      const f = $('#form-place').elements; const hours = {};
      document.querySelectorAll('.hrow').forEach((r) => {
        const d = r.dataset.d, o = r.querySelector('.ho').value, c = r.querySelector('.hc').value;
        if (r.querySelector('.hx').checked) hours[d] = 'closed'; else if (o && c) hours[d] = [o, c];
      });
      S.upsertPlace({ ...(editingPlace ? { id: editingPlace } : {}), name: f.pname.value.trim(), where: f.where.value.trim(), hours });
    }
    renderPlaces();
  });

  // ---------- Cards on/off ----------
  function applyCards() {
    const c = S.get().settings.cards;
    $('#places-card').hidden = !c.places; $('#inbox-card').hidden = !c.inbox; $('#news-card').hidden = !c.news; $('#goals-card').hidden = !c.goals;
  }

  // ---------- Settings ----------
  $('#open-settings').addEventListener('click', () => {
    const s = S.get().settings, f = $('#form-settings').elements;
    f.name.value = s.name; f.city.value = s.city; f.units.value = s.units; f.samples.checked = s.samples;
    f.c_places.checked = s.cards.places; f.c_inbox.checked = s.cards.inbox; f.c_news.checked = s.cards.news; f.c_goals.checked = s.cards.goals;
    f.t_water.value = s.targets.water; f.t_exercise.value = s.targets.exercise; f.t_steps.value = s.targets.steps;
    $('#dlg-settings').showModal();
  });
  $('#dlg-settings').addEventListener('close', () => {
    if ($('#dlg-settings').returnValue !== 'ok') return;
    const f = $('#form-settings').elements, s = S.get().settings;
    const cityChanged = s.city !== f.city.value.trim() || s.units !== f.units.value;
    s.name = f.name.value.trim(); s.city = f.city.value.trim(); s.units = f.units.value; s.samples = f.samples.checked;
    s.cards = { places: f.c_places.checked, inbox: f.c_inbox.checked, news: f.c_news.checked, goals: f.c_goals.checked };
    s.targets.water = Math.max(1, +f.t_water.value || 8); s.targets.exercise = Math.max(5, +f.t_exercise.value || 30); s.targets.steps = Math.max(1000, +f.t_steps.value || 10000);
    S.save(); renderAll();
    if (cityChanged) loadWeather();
  });
  $('#export-data').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(S.get(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `canopy-backup-${S.dayKey()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });
  $('#import-data').addEventListener('change', async (e) => {
    const file = e.target.files[0]; if (!file) return;
    try { const data = JSON.parse(await file.text()); if (!data || typeof data !== 'object' || !data.settings) throw 0; S.replaceAll(data); $('#dlg-settings').close(); renderAll(); toast('Backup restored.'); }
    catch { toast('That file isn’t a Canopy backup.'); }
    e.target.value = '';
  });
  $('#restore-samples').addEventListener('click', () => { S.get().settings.hiddenSamples = []; S.save(); renderCalendar(); toast('Sample events are back.'); });
  $('#clear-events').addEventListener('click', () => { S.clearEvents(); renderCalendar(); toast('Your events were deleted.'); });

  // ---------- News ----------
  let newsItems = [], newsTab = 'npr';
  function ago(d) {
    const m = Math.round((Date.now() - new Date(d)) / 60000);
    if (!isFinite(m)) return '';
    if (m < 60) return `${Math.max(1, m)} min ago`;
    if (m < 60 * 24) return `${Math.round(m / 60)} h ago`;
    return new Date(d).toLocaleDateString([], { month: 'short', day: 'numeric' });
  }
  function renderNews() {
    const list = newsTab === 'all' ? newsItems : newsItems.filter((x) => x.src === newsTab);
    $('#news-list').innerHTML = list.slice(0, 12).map((x) => `<li class="${x.src}"><div class="kicker">${esc(x.label)}</div>
      <a href="${esc(x.link)}" target="_blank" rel="noopener">${esc(x.title)}</a><div class="when">${esc(ago(x.date))}</div></li>`).join('')
      || `<li class="muted">No stories could be loaded right now. <a href="${newsTab === 'nyt' ? 'https://www.nytimes.com/section/science' : 'https://www.npr.org/sections/science/'}" target="_blank" rel="noopener">Open ${newsTab === 'nyt' ? 'NYT Science' : 'NPR Science'}</a></li>`;
  }
  async function loadNews(force) {
    $('#news-status').textContent = 'Updating…';
    const r = await window.News.load(force);
    newsItems = r.items;
    renderNews();
    $('#news-status').textContent = r.failed ? 'Couldn’t reach the news feeds.' : `Updated ${new Date(r.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}${r.stale ? ' (offline copy)' : ''}`;
  }
  document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x === b));
    newsTab = b.dataset.src; renderNews();
  }));
  $('#news-refresh').addEventListener('click', () => loadNews(true));

  // ---------- Command bar + voice ----------
  function brief() {
    const d = S.dayHabits(), t = S.get().settings.targets;
    const left = [];
    if (d.water < t.water) left.push(`${t.water - d.water} more glasses of water`);
    if (!d.vitamins) left.push('your vitamins');
    if (d.exercise < t.exercise) left.push(`${t.exercise - d.exercise} min of exercise`);
    if (d.steps < t.steps) left.push(`${(t.steps - d.steps).toLocaleString()} steps`);
    const next = S.allEvents().find((e) => new Date(e.start) > new Date());
    const parts = [left.length ? `Still to go: ${left.join(', ')}.` : 'Every habit is done for today.'];
    if (next) parts.push(`Next: ${next.title} at ${fmtTime(new Date(next.start))}.`);
    return parts.join(' ');
  }
  function runCommand(text) {
    const c = S.parseCommand(text);
    if (!c) return;
    if (c.type === 'brief') { toast(brief(), 7000); speak(brief()); return; }
    if (c.type === 'habit') {
      applyHabit(c.id, c.mode, c.value, true);
      const v = S.dayHabits()[c.id];
      const msg = { water: `Water: ${v} of ${S.target('water')} glasses.`, vitamins: v ? 'Vitamins marked as taken.' : 'Vitamins unmarked.', exercise: `Exercise: ${v} of ${S.target('exercise')} min.`, steps: `Steps: ${v.toLocaleString()} of ${S.target('steps').toLocaleString()}.` }[c.id];
      toast(msg); return;
    }
    toast('I didn’t understand that. Try “water”, “steps 6500”, “exercise 20”, “vitamins” or “brief me”.', 5000);
  }
  $('#talk').addEventListener('submit', (e) => { e.preventDefault(); const i = $('#talk-input'); runCommand(i.value); i.value = ''; });
  $('#open-habits').addEventListener('click', () => $('#dlg-habits').showModal());

  function speak(text) {
    if (!listeningUsed || !window.speechSynthesis) return;
    const u = new SpeechSynthesisUtterance(text); u.rate = 1.02; speechSynthesis.cancel(); speechSynthesis.speak(u);
  }
  let listeningUsed = false;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { $('#mic').classList.add('off'); $('#mic').title = 'Voice isn’t available in this browser. Type instead.'; }
  $('#mic').addEventListener('click', () => {
    if (!SR) { toast('Voice isn’t available in this browser. Type instead.'); return; }
    const rec = new SR(); rec.lang = navigator.language || 'en-US'; rec.interimResults = false; rec.maxAlternatives = 1;
    listeningUsed = true;
    $('#mic').classList.add('listening'); $('#talk-input').placeholder = 'Listening…';
    rec.onresult = (e) => { const said = e.results[0][0].transcript; $('#talk-input').value = said; setTimeout(() => { runCommand(said); $('#talk-input').value = ''; }, 400); };
    rec.onerror = (e) => toast(e.error === 'not-allowed' ? 'Microphone access was blocked. Allow it in your browser settings.' : 'I didn’t catch that. Try again.');
    rec.onend = () => { $('#mic').classList.remove('listening'); $('#talk-input').placeholder = 'Type or say: “water”, “steps 6500”, “exercise 20”, “vitamins”'; };
    rec.start();
  });

  // ---------- Boot ----------
  let sphere = null;
  function renderAll() { applyCards(); renderClock(); renderCalendar(); renderPlaces(); renderInbox(); renderHabits(); renderGoals(); }

  sphere = window.createSphere($('#sphere'), { groups: S.HABITS.map((h) => ({ id: h.id, color: h.color })) });
  $('#sphere-legend').innerHTML = S.HABITS.map((h) => `<span><i style="background:${h.color}"></i>${h.label}</span>`).join('');
  renderAll();
  const leaves = () => window.drawMonsteras($('#leaves'));
  leaves();
  let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(leaves, 150); });
  loadWeather();
  loadNews(false);

  let lastDay = S.dayKey();
  setInterval(() => {
    renderClock();
    if (S.dayKey() !== lastDay) { lastDay = S.dayKey(); renderAll(); } // new day: habits reset, streaks roll
  }, 1000 * 15);
  setInterval(() => { renderCalendar(); renderPlaces(); }, 60 * 1000);
  setInterval(loadWeather, 30 * 60 * 1000);
  setInterval(() => loadNews(false), 30 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { renderAll(); } });

  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  window.Canopy = { runCommand, renderAll };
})();
