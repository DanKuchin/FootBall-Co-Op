import { randomBytes, timingSafeEqual } from 'node:crypto';
import {
  ACTIONS,
  MAX_MEMBERS,
  MIN_VOTERS,
  PING_MIN_INTERVAL_MS,
  PITCH_LENGTH,
  PITCH_WIDTH,
  TICKS_PER_SECOND,
  cleanName,
  formatClock,
  type ActionId,
  type ActiveInstructionView,
  type CalloutView,
  type ClientMessage,
  type ErrorCode,
  type LogEntry,
  type LogKind,
  type MatchFrame,
  type MatchStatic,
  type MemberView,
  type PingView,
  type RoomView,
  type TeamId,
  type TeamView,
  type VoteChoice,
} from '@fc/shared';
import { applyInstruction, createMatch, kickOff, playerDef, step, toFrame, type MatchState, type PassageDef, type TeamDef } from '@fc/sim';
import { castVote, expireBallot, openBallot, tally, type Ballot } from './ballot';

const TICK_MS = 1000 / TICKS_PER_SECOND;
const FRAME_EVERY_TICKS = 2;
const MAX_CATCH_UP_TICKS = 10;
const LOG_LIMIT = 60;

export interface Member {
  id: string;
  token: string;
  name: string;
  connected: boolean;
  seat: number;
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
  /** Membership, ballot, instruction or log changed. */
  roomChanged(): void;
  frame(frame: MatchFrame): void;
  ping(ping: PingView): void;
  callout(callout: CalloutView): void;
}

/**
 * One private room: its members, the live match and the current ballot.
 * The room owns the truth. It knows nothing about sockets; the transport
 * calls in with intentions and listens for confirmed state.
 */
export class Room {
  readonly members: Member[] = [];
  ballot: Ballot | null = null;
  lastBallot: Ballot | null = null;
  match: MatchState;
  /** Increments when the passage is restarted, so clients drop stale frames. */
  run = 1;
  lastActiveMs: number;

  private log: LogEntry[] = [];
  private logSeq = 0;
  private ballotSeq = 0;
  private instruction: ActiveInstructionView;
  private lastAdvanceMs: number | null = null;
  private carryMs = 0;
  private listener: RoomListener | null = null;

  constructor(
    readonly code: string,
    readonly def: PassageDef,
    nowMs: number,
  ) {
    this.match = createMatch(def);
    this.instruction = { lineHeight: def.home.lineHeight, decidedBy: null };
    this.lastActiveMs = nowMs;
  }

  setListener(l: RoomListener | null): void {
    this.listener = l;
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
      lastPingMs: 0,
    };
    this.members.push(member);
    this.addLog('room', `${name} joined the board.`);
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

  // ------------------------------------------------------------ intentions

  handle(memberId: string, msg: ClientMessage, nowMs: number): void {
    const member = this.members.find((m) => m.id === memberId);
    if (!member) throw new RoomError('bad_identity', 'Unknown member.');
    this.lastActiveMs = nowMs;
    switch (msg.type) {
      case 'kick_off':
        return this.kickOff(member, nowMs);
      case 'restart_passage':
        return this.restart(member);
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

  private kickOff(member: Member, nowMs: number): void {
    if (!kickOff(this.match)) return; // already under way: a repeat is harmless
    this.lastAdvanceMs = nowMs;
    this.carryMs = 0;
    this.addLog('match', `${member.name} started the passage.`);
    this.emitFrame();
    this.listener?.roomChanged();
  }

  private restart(member: Member): void {
    this.match = createMatch(this.def);
    this.run++;
    this.ballot = null;
    this.lastBallot = null;
    this.instruction = { lineHeight: this.def.home.lineHeight, decidedBy: null };
    this.lastAdvanceMs = null;
    this.carryMs = 0;
    this.addLog('match', `${member.name} reset the passage.`);
    this.emitFrame();
    this.listener?.roomChanged();
  }

  /** Point at a spot on the pitch. Routine, individual, and never stored. */
  private ping(member: Member, x: number, y: number, nowMs: number): void {
    if (!Number.isFinite(x) || !Number.isFinite(y)) throw new RoomError('bad_request', 'Bad pitch position.');
    if (nowMs - member.lastPingMs < PING_MIN_INTERVAL_MS) return; // too fast: drop quietly
    member.lastPingMs = nowMs;
    const clampTo = (v: number, max: number) => Math.round(Math.min(max, Math.max(0, v)) * 10) / 10;
    this.listener?.ping({ memberId: member.id, seat: member.seat, x: clampTo(x, PITCH_LENGTH), y: clampTo(y, PITCH_WIDTH) });
  }

  private propose(member: Member, actionId: ActionId, nowMs: number): void {
    const action = Object.hasOwn(ACTIONS, actionId) ? ACTIONS[actionId] : undefined;
    if (!action) throw new RoomError('bad_request', 'Unknown proposal.');
    if (this.match.phase !== 'live') throw new RoomError('not_allowed', 'Proposals open once the match is under way.');
    if (this.ballot) throw new RoomError('not_allowed', 'Another vote is already open.');
    const ins = action.instruction;
    if (this.match.teamLine[ins.team] === ins.value) {
      throw new RoomError('not_allowed', 'That is already the current plan.');
    }
    const eligible = this.members.filter((m) => m.connected).map((m) => m.id);
    if (!eligible.includes(member.id)) eligible.push(member.id);
    if (eligible.length < MIN_VOTERS) {
      throw new RoomError('not_allowed', 'A vote needs at least two board members online.');
    }
    this.ballot = openBallot({
      id: `${this.code}-${this.run}-${++this.ballotSeq}`,
      actionId,
      proposerId: member.id,
      eligible,
      nowMs,
      clockSec: this.clockSec(),
    });
    this.addLog('vote', `${member.name} proposed: ${action.label}.`);
    this.settleBallot();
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
    this.settleBallot();
    this.listener?.roomChanged();
  }

  /** If the open ballot has been decided, act on it exactly once and file it. */
  private settleBallot(): void {
    const b = this.ballot;
    if (!b || b.status === 'open') return;
    const { yes, no } = tally(b);
    if (b.status === 'passed') {
      const action = ACTIONS[b.actionId];
      const applied = applyInstruction(this.def, this.match, { id: b.id, ...action.instruction });
      if (applied) {
        const proposer = this.members.find((m) => m.id === b.proposerId);
        this.instruction = {
          lineHeight: this.match.teamLine.home,
          decidedBy: {
            ballotId: b.id,
            label: b.label,
            proposerName: proposer?.name ?? 'Unknown',
            yes,
            no,
            clockSec: this.clockSec(),
          },
        };
        this.addLog('tactic', `Approved ${yes}–${no}: ${b.label}. Instruction sent to the players.`);
      }
    } else {
      const why = b.reason === 'expired' ? 'Vote expired' : `Not approved ${yes}–${no}`;
      this.addLog('vote', `${why}: ${b.label}. The current plan stays.`);
    }
    this.lastBallot = b;
    this.ballot = null;
  }

  // ----------------------------------------------------------------- clock

  /** Advance to wall-clock `nowMs`: step the simulation and expire ballots. */
  advance(nowMs: number): void {
    if (this.ballot && expireBallot(this.ballot, nowMs)) {
      this.settleBallot();
      this.listener?.roomChanged();
    }
    if (this.match.phase !== 'live') {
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
        if (e.type === 'goal') {
          const team = e.team === 'home' ? this.def.home : this.def.away;
          this.addLog('goal', `Goal for ${team.name}: ${playerDef(this.def, e.scorer).name}. ${this.def.home.shortName} ${this.match.score.home}–${this.match.score.away} ${this.def.away.shortName}.`);
          this.listener?.callout({ kind: 'goal', team: e.team, player: e.scorer, run: this.run, tick: e.tick });
          changed = true;
        } else if (e.type === 'shotEnd' && e.outcome !== 'goal') {
          const team: TeamId = e.by < 11 ? 'home' : 'away';
          this.listener?.callout({ kind: e.outcome, team, player: e.by, run: this.run, tick: e.tick });
        } else if (e.type === 'finished') {
          this.addLog('match', 'The passage has ended.');
          changed = true;
        }
      }
      if (this.match.tick % FRAME_EVERY_TICKS === 0 || this.match.phase !== 'live') this.emitFrame();
    }
    if (this.ballot && this.match.phase !== 'live') {
      // The match ended under an open ballot: it lapses.
      this.ballot.status = 'failed';
      this.ballot.reason = 'expired';
      this.settleBallot();
      changed = true;
    }
    if (changed) this.listener?.roomChanged();
  }

  // ----------------------------------------------------------------- views

  clockSec(): number {
    return this.def.startClockSec + this.match.tick / TICKS_PER_SECOND;
  }

  frame(): MatchFrame {
    return toFrame(this.def, this.match, this.run);
  }

  private emitFrame(): void {
    this.listener?.frame(this.frame());
  }

  view(nowMs: number): RoomView {
    const members: MemberView[] = this.members.map((m) => ({ id: m.id, name: m.name, connected: m.connected, seat: m.seat }));
    return {
      code: this.code,
      members,
      ballot: this.ballot,
      lastBallot: this.lastBallot,
      instruction: this.instruction,
      log: this.log,
      serverNowMs: nowMs,
    };
  }

  matchStatic(): MatchStatic {
    return {
      passageId: this.def.id,
      scenarioVersion: this.def.version,
      title: this.def.title,
      startClockSec: this.def.startClockSec,
      endClockSec: this.def.startClockSec + this.def.durationSec,
      home: teamView('home', this.def.home),
      away: teamView('away', this.def.away),
    };
  }

  private addLog(kind: LogKind, text: string): void {
    this.log = [...this.log, { seq: ++this.logSeq, clockSec: this.clockSec(), kind, text }].slice(-LOG_LIMIT);
  }

  /** For tests and diagnostics. */
  logText(): string[] {
    return this.log.map((l) => `${formatClock(l.clockSec)} ${l.text}`);
  }
}

function teamView(id: TeamId, t: TeamDef): TeamView {
  return {
    id,
    name: t.name,
    shortName: t.shortName,
    kit: t.kit,
    players: t.players.map((p) => ({ number: p.number, name: p.name, line: p.line, captain: !!p.captain })),
  };
}
