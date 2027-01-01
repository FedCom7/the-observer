import { Phased } from '../components/Phased';
import { Fragment, type ReactNode } from 'react';
import { AcPast } from '../components/Archives';
import { HomeTop, NewsCard, Rank, Src, headTo, ink3, line } from '../components/cards';
import { Score } from '../components/common';
import { Hero } from '../components/sheet';
import { ScreenTabs, useTab } from '../components/tabs';
import { Theatre } from '../components/Theatre';
import { useData } from '../core/store';
import { countdown, dayLong, dayShort, hhmm } from '../core/time';
import type { AcData } from '../sources/ac';
import { AC_TABS, CupsByNation, Fleet, HistoryScreen, HowScreen, ItaliansAtTheCup, LastMatches, NaplesScreen, PointsRace, PowerScreen, RacesTable, crews, ink, shortTeam, useAcHistory } from './AcScreens';

/** America's Cup: every regatta with standings and race times, building up to the Match in Naples. */
export function AcPage() {
  const { ac, events, news, now } = useData();
  const [tab, setTab] = useTab(AC_TABS);
  const hist = useAcHistory();
  if (!ac) return <Hero id="ac" dek="Loading the America's Cup…" />;
  const matchStart = events.find(e => e.passion === 'ac' && /America's Cup Match/i.test(e.title));
  const upcoming = ac.races.filter(r => Date.parse(r.start) > now).sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  const mine = events.filter(e => e.passion === 'ac').sort((a, b) => b.start - a.start);
  const myNews = news.filter(n => n.passion === 'ac').slice(0, 14);
  const Head = headTo(setTab);
  const loading = <section className="ocard"><p className="dek">Loading…</p></section>;
  const cups = hist?.matches.filter(m => m.winner) ?? [];
  const holder = cups.at(-1);

  const nextCard = (
    <section className="ocard s-next" data-first>
      <div className="lab">{upcoming[0] ? 'Next race' : 'The Match, Naples'}</div>
      {upcoming[0] ? (
        <>
          <h3>{upcoming[0].regatta} · {upcoming[0].name}</h3>
          <div className="when">{dayLong(Date.parse(upcoming[0].start))} · {hhmm(Date.parse(upcoming[0].start))} Rome</div>
          <div className="s-cd">{countdown(Date.parse(upcoming[0].start) - now)}<small>T-minus</small></div>
        </>
      ) : matchStart ? (
        <>
          <h3>America's Cup Match</h3>
          <div className="when">{dayLong(matchStart.start)} · Gulf of Naples</div>
          <div className="when">Race times are published nearer the date</div>
          <div className="s-cd">{countdown(matchStart.start - now)}<small>until the first race</small></div>
        </>
      ) : <div>No races scheduled.</div>}
    </section>
  );
  const standings = (r: AcData['regattas'][number], head: ReactNode) => (
    <section key={r.id} className="ocard">
      {head}
      <Rank first="210px" last="34px" rows={r.standings.map(s => ({ k: String(s.teamId), label: <Score>{s.position}. {shortTeam(s.team)}</Score>, title: s.team, v: s.total, color: ink(s.team) }))} />
      <Src>Points over {r.standings[0]?.races.length} fleet races; the top two then sailed a deciding match · americascup.com</Src>
    </section>
  );

  return (
    <>
      <Hero id="ac" dek={<><Score>{ac.regattas.map(r => `${r.standings[0]?.team} won the ${r.name} regatta`).join('; ')}. </Score>{matchStart ? `The Match in Naples starts ${dayLong(matchStart.start)}.` : ''}</>} />
      <ScreenTabs tabs={AC_TABS} tab={tab} set={setTab} label="America's Cup screens" />
      {tab === 'how' ? <HowScreen />
        : tab === 'power' ? <PowerScreen ac={ac} />
        : tab === 'naples' ? (hist ? <NaplesScreen h={hist} /> : loading)
        : tab === 'history' ? (hist ? <><HistoryScreen h={hist} /><AcPast /></> : loading)
        : tab === 'now' ? <>
          {nextCard}
          {[...ac.regattas].reverse().map(r => standings(r, <h2>{r.name} regatta, {new Date(r.standings[0]?.races[0]?.start ?? now).getFullYear()}</h2>))}
          <NewsCard news={myNews} now={now} shown={4} head={<h2>From the wire</h2>} />
          <PointsRace ac={ac} head={<h2>Points race by race</h2>} />
          <RacesTable ac={ac} />
          <section className="ocard" data-full>
            <h2>Where they race</h2>
            <div className="tm-pair" style={{ gap: 24, alignItems: 'stretch' }}>
              <div className="map f1-map" style={{ minHeight: 420 }}><Theatre open={() => {}} only="ac" initial="world" fit /></div>
              <div style={{ overflowX: 'auto' }}><table className="otable"><thead><tr><th>Day</th><th>Race</th><th>Winner</th></tr></thead><tbody>{mine.slice(0, 19).map(e => <tr key={e.id}><td>{dayShort(e.start)}</td><td><b>{e.title}</b></td><td>{e.state === 'post' ? <Score>{e.sub?.replace(/^1\. /, '')}</Score> : <span style={ink3}>in {countdown(e.start - now)}</span>}</td></tr>)}</tbody></table></div>
            </div>
          </section>
        </> : <Phased id="ac">
          <HomeTop title="America's Cup" facts={[
            ['Holder', holder ? (holder.winner === 'defender' ? holder.defender : holder.challenger).split(',')[0] : '–'],
            ['Next edition', `${ac.edition.replace(/ America's Cup/, '')}, Naples 2027`],
            ['Challenger of Record', 'Royal Yacht Squadron, GB1'],
          ]} honours={cups.length ? [
            [cups.filter(m => m.year > 1851).length, 'Cup matches since 1870'],
            [132, 'years in New York, 1851–1983'],
            [cups.filter(m => /New Zealand/.test(m.winner === 'defender' ? m.defender : m.challenger)).length, 'Cups won by Team New Zealand'],
          ] : []} />
          <Fragment key="next">{nextCard}</Fragment>
          {ac.regattas.at(-1) && standings(ac.regattas.at(-1)!, <Head to="now" label="Regattas">{ac.regattas.at(-1)!.name}, the last regatta</Head>)}
          <section className="ocard">
            <Head to="power" label="Power">Who sails fastest</Head>
            <p className="dek">Points per race over all the preliminary regattas.</p>
            <Rank first="210px" last="40px" rows={[...crews(ac)].sort((a, b) => b.ptsPerRace - a.ptsPerRace).map(s => ({ k: String(s.id), label: <Score>{shortTeam(s.team)}</Score>, v: s.ptsPerRace, text: s.ptsPerRace.toFixed(1), color: ink(s.team) }))} />
          </section>
          <PointsRace ac={ac} head={<Head to="now" label="Regattas">Points race by race</Head>} />
          {hist && <CupsByNation h={hist} head={<Head to="history" label="History">Cups won, by country</Head>} />}
          <ItaliansAtTheCup head={<Head to="history" label="History">Italy at the Cup</Head>} />
          <NewsCard news={myNews} now={now} shown={3} head={<Head to="now" label="Regattas">Headlines</Head>} />
          {hist && <Fleet h={hist} head={<Head to="naples" label="Naples 2027">The teams of 2027</Head>} />}
          {hist && <LastMatches h={hist} n={8} head={<Head to="history" label="History">The last eight matches</Head>} />}
          <section className="ocard" data-full>
            <Head to="how" label="How it works">The road to the Cup</Head>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '0 24px' }}>{([['Preliminary regattas', 'Fleet races in identical AC40s; the top two sail a final'], ['Louis Vuitton Cup', 'The challengers race each other in the big AC75s'], ['The Match', 'Defender against the best challenger, first to seven wins']] as const).map(([k, v], i) => <div key={k} style={{ ...line, gridTemplateColumns: '28px 1fr', alignItems: 'start' }}><b style={{ fontSize: 20, color: 'var(--o-gold)' }}>{i + 1}</b><span><b>{k}</b><br /><small style={ink3}>{v}</small></span></div>)}</div>
          </section>
        </Phased>}
    </>
  );
}
