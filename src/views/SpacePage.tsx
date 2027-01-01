import { Fragment } from 'react';
import { Phased } from '../components/Phased';
import { HomeTop, Rank, Src, headTo } from '../components/cards';
import { Tbc } from '../components/common';
import { MoveBanner, MoveLine } from '../components/peeks';
import { crewMoves, isNear } from '../core/orbit';
import { Hero } from '../components/sheet';
import { ScreenTabs, useTab } from '../components/tabs';
import { Theatre } from '../components/Theatre';
import { useData } from '../core/store';
import { DAY, countdown, dayLong, dayShort, hhmm } from '../core/time';
import type { Launch, SpaceData } from '../sources/spaceData';
import { CrewedByYear, HistoryScreen, Milestones, useSpaceHistory } from './SpaceHistory';
import { ArtemisScreen, byStep, ClassScreen, CREWED_SINCE, DeepSpace, EventList, IssScreen, isTiangong, MissionGantt, MonthBars, NewsList, OrbitMissions, Patch, SPACE_TABS, SpacexScreen, classProgress, evTime, netLabel, pill } from './SpaceScreens';

/** Human spaceflight: Home sums everything up; a screen each for what is coming, Artemis, the ISS, SpaceX, the astronaut class and the history. */
export function SpacePage() {
  const { space, now } = useData();
  const [tab, setTab] = useTab(SPACE_TABS);
  const h = useSpaceHistory();
  if (!space) return <Hero id="space" dek="Loading spaceflight data…" />;
  const manifest = new Map<string, Launch>();
  [...(space.crewed ?? []), ...(space.starship?.upcoming ?? []), ...(space.artemis ?? []).filter(l => !l.past)].forEach(l => manifest.set(l.id, l));
  const upcoming = [...manifest.values()].filter(l => Date.parse(l.net) > now - 3 * 3600e3 && !isTiangong(`${l.mission} ${l.description}`)).sort((a, b) => Date.parse(a.net) - Date.parse(b.net));
  const nextCrewed = upcoming.find(l => l.crewed);
  const nextStarship = upcoming.find(l => l.starship);
  const people = space.people ?? [];
  const dataMissing = !space.crewed && !space.people;
  const Head = headTo(setTab);

  const events = (space.events ?? []).filter(e => Date.parse(e.date) > now - 3 * 3600e3 && !isTiangong(`${e.name} ${e.location} ${e.description}`));
  // Station operations: no press conferences, nothing about Artemis or Starship
  const ops = events.filter(e => !/press|conference|briefing|broadcast|artemis|starship/i.test(`${e.type} ${e.name}`));
  const onIss = people.filter(p => !/CNSA|CMSA/.test(p.agency));
  // Missions in orbit, newest launch first
  const missions = [...(space.missions ?? [])].filter(m => !isTiangong(`${m.destination} ${m.name}`)).sort((a, b) => Date.parse(b.launched) - Date.parse(a.launched));
  const artemisNext = (space.artemis ?? []).find(l => !l.past);
  const iss = space.iss, exp = iss?.expedition, sx = space.spacex, sxNext = sx?.upcoming.find(l => Date.parse(l.net) > now);
  const corps = space.corps, cp = corps ? classProgress(corps, now) : null;
  const news = space.news ?? [];

  // The next crew up and the next one home
  const crewed = crewMoves(space, now), moves = crewed.filter((m, i) => crewed.findIndex(x => x.kind === m.kind) === i);
  const nextLaunch = <NextLaunch next={upcoming[0]} now={now} />;
  const inOrbit = (head: React.ReactNode) => (
    <div className="ocard">
      {head}
      <div className="kpis">
        <div className="kpi"><b>{people.length || '–'}</b><span>People in space</span></div>
        <div className="kpi"><b>{onIss.length || '–'}</b><span>On the ISS</span></div>
        <div className="kpi"><b>{people.length - onIss.length}</b><span>On China's station</span></div>
      </div>
      {moves.length > 0 && <div className="orb-moves">{moves.map(m => (isNear(m, now) ? <MoveBanner key={m.kind + m.name} m={m} now={now} /> : <MoveLine key={m.kind + m.name} m={m} now={now} />))}</div>}
      {missions.length > 0 && <OrbitMissions missions={missions} now={now} />}
    </div>
  );

  return (
    <>
      <Hero id="space" dek={dataMissing ? 'Launch data is being refreshed; NASA news is below.' : `${people.length} people are in orbit right now.${nextCrewed ? ` Next crewed launch: ${nextCrewed.mission}, ${nextCrewed.tbc ? `expected ${netLabel(nextCrewed)}` : dayLong(Date.parse(nextCrewed.net))}.` : ''}${nextStarship ? ` Next Starship flight ${nextStarship.tbc ? 'expected' : 'set for'} ${nextStarship.tbc ? netLabel(nextStarship) : dayShort(Date.parse(nextStarship.net))}.` : ''}`} />
      <ScreenTabs tabs={SPACE_TABS} tab={tab} set={setTab} label="Spaceflight screens" />
      {tab === 'artemis' ? <ArtemisScreen space={space} now={now} />
        : tab === 'iss' ? <IssScreen space={space} now={now} />
        : tab === 'spacex' ? <SpacexScreen space={space} now={now} />
        : tab === 'class' ? <ClassScreen space={space} now={now} />
        : tab === 'history' ? <HistoryScreen h={h} />
        : tab === 'now' ? <>
          {nextLaunch}
          {inOrbit(<h2>In orbit now</h2>)}
          <NextAtStation ops={ops} now={now} shown={3} />
          <ManifestCard upcoming={upcoming} />
          <div className="ocard"><h2>On the calendar</h2><EventList events={events} shown={5} now={now} empty="Nothing scheduled." /></div>
          <div className="ocard"><h2>From NASA</h2><NewsList items={news} shown={5} /></div>
          <section className="ocard" data-full>
            <h2>Missions in space, past and planned</h2>
            <p className="dek">Every vehicle at the ISS, with Artemis and the crewed flights to come. Solid bars are time already spent; dashed bars are planned or usual stays, ending at the planned undocking where AstronauticAgenda gives one.</p>
            <MissionGantt space={space} now={now} />
          </section>
          <section className="ocard" data-full>
            <div className="tm-pair" style={{ gap: 24, alignItems: 'stretch' }}>
              <div className="map f1-map" style={{ minHeight: 420 }}><Theatre open={() => {}} only="space" initial="world" /></div>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <h2>Beyond Earth orbit</h2>
                <DeepSpace space={space} now={now} />
                <Src>Probes and flybys, from AstronauticAgenda. On the map: the station's path and the next launch sites.</Src>
              </div>
            </div>
          </section>
        </> : <Phased id="space">
          <HomeTop title="Human Spaceflight" facts={[
            ['First human in space', 'Yuri Gagarin, 12 April 1961'],
            ['ISS crewed since', '2 November 2000'],
            ['Next crewed launch', nextCrewed ? `${nextCrewed.mission}, ${nextCrewed.tbc ? netLabel(nextCrewed) : dayShort(Date.parse(nextCrewed.net))}` : '–'],
            ['Next to the Moon', artemisNext ? `${artemisNext.mission}, ${netLabel(artemisNext)}` : '–'],
          ]} honours={[[people.length || '–', 'people in space now'], ...(h ? [[h.crewed.length, 'crewed launches since 1961'] as [number, string]] : []), [Math.floor((now - CREWED_SINCE) / DAY).toLocaleString('en-US'), 'days the ISS has never been empty'], ...(sx ? [[sx.stats.total, 'SpaceX launches'] as [number, string]] : [])]} />
          <Fragment key="next">{nextLaunch}</Fragment>
          {inOrbit(<Head to="now" label="In orbit">In orbit now</Head>)}
          <section className="ocard">
            <Head to="artemis" label="Artemis">Artemis, back to the Moon</Head>
            {artemisNext && (
              <div className="sp-rc">
                <Patch src={artemisNext.patch} name={artemisNext.mission} size={64} />
                <div>
                  <b>{artemisNext.mission}</b>
                  <small>{artemisNext.tbc ? 'No earlier than ' : ''}{netLabel(artemisNext)}</small>
                  <small>{artemisNext.crew?.map(c => c.name).join(', ')}</small>
                </div>
              </div>
            )}
            <div style={{ marginTop: 10 }}><Rank rows={byStep(space.artemisFlow)} first="140px" last="48px" /></div>
            <Src>Steps to launch that NASA has reported done</Src>
          </section>
          <section className="ocard">
            <Head to="iss" label="ISS">International Space Station</Head>
            <div className="sp-rc">
              <Patch src={exp?.patch} name={exp?.name ?? 'ISS'} size={64} />
              <div>
                <b>{exp?.name ?? 'ISS'}</b>
                <small>Commander: {exp?.crew.find(c => /commander/i.test(c.role))?.name ?? '–'}</small>
                <small>{iss ? `${iss.station.onboard ?? onIss.length} aboard · ${iss.station.docked ?? '–'} vehicles docked` : `${onIss.length} aboard`}</small>
              </div>
            </div>
            <div className="olist" style={{ marginTop: 8 }}>{ops.slice(0, 8).map((e, i) => <div key={e.id} className="r" data-more={i >= 3 || undefined} style={{ gridTemplateColumns: '78px 1fr' }}><time>{dayShort(Date.parse(e.date))}<small>{evTime(e)}</small></time><div><b>{e.name}</b><small>{e.type}</small></div></div>)}</div>
          </section>
          {sx && (
            <section className="ocard">
              <Head to="spacex" label="SpaceX">SpaceX in {sx.year}</Head>
              <p className="dek">{sx.yearCount} launches, {sx.stats.streak} successes in a row.{sxNext ? ` Next: ${sxNext.name} on ${sxNext.rocket}, ${sxNext.tbc ? netLabel({ precision: null, ...sxNext }) : `in ${countdown(Date.parse(sxNext.net) - now)}`}.` : ''}</p>
              <MonthBars d={sx} now={now} />
            </section>
          )}
          {corps && cp && (
            <section className="ocard">
              <Head to="class" label="Astronaut class">The next astronauts</Head>
              <div className="sp-rc">
                <div className="sp-big">{Math.round(cp.pct * 100)}%<small>of training</small></div>
                <div>
                  <b>{corps.group.nickname ?? corps.group.title}</b>
                  <small>{corps.members.length} candidates · {corps.status === 'graduated' ? 'graduated' : cp.month ? `month ${cp.month} of ~24` : corps.status}</small>
                  <span className="bar"><i style={{ width: `${cp.pct * 100}%` }} /></span>
                </div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 12 }}>{corps.members.map(m => m.image && <img key={m.name} className="sp-face" src={m.image} alt={m.name} title={m.name} loading="lazy" style={{ width: 40, height: 40 }} />)}</div>
            </section>
          )}
          <section className="ocard"><Head to="now" label="In orbit">Headlines</Head><NewsList items={news} shown={4} /></section>
          {h && <CrewedByYear h={h} full head={<Head to="history" label="History">Sixty-five years of crewed launches</Head>} />}
          <Milestones head={<Head to="history" label="History">Milestones</Head>} />
        </Phased>}
    </>
  );
}

// Launch Library's full agency names, shortened for one line
const shortAgency = (p: string) => p.replace(/National Aeronautics and Space Administration/i, 'NASA').replace(/.*\(ROSCOSMOS\).*/i, 'Roscosmos').replace(/China Aerospace Science and Technology Corporation/i, 'CASC');

function NextLaunch({ next, now }: { next?: Launch; now: number }) {
  return (
    <div className="ocard s-next" data-first>
      <div className="lab">Next launch</div>
      {next ? (
        <>
          <h3>{next.mission}<Tbc e={next} /></h3>
          <div className="when">{next.rocket} · {shortAgency(next.provider)} · {next.pad}</div>
          <div className="when">{next.tbc ? `Expected ${netLabel(next)}` : `${dayLong(Date.parse(next.net))} · ${hhmm(Date.parse(next.net))} Rome`} · <span style={{ color: pill(next.status).color }}>{pill(next.status).label}</span></div>
          <div className="s-cd">{countdown(Date.parse(next.net) - now)}<small>{next.tbc ? 'to the end of the window' : 'T-minus'}</small></div>
        </>
      ) : <div>Waiting for the launch schedule.</div>}
    </div>
  );
}

function NextAtStation({ ops, now, shown }: { ops: NonNullable<SpaceData['events']>; now: number; shown: number }) {
  return (
    <div className="ocard">
      <div className="lab">Next at the station</div>
      {ops[0] ? (
        <>
          <h3 style={{ margin: 0, fontSize: 18 }}>{ops[0].name}</h3>
          <div className="when">{ops[0].type} · {dayLong(Date.parse(ops[0].date))} · {evTime(ops[0]).replace(/^(\d.*)$/, '$1 Rome')}</div>
          <div className="s-cd" style={{ fontSize: 30 }}>{countdown(Date.parse(ops[0].date) - now)}</div>
        </>
      ) : <div>No docking, spacewalk or splashdown scheduled.</div>}
      {ops.length > 1 && <div className="olist" style={{ marginTop: 12 }}>{ops.slice(1).map((e, i) => <div key={e.id} className="r" data-more={i >= shown || undefined} style={{ gridTemplateColumns: '78px 1fr' }}><time>{dayShort(Date.parse(e.date))}<small>{evTime(e)}</small></time><div><b>{e.name}</b><small>{e.type}</small></div></div>)}</div>}
    </div>
  );
}

function ManifestCard({ upcoming }: { upcoming: Launch[] }) {
  return (
    <div className="ocard">
      <h2>Launch manifest</h2>
      <p className="dek">Crewed flights, Starship and Artemis, in Rome time. "TBC" means the provider has only given a month or a window.</p>
      <div className="olist">
        {upcoming.map((l, i) => (
          <div key={l.id} className="r" data-more={i >= 6 || undefined}>
            <time>{l.tbc ? netLabel(l) : dayShort(Date.parse(l.net))}<small>{l.tbc ? 'TBC' : hhmm(Date.parse(l.net))}</small></time>
            <div>
              <b>{l.mission}</b> {l.crewed && <span className="tbc">CREW</span>}{l.starship && <span className="tbc">STARSHIP</span>}{l.artemis && <span className="tbc">ARTEMIS</span>}
              <small>{l.rocket} · {shortAgency(l.provider)}</small>
            </div>
            <span className="x" style={{ color: pill(l.status).color }}>{pill(l.status).label}</span>
          </div>
        ))}
        {!upcoming.length && <div style={{ color: 'var(--o-ink3)' }}>The manifest refreshes hourly from Launch Library.</div>}
      </div>
    </div>
  );
}
