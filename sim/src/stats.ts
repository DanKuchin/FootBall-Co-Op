import type { LineHeight, MatchFrame, TeamId } from '@fc/shared';
import { applyInstruction, backLineX, createMatch, kickOff, step, toFrame } from './engine';
import type { MatchState, PassageDef, SimEvent, SimInstruction } from './types';

// What happened in a passage, counted from the simulation's own events.
// Goals are a noisy way to judge a defensive plan over a few minutes, so the
// counts here follow the football: runs in behind, territory, headers and the
// quality of the chances.

export interface TeamStats {
  passes: number;
  crosses: number;
  /** Long balls aimed at a forward (not crosses). */
  longBalls: number;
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
  /** Chance that none of this side's shots went in: the product of each shot's chance of missing. */
  noGoal: number;
  /** Each shot's chance of going in, in order: enough to work out the spread of scores. */
  shotValues: number[];
  /** Times this side won the ball back in the opponent's half. */
  highRegains: number;
  /** Set pieces and the referee. Absent from matches recorded before engine 5. */
  corners?: number;
  fouls?: number;
  yellows?: number;
  offsides?: number;
  penalties?: number;
  /** Where the shots came from. */
  sources: Record<ShotSource, { shots: number; xg: number }>;
}

/**
 * behind: within ten seconds of a ball in behind reaching the runner.
 * press: within ten seconds of winning the ball in the opponent's half.
 * cross: a header from a cross. long: from 22 m or more.
 */
export type ShotSource = 'behind' | 'press' | 'cross' | 'long' | 'other';

/**
 * What became of the balls played in behind into one defender's channel.
 * These are different events and are counted separately:
 *   passes  every ball played into his channel
 *   lost    the runner got there (a race he lost)
 *   won     he got there himself (a race he won)
 *   keeper  the goalkeeper came and collected
 *   cutOut  another defender dealt with it
 *   dead    it ran out of play or to nobody
 *   chances shots that followed a lost race, and `xg` what they were worth
 */
export interface ChannelRecord {
  passes: number;
  lost: number;
  won: number;
  keeper: number;
  cutOut: number;
  dead: number;
  chances: number;
  xg: number;
}

export interface PassageStats {
  home: TeamStats;
  away: TeamStats;
  /** Headers by player index (0..21). */
  headers: Record<number, { won: number; lost: number }>;
  /** Balls in behind by the defender whose channel they were played into (index 0..21). */
  races: Record<number, ChannelRecord>;
  /** The ball in behind still being settled (tick < 0), or lost and still able to produce a chance. */
  pending: { defender: number; tick: number; team: TeamId } | null;
  /** When each side last got a runner onto a ball in behind. */
  lastBehind: { home: number; away: number };
  /** When each side last won the ball in the opponent's half. */
  lastHighRegain: { home: number; away: number };
}

export const emptyChannel = (): ChannelRecord => ({ passes: 0, lost: 0, won: 0, keeper: 0, cutOut: 0, dead: 0, chances: 0, xg: 0 });

/** Seconds after a lost race in which a shot still counts as coming from it. */
const RACE_WINDOW_TICKS = 10 * 20;

const emptyTeam = (): TeamStats => ({
  passes: 0,
  crosses: 0,
  longBalls: 0,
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
  noGoal: 1,
  shotValues: [],
  highRegains: 0,
  corners: 0,
  fouls: 0,
  yellows: 0,
  offsides: 0,
  penalties: 0,
  sources: { behind: { shots: 0, xg: 0 }, press: { shots: 0, xg: 0 }, cross: { shots: 0, xg: 0 }, long: { shots: 0, xg: 0 }, other: { shots: 0, xg: 0 } },
});

export const emptyStats = (): PassageStats => ({ home: emptyTeam(), away: emptyTeam(), headers: {}, races: {}, pending: null, lastBehind: { home: -9999, away: -9999 }, lastHighRegain: { home: -9999, away: -9999 } });

const side = (idx: number): TeamId => (idx < 11 ? 'home' : 'away');

export function addEvent(stats: PassageStats, e: SimEvent): void {
  switch (e.type) {
    case 'pass': {
      const t = stats[side(e.from)];
      t.passes++;
      if (e.cross) t.crosses++;
      else if (e.lofted) t.longBalls++;
      // Another pass before the last ball in behind was settled: it ran dead or to nobody.
      if (stats.pending && stats.pending.tick < 0) {
        stats.races[stats.pending.defender]!.dead++;
        stats.pending = null;
      }
      if (e.through) {
        t.throughAttempts++;
        if (e.marker >= 0) {
          (stats.races[e.marker] ??= emptyChannel()).passes++;
          stats.pending = { defender: e.marker, tick: -1, team: side(e.from) };
        }
      }
      break;
    }
    case 'received':
      if (e.through) {
        stats[side(e.by)].throughCompleted++;
        stats.lastBehind[side(e.by)] = e.tick;
        if (stats.pending && stats.pending.tick < 0) {
          stats.races[stats.pending.defender]!.lost++;
          stats.pending.tick = e.tick;
        }
      }
      break;
    case 'turnover': {
      const p = stats.pending;
      if (p && p.tick < 0) {
        const r = stats.races[p.defender]!;
        if (e.by === p.defender) r.won++;
        else if (e.by === 0 || e.by === 11) r.keeper++;
        else r.cutOut++;
      }
      stats.pending = null;
      if (e.high) {
        stats[e.to].highRegains++;
        stats.lastHighRegain[e.to] = e.tick;
      }
      break;
    }
    case 'entry':
      if (e.zone === 'third') stats[e.team].thirdEntries++;
      else stats[e.team].boxEntries++;
      break;
    case 'shot': {
      const team = side(e.by);
      const t = stats[team];
      t.shots++;
      t.xg += e.xg;
      t.noGoal *= 1 - e.xg;
      t.shotValues.push(e.xg);
      if (e.dist >= 22) t.longShots++;
      const fromBehind = e.tick - stats.lastBehind[team] <= RACE_WINDOW_TICKS;
      const fromPress = e.tick - stats.lastHighRegain[team] <= RACE_WINDOW_TICKS;
      const source: ShotSource = e.header ? 'cross' : fromBehind ? 'behind' : fromPress ? 'press' : e.dist >= 22 ? 'long' : 'other';
      t.sources[source].shots++;
      t.sources[source].xg += e.xg;
      const p = stats.pending;
      if (p && p.tick >= 0 && p.team === team && e.tick - p.tick <= RACE_WINDOW_TICKS) {
        stats.races[p.defender]!.chances++;
        stats.races[p.defender]!.xg += e.xg;
        stats.pending = null;
      }
      break;
    }
    case 'goal':
      stats[e.team].goals++;
      break;
    case 'corner':
      stats[e.team].corners = (stats[e.team].corners ?? 0) + 1;
      break;
    case 'offside':
      stats[side(e.player)].offsides = (stats[side(e.player)].offsides ?? 0) + 1;
      break;
    case 'foul': {
      const t = stats[side(e.by)];
      t.fouls = (t.fouls ?? 0) + 1;
      if (e.card) t.yellows = (t.yellows ?? 0) + 1;
      // A penalty is counted for the side that was given it.
      if (e.penalty) stats[side(e.on)].penalties = (stats[side(e.on)].penalties ?? 0) + 1;
      break;
    }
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

/** An instruction and the tick it was given at, so a match can be played back exactly. */
export interface TimedInstruction {
  tick: number;
  instruction: SimInstruction;
}

/**
 * Play a finished (or running) match again from its start and return the
 * frames between two ticks. Because the simulation is deterministic, a clip
 * is just a match plus a time range: nothing has to be recorded as it happens.
 */
export function replayFrames(def: PassageDef, instructions: TimedInstruction[], fromTick: number, toTick: number, run: number): MatchFrame[] {
  const s = createMatch(def);
  kickOff(s);
  const frames: MatchFrame[] = [];
  const queue = [...instructions].sort((a, b) => a.tick - b.tick);
  while (s.phase === 'live' && s.tick < toTick) {
    while (queue.length && queue[0]!.tick <= s.tick) applyInstruction(def, s, queue.shift()!.instruction);
    step(def, s);
    if (s.tick >= fromTick && s.tick % 2 === 0) frames.push({ ...toFrame(def, s, run), phase: 'live' });
  }
  return frames;
}
