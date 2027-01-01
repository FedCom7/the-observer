import { Phased } from '../components/Phased';
import { GameTile } from '../components/GameTile';
import { useHub } from '../core/look';
import { LiveOcard } from '../components/LiveWidget';
import { Fragment, useState, type ReactNode } from 'react';
import { PointsBars } from '../components/charts';
import { CupsPast } from '../components/Archives';
import { HomeTop, NewsCard, Rank, Src, cut, flow, headTo, ink3, line, num } from '../components/cards';
import { Score } from '../components/common';
import { evenGrid } from '../components/evenGrid';
import { Chips, ScreenTabs, useTab } from '../components/tabs';
import { AZZURRO, BigNations, GoalsPerMatch, HistoryScreen, HowScreen as WcHowScreen, ItalyForm, ItalyScreen, LastFinals, PowerScreen as WcPowerScreen, WC_TABS, useFootballSeason } from './FootballScreens';
import { Hero, ocol } from '../components/sheet';
import { useData } from '../core/store';
import { DAY, countdown, dayLong, dayShort, hhmm } from '../core/time';
import type { ObsEvent } from '../core/types';
import { matchAttrs } from '../components/matchAttrs';
import { COUNTRY, EURO_WINNERS, WC_WINNERS, type Euro, type NationsGroup, type NextWorldCup, type QualTeam, type WcMatch, type WorldCup } from '../sources/football';

const cname = (code: string | null) => (code ? COUNTRY[code] ?? code : 'TBD');
const fmtSpan = (from: string, to: string) => `${dayShort(Date.parse(from))} – ${dayShort(Date.parse(to))}`;
/** A qualifying group is drawn with places still to assign: "France or Spain" */
const tname = (t: QualTeam) => (t.tbd ? t.tbd.teams.map(cname).join(' or ') : cname(t.code));
const side = (id: string, teams: QualTeam[]) => { const m = id.match(/^([WL])Q\d$/); if (!m) return cname(id); const t = teams.find(x => x.tbd); return t ? tname(t) : 'TBD'; };

/** Men's World Cup and Euros: Italy, the road to the next tournaments, the last World Cup. */
export function FootballPage() {
  const { football, news, now } = useData();
  const [tab, setTab] = useTab(WC_TABS);
  const fs = useFootballSeason(tab === 'home' || tab === 'power' || tab === 'italy');
  if (!football) return <Hero id="wc" dek="Loading…" />;
  const { worldCup: wc, euro, nextWorldCup: nwc } = football;
  const italyNext = football.italy.find(e => e.state !== 'post' && e.start > now - 3 * 3600e3);
  const draw = euro?.qualifying?.draw;
  const italyPot = euro?.qualifying?.pots.find(p => p.teams.some(t => t.code === 'ITA'))?.pot;
  const drawAhead = draw && !draw.done && Date.parse(draw.date) > now;
  const mine = euro?.qualifying?.groups.find(g => g.teams.some(t => t.code === 'ITA'));
  const myNews = news.filter(n => n.passion === 'wc').slice(0, 14);
  const final = wc?.matches.find(m => m.stage === 'final');
  const latest = wc?.champion ? { year: wc.year, abbr: wc.champion.abbr, runnerUp: wc.runnerUp?.abbr, score: final ? `${wc.champion.score}–${wc.runnerUp?.score}` : '', goals: wc.goals, matches: wc.matches.length } : null;
  const Head = headTo(setTab);
  const next = italyNext?.state === 'in' && italyNext.espn && italyNext.home && italyNext.away ? <LiveOcard e={italyNext} className="s-next" /> : (
    <section className="ocard s-next" data-first>
      <div className="lab">{italyNext?.state === 'in' ? <span style={{ color: '#ff453a' }}>● Italy live · {italyNext.clock}</span> : 'Italy · next match'}</div>
      {italyNext ? (
        <>
          <h3>{italyNext.home?.name} – {italyNext.away?.name}</h3>
          <div className="when">{italyNext.sub} · {dayLong(italyNext.start)} · {hhmm(italyNext.start)} Rome</div>
          {italyNext.place && <div className="when">{italyNext.place}</div>}
          {italyNext.state === 'in'
            ? <div className="s-cd"><Score>{italyNext.home?.score}–{italyNext.away?.score}</Score><small>{italyNext.clock}</small></div>
            : <div className="s-cd">{countdown(italyNext.start - now)}<small>Kick-off</small></div>}
        </>
      ) : <div>No match scheduled yet.</div>}
    </section>
  );
  const days = (iso: string) => Math.ceil((Date.parse(iso) - now) / DAY);
  const ahead = (head: ReactNode) => (
    <section className="ocard">
      {head}
      {([drawAhead && [`Euro ${euro!.year} qualifying draw`, `${draw.place} · ${dayLong(Date.parse(draw.date))}${italyPot ? ` · Italy in ${italyPot}` : ''}`, draw.date],
        euro?.from && [`Euro ${euro.year}`, `${fmtSpan(euro.from, euro.to!)} · ${euro.hosts.join(', ')}`, euro.from],
        nwc?.from && [`World Cup ${nwc.year}`, `${fmtSpan(nwc.from, nwc.to!)} · ${nwc.hosts.join(', ')}`, nwc.from]].filter(Boolean) as [string, string, string][])
        .map(([t, x, d]) => <div key={t} style={{ ...line, gridTemplateColumns: 'minmax(0, 1fr) auto' }}><span><b>{t}</b><br /><small style={ink3}>{x}</small></span>{Date.parse(d) > now ? <span style={num}><b style={{ fontSize: 18 }}>{days(d).toLocaleString('en-GB')}</b><br /><small style={ink3}>days</small></span> : <b>Under way</b>}</div>)}
    </section>
  );
  const holders = (
    <section className="ocard">
      <div className="lab">The holders</div>
      <div className="kpis" style={{ gridTemplateColumns: '1fr 1fr' }}>
        {wc?.champion && <div className="kpi"><Score as="b">{wc.champion.name}</Score><span>World Cup {wc.year}</span></div>}
        {euro?.holder && <div className="kpi"><b>{euro.holder}</b><span>Euro {EURO_WINNERS[EURO_WINNERS.length - 1][0]}</span></div>}
      </div>
    </section>
  );
  const matches = (coming: number, played: number) => (
    <section className="ocard">
      <div className="lab">Italy · fixtures and results</div>
      <div className="olist">
        {football.italy.filter(e => e.state !== 'post').slice(0, 8).map((e, i) => <ItalyRow key={e.id} e={e} more={i >= coming} />)}
        {football.italy.filter(e => e.state === 'post').slice(-10).reverse().map((e, i) => <ItalyRow key={e.id} e={e} more={i >= played} />)}
      </div>
      <Src>Source: ESPN</Src>
    </section>
  );
  const myGroup = (head: ReactNode, shown: number) => mine && (
    <section className="ocard">
      {head}
      <GroupTable teams={mine.teams} />
      <div className="lab" style={{ marginTop: 10 }}>The next matches of the group</div>
      {(mine.matches ?? []).filter(m => !m.score && m.date && Date.parse(m.date) > now - DAY).sort((a, b) => a.date!.localeCompare(b.date!)).map((m, i) => { const it = m.home === 'ITA' || m.away === 'ITA'; return (
        <div key={m.home + m.away} data-more={i >= shown || undefined} style={{ ...line, gridTemplateColumns: '116px minmax(0, 1fr)', padding: '4px 0', fontWeight: it ? 700 : 400 }}><span style={{ ...ink3, fontWeight: 400 }}>{dayShort(Date.parse(m.date!))}{m.timed ? ` ${hhmm(Date.parse(m.date!))}` : ''}</span><span style={cut}>{side(m.home, mine.teams)} – {side(m.away, mine.teams)}</span></div>); })}
      <Src>Source: Wikipedia (UEFA)</Src>
    </section>
  );
  const italyElo = fs?.elo?.table.find(t => t.code === 'IT');
  const count = (list: [number, string][]) => titles(list).map(r => ({ k: r.name, label: r.name, v: r.value, title: r.sub, color: r.name === 'Italy' ? AZZURRO : ocol('wc') }));

  return (
    <>
      <Hero id="wc" dek={<>
        {italyNext ? <>Italy next: {italyNext.home?.name} – {italyNext.away?.name}, {dayLong(italyNext.start)}. </> : null}
        {drawAhead ? <>The Euro {euro!.year} qualifying draw is in {draw.place} on {dayLong(Date.parse(draw.date))}. </> : null}
        {wc?.champion ? <>{wc.champion.name} are world champions.</> : null}
      </>} />
      <ScreenTabs tabs={WC_TABS} tab={tab} set={setTab} label="World Cup and Euros screens" />
      {tab === 'history' ? <><HistoryScreen latest={latest} /><CupsPast /></> : tab === 'how' ? <WcHowScreen />
        : tab === 'power' || tab === 'italy' ? (!fs ? <section className="ocard" data-full><p className="dek">Loading…</p></section> : tab === 'power' ? <WcPowerScreen s={fs} /> : <ItalyScreen s={fs} />)
        : tab === 'home' ? (
          <Phased id="wc">
            <HomeTop title="World Cup & Euros" facts={[
              ...(wc?.champion ? [['World champions', <Score>{wc.champion.name}</Score>] as [string, ReactNode]] : []),
              ...(euro?.holder ? [['European champions', euro.holder] as [string, ReactNode]] : []),
              ...(mine ? [[`Euro ${euro!.year} qualifying`, `Italy in ${mine.name}`] as [string, ReactNode]] : []),
              ...(nwc ? [['Next World Cup', `${nwc.year}, ${nwc.hosts.join(', ')}`] as [string, ReactNode]] : []),
            ]} honours={[[WC_WINNERS.filter(x => x[1] === 'ITA').length, 'World Cups of Italy'], [EURO_WINNERS.filter(x => x[1] === 'ITA').length, 'Euros of Italy'], ...(italyElo ? [[`${italyElo.rank}${['th', 'st', 'nd', 'rd'][italyElo.rank % 100 >= 11 && italyElo.rank % 100 <= 13 ? 0 : italyElo.rank % 10] ?? 'th'}`, 'in the Elo ranking'] as [ReactNode, string]] : [])]} />
            <Fragment key="next">{next}</Fragment>
            {ahead(<Head to="now" label="Road to the Euros">The next tournaments</Head>)}
            {myGroup(<Head to="now" label="Road to the Euros">{`Italy's group: ${mine?.name.replace('Group ', '')}`}</Head>, 4)}
            {fs?.elo && <section className="ocard"><Head to="power" label="Power">The strongest teams</Head><Rank shown={8} rows={fs.elo.table.slice(0, 20).map(t => ({ k: t.code, label: `${t.rank}. ${t.name}`, v: t.rating - fs.elo!.table[39].rating + 40, text: t.rating, color: t.code === 'IT' ? AZZURRO : 'var(--o-s1)' }))} /><Src>World Football Elo</Src></section>}
            <section className="ocard"><Head to="history" label="History">World Cup titles</Head><Rank rows={count(WC_WINNERS)} /></section>
            <section className="ocard"><Head to="history" label="History">European titles</Head><Rank shown={6} rows={count(EURO_WINNERS)} /></section>
            <LastFinals latest={latest} shown={6} head={<Head to="history" label="History">The last finals</Head>} />
            <NewsCard news={myNews} now={now} shown={4} head={<Head to="now" label="Road to the Euros">Headlines</Head>} />
            {fs?.elo && <ItalyForm e={fs.elo} head={<Head to="italy" label="Italy">Italy, match by match</Head>} />}
            {fs?.elo && <BigNations e={fs.elo} head={<Head to="power" label="Power">The big nations since 2000</Head>} />}
            <GoalsPerMatch latest={latest} head={<Head to="history" label="History">Goals per match at every World Cup</Head>} />
          </Phased>
        ) : (
          <>
            {next}
            {holders}
            {ahead(<h2>The next tournaments</h2>)}
            {myGroup(<h2>Italy's group: {mine?.name.replace('Group ', '')}</h2>, 6)}
            {matches(4, 6)}
            <NewsCard news={myNews} now={now} shown={5} head={<h2>From the wire</h2>} />
            <NationsLeague groups={football.nations} />
            {euro && <RoadToEuro euro={euro} now={now} />}
            {nwc && <NextWc w={nwc} now={now} />}
            {wc && <LastWorldCup wc={wc} />}
            <Honours />
          </>
        )}
    </>
  );
}

const GroupTable = ({ teams }: { teams: QualTeam[] }) => (
  <table className="otable">
    <thead><tr><th>Team</th><th className="n">P</th><th className="n">GD</th><th className="n">Pts</th></tr></thead>
    <tbody>{teams.map((t, i) => <tr key={t.code ?? i} className={t.code === 'ITA' ? 'me' : ''}><td title={t.tbd ? `The ${t.tbd.win ? 'winner' : 'loser'} of the Nations League quarter-final` : undefined}>{tname(t)}{t.tbd && <small style={ink3}> · {t.tbd.win ? 'winner' : 'loser'}</small>}</td><td className="n">{t.p}</td><td className="n"><Score>{t.gf - t.ga > 0 ? '+' : ''}{t.gf - t.ga}</Score></td><td className="n"><Score>{t.pts}</Score></td></tr>)}</tbody>
  </table>
);

function ItalyRow({ e, more }: { e: ObsEvent; more?: boolean }) {
  const me = e.home?.mine ? e.home : e.away, them = e.home?.mine ? e.away : e.home;
  const done = e.state === 'post', hub = useHub();
  if (hub && e.home && e.away) return <div data-more={more || undefined} className="r gt-row"><GameTile e={e} /></div>;
  const res = done && me?.score != null && them?.score != null ? (Number(me.score) > Number(them.score) ? 'W' : Number(me.score) < Number(them.score) ? 'L' : 'D') : null;
  const color = res === 'W' ? 'var(--o-s3)' : res === 'L' ? 'var(--o-s2)' : 'var(--o-ink3)';
  return (
    <div data-more={more || undefined} className={`r${done ? ' past' : ''}`} {...matchAttrs(done ? e.espn : null)}>
      <time>{dayShort(e.start)}<small>{done ? e.start < Date.now() - 300 * DAY ? new Date(e.start).getFullYear() : '' : hhmm(e.start)}</small></time>
      <div><b>{e.home?.name} – {e.away?.name}</b><small>{e.sub}</small></div>
      <span className="x">{done ? <Score><b style={{ color: 'var(--o-ink)' }}>{e.home?.score}–{e.away?.score}</b> <span style={{ color, fontWeight: 700 }}>{res}</span></Score> : e.state === 'in' ? <span className="tag-live">{e.clock}</span> : ''}</span>
    </div>
  );
}

function NationsLeague({ groups }: { groups: NationsGroup[] }) {
  const mine = groups.find(g => g.rows.some(r => r.mine));
  const leagueA = groups.filter(g => /^Group A/.test(g.name));
  if (!groups.length) return null;
  return (
    <section className="ocard" data-full>
      <h2>UEFA Nations League · League A</h2>
      <p className="dek">The first two of each group play the quarter-finals in March 2027. The table seeded the Euro qualifying draw, and the Nations League also hands out play-off places.</p>
      <div style={evenGrid(leagueA.length || 1, [4, 2, 1], 250)}>
        {(leagueA.length ? leagueA : mine ? [mine] : []).map(g => (
          <div key={g.name}>
            <div className="lab">{g.name}</div>
            <table className="otable">
              <thead><tr><th>#</th><th>Team</th><th className="n">P</th><th className="n">GD</th><th className="n">Pts</th></tr></thead>
              <tbody>{g.rows.map(r => <tr key={r.abbr} className={r.mine ? 'me' : ''}><td>{r.rank}</td><td>{r.name}</td><td className="n">{r.p}</td><td className="n"><Score>{r.gd}</Score></td><td className="n"><Score>{r.pts}</Score></td></tr>)}</tbody>
            </table>
          </div>
        ))}
      </div>
      <div className="osrc">Source: ESPN</div>
    </section>
  );
}

// ---------- Euro ----------
function RoadToEuro({ euro, now }: { euro: Euro; now: number }) {
  const q = euro.qualifying;
  const steps = [
    ...(q?.draw ? [{ label: 'Qualifying draw', sub: q.draw.place, from: q.draw.date, to: q.draw.date }] : []),
    ...(q?.schedule ?? []).reduce<{ label: string; sub: string; from: string; to: string }[]>((acc, s) => {
      // One window per international break: consecutive matchdays merge
      const last = acc[acc.length - 1];
      if (last && last.sub === s.stage && Date.parse(s.from) - Date.parse(last.to) < 6 * DAY) { last.to = s.to; last.label = `${last.label.split(' – ')[0]} – ${s.label.replace('Matchday ', '')}`; }
      else acc.push({ label: s.label, sub: s.stage, from: s.from, to: s.to });
      return acc;
    }, []),
    ...(euro.from ? [{ label: `Euro ${euro.year}`, sub: euro.hosts.join(', '), from: euro.from, to: euro.to ?? euro.from }] : []),
  ];
  const groups = q?.groups ?? [];
  return (
    <section className="ocard" data-full>
      <h2>The road to Euro {euro.year}</h2>
      <p className="dek">From the qualifying draw to the tournament in {euro.hosts.join(', ')}. Group winners and the eight best runners-up qualify; the other runners-up go through the play-offs in March {euro.year}.{groups.some(g => g.teams.some(t => t.tbd)) ? ' Eight places wait for the Nations League quarter-finals of March: winner and loser of each go to different groups.' : ''}</p>
      <ol style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(130px, 1fr))`, gap: 10, listStyle: 'none', padding: 0, margin: '0 0 16px' }}>
        {steps.map(s => {
          const done = Date.parse(s.to) + DAY < now, current = !done && Date.parse(s.from) <= now;
          return (
            <li key={s.label + s.from} style={{ borderTop: `3px solid ${done ? 'var(--o-grid)' : current ? ocol('wc') : 'var(--o-line)'}`, paddingTop: 6, opacity: done ? 0.55 : 1 }}>
              <b style={{ fontSize: 13 }}>{s.label}</b>
              <div style={{ fontSize: 12, color: 'var(--o-ink2)' }}>{s.from === s.to ? dayShort(Date.parse(s.from)) : fmtSpan(s.from, s.to)} {s.from.slice(0, 4)}</div>
              <div style={{ fontSize: 11.5, color: 'var(--o-ink3)' }}>{s.sub}</div>
            </li>
          );
        })}
      </ol>
      {groups.length > 0 && (
        <div style={{ ...evenGrid(groups.length, [4, 3, 2, 1], 230), rowGap: 16 }}>
          {groups.map(g => <div key={g.name}><div className="lab">{g.name}</div><GroupTable teams={g.teams} /></div>)}
        </div>
      )}
      <div className="tm-pair" style={{ marginTop: 16 }}>
        {q?.pots.length ? (
          <div>
            <div className="lab">{groups.length ? 'The seeding pots of the draw' : 'Seeding pots for the draw (provisional, from the Nations League ranking)'}</div>
            {q.pots.map(p => (
              <div key={p.pot} style={{ ...line, gridTemplateColumns: '44px minmax(0, 1fr)', alignItems: 'start' }}>
                <b>{p.pot}</b>
                <span style={{ color: 'var(--o-ink2)', lineHeight: 1.5 }}>{p.teams.map((t, i) => <span key={t.code}>{i ? ', ' : ''}<span style={t.code === 'ITA' ? { fontWeight: 700, color: AZZURRO } : undefined}>{cname(t.code)}</span>{t.note ? <small style={ink3}> ({t.note})</small> : null}</span>)}</span>
              </div>
            ))}
          </div>
        ) : null}
        {euro.venues.length > 0 && (
          <div>
            <div className="lab">Host stadiums</div>
            {euro.venues.map(v => <div key={v.stadium} style={{ ...line, gridTemplateColumns: '110px minmax(0, 1fr)' }}><b>{v.city}</b><span style={ink3}>{v.stadium}{euro.opening?.venue === v.stadium ? ' · opening match' : ''}</span></div>)}
          </div>
        )}
      </div>
      <div className="osrc">Source: Wikipedia (UEFA regulations and schedule)</div>
    </section>
  );
}

// ---------- Next World Cup ----------
function NextWc({ w, now }: { w: NextWorldCup; now: number }) {
  const formats = [...w.formats].sort((a, b) => Number(b.conf === 'UEFA') - Number(a.conf === 'UEFA'));
  const [conf, setConf] = useState('UEFA');
  const shown = formats.find(f => f.conf === conf) ?? formats[0];
  return (
    <section className="ocard" data-full>
      <h2>World Cup {w.year}</h2>
      <p className="dek">{w.hosts.join(', ')}{w.centenary.length ? `, with centenary matches in ${w.centenary.map(cname).join(', ')}` : ''}{w.from ? ` · ${fmtSpan(w.from, w.to!)} ${w.year} · in ${Math.ceil((Date.parse(w.from) - now) / DAY)} days` : ''}.</p>
      <div className="tm-pair">
        {w.slots?.length ? (
          <div>
            <div className="lab">Places by confederation</div>
            <Rank first="110px" last="96px" rows={[...w.slots].sort((x, y) => y.direct + y.hosts - x.direct - x.hosts).map(x => ({ k: x.conf, label: x.conf, v: x.direct + x.hosts, color: x.conf === 'UEFA' ? AZZURRO : 'var(--o-s1)', text: <>{x.direct + x.hosts}<small style={{ ...ink3, fontWeight: 400 }}> + {x.playoff} play-off</small></> }))} />
            <Src>Hosts included; two more places come from the play-off tournament of March {w.year}</Src>
          </div>
        ) : null}
        <div>
          <div className="lab">Qualified so far · {w.qualified.length}</div>
          <table className="otable"><tbody>{w.qualified.map(q => <tr key={q.code}><td>{cname(q.code)}</td><td style={{ color: 'var(--o-ink3)' }}>{q.note}</td></tr>)}</tbody></table>
        </div>
      </div>
      {formats.length > 0 && <div style={{ marginTop: 14 }}>
        <div className="lab">How each confederation qualifies</div>
        <Chips label="Confederation" items={formats.map(f => ({ k: f.conf, label: f.conf }))} value={shown.conf} set={setConf} />
        <p style={{ ...flow(420), fontSize: 13.5, lineHeight: 1.55, margin: '8px 0 0' }}>{shown.text}</p>
      </div>}
      <div className="osrc">Source: Wikipedia</div>
    </section>
  );
}

// ---------- Last World Cup ----------
const ROUNDS = ['round-of-32', 'round-of-16', 'quarterfinals', 'semifinals', 'final'];

/** Knockout matches in bracket order: walk back from the final through the winners. */
function bracket(ms: WcMatch[]): WcMatch[][] {
  const by = ROUNDS.map(r => ms.filter(m => m.stage === r));
  const final = by[4][0];
  if (!final) return by;
  const cols: WcMatch[][] = [[final]];
  for (let k = 3; k >= 0; k--) {
    const feeders = cols[0].flatMap(m => [m.home, m.away].map(side => by[k].find(x => [x.home, x.away].some(s => s?.winner && s.abbr === side?.abbr))));
    if (feeders.some(f => !f)) return by;
    cols.unshift(feeders as WcMatch[]);
  }
  return cols;
}

function LastWorldCup({ wc }: { wc: WorldCup }) {
  const final = wc.matches.find(m => m.stage === 'final');
  const cols = bracket(wc.matches);
  return (
    <section className="ocard" data-full>
      <h2>World Cup {wc.year} · how it ended</h2>
      <p className="dek">{wc.champion && final ? <Score>{wc.champion.name} beat {wc.runnerUp?.name} {final.home?.score}–{final.away?.score}{/AET/.test(final.detail) ? ' after extra time' : ''}{final.home?.pens != null ? ` (${final.home.pens}–${final.away?.pens} on penalties)` : ''} in the final at {final.venue}. {wc.third ? `${wc.third.name} finished third.` : ''}</Score> : null} {wc.matches.length} matches, {wc.goals} goals ({(wc.goals / Math.max(1, wc.matches.filter(m => m.state === 'post').length)).toFixed(2)} per game).</p>
      <div style={{ overflowX: 'auto' }}>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols.length}, minmax(120px, 1fr))`, gap: 12, minWidth: 680 }}>
          {cols.map((col, k) => <div key={`h${k}`} className="lab" style={{ textAlign: 'center' }}>{col[0]?.round}</div>)}
          {cols.map((col, k) => (
            <div key={k} style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-around', gap: 6 }}>
              {col.map(m => <BracketMatch key={m.id} m={m} />)}
            </div>
          ))}
        </div>
      </div>
      <details style={{ marginTop: 16 }}>
        <summary style={{ cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>Every match, with its report</summary>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 8, marginTop: 10 }}>
          {wc.matches.filter(m => m.state === 'post').map(m => <div key={m.id}><div className="lab">{dayShort(Date.parse(m.date))} · {m.group ?? m.round}</div><BracketMatch m={m} /></div>)}
        </div>
      </details>
      <details style={{ marginTop: 16 }}>
        <summary style={{ cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>Group tables</summary>
        <div style={{ ...evenGrid(wc.groups.length, [4, 3, 2, 1], 200), rowGap: 14, marginTop: 10 }}>
          {wc.groups.map(g => (
            <div key={g.name}>
              <div className="lab">{g.name}</div>
              <table className="otable"><tbody>{g.rows.map(r => <tr key={r.abbr}><td>{r.rank}</td><td>{r.name}</td><td className="n"><Score>{r.gd}</Score></td><td className="n"><Score>{r.pts}</Score></td></tr>)}</tbody></table>
            </div>
          ))}
        </div>
      </details>
      <div className="osrc">Source: ESPN</div>
    </section>
  );
}

function BracketMatch({ m }: { m: WcMatch }) {
  const line = (s: WcMatch['home']) => s && (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, fontWeight: s.winner ? 700 : 400, color: s.winner ? 'var(--o-ink)' : 'var(--o-ink3)' }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 }}>{s.logo && <img src={s.logo} alt="" style={{ width: 14, height: 14, objectFit: 'contain' }} loading="lazy" />}<span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.name}</span></span>
      <Score>{s.score}{s.pens != null ? <small> ({s.pens})</small> : null}</Score>
    </div>
  );
  return (
    <div style={{ border: '1px solid var(--o-line)', borderRadius: 6, padding: '4px 7px', fontSize: 12, fontFamily: 'var(--f-chart)' }} title={`${dayShort(Date.parse(m.date))} · ${m.venue}, ${m.city}`} {...matchAttrs(m.state === 'post' ? { sport: 'soccer', league: 'fifa.world', id: m.id } : null)}>
      {line(m.home)}{line(m.away)}
    </div>
  );
}

// ---------- Honours ----------
/** Titles by nation, West Germany with Germany. */
const titles = (list: [number, string][]) => {
  const m = new Map<string, number[]>();
  for (const [y, c] of list) { const k = c === 'FRG' ? 'GER' : c; m.set(k, [...(m.get(k) ?? []), y]); }
  return [...m.entries()].sort((a, b) => b[1].length - a[1].length || a[1][0] - b[1][0]).map(([c, ys]) => ({ name: cname(c), value: ys.length, sub: ys.map(y => `'${String(y).slice(2)}`).join(' ') }));
};
const Honours = () => (
  <section className="ocard" data-full>
    <div className="tm-pair">
      <div><h2>World Cup titles</h2><PointsBars rows={titles(WC_WINNERS)} color={ocol('wc')} unit="titles" labelWidth={120} /></div>
      <div><h2>European Championship titles</h2><PointsBars rows={titles(EURO_WINNERS)} color={ocol('wc')} unit="titles" labelWidth={120} /></div>
    </div>
    <Src>West Germany counted with Germany</Src>
  </section>
);
