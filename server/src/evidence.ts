import { money, type EvidenceCard, type RoleId } from '@fc/shared';
import { type Insights, type Sample } from './insights';
import { playerById, type RescueScenario } from './scenario';

// The four departments and what lands on each desk. Reports are written from
// the staff's numbers (see insights.ts) and say how much they rest on.

export const ROLES: Record<RoleId, { title: string; question: (sc: RescueScenario) => string }> = {
  recruitment: {
    title: 'Recruitment and contracts',
    question: (sc) => `What could ${playerById(sc, sc.captainId).name}'s fee actually buy before the deadline?`,
  },
  tactics: {
    title: 'First-team tactics',
    question: (sc) => `How would we defend with ${playerById(sc, sc.captainId).name}, and how without him?`,
  },
  development: {
    title: 'Player development',
    question: () => 'Could someone already at the club take his minutes?',
  },
  analysis: {
    title: 'Opposition analysis',
    question: (sc) => `What does ${playerById(sc, sc.captainId).name} still prevent, and where do opponents expose him?`,
  },
};

const per = (total: number, runs: number, digits = 1) => (total / Math.max(1, runs)).toFixed(digits);
const pct = (won: number, lost: number) => (won + lost ? `${Math.round((won / (won + lost)) * 100)}%` : 'no data');
const headers = (s: Sample) => `${pct(s.headersWon, s.headersLost)} (${s.headersWon} of ${s.headersWon + s.headersLost})`;
let spell = 'four-minute';
const basis = (s: Sample, what: string) =>
  s.runs >= 20 ? `From ${s.runs} watched ${spell} spells ${what}.` : `Thin: only ${s.runs} watched ${spell} spells ${what}. Treat every number as a guess.`;

export function buildEvidence(sc: RescueScenario, insights: Insights): EvidenceCard[] {
  spell = sc.passage.durationSec >= 120 ? `${Math.round(sc.passage.durationSec / 60)}-minute` : `${sc.passage.durationSec}-second`;
  const cap = playerById(sc, sc.captainId);
  const firm = sc.firm.player;
  const lead = sc.lead.player;
  const kid = playerById(sc, sc.successorId);
  const target = sc.opponent.players.filter((p) => p.line === 'fwd').sort((a, b) => (b.aerial ?? 0) - (a.aerial ?? 0))[0]!;
  const quick = [...sc.opponent.players].sort((a, b) => b.pace - a.pace).slice(0, 2);
  const iCap = insights.byPlayer[cap.id]!;
  const iFirm = insights.byPlayer[firm.id]!;
  const iLead = insights.byPlayer[lead.id]!;
  const iKid = insights.byPlayer[kid.id]!;
  const squadWages = sc.squad.reduce((sum, p) => sum + (p.wageK ?? 0), 0);
  const clip = (id: string) => (insights.clips.some((c) => c.id === id) ? id : undefined);

  const cards: EvidenceCard[] = [
    // ---- Recruitment
    {
      id: 'rec-bid',
      role: 'recruitment',
      title: `The offer for ${cap.name}`,
      lines: [
        `${sc.bid.from} will pay ${money(sc.bid.feeK)} now. They will not wait past the deadline and they will not come back.`,
        `He earns ${money(cap.wageK ?? 0)} a week, the highest wage at the club. That leaves the bill if he goes.`,
        `He is ${cap.age}. Nobody will offer this much for him again.`,
      ],
      basis: 'Written offer, checked by the secretary.',
    },
    {
      id: 'rec-firm',
      role: 'recruitment',
      title: `${firm.name}: the deal we can do today`,
      lines: [
        `${sc.firm.from} accept ${money(sc.firm.feeK)}. He wants ${money(sc.firm.wageK)} a week. ${sc.firm.clause}`,
        `We have the cash for him either way. The wages are the problem: with ${cap.name} still here the bill would be ${money(squadWages + sc.firm.wageK)} a week against a budget of ${money(sc.club.wageBudgetK)}.`,
        'His agent wants an answer by the same deadline. After that he signs elsewhere.',
      ],
      basis: 'Terms agreed in writing with club and agent.',
    },
    {
      id: 'rec-lead',
      role: 'recruitment',
      title: `${lead.name}: the one we want`,
      lines: [
        `${money(sc.lead.feeK)} and ${money(sc.lead.wageK)} a week. We cannot pay that fee unless ${cap.name} is sold first.`,
        sc.lead.clause,
        `Our contact thinks it is about ${Math.round(sc.lead.chance * 100)}–${Math.round((1 - sc.lead.chance) * 100)} whether they let him go. If we wait for him we will have passed on ${firm.name}.`,
      ],
      basis: 'One phone call with one contact. Nothing in writing.',
    },
    {
      id: 'rec-money',
      role: 'recruitment',
      title: 'What each path leaves us',
      lines: [
        `Keep ${cap.name}: ${money(sc.club.cashK)} in the bank, wage bill ${money(squadWages)} of ${money(sc.club.wageBudgetK)}.`,
        `Sell and sign ${firm.name}: ${money(sc.club.cashK + sc.bid.feeK - sc.firm.feeK)} in the bank, wage bill ${money(squadWages - (cap.wageK ?? 0) + sc.firm.wageK)}.`,
        `Sell and land ${lead.name}: ${money(sc.club.cashK + sc.bid.feeK - sc.lead.feeK)} in the bank, wage bill ${money(squadWages - (cap.wageK ?? 0) + sc.lead.wageK)}.`,
        `Sell and sign nobody: ${money(sc.club.cashK + sc.bid.feeK)} in the bank, and ${kid.name} plays.`,
      ],
      basis: 'The accounts as they stand today.',
    },

    // ---- Tactics
    {
      id: 'tac-with',
      role: 'tactics',
      title: `Defending with ${cap.name}`,
      lines: [
        `High line: they try ${per(iCap.high.behindTried, iCap.high.runs)} balls in behind per spell, and get into our third ${per(iCap.high.thirdEntries, iCap.high.runs)} times. The chances they made were worth about ${per(iCap.high.xgAgainst, iCap.high.runs, 2)} of a goal.`,
        `Deep line: nothing in behind, but they get into our third ${per(iCap.deep.thirdEntries, iCap.deep.runs)} times and take ${per(iCap.deep.shotsAgainst, iCap.deep.runs)} shots. Their chances were worth about ${per(iCap.deep.xgAgainst, iCap.deep.runs, 2)} of a goal.`,
        'When he calls the line, the other three move with him. Watch how quickly they turn when a ball goes over the top.',
      ],
      basis: basis(iCap.high, 'with him in the side'),
    },
    {
      id: 'tac-without',
      role: 'tactics',
      title: `Defending with ${firm.name} instead`,
      lines: [
        `High line: ${per(iFirm.high.behindTried, iFirm.high.runs)} balls in behind tried per spell (${per(iFirm.high.behindCompleted, iFirm.high.runs, 2)} reach the runner). Their chances were worth about ${per(iFirm.high.xgAgainst, iFirm.high.runs, 2)} of a goal.`,
        `Deep line: ${per(iFirm.deep.shotsAgainst, iFirm.deep.runs)} shots against, chances worth about ${per(iFirm.deep.xgAgainst, iFirm.deep.runs, 2)} of a goal.`,
        `He is quicker than ${cap.name} over the ground. Nobody else in that back four organises it, so expect the line to be less tidy and slower to react.`,
      ],
      basis: basis(iFirm.high, 'of the same eleven with him at centre-back'),
    },
    {
      id: 'tac-shapes',
      role: 'tactics',
      title: 'High line or deep line: what each costs',
      lines: [
        `Going forward, our chances are worth about ${per(iCap.high.xgFor, iCap.high.runs, 2)} of a goal per spell from a high line and ${per(iCap.deep.xgFor, iCap.deep.runs, 2)} from a deep one.`,
        `Dropping deep takes away the ball in behind. It also hands them ${per(iCap.deep.thirdEntries - iCap.high.thirdEntries, iCap.high.runs)} more entries into our third each spell, and more crosses to defend.`,
        'A deep line asks more of whoever is heading the ball away. A high line asks more of whoever has to turn and run.',
      ],
      basis: basis(iCap.high, 'at each line height'),
    },

    // ---- Development
    {
      id: 'dev-kid',
      role: 'development',
      title: `${kid.name}: what we actually know`,
      lines: [
        `He is ${kid.age} and has played very little senior football. He is the quickest defender at the club.`,
        `In the air he has won ${headers(iKid.high)} of his headers against a centre forward of this size. ${cap.name} wins ${pct(iCap.high.headersWon, iCap.high.headersLost)}.`,
        `With him at centre-back their chances were worth about ${per(iKid.high.xgAgainst, iKid.high.runs, 2)} of a goal a spell, against ${per(iCap.high.xgAgainst, iCap.high.runs, 2)} with ${cap.name}. That gap could be noise.`,
      ],
      basis: basis(iKid.high, 'with him at centre-back'),
    },
    {
      id: 'dev-promise',
      role: 'development',
      title: 'What he needs from us',
      lines: [
        'He will not improve on the bench, and one more passage of him will tell us more than this whole report.',
        `The board can promise him a start in the next match. If ${cap.name} stays, that means leaving out ${playerById(sc, sc.partnerId).name}.`,
        'A promise goes in the minutes. He will know if we break it, and so will the supporters.',
      ],
      basis: 'Conversation with the player and the academy coach.',
    },
    {
      id: 'dev-default',
      role: 'development',
      title: 'If we sell and nobody arrives',
      lines: [
        `${kid.name} starts whether we promised it or not: he is the only other centre-back we have.`,
        `That is the real risk in waiting for ${lead.name}. It is also the cheapest way to find out if ${kid.name} is ready.`,
      ],
      basis: 'The squad list.',
    },

    // ---- Analysis
    {
      id: 'ana-prevents',
      role: 'analysis',
      title: `What ${cap.name} still prevents`,
      lines: [
        `Their keeper kicks long to ${target.name} more than half the time. ${cap.name} wins ${headers(iCap.high)} of those first headers.`,
        `${firm.name} wins ${headers(iFirm.high)} in the same matches. ${lead.name}: ${headers(iLead.high)}.`,
        'Every header lost is a second ball dropping in front of our goal.',
      ],
      basis: `${basis(iCap.high, 'for the captain')} ${iLead.high.runs < 20 ? `Only ${iLead.high.runs} for ${lead.name}.` : ''}`.trim(),
      clipId: clip('header'),
    },
    {
      id: 'ana-exposed',
      role: 'analysis',
      title: 'Where they get at him',
      lines: [
        `${cap.name} is the slowest outfield player we have. When a ball is played into his channel he does not catch the runner.`,
        `From a high line they tried it ${per(iCap.high.behindTried, iCap.high.runs)} times a spell. From a deep line there is no space to try.`,
        'The other three react quickly because he tells them to. That hides the problem more often than it should.',
      ],
      basis: basis(iCap.high, 'from a high line'),
      clipId: clip('behind'),
    },
    {
      id: 'ana-opponent',
      role: 'analysis',
      title: `${sc.opponent.name}: what is coming`,
      lines: [
        `${quick[0]!.name} and ${quick[1]!.name} are the two quickest players on the pitch. They wait on the last defender.`,
        `${target.name} is their target for anything long. He is good in the air and will also drop off to link play.`,
        'If we sit deep they will put crosses in. If we push up they will look over the top.',
      ],
      basis: 'Three of their recent matches.',
    },
  ];
  return cards;
}
