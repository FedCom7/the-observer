// The road to 2028, the home of the elections page once the midterm count is over:
// who leads the primaries, how the match-ups look, who may run, when each state votes,
// and the Senate seats on the ballot. Data: race2028 in public/data/elections.json.
import { useState, type ReactNode } from 'react';
import { Score } from '../components/common';
import { MonthLines } from '../components/PollChart';
import { Hero } from '../components/sheet';
import { Chips } from '../components/tabs';
import { UsMap, marginFill, type StateCell } from '../components/UsMap';
import { STATE_NAME, type ElectionData, type Field, type Odds, type Person, type PrimaryPolls, type Race2028, type Seat2028 } from '../core/elections';
import { DAY, dayShort } from '../core/time';

type Party = 'D' | 'R';
const INK: Record<Party, string> = { D: 'var(--o-dem)', R: 'var(--o-rep)' };
const NAME: Record<Party, string> = { D: 'Democrats', R: 'Republicans' };
const LINES = ['var(--o-s1)', 'var(--o-s2)', 'var(--o-s3)', 'var(--o-s4)', 'var(--oc-tech)', 'var(--oc-cul)'];
const ink3 = { color: 'var(--o-ink3)' };
const Src = ({ children }: { children: ReactNode }) => <div className="osrc">{children}</div>;
const at = (d: string) => Date.parse(`${d}T12:00:00Z`);
const day = (d: string) => `${dayShort(at(d))} ${d.slice(0, 4)}`;
/** "J.D. Vance" and "JD Vance" are the same person, whoever writes it. */
const same = (s: string) => s.toLowerCase().replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim();
const find = <T extends { name: string }>(list: T[] | undefined, name: string) => list?.find(x => same(x.name) === same(name));
const last = (name: string) => name.replace(/ Jr\.?$/, '').split(' ').slice(-1)[0];

/** Where a name stands: running, thinking about it, or out. */
function standing(f: Field | undefined, name: string): string | null {
  if (!f) return null;
  return find(f.declared, name) ? 'running' : find(f.exploring, name) ? 'exploring' : find(f.declined, name) ? 'says no' : find(f.interested, name) ? 'interested' : null;
}

/** The line under the title (`cards` false) or the three cards that open the Now screen. */
export function RoadHero({ e, now, cards }: { e: ElectionData; now: number; cards: boolean }) {
  const r = e.race2028, ap = e.polls?.approval;
  const next = e.calendar?.find(x => at(x.date) > now), big = e.calendar?.find(x => x.date.startsWith('2028-11'));
  const first = r?.field?.calendar.find(x => at(x.date) > now);
  const lead = (p: PrimaryPolls | null | undefined) => p?.avg[0] ? `${p.avg[0].name} (${p.avg[0].pct}%)` : null;
  const D = lead(r?.D), R = lead(r?.R);
  const gap = (t: number) => { const d = Math.ceil((t - now) / DAY); return d > 90 ? `${Math.round(d / 30.44)} months` : `${d} days`; };
  return (
    <>
      {!cards && <Hero id="elez" dek={<>{D && R ? `The primary polls are led by ${D} for the Democrats and ${R} for the Republicans. ` : ''}{next ? `Next vote: ${next.title.toLowerCase().startsWith('off-year') ? next.title.toLowerCase() : next.title}, ${day(next.date)}.` : ''}</>} />}
      {cards && <section className="s-top">
        <div className="ocard s-next" data-first>
          <div className="lab">The road ahead</div>
          <div className="olist">
            {next && <div className="r"><time>{gap(at(next.date))}<small>{day(next.date)}</small></time><div><b>Next election day</b><small>{next.title}</small></div></div>}
            {first && <div className="r"><time>{gap(at(first.date))}<small>{day(first.date)}</small></time><div><b>First Democratic primary</b><small>{first.states.join(', ')}, {first.delegates} delegates</small></div></div>}
            {big && big !== next && <div className="r"><time>{gap(at(big.date))}<small>{day(big.date)}</small></time><div><b>Presidential election</b><small>Plus the House and a third of the Senate</small></div></div>}
          </div>
        </div>
        <div className="ocard">
          <div className="lab">Who will win in 2028, for the markets</div>
          {r?.odds?.president.length ? r.odds.president.slice(0, 5).map(o => <Bar key={o.name} label={o.name} v={o.p * 100} max={r.odds!.president[0].p * 100} color={partyOf(r, o.name) ? INK[partyOf(r, o.name)!] : 'var(--o-other)'} />) : <div>Not available.</div>}
          <Src>Polymarket, chance of winning the presidency</Src>
        </div>
        <div className="ocard">
          <div className="lab">Trump job approval</div>
          {ap ? <><div className="kpis"><div className="kpi"><b>{ap.a.value}%</b><span>Approve</span></div><div className="kpi"><b>{ap.b.value}%</b><span>Disapprove</span></div><div className="kpi"><b style={{ color: ap.margin >= 0 ? 'var(--o-s3)' : 'var(--o-s2)' }}>{ap.marginText}</b><span>Net</span></div></div><Src>{ap.source} average, {dayShort(at(ap.updated))}</Src></> : <div>Not available.</div>}
        </div>
      </section>}
    </>
  );
}

function partyOf(r: Race2028, name: string): Party | null {
  const inside = (p: Party) => Boolean(find(r.odds?.[p], name) || find(r[p]?.avg, name) || (r.field && [r.field[p].declared, r.field[p].exploring, r.field[p].interested, r.field[p].mentioned].some(l => find(l, name))));
  return inside('D') ? 'D' : inside('R') ? 'R' : null;
}

function Bar({ label, v, max, color, tag, dec = 0 }: { label: string; v: number; max: number; color: string; tag?: string | null; dec?: number }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(110px, 38%) 1fr 44px', gap: 8, alignItems: 'center', fontSize: 13, margin: '6px 0' }}>
      <span style={{ lineHeight: 1.2 }}>{label}{tag && <small style={{ ...ink3, display: 'block' }}>{tag}</small>}</span>
      <span style={{ height: 10, borderRadius: 3, background: 'var(--o-grid)' }}><span style={{ display: 'block', height: 10, borderRadius: 3, width: `${Math.max(1, (v / max) * 100)}%`, background: color }} /></span>
      <Score as="b"><span style={{ display: 'block', textAlign: 'right' }}>{v.toFixed(dec)}%</span></Score>
    </div>
  );
}

function PrimaryCard({ r, party, rows = 6 }: { r: Race2028; party: Party; rows?: number }) {
  const p = r[party];
  if (!p?.avg.length) return null;
  const [a, b] = p.avg, f = r.field?.[party];
  return (
    <section className="ocard">
      <h2>{NAME[party]}: {a.name}{b && a.pct - b.pct < 3 ? ` and ${b.name} almost level` : ` leads by ${(a.pct - (b?.pct ?? 0)).toFixed(0)}`}</h2>
      <p className="dek">Average of the last poll of {p.n} pollsters in the past {p.days} days, among {party === 'D' ? 'Democratic' : 'Republican'} primary voters.</p>
      {p.avg.slice(0, rows).map(x => <Bar key={x.name} label={x.name} v={x.pct} max={Math.max(a.pct, 1)} color={INK[party]} tag={standing(f, x.name)} />)}
      <Src>Polls listed by Wikipedia, last on {dayShort(at(p.updated))}</Src>
    </section>
  );
}

/** Each match-up as two dots on one scale: the gap is the lead. */
function Matchups({ list }: { list: NonNullable<Race2028['matchups']> }) {
  const rows = list.filter(m => m.n >= 2);
  if (!rows.length) return null;
  const lo = Math.floor(Math.min(...rows.flatMap(m => [m.r, m.d])) / 5) * 5, hi = Math.ceil(Math.max(...rows.flatMap(m => [m.r, m.d])) / 5) * 5;
  const x = (v: number) => `${((v - lo) / (hi - lo)) * 100}%`;
  return (
    <section className="ocard">
      <h2>If they voted today</h2>
      <p className="dek">Head-to-head polls of the presidential election: average of the last pollsters (up to five) that asked. The further apart the dots, the bigger the lead.</p>
      {rows.map(m => {
        const lead = m.d - m.r;
        return (
          <div key={m.rep + m.dem} title={`Last: ${m.last.pollster}, ${last(m.dem)} ${m.last.d}% ${last(m.rep)} ${m.last.r}%`} style={{ display: 'grid', gridTemplateColumns: 'minmax(120px, 34%) 1fr 48px', gap: 10, alignItems: 'center', fontSize: 13, padding: '7px 0', borderTop: '1px solid var(--o-line)' }}>
            <span><b style={{ fontWeight: 550 }}>{last(m.dem)}</b> <span style={ink3}>v</span> <b style={{ fontWeight: 550 }}>{last(m.rep)}</b><small style={{ ...ink3, display: 'block' }}>{m.n} polls, {dayShort(at(m.updated))}</small></span>
            <span style={{ position: 'relative', height: 14, margin: '0 7px' }}>
              <i style={{ position: 'absolute', left: 0, right: 0, top: 6, height: 2, background: 'var(--o-grid)' }} />
              <i style={{ position: 'absolute', left: x(Math.min(m.d, m.r)), width: `calc(${x(Math.max(m.d, m.r))} - ${x(Math.min(m.d, m.r))})`, top: 5, height: 4, background: lead >= 0 ? INK.D : INK.R, opacity: 0.35 }} />
              {([['R', m.r], ['D', m.d]] as const).map(([k, v]) => <i key={k} style={{ position: 'absolute', left: x(v), top: 1, width: 12, height: 12, marginLeft: -6, borderRadius: 6, background: INK[k], border: '2px solid var(--o-card)' }} />)}
            </span>
            <Score as="b"><span style={{ display: 'block', textAlign: 'right', color: lead >= 0 ? INK.D : INK.R }}>{Math.abs(lead) < 0.5 ? 'Even' : `${lead > 0 ? 'D' : 'R'}+${Math.abs(lead).toFixed(0)}`}</span></Score>
          </div>
        );
      })}
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, ...ink3, margin: '4px 55px 0 calc(34% + 17px)' }}><span>{lo}%</span><span>{hi}%</span></div>
      <Src>Polls listed by Wikipedia</Src>
    </section>
  );
}

export function RoadNow({ e, now }: { e: ElectionData; now: number }) {
  const r = e.race2028;
  if (!r) return <section className="ocard"><p className="dek">The 2028 polls are not available right now.</p></section>;
  return (
    <>
      <PrimaryCard r={r} party="D" />
      <PrimaryCard r={r} party="R" />
      {r.matchups && <Matchups list={r.matchups} />}
      <Votes e={e} now={now} />
    </>
  );
}

/** Every vote from here to November 2028, primaries included. */
function Votes({ e, now }: { e: ElectionData; now: number }) {
  // The home stops at Super Tuesday: the later states are on the Primaries screen
  const all = e.race2028?.field?.calendar ?? [], st = all.findIndex(c => c.superTuesday);
  const cal = st >= 0 ? all.slice(0, st + 1) : all.slice(0, 7), more = all.length - cal.length;
  const rows = [
    ...(e.calendar ?? []).map(c => ({ date: c.date, title: c.title, note: c.kind === 'general' ? 'General election' : c.kind === 'offyear' ? 'Off-year elections' : c.kind === 'primary' ? 'Primary' : 'Special or listed race' })),
    ...cal.map(c => ({ date: c.date, title: c.superTuesday ? `Super Tuesday: ${c.states.join(', ')}` : c.states.join(', '), note: `Democratic primary, ${c.delegates} delegates` })),
  ].filter(x => at(x.date) > now - DAY).sort((a, b) => a.date.localeCompare(b.date));
  if (!rows.length) return null;
  return (
    <section className="ocard">
      <h2>When America votes</h2>
      <p className="dek">The dates already set, up to the presidential election.{more > 0 ? ` ${more} later primary dates are under Primaries.` : ''}</p>
      <div className="olist">{rows.map(x => <div key={x.date + x.title} className="r"><time>{dayShort(at(x.date))}<small>{x.date.slice(0, 4)}</small></time><div><b>{x.title}</b><small>{x.note}</small></div></div>)}</div>
      <Src>Fixed election dates, civicAPI, Wikipedia's primary calendar</Src>
    </section>
  );
}

// ---------- primaries ----------

function People({ title, list, note }: { title: string; list: Person[]; note?: string }) {
  if (!list.length) return null;
  return (
    <div style={{ marginBottom: 14 }}>
      <div className="lab" style={{ marginBottom: 4 }}>{title} · {list.length}</div>
      {note && <p className="dek" style={{ marginTop: 0 }}>{note}</p>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: '6px 16px' }}>
        {list.map(p => <div key={p.name} style={{ fontSize: 13, lineHeight: 1.3 }}><b style={{ fontWeight: 550 }}>{p.name}</b>{p.role && <small style={{ ...ink3, display: 'block' }}>{p.role}</small>}</div>)}
      </div>
    </div>
  );
}

/** Polls and betting markets side by side: they measure different things and often disagree. */
function PollsAndOdds({ p, odds }: { p: PrimaryPolls; odds: Odds[] }) {
  const names = [...new Set([...p.avg.map(x => x.name), ...odds.map(o => find(p.avg, o.name)?.name ?? o.name)])];
  const rows = names.map(n => ({ n, poll: find(p.avg, n)?.pct ?? null, odd: find(odds, n)?.p ?? null })).sort((a, b) => (b.odd ?? 0) - (a.odd ?? 0) || (b.poll ?? 0) - (a.poll ?? 0)).slice(0, 12);
  return (
    <section className="ocard">
      <h2>Polls and markets</h2>
      <p className="dek">Polls say who voters would pick today; the markets give the chance of being the nominee in the end.</p>
      <table className="otable">
        <thead><tr><th>Name</th><th className="n">Polls</th><th className="n">Chance</th></tr></thead>
        <tbody>{rows.map(x => <tr key={x.n}><td>{x.n}</td><td className="n">{x.poll == null ? '–' : `${x.poll}%`}</td><td className="n">{x.odd == null ? 'under 2%' : `${Math.round(x.odd * 100)}%`}</td></tr>)}</tbody>
      </table>
      <Src>Wikipedia poll list, Polymarket</Src>
    </section>
  );
}

function LatestPrimary({ p }: { p: PrimaryPolls }) {
  const cols = p.avg.slice(0, 5).map(x => x.name);
  return (
    <section className="ocard">
      <h2>Latest primary polls</h2>
        <table className="otable">
          <thead><tr><th>Pollster</th>{cols.map(c => <th key={c} className="n">{last(c)}</th>)}</tr></thead>
          <tbody>{p.latest.filter((x, i) => p.latest.findIndex(y => y.pollster === x.pollster) === i).map(x => { const top = Math.max(...Object.values(x.v)); return <tr key={x.pollster + x.date}><td>{x.pollster}<br /><small style={ink3}>{dayShort(at(x.date))} · {x.n?.toLocaleString('en-US')} {x.type}</small></td>{cols.map(c => <td key={c} className="n" style={{ fontWeight: x.v[c] === top ? 700 : 400 }}>{x.v[c] ?? '–'}</td>)}</tr>; })}</tbody>
        </table>
      <Src>A dash means the pollster did not offer that name</Src>
    </section>
  );
}

function Delegates({ cal }: { cal: NonNullable<Race2028['field']>['calendar'] }) {
  if (!cal.length) return null;
  const max = Math.max(...cal.map(c => c.delegates));
  return (
    <section className="ocard">
      <h2>The Democratic primary calendar</h2>
      <p className="dek">Pledged delegates at stake on each date set so far. The Republican order starts with Iowa and New Hampshire; its dates are not set yet.</p>
      {cal.map(c => (
        <div key={c.date} style={{ display: 'grid', gridTemplateColumns: '82px minmax(0, 1fr) 36px', gap: 10, alignItems: 'center', fontSize: 13, padding: '5px 0' }}>
          <b style={{ fontVariantNumeric: 'tabular-nums' }}>{dayShort(at(c.date))}</b>
          <span><span style={{ lineHeight: 1.3 }}>{c.superTuesday && <b>Super Tuesday · </b>}{c.states.join(', ')}</span><span style={{ display: 'block', height: 6, borderRadius: 3, marginTop: 3, width: `${Math.max(1, (c.delegates / max) * 100)}%`, background: INK.D }} /></span>
          <Score as="b"><span style={{ display: 'block', textAlign: 'right' }}>{c.delegates}</span></Score>
        </div>
      ))}
      <Src>Wikipedia, from the Democratic convention call</Src>
    </section>
  );
}

export function PrimariesScreen({ e }: { e: ElectionData; now: number }) {
  const [party, setParty] = useState<Party>('D');
  const r = e.race2028, p = r?.[party], f = r?.field?.[party];
  if (!r || (!p && !f)) return <section className="ocard"><p className="dek">The primary polls are not available right now.</p></section>;
  // The names worth a line: those leading now
  const lines = p?.avg.slice(0, 6).map(x => x.name).filter(n => p.trend.some(t => t.v[n] != null)) ?? [];
  return (
    <>
      <section className="ocard" data-full>
        <Chips label="Party" items={[{ k: 'D' as Party, label: 'Democrats' }, { k: 'R' as Party, label: 'Republicans' }]} value={party} set={setParty} />
        <h2>The {party === 'D' ? 'Democratic' : 'Republican'} race, month by month</h2>
        <p className="dek">Average of all the national primary polls ended in each month. Months with few polls jump around.</p>
        {p && <MonthLines rows={p.trend} names={lines} colors={LINES} />}
        <Src>Polls listed by Wikipedia</Src>
      </section>
      <PrimaryCard r={r} party={party} rows={10} />
      {p && <PollsAndOdds p={p} odds={r.odds?.[party] ?? []} />}
      {f && <section className="ocard">
        <h2>Who may run</h2>
        <People title="Running" list={f.declared} />
        <People title="Exploratory committee" list={f.exploring} />
        <People title="Interested" list={f.interested} note="They said so themselves in the last six months." />
        <People title="Mentioned by the press" list={f.mentioned} />
        <Src>Wikipedia</Src>
      </section>}
      {f && f.declined.length > 0 && <section className="ocard">
        <h2>Who will not run</h2>
        <People title="Have said no" list={f.declined} />
        <Src>Wikipedia</Src>
      </section>}
      {p && <LatestPrimary p={p} />}
      {party === 'D' && r.field && <Delegates cal={r.field.calendar} />}
    </>
  );
}

// ---------- Senate 2028 ----------

export function Senate2028({ e }: { e: ElectionData }) {
  const [pick, setPick] = useState<string | null>(null);
  const seats = e.race2028?.senate;
  if (!seats?.length) return <section className="ocard"><p className="dek">The 2028 Senate seats are not available right now.</p></section>;
  const side = (s: Seat2028) => (s.party === 'R' ? 'R' : 'D');
  const margin = (s: Seat2028) => (s.share == null ? null : (side(s) === 'D' ? 1 : -1) * Math.max(1, (s.share - 50) * 2));
  const cells: Record<string, StateCell> = {};
  for (const s of seats) if (!cells[s.st]) cells[s.st] = { fill: s.share == null ? marginFill(side(s) === 'D' ? 8 : -8) : marginFill(margin(s), 30), tip: <><div>{s.senator} ({s.party})</div>{s.share != null && <div>{s.share.toFixed(1)}% last time</div>}<div className="k">{s.status}</div></> };
  const n = (p: Party) => seats.filter(s => side(s) === p).length;
  const close = [...seats].filter(s => s.share != null).sort((a, b) => a.share! - b.share!);
  const leaving = seats.filter(s => /retir|not running|resign|lost/i.test(s.status)), open = seats.filter(s => s.special);
  const shown = pick ? seats.filter(s => s.st === pick) : [];
  const known = seats.filter(s => s.running.length && !s.running.every(x => x.name === s.senator));
  return (
    <>
      <section className="ocard" data-full>
        <h2>{seats.length} Senate seats on the ballot: {n('D')} Democratic, {n('R')} Republican</h2>
        <p className="dek">Colored by the party that holds the seat, deeper where the senator won by more last time. Click a state for the details.</p>
        <div className="tm-pair">
          <UsMap cells={cells} selected={pick} onPick={s => setPick(pick === s ? null : s)} />
          <div style={{ columns: '270px 2', columnGap: 24, alignSelf: 'center' }}>{[...seats].sort((a, b) => a.state.localeCompare(b.state)).map(s => <div key={s.st + s.special} onClick={() => setPick(s.st)} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: 8, padding: '5px 0', borderTop: '1px solid var(--o-line)', fontSize: 13, breakInside: 'avoid', cursor: 'pointer' }}><span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}><i className="cy-dot" style={{ background: INK[side(s)] }} /><b>{s.state}</b> <small style={ink3}>{s.senator}{s.special ? ', special' : ''}</small></span><small style={ink3}>{s.share == null ? '–' : `${s.share.toFixed(1)}%`}</small></div>)}</div>
        </div>
        {shown.map(s => <div key={s.st + s.special} style={{ marginTop: 12, fontSize: 13.5 }}><b>{STATE_NAME[s.st]}{s.special ? ' (special election)' : ''}</b>: {s.senator} ({s.party}){s.share != null ? `, ${s.share.toFixed(1)}% last time` : ''}. {s.status}.{s.running.length ? ` In the race: ${s.running.map(x => `${x.name} (${x.party})`).join(', ')}.` : ''}</div>)}
        <Src>Wikipedia, 2028 United States Senate elections</Src>
      </section>
      <section className="ocard">
        <h2>The seats won by the least</h2>
        <p className="dek">Share of the vote the last time each seat was contested: the lower, the more open the race.</p>
        {close.slice(0, 12).map(s => <Bar key={s.st} label={s.state} tag={`${s.senator} (${s.party})`} v={s.share!} max={70} color={INK[side(s)]} dec={1} />)}
        <Src>Wikipedia</Src>
      </section>
      <section className="ocard">
        <h2>Already moving</h2>
        <table className="otable"><tbody>
          {leaving.map(s => <tr key={`l${s.st}`}><td><b>{s.state}</b></td><td>{s.senator} ({s.party}) is leaving</td></tr>)}
          {open.map(s => <tr key={`o${s.st}`}><td><b>{s.state}</b></td><td>Special election: {s.senator.toLowerCase() === 'to be appointed' ? 'the interim senator is still to be appointed' : `${s.senator} (${s.party}) holds the seat`}</td></tr>)}
          {known.map(s => <tr key={`k${s.st}${s.special}`}><td><b>{s.state}</b></td><td>{s.running.filter(x => x.name !== s.senator).map(x => `${x.name} (${x.party})`).join(', ')} {s.running.filter(x => x.name !== s.senator).length > 1 ? 'are' : 'is'} in the race</td></tr>)}
          <tr><td><b>Running again</b></td><td>{seats.filter(s => /^Incumbent running/i.test(s.status)).map(s => s.senator).join(', ') || 'Nobody yet'}</td></tr>
          <tr><td><b>Not decided</b></td><td>{seats.filter(s => /unknown/i.test(s.status)).length} senators have not said</td></tr>
        </tbody></table>
        <Src>Wikipedia</Src>
      </section>
    </>
  );
}
