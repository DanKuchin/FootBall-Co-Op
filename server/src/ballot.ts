import {
  BALLOT_DURATION_MS,
  passThreshold,
  type ActionId,
  type BallotView,
  type VoteChoice,
} from '@fc/shared';

// Formal vote rules. Pure functions over a plain object so they are easy to test.
//  - The ballot shows the exact action.
//  - The proposer's vote counts as one yes.
//  - Eligible voters and the threshold are fixed when the ballot opens, so a
//    later disconnect can never turn an insufficient tally into approval.
//  - Votes are final. A tie, a rejection or an expiry keeps the existing plan.

export type Ballot = BallotView;

export function openBallot(opts: {
  id: string;
  actionId: ActionId;
  /** The exact wording shown to voters. */
  label: string;
  terms: string;
  proposerId: string;
  eligible: string[];
  nowMs: number;
  durationMs?: number;
  clockSec: number;
  sway?: string[];
}): Ballot {
  return {
    sway: opts.sway,
    id: opts.id,
    actionId: opts.actionId,
    label: opts.label,
    terms: opts.terms,
    proposerId: opts.proposerId,
    eligible: [...opts.eligible],
    threshold: passThreshold(opts.eligible.length),
    votes: { [opts.proposerId]: 'yes' },
    status: 'open',
    openedAtMs: opts.nowMs,
    expiresAtMs: opts.nowMs + (opts.durationMs ?? BALLOT_DURATION_MS),
    openedClockSec: opts.clockSec,
  };
}

export function tally(b: Ballot): { yes: number; no: number } {
  let yes = 0;
  let no = 0;
  for (const v of Object.values(b.votes)) v === 'yes' ? yes++ : no++;
  return { yes, no };
}

export type VoteResult = 'recorded' | 'duplicate' | 'closed' | 'not_eligible' | 'already_voted';

/** Record one vote and resolve the ballot if the result is now certain. */
export function castVote(b: Ballot, memberId: string, choice: VoteChoice): VoteResult {
  if (b.status !== 'open') return 'closed';
  if (!b.eligible.includes(memberId)) return 'not_eligible';
  const prior = b.votes[memberId];
  if (prior) return prior === choice ? 'duplicate' : 'already_voted';
  b.votes[memberId] = choice;
  resolve(b);
  return 'recorded';
}

function resolve(b: Ballot): void {
  const { yes, no } = tally(b);
  if (yes >= b.threshold) {
    b.status = 'passed';
    b.reason = 'threshold';
  } else if (b.eligible.length - no < b.threshold) {
    // Not enough voters left to reach the threshold (includes a 2-2 split).
    b.status = 'failed';
    b.reason = 'cannot-pass';
  }
}

/** Returns true if the ballot expired on this call. */
export function expireBallot(b: Ballot, nowMs: number): boolean {
  if (b.status !== 'open' || nowMs < b.expiresAtMs) return false;
  b.status = 'failed';
  b.reason = 'expired';
  return true;
}
