// Types and rules shared by the room server, the simulation and the browser.
// The server owns the truth: browsers send intentions (ClientMessage) and
// render confirmed state (ServerMessage).

export const PITCH_LENGTH = 105;
export const PITCH_WIDTH = 68;
export const TICKS_PER_SECOND = 20;
export const MAX_MEMBERS = 4;
export const MIN_VOTERS = 2;
export const BALLOT_DURATION_MS = 30_000;
export const PROTOCOL_VERSION = 1;

export type TeamId = 'home' | 'away';
export type LineHeight = 'high' | 'mid' | 'deep';
export type MatchPhase = 'pre' | 'live' | 'finished';

// ---------------------------------------------------------------- actions

/** A change the board can put to a vote. The ballot shows `label` and `terms` verbatim. */
export interface ActionDef {
  id: ActionId;
  label: string;
  terms: string;
  instruction: Instruction;
}

export type ActionId = 'line.drop' | 'line.push';

export type Instruction = { type: 'lineHeight'; team: TeamId; value: LineHeight };

export const ACTIONS: Record<ActionId, ActionDef> = {
  'line.drop': {
    id: 'line.drop',
    label: 'Drop defensive line',
    terms: 'Our back four defends deeper, closer to our own goal. Applies as soon as the vote passes.',
    instruction: { type: 'lineHeight', team: 'home', value: 'deep' },
  },
  'line.push': {
    id: 'line.push',
    label: 'Push defensive line up',
    terms: 'Our back four holds a high line, closer to halfway. Applies as soon as the vote passes.',
    instruction: { type: 'lineHeight', team: 'home', value: 'high' },
  },
};

export const LINE_HEIGHT_LABEL: Record<LineHeight, string> = {
  high: 'High line',
  mid: 'Medium line',
  deep: 'Deep line',
};

// ----------------------------------------------------------------- voting

/**
 * Yes votes needed to pass with `eligible` voters: 2 of 2, 2 of 3, 3 of 4.
 * A strict majority, so a tie never passes.
 */
export function passThreshold(eligible: number): number {
  return Math.floor(eligible / 2) + 1;
}

export type VoteChoice = 'yes' | 'no';
export type BallotStatus = 'open' | 'passed' | 'failed';
export type BallotOutcomeReason = 'threshold' | 'cannot-pass' | 'expired';

export interface BallotView {
  id: string;
  actionId: ActionId;
  label: string;
  terms: string;
  proposerId: string;
  /** Member ids fixed when the ballot opened. Nobody else can vote on it. */
  eligible: string[];
  threshold: number;
  votes: Record<string, VoteChoice>;
  status: BallotStatus;
  reason?: BallotOutcomeReason;
  openedAtMs: number;
  expiresAtMs: number;
  /** Match clock (seconds) when the ballot opened. */
  openedClockSec: number;
}

// ------------------------------------------------------------------- room

export interface MemberView {
  id: string;
  name: string;
  connected: boolean;
  /** 0..3 in join order. Decides the member's colour and portrait everywhere. */
  seat: number;
}

/** A member pointing at a spot on the pitch for everyone to see. Not stored. */
export interface PingView {
  memberId: string;
  seat: number;
  x: number;
  y: number;
}

/** A moment worth announcing over the pitch. Not stored; the record keeps goals. */
export interface CalloutView {
  kind: 'goal' | 'save' | 'wide';
  team: TeamId;
  /** Index into the frame's player order (0..21). */
  player: number;
  run: number;
  tick: number;
}

export const PING_MIN_INTERVAL_MS = 400;

export type LogKind = 'room' | 'vote' | 'tactic' | 'goal' | 'match';

export interface LogEntry {
  seq: number;
  clockSec: number;
  kind: LogKind;
  text: string;
}

export interface ActiveInstructionView {
  lineHeight: LineHeight;
  /** Null while the scenario's starting plan is still in force. */
  decidedBy: null | {
    ballotId: string;
    label: string;
    proposerName: string;
    yes: number;
    no: number;
    clockSec: number;
  };
}

export interface RoomView {
  code: string;
  members: MemberView[];
  ballot: BallotView | null;
  /** The most recently resolved ballot, so everyone sees how it ended. */
  lastBallot: BallotView | null;
  instruction: ActiveInstructionView;
  log: LogEntry[];
  serverNowMs: number;
}

// ------------------------------------------------------------------ match

export interface KitView {
  shirt: string;
  shorts: string;
  socks: string;
  keeper: string;
}

export interface PlayerView {
  number: number;
  name: string;
  line: 'gk' | 'def' | 'mid' | 'fwd';
  captain: boolean;
}

export interface TeamView {
  id: TeamId;
  name: string;
  shortName: string;
  kit: KitView;
  players: PlayerView[];
}

/** Sent once on join/resume. Player order matches the position arrays in frames. */
export interface MatchStatic {
  passageId: string;
  scenarioVersion: number;
  title: string;
  startClockSec: number;
  endClockSec: number;
  home: TeamView;
  away: TeamView;
}

/**
 * One confirmed simulation state. Compact because it is sent ten times a second.
 * Positions are pitch coordinates in metres: x along the length (home defends x=0),
 * y across the width.
 */
export interface MatchFrame {
  /** Passage run id; changes when the passage is restarted. */
  run: number;
  tick: number;
  phase: MatchPhase;
  clockSec: number;
  score: [home: number, away: number];
  possession: TeamId;
  /** [x, y, ownerIndex, height] — ownerIndex is -1 when nobody has the ball; height in metres. */
  ball: [number, number, number, number];
  /** Flat [x0, y0, x1, y1, ...]: 11 home players then 11 away players. */
  players: number[];
  lineHeight: LineHeight;
  /** Bit i set = home player i is already playing to `lineHeight`. */
  adopted: number;
}

// --------------------------------------------------------------- protocol

export type ClientMessage =
  | { type: 'create_room'; name: string }
  | { type: 'join_room'; code: string; name: string }
  | { type: 'resume'; code: string; memberId: string; token: string }
  | { type: 'kick_off' }
  | { type: 'restart_passage' }
  | { type: 'ping'; x: number; y: number }
  | { type: 'propose'; actionId: ActionId }
  | { type: 'vote'; ballotId: string; choice: VoteChoice };

export type ErrorCode =
  | 'bad_request'
  | 'room_not_found'
  | 'room_full'
  | 'bad_identity'
  | 'not_allowed'
  | 'superseded';

export type ServerMessage =
  | {
      type: 'welcome';
      protocol: number;
      you: { memberId: string; token: string; name: string };
      room: RoomView;
      match: MatchStatic;
      frame: MatchFrame;
    }
  | { type: 'room'; room: RoomView }
  | { type: 'frame'; frame: MatchFrame }
  | { type: 'ping'; ping: PingView }
  | { type: 'callout'; callout: CalloutView }
  | { type: 'error'; code: ErrorCode; message: string };

/** WebSocket close code used when the same member connects from another tab. */
export const CLOSE_SUPERSEDED = 4001;

export function formatClock(clockSec: number): string {
  const total = Math.max(0, Math.floor(clockSec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function cleanName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, 20);
}
