/** Marks anything that names a film: a click (or Enter) on it opens the film's sheet (FilmSheet). */
export const filmAttrs = (title: string | null | undefined) => (title ? { 'data-film': title, tabIndex: 0 } : {});
