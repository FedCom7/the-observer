import { useSyncExternalStore } from 'react';

const query = typeof matchMedia === 'undefined' ? null : matchMedia('(max-width: 820px)');
/** One column of cards: what comes next goes before the long grids. */
export const usePhone = () => useSyncExternalStore(cb => { query?.addEventListener('change', cb); return () => query?.removeEventListener('change', cb); }, () => Boolean(query?.matches), () => false);
