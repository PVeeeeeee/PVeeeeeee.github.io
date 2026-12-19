// Gera cinecaso.json: dos 1.000 filmes mais votados do CineContext, só os com foto do diretor e dos 2 atores principais.
import { readFile, writeFile } from 'node:fs/promises';
const API = 'https://cinescolhe-tmdb.pvitorss2004.workers.dev';
async function api(path, tries = 5) {
  const r = await fetch(API + path).catch(() => null);
  if (r?.ok) return r.json();
  if (tries > 1) { await new Promise(s => setTimeout(s, 2000)); return api(path, tries - 1); }
  throw new Error(`HTTP ${r?.status} em ${path}`);
}
const base = JSON.parse(await readFile(new URL('../cinecontext/filmes.json', import.meta.url), 'utf8'));
const top = base.films.sort((a, b) => b.v - a.v).slice(0, 1000);
const out = [], person = x => [x.id, x.name, x.profile_path];
for (let i = 0; i < top.length; i += 5) {
  const got = await Promise.all(top.slice(i, i + 5).map(async f => {
    const d = await api(`/3/movie/${f.id}?language=pt-BR&append_to_response=credits`);
    const dir = d.credits.crew.find(c => c.job === 'Director'), a = d.credits.cast.slice(0, 2);
    if (!dir?.profile_path || a.length < 2 || !a.every(x => x.profile_path) || d.genres.length < 2 || !d.poster_path) return null;
    return { id: f.id, t: d.title, y: f.y, p: d.poster_path, v: d.vote_count, g: d.genres.map(x => x.name), d: person(dir), ds: d.credits.crew.filter(c => c.job === 'Director').slice(0, 3).map(person), a: a.map(person) };
  }));
  out.push(...got.filter(Boolean));
  if (i % 200 === 0) console.log(i, 'filmes verificados');
}
if (out.length < 100) throw new Error('Poucos filmes com fotos. Verifique o Worker.');
await writeFile(new URL('cinecaso.json', import.meta.url), JSON.stringify({ films: out }));
console.log(`${out.length} filmes salvos.`);
