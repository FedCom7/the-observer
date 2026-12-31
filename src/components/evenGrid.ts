/** A grid whose last row is as full as it can be: of the numbers of columns allowed, the one that leaves fewest empty places. */
export const evenGrid = (n: number, columns: number[], min: number) => {
  const c = columns.reduce((a, b) => ((b - (n % b)) % b < (a - (n % a)) % a ? b : a));
  return { display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(max(${min}px, calc((100% - ${(c - 1) * 10}px) / ${c} - 1px)), 1fr))`, gap: 10, alignItems: 'start' } as const;
};
