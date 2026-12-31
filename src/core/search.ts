// The Center's search: understands a question in Italian or English ("quando gioca il Milan",
// "Patriots results", "Milan Inter") as a subject, a direction in time and the words left over.
import { DAY, romeAt, fmt } from './time';
import type { NewsItem, ObsEvent, PassionId } from './types';

export const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’'`]/g, ' ').replace(/[^a-z0-9& ]+/g, ' ').replace(/\s+/g, ' ').trim();

/** Ways to name each passion; the longest match wins. */
const ALIASES: [PassionId, string[]][] = [
  ['milan', ['ac milan', 'milan', 'rossoneri']],
  ['pats', ['new england patriots', 'new england', 'patriots', 'pats']],
  ['nfl', ['nfl', 'super bowl', 'football americano']],
  ['texas', ['texas longhorns', 'longhorns', 'texas football', 'texas']],
  ['cfb', ['college football', 'cfb', 'cfp', 'playoff college']],
  ['dodgers', ['los angeles dodgers', 'la dodgers', 'dodgers']],
  ['mlb', ['mlb', 'baseball', 'world series']],
  ['nba', ['nba', 'basket', 'basketball', 'pallacanestro']],
  ['f1', ['formula 1', 'formula one', 'formula uno', 'f1', 'ferrari', 'gran premio', 'grand prix']],
  ['wec', ['wec', 'le mans', 'endurance', 'hypercar']],
  ['dakar', ['dakar']],
  ['more', ['more sports', 'altri sport', 'motogp', 'moto gp', 'moto2', 'moto3', 'wrc', 'rally', 'indy 500', 'indianapolis', 'daytona', 'vendee globe', 'vendee', 'f2', 'f3']],
  ['elez', ['us elections', 'elezioni', 'election', 'elections', 'senate', 'senato', 'midterm', 'midterms', 'congress', 'trump']],
  ['space', ['human spaceflight', 'spazio', 'space', 'spacex', 'nasa', 'artemis', 'starship', 'iss', 'astronauti', 'astronaut', 'astronauts', 'razzo', 'lancio', 'lanci', 'launch']],
  ['cicl', ['cycling', 'ciclismo', 'giro d italia', 'giro', 'tour de france', 'tour', 'vuelta', 'sanremo', 'roubaix', 'pogacar']],
  ['sci', ['alpine skiing', 'sci alpino', 'sci', 'ski', 'skiing', 'slalom', 'gigante', 'discesa', 'super g']],
  ['tennis', ['tennis', 'wimbledon', 'roland garros', 'us open', 'australian open', 'slam', 'sinner', 'alcaraz']],
  ['ac', ['america s cup', 'americas cup', 'coppa america', 'luna rossa', 'vela', 'sailing']],
  ['royal', ['the royal family', 'royal family', 'royals', 'royal', 'reali', 'famiglia reale', 'corona', 'king charles', 're carlo']],
  ['awards', ['awards season', 'awards', 'oscars', 'oscar', 'premi', 'golden globes', 'golden globe', 'bafta', 'cannes', 'venezia', 'film', 'cinema']],
  ['fashion', ['fashion weeks', 'fashion week', 'fashion', 'moda', 'sfilate', 'sfilata']],
  ['wc', ['world cup', 'euros', 'euro 2028', 'mondiali', 'mondiale', 'europei', 'nazionale', 'italia', 'italy', 'azzurri']],
  ['oly', ['olympic games', 'olympics', 'olympic', 'olimpiadi', 'olimpiade', 'giochi olimpici', 'paralimpiadi', 'la 2028', 'la28']],
  ['apple', ['apple', 'iphone', 'wwdc', 'ios']],
];
const WORDS = ALIASES.flatMap(([id, list]) => list.map(a => ({ id, a }))).sort((x, y) => y.a.length - x.a.length);

/** Italian names whose events are listed in English */
const EN: Record<string, string> = { italia: 'italy', azzurri: 'italy', nazionale: 'italy', mondiali: 'world cup', mondiale: 'world cup', europei: 'euro', gigante: 'giant slalom', discesa: 'downhill', 'gran premio': 'gp', 'grand prix': 'gp', cinema: '', film: '', 'moto gp': 'motogp' };
const STOP = new Set(('a ad al alla alle agli ai allo con contro vs v versus chi che cosa cos e ed di da del della delle dei degli dal dalla il lo la le gli i un una uno in nel nella su per tra fra si ci ha hanno ho sono sara mi dimmi mostra mostrami cerca trova tutte tutti tutto quali quale qual quante quanti come '
  + 'quando gioca giocano giochera giocato giocate giocata gioco partita partite gara gare incontro incontri match matches game games race races event events evento eventi prossima prossimo prossime prossimi ultima ultimo ultime ultimi risultato risultati calendario orario ora ore data date dove '
  + 'when where who whom what which how does do did is are was were the of on at to for and or against play plays played playing next last latest previous upcoming past result results score scores schedule fixture fixtures calendar time show me find all my team squadra stagione season ieri oggi domani today tomorrow yesterday weekend week settimana questo questa this').split(' '));

export type When = 'past' | 'next' | null;
export interface Query { text: string; passion: PassionId | null; when: When; day: 'today' | 'tomorrow' | 'yesterday' | 'weekend' | null; /** words left once the subject and the question are taken out */ rest: string[]; /** the subject as it was named ("motogp", "wimbledon"): narrows the passion when its events carry the name */ named: string[]; /** every meaningful word, subject included */ words: string[] }

export function parse(q: string): Query {
  let t = ` ${norm(q)} `;
  const words = t.trim().split(' ').filter(w => w && !STOP.has(w));
  const day = / (oggi|today|stasera|tonight) /.test(t) ? 'today' : / (domani|tomorrow) /.test(t) ? 'tomorrow' : / (ieri|yesterday) /.test(t) ? 'yesterday' : / weekend /.test(t) ? 'weekend' : null;
  const when: When = / (giocat[oaei]|ultim[oaei]|risultat[oi]|vint[oaei]|pers[oaei]|passat[oaei]|played|won|lost|last|latest|previous|past|results?|scores?|did) /.test(t) ? 'past'
    : / (quando|prossim[oaei]|gioca|giocano|giochera|calendario|orario|when|next|upcoming|schedule|fixtures?|plays?) /.test(t) ? 'next' : null;
  let passion: PassionId | null = null, named: string[] = [];
  const hit = WORDS.find(w => t.includes(` ${w.a} `));
  if (hit) { passion = hit.id; named = (EN[hit.a] ?? hit.a).split(' ').filter(w => !STOP.has(w)); t = t.replace(` ${hit.a} `, ' '); }
  return { text: norm(q), passion, when, day, named, rest: t.trim().split(' ').filter(w => w && !STOP.has(w)), words };
}

/** Everyday names that differ from the source's. */
/** Sections of the pages, as asked in Italian */
const SECTION: Record<string, string> = { senato: 'senate', camera: 'house', governatori: 'governors', stati: 'states', storia: 'history', rosa: 'roster', piloti: 'drivers', squadre: 'teams', giocatori: 'players', circuiti: 'circuits', atleti: 'athletes', classifica: 'season', notizie: 'news', marche: 'brands', citta: 'cities', collezioni: 'collections', prodotti: 'products' };
export const section = (w: string) => SECTION[w] ?? w;
const NICK: Record<string, string> = { inter: 'internazionale', juve: 'juventus', barca: 'barcelona', psg: 'paris', spurs: 'spurs', niners: '49ers', bama: 'alabama', 'a&m': 'a&m' };
export const alias = (w: string) => NICK[w] ?? w;
/** The word begins a word of the text ("juv" finds Juventus, "inter" finds Internazionale but not "winter"). */
export const hasWord = (text: string, w: string) => { const t = ` ${text}`; return t.includes(` ${w}`) || (NICK[w] != null && t.includes(` ${NICK[w]}`)); };
export const hasAll = (text: string, words: string[]) => words.every(w => hasWord(text, w));

export const eventText = (e: ObsEvent) => norm([e.title, e.sub, e.place, e.home?.name, e.away?.name, e.home?.abbr, e.away?.abbr].filter(Boolean).join(' '));

/** Start and end of the asked day in Rome. */
export function dayWindow(day: Query['day'], now: number): [number, number] | null {
  if (!day) return null;
  const [y, m, d] = fmt(now, { year: 'numeric', month: '2-digit', day: '2-digit' }).split('/').reverse().map(Number);
  const start = romeAt(y, m, d);
  if (day === 'today') return [start, start + DAY];
  if (day === 'tomorrow') return [start + DAY, start + 2 * DAY];
  if (day === 'yesterday') return [start - DAY, start];
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const sat = wd === 0 ? start - DAY : start + (6 - wd) * DAY;
  return [sat, sat + 2 * DAY];
}

export function searchEvents(events: ObsEvent[], q: Query, now: number): ObsEvent[] {
  const w = dayWindow(q.day, now);
  if (!q.words.length && !w) return [];
  return events.filter(e => (!w || (e.start >= w[0] && e.start < w[1])) && (!q.words.length || hasAll(eventText(e), q.words)));
}
export const searchNews = (news: NewsItem[], words: string[]) => (words.length ? news.filter(n => { const t = ` ${norm(n.title)} `; return words.every(w => t.includes(` ${w} `) || t.includes(` ${alias(w)} `)); }) : []);
