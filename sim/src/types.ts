import type { Buildup, KitView, LineHeight, MatchPhase, TeamId } from '@fc/shared';

export type Line = 'gk' | 'def' | 'mid' | 'fwd';

export interface PlayerDef {
  number: number;
  name: string;
  line: Line;
  /** Lateral formation slot in team-local metres (0..68). */
  y: number;
  /** Top speed in metres per second. */
  pace: number;
  /** Seconds this player takes to act on a new instruction. */
  reaction: number;
  /** 0..1: how often he wins a high ball. Defaults to 0.5. */
  aerial?: number;
  /** 0..1: how well he organises the back line around him. Defaults to 0.3. */
  organisation?: number;
  captain?: boolean;
}

export interface TeamDef {
  name: string;
  shortName: string;
  kit: KitView;
  lineHeight: LineHeight;
  /** Presses the opponent's build-up: challenges come quickly and tightly in the opponent's half. */
  press?: boolean;
  /** How this side starts with the ball when nobody has told it otherwise. Defaults to 'mixed'. */
  buildup?: Buildup;
  /** Sits in and breaks: forwards stay near halfway without the ball, and the first pass looks long. */
  counter?: boolean;
  /** Trained to guard the break: the back line holds a deeper cover position while the team has the ball. */
  restDefence?: boolean;
  /** Scales passing error (1 = normal; lower after work on playing out). */
  passError?: number;
  /** Exactly 11, goalkeeper first. */
  players: PlayerDef[];
}

/** Authored scenario content: a short seeded passage of play. */
export interface PassageDef {
  id: string;
  version: number;
  title: string;
  seed: number;
  startClockSec: number;
  durationSec: number;
  /**
   * Match-clock seconds shown for each second of football played. A passage
   * compresses the football like a highlights programme: at 3, ten minutes of
   * play stands for the last half hour. Only what the clock reads changes.
   */
  clockRate?: number;
  score: { home: number; away: number };
  startingPossession: TeamId;
  /** Who has the ball when the passage opens. Defaults to a central midfielder. */
  startingOwner?: 'midfield' | 'keeper';
  home: TeamDef;
  away: TeamDef;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** The line height this player is currently playing to. */
  lineHeight: LineHeight;
  /** An approved instruction this player has not reacted to yet. */
  pendingLineHeight: LineHeight | null;
  adoptAtTick: number;
  /** Cannot be tackled before this tick (just received or won the ball). */
  immuneUntilTick: number;
  /** Metres covered so far. */
  dist: number;
}

export type ShotOutcome = 'goal' | 'save' | 'wide';

export interface BallState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  mode: 'owned' | 'flight' | 'loose' | 'dead';
  ownerIdx: number;
  lastTouchIdx: number;
  /** Intended receiver while in flight, or -1. */
  targetIdx: number;
  destX: number;
  destY: number;
  startTick: number;
  arriveTick: number;
  lofted: boolean;
  /** The pass in flight was played in behind the defence. */
  through: boolean;
  /** The ball in flight is a cross into the penalty area. */
  cross: boolean;
  /** For a ball in behind: the defender who has to win the race to it, or -1. */
  markerIdx: number;
  /** The header for this lofted ball has already been contested. */
  aerialDone: boolean;
  shot: ShotOutcome | null;
  /** This player cannot collect the ball before noTouchUntilTick (he just released it). */
  noTouchIdx: number;
  noTouchUntilTick: number;
}

export interface RestartState {
  kind: 'kickoff' | 'goalKick' | 'throwIn';
  team: TeamId;
  takerIdx: number;
  readyTick: number;
}

/**
 * Everything needed to continue the match. Plain JSON: a snapshot of this
 * object plus the passage definition reproduces the same football.
 */
export interface MatchState {
  version: 1;
  tick: number;
  phase: MatchPhase;
  durationTicks: number;
  rng: number;
  score: { home: number; away: number };
  possession: TeamId;
  /** Index 0..10 home, 11..21 away; same order as the passage definition. */
  players: PlayerState[];
  ball: BallState;
  /** The instruction each team has been given (players adopt it individually). */
  teamLine: { home: LineHeight; away: LineHeight };
  /** How each side is getting the ball out from the back. */
  teamBuildup: { home: Buildup; away: Buildup };
  /** Current first presser per team (home, away), or -1. */
  pressers: [number, number];
  decisionAtTick: number;
  restart: RestartState | null;
  /** How far the side in possession has got: 0 = outside, 1 = final third, 2 = penalty area. */
  zoneLevel: number;
  /** The defending side does not react to a ball in behind before this tick. */
  reactFromTick: number;
  /** Ids of instructions already applied; applying one twice is a no-op. */
  appliedInstructionIds: string[];
}

export type TurnoverCause = 'interception' | 'tackle' | 'loose' | 'save' | 'restart';

export type SimEvent =
  | { type: 'pass'; tick: number; from: number; to: number; through: boolean; lofted: boolean; cross: boolean; marker: number }
  | { type: 'received'; tick: number; by: number; from: number; through: boolean }
  | { type: 'aerial'; tick: number; won: number; lost: number }
  | { type: 'entry'; tick: number; team: TeamId; zone: 'third' | 'box' }
  | { type: 'shot'; tick: number; by: number; outcome: ShotOutcome; x: number; y: number; dist: number; xg: number; header: boolean }
  | { type: 'shotEnd'; tick: number; by: number; outcome: ShotOutcome }
  | { type: 'goal'; tick: number; team: TeamId; scorer: number }
  /** `from` is whoever touched the ball last before it changed sides (-1 if nobody had). */
  | { type: 'turnover'; tick: number; to: TeamId; by: number; from: number; via: TurnoverCause; high: boolean }
  | { type: 'adopted'; tick: number; player: number; lineHeight: LineHeight }
  | { type: 'finished'; tick: number };

export type SimInstruction =
  /** `id` is unique (the ballot id): the same id is never applied twice. */
  | { id: string; type: 'lineHeight'; team: TeamId; value: LineHeight }
  | { id: string; type: 'buildup'; team: TeamId; value: Buildup };
