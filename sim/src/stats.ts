import type { LineHeight, TeamId } from '@fc/shared';
import { applyInstruction, backLineX, createMatch, kickOff, step } from './engine';
import type { MatchState, PassageDef, SimEvent } from './types';

// What happened in a passage, counted from the simulation's own events.
// Goals are a noisy way to judge a defensive plan over a few minutes, so the
// counts here follow the football: runs in behind, territory, headers and the
// quality of the chances.

export interface TeamStats {
  passes: number;
  throughAttempts: number;
  throughCompleted: number;
  thirdEntries: number;
  boxEntries: number;
  shots: number;
  /** Shots from outside 22 metres. */
  longShots: number;
  /** Expected goals: the sum of each shot's chance of going in. */
  xg: number;
  goals: number;
  headersWon: number;
  headersLost: number;
}

export interface PassageStats {
  home: TeamStats;
  away: TeamStats;
  /** Headers by player index (0..21). */
  headers: Record<number, { won: number; lost: number }>;
}

const emptyTeam = (): TeamStats => ({
  passes: 0,
  throughAttempts: 0,
  throughCompleted: 0,
  thirdEntries: 0,
  boxEntries: 0,
  shots: 0,
  longShots: 0,
  xg: 0,
  goals: 0,
  headersWon: 0,
  headersLost: 0,
});

export const emptyStats = (): PassageStats => ({ home: emptyTeam(), away: emptyTeam(), headers: {} });

const side = (idx: number): TeamId => (idx < 11 ? 'home' : 'away');

export function addEvent(stats: PassageStats, e: SimEvent): void {
  switch (e.type) {
    case 'pass': {
      const t = stats[side(e.from)];
      t.passes++;
      if (e.through) t.throughAttempts++;
      break;
    }
    case 'received':
      if (e.through) stats[side(e.by)].throughCompleted++;
      break;
    case 'entry':
      if (e.zone === 'third') stats[e.team].thirdEntries++;
      else stats[e.team].boxEntries++;
      break;
    case 'shot': {
      const t = stats[side(e.by)];
      t.shots++;
      t.xg += e.xg;
      if (e.dist >= 22) t.longShots++;
      break;
    }
    case 'goal':
      stats[e.team].goals++;
      break;
    case 'aerial': {
      stats[side(e.won)].headersWon++;
      stats[side(e.lost)].headersLost++;
      (stats.headers[e.won] ??= { won: 0, lost: 0 }).won++;
      (stats.headers[e.lost] ??= { won: 0, lost: 0 }).lost++;
      break;
    }
  }
}

export interface RunOptions {
  seed?: number;
  /** Give the home side this line before kick-off. */
  line?: LineHeight;
  /** Called every tick, e.g. to record frames. */
  onTick?: (s: MatchState, events: SimEvent[]) => void;
}

export interface RunResult {
  stats: PassageStats;
  /** Average depth of the home back line while the opponent had the ball in midfield. */
  homeLineX: number;
  final: MatchState;
}

/** Play a whole passage with nobody watching. */
export function runPassage(base: PassageDef, opts: RunOptions = {}): RunResult {
  const def = opts.seed === undefined ? base : { ...base, seed: opts.seed };
  const s = createMatch(def);
  if (opts.line && opts.line !== def.home.lineHeight) {
    applyInstruction(def, s, { id: 'pre-match', type: 'lineHeight', team: 'home', value: opts.line });
  }
  kickOff(s);
  const stats = emptyStats();
  let lineSum = 0;
  let lineN = 0;
  while (s.phase === 'live') {
    const events = step(def, s);
    for (const e of events) addEvent(stats, e);
    if (s.possession === 'away' && s.ball.x > 40 && s.ball.x < 70) {
      lineSum += backLineX(def, s, 'home');
      lineN++;
    }
    opts.onTick?.(s, events);
  }
  return { stats, homeLineX: lineN ? lineSum / lineN : 0, final: s };
}
