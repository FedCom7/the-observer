import { Phased } from '../components/Phased';
import { Fragment, useState, type ReactNode } from 'react';
import { OlympicsPast } from '../components/Archives';
import { HomeTop, NewsCard, Rank, Src, flow, headTo, ink3, line } from '../components/cards';
import { Score } from '../components/common';
import { ScreenTabs, useTab } from '../components/tabs';
import { HistoryScreen as OlyHistoryScreen, HowScreen as OlyHowScreen, ItalyBars, ItalyScreen as OlyItalyScreen, MEDAL, MedalLegend, MedalRows, OLY_TABS, PowerScreen as OlyPowerScreen, byGold, tot, useOlyHistory } from './OlympicsScreens';
import { Hero, ocol } from '../components/sheet';
import { useData } from '../core/store';
import { DAY, countdown, dayShort, fmt } from '../core/time';
import { NOC, type Calendar, type Edition, type Games, type Medalist } from '../sources/olympics';

const gamesName = (g: Games) => `${g.host?.split(',')[0] ?? ''} ${g.year}`.trim();
const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
const span = (g: Games) => (g.opening && g.closing ? `${dayShort(Date.parse(g.opening))} – ${dayShort(Date.parse(g.closing))} ${g.year}` : `${g.year}`);
type Last = NonNullable<Edition['last']>;
const italyOf = (l: Last | null) => l?.medals?.rows.find(r => r.code === 'ITA');
/** The qualifying events still ahead, soonest first. */
const qualifiers = (e: Edition, now: number) => e.qualification.flatMap(q => (q.timeline ?? []).map(t => ({ ...t, sport: q.sport }))).filter(t => Date.parse(t.start) > now - 7 * DAY)
  .sort((a, b) => Date.parse(a.start) - Date.parse(b.start));

/** Olympic Games, summer and winter: the next Games, Italy's places, qualification, the last Games. */
export function OlympicsPage() {
  const { olympics, news, now } = useData();
  const [season, setSeason] = useState<'summer' | 'winter' | null>(null);
  const [tab, setTab] = useTab(OLY_TABS);
  const oh = useOlyHistory(tab !== 'now' && tab !== 'how');
  if (!olympics) return <Hero id="oly" dek="Loading…" />;
  const editions = [olympics.summer, olympics.winter].sort((a, b) => Date.parse(a.next.opening ?? '9999') - Date.parse(b.next.opening ?? '9999'));
  const focus = season ? olympics[season] : editions[0];
  const lasts = [olympics.summer.last, olympics.winter.last].filter((l): l is Last => !!l).sort((a, b) => b.year - a.year || (a.season === 'Summer' ? -1 : 1));
  const latest = lasts[0];
  const myNews = news.filter(n => n.passion === 'oly').slice(0, 14);
  const days = (g: Games) => (g.opening ? Math.ceil((Date.parse(g.opening) - now) / DAY) : null);
  const Head = headTo(setTab);
  const quotas = olympics.summer.italy;
  const lastItaly = (head: ReactNode) => (
    <section className="ocard">
      {head}
      {lasts.map(l => { const it = italyOf(l); return it ? (
        <div key={l.season} style={{ ...line, gridTemplateColumns: 'minmax(0, 1fr) auto' }}><span><b>{gamesName(l)}</b><br /><small style={ink3}>{ord(it.rank)} in the medal table</small></span><Score as="span"><b style={{ fontSize: 18 }}>{it.total}</b> <small style={ink3}>medals, {it.gold} gold</small></Score></div>
      ) : null; })}
    </section>
  );
  const upcoming = (head: ReactNode, shown: number) => { const list = qualifiers(focus, now); return list.length > 0 && (
    <section className="ocard">
      {head}
      {list.slice(0, 16).map((t, i) => <div key={t.sport + t.event} data-more={i >= shown || undefined} style={{ ...line, gridTemplateColumns: '92px minmax(0, 1fr)', alignItems: 'start' }}><span style={ink3}>{dayShort(Date.parse(t.start))}<br /><small>{t.start.slice(0, 4)}</small></span><span><b>{t.event}</b><br /><small style={ink3}>{t.sport} · {t.place}</small></span></div>)}
    </section>
  ); };

  const home = () => {
    if (!oh?.italy) return <section className="ocard" data-full><p className="dek">Loading…</p></section>;
    const it = oh.italy, all = [...oh.allTime].sort((a, b) => byGold(a.total, b.total)), me = all.findIndex(r => r.code === 'ITA'), sum = all[me]?.total;
    const golds = latest?.italy?.medalists.filter(m => m.medal === 'gold') ?? [];
    const best = [...it.summer.map(g => ({ ...g, s: 'Summer' })), ...it.winter.map(g => ({ ...g, s: 'Winter' }))].sort(byGold);
    const sports = [...it.summerSports, ...it.winterSports].sort(byGold);
    return (
      <Phased id="oly">
        <HomeTop title="Olympic Games" facts={[
          ...editions.map(e => [`Next ${e.next.season} Games`, gamesName(e.next)] as [string, ReactNode]),
          ...(quotas ? [[`Italy for ${gamesName(olympics.summer.next)}`, `${quotas.total} athletes qualified`] as [string, ReactNode]] : []),
          ...(latest ? [['Last Games', gamesName(latest)] as [string, ReactNode]] : []),
        ]} honours={sum ? [[sum.gold, 'golds of Italy'], [tot(sum), 'medals of Italy'], [ord(me + 1), 'in the all-time table']] : []} />
        <Fragment key="next">{editions.map((e, i) => <GamesCard key={e.next.season} e={e} now={now} first={!i} />)}</Fragment>
        {lastItaly(<Head to="italy" label="Italy">Italy at the last Games</Head>)}
        {latest?.medals && <section className="ocard"><Head to="now" label="Next Games">{`Medal table, ${gamesName(latest)}`}</Head><Score as="div"><MedalRows shown={8} me="ITA" rows={latest.medals.rows.slice(0, 14).map(r => ({ k: r.code, label: `${r.rank}. ${NOC[r.code] ?? r.code}`, ...r }))} /></Score></section>}
        {golds.length > 0 && <section className="ocard"><Head to="now" label="Next Games">{`Italy's golds, ${gamesName(latest)}`}</Head>{golds.map((m, i) => <div key={m.event + m.name} data-more={i >= 6 || undefined} style={{ ...line, gridTemplateColumns: 'minmax(0, 1fr)' }}><Score as="span"><b>{m.name}</b><br /><small style={ink3}>{m.sport} · {m.event}</small></Score></div>)}</section>}
        {upcoming(<Head to="now" label="Next Games">{`Qualifiers for ${gamesName(focus.next)}`}</Head>, 4)}
        <section className="ocard"><Head to="power" label="Power">Where Italy is strong</Head><MedalRows shown={9} rows={sports.slice(0, 20).map(x => ({ k: x.sport, label: x.sport, ...x }))} /><Src>Gold, silver and bronze of all time</Src></section>
        <section className="ocard"><Head to="italy" label="Italy">Italy's best Games</Head><Rank shown={6} last="90px" color={MEDAL.gold} rows={best.slice(0, 12).map(g => ({ k: `${g.s}${g.year}`, label: `${g.s} ${g.year}`, v: g.gold, text: <>{g.gold} <small style={{ ...ink3, fontWeight: 400 }}>of {tot(g)}</small></> }))} /><Src>Golds, of all the medals won</Src></section>
        <section className="ocard"><Head to="history" label="All-time">Golds of all time</Head><Rank shown={8} color={MEDAL.gold} last="48px" rows={all.slice(0, 16).map((r, i) => ({ k: r.code, label: `${i + 1}. ${NOC[r.code] ?? r.code}`, v: r.total.gold, color: r.code === 'ITA' ? '#3f8fe0' : undefined }))} /></section>
        <NewsCard news={myNews} now={now} shown={4} head={<Head to="now" label="Next Games">Headlines</Head>} />
        <section className="ocard" data-full>
          <Head to="italy" label="Italy">Italy's medals at every Games</Head>
          <div className="tm-pair"><div><div className="lab">Summer</div><ItalyBars games={it.summer} season="summer" /></div><div><div className="lab">Winter</div><ItalyBars games={it.winter} season="winter" /></div></div>
          <MedalLegend />
        </section>
      </Phased>
    );
  };

  return (
    <>
      <Hero id="oly" dek={<>{editions.map(e => e.next).map(g => `${gamesName(g)}: ${span(g)}${days(g) !== null && days(g)! > 0 ? `, in ${days(g)!.toLocaleString('en-GB')} days` : ''}`).join(' · ')}.</>} />
      <ScreenTabs tabs={OLY_TABS} tab={tab} set={setTab} label="Olympic screens" />
      {tab === 'how' ? <OlyHowScreen /> : tab === 'home' ? home()
        : tab !== 'now' ? (!oh ? <section className="ocard" data-full><p className="dek">Loading…</p></section> : tab === 'power' ? <OlyPowerScreen h={oh} /> : tab === 'italy' ? <OlyItalyScreen h={oh} /> : <><OlyHistoryScreen h={oh} /><OlympicsPast /></>)
        : <>
          {editions.map((e, i) => <GamesCard key={e.next.season} e={e} now={now} first={!i} />)}
          {lastItaly(<h2>Italy at the last Games</h2>)}
          <NewsCard news={myNews} now={now} shown={5} head={<h2>From the wire</h2>} />
          {upcoming(<h2>Next qualifying events</h2>, 5)}
          <nav className="ocard" data-full style={{ display: 'flex', gap: 6, flexWrap: 'wrap', padding: '10px 12px' }} aria-label="Olympic Games editions">
            {(['summer', 'winter'] as const).map(s => {
              const on = focus === olympics[s];
              return <button key={s} className="btn" aria-pressed={on} onClick={() => setSeason(s)} style={{ color: 'var(--o-ink)', background: on ? 'var(--o-accent-soft)' : 'transparent', borderColor: on ? 'var(--o-accent)' : 'var(--o-line)', fontSize: 12.5, letterSpacing: '.04em' }}>{s === 'summer' ? 'Summer' : 'Winter'}: {gamesName(olympics[s].next)}{olympics[s].last ? ` and ${gamesName(olympics[s].last!)}` : ''}</button>;
            })}
          </nav>
          <ItalyQuotas e={focus} />
          <QualificationTable e={focus} now={now} />
          {focus.next.calendar && <CalendarGrid g={focus.next} cal={focus.next.calendar} />}
          {focus.last && <LastGames e={focus} />}
        </>}
    </>
  );
}

function GamesCard({ e, now, first }: { e: Edition; now: number; first?: boolean }) {
  const g = e.next;
  const t = g.openingTime ? Date.parse(g.openingTime) : g.opening ? Date.parse(g.opening) : null;
  return (
    <section className="ocard s-next" data-first={first || undefined}>
      <div className="lab">{g.season} Olympics</div>
      <h3>{gamesName(g)}</h3>
      <div className="when">{span(g)}{g.events ? ` · ${g.events}` : ''}</div>
      {t && <div className="s-cd" style={{ fontSize: 30 }}>{t > now ? countdown(t - now) : 'Under way'}<small>to the opening ceremony</small></div>}
    </section>
  );
}

function ItalyQuotas({ e }: { e: Edition }) {
  const it = e.italy;
  const g = e.next;
  return (
    <section className="ocard" data-full>
      <h2>Italy at {gamesName(g)}</h2>
      {it && it.competitors.length ? (
        <>
          <p className="dek">{it.total} athletes qualified in {it.competitors.length} sports so far. Places are won by the country, sport by sport, at the qualifying events; names come later, with the national selections.</p>
          {[...it.competitors].sort((a, b) => b.total - a.total).map((c, _, all) => (
            <div key={c.sport} className="oly-q" style={{ ...line, gridTemplateColumns: 'minmax(90px, 130px) minmax(0, 1fr) minmax(0, 2.6fr)', gap: 16 }}>
              <span><b>{c.sport}</b><br /><small style={ink3}>{[c.men && `${c.men} ${c.men === 1 ? 'man' : 'men'}`, c.women && `${c.women} ${c.women === 1 ? 'woman' : 'women'}`].filter(Boolean).join(' · ') || `${c.total} athletes`}</small></span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span style={{ height: 10, borderRadius: 2, background: ocol('oly'), width: `${(c.total / all[0].total) * 85}%`, minWidth: 3 }} /><b>{c.total}</b></span>
              <small style={{ color: 'var(--o-ink2)', lineHeight: 1.5 }}>{it.how[c.sport]}</small>
            </div>
          ))}
        </>
      ) : <p className="dek">No places won yet: qualification for the {g.season.toLowerCase()} Games mostly runs in the two seasons before them.</p>}
      <div className="osrc">Source: Wikipedia, "Italy at the {g.year} {g.season} Olympics"</div>
    </section>
  );
}

function QualificationTable({ e, now }: { e: Edition; now: number }) {
  const g = e.next;
  if (!e.qualification.length) return null;
  const upcoming = qualifiers(e, now).slice(0, 12);
  return (
    <section className="ocard" data-full>
      <h2>Qualification in the key sports</h2>
      <p className="dek">Nations with places so far and Italy's share, sport by sport. Sports without a number have no official list of places yet.</p>
      <div className="tm-pair">
        <table className="otable">
          <thead><tr><th>Sport</th><th className="n">Nations</th><th className="n">Places</th><th className="n">Italy</th></tr></thead>
          <tbody>{e.qualification.map(q => (
            <tr key={q.sport} className={q.italy ? 'me' : ''}><td>{q.sport}</td>
              {q.page ? <><td className="n">{q.nations || '–'}</td><td className="n">{q.places || '–'}</td><td className="n">{q.italy || '–'}</td></> : <td colSpan={3} className="n" style={{ color: 'var(--o-ink3)' }}>no list yet</td>}
            </tr>
          ))}</tbody>
        </table>
        <div>
          <div className="lab">Next qualifying events</div>
          {upcoming.length ? (
            <div className="olist">
              {upcoming.map(t => (
                <div key={t.sport + t.event} className="r" style={{ gridTemplateColumns: '84px 1fr' }}>
                  <time>{dayShort(Date.parse(t.start))}<small>{t.start.slice(0, 4)}</small></time>
                  <div><b>{t.event}</b><small>{t.sport}{t.discipline && !t.discipline.startsWith(t.sport) ? ` · ${t.discipline}` : ''} · {t.dates} · {t.place}</small></div>
                </div>
              ))}
            </div>
          ) : <p className="dek">The qualifying calendars of {gamesName(g)} are not published yet.</p>}
        </div>
      </div>
      <div className="osrc">Source: Wikipedia, "[Sport] at the {g.year} {g.season} Olympics – Qualification"</div>
    </section>
  );
}

/** Day-by-day programme: one row per sport, a cell per day, gold medal events as numbers. */
function CalendarGrid({ g, cal }: { g: Games; cal: Calendar }) {
  const totals = cal.days.map((_, i) => cal.sports.reduce((n, s) => n + (s.marks[i] ?? 0), 0));
  const max = Math.max(1, ...totals);
  return (
    <section className="ocard" data-full>
      <h2>{gamesName(g)} · the programme</h2>
      <p className="dek">Competition days by sport. Shaded: competition; numbers: gold medal events that day. Bars at the bottom: medal events per day.</p>
      <div style={{ overflowX: 'auto' }}>
        <table className="otable" style={{ fontSize: 11.5, minWidth: 760, tableLayout: 'fixed' }}>
          <thead>
            <tr><th style={{ width: 150 }} />{cal.days.map(d => <th key={d} className="n" style={{ textAlign: 'center', padding: '4px 0', fontSize: 10 }}>{fmt(Date.parse(d), { weekday: 'narrow' })}<br />{Number(d.slice(8, 10))}</th>)}<th className="n" style={{ width: 48 }}>Golds</th></tr>
          </thead>
          <tbody>
            {cal.sports.map(s => (
              <tr key={s.name}>
                <td style={{ padding: '2px 4px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.name}</td>
                {s.marks.map((v, i) => (
                  <td key={i} style={{ padding: 1, borderBottom: 0 }}>
                    {v !== null && <div style={{ height: 16, borderRadius: 3, background: v ? MEDAL.gold : 'var(--o-accent-soft)', color: v ? '#14181d' : 'transparent', fontSize: 10, fontWeight: 700, textAlign: 'center', lineHeight: '16px' }} title={`${s.name} · ${dayShort(Date.parse(cal.days[i]))}${v ? ` · ${v} gold` : ''}`}>{v || ''}</div>}
                  </td>
                ))}
                <td className="n" style={{ padding: '2px 4px' }}>{s.golds}</td>
              </tr>
            ))}
            <tr>
              <td style={{ padding: '6px 4px', fontWeight: 600 }}>Medal events</td>
              {totals.map((t, i) => <td key={i} style={{ verticalAlign: 'bottom', padding: '6px 1px 0' }}><div style={{ height: Math.round((t / max) * 40), background: ocol('oly'), borderRadius: 2 }} title={`${t} medal events`} /><div style={{ fontSize: 9.5, textAlign: 'center', color: 'var(--o-ink3)' }}>{t || ''}</div></td>)}
              <td className="n" style={{ fontWeight: 700 }}>{totals.reduce((a, b) => a + b, 0)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div className="osrc">Source: Wikipedia (organising committee schedule) · dates in local time</div>
    </section>
  );
}

function LastGames({ e }: { e: Edition }) {
  const l = e.last!;
  const rows = l.medals?.rows ?? [];
  const top = rows.slice(0, 10);
  const ita = rows.find(r => r.code === 'ITA');
  const medalists = l.italy?.medalists ?? [];
  const bySport = new Map<string, Medalist[]>();
  medalists.forEach(m => bySport.set(m.sport, [...(bySport.get(m.sport) ?? []), m]));
  const sports = [...bySport.entries()].sort((a, b) => b[1].length - a[1].length);
  return (
    <section className="ocard" data-full>
      <h2>{gamesName(l)}, how it went</h2>
      <p className="dek">{l.medals ? `${l.medals.nations} nations won medals. ` : ''}{ita ? `Italy finished ${ord(ita.rank)} with ${ita.gold} gold, ${ita.silver} silver and ${ita.bronze} bronze.` : ''}</p>
      <div className="tm-pair">
        <table className="otable">
          <thead><tr><th>#</th><th>Nation</th><th className="n" style={{ color: 'var(--o-gold)' }}>G</th><th className="n" style={{ color: 'var(--o-ink2)' }}>S</th><th className="n" style={{ color: MEDAL.bronze }}>B</th><th className="n">Tot</th></tr></thead>
          <tbody>{[...top, ...(ita && !top.includes(ita) ? [ita] : [])].map(r => (
            <tr key={r.code} className={r.code === 'ITA' ? 'me' : ''}><td>{r.rank}</td><td>{NOC[r.code] ?? r.code}{r.code === l.medals?.host ? ' (host)' : ''}</td><td className="n">{r.gold}</td><td className="n">{r.silver}</td><td className="n">{r.bronze}</td><td className="n">{r.total}</td></tr>
          ))}</tbody>
        </table>
        <div>
          <div className="lab">Italy's medals by sport</div>
          <MedalStrips sports={sports} />
        </div>
      </div>
      {medalists.some(m => m.medal === 'gold') && (
        <>
          <div className="lab" style={{ marginTop: 16 }}>Italy's gold medals</div>
          <div style={flow(400)}>
            {medalists.filter(m => m.medal === 'gold').map(m => (
              <div key={m.event + m.name} style={{ ...line, gridTemplateColumns: '84px minmax(0, 1fr)', alignItems: 'start', breakInside: 'avoid' }}>
                <span style={ink3}>{m.date ? dayShort(Date.parse(m.date)) : ''}</span>
                <span><b>{m.name}</b><br /><small style={ink3}>{m.sport} · {m.event}</small></span>
              </div>
            ))}
          </div>
        </>
      )}
      <div className="osrc">Source: Wikipedia</div>
    </section>
  );
}

/** One row per sport, a dot per medal in its colour (gold first). */
function MedalStrips({ sports }: { sports: [string, Medalist[]][] }) {
  const order = { gold: 0, silver: 1, bronze: 2 };
  return (
    <div style={{ display: 'grid', gap: 5, fontSize: 12.5, fontFamily: 'var(--f-chart)' }}>
      {sports.map(([sport, list]) => (
        <div key={sport} style={{ display: 'grid', gridTemplateColumns: '140px 1fr', alignItems: 'center', gap: 8 }}>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{sport}</span>
          <span style={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>{[...list].sort((a, b) => order[a.medal] - order[b.medal]).map((m, i) => <i key={i} title={`${m.medal} · ${m.name} · ${m.event}`} style={{ width: 11, height: 11, borderRadius: '50%', background: MEDAL[m.medal], display: 'inline-block' }} />)}</span>
        </div>
      ))}
    </div>
  );
}
