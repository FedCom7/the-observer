// What each sport's history screen offers of its past editions, and from where.
import { useState } from 'react';
import { CupArchive, LeagueArchive } from './ArchiveGames';
import { WikiArchive, yearly, type Edition } from './ArchiveWiki';
import { Chips } from './tabs';

export { CupArchive, LeagueArchive };
export { F1Archive } from './ArchiveF1';
export { SlamArchive } from './ArchiveSlams';

const NOW = new Date().getFullYear();
const yy = (y: number) => String(y).slice(2);
/** A season that spans the new year, named by the year it ends. */
const winter = (from: number, to: number, page: (span: string) => string): Edition[] =>
  Array.from({ length: to - from + 1 }, (_, i) => to - i).map(y => { const span = `${y - 1}–${yy(y)}`; return { k: String(y), label: span, page: page(span) }; });

const TABLES = 'Pick an edition, then a section; names in blue open their own page.';

const LEAGUES = {
  nfl: { sport: 'football', league: 'nfl', team: '17', from: 2002, seasons: yearly(1970, NOW, y => `${y} NFL season`) },
  cfb: { sport: 'football', league: 'college-football', team: '251', from: 2004, seasons: yearly(1998, NOW, y => `${y} NCAA Division I FBS football season`) },
  mlb: { sport: 'baseball', league: 'mlb', team: '19', from: 2003, seasons: yearly(1903, NOW, y => `${y} Major League Baseball season`, [1904, 1994]) },
  nba: { sport: 'basketball', league: 'nba', team: '13', from: 2003, seasons: winter(1977, NOW, s => `${s} NBA season`) },
} as const;

/** Every game of any team, then the season as a whole: standings, playoffs, awards. */
export function LeaguePast({ id }: { id: keyof typeof LEAGUES }) {
  const l = LEAGUES[id];
  return (
    <>
      <LeagueArchive sport={l.sport} league={l.league} team={l.team} from={l.from} />
      <WikiArchive title="Past seasons: standings and playoffs" intro={TABLES} editions={[...l.seasons]} />
    </>
  );
}

// The calendar links each rally's general article: this year's edition is named after it
const rally = (year: string, links: string[]) => { const t = links.find(x => /\brall(y|ye)\b/i.test(x) && !/championship|list of|\(rallying\)/i.test(x)); return t ? `${year} ${t}` : null; };

export const WrcPast = () => <WikiArchive event={rally} title="Past WRC seasons, rally by rally" intro="Calendar, results and standings; open a rally for its stages and final classification." editions={yearly(1979, NOW, y => `${y} World Rally Championship`)} />;

export const FeederPast = () => (
  <>
    <WikiArchive title="Formula 2, season by season" intro="Poles, winners and standings of every round." editions={yearly(2017, NOW, y => (y >= 2019 ? `${y} Formula 2 Championship` : `${y} FIA Formula 2 Championship`))} />
    <WikiArchive title="Formula 3, season by season" intro="Poles, winners and standings of every round." editions={yearly(2019, NOW, y => `${y} FIA Formula 3 Championship`)} />
  </>
);

export const ClassicsPast = () => (
  <>
    <WikiArchive title="Indianapolis 500, every edition" intro="Qualifying, grid and race classification." editions={yearly(1946, NOW - 0, y => `${y} Indianapolis 500`)} />
    <WikiArchive title="Daytona 500, every edition" intro="Qualifying, duels and race results." editions={yearly(1959, NOW, y => `${y} Daytona 500`)} />
  </>
);

export const VendeePast = () => <WikiArchive title="Vendée Globe, every edition" intro="Entrants, results and retirements." editions={['2024–2025', '2020–2021', '2016–2017', '2012–2013', '2008–2009', '2004–2005', '2000–2001', '1996–1997', '1992–1993', '1989–1990'].map(s => ({ k: s.slice(-4), label: s, page: `${s} Vendée Globe` }))} />;

export const DakarPast = () => <WikiArchive title="Every Dakar, stage by stage" intro="Stage winners and final standings of each category." editions={yearly(1979, NOW, y => `${y} Dakar Rally`, [2008])} />;

export const WecPast = () => <WikiArchive title="Past WEC seasons" intro="Calendar, race winners and standings; open a race for qualifying and classification." editions={[
  ...yearly(2021, NOW, y => `${y} FIA World Endurance Championship`),
  { k: '2020', label: '2019–20', page: '2019–20 FIA World Endurance Championship' }, { k: '2019', label: '2018–19', page: '2018–19 FIA World Endurance Championship' },
  ...yearly(2012, 2017, y => `${y} FIA World Endurance Championship`),
]} />;

export const LeMansPast = () => <WikiArchive title="Every 24 Hours of Le Mans" intro="Entry list, qualifying and the full classification." editions={yearly(1949, NOW, y => `${y} 24 Hours of Le Mans`)} />;

export const SkiPast = () => (
  <>
    <WikiArchive title="Past World Cup seasons" intro="Every race with its podium, and the standings." editions={winter(2001, NOW, s => `${s} FIS Alpine Ski World Cup`)} />
    <WikiArchive title="Past World Championships" intro="Medallists of every event." editions={yearly(2001, NOW, y => `FIS Alpine World Ski Championships ${y}`).filter(e => +e.k % 2 === 1)} />
  </>
);

export const AcPast = () => <WikiArchive title="Past America's Cups, race by race" intro="Challenger series and the match." editions={[2024, 2021, 2017, 2013, 2010, 2007, 2003, 2000, 1995, 1992, 1988, 1987, 1983].map(y => ({ k: String(y), label: String(y), page: `${y} America's Cup` }))} />;

export const CupsPast = () => (
  <>
    <CupArchive />
    <WikiArchive title="Every World Cup and Euro" intro={TABLES} editions={[
      ...yearly(1930, 2026, y => `${y} FIFA World Cup`).filter(e => (+e.k - 1930) % 4 === 0 && e.k !== '1942' && e.k !== '1946').concat({ k: '1950', label: '1950', page: '1950 FIFA World Cup' }),
      ...yearly(1960, 2024, y => `UEFA Euro ${y}`).filter(e => +e.k % 4 === 0),
    ].map(e => ({ ...e, k: e.page, label: e.page.startsWith('UEFA') ? `Euro ${e.label}` : `World Cup ${e.label}` })).sort((a, b) => b.label.slice(-4).localeCompare(a.label.slice(-4)))} />
  </>
);

const GAMES = [
  ...yearly(1896, 2024, y => `${y} Summer Olympics`).filter(e => +e.k % 4 === 0 && !['1916', '1940', '1944'].includes(e.k)).map(e => ({ ...e, label: `${e.k} Summer` })),
  ...yearly(1924, 2026, y => `${y} Winter Olympics`).filter(e => (+e.k <= 1992 ? +e.k % 4 === 0 : (+e.k - 1994) % 4 === 0) && !['1940', '1944'].includes(e.k)).map(e => ({ ...e, label: `${e.k} Winter` })),
].sort((a, b) => b.label.localeCompare(a.label));

export const OlympicsPast = () => (
  <>
    <WikiArchive title="Italy, Games by Games" intro="Medallists and results by sport." editions={GAMES.map(e => ({ k: e.label, label: e.label, page: `Italy at the ${e.page}` }))} />
    <WikiArchive title="Medal tables" intro="Every Summer and Winter Games." editions={GAMES.map(e => ({ k: e.label, label: e.label, page: `${e.page} medal table` }))} />
  </>
);

const CYCLING = ['Tour de France', "Giro d'Italia", 'Vuelta a España', 'Milan–San Remo', 'Tour of Flanders', 'Paris–Roubaix', 'Liège–Bastogne–Liège', 'Il Lombardia', 'Strade Bianche', 'Amstel Gold Race', 'La Flèche Wallonne', 'Paris–Nice', 'Tirreno–Adriatico', "UCI Road World Championships – Men's road race"];

export function CyclingPast() {
  const [race, setRace] = useState(CYCLING[0]);
  return (
    <>
      <section className="ocard arc" data-full><Chips label="Race" items={CYCLING.map(r => ({ k: r, label: r.replace('UCI Road World Championships – Men\'s road race', 'World Championship') }))} value={race} set={setRace} /></section>
      <WikiArchive key={race} title={`${race.replace('UCI Road World Championships – Men\'s road race', 'World Championship')}, past editions`} intro="Stages, teams and classifications." editions={yearly(2005, NOW, y => `${y} ${race}`)} />
    </>
  );
}
