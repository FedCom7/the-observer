import { Phased } from '../components/Phased';
import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { SlamArchive } from '../components/Archives';
import { GOLD, HomeTop, Mark, NewsCard, Rank, Src, cut, headTo, ink3, tally } from '../components/cards';
import { useWidth } from '../components/charts';
import { Score } from '../components/common';
import { Hero } from '../components/sheet';
import { ScreenTabs, useTab } from '../components/tabs';
import { useData } from '../core/store';
import { DAY, countdown, dayLong, dayShort } from '../core/time';
import { liveDraw, type DrawMatch, type Slam, type TennisData } from '../sources/tennis';
import { DrawScreen, HowScreen, MatchBox, NATION_NAME, PlayersScreen, PowerScreen, RecordRace, SLAM_ORDER, SlamRuns, SlamsScreen, TENNIS_TABS, TitlesChart, counted, sameName, slamColor, surname, useTennisSeason, type DrawOf, type TennisSeason } from './TennisScreens';

/** Men's tennis: the Grand Slams (dates, draws, live scores), the ATP ranking, the all-time champions. */
export function TennisPage() {
  const { tennis: d, news, now } = useData();
  const live = useLiveDraw(d, now);
  const [tab, setTab] = useTab(TENNIS_TABS);
  const ts = useTennisSeason();
  if (!d) return <Hero id="tennis" dek="Loading the Slams…" />;
  const slams = d.slams;
  const current = slams.find(s => Date.parse(s.start) <= now && now <= Date.parse(s.end) + DAY);
  const next = slams.find(s => Date.parse(s.start) > now);
  const draws = allDraws(d, ts, live);
  const last = [...draws].reverse().find(x => x.matches.some(m => m.round === 'Final' && m.state === 'post'));
  const final = last?.matches.find(m => m.round === 'Final');
  const champ = final?.players.find(p => p.winner);
  const one = d.rankings?.ranks[0];
  const myNews = news.filter(n => n.passion === 'tennis').slice(0, 14);
  const Head = headTo(setTab);
  const titles = tally(counted(d.champions).map(c => c.name));
  const year = last?.year ?? new Date(now).getUTCFullYear();
  const loading = <section className="ocard"><p className="dek">Loading…</p></section>;

  const nextCard = (
    <section className="ocard s-next" data-first>
      <div className="lab">{current ? 'Under way' : 'Next Grand Slam'}</div>
      {(current ?? next) && <SlamCard s={(current ?? next)!} now={now} />}
    </section>
  );
  const finalCard = (head: ReactNode) => final && last && (
    <section className="ocard">
      {head}
      <p className="dek"><Mark c={slamColor(last.slam)} />{last.slam} {last.year}{final.date ? ` · ${dayLong(Date.parse(final.date))}` : ''}{final.court ? ` · ${final.court}` : ''}</p>
      <MatchBox m={final} color={slamColor(last.slam)} big />
    </section>
  );
  const ranking = (head: ReactNode, shown: number) => (
    <section className="ocard">
      {head}
      <RankingBars d={d} shown={shown} />
      <Src>ATP points{d.rankings?.updated ? `, ${dayShort(Date.parse(d.rankings.updated))}` : ''} · arrows: change in a week · Italians in gold · ESPN</Src>
    </section>
  );
  const strip = (
    <section className="ocard" data-full>
      <h2>The Slam calendar</h2>
      <SlamStrip slams={slams} now={now} />
    </section>
  );

  return (
    <>
      <Hero id="tennis" dek={<>
        {current ? `The ${current.name} is under way. ` : next ? `Next Slam: the ${next.name}, from ${dayLong(Date.parse(next.start))}. ` : ''}
        {champ && last ? <Score>{champ.name} won the last one, the {last.slam} {last.year}. </Score> : ''}
        {one ? `${one.name} is world No. 1 with ${one.points.toLocaleString('en-GB')} points.` : ''}
      </>} />
      <ScreenTabs tabs={TENNIS_TABS} tab={tab} set={setTab} label="Tennis screens" />
      {tab === 'how' ? <HowScreen />
        : tab === 'slams' ? <SlamsScreen t={d} />
        : tab === 'history' ? <>
          <section className="ocard"><h2>Most Grand Slam titles</h2><TitlesChart d={d} shown={15} /><Src>French titles before 1925 (club members only) not counted · Wikipedia</Src></section>
          <RecordRace t={d} head={<h2>The race for the record</h2>} />
          <section className="ocard"><h2>By country since 1968</h2><Rank first="130px" shown={12} rows={tally(d.champions.filter(c => c.year >= 1968).map(c => NATION_NAME[c.country ?? ''] ?? c.country)).map(([k, v]) => ({ k, label: k, v, color: k === 'Italy' ? GOLD : undefined }))} /><Src>Champions of the Open era · Wikipedia</Src></section>
          <section className="ocard" data-full><h2>The last fifteen years</h2><RecentChampions d={d} n={15} /><Src>Source: Wikipedia</Src></section>
          <SlamArchive />
        </>
        : tab === 'power' ? (ts ? <PowerScreen s={ts} /> : loading)
        : tab === 'players' ? (ts ? <PlayersScreen s={ts} t={d} /> : loading)
        : tab === 'now' ? <>
          {live && <OnCourt matches={live} now={now} color={slamColor(current?.name ?? '')} />}
          {nextCard}
          {finalCard(<h2>Last Slam final</h2>)}
          <NewsCard news={myNews} now={now} shown={4} head={<h2>From the wire</h2>} />
          {ranking(<h2>ATP ranking</h2>, 10)}
          {draws.length > 0 && <SlamRuns draws={draws} t={d} head={<h2>The top players at the Slams of {year}</h2>} />}
          {strip}
          <DrawScreen draws={draws} live={Boolean(live?.length)} />
        </> : <Phased id="tennis">
          <HomeTop title="Men's Grand Slam tennis" facts={[
            ['World No. 1', one?.name ?? '–'],
            ['Last Slam', <Score key="l">{champ && last ? `${champ.name}, ${last.slam} ${last.year}` : '–'}</Score>],
            [current ? 'Under way' : 'Next Slam', current || next ? `${(current ?? next)!.name}, ${dayShort(Date.parse((current ?? next)!.start))} – ${dayShort(Date.parse((current ?? next)!.end))}` : '–'],
          ]} honours={[
            [d.champions.length, 'Slams played since 1877'],
            ...(titles[0] ? [[titles[0][1], `titles, ${titles[0][0]}, the record`] as [number, string]] : []),
            [d.champions.filter(c => c.country === 'ITA').length, 'Slams won by Italians'],
          ]} />
          {live && <OnCourt key="court" matches={live} now={now} color={slamColor(current?.name ?? '')} />}
          <Fragment key="next">{nextCard}</Fragment>
          {last && <section className="ocard">
            <Head to="now" label="Scores & ranking">The champions of {year}</Head>
            <div className="olist">{draws.filter(x => x.year === year).map(x => {
              const f = x.matches.find(m => m.round === 'Final'), w = f?.players.find(p => p.winner), l = f?.players.find(p => !p.winner);
              return <div key={x.slam} style={{ padding: '7px 0' }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13.5 }}><span><Mark c={slamColor(x.slam)} />{x.slam}</span><Score as="b">{w?.name ?? 'Under way'}</Score></div>
                {w && l && <div style={{ ...ink3, fontSize: 12, textAlign: 'right' }}><Score>beat {l.name} {w.sets.map((s, i) => `${s.g}–${l.sets[i]?.g ?? ''}`).join(' ')}</Score></div>}</div>;
            })}</div>
          </section>}
          {ranking(<Head to="now" label="Scores & ranking">ATP ranking</Head>, 7)}
          {ts?.elo && <section className="ocard">
            <Head to="power" label="Power">The strongest today</Head>
            <Rank first="160px" last="44px" shown={7} rows={ts.elo.rows.slice(0, 16).map(r => ({ k: r.name, label: r.name, v: Math.max(0, r.elo - 1700), text: r.elo.toFixed(0), color: d.rankings?.ranks.some(x => x.country === 'ITA' && sameName(x.name, r.name)) ? GOLD : undefined }))} />
            <Src>Elo rating: wins weighed by the opponent; bars from 1,700 · Tennis Abstract</Src>
          </section>}
          <Italians d={d} head={<Head to="players" label="Players">Italians in the top 100</Head>} />
          <section className="ocard"><Head to="history" label="History">Most Grand Slam titles</Head><TitlesChart d={d} shown={8} /></section>
          <NewsCard news={myNews} now={now} shown={4} head={<Head to="now" label="Scores & ranking">Headlines</Head>} />
          <RecordRace t={d} head={<Head to="history" label="History">The race for the record</Head>} />
          {strip}
          <section className="ocard" data-full><Head to="slams" label="The Slams">The last ten years</Head><RecentChampions d={d} n={10} /></section>
        </Phased>}
    </>
  );
}

/** Every draw at hand, oldest first; the Slam under way with its live scores. */
function allDraws(d: TennisData, ts: TennisSeason | null, live: DrawMatch[] | null): DrawOf[] {
  const by = new Map<string, DrawOf>(Object.values(ts?.draws ?? {}).map(x => [`${x.year}${x.slam}`, x]));
  const s = d.draw?.slam;
  if (d.draw && s) by.set(`${s.year}${s.name}`, { slam: s.name, year: s.year, surface: s.surface, start: s.start, matches: d.draw.matches });
  const all = [...by.values()].sort((a, b) => a.start.localeCompare(b.start));
  const cur = all.at(-1);
  if (cur && live?.length && s && cur.slam === s.name) cur.matches = mergeDraw(cur.matches, live);
  return all;
}

/** While a Slam is on, the draw refreshes every minute straight from ESPN. */
function useLiveDraw(d: TennisData | undefined, now: number) {
  const [live, setLive] = useState<DrawMatch[] | null>(null);
  const current = d?.slams.find(s => Date.parse(s.start) <= now && now <= Date.parse(s.end) + DAY);
  const key = current ? `${current.key}${current.year}` : null;
  useEffect(() => {
    if (!key) return;
    let on = true;
    const tick = () => liveDraw(new Date().toISOString().slice(0, 10)).then(m => on && m.length && setLive(m)).catch(() => {});
    tick();
    const t = setInterval(tick, 60e3);
    return () => { on = false; clearInterval(t); };
  }, [key]);
  return key ? live : null;
}

const mergeDraw = (base: DrawMatch[], live: DrawMatch[]) => {
  const by = new Map(base.map(m => [m.id, m]));
  for (const m of live) by.set(m.id, m);
  return [...by.values()].sort((a, b) => a.r - b.r);
};

/** The matches being played now and those of the next 24 hours, while a Slam is on. */
function OnCourt({ matches, now, color }: { matches: DrawMatch[]; now: number; color: string }) {
  const at = (m: DrawMatch) => Date.parse(m.date ?? '');
  const list = [...matches.filter(m => m.state === 'in'), ...matches.filter(m => m.state === 'pre' && at(m) > now - 6 * 3600e3 && at(m) < now + DAY).sort((a, b) => at(a) - at(b))].slice(0, 32);
  if (!list.length) return null;
  return (
    <section className="ocard" data-full>
      <h2>On court and coming up</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 8 }}>{list.map(m => <MatchBox key={m.id} m={m} color={color} />)}</div>
      <Src>Refreshed every minute · times in Rome · ESPN</Src>
    </section>
  );
}

function SlamCard({ s, now }: { s: Slam; now: number }) {
  const t = Date.parse(s.start);
  return (
    <>
      <h3 style={{ margin: 0 }}><Mark c={slamColor(s.name)} />{s.name} {s.year}</h3>
      <div className="when">{dayShort(t)} – {dayShort(Date.parse(s.end))}</div>
      <div className="when">{s.place} · {s.surface.toLowerCase()} courts</div>
      <div className="s-cd">{t > now ? countdown(t - now) : 'Under way'}<small>{t > now ? 'until day one' : `final ${dayLong(Date.parse(s.end))}`}</small></div>
    </>
  );
}

function SlamStrip({ slams, now }: { slams: Slam[]; now: number }) {
  const [ref, W] = useWidth<HTMLDivElement>();
  // From the last Slam played to the end of the calendar known
  const first = Math.max(0, slams.findIndex(s => Date.parse(s.end) > now) - 2);
  const list = slams.slice(first);
  if (!list.length) return null;
  const t0 = Date.parse(list[0].start) - 12 * DAY, t1 = Date.parse(list[list.length - 1].end) + 12 * DAY;
  const x = (t: number) => 8 + ((t - t0) / (t1 - t0)) * (W - 16);
  // On a phone neighbouring Slams are too close for one row of names: they alternate above and below
  const narrow = W < 640, H = narrow ? 76 : 70;
  return (
    <div ref={ref} className="ochart">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img" aria-label="Grand Slam calendar">
        <line x1={8} x2={W - 8} y1={34} y2={34} stroke="var(--o-grid)" strokeWidth={2} />
        {now > t0 && now < t1 && <><line x1={x(now)} x2={x(now)} y1={26} y2={54} stroke="var(--o-ink)" strokeDasharray="2 3" /><text x={x(now)} y={66} textAnchor="middle" style={{ fontSize: 10.5 }}>today</text></>}
        {list.map((s, i) => {
          const a = x(Date.parse(s.start)), b = x(Date.parse(s.end));
          const up = i % 2 === 0, end = a > W - 90;
          const tx = end ? W : a, anchor = end ? 'end' : 'start';
          return (
            <g key={s.key + s.year} opacity={Date.parse(s.end) < now ? 0.45 : 1}>
              <rect x={a} y={28} width={Math.max(6, b - a)} height={12} rx={4} fill={slamColor(s.name)}><title>{`${s.name} ${s.year} · ${dayShort(Date.parse(s.start))} – ${dayShort(Date.parse(s.end))}`}</title></rect>
              <text x={tx} y={narrow ? (up ? 11 : 55) : 20} textAnchor={anchor} style={{ fontSize: 11, fill: 'var(--o-ink)', fontWeight: 600 }}>{narrow ? s.short : s.name} {String(s.year).slice(2)}</text>
              <text x={tx} y={narrow ? (up ? 23 : 68) : 56} textAnchor={anchor} style={{ fontSize: 10.5 }}>{dayShort(Date.parse(s.start)).split(' ').slice(1).join(' ')}{narrow ? '' : ` – ${dayShort(Date.parse(s.end)).split(' ').slice(1).join(' ')}`}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function RankingBars({ d, shown }: { d: TennisData; shown: number }) {
  return <Rank first="185px" last="84px" shown={shown} rows={(d.rankings?.ranks ?? []).slice(0, 20).map(r => {
    const mv = r.prev - r.rank;
    return { k: r.id, v: r.points, color: r.country === 'ITA' ? GOLD : undefined,
      label: <><span style={{ ...ink3, display: 'inline-block', width: 20 }}>{r.rank}</span>{r.name} <small style={ink3}>{r.country}</small></>,
      text: <>{r.points.toLocaleString('en-GB')}<small style={{ display: 'inline-block', width: 28, color: mv > 0 ? 'var(--o-s3)' : mv < 0 ? 'var(--o-s2)' : 'var(--o-ink3)' }}>{mv > 0 ? `▲${mv}` : mv < 0 ? `▼${-mv}` : '–'}</small></> };
  })} />;
}

function Italians({ d, head }: { d: TennisData; head: ReactNode }) {
  const rows = (d.rankings?.ranks ?? []).filter(r => r.country === 'ITA');
  if (!rows.length) return null;
  return <section className="ocard">{head}<Rank first="185px" last="54px" color={GOLD} shown={8} rows={rows.map(r => ({ k: r.id, label: <><span style={{ ...ink3, display: 'inline-block', width: 24 }}>{r.rank}</span>{r.name}</>, v: r.points, text: r.points.toLocaleString('en-GB') }))} /><Src>ATP points · ESPN</Src></section>;
}

function RecentChampions({ d, n }: { d: TennisData; n: number }) {
  const years = [...new Set(d.champions.map(c => c.year))].sort((a, b) => b - a).slice(0, n);
  return (
    <div style={{ overflowX: 'auto' }}><table className="otable">
      <thead><tr><th>Year</th>{SLAM_ORDER.map(s => <th key={s}><Mark c={slamColor(s)} />{s}</th>)}</tr></thead>
      <tbody>{years.map(y => (
        <tr key={y}><td><b>{y}</b></td>{SLAM_ORDER.map(s => { const c = d.champions.find(x => x.year === y && x.slam === s); return <td key={s} style={cut}><Score>{c ? <>{surname(c.name)} <small style={ink3}>{c.country}</small></> : '–'}</Score></td>; })}</tr>
      ))}</tbody>
    </table></div>
  );
}
