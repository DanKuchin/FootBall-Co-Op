import { money, type ActionId, type TrainingId } from '@fc/shared';
import { buildPassage, type PassageDef } from '@fc/sim';
import { playerById, type RescueScenario } from './scenario';

// The club's books and the deals on the table. Pure functions over plain
// data: every commitment is checked and applied in one step, and the same
// state always produces the same eleven.

export interface ClubState {
  cashK: number;
  /** Squad ids currently at the club. */
  roster: string[];
  bid: 'open' | 'accepted' | 'expired';
  firm: 'open' | 'signed' | 'expired';
  lead: 'unknown' | 'available' | 'gone' | 'signed' | 'expired';
  /** Decided when the save was created; nobody sees it before his club answers. */
  leadWillBeAvailable: boolean;
  /** The promise of a start in the second match: not made, made and due, then kept or broken. */
  promise: 'none' | 'made' | 'kept' | 'broken';
  /** What the player said when the promise was kept or broken. */
  promiseResponse: string;
  /** The loan offer for him after the second match, and where he stands once the week is over. */
  loan: 'none' | 'offered' | 'accepted' | 'declined';
  /** How the week left him: his words and a one-word standing a later decision can read. */
  playerStanding: '' | 'committed' | 'settled' | 'unsettled' | 'away' | 'away-strained';
  playerLastWord: string;
  /** The week's training focus, chosen on the club day. */
  training: TrainingId | null;
  /** The club day between the fixtures: how long its clock has run and when the team sheet is due. */
  dayMs: number;
  dayClosesAtMs: number;
  /** How long the meeting clock has run. It only runs while someone is in the room. */
  meetingMs: number;
  deadlineAtMs: number;
  leadNewsAtMs: number;
  closesAtMs: number;
  /** The deadline has passed (or the board called it). */
  deadlinePassed: boolean;
  /** The meeting is over. */
  closed: boolean;
  ledger: Array<{ label: string; amountK: number }>;
  /** How far the supporters are behind the board, 0 to 100, and the last things their trust said. */
  trust: number;
  said: Array<{ delta: number; text: string }>;
  /** Decides the other clubs' results this week. */
  rivalSeed: number;
}

export type ClubEvent = 'deadline' | 'leadNews' | 'closed';

export function newClub(sc: RescueScenario, roll: number): ClubState {
  const deadlineAtMs = sc.bid.deadlineSec * 1000;
  const leadNewsAtMs = deadlineAtMs + sc.lead.newsDelaySec * 1000;
  return {
    cashK: sc.club.cashK,
    trust: sc.standing.trust,
    said: [],
    rivalSeed: Math.floor(roll * 1_000_003) + 17,
    roster: sc.squad.map((p) => p.id),
    bid: 'open',
    firm: 'open',
    lead: 'unknown',
    leadWillBeAvailable: roll < sc.lead.chance,
    promise: 'none',
    promiseResponse: '',
    loan: 'none',
    playerStanding: '',
    playerLastWord: '',
    training: null,
    dayMs: 0,
    dayClosesAtMs: sc.fixtureTwo.daySec * 1000,
    meetingMs: 0,
    deadlineAtMs,
    leadNewsAtMs,
    closesAtMs: leadNewsAtMs + sc.lead.windowSec * 1000,
    deadlinePassed: false,
    closed: false,
    ledger: [{ label: 'Transfer funds at the start of the window', amountK: sc.club.cashK }],
  };
}

export function wageBill(club: ClubState, sc: RescueScenario): number {
  return club.roster.reduce((sum, id) => sum + (playerById(sc, id).wageK ?? 0), 0);
}

function affordable(club: ClubState, sc: RescueScenario, feeK: number, wageK: number): string {
  if (club.cashK < feeK) return `We have ${money(club.cashK)} and the fee is ${money(feeK)}.`;
  const bill = wageBill(club, sc) + wageK;
  if (bill > sc.club.wageBudgetK) {
    return `Wages would be ${money(bill)} a week against a budget of ${money(sc.club.wageBudgetK)}.`;
  }
  return '';
}

/** Why this commitment cannot be made right now, or '' if it can. */
export function blocker(club: ClubState, sc: RescueScenario, action: ActionId): string {
  switch (action) {
    case 'bid.accept':
      if (club.bid === 'accepted') return 'The sale is already agreed.';
      if (club.bid === 'expired') return `${sc.bid.from} withdrew the offer at the deadline.`;
      return '';
    case 'firm.sign':
      if (club.firm === 'signed') return 'He has already signed.';
      if (club.firm === 'expired') return 'The deal lapsed at the deadline.';
      return affordable(club, sc, sc.firm.feeK, sc.firm.wageK);
    case 'lead.sign':
      if (club.lead === 'unknown') return `${sc.lead.from} have not answered yet.`;
      if (club.lead === 'gone') return `${sc.lead.from} decided to keep him.`;
      if (club.lead === 'signed') return 'He has already signed.';
      if (club.lead === 'expired') return 'We left it too late.';
      return affordable(club, sc, sc.lead.feeK, sc.lead.wageK);
    case 'promise.make':
      if (club.promise !== 'none') return 'The promise has already been made.';
      if (!club.roster.includes(sc.promise.playerId)) return 'He is no longer at the club.';
      return '';
    case 'meeting.close':
      return '';
    default:
      return 'Not a club decision.';
  }
}

/**
 * Apply a commitment the board has approved. Checks again at the moment of
 * commitment (the offer may have lapsed during the vote) and changes cash,
 * roster and deal status together or not at all.
 */
export function commit(club: ClubState, sc: RescueScenario, action: ActionId): { ok: boolean; reason: string } {
  const reason = blocker(club, sc, action);
  if (reason) return { ok: false, reason };
  const captain = playerById(sc, sc.captainId);
  switch (action) {
    case 'bid.accept':
      club.cashK += sc.bid.feeK;
      club.roster = club.roster.filter((id) => id !== sc.captainId);
      club.bid = 'accepted';
      club.ledger.push({ label: `${captain.name} sold to ${sc.bid.from}`, amountK: sc.bid.feeK });
      break;
    case 'firm.sign':
      club.cashK -= sc.firm.feeK;
      club.roster = [...club.roster, sc.firm.player.id];
      club.firm = 'signed';
      club.ledger.push({ label: `${sc.firm.player.name} signed from ${sc.firm.from}`, amountK: -sc.firm.feeK });
      break;
    case 'lead.sign':
      club.cashK -= sc.lead.feeK;
      club.roster = [...club.roster, sc.lead.player.id];
      club.lead = 'signed';
      club.ledger.push({ label: `${sc.lead.player.name} signed from ${sc.lead.from}`, amountK: -sc.lead.feeK });
      break;
    case 'promise.make':
      club.promise = 'made';
      break;
    case 'meeting.close':
      if (club.deadlinePassed) club.closesAtMs = club.meetingMs;
      else {
        // Call the deadline now: everything after it moves up by the same amount.
        const shift = club.deadlineAtMs - club.meetingMs;
        club.deadlineAtMs -= shift;
        club.leadNewsAtMs -= shift;
        club.closesAtMs -= shift;
      }
      break;
  }
  return { ok: true, reason: '' };
}

/** Run the meeting clock forward and report what happened. */
export function advanceClock(club: ClubState, dtMs: number): ClubEvent[] {
  club.meetingMs += dtMs;
  return settleClock(club);
}

/** Apply whatever the meeting clock has reached. Safe to call at any time. */
export function settleClock(club: ClubState): ClubEvent[] {
  const events: ClubEvent[] = [];
  if (!club.deadlinePassed && club.meetingMs >= club.deadlineAtMs) {
    club.deadlinePassed = true;
    if (club.bid === 'open') club.bid = 'expired';
    if (club.firm === 'open') club.firm = 'expired';
    events.push('deadline');
  }
  if (club.lead === 'unknown' && club.meetingMs >= club.leadNewsAtMs) {
    club.lead = club.leadWillBeAvailable ? 'available' : 'gone';
    events.push('leadNews');
  }
  if (!club.closed && club.meetingMs >= club.closesAtMs) {
    club.closed = true;
    if (club.lead === 'available' || club.lead === 'unknown') club.lead = 'expired';
    events.push('closed');
  }
  return events;
}

export interface Lineup {
  xi: string[];
  captainId: string;
  /** Why a player is in the side, by squad id, when the board's decisions put him there. */
  notes: Record<string, string>;
}

/** The eleven for the first match, which follows from the board's transfer decisions. */
export function lineup(club: ClubState, sc: RescueScenario): Lineup {
  const xi = [...sc.xi];
  const notes: Record<string, string> = {};
  const captain = playerById(sc, sc.captainId);
  const captainSlot = xi.indexOf(sc.captainId);
  const hasCaptain = club.roster.includes(sc.captainId);
  if (!hasCaptain) {
    if (club.lead === 'signed') {
      xi[captainSlot] = sc.lead.player.id;
      notes[sc.lead.player.id] = `Signed from ${sc.lead.from} to replace ${captain.name}.`;
    } else if (club.firm === 'signed') {
      xi[captainSlot] = sc.firm.player.id;
      notes[sc.firm.player.id] = `Signed from ${sc.firm.from} to replace ${captain.name}.`;
    } else {
      xi[captainSlot] = sc.successorId;
      notes[sc.successorId] = `Starts because ${captain.name} was sold and nobody was signed.`;
    }
  }
  const captainId = hasCaptain ? sc.captainId : sc.viceCaptainId;
  if (!hasCaptain) notes[sc.viceCaptainId] = `Takes the armband now ${captain.name} has gone.`;
  return { xi, captainId, notes };
}

/** The passage for a fixture with a given eleven, and for the second match the week's fitness and training. */
export function passageFor(
  sc: RescueScenario,
  fixture: 1 | 2,
  xi: string[],
  captainId: string,
  extras: { freshness?: Record<string, number>; training?: TrainingId | null } = {},
): PassageDef {
  const two = fixture === 2;
  return buildPassage({
    id: sc.id,
    version: sc.version,
    title: two ? sc.fixtureTwo.title : sc.title,
    // How to build up is Tuesday's instruction, against a side that presses. Nobody has told the team anything for Saturday.
    club: two ? { ...sc.club, buildup: undefined } : sc.club,
    squad: [...sc.squad, sc.firm.player, sc.lead.player],
    baseXi: sc.xi,
    xi,
    captainId,
    opponent: two ? sc.fixtureTwo.opponent : sc.opponent,
    passage: two ? sc.fixtureTwo.passage : sc.passage,
    freshness: extras.freshness,
    training: extras.training === 'restDefence' ? { restDefence: true } : extras.training === 'buildup' ? { passError: 0.6 } : undefined,
  });
}

export const TRAINING: Record<TrainingId, { label: string; terms: string }> = {
  recovery: {
    label: 'Train for recovery',
    terms: 'A light week. Tired legs get most of their pace back for Saturday. Nothing else is worked on.',
  },
  restDefence: {
    label: 'Train rest defence',
    terms: 'When we have the ball the back four holds a few metres deeper and does not step up the moment it is lost. Fewer runs in behind us; a little less support for the attack.',
  },
  buildup: {
    label: 'Train playing out',
    terms: 'Work on moving the ball through a packed defence: fewer passes given away, a little more created. Does nothing for tired legs or for the space behind us.',
  },
};
