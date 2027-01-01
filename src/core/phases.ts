// Where every passion is in its year, and how much it matters today.
// The cycle gives the phase from the date; what the sources say (a season that is over, a team knocked out,
// a rally under way) wins over the calendar. The homes use it to put the right cards first.
import { PASSIONS } from './passions';
import { DAY, HOUR, fmt } from './time';
import type { NewsItem, ObsEvent, PassionId } from './types';

/** peak: what the year is about; on: under way; soon: about to start; off: pause */
export type Kind = 'peak' | 'on' | 'soon' | 'off';
export interface Phase {
  /** "MM-DD" every year, or "YYYY-MM-DD" for what does not come back every year */
  from: string;
  name: string;
  kind: Kind;
  /** What counts now, in one sentence */
  say: string;
  /** The cards to open the page with: a card's key, the tab its title opens, or a piece of its title */
  top: string[];
  /** Cards that can wait, on top of the history */
  low?: string[];
  /** The phase as the league's own feed calls it */
  feed?: 'pre' | 'regular' | 'post' | 'off';
  /** A followed team is only in it if it still has a game to play */
  alive?: boolean;
  /** Only in odd years */
  odd?: boolean;
}

const f = (from: string, name: string, kind: Kind, say: string, top: string[], more: Partial<Phase> = {}): Phase => ({ from, name, kind, say, top, ...more });

const CYCLE: Record<PassionId, Phase[]> = {
  milan: [
    f('01-01', 'Winter transfer window', 'on', 'The league goes on while the winter window is open: games, table and market count together.', ['next', 'market', 'This season', 'Serie A', 'players out']),
    f('02-04', 'Second half of the season', 'on', 'The window is shut: points, form and who is fit decide the season.', ['next', 'Serie A', 'This season', 'roster'], { low: ['market'] }),
    f('04-01', 'Run-in', 'peak', 'The last weeks, when the places in the table are settled.', ['next', 'Serie A', 'This season', 'players out'], { low: ['market'] }),
    f('06-01', 'Summer transfer window', 'off', 'No league games: who arrives, who leaves, and how the season just ended compares.', ['market', 'news', 'This season', 'roster', 'next']),
    f('07-15', 'Pre-season', 'soon', 'Friendlies and the last signings before the league starts.', ['next', 'market', 'news', 'roster']),
    f('08-20', 'First months of the season', 'on', 'The league is under way and the squad takes shape.', ['next', 'This season', 'Serie A', 'roster']),
  ],
  pats: [
    f('01-01', 'End of the regular season', 'peak', 'The last games decide seeds and places in the playoffs.', ['next', 'power', 'This season', 'injury'], { alive: true }),
    f('01-12', 'Playoffs', 'peak', 'Win or go home, up to the Super Bowl in February.', ['next', 'injury', 'This season', 'leaders'], { alive: true }),
    f('02-16', 'Free agency', 'off', 'The season is over: the roster is rebuilt, first with free agents and then with the draft.', ['news', 'This season', 'roster', 'next']),
    f('04-15', 'Draft', 'soon', 'The draft at the end of April is the next day that changes the team.', ['news', 'roster', 'This season', 'next']),
    f('05-10', 'Off-season', 'off', 'Spring work and no games: a good time for the history.', ['next', 'news', 'last seasons', 'great years']),
    f('07-20', 'Training camp', 'soon', 'Camp and preseason games before the opening week.', ['next', 'news', 'roster', 'injury']),
    f('09-05', 'Regular season', 'on', 'One game a week: the next one, the division and the injuries.', ['next', 'This season', 'power', 'injury']),
  ],
  nfl: [
    f('01-01', 'End of the regular season', 'peak', 'The last week settles the fourteen playoff places.', ['next', 'playoff places', 'Who wins', 'road ahead']),
    f('01-12', 'Playoffs', 'peak', 'One game each, up to the Super Bowl in February.', ['next', 'Who wins', 'road ahead', 'strongest'], { low: ['leaders'] }),
    f('02-16', 'Free agency', 'off', 'The champions are known and the market opens in March.', ['news', 'last champions', 'Most Super Bowls', 'next'], { low: ['playoff places', 'Who wins'] }),
    f('04-15', 'Draft', 'soon', 'Thirty-two teams pick the best college players at the end of April.', ['news', 'strongest', 'road ahead', 'next'], { low: ['playoff places'] }),
    f('05-10', 'Off-season', 'off', 'No games until August: the history of the league and the road to the opening week.', ['news', 'road ahead', 'last champions', 'best since'], { low: ['playoff places', 'leaders'] }),
    f('07-20', 'Preseason', 'soon', 'Camps and preseason games before the opening week in September.', ['next', 'Who wins', 'news', 'road ahead'], { low: ['playoff places'] }),
    f('09-05', 'Regular season', 'on', 'Eighteen weeks: the next big game, the playoff places, the strongest teams.', ['next', 'playoff places', 'strongest', 'leaders']),
  ],
  texas: [
    f('01-01', 'Bowls and playoff', 'peak', 'Every game can be the last one of the season.', ['next', 'The playoff', 'This season', 'leaders'], { alive: true }),
    f('01-28', 'Signing and spring practice', 'off', 'The season is over: recruits, transfers and spring practice build the next one.', ['news', 'This season', 'roster', 'last seasons'], { low: ['The playoff'] }),
    f('05-01', 'Off-season', 'off', 'No games until the end of August: a good time for the history.', ['next', 'news', 'last seasons', 'great years'], { low: ['The playoff'] }),
    f('08-01', 'Fall camp', 'soon', 'The last weeks of work before the first kickoff.', ['next', 'news', 'roster', 'SEC'], { low: ['The playoff'] }),
    f('08-27', 'Regular season', 'on', 'Twelve games: each one moves the ranking and the SEC.', ['next', 'This season', 'SEC', 'The playoff']),
    f('11-22', 'Rivalry and title games', 'peak', 'The last Saturdays before the playoff field is chosen.', ['next', 'The playoff', 'SEC', 'This season'], { alive: true }),
    f('12-08', 'Bowls and playoff', 'peak', 'Every game can be the last one of the season.', ['next', 'The playoff', 'This season', 'leaders'], { alive: true }),
  ],
  cfb: [
    f('01-01', 'Bowls and playoff', 'peak', 'The bracket is down to the last teams: the national final is in January.', ['bracket', 'next', 'Who wins the title', 'Next games'], { low: ['heisman', 'conferences'] }),
    f('01-28', 'Signing and spring practice', 'off', 'The champions are known: recruits, transfers and the first looks at next season.', ['news', 'last champions', 'Most titles', 'heisman'], { low: ['Who wins the title', 'next'] }),
    f('05-01', 'Off-season', 'off', 'No games until the end of August: the history of the sport and the favourites for next season.', ['news', 'Most titles', 'last champions', 'heisman'], { low: ['Who wins the title', 'next'] }),
    f('08-01', 'Fall camp', 'soon', 'Polls and predictions before the first kickoff.', ['next', 'rankings', 'strongest teams', 'heisman']),
    f('08-27', 'Regular season', 'on', 'Every Saturday moves the ranking and the road to the playoff.', ['next', 'rankings', 'Next games', 'strongest teams']),
    f('11-22', 'Rivalry and title games', 'peak', 'Conference titles first, then the committee picks the twelve.', ['next', 'rankings', 'Who wins the title', 'conferences']),
    f('12-08', 'Bowls and playoff', 'peak', 'Twelve teams in the bracket, and a bowl for dozens more.', ['bracket', 'next', 'Who wins the title', 'Next games'], { low: ['conferences'] }),
  ],
  dodgers: [
    f('01-01', 'Hot stove', 'off', 'No games: trades and signings, with spring training in February.', ['Latest moves', 'news', 'This season', 'next'], { feed: 'off' }),
    f('02-12', 'Spring training', 'soon', 'Exhibition games in Arizona before opening day.', ['next', 'Latest moves', 'news', 'roster'], { feed: 'pre' }),
    f('03-24', 'Regular season', 'on', 'A game almost every day until the end of September.', ['next', 'This season', 'NL West', 'leaders'], { feed: 'regular' }),
    f('07-20', 'Trade deadline', 'on', 'The last trades, and the division race.', ['next', 'NL West', 'Latest moves', 'This season'], { feed: 'regular' }),
    f('09-01', 'Pennant race', 'peak', 'The last month settles the division and the seeds.', ['next', 'NL West', 'October', 'leaders'], { feed: 'regular' }),
    f('09-29', 'October', 'peak', 'The postseason, up to the World Series.', ['next', 'October', 'leaders', 'This season'], { feed: 'post', alive: true }),
    f('11-05', 'Off-season', 'off', 'Awards, free agents and the winter trades.', ['Latest moves', 'news', 'This season', 'last seasons'], { feed: 'off' }),
  ],
  mlb: [
    f('01-01', 'Hot stove', 'off', 'No games: trades and signings, with spring training in February.', ['latest moves', 'news', 'next', 'last champions'], { feed: 'off', low: ['playoff teams'] }),
    f('02-12', 'Spring training', 'soon', 'Camps in Arizona and Florida before opening day.', ['next', 'latest moves', 'news', 'run differentials'], { feed: 'pre', low: ['playoff teams'] }),
    f('03-24', 'Regular season', 'on', '162 games each: standings, run differentials and the best players.', ['next', 'playoff teams', 'run differentials', 'hitters'], { feed: 'regular' }),
    f('07-20', 'Trade deadline', 'on', 'The last trades decide who goes for it.', ['next', 'playoff teams', 'news', 'run differentials'], { feed: 'regular' }),
    f('09-01', 'Pennant race', 'peak', 'The last month settles the twelve playoff places.', ['next', 'playoff teams', 'run differentials', 'hitters'], { feed: 'regular' }),
    f('09-29', 'October', 'peak', 'The postseason, up to the World Series.', ['next', 'spotlight', 'playoff teams', 'news'], { feed: 'post' }),
    f('11-05', 'Off-season', 'off', 'Awards, free agents and the winter trades.', ['latest moves', 'news', 'spotlight', 'last champions'], { feed: 'off', low: ['playoff teams'] }),
  ],
  nba: [
    f('01-01', 'Regular season', 'on', 'The middle of the season: the two conferences and the award races.', ['next', 'the season ended', 'strongest', 'MVP'], { feed: 'regular' }),
    f('02-05', 'Trade deadline and All-Star', 'on', 'Trades first, then the All-Star break.', ['next', 'news', 'the season ended', 'MVP'], { feed: 'regular' }),
    f('03-01', 'Run to the playoffs', 'on', 'The last weeks settle seeds and play-in places.', ['next', 'the season ended', 'Who wins', 'MVP'], { feed: 'regular' }),
    f('04-14', 'Playoffs', 'peak', 'Best of seven, up to the Finals in June.', ['next', 'spotlight', 'Who wins', 'news'], { feed: 'post', low: ['final table'] }),
    f('06-22', 'Draft and free agency', 'off', 'The champions are known: the draft, then the market.', ['news', 'last champions', 'Who wins', 'Most titles'], { feed: 'off', low: ['final table'] }),
    f('08-01', 'Off-season', 'off', 'No games until October: a good time for the history.', ['news', 'Most titles', 'last champions', 'best since'], { feed: 'off', low: ['final table'] }),
    f('10-01', 'Preseason', 'soon', 'Exhibition games before opening night.', ['next', 'Who wins', 'news', 'strongest'], { feed: 'pre', low: ['final table'] }),
    f('10-20', 'First months of the season', 'on', 'The season is under way and the strengths become clear.', ['next', 'the season ended', 'strongest', 'Points per game'], { feed: 'regular' }),
  ],
  f1: [
    f('01-01', 'Winter break', 'off', 'No racing until March: last season in numbers and the news of the new cars.', ['news', 'Drivers,', 'Constructors,', 'next'], { low: ['weekend'] }),
    f('02-01', 'Launches and testing', 'soon', 'New cars and winter tests before the first race.', ['next', 'news', 'fastest cars', 'weekend']),
    f('03-04', 'Season under way', 'on', 'The next weekend, the two championships, the fastest cars.', ['next', 'weekend', 'Drivers,', 'latest', 'Constructors,']),
    f('08-03', 'Summer break', 'on', 'The teams are on holiday: the state of the championships at the break.', ['next', 'Drivers,', 'Constructors,', 'Team-mates']),
    f('08-20', 'Second half', 'on', 'The next weekend, the two championships, the fastest cars.', ['next', 'weekend', 'Drivers,', 'latest', 'Constructors,']),
    f('10-25', 'Title run-in', 'peak', 'The last races settle the two championships.', ['next', 'Drivers,', 'weekend', 'Constructors,', 'latest']),
    f('12-10', 'Winter break', 'off', 'The season is over: the final tables and the news of next year.', ['Drivers,', 'Constructors,', 'news', 'latest'], { low: ['weekend'] }),
  ],
  wec: [
    f('01-01', 'Winter break', 'off', 'No racing until the spring: entries, calendar and the champions of last season.', ['news', 'next', 'Hypercar drivers', 'Race winners']),
    f('03-01', 'Season opener', 'soon', 'The prologue tests and the first race of the year.', ['next', 'news', 'fastest', 'Hypercar drivers']),
    f('04-10', 'The road to Le Mans', 'on', 'The spring races lead to the 24 Hours in June.', ['next', '24 Hours of Le Mans', 'latest', 'Hypercar drivers']),
    f('06-01', 'Le Mans', 'peak', 'The fortnight of the 24 Hours.', ['next', '24 Hours of Le Mans', 'last Le Mans', 'Most Le Mans', 'fastest']),
    f('06-21', 'Second half', 'on', 'After Le Mans, the races that decide the titles.', ['next', 'latest', 'Hypercar drivers', 'Hypercar manufacturers']),
    f('11-12', 'After the season', 'off', 'The champions are known: the final tables.', ['Hypercar drivers', 'Hypercar manufacturers', 'news', 'Race winners']),
  ],
  dakar: [
    f('01-01', 'Start of the rally', 'soon', 'The last days before the prologue.', ['next', 'numbers', 'news', 'route']),
    f('01-25', 'After the rally', 'off', 'The winners are known: results, records and the makes that count.', ['leaders', 'last winners', 'winning makes', 'news'], { low: ['next'] }),
    f('05-01', 'Off-season', 'off', 'Waiting for the next route: the history of the rally.', ['last winners', 'Most wins by car', 'winning makes', 'news'], { low: ['next'] }),
    f('11-01', 'Countdown', 'soon', 'The route is out and the crews get ready for January.', ['next', 'numbers', 'news', 'route']),
  ],
  more: [
    f('01-01', 'Monte Carlo and Daytona', 'on', 'The rally season opens in January and the Daytona 500 follows in February.', ['next', 'big days', 'Coming up', 'World Rally', 'Daytona']),
    f('02-25', 'Seasons under way', 'on', 'MotoGP, Formula 2 and Formula 3 join the rallies.', ['next', 'Coming up', 'MotoGP riders', 'World Rally']),
    f('05-10', 'The month of Indianapolis', 'peak', 'The 500 is at the end of May, in the middle of the MotoGP season.', ['next', 'Indianapolis', 'Coming up', 'MotoGP riders']),
    f('06-02', 'Middle of the season', 'on', 'Every series is under way.', ['next', 'MotoGP riders', 'Coming up', 'World Rally', 'Formula 2']),
    f('09-15', 'Title fights', 'on', 'The last rounds settle the championships.', ['next', 'MotoGP riders', 'World Rally', 'Formula 2', 'Coming up']),
    f('11-28', 'Winter break', 'off', 'The champions are known: the final tables and the next dates.', ['big days', 'MotoGP riders', 'World Rally', 'news']),
  ],
  space: [f('01-01', 'In orbit all year', 'on', 'No season here: who is up there now and what flies next.', ['next', 'In orbit now', 'iss', 'artemis'])],
  cicl: [
    f('01-01', 'Before the first race', 'soon', 'The WorldTour opens in Australia in January.', ['next', 'ahead', 'news', 'Most wins in']),
    f('01-18', 'Season openers', 'on', 'The first races, waiting for the spring classics.', ['next', 'ahead', 'news', 'monument']),
    f('03-01', 'Spring classics', 'peak', 'Four of the five Monuments fall between March and April.', ['next', 'monument', 'ahead', 'Most Monuments']),
    f('05-01', 'Giro d’Italia', 'peak', 'Three weeks for the first Grand Tour of the year.', ['next', 'Grand Tours,', 'news', 'Most Grand Tours']),
    f('06-03', 'The road to the Tour', 'on', 'The June stage races before the Tour de France.', ['next', 'ahead', 'Grand Tours,', 'news']),
    f('06-28', 'Tour de France', 'peak', 'The biggest race of the year.', ['next', 'Grand Tours,', 'news', 'Most Grand Tours']),
    f('07-29', 'The Vuelta and the summer', 'peak', 'Summer classics and the last Grand Tour.', ['next', 'Grand Tours,', 'ahead', 'Most wins in']),
    f('09-15', 'Worlds and autumn classics', 'peak', 'The rainbow jersey, then the last Monument in Lombardy.', ['next', 'monument', 'Most wins in', 'Teams with']),
    f('10-20', 'Winter break', 'off', 'The season is over: who won the most and what comes back in January.', ['Most wins in', 'Teams with', 'Grand Tours,', 'monument']),
  ],
  sci: [
    f('01-01', 'The January classics', 'peak', 'The great races of the winter, from Adelboden to Kitzbühel.', ['next', 'Last podiums', "Men's World Cup", "Women's World Cup"]),
    f('02-01', 'World Championships', 'peak', 'Two weeks of medals in the middle of the World Cup.', ['worlds', 'next', 'Last podiums', 'Italians on'], { odd: true }),
    f('02-18', 'Race for the globes', 'peak', 'The last races settle the overall and the discipline globes.', ['next', "Women's World Cup", "Men's World Cup", 'Last podiums'], { low: ['worlds'] }),
    f('03-28', 'Off-season', 'off', 'No races until October: the final tables and the records.', ["Women's World Cup", "Men's World Cup", 'Italians on', 'news']),
    f('10-01', 'Before Sölden', 'soon', 'The World Cup opens on the glacier at the end of October.', ['next', 'news', "Women's World Cup", "Men's World Cup"]),
    f('11-10', 'World Cup under way', 'on', 'North America first, then the races before Christmas.', ['next', 'Last podiums', "Women's World Cup", "Men's World Cup"]),
  ],
  tennis: [
    f('01-01', 'Before the Australian Open', 'soon', 'The first Slam of the year is in January.', ['next', 'ATP ranking', 'strongest', 'Italians']),
    f('01-15', 'Australian Open', 'peak', 'The first Slam of the year.', ['court', 'next', 'ATP ranking', 'Italians', 'strongest']),
    f('02-02', 'Between the Slams', 'off', 'No Slam until the end of May: ranking and form.', ['ATP ranking', 'champions of', 'next', 'strongest']),
    f('05-20', 'Roland Garros', 'peak', 'The Slam on clay.', ['court', 'next', 'ATP ranking', 'Italians', 'strongest']),
    f('06-09', 'Grass', 'soon', 'Three weeks on grass before Wimbledon.', ['next', 'strongest', 'ATP ranking', 'champions of']),
    f('06-26', 'Wimbledon', 'peak', 'The Slam on grass.', ['court', 'next', 'ATP ranking', 'Italians', 'strongest']),
    f('07-14', 'The American summer', 'soon', 'Hard courts on the way to the US Open.', ['next', 'ATP ranking', 'champions of', 'strongest']),
    f('08-26', 'US Open', 'peak', 'The last Slam of the year.', ['court', 'next', 'ATP ranking', 'Italians', 'strongest']),
    f('09-15', 'After the Slams', 'off', 'The four Slams are done: the champions of the year and the records.', ['champions of', 'ATP ranking', 'Most Grand Slam', 'news']),
  ],
  ac: [
    f('2026-01-01', 'Preliminary regattas', 'on', 'The crews race in identical boats and build the big ones.', ['next', 'last regatta', 'sails fastest', 'news']),
    f('2026-12-01', 'The road to Naples', 'soon', 'The preliminary regattas are behind: the Cup is sailed in Naples in summer 2027.', ['next', 'sails fastest', 'news', 'naples']),
    f('2027-06-10', 'The Cup in Naples', 'peak', 'The weeks the whole cycle is about.', ['next', 'news', 'naples', 'sails fastest']),
    f('2027-08-01', 'After the Cup', 'off', 'The Cup is won: the winner writes the rules of the next one.', ['history', 'news', 'last eight']),
  ],
  royal: [
    f('01-01', 'Start of the year', 'on', 'A quiet start: birthdays, the first engagements, the plans for the year.', ['diary', 'Birthdays', 'next', 'news']),
    f('03-01', 'Spring engagements', 'on', 'Commonwealth Day, Easter and the spring visits.', ['next', 'diary', 'news', 'workload']),
    f('06-01', 'Trooping, Garter and Ascot', 'peak', 'The busiest weeks of the ceremonial year.', ['next', 'diary', 'Birthdays', 'news']),
    f('07-20', 'Summer at Balmoral', 'off', 'Few public engagements until September.', ['news', 'succession', 'workload', 'longest reigns']),
    f('09-10', 'Autumn diary', 'on', 'Visits and audiences start again.', ['diary', 'next', 'workload', 'news']),
    f('11-01', 'Remembrance and Christmas', 'peak', 'Remembrance Sunday, the diplomatic season and Christmas at Sandringham.', ['next', 'diary', 'news', 'Birthdays']),
  ],
  awards: [
    f('01-01', 'Nominations and ceremonies', 'peak', 'The weeks that decide the Oscars: guild prizes, nominations, the final vote.', ['next', 'favourites', 'Coming up', 'most honoured']),
    f('03-20', 'After the Oscars', 'off', 'The season is over: the winners and the records.', ['last Best Pictures', 'most Oscars', 'news', 'announcements']),
    f('05-08', 'Cannes', 'on', 'The first festival that shapes the next season.', ['news', 'next', 'announcements', 'most honoured']),
    f('06-01', 'Between the festivals', 'off', 'A pause before Venice, Telluride and Toronto.', ['last Best Pictures', 'most Oscars', 'news', 'next']),
    f('08-25', 'Autumn festivals', 'on', 'Venice, Telluride and Toronto show the films of the season.', ['next', 'favourites', 'news', 'Coming up']),
    f('11-01', 'Critics and nominations', 'on', 'The first prizes sort the favourites.', ['next', 'most honoured', 'favourites', 'Coming up']),
  ],
  fashion: [
    f('01-01', 'Menswear and couture', 'peak', 'Milan and Paris for men, then haute couture in Paris.', ['next', 'Who opens', 'cities', 'news']),
    f('02-05', 'Women’s fashion month', 'peak', 'New York, London, Milan and Paris, one after the other.', ['next', 'Who opens', 'cities', 'latest reviews']),
    f('03-14', 'Between the seasons', 'off', 'No big week until June: reviews and numbers of the last one.', ['latest reviews', 'How big', 'next', 'news']),
    f('06-08', 'Menswear and couture', 'peak', 'Milan and Paris for men, then haute couture in Paris.', ['next', 'Who opens', 'cities', 'news']),
    f('07-14', 'Between the seasons', 'off', 'A pause before the September month.', ['latest reviews', 'next', 'How big', 'news']),
    f('08-30', 'Women’s fashion month', 'peak', 'New York, London, Milan and Paris, one after the other.', ['next', 'Who opens', 'cities', 'latest reviews']),
    f('10-10', 'Between the seasons', 'off', 'No big week until January: reviews and numbers of the last one.', ['latest reviews', 'How big', 'next', 'news']),
  ],
  wc: [
    f('2026-07-20', 'Between two tournaments', 'soon', 'The road to Euro 2028: who Italy plays and when.', ['next', 'group', 'next tournaments', 'strongest']),
    f('2027-03-20', 'Euro 2028 qualifying', 'on', 'The group matches that lead to the Euros.', ['next', 'group', 'strongest', 'next tournaments']),
    f('2027-11-20', 'Waiting for the Euros', 'soon', 'The groups are closed: play-offs and the final draw.', ['next', 'next tournaments', 'strongest', 'news']),
    f('2028-06-05', 'Euro 2028', 'peak', 'A month of matches in Britain and Ireland.', ['next', 'strongest', 'news', 'European titles']),
    f('2028-07-15', 'The road to the next World Cup', 'soon', 'The Euros are over: the next road leads to 2030.', ['next', 'next tournaments', 'last finals', 'strongest']),
  ],
  oly: [
    f('2026-02-23', 'Between the Games', 'off', 'Milano Cortina is behind: results, records and the first places for Los Angeles.', ['last Games', 'Medal table', 'next', "Italy's golds"]),
    f('2027-01-01', 'Qualifying for Los Angeles', 'on', 'The athletes win their places, sport by sport.', ['next', 'Qualifiers', 'last Games', 'strong']),
    f('2028-05-15', 'Countdown to Los Angeles', 'soon', 'The last places and the national teams.', ['next', 'Qualifiers', 'strong', 'news']),
    f('2028-07-10', 'The Games', 'peak', 'Los Angeles 2028.', ['next', 'news', 'Medal table', "Italy's golds"]),
    f('2028-08-01', 'After the Games', 'off', 'Results, records and the road to the winter of 2030.', ['last Games', 'Medal table', "Italy's golds", 'next']),
  ],
  apple: [
    f('01-01', 'Results and spring products', 'on', 'The holiday quarter at the end of January, then the first products of the year.', ['results', 'rumors', 'Waiting', 'next']),
    f('05-15', 'WWDC', 'peak', 'The June conference shows the next systems.', ['next', 'software', 'rumors', 'newsroom']),
    f('07-01', 'Summer of betas', 'off', 'The new systems are being tested, the next iPhone is in the rumours.', ['rumors', 'software', 'Waiting', 'next']),
    f('08-20', 'iPhone season', 'peak', 'The September event and the new iPhones.', ['next', 'rumors', 'latest products', 'software']),
    f('10-10', 'Autumn products and results', 'on', 'The last products of the year and the numbers of the fiscal year.', ['latest products', 'results', 'newsroom', 'Revenue by']),
    f('12-01', 'Quiet weeks', 'off', 'Little moves until January.', ['latest products', 'Waiting', 'rumors', 'last events']),
  ],
  elez: [
    f('2026-11-04', 'After the midterms', 'on', 'The new Congress takes its seats and the first names for 2028 come out.', ['Who holds power', 'next', 'Who wins in 2028', 'changed party'], { low: ['senate28'] }),
    f('2027-03-01', 'The 2028 field', 'soon', 'Candidates declare: the polls of the two primaries.', ['Democratic primary', 'Republican primary', 'Who wins in 2028', 'next'], { low: ['changed party'] }),
    f('2028-01-10', 'Primaries', 'peak', 'State by state, the two parties choose.', ['next', 'Democratic primary', 'Republican primary', 'Who wins in 2028'], { low: ['changed party', 'Who holds power'] }),
    f('2028-06-15', 'Conventions', 'on', 'The tickets are made official.', ['next', 'Who wins in 2028', 'news', 'senate28'], { low: ['changed party'] }),
    f('2028-09-01', 'The campaign', 'peak', 'The last weeks before the vote.', ['next', 'Who wins in 2028', 'senate28', 'news'], { low: ['primaries', 'changed party'] }),
    f('2028-11-09', 'Transition', 'on', 'The vote is over: who takes office in January.', ['news', 'Who holds power', 'next'], { low: ['primaries'] }),
  ],
};

/** A followed team with nothing left to play. */
const OUT: Phase = f('', 'Season over', 'off', 'No more games this season: how it went, and the work for the next one.', ['This season', 'news', 'roster', 'last seasons', 'Latest moves'], { low: ['The playoff', 'next'] });

/** What the sources know that the calendar does not. */
export interface Facts { events: ObsEvent[]; now: number; mlb?: { phase: string }; nba?: { phase: string }; cfb?: { post: { cfp: string | null; state: string }[] } }
export interface PhaseNow extends Phase {
  /** the two phases after this one */
  then: { name: string; when: string }[];
  /** what is on, or the next date within four days */
  event?: ObsEvent;
}

const date = (now: number) => fmt(now, { year: 'numeric', month: '2-digit', day: '2-digit' }).split('/').reverse().join('-');
/** "mid-March", with the year when it is far */
function around(from: string, year: number): string {
  const [d, m, y] = from.split('-').reverse().map(Number);
  const month = new Intl.DateTimeFormat('en-GB', { month: 'long' }).format(new Date(2026, m - 1, 15));
  return `${d <= 10 ? 'early' : d <= 20 ? 'mid' : 'late'} ${month}${y && y !== year ? ` ${y}` : ''}`;
}

/** The dates that count, on or within `days`: what is live first, then the closest. */
const near = (id: PassionId, { events, now }: Facts, days: number) => events.filter(e => e.passion === id && !e.tbc && (e.state === 'in' || (e.state === 'pre' && e.start > now && e.start - now < days * DAY)))
  .sort((a, b) => Number(b.state === 'in') - Number(a.state === 'in') || a.start - b.start);

export function phaseOf(id: PassionId, facts: Facts): PhaseNow {
  const { now, events } = facts, today = date(now), year = Number(today.slice(0, 4));
  const list = CYCLE[id].filter(p => !p.odd || year % 2), dated = list[0].from.length > 5;
  const day = dated ? today : today.slice(5);
  let i = list.length - 1 - [...list].reverse().findIndex(p => p.from <= day);
  if (i >= list.length) i = dated ? 0 : list.length - 1;
  // The league says which phase it is in
  const feed = id === 'mlb' || id === 'dodgers' ? facts.mlb?.phase : id === 'nba' ? facts.nba?.phase : undefined;
  // Before or after a season there is no game either way: there the date knows better
  const idle = (x?: string) => (x === 'pre' || x === 'off' ? 'idle' : x);
  if (feed && list[i].feed && idle(list[i].feed) !== idle(feed)) {
    const found = [1, -1, 2, -2, 3, -3, 4].map(k => (i + k + list.length) % list.length).find(k => idle(list[k].feed) === idle(feed));
    if (found != null) i = found;
  }
  // The national final has been played: the season is over, whatever the day
  const final = facts.cfb?.post.find(g => g.cfp === 'National Championship');
  if (id === 'cfb' && i === 0 && final?.state === 'post') i = 1;
  let p = list[i];
  const mine = events.filter(e => e.passion === id);
  if (p.alive && mine.some(e => e.state === 'post') && !mine.some(e => e.state !== 'post' && e.start - now < 30 * DAY)) p = OUT;
  // A rally has dates of its own every year
  if (id === 'dakar' && mine.length) {
    const a = Math.min(...mine.map(e => e.start)), b = Math.max(...mine.map(e => e.start));
    if (now >= a - 6 * HOUR && now < b + DAY) p = { ...list[0], name: 'Rally under way', kind: 'peak', say: 'Two weeks in the desert: who leads, the next stage, who is still in the race.', top: ['leaders', 'next', 'attrition', 'news', 'route'] };
    else if (now >= b + DAY && i === 0) { i = 1; p = list[1]; }
  }
  const then = list.length > 1 ? [1, 2].map(k => list[(i + k) % list.length]).filter((x, k) => x !== list[i] && !(dated && i + k + 1 >= list.length)).map(x => ({ name: x.name, when: around(x.from, year) })) : [];
  const event = near(id, facts, 4).find(e => e.state === 'in' || (e.weight ?? 1) >= 2);
  return { ...p, then, event };
}

const BASE: Record<Kind, number> = { peak: 3, on: 2, soon: 1.2, off: 0.3 };
export interface Focus { id: PassionId; score: number; phase: PhaseNow; live: boolean; next?: ObsEvent; /** the freshest story of the last three days */ story?: NewsItem }

/**
 * The passions from the one that matters most today to the quietest: the phase of the year, what is
 * live or about to start, what has just finished, how much is being written, and the favourites.
 */
export function focusOrder(facts: Facts & { news: NewsItem[] }, pins: PassionId[]): Focus[] {
  const { events, now, news } = facts;
  return PASSIONS.map(({ id }, i) => {
    const phase = phaseOf(id, facts), ahead = near(id, facts, 14);
    const pull = Math.max(0, ...ahead.map(e => { const d = (e.start - now) / DAY; return (e.weight ?? 1) * (e.state === 'in' ? 1.6 : d < 1 ? 1.2 : d < 3 ? 0.9 : d < 7 ? 0.6 : 0.3); }));
    const fresh = Math.max(0, ...events.filter(e => e.passion === id && e.state === 'post' && now - e.start < 36 * HOUR).map(e => (e.weight ?? 1) * 0.5));
    const stories = news.filter(n => n.passion === id && now - n.time < 3 * DAY).sort((a, b) => b.time - a.time);
    const talk = Math.min(5, stories.filter(n => now - n.time < DAY).length) * 0.12;
    const next = ahead[0] ?? events.filter(e => e.passion === id && e.state === 'pre' && e.start > now).sort((a, b) => a.start - b.start)[0];
    return { id, phase, next, story: stories[0], live: ahead[0]?.state === 'in', score: BASE[phase.kind] + pull + fresh + talk + (pins.includes(id) ? 0.8 : 0) - i * 1e-3 };
  }).sort((a, b) => b.score - a.score);
}

