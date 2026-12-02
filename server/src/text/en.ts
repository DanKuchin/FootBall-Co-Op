import { money as written, type Buildup, type RoleId, type TacticId, type TrainingId, type WatchMode } from '@fc/shared';
import type { DayTold, MeetingTold, MondayTold } from '../evidence';
import type { Watch } from '../insights';

// The English phrasebook: every sentence the server says to a player.
//
// Each entry is a whole sentence or a whole label. Names, counts and amounts
// come in as parameters, so another language is free to reorder them, to
// decline them, and to choose its own plurals. Nothing outside this file glues
// two entries into one sentence; where one entry is given another's text (a
// ballot's label inside a minute, a report's title inside a list) it is given
// it whole.
//
// A translation is a file of the same shape (see index.ts). The small helpers
// below (money, plural, tally) are English's own; each language writes its own.

// ---------------------------------------------------------------- helpers

/** Money in thousands of pounds, the English way. */
const money = (amountK: number) => written(amountK, 'en');
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** A vote, yes first. */
const tally = (yes: number, no: number) => `${yes}–${no}`;

/** A result, with the clubs named as the caller chose (full names or the three-letter ones). */
export interface Score {
  home: string;
  homeGoals: number;
  away: string;
  awayGoals: number;
}
const score = (s: Score) => `${s.home} ${s.homeGoals}–${s.awayGoals} ${s.away}`;

/** A vote as the minutes keep it. */
export interface Carried {
  label: string;
  yes: number;
  no: number;
  proposer: string;
}

/** What a report says: the sentence to say out loud, the evidence under it, and what it rests on. */
export interface CardText {
  title: string;
  headline: string;
  lines: string[];
  basis: string;
}

/** A centre-back's duels in one match, as counts. */
export interface Duels {
  headersWon: number;
  headersLost: number;
  racesFaced: number;
  racesLost: number;
}

/** Where a goal came from, by the same rule the statistics use. */
export type GoalSource = 'corner' | 'freeKick' | 'penalty' | 'behind' | 'press' | 'cross' | 'long' | 'other';
/** What we were doing when a goal went in: Tuesday's way out, or Saturday's shape. */
export type Doing = 'long' | 'short' | 'block' | 'pushedUp';

const roleTitle: Record<RoleId, string> = {
  recruitment: 'Recruitment',
  tactics: 'Tactics',
  development: 'Development',
  analysis: 'Analysis',
};

const tactic: Record<TacticId, { label: string; terms: string }> = {
  // The names say everything the plan changes: a vote must not grant more than it describes.
  'line.drop': {
    label: 'Drop into a block',
    terms: 'Deep line, full-backs home, no high press. Less space behind us; fewer chances for us.',
  },
  'line.push': {
    label: 'Push up and press',
    terms: 'High line, full-backs forward, press early. More chances for us; more space behind us.',
  },
  'build.short': {
    label: 'Play through the press',
    terms: 'Short passes from the back. We keep the ball when it works, and lose it near our goal when it does not.',
  },
  'build.long': {
    label: 'Go over the press',
    terms: 'Long to the centre forward. Their press is skipped; we have to win the header and what drops.',
  },
};

const training: Record<TrainingId, { label: string; terms: string }> = {
  recovery: {
    label: 'Train for recovery',
    terms: 'A light week. Tired legs get most of their pace back. Nothing else is worked on.',
  },
  restDefence: {
    label: 'Train rest defence',
    terms: 'The back four stays deeper while we attack. Fewer runs in behind us; less support going forward.',
  },
  buildup: {
    label: 'Train playing out',
    terms: 'Fewer passes given away, a little more created. Nothing for tired legs or the space behind us.',
  },
};

/** A training focus named in passing, as in "wanted Reyes + Hallam, recovery". */
const focus: Record<TrainingId, string> = { recovery: 'recovery', restDefence: 'rest defence', buildup: 'playing out' };

// ------------------------------------------------- helpers for the reports

const headers = (w: Watch) => `won ${w.headersWon} of ${plural(w.headersWon + w.headersLost, 'contested header')}`;
const races = (w: Watch) =>
  w.racesFaced
    ? `${plural(w.racesFaced, 'ball')} played in behind on his side; the runner got to ${w.racesLost} first`
    : 'no balls played in behind on his side';
const rate = (total: number, w: Watch) => (total / Math.max(1, w.spells)).toFixed(1);
const worth = (value: number, w: Watch) => (value / Math.max(1, w.spells)).toFixed(2);
const oneIn = (a: number, b: number) => (a <= 0 ? 'never' : `one time in ${Math.max(1, Math.round(b / a))}`);
/** "About 50–50", from the chance that the answer is yes. */
const odds = (chance: number) => `${Math.round(chance * 100)}–${Math.round((1 - chance) * 100)}`;

/** How long a watched spell is, on the match clock. */
const spells = (sec: number) => (sec >= 44 * 60 ? 'halves' : sec >= 120 ? `${Math.round(sec / 60)}-minute spells` : `${sec}-second spells`);

/** How much a report rests on, said plainly. */
function basis(w: Watch, where: string, spellText: string): string {
  if (w.spells >= 16) return `${w.spells} ${spellText} watched ${where}.`;
  if (w.spells >= 8) return `Only ${w.spells} ${spellText} watched ${where}. An impression, not a verdict.`;
  return `Thin: ${w.spells} ${spellText} watched ${where}. One afternoon moves every number.`;
}

/** What happened to the balls played in behind on one centre-back's side. It counts; it does not blame. */
function behindLine(passes: number, lost: number): string {
  if (!passes) return 'no ball went in behind on his side';
  if (passes === 1) return `1 ball went in behind on his side and ${lost ? 'the runner got to it first' : 'it was dealt with'}`;
  return `${passes} balls went in behind on his side and ${lost ? `the runner got to ${lost === passes ? 'all of them' : lost} first` : 'all were dealt with'}`;
}

/** The votes of one sitting, as one list: "Sell Hallam (2–0, proposed by Ana); …". */
const carriedList = (items: Carried[]) => items.map((d) => `${d.label} (${tally(d.yes, d.no)}, proposed by ${d.proposer})`).join('; ');

// ------------------------------------------------------------ the phrases

export const en = {
  // ------------------------------------------------------- the departments
  roles: {
    title: roleTitle,
    /** The first question each department should answer in the rescue. */
    question: {
      recruitment: (_captain: string) => 'What can the fee buy?',
      tactics: (captain: string) => `How do we defend without ${captain}?`,
      development: (_captain: string) => 'Can one of ours replace him?',
      analysis: (captain: string) => `What does ${captain} still give us?`,
    } satisfies Record<RoleId, (captain: string) => string>,
  },

  // ------------------------------------------------------------ the lobby
  /** The secretary's handover and the situation. */
  handover: (p: { bidder: string; feeK: number; captain: string; age?: number; minutes: number }): string[] => [
    `${p.bidder} have bid ${money(p.feeK)} for ${p.captain}, your captain. He is ${p.age}: he wins the headers and cannot chase.`,
    `You have ${p.minutes} minutes. One department each, one vote each.`,
  ],

  // ---------------------------------------------------------- the minutes
  log: {
    joined: (name: string) => `${name} joined the board.`,
    newBoard: "A new board takes the chairs. The minutes above are the last board's.",
    rangBell: (name: string) => `${name} rang the bell.`,
    voiceFailed: (a: string, b: string) => `Voice could not connect ${a} and ${b}. Everything else still works for both of them.`,
    openedMeeting: (name: string, bidder: string, minutes: number) => `${name} opened the meeting. ${bidder} want an answer in ${minutes} minutes.`,
    shared: (name: string, title: string) => `${name} put a report on the table: ${title}.`,
    noted: (name: string, clock: string) => `${name} noted ${clock} for the next meeting.`,
    playedClip: (name: string, title: string) => `${name} played a clip for the board: ${title}`,
    movedToThursday: (name: string, opponent: string, minutes: number) => `${name} moved the board on to Thursday. The team sheet for ${opponent} is due in ${minutes} minutes.`,
    movedToMonday: (name: string, club: string, player: string) => `${name} moved the board on to Monday. ${club} want ${player} on loan.`,
    /** How the board is taking the match, when what most of them picked changes. */
    watching: {
      full: 'The board is taking this match in full.',
      highlights: 'The board is taking this match as highlights.',
      result: 'The board is taking this match as a result only.',
    } satisfies Record<WatchMode, string>,
    startedMatch: (name: string) => `${name} started the match.`,
    setUpAgain: (name: string) => `${name} set the passage up again.`,
    weekOver: 'The week is over and saved.',

    proposed: (name: string, label: string) => `${name} proposed: ${label}.`,
    voteExpired: (label: string) => `Vote expired: ${label}. Nothing changes.`,
    notApproved: (yes: number, no: number, label: string) => `Not approved ${tally(yes, no)}: ${label}. Nothing changes.`,
    approved: (yes: number, no: number, label: string) => `Approved ${tally(yes, no)}: ${label}.`,
    approvedInstruction: (yes: number, no: number, label: string) => `Approved ${tally(yes, no)}: ${label}. Instruction sent to the players.`,
    approvedElevenChanged: (yes: number, no: number, label: string) => `Approved ${tally(yes, no)}, but the eleven had already changed: ${label}.`,
    /** `reason` is a whole sentence from `club.blocked`. */
    approvedNotDone: (yes: number, no: number, label: string, reason: string) => `Approved ${tally(yes, no)}, but it could not be done: ${label}. ${reason}`,
    voteLapsedOnRestart: 'A vote was open when the server stopped. It has lapsed; nothing changed.',

    captainLeaves: (captain: string) => `${captain}, on his way out: "Eleven years. Tell the lads I will be in the away end on Saturday."`,
    deadlineSold: (captain: string, bidder: string) => `The deadline has passed. ${captain} is a ${bidder} player.`,
    deadlineKept: (captain: string, bidder: string) => `The deadline has passed. ${bidder} withdrew their offer; ${captain} stays.`,
    firmGone: (player: string) => `${player} signed for another club.`,
    leadAvailable: (club: string, player: string, feeK: number) => `${club} will sell ${player} for ${money(feeK)}. The board has until the end of the meeting.`,
    leadKept: (club: string, player: string) => `${club} have decided to keep ${player}.`,

    /** `changes` are the players the board's decisions put in the side, each with his note from `club.notes`. */
    elevenSet: (changes: Array<{ name: string; note: string }>) => `The eleven is set. ${changes.map((c) => `${c.name}: ${c.note}`).join(' ')}`,
    elevenUnchanged: 'The eleven is unchanged.',
    /** `response` is what the player said: a whole sentence from `promise`. */
    promiseKept: (response: string) => `Promise kept. ${response}`,
    promiseBroken: (response: string) => `Promise broken. ${response}`,
    teamSheetIn: (trained: TrainingId | null) => `The team sheet is in. ${trained ? `Training focus: ${training[trained].label.toLowerCase()}.` : 'No training focus was chosen.'}`,

    goal: (club: string, scorer: string, s: Score) => `Goal for ${club}: ${scorer}. ${score(s)}.`,
    fullTime: (s: Score) => `Full time: ${score(s)}.`,
    passageEnded: (s: Score) => `The passage has ended ${score(s)}.`,
    penalty: (p: { clock: string; club: string; by: string; on: string; booked: boolean }) =>
      `${p.clock} Penalty to ${p.club}: ${p.by} fouled ${p.on} in the area.${p.booked ? ` ${p.by} was booked.` : ''}`,
    booked: (p: { clock: string; by: string; club: string; on: string }) => `${p.clock} ${p.by} (${p.club}) was booked for a foul on ${p.on}.`,

    /** A member who has left the room's records, where a name is wanted. */
    unknownMember: 'Unknown',
    someone: 'someone',
  },

  // ------------------------------------------------------------- voice
  voice: {
    match: 'Match voice: everyone hears everyone.',
    everyone: 'Everyone hears everyone.',
    voteOpen: 'A vote is open: the whole room hears it.',
    bell: (name: string) => `${name} rang the bell: the whole room is listening.`,
    someone: 'Someone',
  },

  // ----------------------------------------------- moving on without a vote
  gate: {
    toMatch: { label: 'Go to the match', ready: 'Everyone is ready: go to the match.' },
    teamSheet: { label: 'Hand in the team sheet', ready: 'Everyone is ready: hand in the team sheet.' },
  },

  // -------------------------------------------------- what a player is told
  errors: {
    unknownMember: 'Unknown member.',
    unexpected: 'Unexpected message.',
    walkWhere: 'Walk where?',
    unknownMic: 'Unknown microphone state.',
    unknownLink: 'Unknown connection state.',
    unknownReport: 'Unknown report.',
    unknownDepartment: 'Unknown department.',
    departmentsSettled: 'Departments are settled once the meeting opens.',
    departmentTaken: (holder: string) => `${holder} already runs that department.`,
    preferOnThursday: 'That question is for Thursday.',
    preferPair: 'Pick two different centre-backs, or say you have no preference.',
    preferTooLate: 'The board has started voting. Your first view stays as it was.',
    notYourReport: 'That report is not on your desk.',
    lodgeFirst: 'Lodge your own view first (or say you have no preference), before the board starts talking.',
    notesDuringMatch: 'Notes are taken while the match is on.',
    notebookIsRecruitments: "The notebook is recruitment's on matchday.",
    notebookFull: (moments: number) => `The notebook holds ${moments} moments a match.`,
    unknownClip: 'Unknown clip.',
    clipsInMeetings: 'Clips are for meetings and reviews.',
    clipPlaying: 'A clip is already playing.',
    clipsAtTv: 'Clips are played from the TV. Walk over to it.',
    oldEngineNote: 'That match was played under an older version of the match engine. It can no longer be replayed.',
    oldEngineMatch: 'That match was played under an older version of the match engine. Its numbers are kept, but it can no longer be replayed.',
    analystOnly: 'Only the analyst can play that clip until it is on the table.',
    emptyClip: 'That clip is empty.',
    nextDayAfterMatch: 'The next club day comes after the first match.',
    watchModes: 'Pick one of the three ways to take the match.',
    watchOnMatchday: 'That is chosen on matchday.',
    matchAfterMeeting: 'The match comes after the meeting.',
    nothingToReplay: 'There is no match to replay yet.',
    badPitchSpot: 'Bad pitch position.',
    unknownProposal: 'Unknown proposal.',
    proposeAtTable: 'Proposals are made at the meeting table or in front of the TV. Walk over, and ring the bell if the others are elsewhere.',
    voteAlreadyOpen: 'Another vote is already open.',
    needTwo: 'A vote needs at least two board members online.',
    yesOrNo: 'Vote yes or no.',
    voteClosed: 'That vote has already closed.',
    notEligible: 'This vote opened before you were in the room.',
    alreadyVoted: 'Your vote is already recorded.',
    // Said by the connection itself to someone who is in the room.
    superseded: 'This seat was opened in another tab.',
    textOnly: 'Text messages only.',
    malformed: 'Malformed message.',
    somethingWrong: 'Something went wrong.',
  },

  /** Why something cannot be put to the board right now. */
  whyNot: {
    notNow: 'Not something the board can decide at this point.',
    beforeKickOff: 'Tactical votes open at kick-off.',
    matchOver: 'The match is over.',
    ownViewsFirst: (waitingFor: string[], seconds: number) => `Own views first (${waitingFor.join(', ')}): ${seconds}s at most.`,
    alreadyFocus: "That is already this week's focus.",
    oneAtATime: 'One vote at a time.',
    needTwo: 'A vote needs at least two board members online.',
  },

  // ------------------------------------------------- the club and its books
  club: {
    /** Why a commitment cannot be made right now. */
    blocked: {
      cash: (cashK: number, feeK: number) => `We have ${money(cashK)} and the fee is ${money(feeK)}.`,
      wages: (billK: number, budgetK: number) => `Wages would be ${money(billK)} a week against a budget of ${money(budgetK)}.`,
      saleAgreed: 'The sale is already agreed.',
      bidWithdrawn: (bidder: string) => `${bidder} withdrew the offer at the deadline.`,
      alreadySigned: 'He has already signed.',
      dealLapsed: 'The deal lapsed at the deadline.',
      noAnswerYet: (club: string) => `${club} have not answered yet.`,
      keepingHim: (club: string) => `${club} decided to keep him.`,
      tooLate: 'We left it too late.',
      promiseMade: 'The promise has already been made.',
      notAtClub: 'He is no longer at the club.',
      notClubDecision: 'Not a club decision.',
    },
    /** Lines in the accounts. */
    ledger: {
      opening: 'Transfer funds at the start of the window',
      sold: (player: string, to: string) => `${player} sold to ${to}`,
      signed: (player: string, from: string) => `${player} signed from ${from}`,
      loaned: (player: string, to: string) => `${player} loaned to ${to}`,
    },
    /** Why a player is in the side, when the board's decisions put him there. */
    notes: {
      signedToReplace: (from: string, captain: string) => `Signed from ${from} to replace ${captain}.`,
      startsUnsigned: (captain: string) => `Starts because ${captain} was sold and nobody was signed.`,
      armband: (captain: string) => `Takes the armband now ${captain} has gone.`,
      pickedAhead: (p: { out: string; yes: number; no: number; proposer: string }) => `Picked ahead of ${p.out} by a ${tally(p.yes, p.no)} vote, proposed by ${p.proposer}.`,
    },
    /** The back five on the team sheet, goalkeeper first. */
    positions: ['Goalkeeper', 'Right-back', 'Centre-back', 'Centre-back', 'Left-back'],
    onBench: 'Centre-back, on the bench',
  },

  // ---------------------------------------- the exact wording of a decision
  wording: {
    tactic,
    training,
    sell: {
      label: (captain: string, bidder: string) => `Sell ${captain} to ${bidder}`,
      terms: (p: { feeK: number; fundsK: number; wagesK: number; newCaptain: string }) =>
        `${money(p.feeK)} now. Funds ${money(p.fundsK)}, wages ${money(p.wagesK)} a week. ${p.newCaptain} is captain. Cannot be undone.`,
    },
    signFirm: {
      label: (player: string, from: string) => `Sign ${player} from ${from}`,
      /** `clause` is a whole sentence from the scenario. */
      terms: (p: { feeK: number; wageK: number; clause: string; fundsK: number; wagesK: number; budgetK: number }) =>
        `${money(p.feeK)}, ${money(p.wageK)} a week. ${p.clause} Funds ${money(p.fundsK)}; wages ${money(p.wagesK)} of ${money(p.budgetK)}.`,
    },
    signLead: {
      label: (player: string, from: string) => `Sign ${player} from ${from}`,
      terms: (p: { feeK: number; wageK: number; fundsK: number; wagesK: number; budgetK: number }) =>
        `${money(p.feeK)}, ${money(p.wageK)} a week. Funds ${money(p.fundsK)}; wages ${money(p.wagesK)} of ${money(p.budgetK)}.`,
    },
    promise: {
      label: (player: string) => `Promise ${player} a start`,
      terms: (player: string, opponent: string) => `${player} starts on Saturday against ${opponent}, whatever else is decided. Not tonight.`,
    },
    teamSheet: {
      label: 'Hand in the team sheet',
      /** `promised` is the player the board promised a start, if it did; `kept` is whether he is in this eleven. */
      terms: (p: { opponent: string; promised: string | null; kept: boolean }) =>
        `This eleven plays ${p.opponent}.${p.promised ? ` ${p.promised} is ${p.kept ? 'in it: the promise is kept' : 'NOT in it: this breaks the promise'}.` : ''}`,
    },
    loan: {
      label: (player: string, to: string) => `Loan ${player} to ${to}`,
      terms: (p: { to: string; until: string; feeK: number; fundsK: number }) =>
        `To ${p.to} until ${p.until} for ${money(p.feeK)}, wages covered. Funds ${money(p.fundsK)}. Ends the week.`,
    },
    turnDown: {
      label: (club: string) => `Turn ${club} down`,
      terms: (player: string) => `${player} stays. Ends the week.`,
    },
    endMeeting: { label: 'End the meeting and go to the match', terms: 'Open offers are left behind.' },
    callDeadline: {
      label: 'Call the deadline now',
      terms: (club: string, player: string) => `Stops the clock. Open offers lapse; ${club} then answer on ${player}.`,
    },
    swap: {
      label: (playerIn: string, playerOut: string) => `Start ${playerIn} instead of ${playerOut}`,
      /** `physioIn` and `physioOut` are whole sentences from `physio`. */
      terms: (p: { playerIn: string; playerOut: string; physioIn: string; physioOut: string; newCaptain: string | null; promised: string | null; kept: boolean }) =>
        [
          `${p.playerIn} starts; ${p.playerOut} is on the bench.`,
          `${p.physioIn} ${p.physioOut}`,
          ...(p.newCaptain ? [`${p.newCaptain} is captain.`] : []),
          ...(p.promised ? [`This ${p.kept ? 'keeps' : 'does not keep'} the promise to ${p.promised}.`] : []),
        ].join(' '),
    },
  },

  /** The live decision each match offers: its heading (the two plans are in `wording.tactic`). */
  tactics: {
    gettingOut: 'Getting out from the back',
    ourShape: 'Our shape',
  },

  // -------------------------------------------------- the deals on the table
  deals: {
    bid: {
      title: (captain: string, age?: number) => `Sell ${captain}, ${age}`,
      lines: (p: { feeK: number; from: string; wageK: number }): string[] => [`${money(p.feeK)} from ${p.from}`, `Frees ${money(p.wageK)} a week`],
      open: 'Offer open',
      accepted: (feeK: number) => `Sold for ${money(feeK)}`,
      expired: 'Withdrawn at the deadline',
    },
    /** Either signing: the sure one and the uncertain one. */
    target: {
      title: (player: string, age?: number) => `${player}, ${age}`,
      lines: (p: { feeK: number; wageK: number }): string[] => [`${money(p.feeK)}`, `${money(p.wageK)} a week`],
    },
    firmStatus: { open: 'Until the deadline', signed: 'Signed', expired: 'Signed for another club' },
    leadStatus: {
      waiting: 'Waiting for their answer',
      afterDeadline: 'Answer after the deadline',
      available: 'They will sell',
      gone: 'They are keeping him',
      signed: 'Signed',
      expired: 'We ran out of time',
    },
    loan: {
      title: (player: string, to: string) => `Loan ${player} to ${to}`,
      lines: (p: { feeK: number; until: string }): string[] => [`${money(p.feeK)}, wages covered`, `Until ${p.until}`],
      status: { accepted: 'Gone on loan', declined: 'Turned down', open: 'They want an answer today' },
    },
  },

  // --------------------------------------------------------------- physio
  physio: {
    fresh: (player: string) => `${player}: fresh.`,
    /** Clearly slower. `recovering`: this week's training gives most of it back. */
    tired: (p: { player: string; age?: number; percent: number; recovering: boolean }) =>
      `${p.player} (${p.age}): ${p.percent}% off his pace.${p.recovering ? ' Recovery gives most of it back.' : ''}`,
    offPace: (player: string, percent: number) => `${player}: ${percent}% off his pace.`,
    fine: (player: string) => `${player}: fine.`,
    general: 'Slow legs show when a man has to turn and chase. Only a recovery week gives pace back.',
  },

  // ----------------------------------------------------------- the promise
  promise: {
    terms: (player: string, opponent: string) => `${player} was promised a start against ${opponent}.`,
    voted: (yes: number, no: number, proposer: string) => `Voted ${tally(yes, no)}, proposed by ${proposer}.`,
    /** What the player said when it was kept, and when it was broken. */
    kept: (player: string) => `${player} was told he starts. He thanked the board and asked who he is marking.`,
    broken: (player: string) =>
      `${player} was left out after being promised this match. He said nothing in front of the group, then asked the academy coach whether he should believe the next thing he is told.`,
  },

  // ------------------------------------------------------- Thursday's views
  day: {
    /** Two centre-backs as a pair. */
    pair: (a: string, b: string) => `${a} + ${b}`,
  },

  // ------------------------------------------------------ the match itself
  match: {
    /** The first match's result, once it has been played. */
    tuesday: (s: Score) => `Tuesday: ${score(s)}`,
    /** A final score in the run's facts (for a test report). */
    result: (fixture: 1 | 2, s: Score) => `${fixture === 1 ? 'Tuesday' : 'Saturday'} ${score(s)}`,
    /** How a goal came about: who, from what, what led to it (`lead`, a whole sentence from `incidents`), and what we were doing. */
    goalStory: (p: { clock: string; scorer: string; club: string; ours: boolean; source: GoalSource | null; lead: string | null; doing: Doing | null }) => {
      const how: Record<GoalSource, string> = {
        corner: 'from a corner',
        freeKick: 'from a free kick',
        penalty: 'penalty',
        behind: 'ball in behind',
        press: p.ours ? 'won the ball high' : 'won the ball in our half',
        cross: 'header from a cross',
        long: 'from distance',
        other: 'open play',
      };
      const doing: Record<Doing, string> = { long: 'going long', short: 'playing short', block: 'in a block', pushedUp: 'pushed up' };
      return [
        `${p.clock} ${p.scorer} (${p.club})`,
        p.source ? how[p.source] : '',
        p.lead ? p.lead.replace(/\.$/, '') : '',
        p.doing ? `we were ${doing[p.doing]}` : '',
      ]
        .filter(Boolean)
        .join(' · ');
    },
  },

  /** A moment worth watching again, as the list beside the TV says it. */
  incidents: {
    scored: (scorer: string, club: string) => `${scorer} scored for ${club}.`,
    penalty: (club: string, by: string, on: string) => `Penalty to ${club}: ${by} fouled ${on} in the area.`,
    fouled: (by: string, on: string, booked: boolean) => `${by} fouled ${on}${booked ? ' and was booked' : ''}.`,
    gotBehind: (runner: string, defender: string) => `${runner} got in behind on ${defender}'s side.`,
    wonRace: (defender: string) => `${defender} won the race to a ball in behind.`,
    wonInOurHalf: (club: string) => `${club} won the ball in our half.`,
    cutOut: (by: string, from: string) => `${by} cut out ${from}'s pass in our half.`,
    tackledInOurHalf: (by: string, from: string) => `${by} took the ball off ${from} in our half.`,
    looseInOurHalf: (by: string, from: string) => `${by} picked up a loose ball from ${from} in our half.`,
    tackled: (by: string, from: string) => `${by} took the ball off ${from}.`,
    lostHeader: (loser: string, winner: string) => `${loser} lost a header to ${winner}.`,
    wonHeader: (winner: string, loser: string) => `${winner} won a header against ${loser}.`,
    wonHeaderUpFront: (winner: string, loser: string) => `${winner} won a header up front against ${loser}.`,
    lostHeaderUpFront: (loser: string, winner: string) => `${loser} lost a header up front to ${winner}.`,
    wentPast: (runner: string, defender: string) => `${runner} ran at ${defender} with the ball and went past him.`,
  },

  /** The same moments as the pitch says them while they happen: a few words over a player's head. */
  captions: {
    givesAwayPenalty: (by: string) => `${by} gives away a penalty`,
    getsBehind: (runner: string, defender: string) => `${runner} gets in behind on ${defender}'s side`,
    winsRace: (defender: string) => `${defender} wins the race`,
    losesItTo: (from: string, by: string) => `${from} loses it to ${by}`,
    winsItHigh: (by: string) => `${by} wins it high`,
    stops: (by: string, from: string) => `${by} stops ${from}`,
    losesHeader: (loser: string) => `${loser} loses the header`,
    winsHeader: (winner: string) => `${winner} wins the header`,
    winsInAir: (winner: string) => `${winner} wins it in the air`,
    losesInAir: (loser: string) => `${loser} loses it in the air`,
    goesPast: (runner: string, defender: string) => `${runner} goes past ${defender}`,
  },

  /** The referee's whistle, over the pitch. Clubs by their three letters. */
  referee: {
    corner: (club: string) => `Corner to ${club}`,
    offside: (player: string) => `Offside: ${player}`,
    penalty: (club: string) => `Penalty to ${club}!`,
    yellow: (player: string) => `Yellow card: ${player}`,
    freeKick: (club: string) => `Free kick to ${club}`,
  },

  // ------------------------------------------------------------- the TV
  clips: {
    header: 'December: the captain wins the first header',
    behind: 'December: caught by a ball in behind',
    through: (opponent: string) => `${opponent} away: their press played through`,
    /** The match the December clips are from. */
    december: (opponent: string) => `December: ${opponent}`,
    /** The side an opponent of ours was watched against: its name, its three letters, and its one invented player. */
    typicalSide: 'A typical side',
    typicalShort: 'TYP',
    typicalPlayer: 'Typical',
    noted: (clock: string, by: string) => `${clock}: noted by ${by}`,
    /** `text` is a whole sentence from `incidents`. */
    incident: (clock: string, text: string) => `${clock}: ${text}`,
    /** A noted moment in the list of things to watch again. */
    notedBy: (by: string) => `Noted by ${by} (recruitment).`,
  },

  // ------------------------------------------------------------ the review
  review: {
    headline: (s: Score) => score(s),
    sold: (captain: string, yes: number, no: number, proposer: string) => `Sold ${captain} (${tally(yes, no)}, ${proposer}).`,
    signed: (player: string, yes: number, no: number, proposer: string) => `Signed ${player} (${tally(yes, no)}, ${proposer}).`,
    signedNobody: (starter: string) => `Signed nobody: ${starter} played.`,
    keptVotedDown: (captain: string, yes: number, no: number) => `Kept ${captain}: the sale was voted down ${tally(yes, no)}.`,
    keptNoVote: (captain: string) => `Kept ${captain}: no vote on the offer.`,
    promised: (player: string, yes: number, no: number, proposer: string) => `Promised ${player} Saturday (${tally(yes, no)}, ${proposer}).`,
    /** A vote that passed, by its ballot's label. */
    carried: (d: Carried) => `${d.label} (${tally(d.yes, d.no)}, ${d.proposer}).`,
    /** The same for a vote during the match, with the clock it was taken at. */
    carriedLive: (when: string, d: Carried) => `${when}: ${d.label} (${tally(d.yes, d.no)}, ${d.proposer}).`,
    sameBackFour: 'Same back four as Tuesday.',
    noTraining: 'No training focus.',
    promiseKept: (player: string) => `Promise to ${player}: kept.`,
    promiseBroken: (player: string) => `Promise to ${player}: broken.`,

    /** A centre-back's counts: headers won of contested, runners who beat him of balls in behind, men stopped and men who went past. */
    headers: (won: number, contested: number) => `${won} of ${contested}`,
    behind: (lost: number, faced: number) => `${lost} of ${faced}`,
    duels: (stopped: number, beaten: number) => `${stopped} / ${beaten}`,

    /** What a change of shape did, counted either side of it. `to` is the new shape. */
    shapeChange: (p: { to: 'deep' | 'high'; clock: string; behindBefore: number; behindAfter: number; entriesBefore: number; entriesAfter: number }) =>
      `Runners in behind us: ${p.behindBefore} before ${p.to === 'deep' ? 'the block' : 'pushing up'} at ${p.clock}, ${p.behindAfter} after. Our entries to their third: ${p.entriesBefore} before, ${p.entriesAfter} after.`,
    /** Balls lost in our half on Tuesday, either side of a change of plan if there was one. `plan` is how we were getting out at the end. */
    ballLost: (p: { plan: Buildup; total: number; change: null | { before: number; after: number; clock: string }; shots: number }) => {
      const plan = p.plan === 'long' ? 'going long' : p.plan === 'short' ? 'playing short' : 'mixing it';
      const how = p.change ? `${p.change.before} before ${plan} at ${p.change.clock}, ${p.change.after} after` : `${p.total} (${plan} throughout)`;
      return `Ball lost in our half: ${how}. Their shots straight from it: ${p.shots}.`;
    },

    /** What each member wanted before the board talked. */
    noPreference: (member: string) => `${member}: no preference.`,
    wanted: (p: { member: string; pair: string[] | null; training: TrainingId | 'none' | null; outcome: 'did' | 'movedWithVote' | 'withoutVote' }) => {
      const wanted = `${p.pair ? p.pair.join(' + ') : 'no preference on the pair'}${p.training === null ? '' : p.training === 'none' ? ', no training focus' : `, ${focus[p.training]}`}`;
      const outcome = {
        did: 'The board did that.',
        movedWithVote: 'The board did something else, with their vote: the talk moved them.',
        withoutVote: 'The board did something else, without their vote.',
      }[p.outcome];
      return `${p.member} wanted ${wanted}. ${outcome}`;
    },
    played: (pair: string[], trained: TrainingId | null) => `Played: ${pair.join(' + ')}, ${trained ? focus[trained] : 'no focus'}.`,

    /** What was in front of the board when it picked the team. */
    informedTuesday: (s: Score) => `Tuesday: ${score(s)}.`,
    /** A report on the table: its title, whose department, and who put it there. */
    tableItem: (title: string, role: RoleId, from: string) => `${title} (${roleTitle[role].toLowerCase()}, from ${from})`,
    onTable: (items: string[]) => `On the table: ${items.join('; ')}.`,
    nothingOnTable: 'Nothing on the table.',
    onTv: (titles: string[]) => `On the TV: ${titles.join('; ')}.`,
    nothingOnTv: 'Nothing shown on the TV.',
    physio: 'The physio on tired legs.',

    /** The football numbers behind it. */
    numbers: {
      chances: 'What the chances were worth (goals)',
      shots: 'Shots',
      entries: 'Entries into the final third',
      behind: 'Balls in behind tried / reached',
      headers: 'Headers won',
      corners: 'Corners',
      fouls: 'Fouls (yellow cards)',
      offsides: 'Offsides',
    },
  },

  // ------------------------------------------------- the week, once it is over
  week: {
    meeting: (votes: Carried[]) => `In the meeting the board voted to: ${carriedList(votes)}.`,
    meetingNothing: 'In the meeting the board changed nothing.',
    tuesday: (s: Score) => `Tuesday: ${score(s)}.`,
    thursday: (votes: Carried[]) => `On Thursday it voted to: ${carriedList(votes)}.`,
    thursdayNothing: 'On Thursday it changed nothing.',
    saturday: (s: Score) => `Saturday: ${score(s)}.`,
    /** `terms` is the whole sentence from `promise.terms`. */
    promise: (terms: string, status: 'due' | 'kept' | 'broken') => `${terms} It was ${status}.`,
    monday: (votes: Carried[]) => `On Monday it voted to: ${carriedList(votes)}.`,
    ends: (cashK: number, wagesK: number) => `The club ends the week with ${money(cashK)} in the bank and a wage bill of ${money(wagesK)} a week.`,
    /** How the week left the academy centre-back: by what became of the promise, and whether he was loaned out. */
    lastWord: {
      brokenLoaned: (player: string, to: string) => `${player} left for ${to} the same afternoon. He shook hands and did not look back.`,
      brokenStayed: (player: string) => `${player} stays. He will see out the season, and has told his agent not to open talks on a new contract.`,
      keptLoaned: (player: string, to: string) => `${player} went to ${to} as asked. After starting on Saturday, he wanted to know what he had done wrong.`,
      keptStayed: (player: string) => `${player} stays, and has asked for extra sessions with the defence coach.`,
      noneLoaned: (player: string, to: string) => `${player} went to ${to} to play. He thanked the board for telling him straight.`,
      noneStayed: (player: string) => `${player} stays as cover. He still does not know where he stands.`,
    },
  },

  // -------------------------------------------- what the board answers to
  standing: {
    /** What the supporters' trust makes of something. */
    said: {
      sold: (captain: string) => `Half the North Stand has ${captain} on its back. You have sold the one player this ground stands up for. It had better be for something.`,
      firm: (player: string) => `${player} is a proper centre-half. People can live with that.`,
      lead: (player: string) => `${player} is the one everybody wanted. Somebody up there has a plan after all.`,
      nobody: 'The captain sold and nobody signed. Is that money for football, or for the bank?',
      kept: (club: string) => `A ${club} lad starting at centre-half. That is what this club is supposed to be for.`,
      broken: (player: string) => `${player} was told he would play and did not. What is this board's word worth now?`,
      won: (s: Score) => `${s.home} ${s.homeGoals}, ${s.away} ${s.awayGoals}. They went home singing. Do that again.`,
      drew: (s: Score) => `${s.home} ${s.homeGoals}, ${s.away} ${s.awayGoals}. A point is a point down here.`,
      lost: (s: Score) => `${s.home} ${s.homeGoals}, ${s.away} ${s.awayGoals}. People pay to watch this, and they are counting the points.`,
      loaned: (player: string) => `${player} sent out on loan. Our own, playing for somebody else.`,
      stayed: (player: string) => `${player} stays. Good. Play him.`,
    },
    /** The same, in the minutes, in their words. */
    quoted: (who: string, text: string) => `${who}, supporters' trust: "${text}"`,
    /** The supporters' mood, from worst to best. */
    mood: {
      out: 'calling for the board to go',
      restless: 'restless',
      watching: 'watching closely',
      behind: 'behind you',
      singing: 'singing your names',
    },
    tableNote: {
      levelBelow: (club: string) => `${club} are in the bottom three, level on points with safety.`,
      below: (club: string, points: number) => `${club} are in the bottom three, ${points} point${points === 1 ? '' : 's'} from safety.`,
      levelAbove: (club: string) => `${club} are level on points with the bottom three.`,
      above: (club: string, points: number) => `${club} are ${points} point${points === 1 ? '' : 's'} above the bottom three.`,
    },
    bank: {
      ok: (cashK: number, targetK: number) => `${money(cashK)} in the account against the ${money(targetK)} the bank asked for.`,
      short: (cashK: number, targetK: number) => `${money(cashK)} in the account. The bank asked for ${money(targetK)} by Monday: ${money(targetK - cashK)} short.`,
    },
    objective: (bankTargetK: number): string[] => [`Stay out of the bottom three`, `Keep the supporters`, `${money(bankTargetK)} for the bank by Monday`],
    /** The three judges, once the week is over. */
    judges: {
      table: 'The table',
      supporters: (who: string) => `${who}, supporters' trust`,
      bank: (who: string) => `${who}, the bank`,
    },
    /** What the trust says at the end, from best to worst. */
    trustVerdict: {
      behind: `"The trust will stand behind this board at the AGM. Don't waste it."`,
      doubt: `"You get the benefit of the doubt, and there will be questions at the AGM."`,
      motion: `"There is a motion of no confidence going round. I have not signed it. Yet."`,
      signed: `"The motion of no confidence has its signatures. We will see you at the AGM."`,
    },
    bankVerdict: {
      ok: `"The facility is renewed. Thank you for taking it seriously."`,
      short: (targetK: number, cashK: number) => `"We asked for ${money(targetK)} and you have ${money(cashK)}. Next month's wage budget comes down until that is put right."`,
    },
    /** The headline, by how many of the three judges are satisfied: none, one, two, all. */
    verdict: ['The board has lost the room', 'The board is on borrowed time', 'The board survives the week', 'A week the board can be proud of'],
    /** Which way a proposal would move the two judges. Directions only: nobody knows the size. */
    sway: {
      sell: ['Supporters ▼▼', 'Bank ▲▲'],
      signFirm: ['Supporters ▲', 'Bank ▼'],
      signLead: ['Supporters ▲', 'Bank ▼▼'],
      promise: ['Supporters ▲ if kept, ▼ if broken'],
      loan: ['Supporters ▼', 'Bank ▲'],
      turnDown: ['Supporters ▲'],
    },
    /** What the home end has painted on a bedsheet. */
    banner: {
      boardOut: 'BOARD OUT',
      thanks: (captain: string) => `THANKS ${captain.toUpperCase()}`,
      believe: 'WE BELIEVE',
      upThe: (clubShort: string) => `UP THE ${clubShort}`,
    },
  },

  // ----------------------------------------------------------- the reports
  //
  // One entry per report. The order of `lines` matters: the game shows a
  // chosen one or two of them by position (see evidence.ts), so a translation
  // keeps the same lines in the same order.
  evidence: {
    recBid: (f: MeetingTold): CardText => ({
      title: 'The bid',
      headline: `${money(f.bid.feeK)} for a ${f.cap.age}-year-old. Nobody will pay more, and it goes at the deadline.`,
      lines: [
        `${f.bid.from} pay now. They will not wait and they will not come back.`,
        `He earns ${money(f.cap.wageK)} a week, the highest wage at the club. That leaves the bill if he goes.`,
      ],
      basis: 'Written offer, checked by the secretary.',
    }),
    recFirm: (f: MeetingTold): CardText => ({
      title: `${f.firm.name}: sure, today`,
      headline: `${money(f.firm.feeK)} and ${money(f.firm.wageK)} a week. The wages only fit once ${f.cap.name} has gone.`,
      lines: [
        `Wages ${money(f.firm.wageK)} a week. ${f.firm.clause} With ${f.cap.name} still here the bill would be ${money(f.squadWagesK + f.firm.wageK)} against a budget of ${money(f.wageBudgetK)}.`,
        `Our scouts saw him at ${f.firm.from}: he ${headers(f.firm.seen)}, and there were ${races(f.firm.seen)}. We have never seen him in our back four.`,
      ],
      basis: basis(f.firm.seen, `at ${f.firm.from}`, spells(f.spellSec)),
    }),
    recLead: (f: MeetingTold): CardText => ({
      title: `${f.lead.name}: better, not sure`,
      headline: `Better than ${f.firm.name}. We only hear after the deadline, and it is about ${odds(f.lead.chance)}.`,
      lines: [
        `${money(f.lead.feeK)} and ${money(f.lead.wageK)} a week. We cannot pay that fee unless ${f.cap.name} is sold first.`,
        `${f.lead.clause} Our contact thinks it is about ${odds(f.lead.chance)} whether they let him go.`,
        `Our scout abroad saw him win ${f.lead.seen.headersWon} of ${plural(f.lead.seen.headersWon + f.lead.seen.headersLost, 'contested header')}, with ${races(f.lead.seen)}. It is a different league.`,
        `Our contact thinks it is about ${odds(f.lead.chance)} whether they let him go.`,
      ],
      basis: `${basis(f.lead.seen, 'abroad', spells(f.spellSec))} The availability is one phone call with one contact.`,
    }),
    recMoney: (f: MeetingTold): CardText => ({
      title: 'What each path leaves',
      headline: `Keep ${f.cap.name}: ${money(f.cashK)}. Sell and sign ${f.firm.name}: ${money(f.cashK + f.bid.feeK - f.firm.feeK)}. Sell and sign ${f.lead.name}: ${money(f.cashK + f.bid.feeK - f.lead.feeK)}.`,
      lines: [
        `Keep ${f.cap.name}: ${money(f.cashK)} in the bank, wage bill ${money(f.squadWagesK)} of ${money(f.wageBudgetK)}.`,
        `Sell and sign ${f.firm.name}: ${money(f.cashK + f.bid.feeK - f.firm.feeK)}, wage bill ${money(f.squadWagesK - f.cap.wageK + f.firm.wageK)}.`,
        `Sell and land ${f.lead.name}: ${money(f.cashK + f.bid.feeK - f.lead.feeK)}, wage bill ${money(f.squadWagesK - f.cap.wageK + f.lead.wageK)}.`,
      ],
      basis: 'The accounts as they stand today.',
    }),

    tacHigh: (f: MeetingTold): CardText => ({
      title: `High line with ${f.cap.name}`,
      headline: `The high line makes our chances. It is also where ${f.cap.name} gets run at.`,
      lines: [
        `In December opponents played ${plural(f.high.behindTried, 'ball')} in behind us in ${f.high.spells} spells, ${f.high.racesFaced} of them on ${f.cap.name}'s side. The runner got there ${plural(f.high.behindReached, 'time')}.`,
        `They reached our final third about ${rate(f.high.thirdEntries, f.high)} times a spell and had ${plural(f.high.shots, 'shot')} in all.`,
        `Our own chances were worth about ${worth(f.high.valueFor, f.high)} of a goal a spell.`,
      ],
      basis: basis(f.high, 'of ours in December', spells(f.spellSec)),
    }),
    tacPress: (f: MeetingTold): CardText => ({
      title: `Tonight: ${f.opponent} press`,
      headline: `They win the ball high about ${rate(f.them.highRegains, f.them)} times a half. Play through it, or go over it.`,
      lines: [
        `${f.them.pressShots} of their ${plural(f.them.shots, 'shot')} in those ${plural(f.them.spells, 'spell')} came within ten seconds of winning it there.`,
        `Tonight's live vote is how we get out. We start by playing through them: we keep the ball when it works, and lose it near our own goal when it does not.`,
        `Going over them skips the press: a header for ${f.ourTarget} and a fight for what drops. What is left behind their press when a side does play through it is the analyst's to show.`,
        `We have barely defended deep (${plural(f.deep.spells, 'spell')}), so nobody can promise what that does. A deep line asks more of whoever heads it away; a high line asks more of whoever has to turn and run.`,
      ],
      basis: basis(f.them, `of ${f.opponent} against another side`, spells(f.spellSec)),
    }),
    tacWithout: (f: MeetingTold): CardText => ({
      title: `Without ${f.cap.name}`,
      headline: `Nobody has seen this back four without ${f.cap.name} calling the line.`,
      lines: [
        `${f.cap.name} calls the line and the other three go with him. ${f.partner} does not do that job.`,
        `The only minutes without him are ${f.kid.name}'s: ${plural(f.successor.spells, 'spell')}, in which opponents played ${plural(f.successor.behindTried, 'ball')} in behind and reached our third about ${rate(f.successor.thirdEntries, f.successor)} times a spell.`,
        `${f.firm.name} and ${f.lead.name} have only been watched in other teams' back fours.`,
      ],
      basis: basis(f.successor, `without ${f.cap.name}`, spells(f.spellSec)),
    }),

    devKid: (f: MeetingTold): CardText => ({
      title: `${f.kid.name}, ${f.kid.age}`,
      headline: `Our quickest defender and the least proven: ${plural(f.successor.spells, 'senior half', 'senior halves')}.`,
      lines: [
        `He is ${f.kid.age}. In those spells he ${headers(f.successor)}. ${f.cap.name} ${headers(f.high)} in December.`,
        `There were ${races(f.successor)}.`,
        'If the board sells and nobody arrives, he plays tonight whether we planned it or not.',
      ],
      basis: basis(f.successor, 'of senior football', spells(f.spellSec)),
    }),
    devPromise: (f: MeetingTold): CardText => ({
      title: 'A promise',
      headline: `He needs games. The board can promise him a start on Saturday.`,
      lines: [
        'The promise is for Saturday, not tonight. It goes in the minutes and he will be told.',
        `If ${f.cap.name} stays, keeping it means leaving out ${f.cap.name} or ${f.partner} on Saturday. That will be a vote on the day.`,
        'One more match of him will tell us more than this whole report.',
      ],
      basis: 'Conversation with the player and the academy coach.',
    }),

    anaPrevents: (f: MeetingTold): CardText => ({
      title: `What ${f.cap.name} wins`,
      headline: `${f.cap.name} wins about ${Math.round((f.high.headersWon / Math.max(1, f.high.headersWon + f.high.headersLost)) * 10)} headers in 10. That is what we would be selling.`,
      lines: [
        `In December he ${headers(f.high)}.`,
        `${f.opponent} go long to ${f.theirTarget}: watched against another side, they hit ${plural(f.them.longBalls, 'long ball')} and ${plural(f.them.crosses, 'cross', 'crosses')} in ${f.them.spells} spells.`,
        'Every header lost is a second ball dropping in front of our goal.',
      ],
      basis: `${basis(f.high, 'of ours in December', spells(f.spellSec))} ${f.opponent}: ${f.them.spells} spells against another side.`,
    }),
    anaThrough: (f: MeetingTold): CardText => {
      const out = f.them.out;
      return {
        title: `Behind ${f.opponent}'s press`,
        headline: `Through the press: about ${Math.round(out.shortGoalSide / Math.max(1, out.shortEscaped))} defenders left to beat. Over it: the ball is kept ${oneIn(out.longKept, out.longBalls)}.`,
        lines: [
          `Playing short from its own third, that side lost the ball before halfway ${plural(out.shortLost, 'time')} and got out ${plural(out.shortEscaped, 'time')}. From those ${out.shortEscaped} it reached ${f.opponent}'s final third ${plural(out.shortEntries, 'time')} and had ${plural(out.shortShots, 'shot')}.`,
          `It hit ${plural(out.longBalls, 'long ball')} from the back and had the ball afterwards ${plural(out.longKept, 'time')}. From those ${out.longKept} it reached the final third ${plural(out.longEntries, 'time')} and had ${plural(out.longShots, 'shot')}.`,
          `That was another side, with its own players. It says what the press gives up, not how well we would do it.`,
        ],
        basis: basis(f.them, `of ${f.opponent} against another side`, spells(f.spellSec)),
      };
    },
    anaExposed: (f: MeetingTold): CardText => ({
      title: `Where ${f.cap.name} is beaten`,
      headline: `Teams play in behind ${f.cap.name}. The runner beats him about one time in ${Math.max(2, Math.round(f.high.racesFaced / Math.max(1, f.high.racesLost)))}.`,
      lines: [
        `December: ${races(f.high)}. Those chances were worth about ${(f.high.raceValue / Math.max(1, f.high.racesLost)).toFixed(2)} of a goal each.`,
        `He is the slowest outfield player we have. His positioning keeps most of it away from him.`,
        `${f.theirQuick[0]} and ${f.theirQuick[1]} are the two quickest players on the pitch tonight. Against another side ${f.opponent} tried ${plural(f.them.behindTried, 'ball')} in behind in ${f.them.spells} spells.`,
      ],
      basis: basis(f.high, 'of ours in December, all from a high line', spells(f.spellSec)),
    }),

    // ---- Thursday, after the first match
    /** The board sold and waited, and the club it wanted will still sell. */
    dayRecDeal: (f: DayTold): CardText => ({
      title: `${f.lead.name}: still for sale`,
      headline: `${f.lead.from} will still sell him for ${money(f.lead.feeK)}, until the team sheet goes in.`,
      lines: [
        `We hold ${money(f.cashK)} and have ${money(f.wageRoomK)} a week of wage room. He would cost ${money(f.lead.feeK)} and ${money(f.lead.wageK)} a week.`,
        `Signing him does not pick him: that is a separate vote. Not signing him today means going to ${f.opponent} with who is here, and the deal is gone.`,
        `Nobody has seen him in our back four. Only ${plural(f.lead.spells, 'spell')} of his have been watched at all.`,
      ],
      basis: `A second phone call to ${f.lead.from} this morning.`,
    }),
    /** No deal to do: a scout is coming on Saturday for the academy centre-back. */
    dayRecScout: (f: DayTold): CardText => ({
      title: `A scout for ${f.kid.name}`,
      headline: `${f.loan.from} watch ${f.kid.name} on Saturday. If he plays, a loan is worth about ${money(f.loan.feeK)}; if not, ${money(f.loan.unseenFeeK)}.`,
      lines: [
        `They would also cover his wages. Whether to let him go is Monday's vote; whether they see him is decided by Thursday's team sheet.`,
        `On Saturday the notebook is yours: note up to five moments during the match and they come back as clips for Monday's decision.`,
        `We hold ${money(f.cashK)} and have ${money(f.wageRoomK)} a week of wage room. No signing can be done in time for this match.`,
      ],
      basis: `A call from ${f.loan.from}'s head of recruitment. The figures are what he said, not an offer in writing.`,
    }),
    dayTac: (f: DayTold): CardText => ({
      title: `${f.opponent}: they break`,
      headline: `They give us the ball and leave ${f.quick[0]} and ${f.quick[1]} on halfway. Lose it and it is a race.`,
      lines: [
        `Watched against a side holding a high line, they played ${plural(f.them.behindTried, 'ball')} in behind in ${f.them.spells} spells and the runner got there ${plural(f.them.behindReached, 'time')}.`,
        // Only a comparison that holds is worth a line on someone's desk.
        f.them.behindTried > f.tuesdayThem.behindTried
          ? `That is about ${rate(f.them.behindTried, f.them)} a spell. ${f.tuesdayOpponent} managed about ${rate(f.tuesdayThem.behindTried, f.tuesdayThem)}.`
          : `That is about ${rate(f.them.behindTried, f.them)} a spell, no more than ${f.tuesdayOpponent} tried. The difference is where they start: both forwards wait on halfway while we have the ball, so every ball we lose is a race.`,
        'They defend deep and head crosses away. We will have time on the ball at the back and space behind us if it is given away.',
        'Rest defence in training keeps the back four deeper while we attack. A deep line all match does the same and costs us more going forward.',
      ],
      basis: `${basis(f.them, `of ${f.opponent} against another side`, spells(f.spellSec))}`,
    }),
    dayDev: (f: DayTold): CardText => ({
      title: `${f.kid.name}`,
      headline: f.kid.played
        ? `On Tuesday: headers ${f.kid.headersWon} of ${f.kid.headersWon + f.kid.headersLost}, beaten in behind ${f.kid.racesLost} of ${f.kid.racesFaced}.`
        : `Did not play on Tuesday. Fresh, and still our quickest defender.`,
      lines: [
        f.promise ? `The board's promise is due: ${f.promise.terms} ${f.promise.voted}` : 'The board made him no promise. Picking him or not is a football decision only.',
        `${f.opponent}'s forwards are quicker than Tuesday's. Pace matters more on Saturday than heading does.`,
      ],
      basis: f.kid.played ? 'One spell on Tuesday. It happened, but it is one spell.' : 'Nothing new since the meeting.',
    }),
    dayAna: (f: DayTold): CardText => {
      const duels = (p: Duels) =>
        `contested ${plural(p.headersWon + p.headersLost, 'header')} and won ${p.headersWon}; ${p.racesFaced ? `${plural(p.racesFaced, 'ball')} went in behind on his side and the runner got to ${p.racesLost} first` : 'no ball went in behind on his side'}`;
      return {
        title: 'Tuesday again',
        // `incident.text` is a whole sentence from `incidents`.
        headline: f.incident
          ? `Watch ${f.incident.clock} again: ${f.incident.text}`
          : `Nothing clear from Tuesday. ${f.starter.name}: headers ${f.starter.headersWon} of ${f.starter.headersWon + f.starter.headersLost}, beaten in behind ${f.starter.racesLost} of ${f.starter.racesFaced}.`,
        lines: [
          `${f.starter.name} on Tuesday: ${duels(f.starter)}.`,
          `${f.tuesdayOpponent} played ${plural(f.behindTried, 'ball')} in behind us and the runner got there ${plural(f.behindReached, 'time')}. It finished ${score(f.result)}.`,
          f.captainAtClub ? `${f.captain} is still here. Whether he should face ${f.quick[0]} is the question.` : `${f.captain} has gone. The question is who partners whom.`,
        ],
        basis: 'One spell on Tuesday. Decide for yourselves what it shows.',
      };
    },

    // ---- Monday, when the loan offer arrives
    monDev: (f: MondayTold): CardText => {
      // How the promise was made, in the words of the minutes.
      const made = f.promiseVote ? `The board promised him this match by ${tally(f.promiseVote.yes, f.promiseVote.no)}, proposed by ${f.promiseVote.proposer}.` : '';
      const talk =
        f.promise === 'broken'
          ? {
              headline: `${f.kid} wants to go: "You said I would play. I watched from the bench."`,
              lines: [
                `His position changed because of the promise. ${made} He was then left out against ${f.opponent}.`,
                `"${f.loan.from} are telling me I will play every week. I believe them more than I believe this club right now."`,
                'If the board keeps him against his wishes he will stay and train, but he says he will not talk about a new contract.',
              ],
            }
          : f.promise === 'kept'
            ? {
                headline: `${f.kid} wants to stay: "You said I would play, and I played."`,
                lines: [
                  `His position comes from the promise being kept. ${made} He started against ${f.opponent}.`,
                  `He knows ${f.loan.from} would play him every week. He thinks one more start here is worth more.`,
                  'If the board sends him out anyway he will go, and he will want to know what he did wrong.',
                ],
              }
            : {
                headline: `${f.kid} has no strong view: "Nobody has told me where I stand."`,
                lines: [
                  'The board made him no promise this week, so there is nothing for him to hold it to.',
                  f.playedSaturday ? `He played against ${f.opponent} and took that as a good sign.` : `He did not play against ${f.opponent} and did not expect to.`,
                  'He would like someone to tell him the plan, whichever way it goes.',
                ],
              };
      return { title: `${f.kid}, in his words`, ...talk, basis: 'A private conversation. He asked that the board hears it from you.' };
    },
    monRec: (f: MondayTold): CardText => ({
      title: `${f.loan.from}'s offer`,
      headline: `${money(f.loanFeeK)} to take ${f.kid} on loan until ${f.loan.until}, wages covered.`,
      lines: [
        // A whole sentence from the scenario.
        f.loan.pitch,
        f.playedSaturday
          ? `Their scout watched him on Saturday. This is their price for a player they have seen.`
          : `Their scout came on Saturday and he did not play. ${money(f.loanFeeK)} is what they will pay for a player they have not seen; it would have been ${money(f.loan.feeK)}.`,
        f.notes.length ? `Your notebook from Saturday has ${plural(f.notes.length, 'moment')} (${f.notes.join(', ')}). They are at the TV.` : `You noted nothing on Saturday.`,
        `If he goes we have ${f.centreBacksLeft} centre-back${f.centreBacksLeft === 1 ? '' : 's'} for the run-in and ${money(f.cashK + f.loanFeeK)} in the bank.`,
      ],
      basis: 'Written offer. They want an answer today.',
    }),
    monTac: (f: MondayTold): CardText => ({
      title: 'Without him',
      headline: f.centreBacksLeft <= 2 ? `If he goes we have ${f.centreBacksLeft} centre-backs. One injury and there is nobody.` : `We can cover it: ${f.centreBacksLeft} centre-backs would be left.`,
      lines: [
        f.playedSaturday
          ? `On Saturday he contested ${f.duels.headersWon + f.duels.headersLost} header${f.duels.headersWon + f.duels.headersLost === 1 ? '' : 's'} and won ${f.duels.headersWon}; ${behindLine(f.duels.racesFaced, f.duels.racesLost)}.`
          : 'He has not kicked a ball for us this week.',
        'He is the quickest defender at the club, which mattered against a side that breaks.',
      ],
      basis: 'The squad list, and one spell on Saturday.',
    }),
    monAna: (f: MondayTold): CardText => ({
      title: f.incident ? 'His Saturday' : 'Nothing to show',
      headline: f.incident ? `Watch ${f.incident.clock}: ${f.incident.text}` : `No footage of ${f.kid} from this week.`,
      lines: [f.incident ? 'One moment is one moment. It is still the only senior evidence from this week.' : 'Whatever the board decides, it decides without having seen him play.'],
      basis: f.incident ? 'One clip from Saturday.' : 'No minutes this week.',
    }),
  },
};
