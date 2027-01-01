// The drawn cards of the Stadium style: every passion has its own material (two colours) and a line drawing.
import type { ReactNode } from 'react';
import type { PassionId } from '../core/types';

/** From the dark corner to the lit one. */
export const TINT: Record<PassionId, [string, string]> = {
  elez: ['#101d38', '#2b4d86'], milan: ['#2a0508', '#a3141f'], pats: ['#06142b', '#1d4379'], nfl: ['#0f3d22', '#1f6b3c'],
  texas: ['#3a1a04', '#b3560c'], cfb: ['#2a0f26', '#7a2557'], dodgers: ['#04173d', '#125aa8'], mlb: ['#3a1d0d', '#8f4d22'],
  nba: ['#3a1206', '#b0431a'], f1: ['#330609', '#b3121f'], wec: ['#0b2238', '#1f6491'], dakar: ['#3d2609', '#b07a22'],
  more: ['#20242a', '#5d6873'], space: ['#0a0f2b', '#38418f'], cicl: ['#3a3004', '#9a8110'], sci: ['#0d2b3a', '#3a86a3'],
  tennis: ['#15330f', '#4a7f22'], ac: ['#062b33', '#137382'], royal: ['#240f3a', '#64378f'], awards: ['#3d2c06', '#94700f'],
  fashion: ['#33101f', '#9c2f60'], wc: ['#06302a', '#14796a'], oly: ['#122a4d', '#2f6bb0'], apple: ['#1b1b20', '#62626d'],
};

const ball = (x: number, y: number, r: number) => <><circle cx={x} cy={y} r={r} /><path d={`M${x} ${y - r * .42}l${r * .4} ${r * .29}l${-r * .15} ${r * .47}h${-r * .5}l${-r * .15} ${-r * .47}zM${x} ${y - r * .42}V${y - r}M${x + r * .4} ${y - r * .13}l${r * .55} ${-r * .18}M${x + r * .25} ${y + r * .34}l${r * .34} ${r * .47}M${x - r * .25} ${y + r * .34}l${-r * .34} ${r * .47}M${x - r * .4} ${y - r * .13}l${-r * .55} ${-r * .18}`} /></>;
const ART: Record<PassionId, ReactNode> = {
  elez: <path d="M150 168h130M160 168v-14h110v14M170 154v-36M192 154v-36M215 154v-36M238 154v-36M260 154v-36M162 118h106M176 118c0-34 17-52 39-52s39 18 39 52M215 66V44M215 44h20v12h-20M176 104h78" />,
  milan: <><path d="M168 0v190M196 0v190M224 0v190M252 0v190M280 0v190" opacity=".45" />{ball(222, 112, 50)}</>,
  pats: <><path d="M144 150c-8-58 42-116 132-110 6 88-58 132-132 110z" /><path d="M176 124l68-62M186 100l16 18M200 87l16 18M214 74l16 18M150 112c16 6 30 22 34 42M238 40c6 18 20 32 38 38" /></>,
  nfl: <><path d="M90 0v190M150 0v190M210 0v190M270 0v190" opacity=".35" /><circle cx="170" cy="48" r="8" /><circle cx="170" cy="76" r="8" /><path d="M162 92h16v16h-16z" /><circle cx="170" cy="124" r="8" /><circle cx="170" cy="152" r="8" /><circle cx="138" cy="100" r="8" /><path d="M178 48h48l30 30M247 78h10V68M178 152h28l26-44h44M268 100l8 8-8 8M198 70l10 10M208 70l-10 10M198 114l10 10M208 114l-10 10" /></>,
  texas: <path d="M120 62c26 8 46 12 66 12 8-8 18-12 28-12s20 4 28 12c20 0 40-4 66-12-16 24-36 34-58 36 0 22-10 34-18 46-4 10-10 16-18 16s-14-6-18-16c-8-12-18-24-18-46-22-2-42-12-58-36zM198 104l8 4M230 104l-8 4M206 146h16" />,
  cfb: <path d="M176 28v142M176 36l112 36-112 38M176 52l76 21M176 92l60-15M192 62h24M192 74h44" />,
  dodgers: <><circle cx="216" cy="98" r="58" /><path d="M176 56c20 26 20 58 0 84M256 56c-20 26-20 58 0 84M183 70l11-5M189 88l12-2M189 108l12 2M183 126l11 5M249 70l-11-5M243 88l-12-2M243 108l-12 2M249 126l-11 5" /></>,
  mlb: <path d="M214 166l-72-70c34-58 110-58 144 0zM214 166l-36-36 36-36 36 36zM206 158h16v10h-16zM172 124h12v12h-12zM208 88h12v12h-12zM244 124h12v12h-12z" />,
  nba: <><path d="M300 30H190a66 66 0 000 130h110M300 66h-58v58h58M242 66a29 29 0 000 58M282 82v26" /><circle cx="272" cy="95" r="9" /></>,
  f1: <path d="M132 150c-12-28 10-36 32-40s18-26 4-38 2-36 30-30 24 26 44 22 42 2 38 26-30 20-32 36 22 18 14 32-44 10-66 8-56 8-64-16zM150 152c-6-14 6-22 22-26" />,
  wec: <><circle cx="214" cy="96" r="62" /><path d="M214 34v12M214 146v12M152 96h12M264 96h12M214 96l-26-32M214 96h34" /><text x="214" y="136" textAnchor="middle" fontSize="26" fontWeight="900" fill="currentColor" stroke="none">24H</text></>,
  dakar: <><path d="M90 168c40-40 70-64 104-64 20 0 24 22 54 22 22 0 34-10 52-22M140 168c26-22 46-34 66-34 22 0 32 24 94 18" /><path d="M194 104c4 22-4 40-20 64" opacity=".6" /><circle cx="250" cy="52" r="22" /></>,
  more: <path d="M170 24v146M170 32h116v72H170M199 32v72M228 32v72M257 32v72M170 56h116M170 80h116" />,
  space: <><path d="M216 22c18 18 24 44 24 68l-10 34h-28l-10-34c0-24 6-50 24-68zM192 88l-20 28v22l26-14M240 88l20 28v22l-26-14M206 124l10 36 10-36" /><circle cx="216" cy="74" r="10" /><path d="M128 126c34 42 140 44 172-26" opacity=".5" /></>,
  cicl: <><path d="M100 168l38-30 22 8 36-62 18 20 30-58 26 56 30 66M196 84v84M244 46v122" /><path d="M244 46V22h22l-6 7 6 7h-22" /></>,
  sci: <path d="M96 30c60 6 34 46 84 56s30 42 120 60M150 44v26M150 46h20v14h-20M196 72v26M196 74h20v14h-20M232 110v26M232 112h20v14h-20M120 168l50-34M210 176l36-22" />,
  tennis: <><path d="M150 166l34-126h76l34 126zM166 166l30-126M278 166l-30-126M168 102h108M176 72h92M163 132h118M222 72v60" /><path d="M146 102h152" opacity=".6" /></>,
  ac: <path d="M212 18v126M212 18c38 34 52 74 54 126h-54M204 34c-22 30-34 66-38 110h38M150 154h132l-14 14H168zM120 180c20-8 34-8 52 0s34 8 52 0 34-8 52 0" />,
  royal: <><path d="M150 146l-12-76 40 32 36-56 36 56 40-32-12 76zM150 146v16h128v-16" /><circle cx="138" cy="64" r="6" /><circle cx="214" cy="38" r="8" /><circle cx="290" cy="64" r="6" /><circle cx="214" cy="126" r="7" /><circle cx="180" cy="128" r="5" /><circle cx="248" cy="128" r="5" /></>,
  awards: <path d="M214 20a13 13 0 010 26 13 13 0 010-26zM196 54h36l8 30-12 8-4 52h-20l-4-52-12-8zM214 62v54M192 144h44v12h-44zM182 156h64v16h-64zM150 30l6 12 13 2-9 9 2 13-12-6-12 6 2-13-9-9 13-2zM276 92l5 10 11 2-8 8 2 11-10-5-10 5 2-11-8-8 11-2z" />,
  fashion: <path d="M214 62c0-10 14-10 14-22 0-18-28-18-28 0M214 62l78 52c8 6 4 16-6 16H142c-10 0-14-10-6-16zM176 130l-10 50M252 130l10 50" />,
  wc: <path d="M186 30h56c2 40-4 58-18 70-4 10-4 26 0 36h-20c4-10 4-26 0-36-14-12-20-30-18-70zM186 42h-22c0 26 10 40 28 44M242 42h22c0 26-10 40-28 44M194 136h40v14h-40zM182 150h64v16h-64zM204 48v28" />,
  oly: <><circle cx="158" cy="78" r="27" /><circle cx="216" cy="78" r="27" /><circle cx="274" cy="78" r="27" /><circle cx="187" cy="108" r="27" /><circle cx="245" cy="108" r="27" /></>,
  apple: <><rect x="150" y="44" width="116" height="78" rx="8" /><path d="M136 136h144l-8 10H144zM196 52h24" /><rect x="250" y="76" width="38" height="76" rx="8" fill="var(--t1)" /><path d="M264 84h10" /></>,
};

export const Art = ({ id }: { id: PassionId }) => <svg className="pa" viewBox="0 0 300 190" preserveAspectRatio="xMaxYMid meet" aria-hidden="true">{ART[id]}</svg>;
export const tintVars = (id: PassionId) => ({ '--t0': TINT[id][0], '--t1': TINT[id][1] });
