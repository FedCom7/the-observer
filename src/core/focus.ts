// The passions in order of how much they matter now, worked out once a minute.
import { useMemo } from 'react';
import { useLook } from './look';
import { focusOrder, phaseOf, type Facts, type Focus, type PhaseNow } from './phases';
import { useData } from './store';
import type { PassionId } from './types';

export function useFocus(): Focus[] {
  const { events, news, mlb, nba, cfb, now } = useData(), { pins } = useLook();
  const minute = Math.floor(now / 60e3);
  return useMemo(() => focusOrder({ events, news, mlb, nba, cfb, now: minute * 60e3 }, pins), [events, news, mlb, nba, cfb, minute, pins]);
}

export function usePhase(id: PassionId): PhaseNow {
  const { events, mlb, nba, cfb, now } = useData();
  const minute = Math.floor(now / 60e3);
  return useMemo(() => phaseOf(id, { events, mlb, nba, cfb, now: minute * 60e3 } as Facts), [id, events, mlb, nba, cfb, minute]);
}
