import { randomBytes, timingSafeEqual } from 'node:crypto';
import {
  ACTIONS,
  BALLOT_DURATION_MS,
  MAX_MEMBERS,
  MEETING_BALLOT_DURATION_MS,
  MIN_VOTERS,
  PING_MIN_INTERVAL_MS,
  PITCH_LENGTH,
  PITCH_WIDTH,
  ROLE_IDS,
  TICKS_PER_SECOND,
  cleanName,
  formatClock,
  money,
  type ActionId,
  type ActiveInstructionView,
  type CalloutView,
  type ClientMessage,
  type DealView,
  type DecisionView,
  type ErrorCode,
  type LineupSlot,
  type LogEntry,
  type LogKind,
  type MatchFrame,
  type MatchStatic,
  type MemberView,
  type PingView,
  type PreferenceView,
  type PreferencesView,
  type ProposalView,
  type ReviewView,
  type RoleId,
  type RoomPhase,
  type RoomView,
  type TacticId,
  type TeamId,
  type TrainingId,
  type VoteChoice,
  BOARDROOM,
  stationAt,
  type LinkState,
  type MicState,
  type StationId,
  type VoiceView,
} from '@fc/shared';
import { planPath, stepAlong, type Spot } from './boardroom';
import { banner, react, standingView, sway, type TrustEvent } from './standing';
import {
  ENGINE_VERSION,
  matchClock,
  addEvent,
  applyInstruction,
  createMatch,
  emptyStats,
  kickOff,
  playerDef,
  replayFrames,
  step,
  toFrame,
  type MatchState,
  type PassageDef,
  type PassageStats,
  type TimedInstruction,
  LEGS,
  legCost,
} from '@fc/sim';
import { castVote, expireBallot, openBallot, tally, type Ballot } from './ballot';
import { TRAINING, advanceClock, blocker, commit, lineup, newClub, passageFor, settleClock, wageBill, type ClubEvent, type ClubState } from './club';
import { ROLES, buildDayEvidence, buildMondayEvidence } from './evidence';
import { IncompatibleSave, SAVE_VERSION, migrateSave } from './saves';
import { toStatic, type Insights } from './insights';
import { playerById, type RescueScenario } from './scenario';
import type { EvidenceCard } from '@fc/shared';

const TICK_MS = 1000 / TICKS_PER_SECOND;
const FRAME_EVERY_TICKS = 2;
const MAX_CATCH_UP_TICKS = 10;
/** How many ticks of football a quiet moment plays at once, and how near a goal the ball must be for it not to be quiet. */
const FAST_FORWARD = 6;
const BUILD_UP_SPEED = 3;
const DANGER_ZONE = 23;
const LOG_LIMIT = 80;
const CHECKPOINT_EVERY_TICKS = 100;
const CLIP_FRAME_MS = 100;

export interface Member {
  id: string;
  token: string;
  name: string;
  connected: boolean;
  seat: number;
  roles: RoleId[];
  lastPingMs: number;
  /** Where they stand in the boardroom, where they are walking to, and the station they are at. Not saved. */
  pos: Spot;
  path: Spot[];
  at: StationId | null;
  mic: MicState;
}

/** A member as the room keeps it between sessions. */
type SavedMember = Pick<Member, 'id' | 'token' | 'name' | 'seat' | 'roles'>;

const chairOf = (seat: number): Spot => [...BOARDROOM.chairs[seat % BOARDROOM.chairs.length]!];
const seated = (m: SavedMember): Pick<Member, 'pos' | 'path' | 'at' | 'mic'> => ({ pos: chairOf(m.seat), path: [], at: 'table', mic: 'off' });
/** Phases spent in the boardroom itself, on your feet. */
const WALKABLE: RoomPhase[] = ['meeting', 'aftermath', 'clubday', 'monday'];

export class RoomError extends Error {
  constructor(
    public code: ErrorCode,
    message: string,
  ) {
    super(message);
  }
}

export interface RoomListener {
  /** Membership, ballot, deals, evidence or minutes changed. */
  roomChanged(): void;
  frame(frame: MatchFrame): void;
  ping(ping: PingView): void;
  callout(callout: CalloutView): void;
  /** The eleven on the TV changed (new lineup, or a clip started or ended). */
  matchChanged(match: MatchStatic, frame: MatchFrame): void;
  /** Something worth saving happened. */
  dirty(): void;
  /** Someone is walking: where everyone stands now. */
  where?(at: Array<[string, number, number]>): void;
}

/** What the room needs to know about the world. Computed once per server. */
export interface RoomWorld {
  sc: RescueScenario;
  insights: Insights;
  evidence: EvidenceCard[];
}

/** A moment in a match worth watching again. A clip of it is the match played back around `tick`. */
interface Incident {
  tick: number;
  clock: string;
  text: string;
  /** Higher = more worth showing. */
  rank: number;
  /** The caption the pitch showed as it happened, so a replay can show it again. Absent in older saves. */
  duel?: { who: number; text: string; good: boolean };
  /** Set when the other side won the ball in our half while we were building up. */
  press?: true;
}

/** Everything needed to replay a fixture exactly and to say what happened in it. */
interface FixtureRecord {
  fixture: 1 | 2;
  xi: string[];
  captainId: string;
  freshness: Record<string, number>;
  training: TrainingId | null;
  instructions: TimedInstruction[];
  incidents: Incident[];
  stats: PassageStats;
  score: { home: number; away: number };
  /** Metres covered by each of our eleven, in order. */
  distances: number[];
  finished: boolean;
  /** The match-engine version it was played under. Only the same engine can replay it exactly. */
  engine: number;
  /** The seed it was played from, how long it lasted and what its clock read. Absent in older saves. */
  seed?: number;
  spellSec?: number;
  clockRate?: number;
  startClockSec?: number;
  /** Moments recruitment noted during the match, to bring back as clips. */
  marks?: Array<{ tick: number; clock: string; by: string }>;
  /** How each goal came about, in the order they were scored. */
  goals?: Array<{ tick: number; text: string }>;
  /** When we reached their final third and when they got a runner in behind us, to count either side of a change of plan. */
  entryTicks?: number[];
  behindTicks?: number[];
  /** Per centre-back (index in the eleven): times an opponent ran at him with the ball and went past, and times he took it off one. */
  takeOns?: Record<number, { beaten: number; stopped: number }>;
  /** For Saturday: what was on the table and what had been shown on the TV when the team sheet went in. */
  seen?: { table: string[]; clips: string[] };
}

type Stage = 'meeting' | 'match1' | 'day' | 'match2' | 'monday';

/** Voting on the club day waits this long, at most, for everyone to lodge their own view. */
const PREFERENCE_WAIT_MS = 60_000;

/** What happened to the balls played in behind on one centre-back's side. It counts; it does not blame. */
function behindLine(race: { passes: number; lost: number }): string {
  if (!race.passes) return 'no ball went in behind on his side';
  if (race.passes === 1) return `1 ball went in behind on his side and ${race.lost ? 'the runner got to it first' : 'it was dealt with'}`;
  return `${race.passes} balls went in behind on his side and ${race.lost ? `the runner got to ${race.lost === race.passes ? 'all of them' : race.lost} first` : 'all were dealt with'}`;
}

interface Decision {
  stage: Stage;
  actionId: ActionId;
  label: string;
  passed: boolean;
  voided: boolean;
  proposer: string;
  votes: Array<{ name: string; choice: VoteChoice }>;
  when: string;
  /** For Thursday's votes: what was on the table and what had been shown on the TV when it was taken. */
  seen?: { table: string[]; clips: string[] };
}

/** Everything needed to bring a room back after the server restarts. */
export interface RoomSave {
  saveVersion: 6;
  code: string;
  scenarioId: string;
  scenarioVersion: number;
  phase: RoomPhase;
  members: SavedMember[];
  usage: Record<string, { waitMs: number; looks: string[] }>;
  clipsShown?: string[];
  club: ClubState;
  /** The eleven and captain the current passage was built from. */
  xi: string[];
  captainId: string;
  xiNotes: Record<string, string>;
  fixture: 1 | 2;
  records: FixtureRecord[];
  freshness: Record<string, number>;
  dayEvidence: EvidenceCard[];
  mondayEvidence: EvidenceCard[];
  /** Private views lodged before Thursday's discussion, by member id. */
  prefs: Record<string, PreferenceView>;
  match: MatchState;
  run: number;
  instruction: ActiveInstructionView;
  shared: Array<{ evidenceId: string; byId: string }>;
  decisions: Decision[];
  lastBallot: Ballot | null;
  /** A vote was open when the save was written. It lapses on restore. */
  ballotWasOpen: boolean;
  log: LogEntry[];
  logSeq: number;
  ballotSeq: number;
}

/**
 * One private room: its members, the club's decisions, the live match and the
 * current ballot. The room owns the truth. It knows nothing about sockets; the
 * transport calls in with intentions and listens for confirmed state.
 */
export class Room {
  members: Member[] = [];
  ballot: Ballot | null = null;
  lastBallot: Ballot | null = null;
  phase: RoomPhase = 'lobby';
  club: ClubState;
  def: PassageDef;
  match: MatchState;
  /** Which match of the week is next, being played, or under review. */
  fixture: 1 | 2 = 1;
  /** Increments when the passage is rebuilt, so clients drop stale frames. */
  run = 1;
  lastActiveMs: number;

  private xi: string[];
  private captainId: string;
  /** Why a player is in the eleven, by squad id. */
  private xiNotes: Record<string, string> = {};
  private records: FixtureRecord[] = [];
  /** Pace multipliers for Saturday, from Tuesday's legs. */
  private freshness: Record<string, number> = {};
  private dayEvidence: EvidenceCard[] = [];
  private mondayEvidence: EvidenceCard[] = [];
  private prefs: Record<string, PreferenceView> = {};
  private shared: Array<{ evidenceId: string; byId: string }> = [];
  private decisions: Decision[] = [];
  private log: LogEntry[] = [];
  private logSeq = 0;
  private ballotSeq = 0;
  private instruction: ActiveInstructionView;
  private lastAdvanceMs: number | null = null;
  private lastMeetingMs: number | null = null;
  private lastClockSecond = -1;
  private carryMs = 0;
  private tv: {
    title: string;
    byId: string;
    startedAtMs: number;
    sent: number;
    run: number;
    frames: MatchFrame[];
    match: MatchStatic;
    /** Captions to show again as the replay reaches them. */
    cues: Array<{ tick: number; who: number; text: string; good: boolean }>;
  } | null = null;
  private tvSeq = 0;
  private speed = 1;
  private wallTick = 0;
  /** The last tick at which something worth seeing at normal speed happened. */
  private lastBeatTick = -9999;
  private lastShot: { tick: number; by: number; source: string } | null = null;
  /** A forward currently running at one of our centre-backs: who, and since when. */
  private takeOn: Record<number, { by: number; tick: number }> = {};
  private lastWalkMs: number | null = null;
  private whereTick = 0;
  private bell: { byId: string; untilMs: number } | null = null;
  private lastUsageMs: number | null = null;
  /** What each browser says about its voice connection to each other member ("from>to"). */
  private links = new Map<string, LinkState>();
  /** Members who have said they are ready to move on, and the stage they said it in. */
  private ready = new Set<string>();
  private readyPhase: RoomPhase | null = null;
  private linkFailures = new Set<string>();
  /** Per member: time spent waiting on others, and which reports they opened. */
  private usage: Record<string, { waitMs: number; looks: string[] }> = {};
  /** Clips put on the TV since the current meeting began. */
  private clipsShown: string[] = [];
  /** Set for a room started from a template: nobody picked a department, so they are dealt out evenly. */
  private evenShares = false;
  private listener: RoomListener | null = null;

  constructor(
    readonly code: string,
    private world: RoomWorld,
    nowMs: number,
    /** 0..1: decides whether the uncertain target turns out to be available. */
    roll = Math.random(),
  ) {
    const sc = world.sc;
    this.club = newClub(sc, roll);
    this.xi = [...sc.xi];
    this.captainId = sc.captainId;
    this.def = passageFor(sc, 1, this.xi, this.captainId);
    this.match = createMatch(this.def);
    this.instruction = this.planView(null);
    this.lastActiveMs = nowMs;
  }

  /** The record of the fixture being played or reviewed. */
  private get record(): FixtureRecord | undefined {
    return this.records[this.fixture - 1];
  }

  get stats(): PassageStats {
    return this.record?.stats ?? emptyStats();
  }

  setListener(l: RoomListener | null): void {
    this.listener = l;
  }

  private get sc(): RescueScenario {
    return this.world.sc;
  }

  // ------------------------------------------------------------ membership

  addMember(rawName: string): Member {
    const name = cleanName(rawName);
    if (!name) throw new RoomError('bad_request', 'Enter a display name.');
    if (this.members.length >= MAX_MEMBERS) {
      throw new RoomError('room_full', `This room already has ${MAX_MEMBERS} board members.`);
    }
    const member: Member = {
      id: randomBytes(6).toString('base64url'),
      token: randomBytes(24).toString('base64url'),
      name,
      connected: false,
      seat: this.members.length,
      roles: [],
      lastPingMs: 0,
      ...seated({ id: '', token: '', name, seat: this.members.length, roles: [] }),
    };
    this.members.push(member);
    this.addLog('room', `${name} joined the board.`);
    // Someone arriving after the meeting opened takes a department off the busiest member.
    if (this.phase !== 'lobby') this.shareOutRoles();
    this.listener?.dirty();
    return member;
  }

  authenticate(memberId: string, token: string): Member {
    const m = this.members.find((x) => x.id === memberId);
    const a = Buffer.from(token);
    const b = Buffer.from(m?.token ?? '');
    if (!m || a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new RoomError('bad_identity', 'This browser is not a member of that room.');
    }
    return m;
  }

  setConnected(memberId: string, connected: boolean, nowMs: number): void {
    const m = this.members.find((x) => x.id === memberId);
    if (!m || m.connected === connected) return;
    m.connected = connected;
    if (!connected) this.forgetLinks(m.id);
    this.lastActiveMs = nowMs;
    this.listener?.roomChanged();
  }

  connectedCount(): number {
    return this.members.filter((m) => m.connected).length;
  }

  /** Every department has exactly one holder; nobody is left with none while another has two. */
  private shareOutRoles(): void {
    if (!this.members.length) return;
    const held = new Set(this.members.flatMap((m) => m.roles));
    for (const role of ROLE_IDS) {
      if (held.has(role)) continue;
      const fewest = [...this.members].sort((a, b) => a.roles.length - b.roles.length || a.seat - b.seat)[0]!;
      fewest.roles.push(role);
    }
    for (;;) {
      const most = [...this.members].sort((a, b) => b.roles.length - a.roles.length || b.seat - a.seat)[0]!;
      const none = this.members.find((m) => m.roles.length === 0);
      if (!none || most.roles.length < 2) break;
      none.roles.push(most.roles.pop()!);
    }
    // A board that walked into someone else's week chose nothing, so share the work evenly.
    while (this.evenShares) {
      const order = [...this.members].sort((a, b) => b.roles.length - a.roles.length || b.seat - a.seat);
      const most = order[0]!;
      const fewest = order.at(-1)!;
      if (most.roles.length - fewest.roles.length < 2) break;
      fewest.roles.push(most.roles.pop()!);
    }
  }

  // ------------------------------------------------------------ intentions

  handle(memberId: string, msg: ClientMessage, nowMs: number): void {
    const member = this.members.find((m) => m.id === memberId);
    if (!member) throw new RoomError('bad_identity', 'Unknown member.');
    this.lastActiveMs = nowMs;
    switch (msg.type) {
      case 'claim_role':
        return this.claimRole(member, msg.role);
      case 'open_meeting':
        return this.openMeeting(member, nowMs);
      case 'share':
        return this.share(member, msg.evidenceId);
      case 'play_clip':
        return this.playClip(member, msg.clipId, nowMs);
      case 'next_day':
        return this.nextDay(member, nowMs);
      case 'prefer':
        return this.prefer(member, msg.a, msg.b, msg.training);
      case 'kick_off':
        return this.kickOff(member, nowMs);
      case 'restart_passage':
        return this.replay(member);
      case 'ping':
        return this.ping(member, msg.x, msg.y, nowMs);
      case 'propose':
        return this.propose(member, msg.actionId, nowMs);
      case 'vote':
        return this.vote(member, msg.ballotId, msg.choice);
      case 'walk':
        return this.walk(member, msg.x, msg.y);
      case 'bell':
        return this.ringBell(member, nowMs);
      case 'mic':
        return this.setMic(member, msg.state);
      case 'ready':
        return this.setReady(member, msg.ready === true, nowMs);
      case 'voice_link':
        return this.setLink(member, msg.to, msg.state);
      case 'look':
        return this.look(member, msg.evidenceId);
      case 'mark':
        return this.mark(member);
      default:
        throw new RoomError('bad_request', 'Unexpected message.');
    }
  }

  // ------------------------------------------------------------ boardroom

  private walk(member: Member, x: unknown, y: unknown): void {
    if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)) throw new RoomError('bad_request', 'Walk where?');
    if (!WALKABLE.includes(this.phase)) return; // everyone is at the TV, or not in the room yet
    member.path = planPath(member.pos, [x, y]);
  }

  /** Put everyone back in their chairs (the board has come back from a match). */
  private seatEveryone(): void {
    for (const m of this.members) Object.assign(m, seated(m), { mic: m.mic });
  }

  private advanceWalking(nowMs: number): void {
    const dt = Math.min(250, Math.max(0, nowMs - (this.lastWalkMs ?? nowMs)));
    this.lastWalkMs = nowMs;
    let moved = false;
    let arrived = false;
    for (const m of this.members) {
      if (!m.path.length) continue;
      m.pos = stepAlong(m.pos, m.path, (BOARDROOM.speed * dt) / 1000);
      moved = true;
      const at = stationAt(m.pos[0], m.pos[1]);
      if (at !== m.at) {
        m.at = at;
        arrived = true;
      }
    }
    if (moved && (this.whereTick++ % 2 === 0 || arrived)) this.listener?.where?.(this.members.map((m) => [m.id, Math.round(m.pos[0]), Math.round(m.pos[1])]));
    // What a member can read and who hears whom depend on where people stand.
    if (arrived) this.listener?.roomChanged();
    if (this.bell && nowMs >= this.bell.untilMs) {
      this.bell = null;
      this.listener?.roomChanged();
    }
  }

  private ringBell(member: Member, nowMs: number): void {
    if (!WALKABLE.includes(this.phase)) return;
    if (this.bell) return; // it is already ringing
    this.bell = { byId: member.id, untilMs: nowMs + BOARDROOM.bellSec * 1000 };
    this.addLog('room', `${member.name} rang the bell.`);
    this.listener?.roomChanged();
  }

  /** What "ready" means right now, if anything: leaving the meeting for the match, or handing in the team sheet. */
  private gate(): RoomView['gate'] {
    if (this.phase === 'aftermath') return { label: 'Go to the match', note: this.wording('meeting.close')!.terms };
    if (this.phase === 'clubday') return { label: 'Hand in the team sheet', note: this.wording('day.close')!.terms };
    return null;
  }

  /**
   * Moving on is procedure, not a decision: no ballot, no countdown. Each member says when they are
   * done, and when everyone present has, the board moves on. The clock still does it for them if they never do.
   */
  private setReady(member: Member, ready: boolean, nowMs: number): void {
    const gate = this.gate();
    if (!gate) return;
    if (this.readyPhase !== this.phase) {
      this.ready.clear();
      this.readyPhase = this.phase;
    }
    if (ready === this.ready.has(member.id)) return;
    if (ready) this.ready.add(member.id);
    else this.ready.delete(member.id);
    const present = this.members.filter((m) => m.connected);
    if (ready && present.length > 0 && present.every((m) => this.ready.has(m.id)) && !this.ballot) {
      this.ready.clear();
      this.addLog('room', `Everyone is ready: ${gate.label.charAt(0).toLowerCase()}${gate.label.slice(1)}.`);
      if (this.phase === 'aftermath') {
        commit(this.club, this.sc, 'meeting.close');
        this.afterClubEvents(settleClock(this.club), nowMs);
      } else {
        this.club.dayClosesAtMs = this.club.dayMs;
      }
      this.listener?.dirty();
    }
    this.listener?.roomChanged();
  }

  private setMic(member: Member, state: unknown): void {
    if (state !== 'off' && state !== 'on' && state !== 'muted') throw new RoomError('bad_request', 'Unknown microphone state.');
    if (member.mic === state) return;
    member.mic = state;
    if (state === 'off') this.forgetLinks(member.id);
    this.listener?.roomChanged();
  }

  /** One browser's account of its voice connection to another member. Not saved: it is about this sitting. */
  private setLink(member: Member, to: unknown, state: unknown): void {
    if (typeof to !== 'string' || to === member.id || !this.members.some((m) => m.id === to)) throw new RoomError('bad_request', 'Unknown member.');
    if (state !== 'connecting' && state !== 'direct' && state !== 'relay' && state !== 'failed') throw new RoomError('bad_request', 'Unknown connection state.');
    const key = `${member.id}>${to}`;
    if (this.links.get(key) === state) return;
    this.links.set(key, state);
    const pair = [member.id, to].sort().join('+');
    if (state === 'failed' && !this.linkFailures.has(pair)) {
      this.linkFailures.add(pair);
      this.addLog('room', `Voice could not connect ${member.name} and ${this.members.find((m) => m.id === to)!.name}. Everything else still works for both of them.`);
    }
    this.listener?.roomChanged();
  }

  private forgetLinks(memberId: string): void {
    for (const key of [...this.links.keys()]) if (key.split('>').includes(memberId)) this.links.delete(key);
  }

  private linkViews(): VoiceView['links'] {
    const inVoice = this.members.filter((m) => m.connected && m.mic !== 'off');
    const out: VoiceView['links'] = [];
    for (let i = 0; i < inVoice.length; i++) {
      for (let j = i + 1; j < inVoice.length; j++) {
        const [a, b] = [inVoice[i]!.id, inVoice[j]!.id];
        const says = [this.links.get(`${a}>${b}`), this.links.get(`${b}>${a}`)];
        const up = says.every((s) => s === 'direct' || s === 'relay');
        out.push({ a, b, state: says.includes('failed') ? 'failed' : up ? (says.includes('relay') ? 'relay' : 'direct') : 'connecting' });
      }
    }
    return out;
  }

  /** Who hears whom: near each other while the board is spread around the room, everyone when it acts as one. */
  private voice(nowMs: number): VoiceView {
    const bell = this.bell ? { byId: this.bell.byId, secondsLeft: Math.max(0, Math.ceil((this.bell.untilMs - nowMs) / 1000)) } : null;
    const links = this.linkViews();
    if (!WALKABLE.includes(this.phase)) {
      return { mode: 'all', why: this.phase === 'matchday' || this.phase === 'review' ? 'Match voice: everyone hears everyone.' : 'Everyone hears everyone.', bell: null, links };
    }
    if (this.ballot) return { mode: 'all', why: 'A vote is open: the whole room hears it.', bell, links };
    if (bell) return { mode: 'all', why: `${this.members.find((m) => m.id === bell.byId)?.name ?? 'Someone'} rang the bell: the whole room is listening.`, bell, links };
    return { mode: 'near', why: '', bell: null, links };
  }

  /** The reports a member is being shown: another department's, at its station, with whoever runs it standing there. */
  private visiting(member: Member): EvidenceCard[] {
    const at = member.at;
    if (!WALKABLE.includes(this.phase) || !at || at === 'table' || at === 'tv' || member.roles.includes(at)) return [];
    const holder = this.members.find((m) => m.roles.includes(at));
    if (!holder || !holder.connected || holder.at !== at) return [];
    return this.cards().filter((c) => c.role === at);
  }

  private look(member: Member, evidenceId: unknown): void {
    if (typeof evidenceId !== 'string') throw new RoomError('bad_request', 'Unknown report.');
    const card = this.cards().find((c) => c.id === evidenceId);
    const visible = card && (member.roles.includes(card.role) || this.shared.some((s) => s.evidenceId === card.id) || this.visiting(member).includes(card));
    if (!visible) return;
    const u = (this.usage[member.id] ??= { waitMs: 0, looks: [] });
    if (!u.looks.includes(card.id)) {
      u.looks.push(card.id);
      this.listener?.dirty();
    }
  }

  private claimRole(member: Member, role: RoleId): void {
    if (!ROLE_IDS.includes(role)) throw new RoomError('bad_request', 'Unknown department.');
    if (this.phase !== 'lobby') throw new RoomError('not_allowed', 'Departments are settled once the meeting opens.');
    const holder = this.members.find((m) => m.roles.includes(role));
    if (holder === member) member.roles = member.roles.filter((r) => r !== role);
    else if (holder) throw new RoomError('not_allowed', `${holder.name} already runs that department.`);
    else member.roles.push(role);
    this.listener?.roomChanged();
    this.listener?.dirty();
  }

  private openMeeting(member: Member, nowMs: number): void {
    if (this.phase !== 'lobby') return; // a second click is harmless
    this.shareOutRoles();
    this.phase = 'meeting';
    this.lastMeetingMs = nowMs;
    this.addLog('room', `${member.name} opened the meeting. ${this.sc.bid.from} want an answer in ${Math.round(this.sc.bid.deadlineSec / 60)} minutes.`);
    this.listener?.roomChanged();
    this.listener?.dirty();
  }

  /** The reports in play right now: the meeting's, or the club day's. */
  private cards(): EvidenceCard[] {
    return this.phase === 'clubday' ? this.dayEvidence : this.phase === 'monday' || this.phase === 'done' ? this.mondayEvidence : this.world.evidence;
  }

  /** Members the board is still waiting on for their own view of Saturday. */
  private prefsPending(): Member[] {
    if (this.phase !== 'clubday' || this.club.dayMs >= PREFERENCE_WAIT_MS) return [];
    return this.members.filter((m) => m.connected && !this.prefs[m.id]);
  }

  /** Lodge a private, non-binding view of Saturday's centre-backs and training. It can be changed until the board starts voting. */
  private prefer(member: Member, a: unknown, b: unknown, training: unknown): void {
    if (this.phase !== 'clubday') throw new RoomError('not_allowed', 'That question is for Thursday.');
    const cbs = this.sc.centreBacks.filter((id) => this.club.roster.includes(id));
    const okTraining = training === null || training === 'none' || (typeof training === 'string' && Object.hasOwn(TRAINING, training));
    const unsure = a === null && b === null;
    const okPair = unsure || (typeof a === 'string' && typeof b === 'string' && a !== b && cbs.includes(a) && cbs.includes(b));
    if (!okTraining || !okPair) throw new RoomError('bad_request', 'Pick two different centre-backs, or say you have no preference.');
    if (this.decisions.some((d) => d.stage === 'day')) throw new RoomError('not_allowed', 'The board has started voting. Your first view stays as it was.');
    this.prefs[member.id] = { pair: unsure ? null : [a as string, b as string], training: training as PreferenceView['training'] };
    this.listener?.roomChanged();
    this.listener?.dirty();
  }

  private share(member: Member, evidenceId: string): void {
    const card = this.cards().find((c) => c.id === evidenceId);
    if (!card) throw new RoomError('bad_request', 'Unknown report.');
    if (!member.roles.includes(card.role)) throw new RoomError('not_allowed', 'That report is not on your desk.');
    if (this.phase === 'clubday' && !this.prefs[member.id] && this.club.dayMs < PREFERENCE_WAIT_MS) {
      throw new RoomError('not_allowed', 'Lodge your own view first (or say you have no preference), before the board starts talking.');
    }
    if (this.shared.some((s) => s.evidenceId === evidenceId)) return;
    this.shared.push({ evidenceId, byId: member.id });
    this.addLog('room', `${member.name} put a report on the table: ${card.title}.`);
    this.listener?.roomChanged();
    this.listener?.dirty();
  }

  /** Rebuild the passage a fixture was played with. */
  private defOf(r: FixtureRecord): PassageDef {
    const def = passageFor(this.sc, r.fixture, r.xi, r.captainId, { freshness: r.freshness, training: r.training });
    // A match is replayed as it was played, whatever this server's own settings are today.
    // Matches saved before these were recorded were four-minute spells on a clock that ran at the speed of play.
    const old = r.clockRate === undefined;
    return {
      ...def,
      seed: r.seed ?? def.seed,
      durationSec: r.spellSec ?? (old ? 240 : def.durationSec),
      clockRate: r.clockRate ?? 1,
      startClockSec: r.startClockSec ?? (old ? (r.fixture === 1 ? 3600 : 1800) : def.startClockSec),
    };
  }

  /** How many moments recruitment may note in one match. */
  private static readonly NOTES = 5;

  /** Recruitment's matchday job: note a moment worth showing the board at the next meeting. */
  private mark(member: Member): void {
    const rec = this.record;
    if (this.phase !== 'matchday' || this.match.phase !== 'live' || !rec) throw new RoomError('not_allowed', 'Notes are taken while the match is on.');
    if (!member.roles.includes('recruitment')) throw new RoomError('not_allowed', 'The notebook is recruitment\'s on matchday.');
    const marks = (rec.marks ??= []);
    if (marks.length >= Room.NOTES) throw new RoomError('not_allowed', `The notebook holds ${Room.NOTES} moments a match.`);
    if (marks.some((m) => this.match.tick - m.tick < 3 * TICKS_PER_SECOND)) return; // a double click
    const clock = formatClock(this.clockSec());
    marks.push({ tick: this.match.tick, clock, by: member.name });
    this.addLog('room', `${member.name} noted ${clock} for the next meeting.`);
    this.listener?.roomChanged();
    this.listener?.dirty();
  }

  private playClip(member: Member, clipId: string, nowMs: number): void {
    if (typeof clipId !== 'string') throw new RoomError('bad_request', 'Unknown clip.');
    if (!['meeting', 'aftermath', 'review', 'clubday', 'monday'].includes(this.phase)) throw new RoomError('not_allowed', 'Clips are for meetings and reviews.');
    if (this.tv) throw new RoomError('not_allowed', 'A clip is already playing.');
    if (WALKABLE.includes(this.phase) && member.at !== 'tv') throw new RoomError('not_allowed', 'Clips are played from the TV. Walk over to it.');
    const run = 100_000 + ++this.tvSeq;
    let title: string;
    let frames: MatchFrame[];
    let match: MatchStatic;
    let cues: Array<{ tick: number; who: number; text: string; good: boolean }> = [];
    const noted = /^mark:([12]):(\d+)$/.exec(clipId);
    const incident = /^incident:([12]):(\d+)$/.exec(clipId);
    if (noted) {
      // A moment recruitment wrote down during the match.
      const r = this.records[Number(noted[1]) - 1];
      const m = r?.marks?.[Number(noted[2])];
      if (!r || !m) throw new RoomError('bad_request', 'Unknown clip.');
      if (r.engine !== ENGINE_VERSION) throw new RoomError('not_allowed', 'That match was played under an older version of the match engine. It can no longer be replayed.');
      const def = this.defOf(r);
      frames = replayFrames(def, r.instructions, Math.max(1, m.tick - 160), m.tick + 60, run);
      cues = r.incidents.filter((x) => x.duel && x.tick >= m.tick - 160 && x.tick <= m.tick + 60).map((x) => ({ tick: x.tick, ...x.duel! }));
      match = toStatic(def);
      title = `${m.clock}: noted by ${m.by}`;
    } else if (incident) {
      // A moment from one of this week's matches: play the match back around it. Anyone may show it.
      const r = this.records[Number(incident[1]) - 1];
      const inc = r?.incidents[Number(incident[2])];
      if (!r || !inc) throw new RoomError('bad_request', 'Unknown clip.');
      if (r.engine !== ENGINE_VERSION) {
        throw new RoomError('not_allowed', 'That match was played under an older version of the match engine. Its numbers are kept, but it can no longer be replayed.');
      }
      const def = this.defOf(r);
      // A goal needs a longer run-up than a duel: how the scorer got there is the argument.
      const lead = inc.rank >= 5 ? 180 : 100;
      frames = replayFrames(def, r.instructions, Math.max(1, inc.tick - lead), inc.tick + 100, run);
      // Everything the pitch said during those seconds, said again at the same moments.
      cues = r.incidents.filter((x) => x.duel && x.tick >= inc.tick - lead && x.tick <= inc.tick + 100).map((x) => ({ tick: x.tick, ...x.duel! }));
      match = toStatic(def);
      title = `${inc.clock}: ${inc.text}`;
    } else {
      const clip = this.world.insights.clips.find((c) => c.id === clipId);
      if (!clip) throw new RoomError('bad_request', 'Unknown clip.');
      const card = this.world.evidence.find((c) => c.clipId === clipId);
      const onTable = card && this.shared.some((x) => x.evidenceId === card.id);
      if (!card || (!member.roles.includes(card.role) && !onTable)) {
        throw new RoomError('not_allowed', 'Only the analyst can play that clip until it is on the table.');
      }
      frames = clip.frames.map((f) => ({ ...f, run, phase: 'live' as const }));
      match = clip.match ?? this.world.insights.clipStatic;
      title = clip.title;
    }
    if (!frames.length) throw new RoomError('bad_request', 'That clip is empty.');
    this.tv = { title, byId: member.id, startedAtMs: nowMs, sent: 0, run, frames, match, cues };
    if (!this.clipsShown.includes(title)) this.clipsShown.push(title);
    this.addLog('room', `${member.name} played a clip for the board: ${title}`);
    this.listener?.matchChanged(match, frames[0]!);
    this.listener?.roomChanged();
  }

  /** From the first match's review to the club day before the second. */
  private nextDay(member: Member, nowMs: number): void {
    if (this.phase === 'clubday' || this.phase === 'monday') return; // a second click is harmless
    if (this.phase === 'review' && this.fixture === 2) return this.enterMonday(member);
    if (this.phase !== 'review' || this.fixture !== 1) throw new RoomError('not_allowed', 'The next club day comes after the first match.');
    const sc = this.sc;
    const r = this.records[0]!;
    this.tv = null;
    this.ballot = null;
    this.shared = [];
    this.prefs = {};
    this.phase = 'clubday';
    this.seatEveryone();
    // Sold the captain, signed nobody, and the club the board wanted would have sold: that deal can still be done before Saturday.
    const c = this.club;
    if (c.bid === 'accepted' && c.leadWillBeAvailable && c.lead !== 'signed' && !c.roster.includes(sc.firm.player.id)) c.lead = 'available';
    this.club.dayMs = 0;
    this.club.dayClosesAtMs = sc.fixtureTwo.daySec * 1000;
    this.lastMeetingMs = nowMs;

    // Tuesday's legs: older players who ran the most carry it into Saturday.
    const outfield = r.distances.slice(1);
    const avg = outfield.reduce((a, b) => a + b, 0) / Math.max(1, outfield.length) || 1;
    this.freshness = {};
    r.xi.forEach((id, slot) => {
      if (slot === 0) return;
      const tired = legCost(playerById(sc, id).age ?? 26, (r.distances[slot] ?? avg) / avg);
      if (tired > 0.005) this.freshness[id] = Math.round((1 - tired) * 1000) / 1000;
    });

    const slot = sc.xi.indexOf(sc.captainId);
    const duels = (id: string) => {
      const i = r.xi.indexOf(id);
      const h = r.stats.headers[i] ?? { won: 0, lost: 0 };
      const race = r.stats.races[i] ?? { passes: 0, lost: 0 };
      return { name: playerById(sc, id).name, headersWon: h.won, headersLost: h.lost, racesFaced: race.passes, racesLost: race.lost };
    };
    const top = this.topIncidents(r)[0];
    const promise = this.promiseView();
    this.dayEvidence = buildDayEvidence(sc, this.world.insights, {
      cashK: this.club.cashK,
      wageRoomK: sc.club.wageBudgetK - wageBill(this.club, sc),
      starter: duels(r.xi[slot]!),
      kid: { ...duels(sc.successorId), played: r.xi.includes(sc.successorId) },
      result: `${sc.club.shortName} ${r.score.home}–${r.score.away} ${sc.opponent.shortName}`,
      behindTried: r.stats.away.throughAttempts,
      behindReached: r.stats.away.throughCompleted,
      incident: top ? { clipId: `incident:1:${r.incidents.indexOf(top)}`, clock: top.clock, text: top.text } : null,
      promiseTerms: promise ? `${promise.terms} ${promise.detail}` : null,
      captainAtClub: this.club.roster.includes(sc.captainId),
      leadOpen: this.club.lead === 'available',
    });
    this.clipsShown = [];
    this.addLog('room', `${member.name} moved the board on to Thursday. The team sheet for ${sc.fixtureTwo.opponent.name} is due in ${Math.round(sc.fixtureTwo.daySec / 60)} minutes.`);
    this.listener?.matchChanged(this.matchStatic(), this.frame());
    this.listener?.roomChanged();
    this.listener?.dirty();
  }

  private kickOff(member: Member, nowMs: number): void {
    if (this.phase !== 'matchday') throw new RoomError('not_allowed', 'The match comes after the meeting.');
    if (!kickOff(this.match)) return; // already under way: a repeat is harmless
    this.lastAdvanceMs = nowMs;
    this.carryMs = 0;
    this.addLog('match', `${member.name} started the match.`);
    this.emitFrame();
    this.listener?.roomChanged();
    this.listener?.dirty();
  }

  /** After Saturday: a loan offer for the academy centre-back, and his own view of it. */
  private enterMonday(member: Member): void {
    const sc = this.sc;
    const kid = playerById(sc, sc.promise.playerId);
    const r = this.records[1]!;
    const i = r.xi.indexOf(kid.id);
    const h = r.stats.headers[i] ?? { won: 0, lost: 0 };
    const race = r.stats.races[i] ?? { passes: 0, lost: 0 };
    const promise = this.promiseView();
    const d = this.decisions.find((x) => x.actionId === 'promise.make' && x.passed && !x.voided);
    const mine = r.incidents.filter((inc) => inc.text.includes(kid.name)).sort((a, b) => b.rank - a.rank)[0];
    this.tv = null;
    this.ballot = null;
    this.shared = [];
    this.phase = 'monday';
    this.seatEveryone();
    this.club.loan = 'offered';
    this.mondayEvidence = buildMondayEvidence(sc, {
      promise: this.club.promise === 'kept' ? 'kept' : this.club.promise === 'broken' ? 'broken' : 'none',
      promiseMade: d && promise ? `The board promised him this match by ${d.votes.filter((v) => v.choice === 'yes').length}–${d.votes.filter((v) => v.choice === 'no').length}, proposed by ${d.proposer}.` : '',
      playedSaturday: i >= 0,
      duels: `contested ${h.won + h.lost} header${h.won + h.lost === 1 ? '' : 's'} and won ${h.won}; ${behindLine(race)}`,
      centreBacksLeft: sc.centreBacks.filter((id) => this.club.roster.includes(id) && id !== kid.id).length,
      cashK: this.club.cashK,
      incident: mine && r.engine === ENGINE_VERSION ? { clipId: `incident:2:${r.incidents.indexOf(mine)}`, clock: mine.clock, text: mine.text } : null,
      loanFeeK: this.loanFeeK(),
      notes: (r.marks ?? []).map((m) => m.clock),
    });
    this.clipsShown = [];
    this.addLog('room', `${member.name} moved the board on to Monday. ${sc.loan.from} want ${kid.name} on loan.`);
    this.listener?.roomChanged();
    this.listener?.dirty();
  }

  /** The loan is settled either way; record how it left him and close the week. */
  /** What the loan is worth: their scout came on Saturday, and pays less for a player he did not see. */
  private loanFeeK(): number {
    const sc = this.sc;
    const saw = this.records[1]?.xi.includes(sc.promise.playerId) ?? false;
    return saw ? sc.loan.feeK : (sc.loan.unseenFeeK ?? Math.round(sc.loan.feeK * 0.4));
  }

  private finishWeek(loaned: boolean): void {
    const sc = this.sc;
    const kid = playerById(sc, sc.promise.playerId);
    const c = this.club;
    c.loan = loaned ? 'accepted' : 'declined';
    if (loaned) {
      c.roster = c.roster.filter((id) => id !== kid.id);
      c.cashK += this.loanFeeK();
      c.ledger.push({ label: `${kid.name} loaned to ${sc.loan.from}`, amountK: this.loanFeeK() });
    }
    const from = sc.loan.from;
    if (c.promise === 'broken') {
      c.playerStanding = loaned ? 'away-strained' : 'unsettled';
      c.playerLastWord = loaned
        ? `${kid.name} left for ${from} the same afternoon. He shook hands and did not look back.`
        : `${kid.name} stays. He will see out the season, and has told his agent not to open talks on a new contract.`;
    } else if (c.promise === 'kept') {
      c.playerStanding = loaned ? 'away' : 'committed';
      c.playerLastWord = loaned
        ? `${kid.name} went to ${from} as asked. After starting on Saturday, he wanted to know what he had done wrong.`
        : `${kid.name} stays, and has asked for extra sessions with the defence coach.`;
    } else {
      c.playerStanding = loaned ? 'away' : 'settled';
      c.playerLastWord = loaned
        ? `${kid.name} went to ${from} to play. He thanked the board for telling him straight.`
        : `${kid.name} stays as cover. He still does not know where he stands.`;
    }
    this.supporters(loaned ? 'loaned' : 'stayed');
    this.phase = 'done';
    this.addLog('room', c.playerLastWord);
    this.addLog('room', 'The week is over and saved.');
  }

  /** Watch the same passage again with the same eleven. The club's decisions stand. */
  private replay(member: Member): void {
    if (this.phase !== 'review' && this.phase !== 'matchday') throw new RoomError('not_allowed', 'There is no match to replay yet.');
    this.tv = null;
    this.startPassage();
    this.addLog('match', `${member.name} set the passage up again.`);
    this.listener?.roomChanged();
    this.listener?.dirty();
  }

  /** Point at a spot on the pitch. Routine, individual, and never stored. */
  private ping(member: Member, x: number, y: number, nowMs: number): void {
    if (!Number.isFinite(x) || !Number.isFinite(y)) throw new RoomError('bad_request', 'Bad pitch position.');
    if (nowMs - member.lastPingMs < PING_MIN_INTERVAL_MS) return; // too fast: drop quietly
    member.lastPingMs = nowMs;
    const clampTo = (v: number, max: number) => Math.round(Math.min(max, Math.max(0, v)) * 10) / 10;
    this.listener?.ping({ memberId: member.id, seat: member.seat, x: clampTo(x, PITCH_LENGTH), y: clampTo(y, PITCH_WIDTH) });
  }

  // ---------------------------------------------------------------- voting

  /** The exact wording of a decision, as the ballot will show it. */
  private wording(actionId: ActionId): { label: string; terms: string } | null {
    const sc = this.sc;
    if (Object.hasOwn(ACTIONS, actionId)) {
      const a = ACTIONS[actionId as TacticId];
      return { label: a.label, terms: a.terms };
    }
    const cap = playerById(sc, sc.captainId);
    const bill = wageBill(this.club, sc);
    switch (actionId) {
      case 'bid.accept':
        return {
          label: `Sell ${cap.name} to ${sc.bid.from}`,
          terms: `Fee ${money(sc.bid.feeK)}, paid now. He leaves today and ${playerById(sc, sc.viceCaptainId).name} takes the armband. Funds become ${money(this.club.cashK + sc.bid.feeK)}; the wage bill falls to ${money(bill - (cap.wageK ?? 0))} a week. This cannot be undone.`,
        };
      case 'firm.sign':
        return {
          label: `Sign ${sc.firm.player.name} from ${sc.firm.from}`,
          terms: `Fee ${money(sc.firm.feeK)}, wages ${money(sc.firm.wageK)} a week. ${sc.firm.clause} Funds become ${money(this.club.cashK - sc.firm.feeK)}; the wage bill becomes ${money(bill + sc.firm.wageK)} of ${money(sc.club.wageBudgetK)}.`,
        };
      case 'lead.sign':
        return {
          label: `Sign ${sc.lead.player.name} from ${sc.lead.from}`,
          terms: `Fee ${money(sc.lead.feeK)}, wages ${money(sc.lead.wageK)} a week. Funds become ${money(this.club.cashK - sc.lead.feeK)}; the wage bill becomes ${money(bill + sc.lead.wageK)} of ${money(sc.club.wageBudgetK)}.`,
        };
      case 'promise.make': {
        const kid = playerById(sc, sc.promise.playerId);
        return {
          label: `Promise ${kid.name} a start`,
          terms: `${kid.name} starts Saturday's match against ${sc.fixtureTwo.opponent.name} at centre-back, whatever else is decided. Not tonight's. The promise goes in the minutes.`,
        };
      }
      case 'day.close': {
        const promise = this.promiseView();
        const keeps = this.xi.includes(sc.promise.playerId);
        return {
          label: 'Hand in the team sheet',
          terms: `The eleven as it stands plays ${sc.fixtureTwo.opponent.name}.${promise ? ` ${promise.terms} ${promise.detail} He is ${keeps ? 'in this eleven: the promise is kept' : 'NOT in this eleven: handing it in breaks the promise'}.` : ''}`,
        };
      }
      case 'loan.accept': {
        const kid = playerById(sc, sc.promise.playerId);
        return {
          label: `Loan ${kid.name} to ${sc.loan.from}`,
          terms: `${kid.name} joins ${sc.loan.from} until ${sc.loan.until}. They pay ${money(this.loanFeeK())} and all of his wages. Funds become ${money(this.club.cashK + this.loanFeeK())}. This ends the week.`,
        };
      }
      case 'week.close':
        return {
          label: `Turn ${sc.loan.from} down`,
          terms: `${playerById(sc, sc.promise.playerId).name} stays at the club. This ends the week.`,
        };
      case 'meeting.close':
        return this.phase === 'aftermath'
          ? { label: 'End the meeting and go to the match', terms: 'Any offer still open is left behind. The eleven is set from the decisions made so far.' }
          : {
              label: 'Call the deadline now',
              terms: `Stop the clock. ${sc.bid.from}'s offer and the ${sc.firm.player.name} deal lapse unless already accepted. ${sc.lead.from} then give their answer on ${sc.lead.player.name}.`,
            };
      default:
        break;
    }
    if (actionId.startsWith('train:')) {
      const t = TRAINING[actionId.slice(6) as TrainingId];
      return t ? { label: t.label, terms: t.terms } : null;
    }
    const swap = this.parseSwap(actionId);
    if (swap) {
      const inP = playerById(sc, swap.inId);
      const outP = playerById(sc, swap.outId);
      const promise = this.promiseView();
      const after = this.xi.map((id) => (id === swap.outId ? swap.inId : id));
      const parts = [`${inP.name} starts at centre-back against ${sc.fixtureTwo.opponent.name}; ${outP.name} is on the bench.`];
      parts.push(`Physio: ${this.physioLine(swap.inId)} ${this.physioLine(swap.outId)}`);
      if (swap.outId === sc.captainId) parts.push(`${playerById(sc, sc.viceCaptainId).name} takes the armband.`);
      if (promise) parts.push(`${promise.terms} ${promise.detail} This selection ${after.includes(sc.promise.playerId) ? 'keeps' : 'does not keep'} that promise.`);
      return { label: `Start ${inP.name} instead of ${outP.name}`, terms: parts.join(' ') };
    }
    return null;
  }

  /** select:<in>:<out>, when both are real centre-backs at the club. */
  private parseSwap(actionId: string): { inId: string; outId: string } | null {
    const m = /^select:([a-z]+):([a-z]+)$/.exec(actionId);
    if (!m) return null;
    const cbs = this.sc.centreBacks.filter((id) => this.club.roster.includes(id));
    return cbs.includes(m[1]!) && cbs.includes(m[2]!) ? { inId: m[1]!, outId: m[2]! } : null;
  }

  private benchIds(): string[] {
    return this.sc.centreBacks.filter((id) => this.club.roster.includes(id) && !this.xi.includes(id));
  }

  /** The one live decision each match offers: Tuesday is about getting out, Saturday about our shape. */
  private matchPlans(): TacticId[] {
    return this.fixture === 1 ? ['build.short', 'build.long'] : ['line.push', 'line.drop'];
  }

  private inForce(id: TacticId): boolean {
    const ins = ACTIONS[id].instruction;
    return ins.type === 'lineHeight' ? this.match.teamLine.home === ins.value : this.match.teamBuildup.home === ins.value;
  }

  private planView(decidedBy: ActiveInstructionView['decidedBy']): ActiveInstructionView {
    return {
      lineHeight: this.match.teamLine.home,
      buildup: this.match.teamBuildup.home,
      title: this.fixture === 1 ? 'Getting out from the back' : 'Our shape',
      options: this.matchPlans().map((id) => ({ label: ACTIONS[id].label, terms: ACTIONS[id].terms, active: this.inForce(id) })),
      decidedBy,
    };
  }

  /** Decisions that belong to the current phase. */
  private actionsNow(): ActionId[] {
    if (this.phase === 'meeting') return ['bid.accept', 'firm.sign', 'promise.make', 'meeting.close'];
    if (this.phase === 'aftermath') return ['lead.sign', 'promise.make'];
    if (this.phase === 'matchday') return this.matchPlans().filter((id) => !this.inForce(id));
    if (this.phase === 'clubday') {
      const starters = this.sc.centreBacks.filter((id) => this.xi.includes(id));
      const swaps = this.benchIds().flatMap((inId) => starters.map((outId): ActionId => `select:${inId}:${outId}`));
      const business: ActionId[] = this.club.lead === 'available' ? ['lead.sign'] : [];
      return [...business, ...swaps, 'train:recovery', 'train:restDefence', 'train:buildup'];
    }
    if (this.phase === 'monday') return ['loan.accept', 'week.close'];
    return [];
  }

  /** Why this cannot be proposed right now, or '' if it can. */
  private whyNot(actionId: ActionId): string {
    if (!this.actionsNow().includes(actionId)) return 'Not something the board can decide at this point.';
    if (Object.hasOwn(ACTIONS, actionId)) {
      if (this.match.phase !== 'live') return this.match.phase === 'pre' ? 'Tactical votes open at kick-off.' : 'The passage has ended.';
      return '';
    }
    if (actionId === 'loan.accept' || actionId === 'week.close') return '';
    if (this.phase === 'clubday') {
      const waiting = this.prefsPending();
      if (waiting.length) {
        const sec = Math.ceil((PREFERENCE_WAIT_MS - this.club.dayMs) / 1000);
        return `Own views first: waiting for ${waiting.map((m) => m.name).join(' and ')}, for ${sec} more seconds at most.`;
      }
    }
    if (actionId === 'day.close') return '';
    if (actionId.startsWith('train:')) return this.club.training === actionId.slice(6) ? 'That is already this week\'s focus.' : '';
    if (actionId.startsWith('select:')) return '';
    return blocker(this.club, this.sc, actionId);
  }

  private propose(member: Member, actionId: ActionId, nowMs: number): void {
    const wording = typeof actionId === 'string' ? this.wording(actionId) : null;
    if (!wording) throw new RoomError('bad_request', 'Unknown proposal.');
    const why = this.whyNot(actionId);
    if (why) throw new RoomError('not_allowed', why);
    if (WALKABLE.includes(this.phase) && member.at !== 'table' && member.at !== 'tv') {
      throw new RoomError('not_allowed', 'Proposals are made at the meeting table or in front of the TV. Walk over, and ring the bell if the others are elsewhere.');
    }
    if (this.ballot) throw new RoomError('not_allowed', 'Another vote is already open.');
    const eligible = this.members.filter((m) => m.connected).map((m) => m.id);
    if (!eligible.includes(member.id)) eligible.push(member.id);
    if (eligible.length < MIN_VOTERS) {
      throw new RoomError('not_allowed', 'A vote needs at least two board members online.');
    }
    this.ballot = openBallot({
      id: `${this.code}-${this.run}-${++this.ballotSeq}`,
      actionId,
      label: wording.label,
      terms: wording.terms,
      proposerId: member.id,
      eligible,
      nowMs,
      durationMs: this.phase === 'matchday' ? BALLOT_DURATION_MS : MEETING_BALLOT_DURATION_MS,
      clockSec: this.clockSec(),
      sway: sway(actionId),
    });
    this.addLog('vote', `${member.name} proposed: ${wording.label}.`);
    this.settleBallot(nowMs);
    this.listener?.roomChanged();
  }

  private vote(member: Member, ballotId: string, choice: VoteChoice): void {
    if (choice !== 'yes' && choice !== 'no') throw new RoomError('bad_request', 'Vote yes or no.');
    const b = this.ballot;
    if (!b || b.id !== ballotId) {
      // A late or repeated vote for a ballot that has already been settled.
      if (this.lastBallot?.id === ballotId && this.lastBallot.votes[member.id] === choice) return;
      throw new RoomError('not_allowed', 'That vote has already closed.');
    }
    const result = castVote(b, member.id, choice);
    if (result === 'duplicate') return;
    if (result === 'not_eligible') throw new RoomError('not_allowed', 'This vote opened before you were in the room.');
    if (result === 'already_voted') throw new RoomError('not_allowed', 'Your vote is already recorded.');
    if (result === 'closed') throw new RoomError('not_allowed', 'That vote has already closed.');
    this.settleBallot(this.lastActiveMs);
    this.listener?.roomChanged();
  }

  /** If the open ballot has been decided, act on it exactly once and file it. */
  private settleBallot(nowMs: number): void {
    const b = this.ballot;
    if (!b || b.status === 'open') return;
    this.ballot = null;
    this.lastBallot = b;
    const { yes, no } = tally(b);
    const nameOf = (id: string) => this.members.find((m) => m.id === id)?.name ?? 'Unknown';
    const stage: Stage =
      this.phase === 'clubday' ? 'day' : this.phase === 'monday' ? 'monday' : this.phase === 'matchday' ? (this.fixture === 1 ? 'match1' : 'match2') : 'meeting';
    const decision: Decision = {
      stage,
      actionId: b.actionId,
      label: b.label,
      passed: b.status === 'passed',
      voided: false,
      proposer: nameOf(b.proposerId),
      votes: Object.entries(b.votes).map(([id, choice]) => ({ name: nameOf(id), choice })),
      when: this.stamp(),
    };

    if (b.status !== 'passed') {
      const why = b.reason === 'expired' ? 'Vote expired' : `Not approved ${yes}–${no}`;
      this.addLog('vote', `${why}: ${b.label}. Nothing changes.`);
    } else if (Object.hasOwn(ACTIONS, b.actionId)) {
      const action = ACTIONS[b.actionId as TacticId];
      const tick = this.match.tick;
      if (applyInstruction(this.def, this.match, { id: b.id, ...action.instruction })) {
        this.record?.instructions.push({ tick, instruction: { id: b.id, ...action.instruction } });
        this.instruction = this.planView({ ballotId: b.id, label: b.label, proposerName: decision.proposer, yes, no, clockSec: this.clockSec() });
        this.addLog('tactic', `Approved ${yes}–${no}: ${b.label}. Instruction sent to the players.`);
      }
    } else if (b.actionId === 'loan.accept' || b.actionId === 'week.close') {
      this.addLog('tactic', `Approved ${yes}–${no}: ${b.label}.`);
      this.finishWeek(b.actionId === 'loan.accept');
    } else if (b.actionId === 'day.close') {
      this.addLog('tactic', `Approved ${yes}–${no}: ${b.label}.`);
      this.club.dayClosesAtMs = this.club.dayMs;
    } else if (b.actionId.startsWith('train:')) {
      this.club.training = b.actionId.slice(6) as TrainingId;
      this.addLog('tactic', `Approved ${yes}–${no}: ${b.label}.`);
    } else if (b.actionId.startsWith('select:')) {
      const swap = this.parseSwap(b.actionId);
      if (swap && this.xi.includes(swap.outId) && !this.xi.includes(swap.inId)) {
        this.xi = this.xi.map((id) => (id === swap.outId ? swap.inId : id));
        this.captainId = this.xi.includes(this.sc.captainId) ? this.sc.captainId : this.sc.viceCaptainId;
        delete this.xiNotes[swap.outId];
        this.xiNotes[swap.inId] = `Picked ahead of ${playerById(this.sc, swap.outId).name} by a ${yes}–${no} vote, proposed by ${decision.proposer}.`;
        this.addLog('tactic', `Approved ${yes}–${no}: ${b.label}.`);
      } else {
        decision.voided = true;
        this.addLog('vote', `Approved ${yes}–${no}, but the eleven had already changed: ${b.label}.`);
      }
    } else {
      // Check again at the moment of commitment: the offer may have lapsed while the board voted.
      const result = commit(this.club, this.sc, b.actionId);
      if (result.ok) {
        this.addLog('tactic', `Approved ${yes}–${no}: ${b.label}.`);
        if (b.actionId === 'bid.accept') {
          const cap = playerById(this.sc, this.sc.captainId);
          this.addLog('room', `${cap.name}, on his way out: "Eleven years. Tell the lads I will be in the away end on Saturday."`);
          this.supporters('sold');
        } else if (b.actionId === 'firm.sign') this.supporters('firm');
        else if (b.actionId === 'lead.sign') this.supporters('lead');
        this.afterClubEvents(settleClock(this.club), nowMs);
      } else {
        decision.voided = true;
        b.reason = 'expired';
        this.addLog('vote', `Approved ${yes}–${no}, but it could not be done: ${b.label}. ${result.reason}`);
      }
    }
    if (stage === 'day' && decision.passed && (b.actionId.startsWith('select:') || b.actionId.startsWith('train:') || b.actionId === 'day.close')) {
      // Keep what was in front of the board, so the review can say what informed the vote without guessing what caused it.
      const all = [...this.dayEvidence, ...this.world.evidence];
      decision.seen = {
        table: this.shared.flatMap((s) => {
          const card = all.find((c) => c.id === s.evidenceId);
          return card ? [`${card.title} (${ROLES[card.role].title.toLowerCase()}, from ${nameOf(s.byId)})`] : [];
        }),
        clips: [...this.clipsShown],
      };
    }
    if (decision.passed || !Object.hasOwn(ACTIONS, b.actionId)) this.decisions.push(decision);
    this.listener?.dirty();
  }

  // ----------------------------------------------------------------- clock

  private afterClubEvents(events: ClubEvent[], nowMs: number): void {
    const sc = this.sc;
    for (const e of events) {
      if (e === 'deadline') {
        this.phase = 'aftermath';
        const cap = playerById(sc, sc.captainId);
        this.addLog(
          'room',
          this.club.bid === 'accepted'
            ? `The deadline has passed. ${cap.name} is a ${sc.bid.from} player.`
            : `The deadline has passed. ${sc.bid.from} withdrew their offer; ${cap.name} stays.`,
        );
        if (this.club.firm === 'expired') this.addLog('room', `${sc.firm.player.name} signed for another club.`);
      } else if (e === 'leadNews') {
        this.addLog(
          'room',
          this.club.lead === 'available'
            ? `${sc.lead.from} will sell ${sc.lead.player.name} for ${money(sc.lead.feeK)}. The board has until the end of the meeting.`
            : `${sc.lead.from} have decided to keep ${sc.lead.player.name}.`,
        );
      } else if (e === 'closed') {
        if (this.club.bid === 'accepted' && this.club.firm !== 'signed' && this.club.lead !== 'signed') this.supporters('nobody');
        this.enterMatchday();
      }
    }
    // A vote on something that is no longer on offer cannot go through.
    if (this.ballot && this.ballot.status === 'open' && this.whyNot(this.ballot.actionId)) {
      this.ballot.status = 'failed';
      this.ballot.reason = 'expired';
      this.settleBallot(nowMs);
    }
    if (events.length) {
      this.listener?.roomChanged();
      this.listener?.dirty();
    }
  }

  /** Build the eleven from the transfer decisions and set the first match up. */
  private enterMatchday(): void {
    const next = lineup(this.club, this.sc);
    this.xi = next.xi;
    this.captainId = next.captainId;
    this.xiNotes = next.notes;
    this.fixture = 1;
    this.tv = null;
    this.startPassage();
    const changes = Object.entries(next.notes).map(([id, note]) => `${playerById(this.sc, id).name}: ${note}`);
    this.addLog('match', changes.length ? `The eleven is set. ${changes.join(' ')}` : 'The eleven is unchanged.');
  }

  /** Hand in the team sheet: settle the promise, apply the week's training and legs, and set Saturday up. */
  private enterFixtureTwo(): void {
    const sc = this.sc;
    const kid = playerById(sc, sc.promise.playerId);
    if (this.club.promise === 'made') {
      const kept = this.xi.includes(kid.id);
      this.club.promise = kept ? 'kept' : 'broken';
      this.club.promiseResponse = kept
        ? `${kid.name} was told he starts. He thanked the board and asked who he is marking.`
        : `${kid.name} was left out after being promised this match. He said nothing in front of the group, then asked the academy coach whether he should believe the next thing he is told.`;
      this.addLog('room', `Promise ${kept ? 'kept' : 'broken'}. ${this.club.promiseResponse}`);
      this.supporters(kept ? 'kept' : 'broken');
    }
    const all = [...this.dayEvidence, ...this.world.evidence];
    const seen = {
      table: this.shared.flatMap((x) => {
        const card = all.find((c) => c.id === x.evidenceId);
        return card ? [`${card.title} (${ROLES[card.role].title.toLowerCase()}, from ${this.members.find((m) => m.id === x.byId)?.name ?? 'someone'})`] : [];
      }),
      clips: [...this.clipsShown],
    };
    this.fixture = 2;
    this.tv = null;
    this.shared = [];
    if (this.club.lead === 'available') this.club.lead = 'expired'; // the team sheet is in: that deal is gone
    this.startPassage();
    this.records[1]!.seen = seen;
    const t = this.club.training;
    this.addLog('match', `The team sheet is in. ${t ? `Training focus: ${TRAINING[t].label.toLowerCase()}.` : 'No training focus was chosen.'}`);
  }

  /** Saturday's legs after this week's training. */
  private legs(): Record<string, number> {
    if (this.fixture !== 2) return {};
    const ease = this.club.training === 'recovery' ? 1 - LEGS.recoveryShare : 1;
    return Object.fromEntries(Object.entries(this.freshness).map(([id, f]) => [id, Math.round((1 - (1 - f) * ease) * 1000) / 1000]));
  }

  private startPassage(): void {
    const freshness = this.legs();
    const training = this.fixture === 2 ? this.club.training : null;
    this.def = passageFor(this.sc, this.fixture, this.xi, this.captainId, { freshness, training });
    this.match = createMatch(this.def);
    this.records[this.fixture - 1] = {
      fixture: this.fixture,
      xi: [...this.xi],
      captainId: this.captainId,
      freshness,
      training,
      instructions: [],
      incidents: [],
      stats: emptyStats(),
      score: { ...this.match.score },
      distances: [],
      finished: false,
      engine: ENGINE_VERSION,
      seed: this.def.seed,
      spellSec: this.def.durationSec,
      clockRate: this.def.clockRate ?? 1,
      startClockSec: this.def.startClockSec,
    };
    this.run++;
    this.speed = 1;
    this.lastBeatTick = -9999;
    this.lastShot = null;
    this.takeOn = {};
    this.ballot = null;
    this.instruction = this.planView(null);
    this.lastAdvanceMs = null;
    this.carryMs = 0;
    this.phase = 'matchday';
    this.listener?.matchChanged(this.matchStatic(), this.frame());
  }

  /** During a match: whose notebook it is and what is in it. */
  private notebook(me: Member | undefined): RoomView['notebook'] {
    if (this.phase !== 'matchday' || !this.record) return null;
    const keeper = this.members.find((m) => m.roles.includes('recruitment'));
    const marks = this.record.marks ?? [];
    return { yours: !!me && me === keeper, keeper: keeper?.name ?? '', left: Room.NOTES - marks.length, notes: marks.map((m) => m.clock) };
  }

  /** What the physio says about one player, in football terms. */
  private physioLine(id: string): string {
    const p = playerById(this.sc, id);
    const played = this.records[0]?.xi.includes(id) ?? false;
    const fresh = this.freshness[id] ?? 1;
    const pct = Math.round((1 - fresh) * 100);
    const recovering = this.club.training === 'recovery' && pct >= 2 ? ' With a recovery week most of that comes back.' : '';
    if (!played) return `${p.name}: fresh, did not play on Tuesday.`;
    if (pct >= 4) return `${p.name} (${p.age}): fit to start, but about ${pct}% short of his usual pace after Tuesday. He will feel it most when he has to turn and chase.${recovering}`;
    if (pct >= 1) return `${p.name}: played on Tuesday; about ${pct}% off his pace, like everyone who did.`;
    return `${p.name}: played on Tuesday, no concerns.`;
  }

  private physio(): string[] {
    if (!this.records[0]?.finished || this.phase === 'review' && this.fixture === 1) return [];
    const sc = this.sc;
    const cbs = sc.centreBacks.filter((id) => this.club.roster.includes(id));
    const others = Object.entries(this.freshness)
      .filter(([id, f]) => !cbs.includes(id) && f <= 0.97)
      .map(([id]) => id);
    const general = `Everyone who played on Tuesday has it in their legs: about ${Math.round(LEGS.base * 100)}% off their pace, more for the older players below. A recovery week gives back about three-quarters of it; any other week gives back none.`;
    const where = 'Where it shows: pushed up, a centre-back has to turn and chase the ball played behind him; in a block he mostly has to head it away.';
    return [general, ...[...cbs, ...others].map((id) => this.physioLine(id)), where];
  }

  private promiseView(): { terms: string; status: 'due' | 'kept' | 'broken'; detail: string } | null {
    if (this.club.promise === 'none') return null;
    const sc = this.sc;
    const d = this.decisions.find((x) => x.actionId === 'promise.make' && x.passed && !x.voided);
    const made = d ? `Approved ${d.votes.filter((v) => v.choice === 'yes').length}–${d.votes.filter((v) => v.choice === 'no').length} on Tuesday, proposed by ${d.proposer}.` : '';
    return {
      terms: `The board promised ${playerById(sc, sc.promise.playerId).name} a start against ${sc.fixtureTwo.opponent.name}.`,
      status: this.club.promise === 'made' ? 'due' : this.club.promise === 'kept' ? 'kept' : 'broken',
      detail: this.club.promise === 'made' ? made : this.club.promiseResponse,
    };
  }

  /** The moments of a match most worth showing, best first. */
  private topIncidents(r: FixtureRecord): Incident[] {
    const best = [...r.incidents].sort((a, b) => b.rank - a.rank || a.tick - b.tick);
    // The goals (a match now has a few), then the duels most worth arguing about: six in all.
    const goals = best.filter((i) => i.rank >= 5).slice(0, 3);
    const rest = best.filter((i) => i.rank < 5);
    const top = [...goals, ...rest.slice(0, 6 - goals.length)];
    // Tuesday's vote was about their press: make sure one such moment can be watched again.
    const press = rest.find((i) => i.press);
    if (r.fixture === 1 && press && !top.includes(press)) top[top.length - 1] = press;
    return top;
  }

  /** Advance to wall-clock `nowMs`: meeting clock, clips, ballots and the simulation. */
  advance(nowMs: number): void {
    if (this.ballot && expireBallot(this.ballot, nowMs)) {
      this.settleBallot(nowMs);
      this.listener?.roomChanged();
    }
    this.advanceMeeting(nowMs);
    this.advanceWalking(nowMs);
    this.advanceUsage(nowMs);
    this.advanceClip(nowMs);
    this.advanceMatch(nowMs);
  }

  /** Count the time each member spends with nothing to do but wait for someone else. */
  private advanceUsage(nowMs: number): void {
    const dt = Math.min(1000, Math.max(0, nowMs - (this.lastUsageMs ?? nowMs)));
    this.lastUsageMs = nowMs;
    if (!dt || !WALKABLE.includes(this.phase)) return;
    const pending = this.prefsPending();
    for (const m of this.members) {
      if (!m.connected) continue;
      const votedAndWaiting = !!this.ballot && this.ballot.status === 'open' && m.id in this.ballot.votes;
      const lodgedAndWaiting = pending.length > 0 && !pending.includes(m);
      if (votedAndWaiting || lodgedAndWaiting) (this.usage[m.id] ??= { waitMs: 0, looks: [] }).waitMs += dt;
    }
  }

  private advanceMeeting(nowMs: number): void {
    const meeting = this.phase === 'meeting' || this.phase === 'aftermath';
    const day = this.phase === 'clubday';
    // The clock only runs while someone is in the room, so nobody loses the bid by closing a laptop.
    if ((!meeting && !day) || this.connectedCount() === 0) {
      this.lastMeetingMs = null;
      return;
    }
    if (this.lastMeetingMs === null) {
      this.lastMeetingMs = nowMs;
      return;
    }
    const dt = Math.max(0, nowMs - this.lastMeetingMs);
    this.lastMeetingMs = nowMs;
    let ms: number;
    if (meeting) {
      this.afterClubEvents(advanceClock(this.club, dt), nowMs);
      ms = this.club.meetingMs;
    } else {
      this.club.dayMs += dt;
      ms = this.club.dayMs;
      if (this.club.dayMs >= this.club.dayClosesAtMs) {
        if (this.ballot) {
          this.ballot.status = 'failed';
          this.ballot.reason = 'expired';
          this.settleBallot(nowMs);
        }
        this.enterFixtureTwo();
        this.listener?.roomChanged();
        this.listener?.dirty();
        return;
      }
    }
    const second = Math.floor(ms / 1000);
    if (second !== this.lastClockSecond) {
      this.lastClockSecond = second;
      this.listener?.roomChanged(); // keeps everyone's countdown honest
      if (second % 10 === 0) this.listener?.dirty();
    }
  }

  private advanceClip(nowMs: number): void {
    const tv = this.tv;
    if (!tv) return;
    const due = Math.min(tv.frames.length, Math.floor((nowMs - tv.startedAtMs) / CLIP_FRAME_MS) + 1);
    while (tv.sent < due) {
      const frame = tv.frames[tv.sent++]!;
      this.listener?.frame(frame);
      while (tv.cues.length && tv.cues[0]!.tick <= frame.tick) {
        const cue = tv.cues.shift()!;
        this.listener?.callout({ kind: 'duel', team: 'home', player: cue.who, run: tv.run, tick: cue.tick, text: cue.text, good: cue.good });
      }
    }
    if (tv.sent >= tv.frames.length && nowMs - tv.startedAtMs > tv.frames.length * CLIP_FRAME_MS + 1500) {
      this.tv = null;
      this.listener?.matchChanged(this.matchStatic(), this.frame());
      this.listener?.roomChanged();
    }
  }

  private advanceMatch(nowMs: number): void {
    if (this.phase !== 'matchday' || this.match.phase !== 'live') {
      this.lastAdvanceMs = null;
      return;
    }
    if (this.lastAdvanceMs === null) {
      this.lastAdvanceMs = nowMs;
      return;
    }
    this.carryMs += nowMs - this.lastAdvanceMs;
    this.lastAdvanceMs = nowMs;
    let wallTicks = Math.floor(this.carryMs / TICK_MS);
    this.carryMs -= wallTicks * TICK_MS;
    // If the process stalled, resume from now rather than fast-forwarding.
    wallTicks = Math.min(wallTicks, MAX_CATCH_UP_TICKS);
    let changed = false;
    // Each moment of real time plays one tick of football, or several while nothing is happening.
    let budget = 0;
    for (let i = 0; this.match.phase === 'live'; i++) {
      if (budget === 0) {
        if (wallTicks-- <= 0) break;
        const speed = this.pace();
        if (speed !== this.speed) {
          this.speed = speed;
          this.emitFrame(); // tell the screens at once, so they keep time with us
        }
        budget = speed;
        this.wallTick++;
      }
      budget--;
      const rec = this.record!;
      for (const e of step(this.def, this.match)) {
        const known = rec.incidents.length;
        this.noteIncident(rec, e);
        if (e.type === 'shot' || e.type === 'goal' || e.type === 'shotEnd') this.lastBeatTick = e.tick;
        // The list of moments beside the TV has to keep up with the match.
        if (rec.incidents.length !== known) {
          changed = true;
          // A duel worth a caption is worth a moment at normal speed; a header up front is not.
          if (rec.incidents.at(-1)!.rank >= 3) this.lastBeatTick = e.tick;
        }
        if (e.type === 'shot') this.lastShot = { tick: e.tick, by: e.by, source: this.sourceOf(rec, e) };
        if (e.type === 'entry' && e.team === 'home' && e.zone === 'third') (rec.entryTicks ??= []).push(e.tick);
        if (e.type === 'received' && e.through && e.by >= 11) (rec.behindTicks ??= []).push(e.tick);
        addEvent(rec.stats, e);
        if (e.type === 'goal') (rec.goals ??= []).push({ tick: e.tick, text: this.goalStory(rec, e.team, e.scorer, e.tick) });
        if (e.type === 'goal') {
          const team = e.team === 'home' ? this.def.home : this.def.away;
          this.addLog('goal', `Goal for ${team.name}: ${playerDef(this.def, e.scorer).name}. ${this.def.home.shortName} ${this.match.score.home}–${this.match.score.away} ${this.def.away.shortName}.`);
          this.listener?.callout({ kind: 'goal', team: e.team, player: e.scorer, run: this.run, tick: e.tick });
          changed = true;
        } else if (e.type === 'shotEnd' && e.outcome !== 'goal') {
          const team: TeamId = e.by < 11 ? 'home' : 'away';
          this.listener?.callout({ kind: e.outcome, team, player: e.by, run: this.run, tick: e.tick });
        } else if (e.type === 'finished') {
          changed = true;
        }
      }
      if (this.watchTakeOns(rec)) changed = true;
      // Something has just started: stop skipping in the middle of this moment.
      if (budget > 0 && this.pace() === 1) budget = 0;
      if ((budget === 0 && this.wallTick % FRAME_EVERY_TICKS === 0) || this.match.phase !== 'live') this.emitFrame();
      if (this.match.tick % CHECKPOINT_EVERY_TICKS === 0) this.listener?.dirty();
    }
    if ((this.match.phase as string) === 'finished') {
      if (this.ballot) {
        // The match ended under an open ballot: it lapses.
        this.ballot.status = 'failed';
        this.ballot.reason = 'expired';
        this.settleBallot(nowMs);
      }
      const rec = this.record!;
      rec.finished = true;
      rec.score = { ...this.match.score };
      rec.distances = this.match.players.slice(0, 11).map((p) => Math.round(p.dist));
      this.phase = 'review';
      const fullTime = this.clockSec() >= 90 * 60;
      this.addLog('match', `${fullTime ? 'Full time:' : 'The passage has ended'} ${this.def.home.shortName} ${this.match.score.home}–${this.match.score.away} ${this.def.away.shortName}.`);
      const scoreline = `${this.def.home.name} ${rec.score.home}, ${this.def.away.name} ${rec.score.away}`;
      this.supporters(rec.score.home > rec.score.away ? 'won' : rec.score.home < rec.score.away ? 'lost' : 'drew', scoreline);
      this.listener?.dirty();
      changed = true;
    }
    if (changed) this.listener?.roomChanged();
  }

  /** Where a shot came from, by the same rule the statistics use. */
  private sourceOf(rec: FixtureRecord, e: { tick: number; by: number; header: boolean; dist: number }): string {
    const team: TeamId = e.by < 11 ? 'home' : 'away';
    if (e.header) return 'cross';
    if (e.tick - rec.stats.lastBehind[team] <= 200) return 'behind';
    if (e.tick - rec.stats.lastHighRegain[team] <= 200) return 'press';
    return e.dist >= 22 ? 'long' : 'other';
  }

  /**
   * How a goal came about, as the simulation knows it: the kind of chance, the moment that led
   * to it if there was one, and what we were doing at the time. It reports the football's own
   * chain of events; it does not say what a different vote would have done.
   */
  private goalStory(rec: FixtureRecord, team: TeamId, scorer: number, tick: number): string {
    const name = playerDef(this.def, scorer).name;
    const side = team === 'home' ? this.def.home.name : this.def.away.name;
    const ours = team === 'home';
    let source = this.lastShot && tick - this.lastShot.tick < 120 ? this.lastShot.source : 'other';
    const how: Record<string, string> = {
      behind: 'from a ball played in behind',
      press: ours ? 'after we won the ball in their half' : 'after they won the ball in our half',
      cross: 'with a header from a cross',
      long: 'from distance',
      other: 'from open play',
    };
    // The captioned moment that led to it, if one happened in the ten seconds before.
    const lead = [...rec.incidents].reverse().find((i) => i.rank >= 2 && i.rank < 5 && tick - i.tick <= 200 && tick - i.tick >= 0);
    // If what led to it was the ball being won high, that is the story, whatever else the move contained.
    if (lead?.press && !ours && source !== 'cross') source = 'press';
    const m = this.match;
    const doing = rec.fixture === 1 ? (m.teamBuildup.home === 'long' ? 'going over their press' : m.teamBuildup.home === 'short' ? 'playing through their press' : '') : m.teamLine.home === 'deep' ? 'in a block' : 'pushed up and pressing';
    return `${formatClock(matchClock(this.def, tick))} ${name} scored for ${side} ${how[source]}.${lead ? ` Just before it: ${lead.text}` : ''}${doing ? ` We were ${doing}.` : ''}`;
  }

  /**
   * A forward running at one of our centre-backs with the ball: did he go past, or was he stopped?
   * The statistics cannot see this (nothing is passed and nothing is headed), so it is watched here.
   */
  private watchTakeOns(rec: FixtureRecord): boolean {
    const m = this.match;
    const carrier = m.ball.mode === 'owned' && m.ball.ownerIdx >= 11 ? m.ball.ownerIdx : -1;
    let noted = false;
    for (let i = 1; i < 11; i++) {
      if (!this.sc.centreBacks.includes(rec.xi[i] ?? '')) continue;
      const t = this.takeOn[i];
      const cb = m.players[i]!;
      if (t && (carrier !== t.by || m.tick - t.tick > 3 * TICKS_PER_SECOND)) delete this.takeOn[i];
      if (carrier < 0) continue;
      const a = m.players[carrier]!;
      const d = Math.hypot(a.x - cb.x, a.y - cb.y);
      // He is in front of the defender, close, and inside our half: the duel is on.
      if (!this.takeOn[i] && d < 2.4 && a.x > cb.x + 0.4 && a.x < 50) this.takeOn[i] = { by: carrier, tick: m.tick };
      else if (this.takeOn[i] && a.x < cb.x - 1.3 && d < 6) {
        delete this.takeOn[i];
        const count = ((rec.takeOns ??= {})[i] ??= { beaten: 0, stopped: 0 });
        count.beaten++;
        const [who, him] = [playerDef(this.def, carrier).name, playerDef(this.def, i).name];
        const clock = formatClock(matchClock(this.def, m.tick));
        if (rec.incidents.length < 80) rec.incidents.push({ tick: m.tick, clock, text: `${who} ran at ${him} with the ball and went past him.`, rank: 4, duel: { who: i, text: `${who} goes past ${him}`, good: false } });
        this.listener?.callout({ kind: 'duel', team: 'home', player: i, run: this.run, tick: m.tick, text: `${who} goes past ${him}`, good: false });
        this.lastBeatTick = m.tick;
        noted = true;
      }
    }
    return noted;
  }

  /** Remember the moments a board would want to watch again, and say so on the pitch as they happen. */
  private noteIncident(rec: FixtureRecord, e: ReturnType<typeof step>[number]): void {
    const name = (i: number) => playerDef(this.def, i).name;
    const clock = formatClock(matchClock(this.def, e.tick));
    const ourCb = (i: number) => i < 11 && this.sc.centreBacks.includes(rec.xi[i] ?? '');
    const upFront = (i: number) => i < 11 && this.def.home.players[i]?.line === 'fwd';
    const pending = rec.stats.pending;
    let text = '';
    let rank = 0;
    let press = false;
    /** A short on-pitch caption for a duel, and whether it went our way. */
    let duel: { who: number; text: string; good: boolean } | null = null;
    if (e.type === 'goal') {
      text = `${name(e.scorer)} scored for ${e.team === 'home' ? this.def.home.name : this.def.away.name}.`;
      rank = e.team === 'home' ? 5 : 6;
    } else if (e.type === 'received' && e.through && e.by >= 11 && pending && pending.tick < 0) {
      // The ball was played into his side of the defence. Whose mistake it was is for the board to judge from the replay.
      text = `${name(e.by)} got in behind on ${name(pending.defender)}'s side.`;
      rank = 4;
      duel = { who: pending.defender, text: `${name(e.by)} gets in behind on ${name(pending.defender)}'s side`, good: false };
    } else if (e.type === 'turnover' && pending && pending.tick < 0 && pending.team === 'away' && e.by === pending.defender) {
      text = `${name(e.by)} won the race to a ball in behind.`;
      rank = 2;
      duel = { who: e.by, text: `${name(e.by)} wins the race`, good: true };
    } else if (e.type === 'turnover' && e.to === 'away' && e.high) {
      // Lost in our own half while getting out: the thing Tuesday's vote is about.
      const ours = e.from >= 0 && e.from < 11;
      text = !ours
        ? `${this.def.away.name} won the ball in our half.`
        : e.via === 'interception'
          ? `${name(e.by)} cut out ${name(e.from)}'s pass in our half.`
          : e.via === 'tackle'
            ? `${name(e.by)} took the ball off ${name(e.from)} in our half.`
            : `${name(e.by)} picked up a loose ball from ${name(e.from)} in our half.`;
      rank = 3;
      press = true;
      duel = { who: ours ? e.from : e.by, text: ours ? `${name(e.from)} loses it to ${name(e.by)}` : `${name(e.by)} wins it high`, good: false };
    } else if (e.type === 'turnover' && e.to === 'home' && e.via === 'tackle' && ourCb(e.by) && e.from >= 11) {
      // One of ours stood up to a man running at him.
      text = `${name(e.by)} took the ball off ${name(e.from)}.`;
      rank = 2;
      duel = { who: e.by, text: `${name(e.by)} stops ${name(e.from)}`, good: true };
      (((rec.takeOns ??= {})[e.by] ??= { beaten: 0, stopped: 0 })).stopped++;
      delete this.takeOn[e.by];
    } else if (e.type === 'aerial' && ourCb(e.lost)) {
      text = `${name(e.lost)} lost a header to ${name(e.won)}.`;
      rank = 3;
      duel = { who: e.lost, text: `${name(e.lost)} loses the header`, good: false };
    } else if (e.type === 'aerial' && ourCb(e.won)) {
      text = `${name(e.won)} won a header against ${name(e.lost)}.`;
      rank = 2;
      duel = { who: e.won, text: `${name(e.won)} wins the header`, good: true };
    } else if (e.type === 'aerial' && upFront(e.won)) {
      // The other half of going long: somebody has to win it when it comes down.
      text = `${name(e.won)} won a header up front against ${name(e.lost)}.`;
      rank = 1;
      duel = { who: e.won, text: `${name(e.won)} wins it in the air`, good: true };
    } else if (e.type === 'aerial' && upFront(e.lost)) {
      text = `${name(e.lost)} lost a header up front to ${name(e.won)}.`;
      rank = 1;
      duel = { who: e.lost, text: `${name(e.lost)} loses it in the air`, good: false };
    }
    if (text && rec.incidents.length < 80) rec.incidents.push({ tick: e.tick, clock, text, rank, ...(duel ? { duel } : {}), ...(press ? { press: true as const } : {}) });
    if (duel) this.listener?.callout({ kind: 'duel', team: 'home', player: duel.who, run: this.run, tick: e.tick, text: duel.text, good: duel.good });
  }

  /** The week in order, for the last screen and for anyone coming back to the room later. */
  private weekSummary(): string[] {
    if (this.phase !== 'done') return [];
    const sc = this.sc;
    const lines: string[] = [];
    const passed = this.decisions.filter((d) => d.passed && !d.voided && !Object.hasOwn(ACTIONS, d.actionId) && !['meeting.close', 'day.close'].includes(d.actionId));
    const tally = (d: Decision) => `${d.votes.filter((v) => v.choice === 'yes').length}–${d.votes.filter((v) => v.choice === 'no').length}`;
    const [tue, sat] = this.records;
    const say = (stage: Stage) => passed.filter((d) => d.stage === stage).map((d) => `${d.label} (${tally(d)}, proposed by ${d.proposer})`);
    const meeting = say('meeting');
    lines.push(meeting.length ? `In the meeting the board voted to: ${meeting.join('; ')}.` : 'In the meeting the board changed nothing.');
    if (tue) lines.push(`Tuesday: ${sc.club.name} ${tue.score.home}–${tue.score.away} ${sc.opponent.name}.`);
    const day = say('day');
    lines.push(day.length ? `On Thursday it voted to: ${day.join('; ')}.` : 'On Thursday it changed nothing.');
    if (sat) lines.push(`Saturday: ${sc.club.name} ${sat.score.home}–${sat.score.away} ${sc.fixtureTwo.opponent.name}.`);
    const promise = this.promiseView();
    if (promise) lines.push(`${promise.terms} It was ${promise.status}.`);
    const monday = say('monday');
    if (monday.length) lines.push(`On Monday it voted to: ${monday.join('; ')}.`);
    lines.push(this.club.playerLastWord);
    lines.push(`The club ends the week with ${money(this.club.cashK)} in the bank and a wage bill of ${money(wageBill(this.club, sc))} a week.`);
    return lines;
  }

  private preferencesView(memberId: string): PreferencesView | null {
    if (this.phase !== 'clubday') return null;
    const sc = this.sc;
    const cbs = sc.centreBacks.filter((id) => this.club.roster.includes(id));
    const pairs: PreferencesView['pairs'] = [];
    for (let i = 0; i < cbs.length; i++) {
      for (let j = i + 1; j < cbs.length; j++) pairs.push({ a: cbs[i]!, b: cbs[j]!, label: `${playerById(sc, cbs[i]!).name} + ${playerById(sc, cbs[j]!).name}` });
    }
    return {
      mine: this.prefs[memberId] ?? null,
      lodgedIds: Object.keys(this.prefs),
      waitingFor: this.prefsPending().map((m) => m.name),
      opensInSec: Math.max(0, Math.ceil((PREFERENCE_WAIT_MS - this.club.dayMs) / 1000)),
      pairs,
    };
  }

  /** What each member wanted before the board talked, set against what it then did. */
  private beforeAndAfter(): string[] {
    const sc = this.sc;
    const rec = this.records[1];
    if (!rec || !Object.keys(this.prefs).length) return [];
    const played = sc.centreBacks.filter((id) => rec.xi.includes(id));
    const names = (ids: string[]) => ids.map((id) => playerById(sc, id).name).join(' + ');
    const focus: Record<TrainingId, string> = { recovery: 'recovery', restDefence: 'rest defence', buildup: 'playing out' };
    const trained = rec.training ? focus[rec.training] : 'no focus';
    const dayVotes = this.decisions.filter((d) => d.stage === 'day' && d.passed && !d.voided && (d.actionId.startsWith('select:') || d.actionId.startsWith('train:')));
    const lines = this.members
      .filter((m) => this.prefs[m.id])
      .map((m) => {
        const p = this.prefs[m.id]!;
        // "No preference" is an answer in its own right, not a view the board then went against.
        if (!p.pair && p.training === null) return `${m.name} came in with no preference.`;
        const samePair = !!p.pair && [...p.pair].sort().join() === [...played].sort().join();
        const sameTraining = p.training !== null && (p.training === 'none' ? !rec.training : p.training === rec.training);
        const wanted = `${p.pair ? names(p.pair) : 'no preference on the pair'}${p.training === null ? '' : p.training === 'none' ? ', no training focus' : `, ${focus[p.training]}`}`;
        const votedForChange = dayVotes.some((d) => d.votes.some((v) => v.name === m.name && v.choice === 'yes'));
        const outcome =
          samePair && (sameTraining || p.training === null)
            ? 'That is what the board did.'
            : votedForChange
              ? 'The board did something else, and they voted for it: the discussion moved them.'
              : 'The board did something else without their vote.';
        return `${m.name} came in wanting ${wanted}. ${outcome}`;
      });
    return [...lines, `The board played ${names(played)} with ${trained}.`];
  }

  /**
   * What was in front of the board when it picked Saturday's team. A record of
   * sources: Tuesday's match is one of them, not the cause of the selection.
   */
  private informed(): string[] {
    const votes = this.decisions.filter((d) => d.stage === 'day' && d.passed && d.seen);
    const last = this.records[1]?.seen ? { seen: this.records[1].seen } : votes.at(-1);
    if (!last?.seen) return [];
    const r = this.records[0];
    const lines: string[] = [];
    if (r?.finished) lines.push(`Tuesday's match: ${this.sc.club.shortName} ${r.score.home}–${r.score.away} ${this.sc.opponent.shortName}, and whatever each of you saw in it.`);
    lines.push(last.seen.table.length ? `On the table: ${last.seen.table.join('; ')}.` : 'Nothing had been put on the table.');
    lines.push(last.seen.clips.length ? `Shown on the TV that day: ${last.seen.clips.join('; ')}.` : 'Nothing was shown on the TV that day.');
    if (Object.keys(this.freshness).length) lines.push('The physio\'s assessment of who was tired, which everyone could read.');
    lines.push('Which of these moved anyone is for you to say: the game does not know.');
    return lines;
  }

  private meta(): RoomView['meta'] {
    const sc = this.sc;
    return {
      scenario: sc.id,
      scenarioVersion: sc.version,
      saveVersion: SAVE_VERSION,
      engine: ENGINE_VERSION,
      seeds: { tuesday: sc.passage.seed, saturday: sc.fixtureTwo.passage.seed },
      spellSec: sc.passage.durationSec,
      deadlineSec: sc.bid.deadlineSec,
      daySec: sc.fixtureTwo.daySec,
      usage: this.members.map((m) => {
        const u = this.usage[m.id] ?? { waitMs: 0, looks: [] };
        const all = [...this.mondayEvidence, ...this.dayEvidence, ...this.world.evidence];
        const others = u.looks.filter((id) => {
          const card = all.find((c) => c.id === id);
          return card && !m.roles.includes(card.role);
        }).length;
        return { name: m.name, waitedSec: Math.round(u.waitMs / 1000), lookedOwn: u.looks.length - others, lookedOthers: others };
      }),
      results: this.records.filter((r) => r?.finished).map((r) => `${r.fixture === 1 ? 'Tuesday' : 'Saturday'} ${sc.club.shortName} ${r.score.home}–${r.score.away} ${(r.fixture === 1 ? sc.opponent : sc.fixtureTwo.opponent).shortName}`),
    };
  }

  // ----------------------------------------------------------------- views

  clockSec(): number {
    return matchClock(this.def, this.match.tick);
  }

  private stamp(): string {
    if (this.phase === 'matchday' || this.phase === 'review') return formatClock(this.clockSec());
    if (this.phase === 'clubday') return formatClock(this.club.dayMs / 1000);
    return formatClock(this.club.meetingMs / 1000);
  }

  frame(): MatchFrame {
    return { ...toFrame(this.def, this.match, this.run), speed: this.phase === 'matchday' && this.match.phase === 'live' ? this.speed : 1 };
  }

  /**
   * How fast to show the football right now. Like a highlights programme, the match is shown at
   * normal speed when something is on (the ball near either goal, a shot, a duel just captioned,
   * a vote open, the first and last seconds) and skipped through quickly when it is not.
   */
  private pace(): number {
    const m = this.match;
    const total = this.def.durationSec * TICKS_PER_SECOND;
    if (this.ballot || m.restart?.kind === 'kickoff') return 1;
    if (m.tick < 4 * TICKS_PER_SECOND || total - m.tick < 12 * TICKS_PER_SECOND) return 1;
    if (m.tick - this.lastBeatTick < 1.2 * TICKS_PER_SECOND) return 1;
    if (m.ball.shot) return 1;
    // Near a goal is only worth watching closely when the side attacking that goal has the ball.
    const nearOurs = m.ball.x < DANGER_ZONE;
    const nearTheirs = m.ball.x > PITCH_LENGTH - DANGER_ZONE;
    if ((nearOurs && m.possession === 'away') || (nearTheirs && m.possession === 'home')) return 1;
    // A side building from its own third is watchable but not urgent; midfield is skipped fastest.
    return nearOurs || nearTheirs ? BUILD_UP_SPEED : FAST_FORWARD;
  }

  private emitFrame(): void {
    this.listener?.frame(this.frame());
  }

  matchStatic(): MatchStatic {
    return { ...toStatic(this.def), banner: banner(this.sc, this.club) };
  }

  /** Our results so far this week, for the table. */
  private results(): string[] {
    return this.records.filter((r) => r?.finished).map((r) => (r.score.home > r.score.away ? 'W' : r.score.home < r.score.away ? 'L' : 'D'));
  }

  /** The supporters' trust says something, and it goes in the minutes in their words. */
  private supporters(ev: TrustEvent, detail = ''): void {
    const r = react(this.club, this.sc, ev, detail);
    this.addLog('room', `${this.sc.standing.supporters}, supporters' trust: "${r.text}"`);
  }

  /** What the TV should show a browser that has just connected. */
  screen(): { match: MatchStatic; frame: MatchFrame } {
    if (this.tv) {
      const frame = this.tv.frames[Math.min(Math.max(0, this.tv.sent - 1), this.tv.frames.length - 1)]!;
      return { match: this.tv.match, frame };
    }
    return { match: this.matchStatic(), frame: this.frame() };
  }

  private deals(): DealView[] {
    const sc = this.sc;
    const c = this.club;
    const cap = playerById(sc, sc.captainId);
    const toDeadline = c.deadlinePassed ? null : Math.max(0, Math.ceil((c.deadlineAtMs - c.meetingMs) / 1000));
    const toClose = c.closed ? null : Math.max(0, Math.ceil((c.closesAtMs - c.meetingMs) / 1000));
    const bidText = { open: 'Offer open', accepted: `Sold for ${money(sc.bid.feeK)}`, expired: 'Withdrawn at the deadline' }[c.bid];
    const firmText = { open: 'Available until the deadline', signed: 'Signed', expired: 'Signed for another club' }[c.firm];
    const leadText = {
      unknown: c.deadlinePassed ? 'Waiting for their answer' : 'They answer after the deadline',
      available: 'They will sell',
      gone: 'They are keeping him',
      signed: 'Signed',
      expired: 'We ran out of time',
    }[c.lead];
    if (this.phase === 'monday' || this.phase === 'done') {
      const kid = playerById(sc, sc.promise.playerId);
      const status = c.loan === 'accepted' ? 'done' : c.loan === 'declined' ? 'gone' : 'open';
      return [
        {
          id: 'loan',
          title: `${sc.loan.from} want ${kid.name} on loan`,
          lines: [`Until ${sc.loan.until}`, `Loan fee ${money(sc.loan.feeK)}, wages covered`, `Centre-back, age ${kid.age}`],
          status,
          statusText: c.loan === 'accepted' ? 'Gone on loan' : c.loan === 'declined' ? 'Turned down' : 'They want an answer today',
          secondsLeft: null,
        },
      ];
    }
    return [
      {
        id: 'bid',
        title: `${sc.bid.from} bid for ${cap.name}`,
        lines: [`Fee ${money(sc.bid.feeK)}`, `Captain, centre-back, age ${cap.age}`, `Frees ${money(cap.wageK ?? 0)} a week in wages`],
        status: c.bid === 'open' ? 'open' : c.bid === 'accepted' ? 'done' : 'gone',
        statusText: bidText,
        secondsLeft: c.bid === 'open' ? toDeadline : null,
      },
      {
        id: 'firm',
        title: `${sc.firm.player.name}, ${sc.firm.from}`,
        lines: [`Fee ${money(sc.firm.feeK)}`, `Centre-back, age ${sc.firm.player.age}`, `Wages ${money(sc.firm.wageK)} a week`],
        status: c.firm === 'open' ? 'open' : c.firm === 'signed' ? 'done' : 'gone',
        statusText: firmText,
        secondsLeft: c.firm === 'open' ? toDeadline : null,
      },
      {
        id: 'lead',
        title: `${sc.lead.player.name}, ${sc.lead.from}`,
        lines: [`Fee ${money(sc.lead.feeK)}`, `Centre-back, age ${sc.lead.player.age}`, `Wages ${money(sc.lead.wageK)} a week`],
        status: c.lead === 'available' ? 'open' : c.lead === 'signed' ? 'done' : c.lead === 'unknown' ? 'unknown' : 'gone',
        statusText: leadText,
        secondsLeft: c.lead === 'available' ? toClose : null,
      },
    ];
  }

  private lineupView(): LineupSlot[] {
    const sc = this.sc;
    const before = this.phase === 'lobby' || this.phase === 'meeting' || this.phase === 'aftermath';
    const now = before ? lineup(this.club, sc) : { xi: this.xi, captainId: this.captainId, notes: this.xiNotes };
    const names = ['Goalkeeper', 'Right-back', 'Centre-back', 'Centre-back', 'Left-back'];
    return names.map((position, slot) => {
      const p = playerById(sc, now.xi[slot]!);
      return { position, number: p.number, name: p.name, captain: p.id === now.captainId, note: now.notes[p.id] ?? '' };
    });
  }

  private benchView(): LineupSlot[] {
    if (this.phase !== 'clubday') return [];
    return this.benchIds().map((id) => {
      const p = playerById(this.sc, id);
      return { position: 'Centre-back, on the bench', number: p.number, name: p.name, captain: false, note: '' };
    });
  }

  private review(): ReviewView | null {
    const rec = this.record;
    if (this.phase !== 'review' || !rec) return null;
    const sc = this.sc;
    const def = this.def;
    const st = rec.stats;
    const cap = playerById(sc, sc.captainId);
    const slot = sc.xi.indexOf(sc.captainId);
    const count = (d: Decision) => `${d.votes.filter((v) => v.choice === 'yes').length}–${d.votes.filter((v) => v.choice === 'no').length}`;
    const by = (d: Decision) => `${count(d)}, proposed by ${d.proposer}`;
    const passed = (stage: Stage) => this.decisions.filter((d) => d.stage === stage && d.passed && !d.voided);
    const made = (id: ActionId) => this.decisions.find((d) => d.actionId === id && d.passed && !d.voided);

    // What the votes directly caused. Nothing here is a judgement about whether it worked.
    const decided: string[] = [];
    if (rec.fixture === 1) {
      const sold = made('bid.accept');
      const signed = made('lead.sign') ?? made('firm.sign');
      const starter = playerById(sc, rec.xi[slot]!);
      if (sold) {
        decided.push(`The board sold ${cap.name} (${by(sold)}).`);
        decided.push(signed ? `It signed ${starter.name} (${by(signed)}). He started in ${cap.name}'s place.` : `It signed nobody, so ${starter.name} started in ${cap.name}'s place.`);
      } else {
        const refused = this.decisions.find((d) => d.actionId === 'bid.accept' && !d.passed);
        decided.push(refused ? `A proposal to sell ${cap.name} was not approved (${by(refused)}). He stayed and started.` : `The offer for ${cap.name} lapsed without a vote. He stayed and started.`);
      }
      const promise = made('promise.make');
      if (promise) decided.push(`It promised ${playerById(sc, sc.promise.playerId).name} a start on Saturday (${by(promise)}).`);
    } else {
      const swaps = passed('day').filter((d) => d.actionId.startsWith('select:'));
      if (swaps.length) for (const d of swaps) decided.push(`The board voted to ${d.label.charAt(0).toLowerCase()}${d.label.slice(1)} (${by(d)}).`);
      else decided.push('The board changed nobody: the back four from Tuesday started again.');
      const train = passed('day').filter((d) => d.actionId.startsWith('train:')).at(-1);
      decided.push(train ? `It chose to ${train.label.charAt(0).toLowerCase()}${train.label.slice(1)} (${by(train)}).` : 'It chose no training focus.');
      const promise = this.promiseView();
      if (promise && promise.status !== 'due') decided.push(`The promise to ${playerById(sc, sc.promise.playerId).name} was ${promise.status}. ${promise.detail}`);
    }
    for (const d of passed(rec.fixture === 1 ? 'match1' : 'match2')) {
      decided.push(`During the match it voted ${count(d)} to ${d.label.charAt(0).toLowerCase()}${d.label.slice(1)} at ${d.when} (proposed by ${d.proposer}).`);
    }

    // What then happened, as the football itself went: how each goal came, then what each centre-back did.
    // It explains the chain of play. It never says what a different vote would have done.
    const happened: string[] = [];
    for (const g of rec.goals ?? []) happened.push(g.text);
    rec.xi.forEach((id, i) => {
      if (!sc.centreBacks.includes(id)) return;
      const p = playerById(sc, id);
      const h = st.headers[i] ?? { won: 0, lost: 0 };
      const race = st.races[i] ?? { passes: 0, lost: 0 };
      const head = h.won + h.lost ? `contested ${h.won + h.lost} header${h.won + h.lost === 1 ? '' : 's'} and won ${h.won}` : 'did not contest a header';
      const run = behindLine(race);
      const t = rec.takeOns?.[i];
      const n = (k: number) => (k === 1 ? 'once' : k === 2 ? 'twice' : `${k} times`);
      const duels = [t?.beaten ? `an opponent ran at him with the ball and went past ${n(t.beaten)}` : '', t?.stopped ? `he took the ball off a man running at him ${n(t.stopped)}` : ''].filter(Boolean).map((x) => `; ${x}`).join('');
      happened.push(`${p.name} ${head}; ${run}${duels}.`);
    });
    const shape = rec.instructions.find((x) => x.instruction.type === 'lineHeight');
    if (rec.fixture === 2 && shape) {
      // What the change of shape did to the two things it is supposed to change, either side of it.
      const count = (ticks: number[] | undefined, after: boolean) => (ticks ?? []).filter((t) => (after ? t > shape.tick : t <= shape.tick)).length;
      const what = shape.instruction.type === 'lineHeight' && shape.instruction.value === 'deep' ? 'dropping into a block' : 'pushing up to press';
      const nTimes = (k: number) => (k === 0 ? 'never' : k === 1 ? 'once' : k === 2 ? 'twice' : `${k} times`);
      happened.push(
        `Before ${what} at ${formatClock(matchClock(def, shape.tick))}, ${def.away.name} got a runner onto a ball in behind ${nTimes(count(rec.behindTicks, false))} and we reached their final third ${nTimes(count(rec.entryTicks, false))}; after it, ${nTimes(count(rec.behindTicks, true))} and ${nTimes(count(rec.entryTicks, true))}.`,
      );
    }
    if (rec.fixture === 1 && st.away.highRegains !== undefined) {
      // The thing Tuesday's vote could change, counted either side of the vote if there was one.
      const n = st.away.highRegains;
      const times = (k: number) => `${k} time${k === 1 ? '' : 's'}`;
      const shots = st.away.sources.press?.shots ?? 0;
      const change = rec.instructions.find((x) => x.instruction.type === 'buildup');
      const lost = rec.incidents.filter((i) => i.press);
      const after = change ? lost.filter((i) => i.tick > change.tick).length : 0;
      const plan = (b: string) => (b === 'long' ? 'going over their press' : b === 'short' ? 'playing through their press' : 'building up as we saw fit');
      const how = change
        ? `${times(lost.length - after)} before the change at ${formatClock(matchClock(def, change.tick))} and ${times(after)} after it`
        : `${times(n)}, with us ${plan(this.match.teamBuildup.home)} throughout`;
      happened.push(`${def.away.name} won the ball in our half ${how}. ${shots === 0 ? 'None of their shots' : shots === 1 ? '1 of their shots' : `${shots} of their shots`} came within ten seconds of one.`);
    }
    happened.push(
      `${def.away.name} got into our final third ${st.away.thirdEntries} time${st.away.thirdEntries === 1 ? '' : 's'} and had ${st.away.shots} shot${st.away.shots === 1 ? '' : 's'}. We had ${st.home.shots}.`,
    );

    const n = (v: number) => String(v);
    return {
      headline: `${def.home.name} ${rec.score.home}–${rec.score.away} ${def.away.name}`,
      decided,
      happened,
      before: rec.fixture === 2 ? this.beforeAndAfter() : [],
      informed: rec.fixture === 2 ? this.informed() : [],
      incidents: this.topIncidents(rec).map((inc) => ({ clipId: `incident:${rec.fixture}:${rec.incidents.indexOf(inc)}`, clock: inc.clock, text: inc.text })),
      numbers: [
        { label: 'What the chances were worth (goals)', ours: st.home.xg.toFixed(2), theirs: st.away.xg.toFixed(2) },
        { label: 'Shots', ours: n(st.home.shots), theirs: n(st.away.shots) },
        { label: 'Entries into the final third', ours: n(st.home.thirdEntries), theirs: n(st.away.thirdEntries) },
        { label: 'Balls in behind tried / reached', ours: `${st.home.throughAttempts} / ${st.home.throughCompleted}`, theirs: `${st.away.throughAttempts} / ${st.away.throughCompleted}` },
        { label: 'Headers won', ours: n(st.home.headersWon), theirs: n(st.away.headersWon) },
      ],
      next: rec.fixture === 1 ? 'clubday' : 'monday',
    };
  }

  view(nowMs: number, memberId: string): RoomView {
    const sc = this.sc;
    const c = this.club;
    const me = this.members.find((m) => m.id === memberId);
    const members: MemberView[] = this.members.map((m) => ({ id: m.id, name: m.name, connected: m.connected, seat: m.seat, roles: m.roles, pos: [Math.round(m.pos[0]), Math.round(m.pos[1])], at: m.at, mic: m.mic, ready: this.readyPhase === this.phase && this.ready.has(m.id) }));
    const last = [...this.records].reverse().find((r) => r?.finished && r.engine === ENGINE_VERSION);
    const cap = playerById(sc, sc.captainId);
    const meeting = this.phase === 'meeting' || this.phase === 'aftermath';
    const day = this.phase === 'clubday';
    const monday = this.phase === 'monday';
    const promise = this.promiseView();
    const proposals: ProposalView[] = this.actionsNow().map((actionId) => {
      const w = this.wording(actionId)!;
      let reason = this.whyNot(actionId);
      if (!reason && this.ballot) reason = 'One vote at a time.';
      if (!reason && this.connectedCount() < MIN_VOTERS) reason = 'A vote needs at least two board members online.';
      return { actionId, label: w.label, terms: w.terms, available: !reason, reason, sway: sway(actionId) };
    });
    const cardById = (id: string) => [...this.mondayEvidence, ...this.dayEvidence, ...this.world.evidence].find((e) => e.id === id);
    return {
      code: this.code,
      phase: this.phase,
      handover: [
        `${sc.club.name} were champions once. The ground still sells out. The club is two points above relegation and can afford one significant signing.`,
        `${sc.bid.from} have bid ${money(sc.bid.feeK)} for ${cap.name}, the captain. He is ${cap.age}, he organises the defence and he wins the first header. He no longer has the legs when someone gets in behind him.`,
        `You are the board. Each of you runs a department and sees its reports; nobody sees everything. Selling him and signing a replacement are separate votes.`,
      ],
      roles: ROLE_IDS.map((id) => ({ id, title: ROLES[id].title, question: ROLES[id].question(sc), holderId: this.members.find((m) => m.roles.includes(id))?.id ?? null })),
      clockSecondsLeft: meeting
        ? Math.max(0, Math.ceil(((c.deadlinePassed ? c.closesAtMs : c.deadlineAtMs) - c.meetingMs) / 1000))
        : day
          ? Math.max(0, Math.ceil((c.dayClosesAtMs - c.dayMs) / 1000))
          : null,
      deals: this.deals(),
      finance: { cashK: c.cashK, wageBillK: wageBill(c, sc), wageBudgetK: sc.club.wageBudgetK, ledger: c.ledger },
      proposals,
      desk: me && (meeting || day || monday) ? this.cards().filter((e) => me.roles.includes(e.role)) : [],
      // A report an older version put on the table may no longer exist; the rest still do.
      table: this.shared.flatMap((s) => {
        const card = cardById(s.evidenceId);
        return card ? [{ card, sharedById: s.byId }] : [];
      }),
      visiting: me ? this.visiting(me) : [],
      gate: this.gate(),
      standing: standingView(this.sc, this.club, this.results(), this.phase === 'done'),
      voice: this.voice(nowMs),
      replays:
        last && (day || monday)
          ? [
              ...this.topIncidents(last).map((inc) => ({ clipId: `incident:${last.fixture}:${last.incidents.indexOf(inc)}`, clock: inc.clock, text: inc.text })),
              ...(last.marks ?? []).map((m, i) => ({ clipId: `mark:${last.fixture}:${i}`, clock: m.clock, text: `Noted by ${m.by} (recruitment).` })),
            ]
          : [],
      notebook: this.notebook(me),
      lineup: this.lineupView(),
      bench: this.benchView(),
      fixture: this.fixture,
      opponentName: (day ? sc.fixtureTwo.opponent : this.def.away).name,
      lastResult: this.records[0]?.finished ? `Tuesday: ${sc.club.name} ${this.records[0].score.home}–${this.records[0].score.away} ${sc.opponent.name}` : null,
      moments: this.phase === 'matchday' || this.phase === 'review' ? (this.record?.incidents ?? []).slice(-5).map((i) => ({ clock: i.clock, text: i.text })) : [],
      preferences: this.preferencesView(memberId),
      week: this.weekSummary(),
      meta: this.meta(),
      physio: this.physio(),
      training: c.training ? TRAINING[c.training].label : null,
      decisions: this.decisions.map<DecisionView>((d) => ({
        label: d.label,
        passed: d.passed,
        voided: d.voided,
        yes: d.votes.filter((v) => v.choice === 'yes').length,
        no: d.votes.filter((v) => v.choice === 'no').length,
        proposer: d.proposer,
        votes: d.votes,
        when: d.when,
      })),
      promises: promise ? [promise] : [],
      tv: this.tv ? { title: this.tv.title, byId: this.tv.byId } : null,
      review: this.review(),
      members,
      ballot: this.ballot,
      lastBallot: this.lastBallot,
      instruction: this.instruction,
      log: this.log,
      serverNowMs: nowMs,
    };
  }

  private addLog(kind: LogKind, text: string): void {
    this.log = [...this.log, { seq: ++this.logSeq, stamp: this.stamp(), kind, text }].slice(-LOG_LIMIT);
  }

  /** For tests and diagnostics. */
  logText(): string[] {
    return this.log.map((l) => `${l.stamp} ${l.text}`);
  }

  currentXi(): { xi: string[]; captainId: string } {
    return { xi: [...this.xi], captainId: this.captainId };
  }

  // ------------------------------------------------------------------ save

  toSave(): RoomSave {
    return structuredClone({
      saveVersion: SAVE_VERSION,
      code: this.code,
      scenarioId: this.sc.id,
      scenarioVersion: this.sc.version,
      phase: this.phase,
      members: this.members.map(({ id, token, name, seat, roles }) => ({ id, token, name, seat, roles })),
      club: this.club,
      xi: this.xi,
      captainId: this.captainId,
      xiNotes: this.xiNotes,
      fixture: this.fixture,
      records: this.records,
      freshness: this.freshness,
      dayEvidence: this.dayEvidence,
      mondayEvidence: this.mondayEvidence,
      prefs: this.prefs,
      usage: this.usage,
      clipsShown: this.clipsShown,
      match: this.match,
      run: this.run,
      instruction: this.instruction,
      shared: this.shared,
      decisions: this.decisions,
      lastBallot: this.lastBallot,
      ballotWasOpen: !!this.ballot,
      log: this.log,
      logSeq: this.logSeq,
      ballotSeq: this.ballotSeq,
    } satisfies RoomSave);
  }

  /**
   * A new room that starts from somebody else's week: the club, the matches and the minutes of a
   * saved room, with empty chairs. Whoever joins is given departments and carries on from there.
   */
  static fromTemplate(raw: unknown, code: string, world: RoomWorld, nowMs: number): Room {
    const room = Room.fromSave({ ...structuredClone(raw as object), code }, world, nowMs);
    room.members = [];
    room.evenShares = true;
    room.usage = {};
    room.prefs = {};
    room.lastBallot = null;
    room.addLog('room', 'A new board takes the chairs. The minutes above are the last board\'s.');
    return room;
  }

  /** Bring a room back from a save of any supported version. Throws IncompatibleSave with a readable reason. */
  static fromSave(raw: unknown, world: RoomWorld, nowMs: number): Room {
    const save = migrateSave(raw);
    if (save.scenarioId !== world.sc.id || save.scenarioVersion !== world.sc.version) {
      throw new IncompatibleSave(`This room was saved for a different scenario (${save.scenarioId} v${save.scenarioVersion}) and cannot be opened here.`);
    }
    const room = new Room(save.code, world, nowMs, 0);
    room.phase = save.phase;
    room.members = save.members.map((m) => ({ ...m, connected: false, lastPingMs: 0, ...seated(m) }));
    room.usage = save.usage ?? {};
    room.clipsShown = save.clipsShown ?? [];
    room.club = save.club;
    room.xi = save.xi;
    room.captainId = save.captainId;
    room.xiNotes = save.xiNotes;
    room.fixture = save.fixture;
    room.records = save.records;
    room.freshness = save.freshness;
    room.dayEvidence = save.dayEvidence;
    room.mondayEvidence = save.mondayEvidence;
    room.prefs = save.prefs;
    // The passage on the TV is the current fixture's as it was set up (or the inherited eleven before any match).
    const rec = save.records[save.fixture - 1];
    room.def = rec ? room.defOf(rec) : passageFor(world.sc, 1, save.xi, save.captainId);
    room.match = save.match;
    room.run = save.run;
    room.instruction = room.planView(save.instruction?.decidedBy ?? null);
    room.shared = save.shared;
    room.decisions = save.decisions;
    room.lastBallot = save.lastBallot;
    room.log = save.log;
    room.logSeq = save.logSeq;
    room.ballotSeq = save.ballotSeq;
    if (save.ballotWasOpen) room.addLog('vote', 'A vote was open when the server stopped. It has lapsed; nothing changed.');
    return room;
  }
}
