// News feeds that browsers cannot read directly (no CORS), fetched server-side.
import { readFile } from 'node:fs/promises';
import { get, parseFeed } from './lib.mjs';

const gnews = (q, days = 7) => `https://news.google.com/rss/search?q=${encodeURIComponent(`${q} when:${days}d`)}&hl=en-US&gl=US&ceid=US:en`;

// Google finds the words anywhere in an article: the title has to be about the subject too.
// Fashion: the four big weeks, couture, and who designs for whom.
const FASHION = /(?:paris|milan|new york|london)\b.*\b(?:fashion week|menswear|men'?s (?:week|calendar|shows?|fashion))|fashion week.*\b(?:paris|milan|new york|london)\b|\b(?:pfw|mfw|nyfw|lfw)\b|couture|pitti uomo|runway (?:show|debut)|catwalk|ready-to-wear|(?:creative|artistic) director/i;
// Aggregators and local papers that reprint captions
const NOT_FASHION = /newsbreak|daily news|daily herald|character media|sortir|\bosf\b|wwlp|^esa$|\bnasa\b|european space|space\.com|side-line/i;
// "Haute couture" is also the name of albums and of pictures taken from orbit
const OFF_FASHION = /\b(?:satellites?|space station|(?:from|in) (?:space|orbit)|astronauts?|vinyl|(?:debut|new|second|third|studio) album)\b/i;
const VENDEE = /vend[ée]e globe|\bimoca\b|route du rhum|transat jacques vabre|the ocean race atlantic/i;
const FEEDER = /\b(?:F2|F3|Formula (?:2|3|Two|Three))\b/;
// Milan: about the men's first team; the transfer rumours have their own panel (collector `milan`)
const MILAN = /^(?!.*\bwomen|.*\bfemminile|.*\bfuturo\b|.*\bprimavera\b|.*\bu-?(?:19|20|23)\b)(?=.*(?:\bac milan\b|rossoner|(?<!inter )\bmilan\b(?! fashion))).*$/i;
const RUMOUR = /transfer|rumou?r|\bbid\b|target|signing|swap|\bloan|linked|€|£|interest|contract|offer|alternative to|monitor|face decision|favou?rs\b|eyeing|speculation|^reports:/i;
// Betting, score pages and fixture lists are not news
const FILLER = /\bodds\b|live score|prediction|betting|fixtures|kick-off time|tv channel|live stream|how to watch|^watch\b|youth sector|line-?ups?\b/i;

const FEEDS = [
  { passion: 'milan', source: 'Google News', url: gnews('"AC Milan"', 5), filter: { test: t => MILAN.test(t) && !RUMOUR.test(t) && !FILLER.test(t) } },
  { passion: 'royal', source: 'The Guardian', url: 'https://www.theguardian.com/uk/monarchy/rss' },
  { passion: 'royal', source: 'Royal Central', url: 'https://royalcentral.co.uk/feed/' },
  { passion: 'royal', source: 'BBC News', url: 'https://feeds.bbci.co.uk/news/uk/rss.xml', filter: /\b(king|queen|prince|princess|royals?|palace|monarch|monarchy)\b/i },
  { passion: 'fashion', source: 'WWD', url: 'https://wwd.com/feed/', filter: FASHION },
  { passion: 'fashion', source: 'Vogue', url: 'https://www.vogue.com/feed/rss', filter: FASHION },
  { passion: 'fashion', source: 'Google News', url: gnews('"Paris Fashion Week" OR "Milan Fashion Week" OR "London Fashion Week" OR "New York Fashion Week" OR "Pitti Uomo" OR "haute couture"', 21), filter: FASHION, not: NOT_FASHION },
  { passion: 'fashion', source: 'Google News', url: gnews('"creative director" (site:wwd.com OR site:vogue.com OR site:businessoffashion.com OR site:fashionnetwork.com OR site:fashionunited.com)', 21), filter: /(?:creative|artistic) director|couture|fashion week/i },
  { passion: 'awards', source: 'Variety', url: 'https://variety.com/v/film/awards/feed/' },
  { passion: 'elez', source: 'Politico', url: 'https://rss.politico.com/congress.xml', filter: /senate|house|midterm|election|poll|campaign/i },
  { passion: 'cicl', source: 'Cyclingnews', url: 'https://www.cyclingnews.com/feeds.xml' },
  { passion: 'sci', source: 'Ski Racing', url: 'https://skiracing.com/feed/' },
  { passion: 'sci', source: 'Google News', url: gnews('"Alpine Skiing World Cup" OR "FIS Alpine" OR "alpine skiing" Shiffrin OR Odermatt OR Goggia') },
  { passion: 'tennis', source: 'ESPN', url: 'https://www.espn.com/espn/rss/tennis/news' },
  // ESPN's feed often holds only old articles
  { passion: 'tennis', source: 'Google News', url: gnews('ATP tennis (Sinner OR Alcaraz OR Djokovic OR Zverev OR "Australian Open" OR "Roland Garros" OR Wimbledon)', 14) },
  { passion: 'wec', source: 'Sportscar365', url: 'https://sportscar365.com/feed/', filter: /WEC|Le Mans|Hypercar|endurance/i },
  { passion: 'more', source: 'Motorsport.com', url: 'https://www.motorsport.com/rss/motogp/news/' },
  { passion: 'more', source: 'Motorsport.com', url: 'https://www.motorsport.com/rss/wrc/news/' },
  { passion: 'more', source: 'Motorsport.com', url: 'https://www.motorsport.com/rss/indycar/news/', filter: /\bIndy(?:anapolis)? 500\b/i },
  { passion: 'more', source: 'Motorsport.com', url: 'https://www.motorsport.com/rss/nascar-cup/news/', filter: /\bDaytona 500\b/i },
  // Google News search feeds for the passions without a dedicated feed
  { passion: 'dakar', source: 'Google News', url: gnews('"Dakar Rally"') },
  { passion: 'ac', source: 'Google News', url: gnews('"America\'s Cup" Naples') },
  { passion: 'wec', source: 'Google News', url: gnews('WEC Hypercar') },
  { passion: 'space', source: 'Google News', url: gnews('astronauts OR "Starship" OR "Artemis"') },
  // Motorsport.com's own F2 and F3 feeds stopped years ago
  { passion: 'more', source: 'Google News', url: gnews('FIA ("Formula 2" OR "Formula 3") 2027', 14), filter: FEEDER },
  { passion: 'more', source: 'Google News', url: gnews('"Vendée Globe" OR IMOCA', 30), filter: VENDEE },
  { passion: 'wc', source: 'Google News', url: gnews('"Euro 2028" OR "2030 World Cup" OR "UEFA Nations League" OR "Italy national team" OR Azzurri') },
  { passion: 'oly', source: 'Google News', url: gnews('"LA28" OR "Los Angeles 2028" OR "French Alps 2030" Olympics') },
];

const oldSeason = t => { const y = t.match(/\b(?:spring|fall|resort|pre-fall|couture)\b[^\d]*((?:19|20)\d\d)\b/i); return Boolean(y) && Number(y[1]) < new Date().getFullYear() - 1; };

/** Older than this is an archive, not news: some feeds never drop their old articles. */
const MAX_AGE = 45 * 86400e3;
// Google answers 429 to a burst: its searches go one at a time, with one more try for a refusal
const sleep = ms => new Promise(r => setTimeout(r, ms));
let googleQueue = Promise.resolve();
function google(url) {
  const run = async () => {
    for (let attempt = 0; ; attempt++) {
      try { const t = await get(url, { browser: true }); await sleep(250); return t; }
      catch (err) { if (!/^(429|503)/.test(err.message) || attempt >= 1) throw err; await sleep(4000); }
    }
  };
  const p = googleQueue.then(run, run);
  googleQueue = p.catch(() => {});
  return p;
}

/** Google News titles end with the publisher: "Shiffrin wins in Gosau - Reuters". */
const splitTitle = t => {
  const i = t.lastIndexOf(' - ');
  if (i <= 0) return [t, null];
  const title = t.slice(0, i).trim(), pub = t.slice(i + 3).trim();
  // FashionNetwork signs twice: "… - FashionNetwork - The World's Fashion Business News"
  const own = title.match(/^(.*\S) - (FashionNetwork)\b[^-]*$/i);
  return own ? [own[1], own[2]] : [title, pub];
};
const storyKey = t => t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export async function collectNews() {
  const prev = await readFile(new URL('../../public/data/news.json', import.meta.url), 'utf8').then(JSON.parse).catch(() => ({ items: [] }));
  const now = Date.now(), young = t => now - t < MAX_AGE;
  const results = await Promise.allSettled(FEEDS.map(async f => {
    const isGoogle = f.source === 'Google News';
    const seen = new Set();
    const feed = parseFeed(isGoogle ? await google(f.url) : await get(f.url, { browser: true }));
    // Google sometimes answers with an empty list: that is a refusal, not a week without news
    if (isGoogle && !feed.length) throw new Error('empty feed');
    return feed
      .filter(i => i.title && young(i.time))
      .map(i => { const [title, pub] = isGoogle ? splitTitle(i.title) : [i.title, null]; return { ...i, title, source: pub ?? f.source }; })
      .filter(i => (!f.filter || f.filter.test(i.title)) && !f.not?.test(i.source))
      // Vogue republishes its archive as new ("Gucci Fall 1997 Ready-to-Wear"): old seasons are not news
      .filter(i => f.passion !== 'fashion' || (!oldSeason(i.title) && !OFF_FASHION.test(i.title)))
      // The same agency story comes back from every local paper that prints it
      .filter(i => { const k = storyKey(i.title); return !seen.has(k) && seen.add(k); })
      .slice(0, 12)
      .map(i => ({ id: `${f.source}:${i.link || i.title}`, passion: f.passion, title: i.title, source: i.source, time: new Date(i.time).toISOString(), url: i.link }));
  }));
  const status = {};
  FEEDS.forEach((f, i) => {
    let k = `${f.source} (${f.passion})`;
    for (let n = 2; k in status; n++) k = `${f.source} (${f.passion}) ${n}`;
    status[k] = results[i].status === 'fulfilled' ? `${results[i].value.length} items` : String(results[i].reason).slice(0, 80);
  });
  // Two feeds of the same section can carry the same headline: the first one stays
  const told = new Set();
  const items = results.flatMap(r => (r.status === 'fulfilled' ? r.value : [])).filter(i => { const k = `${i.passion}:${storyKey(i.title)}`; return !told.has(k) && told.add(k); });
  // A section whose feeds all failed keeps the articles it had
  for (const p of new Set(FEEDS.map(f => f.passion))) {
    const mine = FEEDS.map((f, i) => [f, results[i]]).filter(([f]) => f.passion === p);
    if (mine.every(([, r]) => r.status === 'rejected')) items.push(...(prev.items ?? []).filter(i => i.passion === p && young(Date.parse(i.time))));
  }
  return { updated: new Date().toISOString(), status, items };
}
