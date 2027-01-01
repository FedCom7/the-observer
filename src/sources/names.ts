/** "G. Stockton" from ESPN's athlete, in any of the shapes it comes in. */
export const shortName = (a: { shortName?: string; displayName?: string } | null | undefined): string | undefined => a?.shortName ?? a?.displayName;
