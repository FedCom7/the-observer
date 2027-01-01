import { Phased } from '../components/Phased';
import { Fragment, useState, type ReactNode } from 'react';
import { ClassicsPast, FeederPast, VendeePast, WrcPast } from '../components/Archives';
import { flow, headTo, HomeTop, ink3, line, NewsCard, Rank, Src, tally } from '../components/cards';
import { MultiLine, useGrow, useWidth } from '../components/charts';
import { Score, Tbc } from '../components/common';
import { evenGrid } from '../components/evenGrid';
import { Chips, ScreenTabs, useTab } from '../components/tabs';
import { Theatre } from '../components/Theatre';
import { FeederSplit, FeederTable, makeInk, MORE_TABS, MotoGPScreen, useMoreSeason, WrcSurfaces, type MoreSeason } from './MoreScreens';
import { Hero } from '../components/sheet';
import { useData } from '../core/store';
import { DAY, countdown, dayLong, dayShort, hhmm } from '../core/time';
import { raceDay } from '../sources/more';
import type { Classic, Feeder, MgpRound, MgpSession, MoreData, MotoGP, Vendee, Wrc } from '../sources/more';

const COLORS = ['var(--o-s1)', 'var(--o-s2)', 'var(--o-s3)', 'var(--o-s4)', 'var(--oc-cul)'];
const SURFACE: Record<string, string> = { Gravel: 'var(--o-s3)', Tarmac: 'var(--o-s1)', Snow: 'var(--o-s2)', Mixed: 'var(--o-s4)' };
export const surname = (n: string) => n.replace(/,? (Jr\.?|Sr\.?|II|III)$/, '').match(/ ((?:Di |De |Van |von )?\S+)$/)?.[1] ?? n;
/** Surnames, with the initial where two riders share one (the Marquez brothers). */
const surnames = (names: string[]) => names.map(n => (names.filter(x => surname(x) === surname(n)).length > 1 ? `${n[0]}. ${surname(n)}` : surname(n)));

/** The series that do not need a page of their own: MotoGP, F2, F3, WRC, the two 500s, the Vendée Globe. */
export function MorePage() {
  const { more, events, news, now } = useData();
  const [tab, setTab] = useTab(MORE_TABS);
  const mseason = useMoreSeason(tab === 'motogp' || tab === 'home');
  if (!more) return <Hero id="more" dek="Loading…" />;
  const upcoming = events.filter(e => e.passion === 'more' && e.start > now - 2 * 3600e3).slice(0, 14);
  const next = upcoming[0];
  const big = [...more.classics.map(c => ({ name: c.name, next: c.next })), ...(more.vendee ? [{ name: 'Vendée Globe', next: more.vendee.next }] : [])]
    .sort((a, b) => Date.parse(a.next.start) - Date.parse(b.next.start));
  const g = more.motogp;
  const myNews = news.filter(n => n.passion === 'more').slice(0, 16);
  const Head = headTo(setTab);

  const nextCard = (
    <section className="ocard s-next" data-first>
      <div className="lab">Next up</div>
      {next ? (
        <>
          <h3>{next.title}</h3>
          <div className="when">{dayLong(next.start)} · {next.approx ? '≈ ' : ''}{hhmm(next.start)} Rome{next.place ? ` · ${next.place}` : ''}</div>
          <div className="s-cd">{next.start > now ? countdown(next.start - now) : 'Under way'}<small>T-minus</small></div>
        </>
      ) : <div>Nothing scheduled.</div>}
    </section>
  );
  const bigDays = (head: ReactNode) => (
    <section className="ocard">
      {head}
      <div className="olist">
        {big.map(b => (
          <div key={b.name} className="r" style={{ gridTemplateColumns: '1fr auto' }}>
            <div><b>{b.name} {b.next.year}</b><Tbc e={b.next} /><small>{dayLong(Date.parse(b.next.start))}{b.next.approxTime ? '' : ` · ${hhmm(Date.parse(b.next.start))}`}</small></div>
            <span className="x" style={{ fontSize: 15, fontWeight: 600, color: 'var(--o-ink)' }}>{Math.max(0, Math.ceil((Date.parse(b.next.start) - now) / DAY))} days</span>
          </div>
        ))}
      </div>
    </section>
  );
  const coming = (n: number, head: ReactNode) => (
    <section className="ocard">
      {head}
      <div className="olist">
        {upcoming.map((e, i) => (
          <div key={e.id} className="r" data-more={i >= n || undefined}>
            <time>{dayShort(e.start)}<small>{e.approx ? '≈ ' : ''}{hhmm(e.start)}</small></time>
            <div><b>{e.title}</b><Tbc e={e} /><small>{e.sub}</small></div>
            <span className="x">{e.start > now ? `in ${countdown(e.start - now)}` : 'live'}</span>
          </div>
        ))}
      </div>
    </section>
  );
  const map = (
    <section className="ocard" data-full>
      <h2>Where the next races are</h2>
      <div className="map f1-map" style={{ minHeight: 420 }}><Theatre open={() => {}} only="more" initial="world" /></div>
    </section>
  );

  return (
    <>
      <Hero id="more" dek={<>{next ? <>Next: {next.title}, {dayLong(next.start)}. </> : null}{big.map(b => `${b.name} ${b.next.tbc ? 'expected' : 'on'} ${dayShort(Date.parse(b.next.start))} ${b.next.year}`).join(' · ')}.</>} />
      <ScreenTabs tabs={MORE_TABS} tab={tab} set={setTab} label="More Sports screens" />
      {tab === 'motogp' ? <>{g && <MotoGpCards g={g} s={mseason} now={now} />}{mseason ? <MotoGPScreen s={mseason} more={more} /> : <section className="ocard"><p className="dek">Loading…</p></section>}</>
        : tab === 'feeder' ? <><FeederScreen more={more} now={now} /><FeederPast /></>
        : tab === 'wrc' ? <><WrcScreen more={more} now={now} /><WrcPast /></>
        : tab === 'classics' ? <><ClassicsScreen more={more} now={now} /><ClassicsPast /></>
        : tab === 'vendee' ? <>{more.vendee && <VendeeScreen v={more.vendee} now={now} />}<VendeePast /></>
        : tab === 'now' ? <>
          {nextCard}
          {bigDays(<div className="lab">The big days</div>)}
          {g && <MotoGpTitle g={g} now={now} />}
          {coming(7, <><h2>Coming up</h2><p className="dek">Races across the series, in Rome time.</p></>)}
          <NewsCard news={myNews} now={now} shown={7} head={<h2>From the wire</h2>} />
          {more.wrc && <NextRally w={more.wrc} now={now} />}
          {[more.f2, more.f3].map(f => f && <NextFeeder key={f.series} f={f} now={now} />)}
          {g && <MotoGpWeekend g={g} now={now} />}
          {map}
        </> : <Phased id="more">
          <HomeTop title="More Sports" facts={[['Motorcycles', 'MotoGP, Moto2, Moto3'], ['Towards Formula 1', 'Formula 2, Formula 3'], ['Rallies', 'WRC'], ['Ovals', 'Indianapolis 500, Daytona 500'], ['Ocean', 'Vendée Globe']]} />
          <Fragment key="next">{nextCard}</Fragment>
          {g && <Riders g={g} shown={8} head={<Head to="motogp" label="MotoGP">MotoGP riders, {g.season}</Head>} />}
          {mseason && <Makes s={mseason} head={<Head to="motogp" label="MotoGP">MotoGP manufacturers, {mseason.year}</Head>} />}
          {[more.f2, more.f3].map(f => f && <FeederPoints key={f.series} f={f} shown={5} head={<Head to="feeder" label="F2 & F3">Formula {f.series.slice(1)}, {f.season}</Head>} />)}
          {more.wrc && <WrcPoints w={more.wrc} shown={7} head={<Head to="wrc" label="WRC">World Rally Championship, {more.wrc.season}</Head>} />}
          {more.classics.map(c => <ClassicWinners key={c.id} c={c} head={<Head to="classics" label="Indy & Daytona">{c.name}</Head>} />)}
          {more.vendee && <VendeeRecent v={more.vendee} head={<Head to="vendee" label="Vendée Globe">Vendée Globe</Head>} />}
          {bigDays(<Head to="now" label="Coming up">The big days</Head>)}
          {coming(4, <Head to="now" label="Coming up">Coming up</Head>)}
          <NewsCard news={myNews} now={now} shown={4} head={<Head to="now" label="Coming up">Headlines</Head>} />
        </Phased>}
    </>
  );
}

// ---------- MotoGP ----------
const raceOf = (r: MgpRound, key = 'RAC') => r.sessions.find(s => s.cls === 'MotoGP' && s.key === key);

function MotoGpTitle({ g, now }: { g: MotoGP; now: number }) {
  const [p1, p2] = g.riders;
  const left = g.rounds.flatMap(r => r.sessions).filter(s => s.cls === 'MotoGP' && Date.parse(s.start) > now);
  const maxLeft = left.filter(s => s.key === 'RAC').length * 25 + left.filter(s => s.key === 'SPR').length * 12;
  const gap = p1 && p2 ? p1.points - p2.points : 0;
  return (
    <section className="ocard">
      <div className="lab">MotoGP title fight · {g.season}</div>
      {p1 && (
        <>
          <div className="kpis">
            <div className="kpi"><Score as="b">{p1.points}</Score><span>{surname(p1.name)}</span></div>
            <div className="kpi"><Score as="b">+{gap}</Score><span>Gap to {p2 ? surname(p2.name) : 'P2'}</span></div>
            <div className="kpi"><b>{maxLeft}</b><span>Points left</span></div>
          </div>
          <p className="dek" style={{ marginTop: 10 }}>{maxLeft === 0 ? `${p1.name} is the ${g.season} champion.` : gap > maxLeft ? `${p1.name} has the title won.` : gap > maxLeft - 37 ? `${surname(p1.name)} can clinch the title at the next round.` : `${maxLeft} points still on the table.`}</p>
        </>
      )}
    </section>
  );
}

/** The weekend under way or the next one, every session of the three classes. */
export function MotoGpWeekend({ g, now }: { g: MotoGP; now: number }) {
  const weekend = [...g.rounds, ...(g.next?.rounds ?? [])].find(r => now <= Date.parse(r.end) + 1.5 * DAY) ?? null;
  if (!weekend) return null;
  const ofNext = Boolean(g.next?.rounds.includes(weekend));
  return (
    <section className="ocard" data-full>
      <h2>MotoGP · {weekend.name}</h2>
      <p className="dek">{ofNext ? `${g.next!.season} season, round` : 'Round'} {weekend.round} of {(ofNext ? g.next!.rounds : g.rounds).length}, {weekend.circuit}. {weekend.sessions.length ? 'Every session of the three classes in Rome time; MotoGP in bold.' : `From ${dayLong(Date.parse(weekend.start))} to ${dayLong(Date.parse(weekend.end))}; session times not published yet.`}</p>
      <MgpWeekend r={weekend} now={now} />
      <div className="osrc">Source: motogp.com</div>
    </section>
  );
}

const Riders = ({ g, head, shown }: { g: MotoGP; head: ReactNode; shown: number }) => (
  <section className="ocard">{head}<Rank shown={shown} first="120px" rows={g.riders.slice(0, 20).map((r, i, a) => ({ k: r.name, label: surnames(a.map(x => x.name))[i], title: `${r.name}, ${r.team}: ${r.wins} wins`, v: r.points, color: makeInk(r.constructor) }))} /><Src>Points, in the colour of the bike. Source: motogp.com</Src></section>
);
const Makes = ({ s, head }: { s: MoreSeason; head: ReactNode }) => (
  <section className="ocard">{head}<Rank first="90px" last="48px" rows={s.makes.map(m => ({ k: m.make, label: m.make, v: m.total, title: `${m.wins} wins`, color: makeInk(m.make) }))} /><Src>Points of all of each make's riders, sprints included. Source: MotoGP results</Src></section>
);

/** The MotoGP season at a glance, before every classification. */
function MotoGpCards({ g, s, now }: { g: MotoGP; s: MoreSeason | null; now: number }) {
  const [pick, setPick] = useState<number | null>(null);
  const cal = g.next && (pick ?? g.next.season) === g.next.season ? g.next : g;
  const done = g.rounds.filter(r => r.results?.race?.length || r.results?.sprint?.length);
  const winners = (k: 'race' | 'sprint') => tally(g.rounds.map(r => r.results?.[k]?.[0]?.name)).map(([n, v]) => ({ k: n, label: n, v, color: makeInk(g.riders.find(r => r.name === n)?.constructor ?? '') }));
  return (
    <>
      <MotoGpTitle g={g} now={now} />
      <Riders g={g} shown={12} head={<h2>Riders, {g.season}</h2>} />
      {(['moto2', 'moto3'] as const).map(k => <section key={k} className="ocard"><h2>{k === 'moto2' ? 'Moto2' : 'Moto3'}, {g.season}</h2><Rank first="130px" last="44px" rows={g[k].map(r => ({ k: r.name, label: r.name, v: r.points }))} /><Src>Points. Source: motogp.com</Src></section>)}
      {s && <Makes s={s} head={<h2>Manufacturers, {s.year}</h2>} />}
      <section className="ocard"><h2>Grand Prix wins, {g.season}</h2><Rank shown={5} first="160px" rows={winners('race')} /><Src>In the colour of the bike. Source: motogp.com</Src></section>
      <section className="ocard"><h2>Sprint wins, {g.season}</h2><Rank shown={5} first="160px" rows={winners('sprint')} /><Src>In the colour of the bike. Source: motogp.com</Src></section>
      <section className="ocard" data-full>
        <h2>The {cal.season} calendar{cal === g ? ', with the winners' : ''}</h2>
        {g.next && <Chips label="MotoGP season" items={[{ k: g.next.season, label: String(g.next.season) }, { k: g.season, label: String(g.season) }]} value={cal.season} set={setPick} />}
        <div style={flow(300)}>
          {cal.rounds.map(r => {
            const t = Date.parse(raceOf(r)?.start ?? raceDay(r));
            return (
              <div key={r.id} style={{ ...line, breakInside: 'avoid', gridTemplateColumns: '76px minmax(0, 1fr)', opacity: t < now && cal !== g ? 0.6 : 1 }}>
                <span style={{ ...ink3, fontSize: 11.5 }}>R{r.round}<br />{dayShort(t)}</span>
                <span><b style={{ fontWeight: 600 }}>{r.name}</b><br /><small style={ink3}>{done.includes(r) ? <Score>{r.results!.race[0] ? `Race ${r.results!.race[0].name}` : r.results!.cancelled ? 'Race cancelled' : 'Race: result missing at the source'}{r.results!.sprint[0] ? ` · Sprint ${r.results!.sprint[0].name}` : ''}</Score> : r.circuit}</small></span>
              </div>
            );
          })}
        </div>
        <Src>Source: motogp.com</Src>
      </section>
      <MotoGpWeekend g={g} now={now} />
    </>
  );
}

function MgpWeekend({ r, now }: { r: MgpRound; now: number }) {
  const days = new Map<string, MgpSession[]>();
  r.sessions.forEach(s => { const k = dayLong(Date.parse(s.start)); days.set(k, [...(days.get(k) ?? []), s]); });
  return (
    <div style={flow(230, '4')}>
      {[...days.entries()].map(([day, list]) => (
        <div key={day} style={{ marginBottom: 10 }}>
          <div className="lab" style={{ breakAfter: 'avoid' }}>{day}</div>
          <div className="olist">
            {list.map(s => {
              const t = Date.parse(s.start), top = s.cls === 'MotoGP';
              const win = top && s.key === 'RAC' ? r.results?.race?.[0] : top && s.key === 'SPR' ? r.results?.sprint?.[0] : undefined;
              return (
                <div key={s.cls + s.key} className={`r${t < now ? ' past' : ''}`} style={{ gridTemplateColumns: '48px 1fr', opacity: top ? 1 : 0.7, breakInside: 'avoid' }}>
                  <time>{hhmm(t)}</time>
                  <div>{top ? <b>{s.cls} · {s.name}</b> : <span>{s.cls} · {s.name}</span>}{win && <small><Score>Won by {win.name}</Score></small>}</div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

// ---------- Formula 2 and 3 ----------
const nextRound = (f: Feeder, now: number) => f.rounds.find(r => r.end && Date.parse(r.end) + DAY > now);
const FeederPoints = ({ f, head, shown }: { f: Feeder; head: ReactNode; shown: number }) => (
  <section className="ocard">{head}<Rank shown={shown} rows={f.drivers.slice(0, 16).map(d => ({ k: d.name, label: d.name, v: d.points }))} /><Src>Points. Source: fiaformula{f.series.slice(1)}.com</Src></section>
);

function NextFeeder({ f, now }: { f: Feeder; now: number }) {
  const r = nextRound(f, now) ?? f.next?.rounds.find(x => x.end && Date.parse(x.end) + DAY > now);
  if (!r) return null;
  return (
    <section className="ocard">
      <div className="lab">Formula {f.series.slice(1)} · next weekend</div>
      <h3 style={{ margin: '0 0 2px', fontSize: 17 }}>{r.name}</h3>
      <div className="when" style={{ fontSize: 13, color: 'var(--o-ink2)' }}>Round {r.round}{r.start && r.end ? ` · ${dayShort(Date.parse(r.start))} – ${dayShort(Date.parse(r.end))}` : ''}</div>
      {r.sessions.length > 0 && <div className="olist">{r.sessions.map(s => <div key={s.name} className={`r${Date.parse(s.start) < now ? ' past' : ''}`} style={{ gridTemplateColumns: '110px 1fr' }}><time>{dayShort(Date.parse(s.start))}<small>{hhmm(Date.parse(s.start))}</small></time><div><b>{s.name}</b></div></div>)}</div>}
    </section>
  );
}

export function FeederScreen({ more, now }: { more: MoreData; now: number }) {
  const [pick, setPick] = useState<'F2' | 'F3'>('F2');
  const f = pick === 'F3' ? more.f3 : more.f2;
  // Races already run: the columns where someone scored
  const ran = f ? f.races.map((_, i) => i).filter(i => f.drivers.some(d => d.perRace[i] !== null)) : [];
  const series = f?.drivers.slice(0, 5).map((d, k) => { let acc = 0; return { name: d.name, color: COLORS[k], values: ran.map(i => (acc += d.perRace[i] ?? 0)) }; }) ?? [];
  const next = f ? nextRound(f, now) : undefined, coming = f && !next ? f.next?.rounds ?? [] : f?.rounds ?? [];
  return (
    <>
      <section className="ocard" data-full>
        <h2>Formula {pick.slice(1)}{f ? `, ${f.season}` : ''}</h2>
        <Chips label="Series" items={[{ k: 'F2' as const, label: 'Formula 2' }, { k: 'F3' as const, label: 'Formula 3' }]} value={pick} set={setPick} />
        {f ? <p className="dek">{!next ? <>Season complete. <Score>{f.drivers[0]?.name} is the champion with {f.drivers[0]?.points} points.</Score>{coming[0]?.start ? ` The ${f.next!.season} season starts in ${coming[0].name} on ${dayLong(Date.parse(coming[0].start))}.` : ''}</> : <>Round {next.round} of {f.rounds.length}: {next.name}, {next.city}{next.start ? `, ${dayShort(Date.parse(next.start))}` : ''}.</>} Each weekend has a short sprint race (the top of the qualifying order reversed: ten in F2, twelve in F3) and a longer feature race (from pole, with a pit stop).</p> : <p className="dek">No data.</p>}
      </section>
      {f && <>
        <FeederPoints f={f} shown={10} head={<h2>Standings, {f.season}</h2>} />
        {ran.length > 1 && <section className="ocard" data-wide><h2>The title race</h2><p className="dek">Points race by race, sprint and feature, for the top five.</p><MultiLine steps={ran.map((_, i) => String(i + 1))} series={series} unit="points" /><Src>Source: fiaformula{f.series.slice(1)}.com</Src></section>}
        {next && <NextFeeder f={f} now={now} />}
        <FeederSplit f={f} />
        {coming.length > 0 && <section className="ocard" data-full>
          <h2>The {next ? f.season : f.next!.season} calendar</h2>
          <div style={evenGrid(coming.length, [7, 6, 5, 4], 150)}>
            {coming.map(r => <div key={r.round} style={{ fontSize: 13, padding: '5px 0', borderTop: '1px solid var(--o-line)' }}><span style={ink3}>R{r.round} · {r.start && r.end ? `${dayShort(Date.parse(r.start)).replace(/^\S+ /, '')} – ${dayShort(Date.parse(r.end)).replace(/^\S+ /, '')}` : ''}</span><br /><b>{r.name}</b></div>)}
          </div>
          <Src>Source: {next ? `fiaformula${f.series.slice(1)}.com` : 'Wikipedia'}</Src>
        </section>}
        <FeederTable f={f} />
      </>}
    </>
  );
}

// ---------- WRC ----------
const nextRally = (w: Wrc, now: number) => [...w.rounds, ...(w.next?.rounds ?? [])].find(r => Date.parse(r.end) + DAY > now);
function NextRally({ w, now, big }: { w: Wrc; now: number; big?: boolean }) {
  const r = nextRally(w, now);
  if (!r) return null;
  const t = Date.parse(r.start);
  return (
    <section className={`ocard${big ? ' s-next' : ''}`} data-first={big || undefined}>
      <div className="lab">WRC · {t > now ? 'next rally' : 'under way'}</div>
      <h3 style={big ? undefined : { margin: '0 0 2px', fontSize: 17 }}>{r.name}</h3>
      <div className="when" style={{ fontSize: 13, color: 'var(--o-ink2)' }}>{dayShort(t)} – {dayShort(Date.parse(r.end))} · {r.surface} · {r.hq}</div>
      {big && t > now && <div className="s-cd">{countdown(t - now)}<small>T-minus</small></div>}
    </section>
  );
}
const WrcPoints = ({ w, head, shown }: { w: Wrc; head: ReactNode; shown: number }) => (
  <section className="ocard">{head}<Rank shown={shown} rows={w.drivers.map(d => ({ k: d.name, label: <>{d.name} <small style={ink3}>{d.nation}</small></>, v: d.points }))} first="170px" /><Src>Points. Source: Wikipedia</Src></section>
);

export function WrcScreen({ more, now }: { more: MoreData; now: number }) {
  const w = more.wrc;
  const [pick, setPick] = useState<number | null>(null);
  if (!w) return <section className="ocard"><p className="dek">No data.</p></section>;
  const cal = w.next && (pick ?? w.next.season) === w.next.season ? w.next : w;
  const won = w.rounds.filter(r => r.winner), count = tally(won.map(r => r.winner!.driver));
  return (
    <>
      <NextRally w={w} now={now} big />
      <WrcPoints w={w} shown={10} head={<h2>Drivers' championship, {w.season}</h2>} />
      <WrcSurfaces w={w} />
      <section className="ocard"><h2>Rally wins, {w.season}</h2><Rank rows={count.map(([k, v]) => ({ k, label: k, v }))} /><Src>Source: Wikipedia</Src></section>
      {/* "WRT2" is the same team entering a further car */}
      <section className="ocard"><h2>Wins by team, {w.season}</h2><Rank first="200px" rows={tally(won.map(r => r.winner!.team.replace(/WRT2$/, 'WRT'))).map(([k, v]) => ({ k, label: k, v }))} /><Src>Source: Wikipedia</Src></section>
      <section className="ocard"><h2>The surfaces of {cal.season}</h2><Rank first="90px" rows={tally(cal.rounds.map(r => r.surface)).map(([k, v]) => ({ k, label: k, v, color: SURFACE[k] }))} /><Src>Rallies on each surface. Source: Wikipedia</Src></section>
      <section className="ocard" data-full>
        <h2>The {cal.season} calendar{cal === w ? ', with the winners' : ''}</h2>
        {w.next && <Chips label="WRC season" items={[{ k: w.next.season, label: String(w.next.season) }, { k: w.season, label: String(w.season) }]} value={cal.season} set={setPick} />}
        <div style={flow(340)}>
          {cal.rounds.map(r => (
            <div key={r.round} style={{ ...line, breakInside: 'avoid', gridTemplateColumns: '76px minmax(0, 1fr) auto' }}>
              <span style={{ ...ink3, fontSize: 11.5 }}>R{r.round}<br />{dayShort(Date.parse(r.start))}</span>
              <span><b style={{ fontWeight: 600 }}>{r.name}</b><br /><small style={ink3}>{r.winner ? <Score>{r.winner.driver} / {r.winner.codriver}</Score> : r.hq}</small></span>
              <small style={ink3}><i style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 2, background: SURFACE[r.surface] ?? 'var(--o-ink3)', marginRight: 5 }} />{r.surface}</small>
            </div>
          ))}
        </div>
        <Src>Source: Wikipedia</Src>
      </section>
    </>
  );
}

// ---------- The two 500s ----------
const ClassicWinners = ({ c, head }: { c: Classic; head: ReactNode }) => (
  <section className="ocard">{head}
    {c.past.slice(0, 3).map(p => <div key={p.year} style={{ ...line, gridTemplateColumns: '40px minmax(0, 1fr)' }}><b style={{ color: 'var(--o-gold)', fontSize: 12 }}>{p.year}</b><Score><b style={{ fontWeight: 600 }}>{p.podium[0]?.name}</b> <small style={ink3}>{p.podium[0]?.nation}</small></Score></div>)}
    <Src>Source: ESPN</Src>
  </section>
);

export function ClassicsScreen({ more, now }: { more: MoreData; now: number }) {
  return (
    <section className="ocard" data-full>
      <div className="tm-pair" style={{ gap: 32 }}>
        {more.classics.map(c => {
          const t = Date.parse(c.next.start), nations = tally(c.past.map(p => p.podium[0]?.nation));
          return (
            <div key={c.id} className="s-next">
              <div className="lab">{c.name}</div>
              <h3>{c.next.year} · {dayLong(t)}<Tbc e={c.next} /></h3>
              <div className="when">{c.place} · green flag ≈ {hhmm(t)} Rome</div>
              <div className="s-cd">{t > now ? countdown(t - now) : 'Race day'}<small>T-minus</small></div>
              <p className="dek" style={{ margin: '10px 0' }}>{c.id === 'indy500' ? '200 laps of the 2.5-mile oval, 33 cars in rows of three: the biggest single-day sporting event in the world.' : "200 laps of the 2.5-mile superspeedway: NASCAR's season opener and its most prestigious race."}</p>
              <table className="otable" style={{ fontSize: 12.5 }}><thead><tr><th>Year</th><th>Winner</th><th>Second</th><th>Third</th></tr></thead>
                <tbody>{c.past.map(p => <tr key={p.year}><td>{p.year}</td><td><Score><b>{p.podium[0]?.name}</b> <small style={ink3}>{p.podium[0]?.nation}</small></Score></td><td><Score>{p.podium[1]?.name}</Score></td><td><Score>{p.podium[2]?.name}</Score></td></tr>)}</tbody></table>
              <p className="dek" style={{ fontSize: 11.5, marginTop: 8 }}>Winners' nations in these years: {nations.map(([n, k]) => `${n} ${k}`).join(', ')}.</p>
            </div>
          );
        })}
      </div>
      <Src>Results: ESPN · dates: Wikipedia</Src>
    </section>
  );
}

// ---------- Vendée Globe ----------
const fmtDays = (d: number) => `${Math.floor(d)} d ${Math.round((d % 1) * 24)} h`;
const VendeeRecent = ({ v, head }: { v: Vendee; head: ReactNode }) => (
  <section className="ocard">{head}
    {v.winners.slice(0, 3).map(w => <div key={w.year} style={{ ...line, gridTemplateColumns: '60px minmax(0, 1fr) auto' }}><b style={{ color: 'var(--o-gold)', fontSize: 12 }}>{w.edition}</b><span><b style={{ fontWeight: 600 }}>{w.winner}</b><br /><small style={ink3}>{w.boat}</small></span><small style={ink3}>{w.days ? fmtDays(w.days) : ''}</small></div>)}
    <Src>Source: Wikipedia</Src>
  </section>
);

export function VendeeScreen({ v, now }: { v: Vendee; now: number }) {
  const t = Date.parse(v.next.start), ws = [...v.winners].filter(w => w.days).sort((a, b) => a.year - b.year);
  const fast = ws.reduce((a, w) => (w.days! < a.days! ? w : a), ws[0]);
  return (
    <>
      <section className="ocard s-next" data-first>
        <div className="lab">Vendée Globe {v.next.year}–{String(v.next.year + 1).slice(2)} · the start</div>
        <h3>{dayLong(t)} {v.next.year}<Tbc e={v.next} /></h3>
        <div className="when">{v.place}</div>
        <div className="s-cd">{Math.ceil((t - now) / DAY)} days<small>The organiser confirms the date closer to the race</small></div>
      </section>
      <section className="ocard">
        <h2>The race</h2>
        <p className="dek">Solo, non-stop and without assistance around the world: from Les Sables-d'Olonne down the Atlantic, round the three great capes (Good Hope, Leeuwin, Horn) and back, about 45,000 km, every four years.</p>
        {fast && <p className="dek">The record is {fmtDays(fast.days!)}, by {fast.winner} on {fast.boat} in {fast.edition}. In {ws[0].edition} the winner took {fmtDays(ws[0].days!)}: foiling boats changed the race.</p>}
      </section>
      <section className="ocard" data-wide><h2>Winning time in days</h2><VendeeTimes v={v} /><Src>Source: Wikipedia</Src></section>
      <section className="ocard"><h2>Edition by edition</h2><Rank first="66px" last="78px" rows={ws.map(w => ({ k: w.edition, label: w.edition, title: `${w.winner}, ${w.boat}`, v: w.days!, text: fmtDays(w.days!) }))} /><Src>Winning time. Source: Wikipedia</Src></section>
      <section className="ocard" data-full>
        <h2>Every winner</h2>
        <div style={flow(340)}>{v.winners.map(w => <div key={w.year} style={{ ...line, breakInside: 'avoid', gridTemplateColumns: '60px minmax(0, 1fr) auto' }}><b style={{ color: 'var(--o-gold)', fontSize: 12 }}>{w.edition}</b><span><b style={{ fontWeight: 600 }}>{w.winner}</b> <small style={ink3}>{w.nation}</small><br /><small style={ink3}>{w.boat}</small></span><small style={ink3}>{w.days ? fmtDays(w.days) : '–'}</small></div>)}</div>
        <Src>Source: Wikipedia</Src>
      </section>
    </>
  );
}

/** Winning time of every edition: the race got almost twice as fast in 35 years. */
function VendeeTimes({ v }: { v: Vendee }) {
  const [ref, W] = useWidth<HTMLDivElement>();
  const grow = useGrow(ref);
  const rows = [...v.winners].filter(x => x.days).sort((a, b) => a.year - b.year);
  if (!rows.length) return null;
  // On a phone the winners' names are tilted so they do not run into each other
  const tilt = W < 520;
  const H = (tilt ? 260 : 220) + grow, l = 34, b = tilt ? 80 : 40, t = 18;
  const hi = Math.ceil(Math.max(...rows.map(r => r.days!)) / 20) * 20;
  const band = (W - l) / rows.length, bw = Math.min(34, band * 0.6);
  const y = (d: number) => t + ((hi - d) / hi) * (H - t - b);
  return (
    <div ref={ref} className="ochart" data-grow={grow}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img" aria-label="Vendée Globe winning times">
        {[0, hi / 2, hi].map(d => <g key={d}><line x1={l} x2={W} y1={y(d)} y2={y(d)} stroke="var(--o-grid)" /><text x={l - 6} y={y(d) + 4} textAnchor="end">{d}</text></g>)}
        {rows.map((r, i) => {
          const cx = l + band * i + band / 2;
          return (
            <g key={r.year}>
              <rect x={cx - bw / 2} y={y(r.days!)} width={bw} height={y(0) - y(r.days!)} rx={3} fill={i === rows.length - 1 ? 'var(--oc-mot)' : 'var(--o-grid)'}><title>{`${r.edition}: ${r.winner} (${r.boat}) in ${Math.floor(r.days!)} days ${Math.round((r.days! % 1) * 24)} h`}</title></rect>
              <text x={cx} y={y(r.days!) - 5} textAnchor="middle" style={{ fontSize: 10.5, fill: 'var(--o-ink2)' }}>{Math.round(r.days!)}</text>
              <text x={cx} y={H - b + 16} textAnchor="middle" style={{ fontSize: 10.5, fill: 'var(--o-ink2)' }}>{String(r.year)}</text>
              <text x={cx} y={H - b + 30} textAnchor={tilt ? 'end' : 'middle'} transform={tilt ? `rotate(-50 ${cx} ${H - b + 30})` : undefined} style={{ fontSize: 9.5 }}>{surname(r.winner)}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

