// Gera filmes.json a partir de ../watched.csv e ../watchlist.csv (Node 18+).
// Uso: node cinescolhe/cinecontext/gerar.mjs
import { readFile, writeFile } from 'node:fs/promises';

const API = 'https://cinescolhe-tmdb.pvitorss2004.workers.dev';
const url = f => new URL(f, import.meta.url);

function csv(text) {
  const rows = []; let row = [], v = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c !== '"') v += c; else if (text[i + 1] === '"') { v += '"'; i++; } else q = false; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(v); v = ''; }
    else if (c === '\n') { row.push(v.replace(/\r$/, '')); rows.push(row); row = []; v = ''; }
    else v += c;
  }
  if (v || row.length) { row.push(v); rows.push(row); }
  return rows.slice(1);
}

async function api(path, tries = 4) {
  const r = await fetch(API + path);
  if (r.ok) return r.json();
  if (tries > 1) { await new Promise(s => setTimeout(s, 1500)); return api(path, tries - 1); }
  throw new Error(`HTTP ${r.status} em ${path}`);
}

async function movie(name, year) {
  const search = async y => (await api(`/3/search/movie?query=${encodeURIComponent(name)}${y ? `&year=${y}` : ''}&language=pt-BR`)).results || [];
  const near = r => Math.abs(parseInt(r.release_date) - year) <= 1;
  let res = (await search(year)).filter(near);
  if (!res.length) res = (await search(0)).filter(near);
  if (!res.length) return null;
  const id = res[0].id;
  const d = await api(`/3/movie/${id}?language=pt-BR&append_to_response=credits`);
  const cr = d.credits || await api(`/3/movie/${id}/credits?language=pt-BR`);
  if (!d.release_date || new Date(d.release_date) > new Date()) return null;
  return {
    id, t: d.title, o: name, y: parseInt(d.release_date),
    g: d.genres.map(x => x.name),
    d: cr.crew.filter(x => x.job === 'Director').map(x => x.name),
    c: cr.cast.slice(0, 6).map(x => x.name),
    s: d.belongs_to_collection?.id || 0,
    v: d.vote_count, p: d.poster_path
  };
}

const wanted = new Map();
for (const f of ['../watched.csv', '../watchlist.csv'])
  for (const [, name, year] of csv(await readFile(url(f), 'utf8')))
    if (name && +year) wanted.set(`${name}_${year}`, [name, +year]);

let cache = {};
try { cache = JSON.parse(await readFile(url('cache.json'), 'utf8')); } catch {}

const queue = [...wanted].filter(([k]) => !cache[k]);
let done = 0, failed = 0;
await Promise.all(Array.from({ length: 5 }, async () => {
  while (queue.length) {
    const [key, [name, year]] = queue.pop();
    try { const m = await movie(name, year); if (m) cache[key] = m; }
    catch (e) { failed++; console.warn(name, e.message); }
    if (++done % 100 === 0) console.log(done, 'filmes processados');
  }
}));

const films = new Map();
for (const k of wanted.keys()) if (cache[k]) films.set(cache[k].id, cache[k]);
if (!films.size) throw new Error('Nenhum filme obtido. Verifique o proxy do TMDB.');
await writeFile(url('cache.json'), JSON.stringify(cache));
await writeFile(url('filmes.json'), JSON.stringify([...films.values()]));
console.log(`${films.size} filmes salvos, ${failed} falhas.`);
