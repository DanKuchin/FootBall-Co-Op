import { MAX_MEMBERS, type ErrorCode, type RoleId, type StationId, type TrainingId, type WatchMode } from '@fc/shared';

// Every word the screens say on their own, in English. (What the server says
// — reports, proposals, minutes, reviews, the verdict — arrives already in the
// room's language and is not here.)
//
// For translators, writing he.ts or ru.ts as a copy of this file:
//  - An entry is a whole label or a whole sentence. Nothing is glued together
//    from several entries, so word order, plural forms, gender and case are
//    yours to choose inside each one.
//  - An entry that needs a name or a number is a small function. Keep its
//    parameters; write whatever the language needs with them (pick a plural
//    form from `n`, and so on).
//  - A string with `{braces}` has a marked-up piece dropped into it (a bold
//    name, a coloured sum, a key cap). Keep every `{placeholder}` exactly as
//    spelled and put it wherever it belongs in the sentence.
//  - Money arrives already written for the language (see `money` in
//    @fc/shared); clock times arrive as 12:34.

/** A training choice on Thursday's private form: '' is no preference, 'none' is no particular focus. */
export type TrainingChoice = '' | 'none' | TrainingId;

/**
 * Why the first screen could not get into a room. The server's own codes, plus
 * what the browser can tell for itself: `unreachable` (no answer at all), and
 * the three things the server's catch-all codes mean before a room exists
 * (`bad_name`, `demo_unavailable`, `server_full`).
 */
export type LobbyErrorKey = ErrorCode | 'unreachable' | 'bad_name' | 'demo_unavailable' | 'server_full';

const and = (names: string[]) => names.join(' and ');

export const en = {
  /** The first screen, before any room. */
  app: {
    /** The browser tab. */
    documentTitle: 'Co-op Football — Boardroom',
    eyebrow: 'Co-op Football Management',
    title: 'The Boardroom',
    intro: 'Open a room, send the link to your friends, and run the club by vote. Up to four of you watch the same match on the boardroom TV.',
    /** Names the group of language buttons for screen readers. */
    language: 'Language',
    nameLabel: 'Your name',
    namePlaceholder: 'e.g. Sam',
    createRoom: 'Create room',
    connecting: 'Connecting…',
    startThursday: "Or start on Thursday: pick Saturday's team (10 minutes)",
    orJoin: 'or join a friend',
    codePlaceholder: 'CODE',
    codeLabel: 'Room code',
    joinRoom: 'Join room',
    joinRoomCode: (code: string) => `Join room ${code}`,
    joining: 'Joining…',
    createInstead: 'Create a different room instead',
    returning: (code: string) => `Returning to room ${code}…`,
    supersededTitle: 'Open in another tab',
    supersededBody: 'Your seat in this room moved to a newer tab or window. Each board member has one seat.',
    useThisTab: 'Use this tab instead',
  },

  /**
   * Why the first screen could not get into a room, by code. A code that is
   * missing here shows the server's own message instead: `bad_request`,
   * `not_allowed` and `save_incompatible` are left out on purpose, because the
   * server uses each for several different things and says which in its message.
   */
  errors: {
    unreachable: 'Could not reach the room server.',
    room_not_found: 'That room does not exist any more.',
    room_full: `This room already has ${MAX_MEMBERS} board members.`,
    bad_identity: 'This browser is not a member of that room.',
    bad_name: 'Enter a display name.',
    demo_unavailable: 'That demo is not available on this server.',
    server_full: 'The server is full. Try again later.',
  } as Partial<Record<LobbyErrorKey, string>>,

  /** Said by the browser itself when it cannot pass something on. */
  connection: {
    notSent: 'Not connected. Your action was not sent.',
  },

  /** The top bar of a room, and the last page of the week. */
  room: {
    brand: 'The Boardroom',
    roomLabel: 'Room',
    copyInvite: 'Copy invite link',
    inviteCopied: 'Link copied',
    /** Asked in a browser prompt when the clipboard is not available. */
    invitePrompt: 'Copy this invite link',
    copyReport: 'Copy test report',
    reportCopied: 'Report copied',
    copyReportTitle: 'What was played, whether voice connected, who waited and who read what: as text, to send to whoever is fixing the game',
    reportSelect: 'Select all of this and copy it:',
    close: 'Close',
    connected: 'Connected',
    reconnecting: 'Reconnecting…',
    leave: 'Leave',
    phase: {
      lobby: 'Before the meeting',
      meeting: 'The board meeting',
      aftermath: 'The board meeting',
      matchdayTuesday: 'Tuesday: matchday',
      matchdaySaturday: 'Saturday: matchday',
      review: 'After the match',
      clubday: 'Thursday: the team sheet',
      monday: 'Monday: an offer',
      done: 'The week',
    },
    verdict: 'The verdict',
    week: 'The week',
    /** The week's results side by side; each one comes from the server. */
    results: (results: string[]) => results.join(' · '),
    savedAs: (code: string) => `Saved as room ${code}.`,
    /** Tooltip on "Saved as room": which version of everything this week was played under. */
    savedTitle: (scenario: string, scenarioVersion: number, saveVersion: number, engine: number) =>
      `${scenario} v${scenarioVersion} · save format ${saveVersion} · engine ${engine}`,
  },

  /** The departments, as short names. */
  roles: {
    recruitment: 'Recruitment',
    tactics: 'Tactics',
    development: 'Development',
    analysis: 'Analysis',
  } satisfies Record<RoleId, string>,

  /** The places in the boardroom, as written on their name plates and at the head of their panels. */
  stations: {
    tactics: 'Tactics board',
    tv: 'The TV',
    development: 'Academy board',
    recruitment: 'Recruitment desk',
    analysis: "Analyst's desk",
    table: 'The meeting table',
  } satisfies Record<StationId, string>,

  /** In the room, before the meeting opens. */
  lobby: {
    secretary: 'From the club secretary',
    takeDepartment: 'Take a department',
    /** Under a department that is yours. */
    yours: 'Yours',
    /** Under a department nobody has taken. */
    free: 'Free',
    giveUp: 'Give it up',
    take: {
      recruitment: 'Take Recruitment',
      tactics: 'Take Tactics',
      development: 'Take Development',
      analysis: 'Take Analysis',
    } satisfies Record<RoleId, string>,
    ready: 'Ready?',
    needTwo: 'A vote needs two of you: send the invite link.',
    startsClock: 'This starts the clock.',
    openMeeting: 'Open the meeting',
  },

  /** The list of chairs: who is here, what they run, where they stand, how they voted. */
  seats: {
    title: 'The board',
    /** After your own name. */
    you: '(you)',
    away: 'away',
    noDepartment: 'no department',
    /** One member's departments, already as short names. */
    departments: (names: string[]) => names.join(' + '),
    where: {
      table: 'at the table',
      tv: 'at the TV',
      recruitment: 'recruitment desk',
      tactics: 'tactics board',
      development: 'academy board',
      analysis: "analyst's desk",
      walking: 'walking',
    } satisfies Record<StationId | 'walking', string>,
    emptySeat: 'empty seat',
    /** Beside a member who came in after the vote opened. */
    noVote: 'no vote',
    voted: { yes: 'yes', no: 'no', pending: '…' },
  },

  /** What the board answers to: supporters, bank and league table. */
  standing: {
    title: 'You answer to',
    /** {mood} is the supporters' mood in a word, from the server. */
    supporters: 'Supporters {mood}',
    trustLabel: (trust: number) => `Supporters' trust ${trust} out of 100`,
    /** The last thing the supporters said, when it raised their trust and when it lowered it. */
    saidUp: (text: string) => `▲ "${text}"`,
    saidDown: (text: string) => `▼ "${text}"`,
    /** {state} is one of the two entries below, coloured. */
    bank: 'Bank {state}',
    bankOk: (cash: string, target: string) => `${cash} of ${target} ✓`,
    bankShort: (cash: string, target: string, short: string) => `${cash} of ${target} · ${short} short`,
    /** {place} is the entry below, coloured. */
    table: 'Table {place}',
    place: (position: number, points: number) => `${position}th · ${points} pts`,
  },

  /** A formal vote: the bar where everyone is looking, and the paper record. */
  ballot: {
    /** {seconds} is the entry below, in bold. */
    voteTag: 'Vote {seconds}',
    seconds: (n: number) => `${n}s`,
    /** A proposer or sharer whose name is not known. */
    someone: 'Someone',
    member: 'Member',
    yesNeeded: (yes: number, threshold: number) => `${yes} of ${threshold} yes votes needed`,
    /** Tooltip on one member's dot. */
    pip: {
      yes: (name: string) => `${name}: yes`,
      no: (name: string) => `${name}: no`,
      pending: (name: string) => `${name}: not voted yet`,
    },
    need: (yes: number, threshold: number) => `${yes}/${threshold} yes`,
    voteYesLabel: 'Vote yes',
    voteNoLabel: 'Vote no',
    /** {key} is the key cap below. */
    yesButton: '{key} Yes',
    noButton: '{key} No',
    /**
     * The letters shown on the two key caps. The keys themselves are the ones
     * marked Y and N on an English keyboard, wherever the layout puts other
     * letters on them: show the letter your readers see on those keys.
     */
    yesKey: 'Y',
    noKey: 'N',
    openedBefore: 'Opened before you sat down',
    youVoted: { yes: 'You voted yes', no: 'You voted no' },
    reconnecting: 'Reconnecting…',
    formalVote: 'Formal vote',
    lastVote: 'Last vote',
    mark: { yes: 'Yes', no: 'No', pending: '…' },
    proposer: 'proposer',
    needs: (threshold: number, eligible: number) => `Needs ${threshold} of ${eligible}. Votes are final.`,
    approved: (yes: number, no: number) => `Approved ${yes}–${no}.`,
    approvedTooLate: (yes: number, no: number) => `Approved ${yes}–${no}, but the offer had gone. Nothing changed.`,
    ranOut: (yes: number, no: number) => `Ran out of time at ${yes}–${no}. Nothing changed.`,
    notApproved: (yes: number, no: number) => `Not approved, ${yes}–${no}. Nothing changed.`,
    stamp: { approved: 'Approved', tooLate: 'Too late', expired: 'Expired', rejected: 'Rejected' },
  },

  minutes: {
    title: (count: number) => `Minutes (${count})`,
  },

  /** A staff report card. */
  report: {
    sharedBy: (name: string) => `shared by ${name}`,
    numbers: (count: number) => `Numbers (${count})`,
  },

  lineup: {
    /** The captain's mark after his name. */
    captain: 'C',
  },

  /** The head of a promise card, by how the promise stands. */
  promise: {
    due: 'Promise due',
    kept: 'Promise kept',
    broken: 'Promise broken',
  },

  /** Between matches: the room you walk around, and the panel for where you stand. */
  boardroom: {
    someone: 'Someone',
    /** Under the room: where you are. */
    youAre: {
      table: 'You are at the table.',
      tv: 'You are at the TV.',
      recruitment: 'You are at the recruitment desk.',
      tactics: 'You are at the tactics board.',
      development: 'You are at the academy board.',
      analysis: "You are at the analyst's desk.",
      walking: 'You are walking.',
    } satisfies Record<StationId | 'walking', string>,
    clipOnTv: (name: string) => `${name} has a clip on the TV.`,
    walkToTv: 'Walk to the TV',
    voteFromHere: 'Vote from here.',
    /** Tooltip on each name plate. */
    walkTo: {
      tactics: 'Walk to tactics board',
      tv: 'Walk to the tv',
      development: 'Walk to academy board',
      recruitment: 'Walk to recruitment desk',
      analysis: "Walk to analyst's desk",
      table: 'Walk to the meeting table',
    } satisfies Record<StationId, string>,
    /** The small word under a name plate. */
    marks: {
      yourReports: (n: number) => `your ${n} report${n === 1 ? '' : 's'}`,
      yours: 'yours',
      clipOn: 'a clip is on',
      reports: (n: number) => `${n} report${n === 1 ? '' : 's'}`,
    },
    /** The countdown above the room: a heading, the clock, and what the clock runs to. */
    clock: {
      meeting: { title: 'Before the deadline', to: 'to the deadline' },
      aftermath: { title: 'After the deadline', to: 'to kick-off' },
      clubday: { title: 'Thursday', to: 'to the team sheet' },
      monday: { title: 'Monday', to: 'an offer to answer' },
    },

    // The meeting table.
    mondayIntro: 'Loan him, or keep him?',
    dayIntro: (opponent: string) => `Pick the centre-backs and the training for ${opponent}.`,
    whatAbout: 'What is this about?',
    /** {amount} is a sum of money, in bold. */
    funds: 'Funds {amount}',
    /** {bill} is the wage bill, in bold; {budget} is the wage budget. */
    wages: 'Wages {bill} / {budget}',
    /** {focus} is what the squad is training on (from the server), or the entry below. */
    training: 'Training {focus}',
    trainingNone: 'none',
    physio: 'The physio',
    nothingOnTable: 'Nothing on the table yet.',
    putToVote: 'Put to a vote',
    defenceTonight: 'Defence tonight',
    defenceFor: (opponent: string) => `Defence for ${opponent}`,
    defenceSaturday: "Saturday's defence",

    // The TV.
    clip: 'Clip',
    shownBy: (name: string) => `shown by ${name}`,
    tuning: 'Tuning the TV…',
    everyoneWatches: 'Everyone standing here watches.',
    putClipOn: 'Put a clip on',
    noClips: 'No clips yet.',
    /** A moment of the last match, offered as a clip: its clock time and what happened. */
    clipMoment: (clock: string, text: string) => `${clock} ${text}`,

    // A department's desk.
    onTable: 'On the table',
    putOnTable: 'Put on the table',
    clipAtTv: 'Clip at the TV.',
    /** Who runs the desk you are standing at, after the department's name. */
    deskYours: 'yours',
    deskNobody: 'nobody',
    showingYou: (name: string) => `${name} is showing you these.`,
    notYours: (name: string) => `${name}'s. Readable when ${name} is here with you.`,
    nobodyRuns: 'Nobody runs this.',
    nothingNew: 'Nothing new.',
    more: (count: number) => `More (${count})`,

    // Standing nowhere in particular.
    onYourFeet: 'On your feet',
    clickPlate: 'Click a name plate to walk there.',

    // The gate before a stage moves on.
    readyUndo: 'Ready ✓ (undo)',
    /** `label` is the server's name for what comes next. */
    ready: (label: string) => `Ready: ${label.toLowerCase()}`,
    movesOn: 'Moves on when everyone is ready.',
    /** `names` are the members not ready yet, with `waitingYou` standing in for yourself. */
    waitingFor: (names: string[]) => `Waiting for ${and(names)}.`,
    waitingYou: 'you',
  },

  /** Thursday's private form: each member's own view, lodged before anyone talks. */
  ownView: {
    title: 'Your view first',
    /** {view} is what was lodged, in bold: `noPreference`, or `both` below. */
    lodged: 'Lodged: {view}.',
    noPreference: 'no preference',
    /** The pair and the training together: `pair` is a pair's name or one of the two entries below; `training` is one of `onTraining`. */
    both: (pair: string, training: string) => `${pair}; ${training}`,
    pairNone: 'no preference on the pair',
    /** A pair that was lodged but is no longer on the list. */
    pairUnknown: 'a pair',
    onTraining: {
      '': 'no preference on training',
      none: 'no focus on training',
      recovery: 'recovery on training',
      restDefence: 'rest defence on training',
      buildup: 'playing out on training',
    } satisfies Record<TrainingChoice, string>,
    change: 'Change',
    privateNote: 'Private. Binds nobody.',
    centreBacks: 'Centre-backs',
    training: 'Training',
    /** In the two lists, and on the button that lodges nothing. */
    noPreferenceOption: 'No preference',
    lodge: 'Lodge my view',
    /** `names` are the members still to answer. */
    deadline: (seconds: number, names: string[]) => `Voting opens in ${seconds}s, or when ${and(names)} answer${names.length === 1 ? 's' : ''}.`,
  },

  /** What the squad can work on, as offered on Thursday's form. */
  training: {
    '': 'No preference',
    none: 'No focus',
    recovery: 'Recovery',
    restDefence: 'Rest defence',
    buildup: 'Playing out',
  } satisfies Record<TrainingChoice, string>,

  /** Voice between the board members. */
  voice: {
    title: 'Voice',
    join: 'Join voice',
    asking: 'Waiting for your microphone…',
    denied: 'The browser refused the microphone. Allow it for this site and try again.',
    unavailable: 'This browser cannot do voice here (it needs a secure page and a microphone).',
    micOn: 'Mic on',
    muted: 'Muted',
    /** Tooltips on the small microphone beside a name. */
    micOnTitle: 'Microphone on',
    mutedTitle: 'Muted',
    meterTitle: 'Lights up when your microphone picks you up',
    leave: 'Leave voice',
    unblock: 'Your browser is holding the sound back: click to hear the others',
    /** The key is the one marked M on an English keyboard: name the letter your readers see on it. */
    mutedHint: 'Muted. Press M to speak.',
    nobodyJoined: 'Nobody else has joined voice yet.',
    heardBy: (names: string[]) => `Heard by ${and(names)}.`,
    nobodyNear: 'Nobody is close enough to hear you.',
    /** A member whose name is not known. */
    unknownName: '?',
    /** After a member's name: how your sound reaches them. */
    link: {
      direct: 'connected',
      relay: 'connected through the relay',
      connecting: 'connecting…',
      failed: 'cannot connect',
    },
    failedWithRelay:
      'Your browser and theirs cannot reach each other, even through the relay. Check that neither of you is on a network that blocks calls; the game itself still works.',
    failedNoRelay:
      'Your network and theirs will not connect directly, and this server has no relay (a TURN server) to fall back on. The game still works; use a phone call for now and tell whoever runs the server.',
    ringBell: 'Ring the bell',
    bellRinging: (secondsLeft: number) => `Bell · ${secondsLeft}s`,
  },

  /** How to take a match: everyone picks, most picks wins. */
  watch: {
    question: 'How do you want this match? Most picks wins.',
    /** Each way's name, how long it takes, and the two together as a tooltip. */
    modes: {
      full: { name: 'Watch it', time: 'about 4½ min', tip: 'Watch it: about 4½ min' },
      highlights: { name: 'Highlights', time: 'about 2½ min', tip: 'Highlights: about 2½ min' },
      result: { name: 'Just the result', time: 'a few seconds', tip: 'Just the result: a few seconds' },
    } satisfies Record<WatchMode, { name: string; time: string; tip: string }>,
    /** Who picked one way, and what stands there when nobody did. */
    picks: (names: string[]) => names.join(', '),
    nobody: '—',
  },

  /** Matchday: the TV and the panel beside it. */
  match: {
    /** Beside our own team's name on the scoreboard. */
    us: 'us',
    /** The score on its own, home goals first. */
    score: (home: number, away: number) => `${home}–${away}`,
    scoreline: (home: string, homeGoals: number, awayGoals: number, away: string) => `${home} ${homeGoals}–${awayGoals} ${away}`,
    tuning: 'Tuning the TV…',
    // What is about to be played.
    halfTime: 'Half-time · the second half to play',
    toFullTime: (clock: string) => `${clock} · to full time`,
    shortSpell: (clock: string) => `${clock} · a short spell`,
    /** {team} is our short name, in our colour. The pitch is never mirrored: ours always attack towards the right-hand goal. */
    attack: '{team} attack left to right.',
    theyPress: 'They press.',
    theySitDeep: 'They sit deep and break.',
    /** A player who is in the side because of a vote: {name} in bold, {note} why (from the server). */
    playerNote: '{name}: {note}',
    trained: (focus: string) => `Trained: ${focus}.`,
    kickOff: 'Kick off',
    clipTag: (title: string) => `Clip · ${title}`,
    live: 'Live',
    standby: 'Standby',
    ended: 'Ended',
    /** Shown while a quiet spell is hurried through. */
    skipping: '▶▶',
    skippingTitle: 'Nothing is happening near either goal, so the match is being shown quickly',
    // What the marks on the pitch mean.
    keyBackLine: 'our back line',
    keyOnBall: 'on the ball',
    keyCaptain: 'captain',
    keyPoint: 'click the pitch to point',
    currentPlan: 'current plan',
    propose: (label: string) => `Propose: ${label}`,
    /** How the current plan was voted in. */
    decidedBy: (yes: number, no: number, clock: string, proposer: string) => `${yes}–${no} at ${clock}, ${proposer}.`,
    reacted: (count: number, of: number) => `${count} of ${of} players have reacted`,
    needTwo: 'A vote needs two of you.',
    notebook: 'The notebook',
    noteMoment: (left: number) => `Note this moment (${left} left)`,
    hasNotebook: (name: string) => `${name} has the notebook.`,
    nobodyNotebook: 'Nobody has the notebook.',
    /** `clocks` are the times noted so far. */
    noted: (clocks: string[]) => `Noted: ${clocks.join(', ')}`,
    moments: 'Moments',
    ourDefence: 'Our defence',
    votesSoFar: (count: number) => `Votes so far (${count})`,
    /** One past vote, after its name: how it went, the count, who proposed it. */
    decision: {
      yes: (yes: number, no: number, proposer: string) => `yes ${yes}–${no}, ${proposer}`,
      no: (yes: number, no: number, proposer: string) => `no ${yes}–${no}, ${proposer}`,
      tooLate: (yes: number, no: number, proposer: string) => `too late ${yes}–${no}, ${proposer}`,
    },
  },

  /** After a match. */
  review: {
    youDecided: 'You decided',
    whatHappened: 'What happened',
    headers: 'Headers',
    headersTitle: 'Headers won, of those he contested',
    beatenBehind: 'Beaten in behind',
    beatenBehindTitle: 'Times the runner got there first, of balls played in behind on his side',
    stoppedPassed: 'Stopped / passed',
    stoppedPassedTitle: 'Men running at him with the ball: stopped / went past',
    beforeYouTalked: 'Before you talked',
    whatYouHadSeen: 'What you had seen',
    watchAgain: 'Watch again',
    /** A moment to watch again: its clock time and what happened. */
    moment: (clock: string, text: string) => `${clock} ${text}`,
    matchNumbers: 'Match numbers',
    onToThursday: 'On to Thursday',
    onToMonday: 'On to Monday',
    replay: 'Replay',
  },

  /**
   * The pitch itself. Not wired up yet: the pitch is drawn elsewhere
   * (client/src/pitch) and still carries these in English. Its banners are
   * drawn in a pixel alphabet that has only Latin capitals.
   */
  pitch: {
    label: 'Live match pitch. Click to point at a spot for the other board members.',
    instructionSent: 'INSTRUCTION SENT TO THE PLAYERS',
    goal: 'GOAL!',
    saved: 'SAVED',
    parried: 'PUSHED AWAY',
    post: 'OFF THE POST',
    blocked: 'BLOCKED',
    wide: 'OFF TARGET',
  },
};
