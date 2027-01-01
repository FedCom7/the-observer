import { Phased } from '../components/Phased';
import { Fragment, type ReactNode } from 'react';
import { HomeTop, NewsCard, Rank, Src, flow, headTo, tally } from '../components/cards';
import { useWidth } from '../components/charts';
import { Theatre } from '../components/Theatre';
import { SkiPast } from '../components/Archives';
import { Score } from '../components/common';
import { Hero, ocol } from '../components/sheet';
import { ScreenTabs, useTab } from '../components/tabs';
import { useData } from '../core/store';
import { DAY, countdown, dayLong, dayShort, fmt, hhmm } from '../core/time';
import { discShort, type SkiRace, type SkiStanding } from '../sources/ski';
import { fisLast, fisName, useSkiSeason, type SkiRaceSummary } from '../sources/skiSeason';
import { AthletesScreen, Chip, DISC_COLOR, HistoryScreen, HowScreen, PowerScreen, SKI_TABS, SeasonScreen, VenuesScreen, WorldsScreen } from './SkiScreens';

const gLabel = (g: SkiRace['gender']) => (g === 'men' ? 'Men' : g === 'women' ? 'Women' : 'Mixed');

/** Alpine skiing: every race with official run times, the World Championships, the Cup standings. */
export function SkiPage() {
  const { ski, news, now } = useData();
  const [tab, setTab] = useTab(SKI_TABS);
  const season = useSkiSeason();
  if (!ski) return <Hero id="sci" dek="Loading the World Cup…" />;
  const races = ski.races.filter(r => !r.cancelled);
  const upcoming = races.filter(r => Date.parse(r.start) > now - 3 * 3600e3);
  const next = upcoming[0];
  const worlds = races.filter(r => r.category === 'WSC');
  const wFrom = ski.worlds ? Date.parse(ski.worlds.from) : null;
  const st = ski.standings;
  const myNews = news.filter(n => n.passion === 'sci').slice(0, 16);
  const weeks = new Map<string, SkiRace[]>();
  upcoming.filter(r => r.category === 'WC').slice(0, 24).forEach(r => {
    const k = `${r.place} (${r.country})`;
    weeks.set(k, [...(weeks.get(k) ?? []), r]);
  });

  const Head = headTo(setTab);
  const label = `${st.season - 1}–${String(st.season).slice(2)}`;
  const nextCard = (
    <div className="ocard s-next" data-first>
      <div className="lab">Next race</div>
      {next ? (
        <>
          <h3><Chip d={next.discipline} /> {gLabel(next.gender)}'s {next.discipline}</h3>
          <div className="when">{next.place} ({next.country}) · {dayLong(Date.parse(next.start))}</div>
          <div className="when">{next.runs.length ? next.runs.map(r => `${r.run} run ${hhmm(Date.parse(r.start))}`).join(' · ') + ' Rome' : `≈ ${hhmm(Date.parse(next.start))} Rome · official times a few days before`}</div>
          <div className="s-cd">{countdown(Date.parse(next.start) - now)}<small>T-minus</small></div>
        </>
      ) : <div>Season complete.</div>}
      {upcoming.length > 1 && <div className="olist" style={{ marginTop: 12 }}>{upcoming.slice(1, 14).map((r, i) => <RaceLine key={r.raceid} r={r} more={i >= 3} />)}</div>}
    </div>
  );
  const standing = (g: 'women' | 'men', head: ReactNode, shown: number) => (
    <section className="ocard">
      {head}
      <Rank first="170px" last="44px" shown={shown} color={ocol('sci')} rows={st[g].slice(0, 20).map(x => ({ k: x.name, label: <Score>{fisName(x.name)} <small style={{ color: 'var(--o-ink3)' }}>{x.nation}</small></Score>, v: x.points, color: x.nation === 'ITA' ? '#c9a227' : undefined }))} />
      <Src>World Cup points{st.final ? `, final ${label}` : ''} · Italians in gold</Src>
    </section>
  );
  const run = season?.races ?? [];
  const latest = [...run].reverse();
  const globes = (g: 'women' | 'men') => tally(season?.history[g].map(h => h.ALL?.name) ?? []);
  const italy = run.flatMap(r => r.podium.filter(p => p.nation === 'ITA').map(p => ({ r, p }))).reverse();
  const worldsCard = (head: ReactNode) => (
    <section className="ocard" data-full>
      {head}
      <p className="dek">{ski.worlds && wFrom ? `${dayShort(wFrom)} – ${dayShort(Date.parse(ski.worlds.to))}${wFrom > now ? `, in ${Math.round((wFrom - now) / DAY)} days` : ''}. ` : ''}Every medal race, day by day, in Rome time. Colors by discipline; the top row is women, the bottom row men.</p>
      <WorldsGrid races={worlds} now={now} />
    </section>
  );

  return (
    <>
      <Hero id="sci" dek={`${next ? `Next: ${next.place}, ${gLabel(next.gender).toLowerCase()}'s ${next.discipline.toLowerCase()} on ${dayLong(Date.parse(next.start))}. ` : ''}${ski.worlds && wFrom && wFrom > now ? `The World Championships in ${ski.worlds.place} start in ${Math.round((wFrom - now) / DAY)} days.` : ''}`} />
      <ScreenTabs tabs={SKI_TABS} tab={tab} set={setTab} label="Alpine skiing screens" />
      {tab === 'how' ? <HowScreen />
        : tab === 'power' || tab === 'athletes' || tab === 'venues' || tab === 'worlds' || tab === 'history' ? (!season ? <section className="ocard"><p className="dek">Loading the season…</p></section>
          : tab === 'power' ? <PowerScreen d={season} />
          : tab === 'athletes' ? <AthletesScreen d={season} />
          : tab === 'venues' ? <VenuesScreen d={season} cal={ski} />
          : tab === 'worlds' ? <>{worlds.length > 0 && worldsCard(<h2>The programme</h2>)}<WorldsScreen d={season} cal={ski} now={now} /></>
          : <><HistoryScreen d={season} /><SkiPast /></>)
        : tab === 'now' ? <>
          {nextCard}
          {latest.slice(0, 4).map(r => <TopTen key={r.raceid} r={r} />)}
          {standing('women', <h2>Women's World Cup</h2>, 8)}
          {standing('men', <h2>Men's World Cup</h2>, 8)}
          <section className="ocard">
            <h2>Discipline leaders</h2>
            <DisciplineLeaders title="Women" rows={st.women} />
            <DisciplineLeaders title="Men" rows={st.men} />
          </section>
          <NewsCard news={myNews} now={now} shown={4} head={<h2>From the wire</h2>} />
          {worlds.length > 0 && worldsCard(<h2>{ski.worlds!.place} World Championships</h2>)}
          <section className="ocard" data-full>
            <h2>Where the World Cup goes next</h2>
            <p className="dek">Upcoming races by venue. Times are official once FIS publishes them; until then the usual start time is shown with ≈.</p>
            <div className="tm-pair" style={{ gap: 24, alignItems: 'stretch' }}>
              <div className="map f1-map" style={{ minHeight: 420 }}><Theatre open={() => {}} only="sci" initial="atl" /></div>
              <div style={flow(260)}>
                {[...weeks.entries()].map(([venue, list]) => <div key={venue} style={{ breakInside: 'avoid', marginBottom: 12 }}><div className="lab">{venue}</div><div className="olist">{list.map(r => <RaceLine key={r.raceid} r={r} />)}</div></div>)}
              </div>
            </div>
          </section>
          {season && <SeasonScreen d={season} cal={ski} now={now} />}
        </> : <Phased id="sci">
          <HomeTop title="Alpine skiing World Cup" facts={[
            [st.final ? 'Women, champion' : 'Women, leader', <Score key="w">{st.women[0] ? fisName(st.women[0].name) : '–'}</Score>],
            [st.final ? 'Men, champion' : 'Men, leader', <Score key="m">{st.men[0] ? fisName(st.men[0].name) : '–'}</Score>],
            ['World Championships', ski.worlds && wFrom ? `${ski.worlds.place}, ${dayShort(wFrom)} – ${dayShort(Date.parse(ski.worlds.to))}` : 'Not this season'],
          ]} honours={season ? [
            [`${run.filter(r => r.category === 'WC').length}/${races.filter(r => r.category === 'WC').length}`, `World Cup races run in ${label}`],
            ...([['women', "women's"], ['men', "men's"]] as const).flatMap(([g, w]) => (globes(g)[0] ? [[globes(g)[0][1], `big globes, ${globes(g)[0][0]}, the ${w} record`] as [number, string]] : [])),
          ] : []} />
          <Fragment key="next">{nextCard}</Fragment>
          {standing('women', <Head to="now" label="World Cup">Women's World Cup</Head>, 6)}
          {standing('men', <Head to="now" label="World Cup">Men's World Cup</Head>, 6)}
          {latest.length > 0 && (
            <section className="ocard">
              <Head to="now" label="World Cup">Last podiums</Head>
              <div className="olist">{latest.slice(0, 12).map((r, i) => (
                <div key={r.raceid} className="r" data-more={i >= 4 || undefined} style={{ gridTemplateColumns: '78px 1fr' }}>
                  <time>{dayShort(Date.parse(r.start))}</time>
                  <div><b><Chip d={r.discipline} /> {r.place} · {gLabel(r.gender)}</b><small><Score>{r.podium.map(p => `${p.rank}. ${fisLast(p.name)}`).join(' · ')}</Score></small></div>
                </div>
              ))}</div>
            </section>
          )}
          {italy.length > 0 && (
            <section className="ocard">
              <Head to="athletes" label="Athletes">{`Italians on the podium, ${label}`}</Head>
              <div className="olist">{italy.map(({ r, p }, i) => (
                <div key={r.raceid + p.name} className="r" data-more={i >= 4 || undefined} style={{ gridTemplateColumns: '34px 1fr' }}>
                  <time>{['1st', '2nd', '3rd'][p.rank - 1]}</time>
                  <div><b><Score>{fisName(p.name)}</Score></b><small><Chip d={r.discipline} /> {r.place}, {dayShort(Date.parse(r.start))}</small></div>
                </div>
              ))}</div>
            </section>
          )}
          {season && (['women', 'men'] as const).map(g => (
            <section key={g} className="ocard">
              <Head to="history" label="History">{`Most big globes, ${g}`}</Head>
              <Rank first="150px" last="24px" shown={5} color="var(--o-s3)" rows={globes(g).slice(0, 14).map(([n, c]) => ({ k: n, label: n, v: c, title: season.history[g].filter(h => h.ALL?.name === n).map(h => h.year).join(', ') }))} />
            </section>
          ))}
          <NewsCard news={myNews} now={now} shown={4} head={<Head to="now" label="World Cup">Headlines</Head>} />
          {worlds.length > 0 && worldsCard(<Head to="worlds" label="Crans-Montana 2027">{`${ski.worlds!.place} World Championships`}</Head>)}
        </Phased>}
    </>
  );
}

function RaceLine({ r, more }: { r: SkiRace; more?: boolean }) {
  return (
    <div className="r" data-more={more || undefined} style={{ gridTemplateColumns: '78px 1fr' }}>
      <time>{dayShort(Date.parse(r.start))}<small>{r.approxTime ? '≈ ' : ''}{hhmm(Date.parse(r.start))}{r.runs[1] ? ` / ${hhmm(Date.parse(r.runs[1].start))}` : ''}</small></time>
      <div><b><Chip d={r.discipline} /> {gLabel(r.gender)}{more === undefined ? '' : ` · ${r.place}`}</b><small>{r.discipline}</small></div>
    </div>
  );
}

/** The scorers of a race, best first. */
function TopTen({ r }: { r: SkiRaceSummary }) {
  return (
    <section className="ocard">
      <div className="lab"><Chip d={r.discipline} /> {r.place} · {gLabel(r.gender)} · {dayShort(Date.parse(r.start))}</div>
      <table className="otable"><tbody>{r.points.map(([name, nation, p], i) => (
        <tr key={name} className={nation === 'ITA' ? 'me' : ''} data-more={i >= 6 || undefined}><td>{r.podium.find(x => x.name === name)?.rank ?? r.points.findIndex(x => x[2] === p) + 1}</td><td><Score>{fisName(name)}</Score></td><td>{nation}</td><td className="n"><Score>{p}</Score></td></tr>
      ))}</tbody></table>
      <Src>World Cup points · Italians highlighted</Src>
    </section>
  );
}

function DisciplineLeaders({ title, rows }: { title: string; rows: SkiStanding[] }) {
  const top = (k: 'DH' | 'SG' | 'GS' | 'SL') => [...rows].filter(r => r[k]).sort((a, b) => (b[k] ?? 0) - (a[k] ?? 0)).slice(0, 3);
  return (
    <div>
      <div className="lab">{title}</div>
      <table className="otable">
        <tbody>
          {(['DH', 'SG', 'GS', 'SL'] as const).map(k => (
            <tr key={k}><td><Chip d={k === 'DH' ? 'Downhill' : k === 'SG' ? 'Super G' : k === 'GS' ? 'Giant Slalom' : 'Slalom'} /></td>
              <td>{top(k).map((r, i) => <span key={r.name} style={{ marginRight: 10 }}>{i + 1}. <Score>{fisLast(r.name)}</Score> <small style={{ color: 'var(--o-ink3)' }}>{r[k]}</small></span>)}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Day-by-day grid of the championships: women on top, men below, one tile per race. */
function WorldsGrid({ races, now }: { races: SkiRace[]; now: number }) {
  const [ref, W] = useWidth<HTMLDivElement>();
  const first = Date.parse(races[0].start), last = Date.parse(races[races.length - 1].start);
  const days = Math.round((last - first) / DAY) + 1;
  const start0 = new Date(fmt(first, { year: 'numeric', month: '2-digit', day: '2-digit' }).split('/').reverse().join('-') + 'T00:00:00').getTime();
  const col = Math.max(48, (W - 70) / days), H = 150;
  const rowOf = (g: SkiRace['gender']) => (g === 'women' ? 0 : g === 'men' ? 1 : 0.5);
  return (
    <div ref={ref} style={{ overflowX: 'auto' }}>
      <svg viewBox={`0 0 ${70 + col * days} ${H}`} width={Math.max(W, 70 + col * days)} height={H} style={{ display: 'block', fontFamily: 'var(--f-chart)' }}>
        {Array.from({ length: days }, (_, i) => {
          const t = start0 + i * DAY;
          return (
            <g key={i}>
              <text x={70 + col * i + col / 2} y={12} textAnchor="middle" style={{ fill: 'var(--o-ink3)', fontSize: 10 }}>{fmt(t, { weekday: 'short' })}</text>
              <text x={70 + col * i + col / 2} y={26} textAnchor="middle" style={{ fill: 'var(--o-ink)', fontSize: 12, fontWeight: 600 }}>{fmt(t, { day: 'numeric' })}</text>
              <line x1={70 + col * i} x2={70 + col * i} y1={32} y2={H - 4} stroke="var(--o-grid)" />
            </g>
          );
        })}
        <text x={0} y={62} style={{ fill: 'var(--o-ink2)', fontSize: 12 }}>Women</text>
        <text x={0} y={122} style={{ fill: 'var(--o-ink2)', fontSize: 12 }}>Men</text>
        {races.map(r => {
          const t = Date.parse(r.start);
          const i = Math.floor((t - start0) / DAY);
          const y = 38 + rowOf(r.gender) * 58;
          const k = discShort(r.discipline);
          return (
            <g key={r.raceid} opacity={t < now ? 0.5 : 1}>
              <rect x={70 + col * i + 3} y={y} width={col - 6} height={44} rx={6} fill={DISC_COLOR[k] ?? 'var(--o-ink3)'} />
              <text x={70 + col * i + col / 2} y={y + 19} textAnchor="middle" style={{ fill: '#fff', fontWeight: 700, fontSize: 12 }}>{k}</text>
              <text x={70 + col * i + col / 2} y={y + 34} textAnchor="middle" style={{ fill: '#fff', fontSize: 10 }}>{r.approxTime ? '≈' : ''}{hhmm(t)}</text>
              <title>{`${dayShort(t)} · ${gLabel(r.gender)}'s ${r.discipline}${r.results?.[0] ? ` · gold ${r.results[0].name}` : ''}`}</title>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
