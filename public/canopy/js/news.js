// Science & tech headlines from public RSS feeds (NPR first, then The New York Times).
// Browsers block reading most news feeds straight from another site (CORS), so each feed is
// tried directly first, then through two free public feed readers. Results are cached for 30 minutes.
(function (root) {
  'use strict';

  const FEEDS = [
    { src: 'npr', label: 'NPR · Science',     url: 'https://feeds.npr.org/1007/rss.xml' },
    { src: 'npr', label: 'NPR · Technology',  url: 'https://feeds.npr.org/1019/rss.xml' },
    { src: 'npr', label: 'NPR · Health',      url: 'https://feeds.npr.org/1128/rss.xml' },
    { src: 'nyt', label: 'NYT · Science',     url: 'https://rss.nytimes.com/services/xml/rss/nyt/Science.xml' },
    { src: 'nyt', label: 'NYT · Space',       url: 'https://rss.nytimes.com/services/xml/rss/nyt/Space.xml' },
    { src: 'nyt', label: 'NYT · Technology',  url: 'https://rss.nytimes.com/services/xml/rss/nyt/Technology.xml' },
  ];
  const CACHE_KEY = 'canopy.news.v1';
  const MAX_AGE = 30 * 60 * 1000;

  function withTimeout(p, ms) {
    return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
  }

  function parseXml(text, feed) {
    const doc = new DOMParser().parseFromString(text, 'text/xml');
    if (doc.querySelector('parsererror')) throw new Error('bad xml');
    return [...doc.querySelectorAll('item')].slice(0, 12).map((it) => ({
      title: (it.querySelector('title')?.textContent || '').trim(),
      link: (it.querySelector('link')?.textContent || '').trim(),
      date: it.querySelector('pubDate')?.textContent || '',
      label: feed.label, src: feed.src,
    })).filter((x) => x.title && x.link);
  }

  const routes = [
    async (feed) => { const r = await fetch(feed.url); if (!r.ok) throw new Error(r.status); return parseXml(await r.text(), feed); },
    async (feed) => {
      const r = await fetch('https://api.rss2json.com/v1/api.json?rss_url=' + encodeURIComponent(feed.url));
      const j = await r.json(); if (j.status !== 'ok') throw new Error('rss2json');
      return j.items.slice(0, 12).map((x) => ({ title: x.title, link: x.link, date: x.pubDate.replace(' ', 'T') + 'Z', label: feed.label, src: feed.src }));
    },
    async (feed) => { const r = await fetch('https://api.allorigins.win/raw?url=' + encodeURIComponent(feed.url)); if (!r.ok) throw new Error(r.status); return parseXml(await r.text(), feed); },
  ];

  async function fetchFeed(feed) {
    for (const route of routes) {
      try { const items = await withTimeout(route(feed), 8000); if (items.length) return items; } catch { /* try the next route */ }
    }
    return [];
  }

  function readCache() { try { return JSON.parse(root.localStorage.getItem(CACHE_KEY)); } catch { return null; } }

  async function load(force = false) {
    const cached = readCache();
    if (!force && cached && Date.now() - cached.at < MAX_AGE && cached.items.length) return { items: cached.items, at: cached.at, fromCache: true };
    const results = await Promise.all(FEEDS.map(fetchFeed));
    const seen = new Set();
    const items = results.flat().filter((x) => { const k = x.title.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; })
      .sort((a, b) => new Date(b.date) - new Date(a.date));
    if (items.length) { root.localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), items })); return { items, at: Date.now() }; }
    if (cached) return { items: cached.items, at: cached.at, stale: true };
    return { items: [], at: 0, failed: true };
  }

  root.News = { FEEDS, load };
})(window);
