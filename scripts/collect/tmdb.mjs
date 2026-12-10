// TMDB (themoviedb.org): posters, details and cast of the season's films, photos of the
// actors and directors. The key stays on the collector's side (.env locally, a GitHub
// secret online); the data files keep only the image paths, served by image.tmdb.org.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const API = 'https://api.themoviedb.org/3';

/** Comparable form of a title or a name (same rule as the page). */
export const tkey = s => (s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/^the\s+/, '').replace(/[^a-z0-9]+/g, ' ').trim();

export function tmdbKey() {
  return (process.env.TMDB_KEY ?? '').trim() || null;
}

async function api(key, path, params = {}) {
  const v4 = key.startsWith('eyJ');
  const q = new URLSearchParams({ ...params, ...(v4 ? {} : { api_key: key }) });
  const res = await fetch(`${API}${path}?${q}`, { headers: { Accept: 'application/json', ...(v4 ? { Authorization: `Bearer ${key}` } : {}) } });
  if (res.status === 429) { await new Promise(r => setTimeout(r, 2000)); return api(key, path, params); }
  if (!res.ok) throw new Error(`TMDB ${res.status} ${path}`);
  return res.json();
}

const FRESH = 14 * 86400e3;

/** Film details by title (and the season's years), cached between runs. */
export async function films(key, wanted, prev = {}, budget = 150) {
  const out = { ...prev };
  let used = 0;
  for (const { title, years } of wanted) {
    const k = tkey(title);
    // Records from before the alternative titles were kept are read again
    if (!k || (out[k] && Date.now() - Date.parse(out[k].at) < FRESH && (out[k].aka || out[k].missing)) || used >= budget) continue;
    used++;
    try {
      let hit = null;
      for (const y of [...years, null]) {
        const j = await api(key, '/search/movie', { query: title, include_adult: 'false', ...(y ? { year: String(y) } : {}) });
        const res = j.results ?? [];
        hit = res.find(r => tkey(r.title) === k || tkey(r.original_title) === k) ?? (y ? null : res[0]);
        if (hit) break;
      }
      if (!hit) { out[k] = { at: new Date().toISOString(), missing: true }; continue; }
      const d = await api(key, `/movie/${hit.id}`, { append_to_response: 'credits,alternative_titles' });
      out[k] = {
        at: new Date().toISOString(), id: d.id, title: d.title, original: d.original_title !== d.title ? d.original_title : null,
        release: d.release_date || null, runtime: d.runtime || null, genres: (d.genres ?? []).map(g => g.name), overview: d.overview || null,
        poster: d.poster_path ?? null, backdrop: d.backdrop_path ?? null, countries: (d.production_countries ?? []).map(c => c.iso_3166_1),
        director: (d.credits?.crew ?? []).filter(c => c.job === 'Director').map(c => c.name).join(', ') || null,
        cast: (d.credits?.cast ?? []).slice(0, 6).map(c => ({ name: c.name, role: c.character, photo: c.profile_path ?? null })),
        // Other names the film goes by ("The Black Ball" for "La bola negra"), to match it across sources
        aka: [...new Set([title, ...(d.alternative_titles?.titles ?? []).filter(t => ['US', 'GB', 'CA', 'AU', 'IE'].includes(t.iso_3166_1)).map(t => t.title)])].filter(t => t !== d.title).slice(0, 8),
      };
    } catch (err) { if (!out[k]) out[k] = { at: new Date().toISOString(), missing: true, error: err.message.slice(0, 60) }; }
  }
  return out;
}

/** Photos of people (actors, directors), cached between runs. */
export async function people(key, names, prev = {}, budget = 150) {
  const out = { ...prev };
  let used = 0;
  for (const name of names) {
    const k = tkey(name);
    if (!k || (out[k] && Date.now() - Date.parse(out[k].at) < FRESH) || used >= budget) continue;
    used++;
    try {
      const j = await api(key, '/search/person', { query: name, include_adult: 'false' });
      const p = (j.results ?? []).find(r => tkey(r.name) === k) ?? (j.results ?? [])[0];
      out[k] = p ? { at: new Date().toISOString(), id: p.id, name: p.name, photo: p.profile_path ?? null, dept: p.known_for_department ?? null } : { at: new Date().toISOString(), missing: true };
    } catch { if (!out[k]) out[k] = { at: new Date().toISOString(), missing: true }; }
  }
  return out;
}

// ---------- Full film pages (public/data/films/<id>.json), loaded by the page one at a time ----------
const DETAIL_FRESH = 7 * 86400e3;
const CREW = {
  Director: 'Directed by', Screenplay: 'Screenplay', Writer: 'Written by', Story: 'Story', Novel: 'From the novel by', Producer: 'Producers', 'Executive Producer': 'Executive producers',
  'Director of Photography': 'Cinematography', 'Original Music Composer': 'Music', Editor: 'Editing', 'Production Design': 'Production design', 'Costume Design': 'Costumes',
  'Casting': 'Casting', 'Visual Effects Supervisor': 'Visual effects', 'Sound Designer': 'Sound design', 'Makeup Department Head': 'Makeup',
};

export function filmPage(d) {
  const crew = {};
  for (const c of d.credits?.crew ?? []) {
    const job = CREW[c.job];
    if (job && !(crew[job] ??= []).includes(c.name)) crew[job].push(c.name);
  }
  const releases = Object.fromEntries((d.release_dates?.results ?? []).map(r => [r.iso_3166_1, r.release_dates]));
  const local = cc => {
    const list = releases[cc] ?? [];
    const first = list.filter(x => x.type === 2 || x.type === 3).sort((a, b) => a.release_date.localeCompare(b.release_date))[0] ?? list[0];
    return first ? { date: first.release_date.slice(0, 10), certification: list.find(x => x.certification)?.certification ?? null } : null;
  };
  const watch = d['watch/providers']?.results?.IT;
  const providers = list => (list ?? []).slice(0, 8).map(p => ({ name: p.provider_name, logo: p.logo_path }));
  const videos = (d.videos?.results ?? []).filter(v => v.site === 'YouTube')
    .sort((a, b) => Number(b.type === 'Trailer') - Number(a.type === 'Trailer') || Number(b.official) - Number(a.official) || b.published_at.localeCompare(a.published_at));
  return {
    at: new Date().toISOString(), id: d.id, title: d.title, original: d.original_title !== d.title ? d.original_title : null,
    tagline: d.tagline || null, overview: d.overview || null, status: d.status || null, release: d.release_date || null, runtime: d.runtime || null,
    genres: (d.genres ?? []).map(g => g.name), vote: d.vote_count ? Math.round(d.vote_average * 10) / 10 : null, votes: d.vote_count || 0,
    poster: d.poster_path ?? null, backdrop: d.backdrop_path ?? null, budget: d.budget || null, revenue: d.revenue || null,
    countries: (d.production_countries ?? []).map(c => c.name), languages: (d.spoken_languages ?? []).map(l => l.english_name),
    originalLanguage: d.original_language || null, studios: (d.production_companies ?? []).slice(0, 8).map(c => ({ name: c.name, logo: c.logo_path ?? null })),
    collection: d.belongs_to_collection?.name ?? null, releaseIT: local('IT'), releaseUS: local('US'),
    cast: (d.credits?.cast ?? []).slice(0, 20).map(c => ({ name: c.name, role: c.character, photo: c.profile_path ?? null })),
    crew: Object.values(CREW).filter(j => crew[j]).map(job => ({ job, names: crew[job].slice(0, 8) })),
    videos: videos.slice(0, 6).map(v => ({ key: v.key, name: v.name, type: v.type })),
    stills: (d.images?.backdrops ?? []).filter(i => i.file_path !== d.backdrop_path).slice(0, 10).map(i => i.file_path),
    keywords: (d.keywords?.keywords ?? []).slice(0, 16).map(k => k.name),
    reviews: (d.reviews?.results ?? []).slice(0, 3).map(r => ({ author: r.author, rating: r.author_details?.rating ?? null, text: r.content.length > 600 ? `${r.content.slice(0, 600).trimEnd()}…` : r.content, url: r.url })),
    similar: (d.recommendations?.results ?? []).slice(0, 10).map(r => ({ id: r.id, title: r.title, poster: r.poster_path ?? null, year: (r.release_date ?? '').slice(0, 4) || null })),
    watch: watch ? { link: watch.link, stream: providers(watch.flatrate), rent: providers(watch.rent), buy: providers(watch.buy) } : null,
    imdb: d.external_ids?.imdb_id ?? null, homepage: d.homepage || null,
  };
}

/** Writes the full page of each film that has none yet, or one older than a week. */
export async function filmPages(key, ids, dir, budget = 120) {
  await mkdir(dir, { recursive: true });
  let written = 0, failed = 0;
  for (const id of new Set(ids)) {
    const file = join(dir, `${id}.json`);
    try { if (Date.now() - Date.parse(JSON.parse(await readFile(file, 'utf8')).at) < DETAIL_FRESH) continue; } catch { /* not there yet */ }
    if (written + failed >= budget) break;
    try {
      const d = await api(key, `/movie/${id}`, { append_to_response: 'credits,videos,images,release_dates,watch/providers,external_ids,keywords,reviews,recommendations', include_image_language: 'null' });
      await writeFile(file, JSON.stringify(filmPage(d)));
      written++;
    } catch { failed++; /* keep the previous file */ }
  }
  return { written, failed };
}
