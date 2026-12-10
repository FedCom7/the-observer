import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useData } from '../core/store';
import { PERSON_CATS, filmKey, filmOf, personOf, tmdbImg, type AwardsData } from '../sources/awards';
import { Score } from './common';

/** The full TMDB record the collector writes to data/films/<id>.json (see scripts/collect/tmdb.mjs). */
interface Release { date: string; certification: string | null }
interface Provider { name: string; logo: string | null }
interface FilmPage {
  id: number; title: string; original: string | null; tagline: string | null; overview: string | null; status: string | null;
  release: string | null; runtime: number | null; genres: string[]; vote: number | null; votes: number;
  poster: string | null; backdrop: string | null; budget: number | null; revenue: number | null;
  countries: string[]; languages: string[]; originalLanguage: string | null; studios: { name: string; logo: string | null }[];
  collection: string | null; releaseIT: Release | null; releaseUS: Release | null;
  cast: { name: string; role: string; photo: string | null }[]; crew: { job: string; names: string[] }[];
  videos: { key: string; name: string; type: string }[]; stills: string[]; keywords: string[];
  reviews: { author: string; rating: number | null; text: string; url: string }[];
  similar: { id: number; title: string; poster: string | null; year: string | null }[];
  watch: { link: string; stream: Provider[]; rent: Provider[]; buy: Provider[] } | null;
  imdb: string | null; homepage: string | null;
}

const pages = new Map<number, Promise<FilmPage | null>>();
const loadPage = (id: number) => {
  let p = pages.get(id);
  if (!p) {
    p = fetch(`${import.meta.env.BASE_URL}data/films/${id}.json`).then(r => (r.ok ? r.json() : null)).catch(() => null);
    pages.set(id, p);
    p.then(v => { if (!v) pages.delete(id); });
  }
  return p;
};

/**
 * Opens a film's sheet for any element carrying data-film (see filmAttrs). The film is kept in the
 * address (?film=), so the back gesture closes the sheet and a film can be linked.
 */
export function FilmSheet() {
  const d = useData().awards;
  const nav = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const title = params.get('film');
  const latest = useRef({ d, setParams });
  latest.current = { d, setParams };

  useEffect(() => {
    const open = (e: Event) => {
      const at = (e.target as Element).closest?.<HTMLElement>('[data-film]');
      if (!at || !latest.current.d) return;
      // A result hidden by the spoiler shield is revealed first; links and buttons inside keep their job
      const inner = (e.target as Element).closest('.score, a, button');
      if (inner && inner !== at && at.contains(inner) && (!inner.classList.contains('score') || (inner as HTMLElement).style.filter)) return;
      e.preventDefault();
      e.stopPropagation();
      const name = at.dataset.film!;
      latest.current.setParams(p => { p.set('film', name); return p; }, { state: { film: true } });
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Enter' && (e.target as Element).matches?.('[data-film]')) open(e); };
    document.addEventListener('click', open, true);
    document.addEventListener('keydown', onKey, true);
    return () => { document.removeEventListener('click', open, true); document.removeEventListener('keydown', onKey, true); };
  }, []);

  const close = () => {
    if (location.state?.film) nav(-1);
    else setParams(p => { p.delete('film'); return p; }, { replace: true });
  };
  return title && d ? <Sheet key={title} d={d} title={title} close={close} /> : null;
}

const date = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const money = (n: number) => `$${n >= 1e9 ? `${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `${Math.round(n / 1e6)}M` : n.toLocaleString('en-US')}`;
const lang = (code: string) => { try { return new Intl.DisplayNames(['en'], { type: 'language' }).of(code) ?? code; } catch { return code; } };
const n = (v: number, one: string) => `${v} ${one}${v === 1 ? '' : 's'}`;

/** Everything the season says about the film: per award, per person, and the Oscar odds. */
function season(d: AwardsData, title: string) {
  const k = filmKey(d, title);
  const is = (t: string | null | undefined) => Boolean(t) && filmKey(d, t) === k;
  const awards = d.awards.map(a => ({
    a,
    listed: Boolean(a.edition?.lineup?.some(is)),
    rows: (a.edition?.categories ?? []).flatMap(c => c.nominees.filter(x => is(x.film)).map(x => ({ c, x }))),
  })).filter(x => x.rows.length || x.listed);
  const people = new Map<string, { name: string; cat: string; wins: number; noms: number }>();
  for (const { rows } of awards) for (const { c, x } of rows) {
    if (!c.oscar || !PERSON_CATS.has(c.oscar) || !x.people) continue;
    const id = `${x.people}|${c.oscar}`;
    const p = people.get(id) ?? { name: x.people, cat: d.categories.find(y => y.id === c.oscar)?.name ?? c.name, wins: 0, noms: 0 };
    p.noms++;
    if (x.winner) p.wins++;
    people.set(id, p);
  }
  const odds = Object.entries(d.odds?.categories ?? {}).flatMap(([cat, o]) => (o.experts ?? [])
    .filter(r => is(r.film) || (!PERSON_CATS.has(cat) && is(r.name)))
    .map(r => ({ cat: d.categories.find(y => y.id === cat)?.name ?? cat, who: PERSON_CATS.has(cat) ? r.name : null, pct: r.pct })));
  return { awards, people: [...people.values()].sort((a, b) => b.wins - a.wins || b.noms - a.noms), odds: odds.sort((a, b) => b.pct - a.pct) };
}

const Card = ({ title, side, children }: { title: string; side?: ReactNode; children: ReactNode }) => (
  <section className="fs-card"><div className="fs-card-head"><h3>{title}</h3>{side}</div>{children}</section>
);
const Face = ({ src, name }: { src: string | null; name: string }) => (src ? <img className="fs-face" src={src} alt="" loading="lazy" /> : <span className="fs-face">{name.slice(0, 1)}</span>);

function Sheet({ d, title, close }: { d: AwardsData; title: string; close: () => void }) {
  const base = filmOf(d, title);
  const [page, setPage] = useState<FilmPage | null>(null);
  const [loading, setLoading] = useState(Boolean(base?.id));
  useEffect(() => {
    let alive = true;
    if (base?.id) loadPage(base.id).then(p => { if (alive) { setPage(p); setLoading(false); } });
    return () => { alive = false; };
  }, [base?.id]);
  const shut = useRef(close);
  shut.current = close;
  useEffect(() => {
    // On document, so Escape closes the sheet without also leaving the page behind it
    const onKey = (e: KeyboardEvent) => { if (e.key !== 'Escape') return; e.stopPropagation(); shut.current(); };
    const was = document.activeElement as HTMLElement | null;
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; was?.focus?.(); };
  }, []);

  // Without the full page (not collected yet) the sheet still shows what the season data holds
  const f: Partial<FilmPage> = page ?? { ...base, cast: base?.cast, crew: base?.director ? [{ job: 'Directed by', names: base.director.split(', ') }] : [], countries: [] };
  const s = season(d, title);
  const all = s.awards.flatMap(x => x.rows);
  const wins = all.filter(r => r.x.winner).length;
  const picture = s.odds.find(o => !o.who && o.cat === d.categories.find(c => c.id === 'picture')?.name);
  const trailer = f.videos?.[0];
  const facts: [string, ReactNode][] = [
    ['Original title', f.original], ['Status', f.status !== 'Released' ? f.status : null],
    ['In Italy', f.releaseIT && `${date(f.releaseIT.date)}${f.releaseIT.certification ? ` · ${f.releaseIT.certification}` : ''}`],
    ['In the US', f.releaseUS && `${date(f.releaseUS.date)}${f.releaseUS.certification ? ` · ${f.releaseUS.certification}` : ''}`],
    ['First release', f.release && date(f.release)],
    ['Original language', f.originalLanguage && lang(f.originalLanguage)], ['Languages', f.languages?.join(', ')], ['Countries', f.countries?.join(', ')],
    ['Collection', f.collection], ['Budget', f.budget && money(f.budget)], ['Box office', f.revenue && money(f.revenue)],
  ];
  const watch = f.watch ? ([['Streaming', f.watch.stream], ['Rent', f.watch.rent], ['Buy', f.watch.buy]] as const).filter(([, l]) => l.length) : [];

  return (
    <div className="fs-back" onClick={close}>
      <article className="fs" role="dialog" aria-modal="true" aria-label={f.title ?? title} onClick={e => e.stopPropagation()}>
        <div className="fs-bar"><button className="fs-close" onClick={close} aria-label="Close" autoFocus>×</button></div>
        <div className="fs-hero" style={f.backdrop ? { backgroundImage: `url(${tmdbImg(f.backdrop, 'w1280')})` } : undefined} />
        <div className="fs-body">
          <header className="fs-head">
            {f.poster ? <img className="fs-poster" src={tmdbImg(f.poster, 'w342')!} alt="" /> : <div className="fs-poster" />}
            <div>
              <div className="fs-eyebrow">{picture ? `Best Picture · ${Math.round(picture.pct)}%` : 'Film'}</div>
              <h2>{f.title ?? title}</h2>
              <div className="fs-pills">
                {f.vote ? <span className="hi" title={`${f.votes?.toLocaleString('en-US')} votes on TMDB`}>★ {f.vote.toFixed(1)}</span> : null}
                {f.release && <span>{f.release.slice(0, 4)}</span>}
                {f.runtime ? <span>{Math.floor(f.runtime / 60)}h {f.runtime % 60}m</span> : null}
                {f.genres?.map(g => <span key={g}>{g}</span>)}
              </div>
            </div>
          </header>
          {f.tagline && <p className="fs-tagline">“{f.tagline}”</p>}

          {s.awards.length > 0 && (
            <Card title={`Awards season ${d.season}/${String(d.season + 1).slice(2)}`} side={<Score><span className="fs-count"><b className="hi">{wins}</b> {wins === 1 ? 'win' : 'wins'} · <b>{all.length}</b> {all.length === 1 ? 'nomination' : 'nominations'}</span></Score>}>
              <Score as="div">
                <div className="fs-pills big">{s.awards.map(({ a, rows }) => <span key={a.id} className={rows.some(r => r.x.winner) ? 'hi' : undefined} title={a.name}>{a.short.toUpperCase()}</span>)}</div>
                {all.length > 0 && <details className="fs-more"><summary>Category by category</summary><ul className="fs-list">
                  {s.awards.filter(x => x.rows.length).map(({ a, rows }) => (
                    <li key={a.id}><span><b>{a.short}</b> · {rows.map(({ c, x }, i) => <span key={i} className={x.winner ? 'won' : undefined}>{i ? ', ' : ''}{x.winner ? '★ ' : ''}{c.name}{c.oscar && PERSON_CATS.has(c.oscar) && x.people ? ` (${x.people})` : x.song ? ` (“${x.song}”)` : ''}</span>)}</span></li>
                  ))}
                </ul></details>}
              </Score>
            </Card>
          )}

          {s.people.length > 0 && (
            <Card title="The film across the categories">
              <div className="fs-count lead"><span><b>{new Set(s.people.map(p => p.name)).size}</b> nominated {new Set(s.people.map(p => p.name)).size === 1 ? 'person' : 'people'}</span></div>
              <ul className="fs-list">{s.people.map(p => (
                <li key={p.name + p.cat}><Face src={tmdbImg(personOf(d, p.name)?.photo, 'w92')} name={p.name} /><span><b>{p.name}</b> · {p.cat}</span><Score><small>{n(p.wins, 'win')} · {n(p.noms, 'nom')}</small></Score></li>
              ))}</ul>
            </Card>
          )}

          {s.odds.length > 0 && (
            <Card title={`Oscar odds · Gold Derby experts (${d.odds?.stage === 'winners' ? 'to win' : 'nomination'})`}>
              <ul className="fs-list">{s.odds.map(o => <li key={o.cat + o.who}><span><b>{o.cat}</b>{o.who ? ` · ${o.who}` : ''}</span><Score><small>{Math.round(o.pct)}%</small></Score></li>)}</ul>
            </Card>
          )}

          {f.overview && <Card title="Story"><p>{f.overview}</p></Card>}

          {trailer && (
            <Card title="Videos">
              <div className="fs-row">{f.videos!.map(v => (
                <a key={v.key} className="fs-video" href={`https://www.youtube.com/watch?v=${v.key}`} target="_blank" rel="noreferrer">
                  <span><img src={`https://i.ytimg.com/vi/${v.key}/mqdefault.jpg`} alt="" loading="lazy" /><i>▶</i></span><b>{v.name}</b><small>{v.type}</small>
                </a>
              ))}</div>
            </Card>
          )}

          {!!f.cast?.length && (
            <Card title="Cast">
              <div className="fs-row">{f.cast.map((c, i) => <div key={c.name + i} className="fs-person"><Face src={tmdbImg(c.photo, 'w185')} name={c.name} /><b>{c.name}</b><small>{c.role}</small></div>)}</div>
            </Card>
          )}

          {!!f.crew?.length && <Card title="Crew"><dl className="fs-facts">{f.crew.map(c => <div key={c.job}><dt>{c.job}</dt><dd>{c.names.join(', ')}</dd></div>)}</dl></Card>}

          {facts.some(([, v]) => v) && <Card title="Details"><dl className="fs-facts">{facts.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></Card>}

          {watch.length > 0 && (
            <Card title="Where to watch in Italy" side={<a href={f.watch!.link} target="_blank" rel="noreferrer">All options ›</a>}>
              {watch.map(([k, list]) => (
                <div key={k} className="fs-watch"><small>{k}</small>{list.map(p => <span key={p.name}>{p.logo && <img src={tmdbImg(p.logo, 'w92')!} alt="" loading="lazy" />}{p.name}</span>)}</div>
              ))}
              <p className="fs-foot">Availability by JustWatch.</p>
            </Card>
          )}

          {!!f.studios?.length && <Card title="Studios"><div className="fs-pills">{f.studios.map(x => <span key={x.name}>{x.name}</span>)}</div></Card>}

          {!!f.stills?.length && <Card title="Stills"><div className="fs-row">{f.stills.map(x => <a key={x} href={tmdbImg(x, 'original')!} target="_blank" rel="noreferrer"><img className="fs-still" src={tmdbImg(x, 'w300')!} alt="" loading="lazy" /></a>)}</div></Card>}

          {!!f.reviews?.length && (
            <Card title="Reviews from TMDB users">
              {f.reviews.map(r => (
                <details key={r.url} className="fs-review"><summary><b>{r.author}</b>{r.rating != null ? ` · ★ ${r.rating}/10` : ''}</summary><p>{r.text}</p><a href={r.url} target="_blank" rel="noreferrer">Read on TMDB ›</a></details>
              ))}
            </Card>
          )}

          {!!f.keywords?.length && <Card title="Keywords"><div className="fs-pills">{f.keywords.map(k => <span key={k}>{k}</span>)}</div></Card>}

          {!!f.similar?.length && (
            <Card title="If you like this">
              <div className="fs-row">{f.similar.map(x => (
                <a key={x.id} className="fs-similar" href={`https://www.themoviedb.org/movie/${x.id}`} target="_blank" rel="noreferrer">
                  {x.poster ? <img src={tmdbImg(x.poster, 'w185')!} alt="" loading="lazy" /> : <span />}<b>{x.title}</b><small>{x.year}</small>
                </a>
              ))}</div>
            </Card>
          )}

          <div className="fs-links">
            {f.imdb && <a href={`https://www.imdb.com/title/${f.imdb}/`} target="_blank" rel="noreferrer">IMDb ›</a>}
            {base?.id && <a href={`https://www.themoviedb.org/movie/${base.id}`} target="_blank" rel="noreferrer">TMDB ›</a>}
            {f.homepage && <a href={f.homepage} target="_blank" rel="noreferrer">Official site ›</a>}
          </div>
          <p className="fs-foot">
            {!base ? 'TMDB has no record of this film yet. ' : !page && !loading ? 'The full details of this film have not been collected yet. ' : ''}
            Film data and images: TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.
          </p>
        </div>
      </article>
    </div>
  );
}
