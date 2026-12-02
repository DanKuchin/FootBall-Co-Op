import { money, type EvidenceCard, type RoleId } from '@fc/shared';
import { type Insights, type Watch } from './insights';
import { playerById, type RescueScenario } from './scenario';

// The four departments and what lands on each desk. Every report leads with
// the one sentence worth saying out loud; the evidence sits underneath as
// counts ("won 14 of 22"), with how many spells it rests on. Reports only use
// matches that have been played: see insights.ts.

export const ROLES: Record<RoleId, { title: string; question: (sc: RescueScenario) => string }> = {
  recruitment: {
    title: 'Recruitment',
    question: () => 'What can the fee buy?',
  },
  tactics: {
    title: 'Tactics',
    question: (sc) => `How do we defend without ${playerById(sc, sc.captainId).name}?`,
  },
  development: {
    title: 'Development',
    question: () => 'Can one of ours replace him?',
  },
  analysis: {
    title: 'Analysis',
    question: (sc) => `What does ${playerById(sc, sc.captainId).name} still give us?`,
  },
};

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const headers = (w: Watch) => `won ${w.headersWon} of ${plural(w.headersWon + w.headersLost, 'contested header')}`;
const races = (w: Watch) =>
  w.racesFaced
    ? `${plural(w.racesFaced, 'ball')} played in behind on his side; the runner got to ${w.racesLost} first`
    : 'no balls played in behind on his side';
const rate = (total: number, w: Watch) => (total / Math.max(1, w.spells)).toFixed(1);
const worth = (value: number, w: Watch) => (value / Math.max(1, w.spells)).toFixed(2);

/** How much a report rests on, said plainly. */
function basis(w: Watch, where: string, spellText: string): string {
  if (w.spells >= 16) return `${w.spells} ${spellText} watched ${where}.`;
  if (w.spells >= 8) return `Only ${w.spells} ${spellText} watched ${where}. An impression, not a verdict.`;
  return `Thin: ${w.spells} ${spellText} watched ${where}. One afternoon moves every number.`;
}

/** How long a watched spell is, on the match clock. */
const spellText = (sc: RescueScenario) => {
  const sec = sc.passage.durationSec * (sc.passage.clockRate ?? 1);
  return sec >= 44 * 60 ? 'halves' : sec >= 120 ? `${Math.round(sec / 60)}-minute spells` : `${sec}-second spells`;
};

/** The reports for the meeting about the bid. */
export function buildEvidence(sc: RescueScenario, ins: Insights): EvidenceCard[] {
  const cap = playerById(sc, sc.captainId);
  const firm = sc.firm.player;
  const lead = sc.lead.player;
  const kid = playerById(sc, sc.successorId);
  const partner = playerById(sc, sc.partnerId);
  const target = sc.opponent.players.filter((p) => p.line === 'fwd').sort((a, b) => (b.aerial ?? 0) - (a.aerial ?? 0))[0]!;
  const quick = [...sc.opponent.players].sort((a, b) => b.pace - a.pace).slice(0, 2);
  // The forward our own long balls are aimed at: central, and good in the air (the engine picks him the same way).
  const ourTarget = sc.xi
    .map((id) => playerById(sc, id))
    .filter((p) => p.line === 'fwd')
    .sort((a, b) => Math.abs(a.y - 34) - (a.aerial ?? 0.5) * 4 - (Math.abs(b.y - 34) - (b.aerial ?? 0.5) * 4))[0]!;
  const squadWages = sc.squad.reduce((sum, p) => sum + (p.wageK ?? 0), 0);
  const sp = spellText(sc);
  const clip = (id: string) => (ins.clips.some((c) => c.id === id) ? id : undefined);
  const { captainHigh: high, captainDeep: deep, successor, firm: iFirm, lead: iLead, castleton } = ins;
  const out = castleton.out;
  const oneIn = (a: number, b: number) => (a <= 0 ? 'never' : `one time in ${Math.max(1, Math.round(b / a))}`);

  const all: EvidenceCard[] = [
    // ---- Recruitment
    {
      id: 'rec-bid',
      role: 'recruitment',
      title: 'The bid',
      headline: `${money(sc.bid.feeK)} for a ${cap.age}-year-old. Nobody will pay more, and it goes at the deadline.`,
      lines: [
        `${sc.bid.from} pay now. They will not wait and they will not come back.`,
        `He earns ${money(cap.wageK ?? 0)} a week, the highest wage at the club. That leaves the bill if he goes.`,
      ],
      basis: 'Written offer, checked by the secretary.',
    },
    {
      id: 'rec-firm',
      role: 'recruitment',
      title: `${firm.name}: sure, today`,
      headline: `${money(sc.firm.feeK)} and ${money(sc.firm.wageK)} a week. The wages only fit once ${cap.name} has gone.`,
      lines: [
        `Wages ${money(sc.firm.wageK)} a week. ${sc.firm.clause} With ${cap.name} still here the bill would be ${money(squadWages + sc.firm.wageK)} against a budget of ${money(sc.club.wageBudgetK)}.`,
        `Our scouts saw him at ${sc.firm.from}: he ${headers(iFirm)}, and there were ${races(iFirm)}. We have never seen him in our back four.`,
      ],
      basis: basis(iFirm, `at ${sc.firm.from}`, sp),
    },
    {
      id: 'rec-lead',
      role: 'recruitment',
      title: `${lead.name}: better, not sure`,
      headline: `Better than ${firm.name}. We only hear after the deadline, and it is about ${Math.round(sc.lead.chance * 100)}–${Math.round((1 - sc.lead.chance) * 100)}.`,
      lines: [
        `${money(sc.lead.feeK)} and ${money(sc.lead.wageK)} a week. We cannot pay that fee unless ${cap.name} is sold first.`,
        `${sc.lead.clause} Our contact thinks it is about ${Math.round(sc.lead.chance * 100)}–${Math.round((1 - sc.lead.chance) * 100)} whether they let him go.`,
        `Our scout abroad saw him win ${iLead.headersWon} of ${plural(iLead.headersWon + iLead.headersLost, 'contested header')}, with ${races(iLead)}. It is a different league.`,
        `Our contact thinks it is about ${Math.round(sc.lead.chance * 100)}–${Math.round((1 - sc.lead.chance) * 100)} whether they let him go.`,
      ],
      basis: `${basis(iLead, 'abroad', sp)} The availability is one phone call with one contact.`,
    },
    {
      id: 'rec-money',
      role: 'recruitment',
      title: 'What each path leaves',
      headline: `Keep ${cap.name}: ${money(sc.club.cashK)}. Sell and sign ${firm.name}: ${money(sc.club.cashK + sc.bid.feeK - sc.firm.feeK)}. Sell and sign ${lead.name}: ${money(sc.club.cashK + sc.bid.feeK - sc.lead.feeK)}.`,
      lines: [
        `Keep ${cap.name}: ${money(sc.club.cashK)} in the bank, wage bill ${money(squadWages)} of ${money(sc.club.wageBudgetK)}.`,
        `Sell and sign ${firm.name}: ${money(sc.club.cashK + sc.bid.feeK - sc.firm.feeK)}, wage bill ${money(squadWages - (cap.wageK ?? 0) + sc.firm.wageK)}.`,
        `Sell and land ${lead.name}: ${money(sc.club.cashK + sc.bid.feeK - sc.lead.feeK)}, wage bill ${money(squadWages - (cap.wageK ?? 0) + sc.lead.wageK)}.`,
      ],
      basis: 'The accounts as they stand today.',
    },

    // ---- Tactics
    {
      id: 'tac-high',
      role: 'tactics',
      title: `High line with ${cap.name}`,
      headline: `The high line makes our chances. It is also where ${cap.name} gets run at.`,
      lines: [
        `In December opponents played ${plural(high.behindTried, 'ball')} in behind us in ${high.spells} spells, ${high.racesFaced} of them on ${cap.name}'s side. The runner got there ${plural(high.behindReached, 'time')}.`,
        `They reached our final third about ${rate(high.thirdEntries, high)} times a spell and had ${plural(high.shots, 'shot')} in all.`,
        `Our own chances were worth about ${worth(high.valueFor, high)} of a goal a spell.`,
      ],
      basis: basis(high, 'of ours in December', sp),
    },
    {
      id: 'tac-press',
      role: 'tactics',
      title: `Tonight: ${sc.opponent.name} press`,
      headline: `They win the ball high about ${rate(castleton.highRegains, castleton)} times a half. Play through it, or go over it.`,
      lines: [
        `${castleton.pressShots} of their ${plural(castleton.shots, 'shot')} in those ${plural(castleton.spells, 'spell')} came within ten seconds of winning it there.`,
        `Tonight's live vote is how we get out. We start by playing through them: we keep the ball when it works, and lose it near our own goal when it does not.`,
        `Going over them skips the press: a header for ${ourTarget.name} and a fight for what drops. What is left behind their press when a side does play through it is the analyst's to show.`,
        `We have barely defended deep (${plural(deep.spells, 'spell')}), so nobody can promise what that does. A deep line asks more of whoever heads it away; a high line asks more of whoever has to turn and run.`,
      ],
      basis: basis(castleton, `of ${sc.opponent.name} against another side`, sp),
    },
    {
      id: 'tac-without',
      role: 'tactics',
      title: `Without ${cap.name}`,
      headline: `Nobody has seen this back four without ${cap.name} calling the line.`,
      lines: [
        `${cap.name} calls the line and the other three go with him. ${partner.name} does not do that job.`,
        `The only minutes without him are ${kid.name}'s: ${plural(successor.spells, 'spell')}, in which opponents played ${plural(successor.behindTried, 'ball')} in behind and reached our third about ${rate(successor.thirdEntries, successor)} times a spell.`,
        `${firm.name} and ${lead.name} have only been watched in other teams' back fours.`,
      ],
      basis: basis(successor, `without ${cap.name}`, sp),
    },

    // ---- Development
    {
      id: 'dev-kid',
      role: 'development',
      title: `${kid.name}, ${kid.age}`,
      headline: `Our quickest defender and the least proven: ${plural(successor.spells, 'senior half', 'senior halves')}.`,
      lines: [
        `He is ${kid.age}. In those spells he ${headers(successor)}. ${cap.name} ${headers(high)} in December.`,
        `There were ${races(successor)}.`,
        'If the board sells and nobody arrives, he plays tonight whether we planned it or not.',
      ],
      basis: basis(successor, 'of senior football', sp),
    },
    {
      id: 'dev-promise',
      role: 'development',
      title: 'A promise',
      headline: `He needs games. The board can promise him a start on Saturday.`,
      lines: [
        'The promise is for Saturday, not tonight. It goes in the minutes and he will be told.',
        `If ${cap.name} stays, keeping it means leaving out ${cap.name} or ${partner.name} on Saturday. That will be a vote on the day.`,
        'One more match of him will tell us more than this whole report.',
      ],
      basis: 'Conversation with the player and the academy coach.',
    },

    // ---- Analysis
    {
      id: 'ana-prevents',
      role: 'analysis',
      title: `What ${cap.name} wins`,
      headline: `${cap.name} wins about ${Math.round((high.headersWon / Math.max(1, high.headersWon + high.headersLost)) * 10)} headers in 10. That is what we would be selling.`,
      lines: [
        `In December he ${headers(high)}.`,
        `${sc.opponent.name} go long to ${target.name}: watched against another side, they hit ${plural(castleton.longBalls, 'long ball')} and ${plural(castleton.crosses, 'cross', 'crosses')} in ${castleton.spells} spells.`,
        'Every header lost is a second ball dropping in front of our goal.',
      ],
      basis: `${basis(high, 'of ours in December', sp)} ${sc.opponent.name}: ${castleton.spells} spells against another side.`,
      clipId: clip('header'),
    },
    {
      id: 'ana-through',
      role: 'analysis',
      title: `Behind ${sc.opponent.name}'s press`,
      headline: `Through the press: about ${Math.round(out.shortGoalSide / Math.max(1, out.shortEscaped))} defenders left to beat. Over it: the ball is kept ${oneIn(out.longKept, out.longBalls)}.`,
      lines: [
        `Playing short from its own third, that side lost the ball before halfway ${plural(out.shortLost, 'time')} and got out ${plural(out.shortEscaped, 'time')}. From those ${out.shortEscaped} it reached ${sc.opponent.name}'s final third ${plural(out.shortEntries, 'time')} and had ${plural(out.shortShots, 'shot')}.`,
        `It hit ${plural(out.longBalls, 'long ball')} from the back and had the ball afterwards ${plural(out.longKept, 'time')}. From those ${out.longKept} it reached the final third ${plural(out.longEntries, 'time')} and had ${plural(out.longShots, 'shot')}.`,
        `That was another side, with its own players. It says what the press gives up, not how well we would do it.`,
      ],
      basis: basis(castleton, `of ${sc.opponent.name} against another side`, sp),
      clipId: clip('through'),
    },
    {
      id: 'ana-exposed',
      role: 'analysis',
      title: `Where ${cap.name} is beaten`,
      headline: `Teams play in behind ${cap.name}. The runner beats him about one time in ${Math.max(2, Math.round(high.racesFaced / Math.max(1, high.racesLost)))}.`,
      lines: [
        `December: ${races(high)}. Those chances were worth about ${(high.raceValue / Math.max(1, high.racesLost)).toFixed(2)} of a goal each.`,
        `He is the slowest outfield player we have. His positioning keeps most of it away from him.`,
        `${quick[0]!.name} and ${quick[1]!.name} are the two quickest players on the pitch tonight. Against another side ${sc.opponent.name} tried ${plural(castleton.behindTried, 'ball')} in behind in ${castleton.spells} spells.`,
      ],
      basis: basis(high, 'of ours in December, all from a high line', sp),
      clipId: clip('behind'),
    },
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
  starter: { name: string; headersWon: number; headersLost: number; racesFaced: number; racesLost: number };
  kid: { name: string; played: boolean; headersWon: number; headersLost: number; racesFaced: number; racesLost: number };
  result: string;
  behindTried: number;
  behindReached: number;
  /** The moment from the first match worth watching again. */
  incident: { clipId: string; clock: string; text: string } | null;
  promiseTerms: string | null;
  captainAtClub: boolean;
  /** The uncertain signing, if the club can still do it before the team sheet goes in. */
  leadOpen: boolean;
}

/** One short item per department for the club day, built from what actually happened. */
export function buildDayEvidence(sc: RescueScenario, ins: Insights, f: DayFacts): EvidenceCard[] {
  const opp = sc.fixtureTwo.opponent;
  const quick = [...opp.players].sort((a, b) => b.pace - a.pace).slice(0, 2);
  const n = ins.northgate;
  const cap = playerById(sc, sc.captainId);
  const sp = spellText(sc);
  const duels = (p: { headersWon: number; headersLost: number; racesFaced: number; racesLost: number }) =>
    `contested ${plural(p.headersWon + p.headersLost, 'header')} and won ${p.headersWon}; ${p.racesFaced ? `${plural(p.racesFaced, 'ball')} went in behind on his side and the runner got to ${p.racesLost} first` : 'no ball went in behind on his side'}`;
  return [
    f.leadOpen
      ? {
          // The board sold and waited: whether to finish that business before Saturday is recruitment's to bring.
          id: 'day-rec',
          role: 'recruitment',
          title: `${sc.lead.player.name}: still for sale`,
          headline: `${sc.lead.from} will still sell him for ${money(sc.lead.feeK)}, until the team sheet goes in.`,
          lines: [
            `We hold ${money(f.cashK)} and have ${money(f.wageRoomK)} a week of wage room. He would cost ${money(sc.lead.feeK)} and ${money(sc.lead.wageK)} a week.`,
            `Signing him does not pick him: that is a separate vote. Not signing him today means going to ${opp.name} with who is here, and the deal is gone.`,
            `Nobody has seen him in our back four. Only ${plural(ins.lead.spells, 'spell')} of his have been watched at all.`,
          ],
          basis: `A second phone call to ${sc.lead.from} this morning.`,
        }
      : {
          // No deal to do: what recruitment owns this week is the offer its own contacts are about to make.
          id: 'day-rec',
          role: 'recruitment',
          title: `A scout for ${f.kid.name}`,
          headline: `${sc.loan.from} watch ${f.kid.name} on Saturday. If he plays, a loan is worth about ${money(sc.loan.feeK)}; if not, ${money(sc.loan.unseenFeeK ?? Math.round(sc.loan.feeK * 0.4))}.`,
          lines: [
            `They would also cover his wages. Whether to let him go is Monday's vote; whether they see him is decided by Thursday's team sheet.`,
            `On Saturday the notebook is yours: note up to five moments during the match and they come back as clips for Monday's decision.`,
            `We hold ${money(f.cashK)} and have ${money(f.wageRoomK)} a week of wage room. No signing can be done in time for this match.`,
          ],
          basis: `A call from ${sc.loan.from}'s head of recruitment. The figures are what he said, not an offer in writing.`,
        },
    {
      id: 'day-tac',
      role: 'tactics',
      title: `${opp.name}: they break`,
      headline: `They give us the ball and leave ${quick[0]!.name} and ${quick[1]!.name} on halfway. Lose it and it is a race.`,
      lines: [
        `Watched against a side holding a high line, they played ${plural(n.behindTried, 'ball')} in behind in ${n.spells} spells and the runner got there ${plural(n.behindReached, 'time')}.`,
        // Only a comparison that holds is worth a line on someone's desk.
        n.behindTried > ins.castleton.behindTried
          ? `That is about ${rate(n.behindTried, n)} a spell. ${sc.opponent.name} managed about ${rate(ins.castleton.behindTried, ins.castleton)}.`
          : `That is about ${rate(n.behindTried, n)} a spell, no more than ${sc.opponent.name} tried. The difference is where they start: both forwards wait on halfway while we have the ball, so every ball we lose is a race.`,
        'They defend deep and head crosses away. We will have time on the ball at the back and space behind us if it is given away.',
        'Rest defence in training keeps the back four deeper while we attack. A deep line all match does the same and costs us more going forward.',
      ],
      basis: `${basis(n, `of ${opp.name} against another side`, sp)}`,
    },
    {
      id: 'day-dev',
      role: 'development',
      title: `${f.kid.name}`,
      headline: f.kid.played
        ? `On Tuesday: headers ${f.kid.headersWon} of ${f.kid.headersWon + f.kid.headersLost}, beaten in behind ${f.kid.racesLost} of ${f.kid.racesFaced}.`
        : `Did not play on Tuesday. Fresh, and still our quickest defender.`,
      lines: [
        f.promiseTerms ? `The board's promise is due: ${f.promiseTerms}` : 'The board made him no promise. Picking him or not is a football decision only.',
        `${opp.name}'s forwards are quicker than Tuesday's. Pace matters more on Saturday than heading does.`,
      ],
      basis: f.kid.played ? 'One spell on Tuesday. It happened, but it is one spell.' : 'Nothing new since the meeting.',
    },
    {
      id: 'day-ana',
      role: 'analysis',
      title: 'Tuesday again',
      headline: f.incident
        ? `Watch ${f.incident.clock} again: ${f.incident.text}`
        : `Nothing clear from Tuesday. ${f.starter.name}: headers ${f.starter.headersWon} of ${f.starter.headersWon + f.starter.headersLost}, beaten in behind ${f.starter.racesLost} of ${f.starter.racesFaced}.`,
      lines: [
        `${f.starter.name} on Tuesday: ${duels(f.starter)}.`,
        `${sc.opponent.name} played ${plural(f.behindTried, 'ball')} in behind us and the runner got there ${plural(f.behindReached, 'time')}. It finished ${f.result}.`,
        f.captainAtClub ? `${cap.name} is still here. Whether he should face ${quick[0]!.name} is the question.` : `${cap.name} has gone. The question is who partners whom.`,
      ],
      basis: 'One spell on Tuesday. Decide for yourselves what it shows.',
      clipId: f.incident?.clipId,
    },
  ];
}

/** What is known on the Monday, when a loan offer for the academy centre-back arrives. */
export interface MondayFacts {
  promise: 'none' | 'kept' | 'broken';
  /** How the promise was made, in the words of the minutes. */
  promiseMade: string;
  playedSaturday: boolean;
  duels: string;
  centreBacksLeft: number;
  cashK: number;
  incident: { clipId: string; clock: string; text: string } | null;
  /** What the loan pays, which depends on whether their scout saw him on Saturday. */
  loanFeeK: number;
  /** The clock times recruitment noted during Saturday's match. */
  notes: string[];
}

/**
 * One item per department for the loan decision. The player's own position
 * depends on what the board did with its promise, and the report says so.
 */
export function buildMondayEvidence(sc: RescueScenario, f: MondayFacts): EvidenceCard[] {
  const kid = playerById(sc, sc.promise.playerId);
  const loan = sc.loan;
  const opp = sc.fixtureTwo.opponent.name;
  const talk =
    f.promise === 'broken'
      ? {
          headline: `${kid.name} wants to go: "You said I would play. I watched from the bench."`,
          lines: [
            `His position changed because of the promise. ${f.promiseMade} He was then left out against ${opp}.`,
            `"${loan.from} are telling me I will play every week. I believe them more than I believe this club right now."`,
            'If the board keeps him against his wishes he will stay and train, but he says he will not talk about a new contract.',
          ],
        }
      : f.promise === 'kept'
        ? {
            headline: `${kid.name} wants to stay: "You said I would play, and I played."`,
            lines: [
              `His position comes from the promise being kept. ${f.promiseMade} He started against ${opp}.`,
              `He knows ${loan.from} would play him every week. He thinks one more start here is worth more.`,
              'If the board sends him out anyway he will go, and he will want to know what he did wrong.',
            ],
          }
        : {
            headline: `${kid.name} has no strong view: "Nobody has told me where I stand."`,
            lines: [
              'The board made him no promise this week, so there is nothing for him to hold it to.',
              f.playedSaturday ? `He played against ${opp} and took that as a good sign.` : `He did not play against ${opp} and did not expect to.`,
              'He would like someone to tell him the plan, whichever way it goes.',
            ],
          };
  return [
    {
      id: 'mon-dev',
      role: 'development',
      title: `${kid.name}, in his words`,
      ...talk,
      basis: 'A private conversation. He asked that the board hears it from you.',
    },
    {
      id: 'mon-rec',
      role: 'recruitment',
      title: `${loan.from}'s offer`,
      headline: `${money(f.loanFeeK)} to take ${kid.name} on loan until ${loan.until}, wages covered.`,
      lines: [
        loan.pitch,
        f.playedSaturday
          ? `Their scout watched him on Saturday. This is their price for a player they have seen.`
          : `Their scout came on Saturday and he did not play. ${money(f.loanFeeK)} is what they will pay for a player they have not seen; it would have been ${money(loan.feeK)}.`,
        f.notes.length ? `Your notebook from Saturday has ${plural(f.notes.length, 'moment')} (${f.notes.join(', ')}). They are at the TV.` : `You noted nothing on Saturday.`,
        `If he goes we have ${f.centreBacksLeft} centre-back${f.centreBacksLeft === 1 ? '' : 's'} for the run-in and ${money(f.cashK + f.loanFeeK)} in the bank.`,
      ],
      basis: 'Written offer. They want an answer today.',
    },
    {
      id: 'mon-tac',
      role: 'tactics',
      title: 'Without him',
      headline: f.centreBacksLeft <= 2 ? `If he goes we have ${f.centreBacksLeft} centre-backs. One injury and there is nobody.` : `We can cover it: ${f.centreBacksLeft} centre-backs would be left.`,
      lines: [f.playedSaturday ? `On Saturday he ${f.duels}.` : 'He has not kicked a ball for us this week.', 'He is the quickest defender at the club, which mattered against a side that breaks.'],
      basis: 'The squad list, and one spell on Saturday.',
    },
    {
      id: 'mon-ana',
      role: 'analysis',
      title: f.incident ? 'His Saturday' : 'Nothing to show',
      headline: f.incident ? `Watch ${f.incident.clock}: ${f.incident.text}` : `No footage of ${kid.name} from this week.`,
      lines: [f.incident ? 'One moment is one moment. It is still the only senior evidence from this week.' : 'Whatever the board decides, it decides without having seen him play.'],
      basis: f.incident ? 'One clip from Saturday.' : 'No minutes this week.',
      clipId: f.incident?.clipId,
    },
  ];
}
