import { MAX_MEMBERS } from '@fc/shared';
import type { en, LobbyErrorKey } from './en';

// Every word the screens say on their own, in Hebrew. Not a translation of
// en.ts line by line: the same game, said the way it is said in Israel (see
// docs/translation-notes.md).
//
// How this file speaks:
//  - The board as a group is אתם. One member alone is addressed in forms that
//    are written the same for a man and a woman (שלך, הצבעת, הגעת), or with an
//    infinitive on a button (להצטרף, לצאת).
//  - Names arrive as typed, so a prefix (ל, ו, כש) is joined to a Hebrew name
//    and hyphenated to anything else: לדנה, ל-Sam.
//  - Vote counts are written yes first with an en dash, like a score.

type Dict = typeof en;

const HEBREW_FIRST = /^[א-ת]/;

/** A one-letter prefix on a name: joined to a Hebrew word, hyphenated to a Latin one or a number. */
const attach = (prefix: string, word: string) => (HEBREW_FIRST.test(word) ? `${prefix}${word}` : `${prefix}-${word}`);

/** "דנה", "דנה ויואב", "דנה, יואב ורון". */
const list = (names: string[]) => {
  if (names.length < 2) return names.join('');
  return `${names.slice(0, -1).join(', ')} ${attach('ו', names[names.length - 1] ?? '')}`;
};

/** One, two (with the dual's own word) or many of something: "דוח אחד", "שני דוחות", "5 דוחות". */
const count = (n: number, one: string, two: string, many: string) => (n === 1 ? one : n === 2 ? two : `${n} ${many}`);

/** Seconds inside a sentence, after "בעוד": "שנייה", "20 שניות". */
const secs = (n: number) => (n === 1 ? 'שנייה' : `${n} שניות`);

/** What stands in for yourself in the list of members who are not ready yet. */
const TO_YOU = 'לך';

export const he: Dict = {
  /** The first screen, before any room. */
  app: {
    documentTitle: 'כדורגל קו-אופ — חדר הישיבות',
    eyebrow: 'ניהול כדורגל בקו-אופ',
    title: 'חדר הישיבות',
    intro: 'פותחים חדר, שולחים את הקישור לחברים ומנהלים את המועדון בהצבעות. עד ארבעה מכם צופים באותו משחק בטלוויזיה של חדר הישיבות.',
    language: 'שפה',
    nameLabel: 'השם שלך',
    namePlaceholder: 'למשל דנה',
    createRoom: 'לפתוח חדר',
    connecting: 'מתחברים…',
    startThursday: 'או להתחיל ביום חמישי: בוחרים את ההרכב לשבת (10 דקות)',
    orJoin: 'או להצטרף לחדר של חברים',
    codePlaceholder: 'קוד',
    codeLabel: 'קוד החדר',
    joinRoom: 'להצטרף לחדר',
    joinRoomCode: (code: string) => `להצטרף לחדר ${code}`,
    joining: 'מצטרפים…',
    createInstead: 'לפתוח חדר אחר במקום',
    returning: (code: string) => `חוזרים לחדר ${code}…`,
    supersededTitle: 'פתוח בלשונית אחרת',
    supersededBody: 'הכיסא שלך בחדר הזה עבר ללשונית או לחלון חדשים יותר. לכל חבר הנהלה יש כיסא אחד.',
    useThisTab: 'להמשיך בלשונית הזאת',
  },

  /** Why the first screen could not get into a room, by code. */
  errors: {
    unreachable: 'אין קשר עם שרת החדרים.',
    room_not_found: 'החדר הזה כבר לא קיים.',
    room_full: `בחדר הזה כבר יש ${MAX_MEMBERS} חברי הנהלה.`,
    bad_identity: 'הדפדפן הזה לא רשום כחבר בחדר הזה.',
    bad_name: 'צריך לכתוב שם.',
    demo_unavailable: 'הדמו הזה לא זמין בשרת הזה.',
    server_full: 'השרת מלא. אפשר לנסות שוב מאוחר יותר.',
  } as Partial<Record<LobbyErrorKey, string>>,

  /** Said by the browser itself when it cannot pass something on. */
  connection: {
    notSent: 'אין חיבור. הפעולה שלך לא נשלחה.',
  },

  /** The top bar of a room, and the last page of the week. */
  room: {
    brand: 'חדר הישיבות',
    roomLabel: 'חדר',
    copyInvite: 'להעתיק קישור הזמנה',
    inviteCopied: 'הקישור הועתק',
    invitePrompt: 'קישור ההזמנה, להעתקה',
    copyReport: 'להעתיק דוח בדיקה',
    reportCopied: 'הדוח הועתק',
    copyReportTitle: 'מה שוחק, אם הקול התחבר, מי חיכה ומי קרא מה: כטקסט, לשליחה למי שמתקן את המשחק',
    reportSelect: 'מסמנים את הכול ומעתיקים:',
    close: 'לסגור',
    connected: 'מחוברים',
    reconnecting: 'מתחברים מחדש…',
    leave: 'לצאת',
    phase: {
      lobby: 'לפני הישיבה',
      meeting: 'ישיבת ההנהלה',
      aftermath: 'ישיבת ההנהלה',
      matchdayTuesday: 'יום שלישי: יום משחק',
      matchdaySaturday: 'שבת: יום משחק',
      review: 'אחרי המשחק',
      clubday: 'יום חמישי: ההרכב',
      monday: 'יום שני: הצעה',
      done: 'השבוע',
    },
    verdict: 'פסק הדין',
    week: 'השבוע',
    results: (results: string[]) => results.join(' · '),
    savedAs: (code: string) => `נשמר כחדר ${code}.`,
    savedTitle: (scenario: string, scenarioVersion: number, saveVersion: number, engine: number) =>
      `${scenario} גרסה ${scenarioVersion} · פורמט שמירה ${saveVersion} · מנוע ${engine}`,
  },

  /** The departments, as short names. */
  roles: {
    recruitment: 'סקאוטינג ורכש',
    tactics: 'טקטיקה',
    development: 'מחלקת הנוער',
    analysis: 'ניתוח יריבים',
  },

  /** The places in the boardroom. A desk is an עמדה, so that השולחן is always the meeting table. */
  stations: {
    tactics: 'לוח הטקטיקה',
    tv: 'הטלוויזיה',
    development: 'לוח הנוער',
    recruitment: 'עמדת הרכש',
    analysis: 'עמדת האנליסט',
    table: 'שולחן הישיבות',
  },

  /** In the room, before the meeting opens. */
  lobby: {
    secretary: 'ממזכירות המועדון',
    takeDepartment: 'בוחרים מחלקה',
    yours: 'שלך',
    free: 'פנויה',
    giveUp: 'לוותר עליה',
    take: {
      recruitment: 'לקחת סקאוטינג ורכש',
      tactics: 'לקחת טקטיקה',
      development: 'לקחת את מחלקת הנוער',
      analysis: 'לקחת ניתוח יריבים',
    },
    ready: 'מוכנים?',
    needTwo: 'להצבעה צריך שניים: שלחו את קישור ההזמנה.',
    startsClock: 'מכאן השעון רץ.',
    openMeeting: 'לפתוח את הישיבה',
  },

  /** The list of chairs: who is here, what they run, where they stand, how they voted. */
  seats: {
    title: 'ההנהלה',
    you: '(אני)',
    away: 'בחוץ',
    noDepartment: 'בלי מחלקה',
    departments: (names: string[]) => names.join(' + '),
    where: {
      table: 'ליד השולחן',
      tv: 'מול הטלוויזיה',
      recruitment: 'עמדת הרכש',
      tactics: 'לוח הטקטיקה',
      development: 'לוח הנוער',
      analysis: 'עמדת האנליסט',
      walking: 'בדרך',
    },
    emptySeat: 'כיסא ריק',
    noVote: 'בלי קול',
    voted: { yes: 'בעד', no: 'נגד', pending: '…' },
  },

  /** What the board answers to: supporters, bank and league table. */
  standing: {
    title: 'מי שופט אתכם',
    supporters: 'האוהדים {mood}',
    trustLabel: (trust: number) => `אמון האוהדים: ${trust} מתוך 100`,
    saidUp: (text: string) => `▲ "${text}"`,
    saidDown: (text: string) => `▼ "${text}"`,
    bank: 'הבנק {state}',
    bankOk: (cash: string, target: string) => `${cash} מתוך ${target} ✓`,
    bankShort: (cash: string, target: string, short: string) => `${cash} מתוך ${target} · חסרים ${short}`,
    table: 'הטבלה {place}',
    place: (position: number, points: number) => `מקום ${position} · ${points} נק'`,
  },

  /** A formal vote: the bar where everyone is looking, and the paper record. */
  ballot: {
    voteTag: 'הצבעה {seconds}',
    seconds: (n: number) => `${n} שנ'`,
    someone: 'מישהו',
    member: 'חבר הנהלה',
    yesNeeded: (yes: number, threshold: number) => `בעד: ${yes} מתוך ${threshold} שצריך`,
    pip: {
      yes: (name: string) => `${name}: בעד`,
      no: (name: string) => `${name}: נגד`,
      pending: (name: string) => `${name}: עדיין אין הצבעה`,
    },
    need: (yes: number, threshold: number) => `${yes}/${threshold} בעד`,
    voteYesLabel: 'להצביע בעד',
    voteNoLabel: 'להצביע נגד',
    yesButton: '{key} בעד',
    noButton: '{key} נגד',
    /** The keys are the physical Y and N: a Hebrew keyboard has the Latin letters printed on them too. */
    yesKey: 'Y',
    noKey: 'N',
    openedBefore: 'נפתחה לפני שהתיישבת',
    youVoted: { yes: 'הצבעת בעד', no: 'הצבעת נגד' },
    reconnecting: 'מתחברים מחדש…',
    formalVote: 'הצבעה רשמית',
    lastVote: 'ההצבעה האחרונה',
    mark: { yes: 'בעד', no: 'נגד', pending: '…' },
    proposer: 'הצד המציע',
    needs: (threshold: number, eligible: number) => `צריך ${threshold} בעד מתוך ${eligible}. ההצבעות סופיות.`,
    approved: (yes: number, no: number) => `אושר ${yes}–${no}.`,
    approvedTooLate: (yes: number, no: number) => `אושר ${yes}–${no}, אבל ההצעה כבר פקעה. שום דבר לא השתנה.`,
    ranOut: (yes: number, no: number) => `נגמר הזמן ב-${yes}–${no}. שום דבר לא השתנה.`,
    notApproved: (yes: number, no: number) => `לא אושר, ${yes}–${no}. שום דבר לא השתנה.`,
    stamp: { approved: 'אושר', tooLate: 'מאוחר מדי', expired: 'פג הזמן', rejected: 'נדחה' },
  },

  minutes: {
    title: (n: number) => `פרוטוקול (${n})`,
  },

  /** A staff report card. */
  report: {
    sharedBy: (name: string) => `שותף ע"י ${name}`,
    numbers: (n: number) => `המספרים (${n})`,
  },

  lineup: {
    /** The captain's mark after his name. */
    captain: 'ק',
  },

  /** The head of a promise card, by how the promise stands. */
  promise: {
    due: 'הבטחה פתוחה',
    kept: 'הבטחה קוימה',
    broken: 'הבטחה הופרה',
  },

  /** Between matches: the room you walk around, and the panel for where you stand. */
  boardroom: {
    someone: 'מישהו',
    youAre: {
      table: 'הגעת לשולחן הישיבות.',
      tv: 'הגעת לטלוויזיה.',
      recruitment: 'הגעת לעמדת הרכש.',
      tactics: 'הגעת ללוח הטקטיקה.',
      development: 'הגעת ללוח הנוער.',
      analysis: 'הגעת לעמדת האנליסט.',
      walking: 'בדרך…',
    },
    clipOnTv: (name: string) => `${attach('ל', name)} יש קטע בטלוויזיה.`,
    walkToTv: 'ללכת לטלוויזיה',
    voteFromHere: 'אפשר להצביע מכאן.',
    walkTo: {
      tactics: 'ללכת ללוח הטקטיקה',
      tv: 'ללכת לטלוויזיה',
      development: 'ללכת ללוח הנוער',
      recruitment: 'ללכת לעמדת הרכש',
      analysis: 'ללכת לעמדת האנליסט',
      table: 'ללכת לשולחן הישיבות',
    },
    marks: {
      yourReports: (n: number) => `${count(n, 'דוח אחד', 'שני דוחות', 'דוחות')} שלך`,
      yours: 'שלך',
      clipOn: 'קטע משודר',
      reports: (n: number) => count(n, 'דוח אחד', 'שני דוחות', 'דוחות'),
    },
    clock: {
      meeting: { title: 'לפני הדדליין', to: 'עד הדדליין' },
      aftermath: { title: 'אחרי הדדליין', to: 'עד שריקת הפתיחה' },
      clubday: { title: 'יום חמישי', to: 'עד הגשת ההרכב' },
      monday: { title: 'יום שני', to: 'הצעה שמחכה לתשובה' },
    },

    // The meeting table.
    mondayIntro: 'להשאיל אותו או להשאיר אותו?',
    dayIntro: (opponent: string) => `בחרו את צמד הבלמים ואת האימון לקראת ${opponent}.`,
    whatAbout: 'על מה מדובר?',
    funds: 'בקופה {amount}',
    wages: 'שכר {bill} / {budget}',
    training: 'אימון {focus}',
    trainingNone: 'בלי דגש',
    physio: 'הפיזיותרפיסט',
    nothingOnTable: 'השולחן עדיין ריק.',
    putToVote: 'להעלות להצבעה',
    defenceTonight: 'ההגנה הערב',
    defenceFor: (opponent: string) => `ההגנה מול ${opponent}`,
    defenceSaturday: 'ההגנה בשבת',

    // The TV.
    clip: 'קטע',
    shownBy: (name: string) => `הועלה ע"י ${name}`,
    tuning: 'מכוונים את הטלוויזיה…',
    everyoneWatches: 'כל מי שעומד כאן צופה.',
    putClipOn: 'להעלות קטע',
    noClips: 'אין עדיין קטעים.',
    clipMoment: (clock: string, text: string) => `${clock} ${text}`,

    // A department's desk.
    onTable: 'על השולחן',
    putOnTable: 'להניח על השולחן',
    clipAtTv: 'הקטע בטלוויזיה.',
    deskYours: 'שלך',
    deskNobody: 'אף אחד',
    showingYou: (name: string) => `${name} מראה לך את אלה.`,
    notYours: (name: string) => `של ${name}. אפשר לקרוא ${attach('כש', name)} כאן איתך.`,
    nobodyRuns: 'אף אחד לא מנהל את המחלקה.',
    nothingNew: 'אין חדש.',
    more: (n: number) => `עוד (${n})`,

    // Standing nowhere in particular.
    onYourFeet: 'על הרגליים',
    clickPlate: 'לוחצים על שלט כדי ללכת אליו.',

    // The gate before a stage moves on.
    readyUndo: 'אישרתי ✓ (ביטול)',
    ready: (label: string) => `מבחינתי אפשר: ${label}`,
    movesOn: 'ממשיכים כשכולם מאשרים.',
    waitingFor: (names: string[]) => `מחכים ${list(names.map((n) => (n === TO_YOU ? TO_YOU : attach('ל', n))))}.`,
    waitingYou: TO_YOU,
  },

  /** Thursday's private form: each member's own view, lodged before anyone talks. */
  ownView: {
    title: 'קודם הדעה שלך',
    lodged: 'נרשם: {view}.',
    noPreference: 'בלי העדפה',
    both: (pair: string, training: string) => `${pair}; ${training}`,
    pairNone: 'בלי העדפה לצמד',
    pairUnknown: 'צמד כלשהו',
    onTraining: {
      '': 'בלי העדפה לאימון',
      none: 'אימון בלי דגש',
      recovery: 'אימון התאוששות',
      restDefence: 'אימון שמירה מאחור בזמן התקפה',
      buildup: 'אימון יציאה עם הכדור',
    },
    change: 'לשנות',
    privateNote: 'פרטי. לא מחייב אף אחד.',
    centreBacks: 'בלמים',
    training: 'אימון',
    noPreferenceOption: 'בלי העדפה',
    lodge: 'לרשום את דעתי',
    deadline: (seconds: number, names: string[]) => {
      const opens = `ההצבעה נפתחת בעוד ${secs(seconds)}`;
      if (names.length === 0) return `${opens}.`;
      return names.length === 1 ? `${opens}, או כשתגיע התשובה של ${names[0]}.` : `${opens}, או כשיגיעו התשובות של ${list(names)}.`;
    },
  },

  /** What the squad can work on, as offered on Thursday's form. */
  training: {
    '': 'בלי העדפה',
    none: 'בלי דגש',
    recovery: 'התאוששות',
    restDefence: 'שמירה מאחור בזמן התקפה',
    buildup: 'יציאה עם הכדור',
  },

  /** Voice between the board members. */
  voice: {
    title: 'שיחה קולית',
    join: 'להצטרף לשיחה',
    asking: 'מחכים למיקרופון שלך…',
    denied: 'הדפדפן חסם את המיקרופון. צריך לאשר אותו לאתר הזה ולנסות שוב.',
    unavailable: 'הדפדפן הזה לא יכול להפעיל כאן קול (צריך דף מאובטח ומיקרופון).',
    micOn: 'המיקרופון פתוח',
    muted: 'מושתק',
    micOnTitle: 'מיקרופון פתוח',
    mutedTitle: 'מושתק',
    meterTitle: 'נדלק כשהמיקרופון קולט אותך',
    leave: 'לצאת מהשיחה',
    unblock: 'הדפדפן חוסם את הקול: לחיצה כאן כדי לשמוע את האחרים',
    /** The key is the physical M. */
    mutedHint: 'מושתק. לוחצים M כדי לדבר.',
    nobodyJoined: 'אף אחד אחר עוד לא הצטרף לשיחה.',
    heardBy: (names: string[]) => `שומעים אותך: ${list(names)}.`,
    nobodyNear: 'אף אחד לא מספיק קרוב כדי לשמוע אותך.',
    unknownName: '?',
    link: {
      direct: 'יש חיבור',
      relay: 'חיבור דרך הממסר',
      connecting: 'מתחברים…',
      failed: 'אין חיבור',
    },
    failedWithRelay:
      'הדפדפן שלך והדפדפן של הצד השני לא מצליחים להגיע זה לזה, גם לא דרך הממסר. כדאי לבדוק שאף אחד מכם לא ברשת שחוסמת שיחות; המשחק עצמו ממשיך לעבוד.',
    failedNoRelay:
      'הרשת שלך והרשת של הצד השני לא מתחברות ישירות, ולשרת הזה אין ממסר (שרת "טרן") לגיבוי. המשחק ממשיך לעבוד; בינתיים אפשר לדבר בטלפון, וכדאי לעדכן את מי שמפעיל את השרת.',
    ringBell: 'לצלצל בפעמון',
    bellRinging: (secondsLeft: number) => `פעמון · ${secondsLeft} שנ'`,
  },

  /** How to take a match: everyone picks, most picks wins. */
  watch: {
    question: 'איך רואים את המשחק הזה? הרוב קובע.',
    modes: {
      full: { name: 'לצפות', time: "כ-4½ דק'", tip: "לצפות: כ-4½ דק'" },
      highlights: { name: 'תקציר', time: "כ-2½ דק'", tip: "תקציר: כ-2½ דק'" },
      result: { name: 'רק התוצאה', time: 'כמה שניות', tip: 'רק התוצאה: כמה שניות' },
    },
    picks: (names: string[]) => names.join(', '),
    nobody: '—',
  },

  /** Matchday: the TV and the panel beside it. */
  match: {
    us: 'אנחנו',
    score: (home: number, away: number) => `${home}–${away}`,
    /** Left plain on purpose: read from the right, each side's goals stand next to its own name. */
    scoreline: (home: string, homeGoals: number, awayGoals: number, away: string) => `${home} ${homeGoals}–${awayGoals} ${away}`,
    tuning: 'מכוונים את הטלוויזיה…',
    halfTime: 'הפסקה · המחצית השנייה לפנינו',
    toFullTime: (clock: string) => `${clock} · עד הסיום`,
    shortSpell: (clock: string) => `${clock} · רק כמה דקות`,
    /** The pitch is never mirrored: ours attack towards the right-hand goal in Hebrew too. */
    attack: '{team} תוקפת משמאל לימין.',
    theyPress: 'הם לוחצים.',
    theySitDeep: 'הם יושבים מאחור ויוצאים למתפרצות.',
    playerNote: '{name}: {note}',
    trained: (focus: string) => `באימון: ${focus}.`,
    kickOff: 'שריקת פתיחה',
    clipTag: (title: string) => `קטע · ${title}`,
    live: 'שידור חי',
    standby: 'תכף מתחילים',
    ended: 'הסתיים',
    skipping: '▶▶',
    skippingTitle: 'שום דבר לא קורה ליד אף אחד מהשערים, אז המשחק מוצג בהילוך מהיר',
    keyBackLine: 'קו ההגנה שלנו',
    keyOnBall: 'עם הכדור',
    keyCaptain: 'קפטן',
    /** לסמן, not להצביע: on this screen להצביע is to vote. */
    keyPoint: 'לוחצים על המגרש כדי לסמן',
    currentPlan: 'התוכנית הנוכחית',
    propose: (label: string) => `להציע: ${label}`,
    decidedBy: (yes: number, no: number, clock: string, proposer: string) => `הוחלט ${yes}–${no} ב-${clock}, הצעה של ${proposer}.`,
    reacted: (n: number, of: number) =>
      n === 0
        ? `אף אחד מ-${of} השחקנים עוד לא הגיב`
        : n === 1
          ? `שחקן אחד מתוך ${of} כבר הגיב`
          : n === 2
            ? `שני שחקנים מתוך ${of} כבר הגיבו`
            : `${n} מתוך ${of} שחקנים כבר הגיבו`,
    needTwo: 'להצבעה צריך שניים.',
    notebook: 'הפנקס',
    noteMoment: (left: number) => `לרשום את הרגע (${left === 0 ? 'לא נשארו' : left === 1 ? 'נשאר אחד' : left === 2 ? 'נשארו שניים' : `נשארו ${left}`})`,
    hasNotebook: (name: string) => `הפנקס אצל ${name}.`,
    nobodyNotebook: 'הפנקס לא אצל אף אחד.',
    noted: (clocks: string[]) => `נרשם: ${clocks.join(', ')}`,
    moments: 'רגעים',
    ourDefence: 'ההגנה שלנו',
    votesSoFar: (n: number) => `ההצבעות עד עכשיו (${n})`,
    decision: {
      yes: (yes: number, no: number, proposer: string) => `אושר ${yes}–${no}, ${proposer}`,
      no: (yes: number, no: number, proposer: string) => `נדחה ${yes}–${no}, ${proposer}`,
      tooLate: (yes: number, no: number, proposer: string) => `מאוחר מדי ${yes}–${no}, ${proposer}`,
    },
  },

  /** After a match. */
  review: {
    youDecided: 'מה החלטתם',
    whatHappened: 'מה קרה',
    headers: 'מאבקי אוויר',
    headersTitle: 'מאבקי אוויר שניצח, מתוך אלה שנכנס אליהם',
    beatenBehind: 'נעקף בעומק',
    beatenBehindTitle: 'כמה פעמים התוקף הגיע ראשון, מתוך הכדורים לעומק בצד שלו',
    stoppedPassed: 'עצר / עברו אותו',
    stoppedPassedTitle: 'שחקנים שרצו עליו עם הכדור: עצר / עברו אותו',
    beforeYouTalked: 'לפני שדיברתם',
    whatYouHadSeen: 'מה שכבר ראיתם',
    watchAgain: 'הילוכים חוזרים',
    moment: (clock: string, text: string) => `${clock} ${text}`,
    matchNumbers: 'מספרי המשחק',
    onToThursday: 'ממשיכים ליום חמישי',
    onToMonday: 'ממשיכים ליום שני',
    /** The whole passage again, not one moment: a שידור חוזר, where a single moment is a הילוך חוזר. */
    replay: 'שידור חוזר',
  },
};
