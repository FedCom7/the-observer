/**
 * Marks anything that stands for a game: a click (or Enter) on it opens the match report over the
 * page (MatchSheet) or, for a live game, its own page. `league` is ESPN's slug; soccer accepts "all" for any competition.
 */
export const matchAttrs = (e: { sport: string; league: string; id: string } | null | undefined, live = false) =>
  (e ? { 'data-match': `${e.sport}/${e.league}/${e.id}`, 'data-live': live || undefined, tabIndex: 0 } : {});
