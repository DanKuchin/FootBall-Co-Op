import type { EvidenceCard, RoleId } from '@fc/shared';
import { type Insights, type Watch } from './insights';
import { playerById, type RescueScenario } from './scenario';
import type { CardText, Duels, Phrases, Score } from './text';

// The four departments and what lands on each desk. Every report leads with
// the one sentence worth saying out loud; the evidence sits underneath as
// counts ("won 14 of 22"), with how many spells it rests on. Reports only use
// matches that have been played: see insights.ts.
//
// This file decides which reports exist and what each one knows. What a
// report says is written by the room's phrasebook (text/en.ts, `evidence`),
// which is handed the facts below.

/** Everything the reports for the meeting about the bid can say something about. */
export interface MeetingTold {
  bid: { from: string; feeK: number };
  cap: { name: string; age?: number; wageK: number };
  /** The captain's centre-back partner, and the academy centre-back. */
  partner: string;
  kid: { name: string; age?: number };
  /** The two signings, each with a clause in the scenario's own words and what the scouts saw of him. */
  firm: { name: string; from: string; feeK: number; wageK: number; clause: string; seen: Watch };
  lead: { name: string; from: string; feeK: number; wageK: number; clause: string; /** 0..1 that his club lets him go. */ chance: number; seen: Watch };
  cashK: number;
  wageBudgetK: number;
  squadWagesK: number;
  /** Tonight's opponent, the forward they go long to, their two quickest players, and the forward our own long balls are aimed at. */
  opponent: string;
  theirTarget: string;
  theirQuick: [string, string];
  ourTarget: string;
  /** How long one watched spell is, in seconds on the match clock. */
  spellSec: number;
  /** Our December spells with the captain on a high line, the few spent deep, and the academy centre-back's senior minutes. */
  high: Watch;
  deep: Watch;
  successor: Watch;
  /** Tonight's opponent, watched against another side. */
  them: Watch;
}

/** How long a watched spell is, on the match clock. */
const spellSec = (sc: RescueScenario) => sc.passage.durationSec * (sc.passage.clockRate ?? 1);

/** The reports for the meeting about the bid. */
export function buildEvidence(sc: RescueScenario, ins: Insights, t: Phrases): EvidenceCard[] {
  const cap = playerById(sc, sc.captainId);
  const kid = playerById(sc, sc.successorId);
  const target = sc.opponent.players.filter((p) => p.line === 'fwd').sort((a, b) => (b.aerial ?? 0) - (a.aerial ?? 0))[0]!;
  const quick = [...sc.opponent.players].sort((a, b) => b.pace - a.pace).slice(0, 2);
  // The forward our own long balls are aimed at: central, and good in the air (the engine picks him the same way).
  const ourTarget = sc.xi
    .map((id) => playerById(sc, id))
    .filter((p) => p.line === 'fwd')
    .sort((a, b) => Math.abs(a.y - 34) - (a.aerial ?? 0.5) * 4 - (Math.abs(b.y - 34) - (b.aerial ?? 0.5) * 4))[0]!;
  const told: MeetingTold = {
    bid: { from: sc.bid.from, feeK: sc.bid.feeK },
    cap: { name: cap.name, age: cap.age, wageK: cap.wageK ?? 0 },
    partner: playerById(sc, sc.partnerId).name,
    kid: { name: kid.name, age: kid.age },
    firm: { name: sc.firm.player.name, from: sc.firm.from, feeK: sc.firm.feeK, wageK: sc.firm.wageK, clause: sc.firm.clause, seen: ins.firm },
    lead: { name: sc.lead.player.name, from: sc.lead.from, feeK: sc.lead.feeK, wageK: sc.lead.wageK, clause: sc.lead.clause, chance: sc.lead.chance, seen: ins.lead },
    cashK: sc.club.cashK,
    wageBudgetK: sc.club.wageBudgetK,
    squadWagesK: sc.squad.reduce((sum, p) => sum + (p.wageK ?? 0), 0),
    opponent: sc.opponent.name,
    theirTarget: target.name,
    theirQuick: [quick[0]!.name, quick[1]!.name],
    ourTarget: ourTarget.name,
    spellSec: spellSec(sc),
    high: ins.captainHigh,
    deep: ins.captainDeep,
    successor: ins.successor,
    them: ins.castleton,
  };
  const clip = (id: string) => (ins.clips.some((c) => c.id === id) ? id : undefined);
  const e = t.evidence;
  const card = (id: string, role: RoleId, text: CardText, clipId?: string): EvidenceCard => ({ id, role, ...text, ...(clipId ? { clipId } : {}) });

  const all: EvidenceCard[] = [
    card('rec-bid', 'recruitment', e.recBid(told)),
    card('rec-firm', 'recruitment', e.recFirm(told)),
    card('rec-lead', 'recruitment', e.recLead(told)),
    card('rec-money', 'recruitment', e.recMoney(told)),
    card('tac-high', 'tactics', e.tacHigh(told)),
    card('tac-press', 'tactics', e.tacPress(told)),
    card('tac-without', 'tactics', e.tacWithout(told)),
    card('dev-kid', 'development', e.devKid(told)),
    card('dev-promise', 'development', e.devPromise(told)),
    card('ana-prevents', 'analysis', e.anaPrevents(told), clip('header')),
    card('ana-through', 'analysis', e.anaThrough(told), clip('through')),
    card('ana-exposed', 'analysis', e.anaExposed(told), clip('behind')),
  ];
  // One line of evidence behind most headlines: the one a board member would actually repeat. More went unread against a five-minute clock.
  const KEEP: Record<string, number[]> = {
    'rec-firm': [1],
    'rec-lead': [1],
    'tac-high': [0],
    'tac-press': [2],
    'tac-without': [0],
    'dev-kid': [0],
    'dev-promise': [1],
    'ana-prevents': [1],
    'ana-through': [0],
    'ana-exposed': [2],
  };

  // One report per department answers its question; the others wait behind "more" for whoever wants them.
  const LEAD = new Set(['rec-lead', 'tac-without', 'dev-kid', 'ana-prevents']);
  return all.map((c) => ({ ...(KEEP[c.id] ? { ...c, lines: KEEP[c.id]!.map((k) => c.lines[k]!).filter(Boolean) } : c), ...(LEAD.has(c.id) ? {} : { more: true }) }));
}

/** What is known on the club day, after the first match. */
export interface DayFacts {
  cashK: number;
  wageRoomK: number;
  /** The centre-back who started in the captain's place (or the captain). */
  starter: Duels & { name: string };
  kid: Duels & { name: string; played: boolean };
  /** Tuesday's result, the clubs by their three letters. */
  result: Score;
  behindTried: number;
  behindReached: number;
  /** The moment from the first match worth watching again. */
  incident: { clipId: string; clock: string; text: string } | null;
  /** The promise as the minutes have it, if one is due: what was promised and how it was voted, each a whole sentence from the phrasebook's `promise`. */
  promise: { terms: string; voted: string } | null;
  captainAtClub: boolean;
  /** The uncertain signing, if the club can still do it before the team sheet goes in. */
  leadOpen: boolean;
}

/** The same, with what the scenario and the staff add: the names and the watching the reports quote. */
export interface DayTold extends DayFacts {
  captain: string;
  /** Saturday's opponent and its two quickest players; Tuesday's opponent. */
  opponent: string;
  quick: [string, string];
  tuesdayOpponent: string;
  /** Both, watched against another side. */
  them: Watch;
  tuesdayThem: Watch;
  spellSec: number;
  /** The uncertain signing, and how many spells of his anyone has watched. */
  lead: { name: string; from: string; feeK: number; wageK: number; spells: number };
  /** The club whose scout is coming, and what a loan pays if he sees the player and if he does not. */
  loan: { from: string; feeK: number; unseenFeeK: number };
}

/** What the loan pays if their scout did not see him play. */
export const unseenLoanFeeK = (sc: RescueScenario) => sc.loan.unseenFeeK ?? Math.round(sc.loan.feeK * 0.4);

/** One short item per department for the club day, built from what actually happened. */
export function buildDayEvidence(sc: RescueScenario, ins: Insights, f: DayFacts, t: Phrases): EvidenceCard[] {
  const opp = sc.fixtureTwo.opponent;
  const quick = [...opp.players].sort((a, b) => b.pace - a.pace).slice(0, 2);
  const told: DayTold = {
    ...f,
    captain: playerById(sc, sc.captainId).name,
    opponent: opp.name,
    quick: [quick[0]!.name, quick[1]!.name],
    tuesdayOpponent: sc.opponent.name,
    them: ins.northgate,
    tuesdayThem: ins.castleton,
    spellSec: spellSec(sc),
    lead: { name: sc.lead.player.name, from: sc.lead.from, feeK: sc.lead.feeK, wageK: sc.lead.wageK, spells: ins.lead.spells },
    loan: { from: sc.loan.from, feeK: sc.loan.feeK, unseenFeeK: unseenLoanFeeK(sc) },
  };
  const e = t.evidence;
  return [
    // The board sold and waited: whether to finish that business before Saturday is recruitment's to bring.
    // With no deal to do, what recruitment owns this week is the offer its own contacts are about to make.
    { id: 'day-rec', role: 'recruitment', ...(f.leadOpen ? e.dayRecDeal(told) : e.dayRecScout(told)) },
    { id: 'day-tac', role: 'tactics', ...e.dayTac(told) },
    { id: 'day-dev', role: 'development', ...e.dayDev(told) },
    { id: 'day-ana', role: 'analysis', ...e.dayAna(told), clipId: f.incident?.clipId },
  ];
}

/** What is known on the Monday, when a loan offer for the academy centre-back arrives. */
export interface MondayFacts {
  promise: 'none' | 'kept' | 'broken';
  /** How the promise was voted, if the board made one. */
  promiseVote: { yes: number; no: number; proposer: string } | null;
  playedSaturday: boolean;
  /** His Saturday, as counts. */
  duels: Duels;
  centreBacksLeft: number;
  cashK: number;
  incident: { clipId: string; clock: string; text: string } | null;
  /** What the loan pays, which depends on whether their scout saw him on Saturday. */
  loanFeeK: number;
  /** The clock times recruitment noted during Saturday's match. */
  notes: string[];
}

/** The same, with the names from the scenario. */
export interface MondayTold extends MondayFacts {
  /** The academy centre-back. */
  kid: string;
  /** Saturday's opponent. */
  opponent: string;
  /** The offer: `pitch` is a whole sentence in the scenario's own words, `feeK` what it pays for a player their scout has seen. */
  loan: { from: string; until: string; pitch: string; feeK: number };
}

/**
 * One item per department for the loan decision. The player's own position
 * depends on what the board did with its promise, and the report says so.
 */
export function buildMondayEvidence(sc: RescueScenario, f: MondayFacts, t: Phrases): EvidenceCard[] {
  const told: MondayTold = {
    ...f,
    kid: playerById(sc, sc.promise.playerId).name,
    opponent: sc.fixtureTwo.opponent.name,
    loan: { from: sc.loan.from, until: sc.loan.until, pitch: sc.loan.pitch, feeK: sc.loan.feeK },
  };
  const e = t.evidence;
  return [
    { id: 'mon-dev', role: 'development', ...e.monDev(told) },
    { id: 'mon-rec', role: 'recruitment', ...e.monRec(told) },
    { id: 'mon-tac', role: 'tactics', ...e.monTac(told) },
    { id: 'mon-ana', role: 'analysis', ...e.monAna(told), clipId: f.incident?.clipId },
  ];
}
