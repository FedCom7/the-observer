/**
 * Marks anything that stands for a played game: a click (or Enter) on it opens the match report
 * (MatchSheet). `league` is ESPN's slug; soccer accepts "all" for any competition.
 */
export const matchAttrs = (e: { sport: string; league: string; id: string } | null | undefined) =>
  (e ? { 'data-match': `${e.sport}/${e.league}/${e.id}`, tabIndex: 0 } : {});
