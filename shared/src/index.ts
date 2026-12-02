// Types and rules shared by the room server, the simulation and the browser.
// The server owns the truth: browsers send intentions (ClientMessage) and
// render confirmed state (ServerMessage).

export const PITCH_LENGTH = 105;
export const PITCH_WIDTH = 68;
export const TICKS_PER_SECOND = 20;
export const MAX_MEMBERS = 4;
export const MIN_VOTERS = 2;
export const BALLOT_DURATION_MS = 30_000;
/** Votes on transfers and promises get longer: people want to read the terms. */
export const MEETING_BALLOT_DURATION_MS = 45_000;
export const PROTOCOL_VERSION = 1;

export type TeamId = 'home' | 'away';
export type LineHeight = 'high' | 'mid' | 'deep';
export type MatchPhase = 'pre' | 'live' | 'finished';

// ---------------------------------------------------------------- actions

/**
 * A live tactical change the board can put to a vote. `label` and `terms` are its English wording, kept
 * for anything that still reads them; what a ballot shows comes from the room's phrasebook
 * (server/src/text, `wording.tactic`), in the room's language.
 */
export interface ActionDef {
  id: TacticId;
  label: string;
  terms: string;
  instruction: Instruction;
}

export type TacticId = 'line.drop' | 'line.push' | 'build.short' | 'build.long';

/** How a side gets the ball out from the back. 'mixed' is a side with no instruction either way. */
export type Buildup = 'short' | 'long' | 'mixed';

/**
 * Everything that needs a formal vote. Selling the captain and signing a
 * replacement are separate commitments on purpose.
 */
export type ActionId =
  | TacticId
  | 'bid.accept'
  | 'firm.sign'
  | 'lead.sign'
  | 'promise.make'
  | 'meeting.close'
  | 'day.close'
  | 'loan.accept'
  | 'week.close'
  | `train:${TrainingId}`
  /** select:<player in>:<player out> */
  | `select:${string}`;

/** One focus for the week's training. Each changes something you can see in the next match. */
export type TrainingId = 'recovery' | 'restDefence' | 'buildup';

export type RoleId = 'recruitment' | 'tactics' | 'development' | 'analysis';
export const ROLE_IDS: RoleId[] = ['recruitment', 'tactics', 'development', 'analysis'];

/** lobby: taking seats. meeting: before the deadline. aftermath: after it. Then the match and its review. */
export type RoomPhase = 'lobby' | 'meeting' | 'aftermath' | 'matchday' | 'review' | 'clubday' | 'monday' | 'done';

export type Instruction =
  | { type: 'lineHeight'; team: TeamId; value: LineHeight }
  | { type: 'buildup'; team: TeamId; value: Buildup };

export const ACTIONS: Record<TacticId, ActionDef> = {
  // The names say everything the plan changes: a vote must not grant more than it describes.
  'line.drop': {
    id: 'line.drop',
    label: 'Drop into a block',
    terms: 'Deep line, full-backs home, no high press. Less space behind us; fewer chances for us.',
    instruction: { type: 'lineHeight', team: 'home', value: 'deep' },
  },
  'line.push': {
    id: 'line.push',
    label: 'Push up and press',
    terms: 'High line, full-backs forward, press early. More chances for us; more space behind us.',
    instruction: { type: 'lineHeight', team: 'home', value: 'high' },
  },
  'build.short': {
    id: 'build.short',
    label: 'Play through the press',
    terms: 'Short passes from the back. We keep the ball when it works, and lose it near our goal when it does not.',
    instruction: { type: 'buildup', team: 'home', value: 'short' },
  },
  'build.long': {
    id: 'build.long',
    label: 'Go over the press',
    terms: 'Long to the centre forward. Their press is skipped; we have to win the header and what drops.',
    instruction: { type: 'buildup', team: 'home', value: 'long' },
  },
};

// English labels the pitch draws over a change of plan. The server does not use them: its words come from its phrasebook.
export const BUILDUP_LABEL: Record<Buildup, string> = { short: 'Playing through the press', long: 'Going over the press', mixed: 'Short or long as they see fit' };

export const LINE_HEIGHT_LABEL: Record<LineHeight, string> = {
  high: 'Pushed up, pressing',
  mid: 'Medium block',
  deep: 'In a block',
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
  /** Which way this would move the supporters and the bank. */
  sway?: string[];
}

// ------------------------------------------------------------------- room

export interface MemberView {
  id: string;
  name: string;
  connected: boolean;
  /** 0..3 in join order. Decides the member's colour and portrait everywhere. */
  seat: number;
  /** Departments this member runs. One vote however many they hold. */
  roles: RoleId[];
  /** Where they are standing in the boardroom, and which station that is (if any). */
  pos: [number, number];
  at: StationId | null;
  /** Their microphone, as they last reported it. 'off' means they have not joined voice. */
  mic: MicState;
  /** They have said they are ready to move on (when there is something to move on from). */
  ready: boolean;
}

// --------------------------------------------------------------- boardroom

/** Places in the boardroom where something can be read or done. Each department has one. */
export type StationId = 'table' | 'tv' | RoleId;
export type MicState = 'off' | 'on' | 'muted';

/**
 * The boardroom, in the pixels it is drawn in. The server walks everyone
 * around it; the client only draws where the server says they are.
 */
export const BOARDROOM = {
  w: 320,
  h: 180,
  /** Where the wall ends and the floor begins. */
  floorTop: 54,
  /** Walking speed in pixels a second: wall to wall in about three seconds. */
  speed: 90,
  /** How close to a station's spot counts as being at it. */
  reach: 20,
  stations: {
    tactics: { x: 62, y: 76, label: 'Tactics board' },
    tv: { x: 160, y: 76, label: 'The TV' },
    development: { x: 258, y: 76, label: 'Academy board' },
    recruitment: { x: 54, y: 122, label: 'Recruitment desk' },
    analysis: { x: 266, y: 122, label: "Analyst's desk" },
    table: { x: 160, y: 132, label: 'The meeting table' },
  } as Record<StationId, { x: number; y: number; label: string }>,
  /** The table itself (nobody walks through it) and how near it you sit. */
  table: { x0: 122, y0: 118, x1: 198, y1: 146, reach: 18 },
  /** Chairs: where members start, by seat. */
  chairs: [
    [110, 132],
    [210, 132],
    [140, 158],
    [180, 158],
  ] as Array<[number, number]>,
  /**
   * Voice: full volume up to `full` pixels apart, silent from `none`. Short enough that every
   * station is its own conversation, and that you have to walk up to someone to talk in passing.
   */
  hear: { full: 26, none: 46 },
  /** How long the bell opens the whole room, in seconds. */
  bellSec: 20,
} as const;

/** Which station a spot in the room belongs to, if any. */
export function stationAt(x: number, y: number): StationId | null {
  const t = BOARDROOM.table;
  if (x > t.x0 - t.reach && x < t.x1 + t.reach && y > t.y0 - t.reach && y < t.y1 + t.reach) return 'table';
  let best: StationId | null = null;
  let bd: number = BOARDROOM.reach;
  for (const [id, s] of Object.entries(BOARDROOM.stations) as Array<[StationId, { x: number; y: number }]>) {
    if (id === 'table') continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d <= bd) {
      bd = d;
      best = id;
    }
  }
  return best;
}

export type VoiceMode = 'near' | 'all';

/**
 * How well one member hears another, 0..1. Standing at the same station is
 * one conversation; otherwise it fades with distance. With the whole room
 * open (a vote, the bell, a match) everyone hears everyone.
 */
export function hearing(mode: VoiceMode, a: { pos: [number, number]; at: StationId | null }, b: { pos: [number, number]; at: StationId | null }): number {
  if (mode === 'all') return 1;
  if (a.at && a.at === b.at) return 1;
  const d = Math.hypot(a.pos[0] - b.pos[0], a.pos[1] - b.pos[1]);
  const { full, none } = BOARDROOM.hear;
  return d <= full ? 1 : d >= none ? 0 : (none - d) / (none - full);
}

/**
 * How two members' browsers are connected for voice, as they report it.
 * direct: straight to each other. relay: through a TURN server. failed: they could not reach each other.
 */
export type LinkState = 'connecting' | 'direct' | 'relay' | 'failed';

export interface VoiceView {
  mode: VoiceMode;
  /** Why the whole room is open, when it is. */
  why: string;
  /** The bell, while it is still ringing. */
  bell: null | { byId: string; secondsLeft: number };
  /** Every pair of members who have joined voice, and whether they can hear each other at all. */
  links: Array<{ a: string; b: string; state: LinkState }>;
}

export interface RoleView {
  id: RoleId;
  title: string;
  /** The first question this department should answer in the rescue. */
  question: string;
  holderId: string | null;
}

/** One piece of evidence on a department's desk. Only its holder sees it until it is shared. */
export interface EvidenceCard {
  id: string;
  role: RoleId;
  title: string;
  /** The one sentence worth saying out loud. The evidence sits underneath. */
  headline: string;
  lines: string[];
  /** How much this rests on: shown so thin evidence reads as thin. */
  basis: string;
  /** A match clip the holder can put on the boardroom TV. */
  clipId?: string;
  /** Not the department's lead report: kept behind "more" until someone wants it. */
  more?: boolean;
}

export interface SharedCard {
  card: EvidenceCard;
  sharedById: string;
}

export interface DealView {
  id: 'bid' | 'firm' | 'lead' | 'loan';
  title: string;
  lines: string[];
  status: 'open' | 'done' | 'gone' | 'unknown';
  statusText: string;
  /** Seconds until it lapses, when it is on a clock. */
  secondsLeft: number | null;
}

export interface FinanceView {
  cashK: number;
  wageBillK: number;
  wageBudgetK: number;
  ledger: Array<{ label: string; amountK: number }>;
}

/** Something a member could put to the board right now, and why not if not. */
/** What the board answers to, as everyone can see it. */
export interface StandingView {
  objective: string[];
  supporters: { trust: number; mood: string; said: Array<{ delta: number; text: string }> };
  bank: { cashK: number; targetK: number; ok: boolean; text: string };
  /** The foot of the league table. `down` marks the relegation places. */
  table: Array<{ pos: number; name: string; pts: number; us: boolean; down: boolean }>;
  tableNote: string;
  /** Once the week is over: what each judge says, and the headline. */
  verdict: null | { headline: string; judges: Array<{ who: string; ok: boolean; text: string }> };
}

export interface ProposalView {
  actionId: ActionId;
  label: string;
  terms: string;
  /** Which way this would move the supporters and the bank, if it passes. */
  sway: string[];
  available: boolean;
  reason: string;
}

export interface DecisionView {
  label: string;
  passed: boolean;
  /** Passed, but the deal was gone or unaffordable by the time the board committed. */
  voided: boolean;
  yes: number;
  no: number;
  proposer: string;
  votes: Array<{ name: string; choice: VoteChoice }>;
  when: string;
}

export interface LineupSlot {
  position: string;
  number: number;
  name: string;
  captain: boolean;
  /** Why he is in the side, when the board's decisions put him there. */
  note: string;
}

export interface ReviewView {
  headline: string;
  /** What the board's votes directly caused: who was sold, who played, what was instructed. */
  decided: string[];
  /** How each goal came, and what the live vote did either side of it. It says what led to what, never what another vote would have done. */
  happened: string[];
  /** Our centre-backs, as counts: headers won of contested, runners who beat him of balls in behind on his side, men stopped and men who went past. */
  backs: Array<{ name: string; headers: string; behind: string; duels: string }>;
  /** What each member privately wanted before the board talked, once the team sheet is in. */
  before: string[];
  /** What was in front of the board when it picked the team: reports on the table, clips shown, the physio. A record, not a reason. */
  informed: string[];
  /** Moments from this match that anyone can put on the TV. */
  incidents: Array<{ clipId: string; clock: string; text: string }>;
  /** The football numbers behind it. */
  numbers: Array<{ label: string; ours: string; theirs: string }>;
  /** What comes after this review. */
  next: 'clubday' | 'monday';
}

/** A member's own view of Saturday's back pair and training, lodged before the board talks. Never binding. */
export interface PreferenceView {
  /** Squad ids of the two centre-backs, or null for "no preference". */
  pair: [string, string] | null;
  training: TrainingId | 'none' | null;
}

export interface PreferencesView {
  mine: PreferenceView | null;
  /** Members who have lodged a view. What they chose stays private until the team sheet is in. */
  lodgedIds: string[];
  /** Voting and sharing wait for these members (or for the first minute to pass). */
  waitingFor: string[];
  /** Seconds until the board may talk and vote whoever has or has not lodged a view. 0 once it has passed. */
  opensInSec: number;
  pairs: Array<{ a: string; b: string; label: string }>;
}

/** Facts about this run, so observations from different sessions are never mixed up. */
export interface RunMeta {
  scenario: string;
  scenarioVersion: number;
  saveVersion: number;
  engine: number;
  seeds: { tuesday: number; saturday: number };
  spellSec: number;
  deadlineSec: number;
  daySec: number;
  /** Final scores of the matches played so far. */
  results: string[];
  /** Per member: seconds spent waiting on someone else, and how many of their own and of other departments' reports they opened. */
  usage: Array<{ name: string; waitedSec: number; lookedOwn: number; lookedOthers: number }>;
}

/** A member pointing at a spot on the pitch for everyone to see. Not stored. */
export interface PingView {
  memberId: string;
  seat: number;
  x: number;
  y: number;
}

/**
 * How a match is taken. full: every chance at normal speed, the rest wound on. highlights: the same,
 * wound on much faster. result: played out at once, straight to the final whistle.
 */
export type WatchMode = 'full' | 'highlights' | 'result';
export const WATCH_MODES: WatchMode[] = ['full', 'highlights', 'result'];

export interface WatchView {
  /** The way the match is being shown: the most picked; a tie goes to the one that shows more. */
  mode: WatchMode;
  mine: WatchMode;
  /** Names of those present, by what they picked. */
  picks: Record<WatchMode, string[]>;
}

/** A moment worth announcing over the pitch. Not stored; the record keeps goals. */
export interface CalloutView {
  /** duel: one of our centre-backs won or lost a header or a race. ref: the referee's whistle, with what it was for. */
  kind: 'goal' | 'save' | 'parry' | 'post' | 'blocked' | 'wide' | 'duel' | 'ref';
  team: TeamId;
  /** Index into the frame's player order (0..21), or -1 for "where the ball is". */
  player: number;
  run: number;
  tick: number;
  /** For a duel: what happened, and whether it went our way. */
  text?: string;
  good?: boolean;
}

export const PING_MIN_INTERVAL_MS = 400;

export type LogKind = 'room' | 'vote' | 'tactic' | 'goal' | 'match';

export interface LogEntry {
  seq: number;
  /** Meeting time (mm:ss since the meeting opened) or match clock, already formatted. */
  stamp: string;
  kind: LogKind;
  text: string;
}

export interface ActiveInstructionView {
  lineHeight: LineHeight;
  /** How we are getting the ball out from the back. */
  buildup: Buildup;
  /** The live decision this match offers: its heading and its two plans, one of them in force. */
  title: string;
  options: Array<{ label: string; terms: string; active: boolean }>;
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
  phase: RoomPhase;
  /** The secretary's handover and the situation, for the lobby. */
  handover: string[];
  roles: RoleView[];
  /** Seconds until the deadline (meeting) or until the meeting ends (aftermath). */
  clockSecondsLeft: number | null;
  deals: DealView[];
  finance: FinanceView;
  proposals: ProposalView[];
  /** Evidence only this member can see. */
  desk: EvidenceCard[];
  /** Evidence someone has put in front of the whole board. */
  table: SharedCard[];
  /** Another department's reports, while you stand at its station with whoever runs it. They are showing you. */
  visiting: EvidenceCard[];
  /** Who hears whom right now. */
  voice: VoiceView;
  standing: StandingView;
  /** Moving on is not a decision, so it is not a vote: everyone says they are ready. Null when there is nothing to move on from. */
  gate: null | { label: string; note: string };
  /** The language this room is played in: every text the server sends is in it. */
  lang: Lang;
  /** How the board is taking the match: what most of those present picked, and who picked what. */
  watch: WatchView;
  /** Moments from the last match that anyone can put back on the TV between matches. */
  replays: Array<{ clipId: string; clock: string; text: string }>;
  /** During a match: the notebook recruitment keeps. Null when there is no match on. */
  notebook: null | { yours: boolean; keeper: string; left: number; notes: string[] };
  lineup: LineupSlot[];
  /** Centre-backs at the club who are not in the eleven. */
  bench: LineupSlot[];
  /** Which match of the week this is about. */
  fixture: 1 | 2;
  /** The next opponent, for headings. */
  opponentName: string;
  /** The first match's result, once it has been played. */
  lastResult: string | null;
  /** The last few moments worth a second look in the match on the TV: our centre-backs' duels, balls lost to a press, headers up front. */
  moments: Array<{ clock: string; text: string }>;
  /** Private views before Thursday's discussion; null outside the club day. */
  preferences: PreferencesView | null;
  /** The week in order, once it is over. */
  week: string[];
  meta: RunMeta;
  /** The physio's assessments, once there is a match behind us. Everyone sees them. */
  physio: string[];
  /** The week's training focus, if the board has chosen one. */
  training: string | null;
  decisions: DecisionView[];
  /** Promises the board has made, with their exact terms and where they stand. */
  promises: Array<{ terms: string; status: 'due' | 'kept' | 'broken'; detail: string }>;
  /** A clip playing on the boardroom TV. */
  tv: { title: string; byId: string } | null;
  review: ReviewView | null;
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
  /** What the home end has painted on a bedsheet. */
  banner?: string;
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
  buildup: Buildup;
  /** Bit i set = home player i is already playing to `lineHeight`. */
  adopted: number;
  /** How fast the football is being shown: 1 normally, more while nothing is happening. */
  speed: number;
}

// --------------------------------------------------------------- protocol

export type ClientMessage =
  /** `demo` starts from a saved week instead of the beginning: 'thursday' is the day after the first match. */
  | { type: 'create_room'; name: string; demo?: 'thursday'; lang?: Lang }
  | { type: 'join_room'; code: string; name: string }
  | { type: 'resume'; code: string; memberId: string; token: string }
  | { type: 'claim_role'; role: RoleId }
  | { type: 'open_meeting' }
  | { type: 'share'; evidenceId: string }
  | { type: 'play_clip'; clipId: string }
  | { type: 'next_day' }
  | { type: 'prefer'; a: string | null; b: string | null; training: TrainingId | 'none' | null }
  | { type: 'kick_off' }
  /** How I would like to take this match. The match is shown the way most of those present picked. */
  | { type: 'watch'; mode: WatchMode }
  | { type: 'restart_passage' }
  | { type: 'ping'; x: number; y: number }
  | { type: 'propose'; actionId: ActionId }
  | { type: 'vote'; ballotId: string; choice: VoteChoice }
  /** Walk to a spot in the boardroom. */
  | { type: 'walk'; x: number; y: number }
  /** Ring the bell: the whole room hears everyone for a short while. */
  | { type: 'bell' }
  | { type: 'mic'; state: MicState }
  /** "I am done here": when everyone present has said so, the board moves on without a vote. */
  | { type: 'ready'; ready: boolean }
  /** "My voice connection to this member is in this state." Shown to everyone, so a broken one is obvious. */
  | { type: 'voice_link'; to: string; state: LinkState }
  /** Voice set-up between two browsers, passed on untouched to `to`. */
  | { type: 'rtc'; to: string; data: unknown }
  /** "I opened this report": only counted, so a session can say whose evidence got used. */
  | { type: 'look'; evidenceId: string }
  /** Recruitment's matchday job: note this moment, to bring back as a clip at the next meeting. */
  | { type: 'mark' };

export type ErrorCode =
  | 'bad_request'
  | 'room_not_found'
  | 'room_full'
  | 'bad_identity'
  | 'not_allowed'
  | 'save_incompatible'
  | 'superseded';

export type ServerMessage =
  | {
      type: 'welcome';
      protocol: number;
      you: { memberId: string; token: string; name: string };
      room: RoomView;
      match: MatchStatic;
      frame: MatchFrame;
      /** Servers that help two browsers find each other for voice. */
      ice: Array<{ urls: string | string[]; username?: string; credential?: string }>;
    }
  | { type: 'room'; room: RoomView }
  | { type: 'match'; match: MatchStatic; frame: MatchFrame }
  | { type: 'frame'; frame: MatchFrame }
  | { type: 'ping'; ping: PingView }
  | { type: 'callout'; callout: CalloutView }
  /** Where everyone in the boardroom is standing: [memberId, x, y]. Sent while anyone is walking. */
  | { type: 'where'; at: Array<[string, number, number]> }
  | { type: 'rtc'; from: string; data: unknown }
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

/** Money in thousands of pounds, written the way a board would say it. */
/** The languages a room can be played in. A room has one language, chosen when it is created. */
export type Lang = 'en' | 'he' | 'ru';
export const LANGS: Lang[] = ['en', 'he', 'ru'];
/** Each language's own name for itself. */
export const LANG_NAME: Record<Lang, string> = { en: 'English', he: 'עברית', ru: 'Русский' };
export const isLang = (v: unknown): v is Lang => typeof v === 'string' && (LANGS as string[]).includes(v);
/** Hebrew is written right to left. */
export const isRtl = (lang: Lang): boolean => lang === 'he';

/** Money in thousands of pounds, the way it is written in each language. The club is English: it stays in pounds. */
export function money(amountK: number, lang: Lang = 'en'): string {
  const sign = amountK < 0 ? '-' : '';
  const k = Math.abs(amountK);
  const millions = (k / 1000).toFixed(k % 1000 === 0 ? 0 : k % 100 === 0 ? 1 : 2);
  if (lang === 'ru') return k >= 1000 ? `${sign}£${millions.replace('.', ',')} млн` : `${sign}£${k} тыс.`;
  if (lang === 'he') return k >= 1000 ? `${sign}£${millions} מיליון` : `${sign}£${k} אלף`;
  if (k >= 1000) return `${sign}£${millions}m`;
  return `${sign}£${k}k`;
}
