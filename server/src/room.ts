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
  type ProposalView,
  type ReviewView,
  type RoleId,
  type RoomPhase,
  type RoomView,
  type TacticId,
  type TeamId,
  type VoteChoice,
} from '@fc/shared';
import {
  addEvent,
  applyInstruction,
  createMatch,
  emptyStats,
  kickOff,
  playerDef,
  step,
  toFrame,
  type MatchState,
  type PassageDef,
  type PassageStats,
} from '@fc/sim';
import { castVote, expireBallot, openBallot, tally, type Ballot } from './ballot';
import { advanceClock, blocker, commit, lineup, newClub, passageFor, settleClock, wageBill, type ClubEvent, type ClubState } from './club';
import { ROLES } from './evidence';
import { toStatic, type Insights } from './insights';
import { playerById, type RescueScenario } from './scenario';
import type { EvidenceCard } from '@fc/shared';

const TICK_MS = 1000 / TICKS_PER_SECOND;
const FRAME_EVERY_TICKS = 2;
const MAX_CATCH_UP_TICKS = 10;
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
}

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
}

/** What the room needs to know about the world. Computed once per server. */
export interface RoomWorld {
  sc: RescueScenario;
  insights: Insights;
  evidence: EvidenceCard[];
}

interface Decision {
  actionId: ActionId;
  label: string;
  passed: boolean;
  voided: boolean;
  proposer: string;
  votes: Array<{ name: string; choice: VoteChoice }>;
  when: string;
}

/** Everything needed to bring a room back after the server restarts. */
export interface RoomSave {
  saveVersion: 1;
  code: string;
  scenarioId: string;
  scenarioVersion: number;
  phase: RoomPhase;
  members: Array<Omit<Member, 'connected' | 'lastPingMs'>>;
  club: ClubState;
  /** The eleven and captain the current passage was built from. */
  xi: string[];
  captainId: string;
  match: MatchState;
  run: number;
  stats: PassageStats;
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
  stats: PassageStats = emptyStats();
  /** Increments when the passage is rebuilt, so clients drop stale frames. */
  run = 1;
  lastActiveMs: number;

  private xi: string[];
  private captainId: string;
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
  private tv: { clipId: string; title: string; byId: string; startedAtMs: number; sent: number; run: number } | null = null;
  private tvSeq = 0;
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
    this.def = passageFor(sc, this.xi, this.captainId);
    this.match = createMatch(this.def);
    this.instruction = { lineHeight: sc.club.lineHeight, decidedBy: null };
    this.lastActiveMs = nowMs;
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
      default:
        throw new RoomError('bad_request', 'Unexpected message.');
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

  private share(member: Member, evidenceId: string): void {
    const card = this.world.evidence.find((c) => c.id === evidenceId);
    if (!card) throw new RoomError('bad_request', 'Unknown report.');
    if (!member.roles.includes(card.role)) throw new RoomError('not_allowed', 'That report is not on your desk.');
    if (this.shared.some((s) => s.evidenceId === evidenceId)) return;
    this.shared.push({ evidenceId, byId: member.id });
    this.addLog('room', `${member.name} put a report on the table: ${card.title}.`);
    this.listener?.roomChanged();
    this.listener?.dirty();
  }

  private playClip(member: Member, clipId: string, nowMs: number): void {
    const clip = this.world.insights.clips.find((c) => c.id === clipId);
    if (!clip) throw new RoomError('bad_request', 'Unknown clip.');
    if (this.phase !== 'meeting' && this.phase !== 'aftermath') throw new RoomError('not_allowed', 'Clips are for the meeting.');
    const card = this.world.evidence.find((c) => c.clipId === clipId);
    const onTable = card && this.shared.some((s) => s.evidenceId === card.id);
    if (!card || (!member.roles.includes(card.role) && !onTable)) {
      throw new RoomError('not_allowed', 'Only the analyst can play that clip until it is on the table.');
    }
    if (this.tv) throw new RoomError('not_allowed', 'A clip is already playing.');
    this.tv = { clipId, title: clip.title, byId: member.id, startedAtMs: nowMs, sent: 0, run: 100_000 + ++this.tvSeq };
    this.addLog('room', `${member.name} played a clip for the board: ${clip.title}.`);
    this.listener?.matchChanged(this.world.insights.clipStatic, { ...clip.frames[0]!, run: this.tv.run, phase: 'live' });
    this.listener?.roomChanged();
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

  /** Watch the same passage again with the same eleven. The club's decisions stand. */
  private replay(member: Member): void {
    if (this.phase !== 'review' && this.phase !== 'matchday') throw new RoomError('not_allowed', 'There is no match to replay yet.');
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
          terms: `${kid.name} starts the next match at centre-back whatever else is decided. The promise goes in the minutes.`,
        };
      }
      case 'meeting.close':
        return this.phase === 'aftermath'
          ? { label: 'End the meeting and go to the match', terms: 'Any offer still open is left behind. The eleven is set from the decisions made so far.' }
          : {
              label: 'Call the deadline now',
              terms: `Stop the clock. ${sc.bid.from}'s offer and the ${sc.firm.player.name} deal lapse unless already accepted. ${sc.lead.from} then give their answer on ${sc.lead.player.name}.`,
            };
      default:
        return null;
    }
  }

  /** Decisions that belong to the current phase. */
  private actionsNow(): ActionId[] {
    if (this.phase === 'meeting') return ['bid.accept', 'firm.sign', 'promise.make', 'meeting.close'];
    if (this.phase === 'aftermath') return ['lead.sign', 'promise.make', 'meeting.close'];
    if (this.phase === 'matchday') return [this.match.teamLine.home === 'deep' ? 'line.push' : 'line.drop'];
    return [];
  }

  /** Why this cannot be proposed right now, or '' if it can. */
  private whyNot(actionId: ActionId): string {
    if (!this.actionsNow().includes(actionId)) return 'Not something the board can decide at this point.';
    if (Object.hasOwn(ACTIONS, actionId)) {
      if (this.match.phase !== 'live') return this.match.phase === 'pre' ? 'Tactical votes open at kick-off.' : 'The passage has ended.';
      return '';
    }
    return blocker(this.club, this.sc, actionId);
  }

  private propose(member: Member, actionId: ActionId, nowMs: number): void {
    const wording = typeof actionId === 'string' ? this.wording(actionId) : null;
    if (!wording) throw new RoomError('bad_request', 'Unknown proposal.');
    const why = this.whyNot(actionId);
    if (why) throw new RoomError('not_allowed', why);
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
    const decision: Decision = {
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
      if (applyInstruction(this.def, this.match, { id: b.id, ...action.instruction })) {
        this.instruction = {
          lineHeight: this.match.teamLine.home,
          decidedBy: { ballotId: b.id, label: b.label, proposerName: decision.proposer, yes, no, clockSec: this.clockSec() },
        };
        this.addLog('tactic', `Approved ${yes}–${no}: ${b.label}. Instruction sent to the players.`);
      }
    } else {
      // Check again at the moment of commitment: the offer may have lapsed while the board voted.
      const result = commit(this.club, this.sc, b.actionId);
      if (result.ok) {
        this.addLog('tactic', `Approved ${yes}–${no}: ${b.label}.`);
        this.afterClubEvents(settleClock(this.club), nowMs);
      } else {
        decision.voided = true;
        b.reason = 'expired';
        this.addLog('vote', `Approved ${yes}–${no}, but it could not be done: ${b.label}. ${result.reason}`);
      }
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

  /** Build the eleven from the decisions and set the passage up. */
  private enterMatchday(): void {
    const next = lineup(this.club, this.sc);
    this.xi = next.xi;
    this.captainId = next.captainId;
    this.phase = 'matchday';
    this.tv = null;
    this.startPassage();
    const changes = Object.entries(next.notes).map(([id, note]) => `${playerById(this.sc, id).name}: ${note}`);
    this.addLog('match', changes.length ? `The eleven is set. ${changes.join(' ')}` : 'The eleven is unchanged.');
  }

  private startPassage(): void {
    this.def = passageFor(this.sc, this.xi, this.captainId);
    this.match = createMatch(this.def);
    this.stats = emptyStats();
    this.run++;
    this.ballot = null;
    this.instruction = { lineHeight: this.sc.club.lineHeight, decidedBy: null };
    this.lastAdvanceMs = null;
    this.carryMs = 0;
    this.phase = 'matchday';
    this.listener?.matchChanged(this.matchStatic(), this.frame());
  }

  /** Advance to wall-clock `nowMs`: meeting clock, clips, ballots and the simulation. */
  advance(nowMs: number): void {
    if (this.ballot && expireBallot(this.ballot, nowMs)) {
      this.settleBallot(nowMs);
      this.listener?.roomChanged();
    }
    this.advanceMeeting(nowMs);
    this.advanceClip(nowMs);
    this.advanceMatch(nowMs);
  }

  private advanceMeeting(nowMs: number): void {
    const meeting = this.phase === 'meeting' || this.phase === 'aftermath';
    // The clock only runs while someone is in the room, so nobody loses the bid by closing a laptop.
    if (!meeting || this.connectedCount() === 0) {
      this.lastMeetingMs = null;
      return;
    }
    if (this.lastMeetingMs === null) {
      this.lastMeetingMs = nowMs;
      return;
    }
    const dt = Math.max(0, nowMs - this.lastMeetingMs);
    this.lastMeetingMs = nowMs;
    this.afterClubEvents(advanceClock(this.club, dt), nowMs);
    const second = Math.floor(this.club.meetingMs / 1000);
    if (second !== this.lastClockSecond) {
      this.lastClockSecond = second;
      this.listener?.roomChanged(); // keeps everyone's countdown honest
      if (second % 10 === 0) this.listener?.dirty();
    }
  }

  private advanceClip(nowMs: number): void {
    const tv = this.tv;
    if (!tv) return;
    const clip = this.world.insights.clips.find((c) => c.id === tv.clipId)!;
    const due = Math.min(clip.frames.length, Math.floor((nowMs - tv.startedAtMs) / CLIP_FRAME_MS) + 1);
    while (tv.sent < due) this.listener?.frame({ ...clip.frames[tv.sent++]!, run: tv.run, phase: 'live' });
    if (tv.sent >= clip.frames.length && nowMs - tv.startedAtMs > clip.frames.length * CLIP_FRAME_MS + 1500) {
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
    let steps = Math.floor(this.carryMs / TICK_MS);
    this.carryMs -= steps * TICK_MS;
    // If the process stalled, resume from now rather than fast-forwarding.
    steps = Math.min(steps, MAX_CATCH_UP_TICKS);
    let changed = false;
    for (let i = 0; i < steps && this.match.phase === 'live'; i++) {
      for (const e of step(this.def, this.match)) {
        addEvent(this.stats, e);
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
      if (this.match.tick % FRAME_EVERY_TICKS === 0 || this.match.phase !== 'live') this.emitFrame();
      if (this.match.tick % CHECKPOINT_EVERY_TICKS === 0) this.listener?.dirty();
    }
    if ((this.match.phase as string) === 'finished') {
      if (this.ballot) {
        // The match ended under an open ballot: it lapses.
        this.ballot.status = 'failed';
        this.ballot.reason = 'expired';
        this.settleBallot(nowMs);
      }
      this.phase = 'review';
      this.addLog('match', `The passage has ended ${this.def.home.shortName} ${this.match.score.home}–${this.match.score.away} ${this.def.away.shortName}.`);
      this.listener?.dirty();
      changed = true;
    }
    if (changed) this.listener?.roomChanged();
  }

  // ----------------------------------------------------------------- views

  clockSec(): number {
    return this.def.startClockSec + this.match.tick / TICKS_PER_SECOND;
  }

  private stamp(): string {
    if (this.phase === 'matchday' || this.phase === 'review') return formatClock(this.clockSec());
    return formatClock(this.club.meetingMs / 1000);
  }

  frame(): MatchFrame {
    return toFrame(this.def, this.match, this.run);
  }

  private emitFrame(): void {
    this.listener?.frame(this.frame());
  }

  matchStatic(): MatchStatic {
    return toStatic(this.def);
  }

  /** What the TV should show a browser that has just connected. */
  screen(): { match: MatchStatic; frame: MatchFrame } {
    if (this.tv) {
      const clip = this.world.insights.clips.find((c) => c.id === this.tv!.clipId)!;
      const frame = clip.frames[Math.min(Math.max(0, this.tv.sent - 1), clip.frames.length - 1)]!;
      return { match: this.world.insights.clipStatic, frame: { ...frame, run: this.tv.run, phase: 'live' } };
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
    const now = this.phase === 'matchday' || this.phase === 'review' ? { xi: this.xi, captainId: this.captainId, notes: lineup(this.club, sc).notes } : lineup(this.club, sc);
    const names = ['Goalkeeper', 'Right-back', 'Centre-back', 'Centre-back', 'Left-back'];
    return names.map((position, slot) => {
      const p = playerById(sc, now.xi[slot]!);
      return { position, number: p.number, name: p.name, captain: p.id === now.captainId, note: now.notes[p.id] ?? '' };
    });
  }

  private review(): ReviewView | null {
    if (this.phase !== 'review') return null;
    const sc = this.sc;
    const def = this.def;
    const st = this.stats;
    const cap = playerById(sc, sc.captainId);
    const slot = sc.xi.indexOf(sc.captainId);
    const starter = playerById(sc, this.xi[slot]!);
    const consequences: string[] = [];
    const by = (d: Decision) => `${d.votes.filter((v) => v.choice === 'yes').length}–${d.votes.filter((v) => v.choice === 'no').length}, proposed by ${d.proposer}`;
    const made = (id: ActionId) => this.decisions.find((d) => d.actionId === id && d.passed && !d.voided);
    const sold = made('bid.accept');
    const signed = made('lead.sign') ?? made('firm.sign');
    if (sold) {
      consequences.push(`The board sold ${cap.name} (${by(sold)}).`);
      consequences.push(signed ? `It signed ${starter.name} (${by(signed)}), who started in his place.` : `Nobody was signed, so ${starter.name} started in his place.`);
    } else {
      const refused = this.decisions.find((d) => d.actionId === 'bid.accept' && !d.passed);
      consequences.push(refused ? `The board voted to keep ${cap.name} (${by(refused)}).` : `The offer for ${cap.name} lapsed without a vote, so he stayed.`);
    }
    const promise = made('promise.make');
    if (promise) {
      const kid = playerById(sc, sc.promise.playerId);
      consequences.push(`${kid.name} was promised a start (${by(promise)}) and ${this.xi.includes(kid.id) ? 'started. Promise kept.' : 'did not start. Promise broken.'}`);
    }
    const h = st.headers[slot] ?? { won: 0, lost: 0 };
    const usual = this.world.insights.byPlayer[cap.id]!.high;
    const usualPct = Math.round((usual.headersWon / Math.max(1, usual.headersWon + usual.headersLost)) * 100);
    consequences.push(
      h.won + h.lost
        ? `${starter.name} won ${h.won} of ${h.won + h.lost} header${h.won + h.lost === 1 ? '' : 's'}.${starter.id === cap.id ? '' : ` ${cap.name} usually wins about ${usualPct}%.`}`
        : `${starter.name} was not asked to contest a header.`,
    );
    consequences.push(
      st.away.throughAttempts
        ? `${def.away.name} tried ${st.away.throughAttempts} ball${st.away.throughAttempts === 1 ? '' : 's'} in behind our line; ${st.away.throughCompleted} reached the runner.`
        : `${def.away.name} never played a ball in behind our line.`,
    );
    if (this.instruction.decidedBy) {
      const d = this.instruction.decidedBy;
      consequences.push(`At ${formatClock(d.clockSec)} the board voted ${d.yes}–${d.no} to ${d.label.toLowerCase()} (proposed by ${d.proposerName}).`);
    }
    const n = (v: number) => String(v);
    return {
      headline: `${def.home.name} ${this.match.score.home}–${this.match.score.away} ${def.away.name}`,
      consequences,
      numbers: [
        { label: 'What the chances were worth (goals)', ours: st.home.xg.toFixed(2), theirs: st.away.xg.toFixed(2) },
        { label: 'Shots', ours: n(st.home.shots), theirs: n(st.away.shots) },
        { label: 'Entries into the final third', ours: n(st.home.thirdEntries), theirs: n(st.away.thirdEntries) },
        { label: 'Entries into the penalty area', ours: n(st.home.boxEntries), theirs: n(st.away.boxEntries) },
        { label: 'Balls in behind tried / reached', ours: `${st.home.throughAttempts} / ${st.home.throughCompleted}`, theirs: `${st.away.throughAttempts} / ${st.away.throughCompleted}` },
        { label: 'Headers won', ours: n(st.home.headersWon), theirs: n(st.away.headersWon) },
      ],
    };
  }

  view(nowMs: number, memberId: string): RoomView {
    const sc = this.sc;
    const c = this.club;
    const me = this.members.find((m) => m.id === memberId);
    const members: MemberView[] = this.members.map((m) => ({ id: m.id, name: m.name, connected: m.connected, seat: m.seat, roles: m.roles }));
    const cap = playerById(sc, sc.captainId);
    const meeting = this.phase === 'meeting' || this.phase === 'aftermath';
    const proposals: ProposalView[] = this.actionsNow().map((actionId) => {
      const w = this.wording(actionId)!;
      let reason = this.whyNot(actionId);
      if (!reason && this.ballot) reason = 'One vote at a time.';
      if (!reason && this.connectedCount() < MIN_VOTERS) reason = 'A vote needs at least two board members online.';
      return { actionId, label: w.label, terms: w.terms, available: !reason, reason };
    });
    const cardById = (id: string) => this.world.evidence.find((e) => e.id === id)!;
    return {
      code: this.code,
      phase: this.phase,
      handover: [
        `${sc.club.name} were champions once. The ground still sells out. The club is two points above relegation and can afford one significant signing.`,
        `${sc.bid.from} have bid ${money(sc.bid.feeK)} for ${cap.name}, the captain. He is ${cap.age}, he organises the defence and he wins the first header. He no longer has the legs when someone gets in behind him.`,
        `You are the board. Each of you runs a department and sees its reports; nobody sees everything. Selling him and signing a replacement are separate votes.`,
      ],
      roles: ROLE_IDS.map((id) => ({ id, title: ROLES[id].title, question: ROLES[id].question(sc), holderId: this.members.find((m) => m.roles.includes(id))?.id ?? null })),
      clockSecondsLeft: !meeting ? null : Math.max(0, Math.ceil(((c.deadlinePassed ? c.closesAtMs : c.deadlineAtMs) - c.meetingMs) / 1000)),
      deals: this.deals(),
      finance: { cashK: c.cashK, wageBillK: wageBill(c, sc), wageBudgetK: sc.club.wageBudgetK, ledger: c.ledger },
      proposals,
      desk: me && this.phase !== 'lobby' ? this.world.evidence.filter((e) => me.roles.includes(e.role)) : [],
      table: this.shared.map((s) => ({ card: cardById(s.evidenceId), sharedById: s.byId })),
      lineup: this.lineupView(),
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
      promises: c.promiseMade ? [`${playerById(sc, sc.promise.playerId).name} starts the next match.`] : [],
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
      saveVersion: 1,
      code: this.code,
      scenarioId: this.sc.id,
      scenarioVersion: this.sc.version,
      phase: this.phase,
      members: this.members.map(({ id, token, name, seat, roles }) => ({ id, token, name, seat, roles })),
      club: this.club,
      xi: this.xi,
      captainId: this.captainId,
      match: this.match,
      run: this.run,
      stats: this.stats,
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

  static fromSave(save: RoomSave, world: RoomWorld, nowMs: number): Room {
    if (save.scenarioId !== world.sc.id || save.scenarioVersion !== world.sc.version) {
      throw new Error(`save ${save.code} is for ${save.scenarioId} v${save.scenarioVersion}, not this scenario`);
    }
    const room = new Room(save.code, world, nowMs, 0);
    room.phase = save.phase;
    room.members = save.members.map((m) => ({ ...m, connected: false, lastPingMs: 0 }));
    room.club = save.club;
    room.xi = save.xi;
    room.captainId = save.captainId;
    room.def = passageFor(world.sc, save.xi, save.captainId);
    room.match = save.match;
    room.run = save.run;
    room.stats = save.stats;
    room.instruction = save.instruction;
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
