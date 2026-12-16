// Gera filmes.json: 3.000 filmes mais votados do TMDB + ordem dos filmes do dia.
import { readFile, writeFile } from 'node:fs/promises';
const API = 'https://cinescolhe-tmdb.pvitorss2004.workers.dev';
const FILE = new URL('filmes.json', import.meta.url);
const TOTAL = 3000, BR = 50, NORMAL = 1500;
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza' }).format(new Date());

async function api(path, tries = 5) {
  const r = await fetch(API + path).catch(() => null);
  if (r?.ok) return r.json();
  if (tries > 1) { await new Promise(s => setTimeout(s, 2000)); return api(path, tries - 1); }
  throw new Error(`HTTP ${r?.status} em ${path} (o Worker libera esse caminho?)`);
}
const ids = l => (l || []).map(x => x.id);

async function movie(id) {
  const d = await api(`/3/movie/${id}?language=pt-BR&append_to_response=credits,keywords,translations`);
  if (!d.credits || !d.keywords || !d.translations) throw new Error('O Worker não repassa append_to_response.');
  const g = ids(d.genres), kw = d.keywords.keywords, names = kw.map(k => k.name), { cast, crew } = d.credits;
  if (!d.release_date || d.release_date > today || d.runtime < 40 || g.includes(99) || g.includes(10770)) return null;
  if (names.includes('concert film') || (names.includes('stand-up comedy') && cast.length <= 3)) return null;
  const jobs = (...j) => [...new Set(crew.filter(c => j.includes(c.job)).map(c => c.id))];
  const comic = jobs('Comic Book', 'Graphic Novel').length || names.some(n => /^based on (comic|manga|graphic novel)/.test(n));
  const other = jobs('Novel', 'Book', 'Short Story', 'Theatre Play').length || names.some(n => /^based on (novel|book|play|video game|true story|short story|memoir|young adult)/.test(n));
  return {
    id, t: d.title, o: d.translations.translations.find(x => x.iso_639_1 === 'en')?.data.title || d.original_title,
    y: +d.release_date.slice(0, 4), g, k: ids(kw).slice(0, 15), c: ids(cast).slice(0, 6),
    d: jobs('Director'), w: jobs('Writer', 'Screenplay'), m: jobs('Original Music Composer'),
    a: jobs('Novel', 'Book', 'Short Story', 'Theatre Play', 'Comic Book', 'Graphic Novel'),
    q: comic ? 2 : other ? 1 : 0, s: d.belongs_to_collection?.id || 0, e: ids(d.production_companies),
    n: d.production_countries.map(x => x.iso_3166_1), l: d.original_language,
    v: d.vote_count, r: d.vote_average, p: d.poster_path
  };
}

const films = new Map(), seen = new Set();
async function collect(filter, limit, accept) {
  let added = 0;
  for (let page = 1; page <= 500 && added < limit; page++) {
    const res = (await api(`/3/discover/movie?sort_by=vote_count.desc&without_genres=99,10770&with_runtime.gte=40&page=${page}${filter}`)).results;
    if (!res.length) break;
    const list = res.map(x => x.id).filter(id => !seen.has(id));
    list.forEach(id => seen.add(id));
    const got = [];
    for (let i = 0; i < list.length; i += 5) got.push(...await Promise.all(list.slice(i, i + 5).map(movie)));
    for (const f of got) if (f && added < limit && accept(f)) { films.set(f.id, f); added++; }
    if (page % 25 === 0) console.log(films.size, 'filmes');
  }
}
await collect('&with_origin_country=BR', BR, f => f.d.length && f.c.length);
const brTop = new Set(films.keys());
await collect('', TOTAL - films.size, () => true);

// quem pode ser o filme secreto
const sorted = [...films.values()].sort((a, b) => b.v - a.v);
const normal = sorted.filter((f, i) => {
  if (brTop.has(f.id) || f.n.includes('BR') || !f.d.length || !f.c.length) return false;
  let top = f.n.some(c => c === 'US' || c === 'GB') ? TOTAL : 1000;
  if (f.y < 1970) top = 500; else if (f.y < 1990) top = Math.min(top, 1000);
  return i < top;
}).slice(0, NORMAL).map(f => f.id);
if (normal.length < NORMAL || brTop.size < BR) console.warn(`AVISO: só ${normal.length} não brasileiros e ${brTop.size} brasileiros sorteáveis.`);

const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
let prev = {};
try { prev = JSON.parse(await readFile(FILE, 'utf8')); } catch {}
let start = prev.start || today, order = prev.order;
if (!order) {
  const a = shuffle([...normal]), b = shuffle([...brTop]);
  order = [];
  while (a.length || b.length) {
    const block = a.splice(0, 30);
    if (b.length) block.splice(Math.random() * (block.length + 1) | 0, 0, b.pop());
    order.push(...block);
  }
} else {
  // dias já passados e o de hoje ficam como estão
  const day = Math.round((Date.parse(today) - Date.parse(start)) / 864e5);
  const pool = new Set([...normal, ...brTop]), used = new Set(order);
  const spare = [shuffle(normal.filter(i => !used.has(i))), shuffle([...brTop].filter(i => !used.has(i)))];
  const now = order[day % order.length];
  if (!films.has(now)) { const f = await movie(now); if (f) films.set(now, f); }
  order = order.map((id, i) => i <= day || pool.has(id) ? id : spare[prev.br?.includes(id) ? 1 : 0].pop() ?? id).filter((id, i) => i <= day || films.has(id));
}

// raridade, calculada pela própria base
const N = films.size;
const weights = (key, fn) => {
  const count = {};
  for (const f of films.values()) for (const x of f[key]) count[x] = (count[x] || 0) + 1;
  return Object.fromEntries(Object.entries(count).map(([x, n]) => [x, +fn(n).toFixed(3)]));
};
const rare = n => Math.log(1 + N / n);
const W = { k: weights('k', rare), g: weights('g', rare), n: weights('n', n => Math.max(0, Math.min(5, 5 * Math.log(N / n) / Math.log(N / 50)))) };

await writeFile(FILE, JSON.stringify({ start, order, br: [...brTop], pool: [...normal, ...brTop], W, films: [...films.values()] }));
console.log(`${N} filmes salvos; ${normal.length + brTop.size} sorteáveis.`);
