import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getBlogPosts } from '../services/cmsStorage';
import { ETSY_LISTINGS } from '../data/etsyListings';
import { PACT_LISTINGS, SHOW_PHYSICAL_PACTS, packPrice } from '../data/pacts';
import { saleInfo, usd } from '../data/salePrice';

type Item = { title: string; sub: string; to: string; kind: string };

// Search has to survive a missing letter or an extra space, so every query is scored three ways:
// plain substring, squashed (punctuation and spaces ignored), then word by word with one typo allowed.
const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '');
const near = (a: string, b: string) => {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else { i++; j++; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
};
const rank: Record<string, number> = { Reading: 0, Pact: 0, Page: 1, Journal: 2 };
const scoreItem = (item: Item, needle: string) => {
  const hay = (item.title + ' ' + item.sub).toLowerCase();
  if (hay.includes(needle)) return 3;
  const sq = squash(needle);
  if (sq.length >= 2 && squash(hay).includes(sq)) return 2;
  const words = needle.split(/\s+/).filter((w) => w.length >= 3);
  if (!words.length) return 0;
  const hayWords = hay.split(/[^a-z0-9]+/).filter(Boolean);
  const all = words.every((w) => hayWords.some((h) => h.startsWith(w) || (w.length >= 4 && near(w, h))));
  return all ? 1 : 0;
};

const PAGES: Item[] = [
  { title: 'Shop personal readings', sub: 'Love, career, money and more', to: '/shop', kind: 'Page' },
  { title: 'Free tarot draw', sub: 'Draw your three cards', to: '/free-tarot', kind: 'Page' },
  { title: 'Daily horoscope', sub: 'All twelve signs, every day', to: '/horoscope', kind: 'Page' },
  { title: 'Love horoscope', sub: 'Daily love reading by sign', to: '/love-horoscope', kind: 'Page' },
  { title: 'Zodiac signs', sub: 'Dates, traits and compatibility', to: '/zodiac', kind: 'Page' },
  { title: 'Zodiac compatibility', sub: 'Check two signs together', to: '/zodiac-compatibility', kind: 'Page' },
  { title: 'Tarot card meanings', sub: 'All 78 cards explained', to: '/tarot-card-meanings', kind: 'Page' },
  { title: 'Angel numbers', sub: 'What repeating numbers mean', to: '/angel-numbers', kind: 'Page' },
  { title: 'Journal', sub: 'Tarot and astrology articles', to: '/blog', kind: 'Page' },
  { title: 'About the studio', sub: 'Who reads for you', to: '/about', kind: 'Page' },
  { title: 'FAQ', sub: 'Common questions', to: '/faq', kind: 'Page' },
  { title: 'Contact', sub: 'Ask a question', to: '/contact', kind: 'Page' },
];

export const SiteSearch: React.FC<{ initialOpen?: boolean }> = ({ initialOpen = false }) => {
  const [open, setOpen] = useState(initialOpen);
  const [q, setQ] = useState('');
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);

  const items = useMemo<Item[]>(() => {
    const posts = getBlogPosts()
      .filter((p) => p.published !== false)
      .map((p) => ({ title: p.title, sub: p.category || 'Journal', to: `/blog/${p.slug}`, kind: 'Journal' }));
    const readings: Item[] = ETSY_LISTINGS.map((r) => ({ title: r.title, sub: `Reading, ${usd(saleInfo(r.price).cents)} - ${r.description} ${r.focus}`, to: `/readings/${r.slug}`, kind: 'Reading' }));
    const pacts: Item[] = PACT_LISTINGS
      .filter((p) => SHOW_PHYSICAL_PACTS || p.kind === 'digital')
      .map((p) => ({ title: p.title, sub: packPrice(p.slug)===null?'Pact reading':`Pact reading, $${packPrice(p.slug)}`, to: `/pacts/${p.slug}`, kind: 'Pact' }));
    return [...PAGES, ...readings, ...pacts, ...posts];
  }, []);

  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (needle.length < 2) return [];
    return items
      .map((item) => ({ item, score: scoreItem(item, needle) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score || (rank[a.item.kind] ?? 3) - (rank[b.item.kind] ?? 3))
      .slice(0, 8)
      .map((x) => x.item);
  }, [q, items]);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => inputRef.current?.focus(), 40);
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => { window.clearTimeout(t); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const close = () => { setOpen(false); setQ(''); };

  return (
    <div className="st-search">
      <button type="button" className="st-search-btn" aria-label="Search the site" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><line x1="16.5" y1="16.5" x2="21" y2="21" /></svg>
      </button>
      <div className={`st-drawer-scrim${open ? ' show' : ''}`} onClick={close} aria-hidden="true" />
      <div className={`st-search-panel${open ? ' open' : ''}`} role="dialog" aria-label="Site search" aria-hidden={!open}>
        <div className="st-drawer-head">
          <span>Search the site</span>
          <button type="button" className="st-drawer-x" aria-label="Close search" tabIndex={open ? 0 : -1} onClick={close}>&times;</button>
        </div>
        <input
            ref={inputRef}
          tabIndex={open ? 0 : -1}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search readings, cards, articles"
            aria-label="Search the site"
            onKeyDown={(e) => { if (e.key === 'Enter' && results[0]) { close(); navigate(results[0].to); } }}
          />
          {q.trim().length >= 2 && (results.length ? (
            <ul>
              {results.map((r) => (
                <li key={r.to + r.title}>
                  <Link to={r.to} onClick={close}><strong>{r.title}</strong><span>{r.kind} · {r.sub}</span></Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="st-search-empty">Nothing found. Try a card name, a sign or a topic.</p>
          ))}
      </div>
    </div>
  );
};
