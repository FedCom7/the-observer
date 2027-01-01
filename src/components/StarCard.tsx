// The first of a ranking as a card: the number large, the face on the right.
import type { CSSProperties } from 'react';
import { Score } from './common';

const INKS: [string, string][] = [['#101d38', '#2b4d86'], ['#0f3d22', '#1f6b3c'], ['#3f0d12', '#98262e'], ['#3d2c06', '#94700f'], ['#240f3a', '#64378f'], ['#062b33', '#137382']];

export function StarCard({ label, value, name, sub, photo, i = 0 }: { label: string; value: string | number; name: string; sub?: string; photo?: string | null; i?: number }) {
  const [t0, t1] = INKS[i % INKS.length];
  return (
    <div className="star" style={{ '--t0': t0, '--t1': t1 } as CSSProperties}>
      <small>{label}</small><Score as="b">{value}</Score>
      <strong>{name}{sub && <span>{sub}</span>}</strong>
      {photo && <img src={photo} alt="" loading="lazy" onError={e => e.currentTarget.remove()} />}
    </div>
  );
}
