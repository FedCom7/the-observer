// A live game as a widget, after the ones of the iPhone's Lock Screen: the two teams' colours,
// big scores, clock, what is happening and the last play. A click opens the game's own page.
import type { CSSProperties, ReactNode } from 'react';
import { PASSION, passionColor } from '../core/passions';
import { clockText, widgetInk } from '../core/gameLook';
import type { LivePlay, ObsEvent, Side } from '../core/types';
import { Score } from './common';
import { sideKeys } from './GameCast';
import { matchAttrs } from './matchAttrs';

/** A crest for a coloured background: always the version drawn for the dark. */
export const WidgetCrest = ({ s }: { s: Side }) => (s.logo
  ? <img className="wg-logo" src={s.logoDark ?? s.logo} alt={s.name} onError={ev => { if (ev.currentTarget.src !== s.logo) ev.currentTarget.src = s.logo!; }} />
  : <span className="wg-logo wg-abbr">{s.abbr}</span>);

/** The field: end zones, ten-yard marks, the line to gain and the ball in the colour of who has it. */
export function FieldBar({ p, color }: { p: LivePlay; color?: string }) {
  if (p.ball === undefined) return null;
  // The end zones take 8% on each side
  const x = (v: number) => `${8 + v * 0.84}%`;
  return (
    <div className="wg-field" role="img" aria-label={p.situation ?? 'Ball position'}>
      <i className="ez" /><i className="ez r" />
      {[10, 20, 30, 40, 50, 60, 70, 80, 90].map(v => <i key={v} className={v === 50 ? 'yd mid' : 'yd'} style={{ left: x(v) }} />)}
      {p.toGain !== undefined && <i className="gain" style={{ left: x(p.toGain) }} />}
      <b style={{ left: x(p.ball), background: color }} />
    </div>
  );
}

export function Bases({ p }: { p: LivePlay }) {
  if (!p.bases) return null;
  return (
    <div className="wg-bases" role="img" aria-label={`${p.balls}-${p.strikes}, ${p.outs} out`}>
      <svg viewBox="0 0 44 26" aria-hidden="true">{([[32, 15], [22, 5], [12, 15]] as const).map(([cx, cy], i) => <rect key={i} x={cx - 5} y={cy - 5} width="10" height="10" rx="1.5" transform={`rotate(45 ${cx} ${cy})`} className={p.bases![i] ? 'on' : ''} />)}</svg>
      <span>{p.balls}-{p.strikes}</span>
      <span className="outs">{[0, 1, 2].map(i => <i key={i} className={i < (p.outs ?? 0) ? 'on' : ''} />)}</span>
    </div>
  );
}

const Timeouts = ({ n }: { n: number }) => <div className="wg-to" title={`${n} timeout${n === 1 ? '' : 's'} left`}>{[0, 1, 2].map(i => <i key={i} className={i < n ? '' : 'off'} />)}</div>;

/** Gradient between the two teams, left to right as they are written. */
export const teamsGradient = (e: ObsEvent): CSSProperties => {
  const [a, b] = sideKeys(e.espn?.sport), [ca, cb] = widgetInk(e[a], e[b]);
  return { background: `linear-gradient(100deg, ${ca} 4%, color-mix(in srgb, ${ca}, ${cb}) 52%, ${cb} 96%)` };
};

/** The middle of a live scoreboard: clock, then what matters in that sport. */
export function LiveMiddle({ e }: { e: ObsEvent }) {
  const p = e.play;
  const keys = sideKeys(e.espn?.sport), ink = widgetInk(e[keys[0]], e[keys[1]]);
  return (
    <>
      <b className="wg-clock">{clockText(e.clock)}</b>
      {p?.short && <small>{p.short}</small>}
      {p && <FieldBar p={p} color={p.poss && ink[keys[0] === p.poss ? 0 : 1]} />}
      {p && <Bases p={p} />}
    </>
  );
}

export function LiveWidget({ e, title }: { e: ObsEvent; title?: ReactNode }) {
  if (!e.home || !e.away) return null;
  const p = e.play, keys = sideKeys(e.espn?.sport), [ca, cb] = widgetInk(e[keys[0]], e[keys[1]]);
  const team = (k: 'home' | 'away', right: boolean) => {
    const s = e[k]!, ball = e.espn?.sport === 'football' && p?.poss === k;
    return (
      <div className={`wg-side${right ? ' r' : ''}`}>
        <div className="wg-team"><WidgetCrest s={s} /><span>{s.mine ? '★ ' : ''}{s.abbr || s.name}</span></div>
        <div className="wg-num">
          <Score as="b">{s.score ?? '0'}</Score>
          {ball && <i className="wg-ball" title="Has the ball">🏈</i>}
          {p?.timeouts && <Timeouts n={p.timeouts[k]} />}
        </div>
      </div>
    );
  };
  const goals = p?.scorers && (p.scorers.home.length || p.scorers.away.length) ? p.scorers : null;
  return (
    <div className="wg-box">
      <div className="wg" role="button" aria-label={`Open ${e.title}`} {...matchAttrs(e.espn, true)} style={teamsGradient(e)}>
        <div className="wg-title">{title ?? (e.sub || PASSION[e.passion].name)}</div>
        <div className="wg-main">
          {team(keys[0], false)}
          <div className="wg-mid"><LiveMiddle e={e} /></div>
          {team(keys[1], true)}
        </div>
        {goals ? <Score as="div" className="wg-goals"><span>{goals[keys[0]].join(', ')}</span><span>{goals[keys[1]].join(', ')}</span></Score>
          : p?.lastPlay && <Score as="div" className="wg-play"><i style={{ background: p.poss ? (p.poss === keys[0] ? ca : cb) : 'rgba(255,255,255,.4)' }} /><span>{p.lastPlay}</span></Score>}
        <div className="wg-foot">{[e.place, e.tv].filter(Boolean).join(' · ')}</div>
      </div>
    </div>
  );
}

/** Something live that is not a game between two teams (a race, a launch, a ceremony), in the same dress. */
export function LiveTile({ e, onOpen }: { e: ObsEvent; onOpen: () => void }) {
  const c = passionColor(e.passion);
  return (
    <div className="wg-box">
      <div className="wg wg-tile" role="button" tabIndex={0} onClick={onOpen} onKeyDown={k => k.key === 'Enter' && onOpen()}
        style={{ background: `linear-gradient(100deg, color-mix(in srgb, ${c} 62%, #0b0e13) 4%, color-mix(in srgb, ${c} 26%, #0b0e13) 96%)` }}>
        <div className="wg-title">{PASSION[e.passion].name}</div>
        <b className="wg-head">{e.title}</b>
        <small><i className="live-dot" />{clockText(e.clock) || 'Live now'}{e.sub && e.sub !== e.title ? <> · <Score>{e.sub}</Score></> : null}</small>
        <div className="wg-foot">{[e.place, e.tv].filter(Boolean).join(' · ')}</div>
      </div>
    </div>
  );
}

/** The widget alone in a card of a section. */
export const LiveOcard = ({ e, title, className = '' }: { e: ObsEvent; title?: ReactNode; className?: string }) => <section className={`ocard wg-card ${className}`}><LiveWidget e={e} title={title} /></section>;
