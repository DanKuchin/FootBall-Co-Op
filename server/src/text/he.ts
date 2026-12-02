import { money as written, type RoleId, type TacticId, type TrainingId } from '@fc/shared';
import type { Watch } from '../insights';
import type { Carried, Doing, Duels, GoalSource, Score } from './en';
import type { Phrases } from './index';

// The Hebrew phrasebook: every sentence the server says to a player, said the
// way it is said in Israel (see docs/translation-notes.md). It is not en.ts
// line by line; it is the same game with the same facts.
//
// How this file speaks:
//  - The board is אתם. One member alone is addressed only in forms written the
//    same for a man and a woman (שלך, אצלך, רשמת).
//  - A board member's gender is unknown, so nothing a member did is told with
//    a verb: it is "הצעה של דנה", "נפתחה ע"י דנה", "דנה: ממשיכים".
//  - A club is feminine singular (קסלטון לוחצת); its players are הם.
//  - Names arrive as plain strings and are never inflected. A one-letter
//    prefix is joined to a Hebrew name and hyphenated to anything else.
//  - A score or a vote count is written "2–1", first-named side first; inside
//    a Hebrew line it is read from the right.
//  - A ballot's label is an infinitive or a bare noun phrase, so that it reads
//    right on the ballot, after "הצעה של דנה:", after "אושר 2–0:" and in a list
//    after "ההנהלה אישרה:". A training focus is the bare name the screens use,
//    because the screens put it after the word אימון.
//  - A watched "spell" is a מקטע (a קטע is a clip on the TV).

// ---------------------------------------------------------------- helpers

/** Money in thousands of pounds, the Hebrew way. */
const money = (amountK: number) => written(amountK, 'he');

const HEBREW_FIRST = /^[א-ת]/;

/** A prefix (ל, ב, מ, ש, ו) on a name: joined to a Hebrew word, hyphenated to a Latin one or a number. */
const attach = (prefix: string, word: string) => (HEBREW_FIRST.test(word) ? `${prefix}${word}` : `${prefix}-${word}`);

/** "דנה", "דנה ויואב", "דנה, יואב ורון". */
const list = (names: string[]) => {
  if (names.length < 2) return names.join('');
  return `${names.slice(0, -1).join(', ')} ${attach('ו', names[names.length - 1] ?? '')}`;
};

/** One, two (with the dual's own word) or many of something: "כדור אחד", "שני כדורים", "5 כדורים". */
const count = (n: number, one: string, two: string, many: string) => (n === 1 ? one : n === 2 ? two : `${n} ${many}`);

/** The same behind a one-letter prefix: "במקטע אחד", "בשני מקטעים", "ב-5 מקטעים". */
const prefixed = (prefix: string, n: number, one: string, two: string, many: string) =>
  n === 1 ? `${prefix}${one}` : n === 2 ? `${prefix}${two}` : `${prefix}-${n} ${many}`;

/** "פעם אחת", "פעמיים", "5 פעמים". */
const times = (n: number) => count(n, 'פעם אחת', 'פעמיים', 'פעמים');
const balls = (n: number) => count(n, 'כדור אחד', 'שני כדורים', 'כדורים');
const longBalls = (n: number) => count(n, 'כדור ארוך אחד', 'שני כדורים ארוכים', 'כדורים ארוכים');
const shots = (n: number) => count(n, 'בעיטה אחת', 'שתי בעיטות', 'בעיטות');
const duelsInAir = (n: number) => count(n, 'מאבק אוויר אחד', 'שני מאבקי אוויר', 'מאבקי אוויר');
const centreBacks = (n: number) => count(n, 'בלם אחד', 'שני בלמים', 'בלמים');
const points = (n: number) => count(n, 'נקודה אחת', 'שתי נקודות', 'נקודות');
const spellsOf = (n: number) => count(n, 'מקטע אחד', 'שני מקטעים', 'מקטעים');
const inSpells = (n: number) => prefixed('ב', n, 'מקטע אחד', 'שני מקטעים', 'מקטעים');

/** A vote, yes first. */
const tally = (yes: number, no: number) => `${yes}–${no}`;

/** A result. Left plain on purpose: read from the right, each side's goals stand next to its own name. */
const score = (s: Score) => `${s.home} ${s.homeGoals}–${s.awayGoals} ${s.away}`;

const roleTitle: Record<RoleId, string> = {
  recruitment: 'סקאוטינג ורכש',
  tactics: 'טקטיקה',
  development: 'מחלקת הנוער',
  analysis: 'ניתוח יריבים',
};

const tactic: Record<TacticId, { label: string; terms: string }> = {
  // The names say everything the plan changes: a vote must not grant more than it describes.
  'line.drop': {
    label: 'לרדת להגנה נמוכה',
    terms: 'קו נמוך, המגנים נשארים מאחור, בלי לחץ גבוה. פחות שטח מאחורינו; פחות מצבים שלנו.',
  },
  'line.push': {
    label: 'קו גבוה ולחץ',
    terms: 'קו גבוה, המגנים עולים, לחץ מוקדם. יותר מצבים שלנו; יותר שטח מאחורינו.',
  },
  'build.short': {
    label: 'לצאת במסירות דרך הלחץ',
    terms: 'מסירות קצרות מאחור. כשזה עובד הכדור נשאר אצלנו, וכשלא, מאבדים אותו ליד השער שלנו.',
  },
  'build.long': {
    label: 'כדור ארוך מעל הלחץ',
    terms: 'כדור ארוך לחלוץ המרכזי. מדלגים על הלחץ שלהם; צריך לנצח בנגיחה ובכדור השני.',
  },
};

/** A training focus by the name the screens use: they write it after the word אימון. */
const focus: Record<TrainingId, string> = { recovery: 'התאוששות', restDefence: 'שמירה מאחור בזמן התקפה', buildup: 'יציאה עם הכדור' };

const training: Record<TrainingId, { label: string; terms: string }> = {
  recovery: {
    label: focus.recovery,
    terms: 'שבוע אימונים קל. רגליים עייפות מקבלות בחזרה את רוב המהירות. על שום דבר אחר לא עובדים.',
  },
  restDefence: {
    label: focus.restDefence,
    terms: 'רביעיית ההגנה נשארת עמוק יותר כשאנחנו תוקפים. פחות ריצות לעומק מאחורינו; פחות תמיכה בהתקפה.',
  },
  buildup: {
    label: focus.buildup,
    terms: 'פחות איבודי מסירה, קצת יותר מצבים. לא עוזר לרגליים עייפות ולא לשטח מאחורינו.',
  },
};

// ------------------------------------------------- helpers for the reports

/** "ניצח ב-5 מתוך 9 מאבקי אוויר". */
const headersWon = (won: number, lost: number) => `ניצח ב-${won} מתוך ${duelsInAir(won + lost)}`;
const headers = (w: Watch) => headersWon(w.headersWon, w.headersLost);

/** How many of the balls in behind the runner reached first, after the count of them. */
function reachedOf(lost: number, faced: number): string {
  if (faced === 1) return lost ? 'והתוקף הגיע אליו ראשון' : 'והתוקף לא הגיע אליו ראשון';
  if (lost <= 0) return 'לאף אחד מהם התוקף לא הגיע ראשון';
  if (lost >= faced) return faced === 2 ? 'לשניהם התוקף הגיע ראשון' : 'לכולם התוקף הגיע ראשון';
  return lost === 1 ? 'לאחד מהם התוקף הגיע ראשון' : `ל-${lost} מהם התוקף הגיע ראשון`;
}

/** The balls in behind on a centre-back's side, as a phrase after a colon. */
const races = (w: Watch) => (w.racesFaced ? `${balls(w.racesFaced)} לעומק בצד שלו, ${reachedOf(w.racesLost, w.racesFaced)}` : 'אף כדור לעומק בצד שלו');
/** The same as a clause: "היו 6 כדורים לעומק בצד שלו, …". */
const racesWere = (w: Watch) => (w.racesFaced ? `${w.racesFaced === 1 ? 'היה' : 'היו'} ${races(w)}` : 'לא היה אף כדור לעומק בצד שלו');

/** "התוקף הגיע ראשון 5 פעמים". */
const runnerGotThere = (n: number) => (n <= 0 ? 'התוקף לא הגיע ראשון אף פעם' : `התוקף הגיע ראשון ${times(n)}`);

const rate = (total: number, w: Watch) => (total / Math.max(1, w.spells)).toFixed(1);
const worth = (value: number, w: Watch) => (value / Math.max(1, w.spells)).toFixed(2);
/** "About 50–50", from the chance that the answer is yes. */
const odds = (chance: number) => `${Math.round(chance * 100)}–${Math.round((1 - chance) * 100)}`;

/** A number of watched spells by their length on the match clock, after "צפינו": "ב-18 מחציות", "במקטע אחד בן 5 דקות". */
function watchedIn(n: number, sec: number): string {
  if (sec >= 44 * 60) return prefixed('ב', n, 'מחצית אחת', 'שתי מחציות', 'מחציות');
  const long = sec >= 120 ? `${Math.round(sec / 60)} דקות` : `${sec} שניות`;
  return prefixed('ב', n, `מקטע אחד בן ${long}`, `שני מקטעים בני ${long}`, `מקטעים בני ${long}`);
}

/** How much a report rests on, said plainly. `where` follows the count: "שלנו בדצמבר", "בלי האלאם". */
function basis(w: Watch, where: string, sec: number): string {
  const seen = `${watchedIn(w.spells, sec)} ${where}`;
  if (w.spells >= 16) return `צפינו ${seen}.`;
  if (w.spells >= 8) return `צפינו רק ${seen}. רושם, לא פסק דין.`;
  return `בסיס דק: צפינו ${seen}. משחק אחד מזיז כל מספר.`;
}

/** What happened to the balls played in behind on one centre-back's side. It counts; it does not blame. */
function behindLine(passes: number, lost: number, dealtWith: boolean): string {
  if (!passes) return 'אף כדור לא שוחק לעומק בצד שלו';
  if (passes === 1) return `כדור אחד שוחק לעומק בצד שלו, ${lost ? 'והתוקף הגיע אליו ראשון' : dealtWith ? 'והוא טופל' : 'והתוקף לא הגיע אליו ראשון'}`;
  return `${balls(passes)} שוחקו לעומק בצד שלו, ${!lost && dealtWith ? 'וכולם טופלו' : reachedOf(lost, passes)}`;
}

/** The votes of one sitting, as one list: "למכור את האלאם (2–0, הצעה של דנה); …". */
const carriedList = (items: Carried[]) => items.map((d) => `${d.label} (${tally(d.yes, d.no)}, הצעה של ${d.proposer})`).join('; ');

// ------------------------------------------------------------ the phrases

export const he: Phrases = {
  // ------------------------------------------------------- the departments
  roles: {
    title: roleTitle,
    /** The first question each department should answer in the rescue. */
    question: {
      recruitment: (_captain) => 'מה אפשר לקנות בכסף הזה?',
      tactics: (captain) => `איך מגינים בלי ${captain}?`,
      development: (_captain) => 'אחד משלנו יכול להחליף אותו?',
      analysis: (captain) => `מה ${captain} עדיין נותן לנו?`,
    },
  },

  // ------------------------------------------------------------ the lobby
  /** The secretary's handover and the situation. */
  handover: (p) => [
    `${p.bidder} מציעה ${money(p.feeK)} על ${p.captain}, הקפטן שלכם. הוא בן ${p.age}: את הנגיחות הוא לוקח, לרדוף הוא כבר לא יכול.`,
    `יש לכם ${p.minutes} דקות. מחלקה לכל אחד, קול לכל אחד.`,
  ],

  // ---------------------------------------------------------- the minutes
  log: {
    joined: (name) => `${name} עכשיו בהנהלה.`,
    newBoard: 'הנהלה חדשה מתיישבת בכיסאות. הפרוטוקול שלמעלה הוא של ההנהלה הקודמת.',
    rangBell: (name) => `צלצול של ${name} בפעמון.`,
    voiceFailed: (a, b) => `השיחה הקולית בין ${a} ${attach('ל', b)} לא התחברה. כל השאר ממשיך לעבוד בשני הצדדים.`,
    openedMeeting: (name, bidder, minutes) => `הישיבה נפתחה ע"י ${name}. ${bidder} רוצה תשובה בתוך ${minutes} דקות.`,
    shared: (name, title) => `דוח הונח על השולחן ע"י ${name}: ${title}.`,
    noted: (name, clock) => `${clock} נרשם בפנקס ע"י ${name}, לישיבה הבאה.`,
    playedClip: (name, title) => `קטע הוקרן להנהלה ע"י ${name}: ${title}`,
    movedToThursday: (name, opponent, minutes) => `${name}: ממשיכים ליום חמישי. את ההרכב מול ${opponent} מגישים בתוך ${minutes} דקות.`,
    movedToMonday: (name, club, player) => `${name}: ממשיכים ליום שני. ${club} רוצה את ${player} בהשאלה.`,
    /** How the board is taking the match, when what most of them picked changes. */
    watching: {
      full: 'ההנהלה צופה במשחק הזה במלואו.',
      highlights: 'ההנהלה רואה את המשחק הזה בתקציר.',
      result: 'ההנהלה מסתפקת בתוצאה של המשחק הזה.',
    },
    startedMatch: (name) => `${name}: מתחילים את המשחק.`,
    setUpAgain: (name) => `המקטע הוכן מחדש ע"י ${name}.`,
    weekOver: 'השבוע נגמר ונשמר.',

    proposed: (name, label) => `הצעה של ${name}: ${label}.`,
    voteExpired: (label) => `נגמר הזמן להצבעה: ${label}. שום דבר לא משתנה.`,
    notApproved: (yes, no, label) => `לא אושר ${tally(yes, no)}: ${label}. שום דבר לא משתנה.`,
    approved: (yes, no, label) => `אושר ${tally(yes, no)}: ${label}.`,
    approvedInstruction: (yes, no, label) => `אושר ${tally(yes, no)}: ${label}. ההוראה עברה לשחקנים.`,
    approvedElevenChanged: (yes, no, label) => `אושר ${tally(yes, no)}, אבל ההרכב כבר השתנה בינתיים: ${label}.`,
    /** `reason` is a whole sentence from `club.blocked`. */
    approvedNotDone: (yes, no, label, reason) => `אושר ${tally(yes, no)}, אבל אי אפשר לבצע: ${label}. ${reason}`,
    voteLapsedOnRestart: 'הצבעה הייתה פתוחה כשהשרת נעצר. היא פקעה; שום דבר לא השתנה.',

    captainLeaves: (captain) => `${captain}, בדרך החוצה: "אחת עשרה שנה. תמסרו לחבר'ה שבשבת אני ביציע האורחים."`,
    deadlineSold: (captain, bidder) => `הדדליין עבר. ${captain} שחקן של ${bidder}.`,
    deadlineKept: (captain, bidder) => `הדדליין עבר. ${bidder} משכה את ההצעה; ${captain} נשאר.`,
    firmGone: (player) => `${player} חתם במועדון אחר.`,
    leadAvailable: (club, player, feeK) => `${club} מוכנה למכור את ${player} תמורת ${money(feeK)}. להנהלה יש זמן עד סוף הישיבה.`,
    leadKept: (club, player) => `${club} החליטה להשאיר את ${player}.`,

    /** `changes` are the players the board's decisions put in the side, each with his note from `club.notes`. */
    elevenSet: (changes) => `ההרכב נקבע. ${changes.map((c) => `${c.name}: ${c.note}`).join(' ')}`,
    elevenUnchanged: 'ההרכב בלי שינוי.',
    /** `response` is what the player said: a whole sentence from `promise`. */
    promiseKept: (response) => `ההבטחה קוימה. ${response}`,
    promiseBroken: (response) => `ההבטחה הופרה. ${response}`,
    teamSheetIn: (trained) => `ההרכב הוגש. ${trained ? `דגש האימון: ${focus[trained]}.` : 'לא נבחר דגש לאימון.'}`,

    goal: (club, scorer, s) => `שער ${attach('ל', club)}: ${scorer}. ${score(s)}.`,
    fullTime: (s) => `סיום: ${score(s)}.`,
    passageEnded: (s) => `המקטע הסתיים: ${score(s)}.`,
    penalty: (p) => `${p.clock} פנדל ${attach('ל', p.club)}: עבירה של ${p.by} על ${p.on} ברחבה.${p.booked ? ` כרטיס צהוב ${attach('ל', p.by)}.` : ''}`,
    booked: (p) => `${p.clock} כרטיס צהוב ${attach('ל', p.by)} (${p.club}), עבירה על ${p.on}.`,

    /** A member who has left the room's records, where a name is wanted. */
    unknownMember: 'לא ידוע',
    someone: 'מישהו',
  },

  // ------------------------------------------------------------- voice
  voice: {
    match: 'קול של יום משחק: כולם שומעים את כולם.',
    everyone: 'כולם שומעים את כולם.',
    voteOpen: 'יש הצבעה פתוחה: כל החדר שומע.',
    bell: (name) => `צלצול של ${name} בפעמון: כל החדר מקשיב.`,
    someone: 'מישהו',
  },

  // ----------------------------------------------- moving on without a vote
  // The screen writes "מבחינתי אפשר: <label>", so a label is a short infinitive.
  gate: {
    toMatch: { label: 'לצאת למשחק', ready: 'כולם מוכנים: יוצאים למשחק.' },
    teamSheet: { label: 'להגיש את ההרכב', ready: 'כולם מוכנים: מגישים את ההרכב.' },
  },

  // -------------------------------------------------- what a player is told
  errors: {
    unknownMember: 'חבר הנהלה לא מוכר.',
    unexpected: 'הודעה לא צפויה.',
    walkWhere: 'ללכת לאן?',
    unknownMic: 'מצב מיקרופון לא מוכר.',
    unknownLink: 'מצב חיבור לא מוכר.',
    unknownReport: 'דוח לא מוכר.',
    unknownDepartment: 'מחלקה לא מוכרת.',
    departmentsSettled: 'המחלקות נסגרות עם פתיחת הישיבה.',
    departmentTaken: (holder) => `המחלקה הזאת כבר אצל ${holder}.`,
    preferOnThursday: 'השאלה הזאת שייכת ליום חמישי.',
    preferPair: 'בוחרים שני בלמים שונים, או מסמנים "בלי העדפה".',
    preferTooLate: 'ההנהלה כבר התחילה להצביע. הדעה הראשונה שלך נשארת כמו שהיא.',
    notYourReport: 'הדוח הזה לא בעמדה שלך.',
    lodgeFirst: 'קודם רושמים את הדעה שלך (או "בלי העדפה"), לפני שההנהלה מתחילה לדבר.',
    notesDuringMatch: 'בפנקס רושמים רק בזמן המשחק.',
    notebookIsRecruitments: 'ביום משחק הפנקס אצל סקאוטינג ורכש.',
    notebookFull: (moments) => `בפנקס יש מקום ${prefixed('ל', moments, 'רגע אחד', 'שני רגעים', 'רגעים')} במשחק.`,
    unknownClip: 'קטע לא מוכר.',
    clipsInMeetings: 'קטעים מקרינים בישיבות ואחרי משחק.',
    clipPlaying: 'כבר מוקרן קטע.',
    clipsAtTv: 'קטעים מעלים מהטלוויזיה. צריך ללכת אליה.',
    oldEngineNote: 'המשחק הזה שוחק בגרסה ישנה של מנוע המשחק. אי אפשר להקרין אותו שוב.',
    oldEngineMatch: 'המשחק הזה שוחק בגרסה ישנה של מנוע המשחק. המספרים שלו נשמרו, אבל אי אפשר להקרין אותו שוב.',
    analystOnly: 'עד שהקטע הזה על השולחן, רק האנליסט יכול להעלות אותו.',
    emptyClip: 'הקטע הזה ריק.',
    nextDayAfterMatch: 'היום הבא במועדון מגיע אחרי המשחק הראשון.',
    watchModes: 'בוחרים אחת משלוש הדרכים לראות את המשחק.',
    watchOnMatchday: 'את זה בוחרים ביום המשחק.',
    matchAfterMeeting: 'המשחק מגיע אחרי הישיבה.',
    nothingToReplay: 'עדיין אין משחק לשידור חוזר.',
    badPitchSpot: 'נקודה לא תקינה במגרש.',
    unknownProposal: 'הצעה לא מוכרת.',
    proposeAtTable: 'הצעות מעלים ליד שולחן הישיבות או מול הטלוויזיה. צריך ללכת לשם, ולצלצל בפעמון אם האחרים במקום אחר.',
    voteAlreadyOpen: 'כבר יש הצבעה פתוחה.',
    needTwo: 'להצבעה צריך לפחות שני חברי הנהלה מחוברים.',
    yesOrNo: 'מצביעים בעד או נגד.',
    voteClosed: 'ההצבעה הזאת כבר נסגרה.',
    notEligible: 'ההצבעה הזאת נפתחה לפני שנכנסת לחדר.',
    alreadyVoted: 'הקול שלך כבר נרשם.',
    // Said by the connection itself to someone who is in the room.
    superseded: 'הכיסא הזה נפתח בלשונית אחרת.',
    textOnly: 'רק הודעות טקסט.',
    malformed: 'הודעה משובשת.',
    somethingWrong: 'משהו השתבש.',
  },

  /** Why something cannot be put to the board right now. */
  whyNot: {
    notNow: 'על זה ההנהלה לא יכולה להחליט בשלב הזה.',
    beforeKickOff: 'הצבעות טקטיות נפתחות בשריקת הפתיחה.',
    matchOver: 'המשחק נגמר.',
    ownViewsFirst: (waitingFor, seconds) => `קודם דעה אישית מכל אחד (${list(waitingFor)}): עד ${seconds} שנ'.`,
    alreadyFocus: 'זה כבר הדגש של השבוע.',
    oneAtATime: 'הצבעה אחת בכל פעם.',
    needTwo: 'להצבעה צריך לפחות שני חברי הנהלה מחוברים.',
  },

  // ------------------------------------------------- the club and its books
  // The wage bill is השכר and the ceiling on it is תקציב השכר, as on the screens ("שכר X / Y").
  club: {
    /** Why a commitment cannot be made right now. */
    blocked: {
      cash: (cashK, feeK) => `יש לנו ${money(cashK)}, והמחיר ${money(feeK)}.`,
      wages: (billK, budgetK) => `השכר יהיה ${money(billK)} בשבוע, מול תקציב של ${money(budgetK)}.`,
      saleAgreed: 'המכירה כבר סוכמה.',
      bidWithdrawn: (bidder) => `${bidder} משכה את ההצעה בדדליין.`,
      alreadySigned: 'הוא כבר חתם.',
      dealLapsed: 'העסקה פקעה בדדליין.',
      noAnswerYet: (club) => `${club} עוד לא ענתה.`,
      keepingHim: (club) => `${club} החליטה להשאיר אותו.`,
      tooLate: 'חיכינו יותר מדי.',
      promiseMade: 'ההבטחה כבר ניתנה.',
      notAtClub: 'הוא כבר לא במועדון.',
      notClubDecision: 'זו לא החלטה של המועדון.',
    },
    /** Lines in the accounts. */
    ledger: {
      opening: 'קופת הרכש בפתיחת החלון',
      sold: (player, to) => `${player} נמכר ${attach('ל', to)}`,
      signed: (player, from) => `${player} נרכש ${attach('מ', from)}`,
      loaned: (player, to) => `${player} הושאל ${attach('ל', to)}`,
    },
    /** Why a player is in the side, when the board's decisions put him there. */
    notes: {
      signedToReplace: (from, captain) => `הגיע ${attach('מ', from)} כדי להחליף את ${captain}.`,
      startsUnsigned: (captain) => `פותח כי ${captain} נמכר ואף אחד לא הוחתם.`,
      armband: (captain) => `עונד את סרט הקפטן אחרי העזיבה של ${captain}.`,
      pickedAhead: (p) => `פותח במקום ${p.out}: הצבעה ${tally(p.yes, p.no)}, הצעה של ${p.proposer}.`,
    },
    /** The back five on the team sheet, goalkeeper first. */
    positions: ['שוער', 'מגן ימני', 'בלם', 'בלם', 'מגן שמאלי'],
    onBench: 'בלם, על הספסל',
  },

  // ---------------------------------------- the exact wording of a decision
  wording: {
    tactic,
    training,
    sell: {
      label: (captain, bidder) => `למכור את ${captain} ${attach('ל', bidder)}`,
      terms: (p) => `${money(p.feeK)} עכשיו. בקופה ${money(p.fundsK)}, שכר ${money(p.wagesK)} בשבוע. ${p.newCaptain} קפטן. אין דרך חזרה.`,
    },
    signFirm: {
      label: (player, from) => `להחתים את ${player} ${attach('מ', from)}`,
      /** `clause` is a whole sentence from the scenario. */
      terms: (p) => `${money(p.feeK)}, ${money(p.wageK)} בשבוע. ${p.clause} בקופה ${money(p.fundsK)}; שכר ${money(p.wagesK)} מתוך ${money(p.budgetK)}.`,
    },
    signLead: {
      label: (player, from) => `להחתים את ${player} ${attach('מ', from)}`,
      terms: (p) => `${money(p.feeK)}, ${money(p.wageK)} בשבוע. בקופה ${money(p.fundsK)}; שכר ${money(p.wagesK)} מתוך ${money(p.budgetK)}.`,
    },
    promise: {
      label: (player) => `להבטיח ${attach('ל', player)} מקום בהרכב`,
      terms: (player, opponent) => `${player} פותח בשבת מול ${opponent}, לא משנה מה עוד יוחלט. לא הערב.`,
    },
    teamSheet: {
      label: 'להגיש את ההרכב',
      /** `promised` is the player the board promised a start, if it did; `kept` is whether he is in this eleven. */
      terms: (p) =>
        `זה ההרכב שעולה מול ${p.opponent}.${p.promised ? (p.kept ? ` ${p.promised} בהרכב: ההבטחה מקוימת.` : ` ${p.promised} לא בהרכב: ההבטחה מופרת.`) : ''}`,
    },
    loan: {
      label: (player, to) => `להשאיל את ${player} ${attach('ל', to)}`,
      terms: (p) => `${attach('ל', p.to)} עד ${p.until} תמורת ${money(p.feeK)}, השכר עליהם. בקופה ${money(p.fundsK)}. סוגר את השבוע.`,
    },
    turnDown: {
      label: (club) => `לדחות את ההצעה של ${club}`,
      terms: (player) => `${player} נשאר. סוגר את השבוע.`,
    },
    endMeeting: { label: 'לסגור את הישיבה ולצאת למשחק', terms: 'הצעות פתוחות נשארות מאחור.' },
    callDeadline: {
      label: 'להקדים את הדדליין לעכשיו',
      terms: (club, player) => `עוצר את השעון. הצעות פתוחות פוקעות; אחר כך ${club} עונה לגבי ${player}.`,
    },
    swap: {
      label: (playerIn, playerOut) => `לפתוח עם ${playerIn} במקום ${playerOut}`,
      /** `physioIn` and `physioOut` are whole sentences from `physio`. */
      terms: (p) =>
        [
          `${p.playerIn} פותח; ${p.playerOut} על הספסל.`,
          `${p.physioIn} ${p.physioOut}`,
          ...(p.newCaptain ? [`${p.newCaptain} קפטן.`] : []),
          ...(p.promised ? [`כך ההבטחה ${attach('ל', p.promised)} ${p.kept ? 'מקוימת' : 'לא מקוימת'}.`] : []),
        ].join(' '),
    },
  },

  /** The live decision each match offers: its heading (the two plans are in `wording.tactic`). */
  tactics: {
    gettingOut: 'היציאה מאחור',
    ourShape: 'המערך שלנו',
  },

  // -------------------------------------------------- the deals on the table
  deals: {
    bid: {
      title: (captain, age) => `מכירת ${captain}, ${age}`,
      lines: (p) => [`${money(p.feeK)} ${attach('מ', p.from)}`, `מפנה ${money(p.wageK)} בשבוע`],
      open: 'ההצעה בתוקף',
      accepted: (feeK) => `נמכר תמורת ${money(feeK)}`,
      expired: 'נמשכה בדדליין',
    },
    /** Either signing: the sure one and the uncertain one. */
    target: {
      title: (player, age) => `${player}, ${age}`,
      lines: (p) => [`${money(p.feeK)}`, `${money(p.wageK)} בשבוע`],
    },
    firmStatus: { open: 'עד הדדליין', signed: 'חתם', expired: 'חתם במועדון אחר' },
    leadStatus: {
      waiting: 'מחכים לתשובה שלהם',
      afterDeadline: 'תשובה אחרי הדדליין',
      available: 'מוכנים למכור',
      gone: 'משאירים אותו אצלם',
      signed: 'חתם',
      expired: 'נגמר לנו הזמן',
    },
    loan: {
      title: (player, to) => `השאלת ${player} ${attach('ל', to)}`,
      lines: (p) => [`${money(p.feeK)}, השכר עליהם`, `עד ${p.until}`],
      status: { accepted: 'יצא בהשאלה', declined: 'ההצעה נדחתה', open: 'רוצים תשובה היום' },
    },
  },

  // --------------------------------------------------------------- physio
  physio: {
    fresh: (player) => `${player}: רענן.`,
    /** Clearly slower. `recovering`: this week's training gives most of it back. */
    tired: (p) => `${p.player} (${p.age}): איטי ב-${p.percent}% מהרגיל.${p.recovering ? ' ההתאוששות מחזירה לו את רוב זה.' : ''}`,
    offPace: (player, percent) => `${player}: איטי ב-${percent}% מהרגיל.`,
    fine: (player) => `${player}: בסדר.`,
    general: 'רגליים כבדות מתגלות כשצריך להסתובב ולרדוף. רק שבוע התאוששות מחזיר מהירות.',
  },

  // ----------------------------------------------------------- the promise
  promise: {
    terms: (player, opponent) => `${attach('ל', player)} הובטח מקום בהרכב מול ${opponent}.`,
    voted: (yes, no, proposer) => `הוחלט ${tally(yes, no)}, הצעה של ${proposer}.`,
    /** What the player said when it was kept, and when it was broken. */
    kept: (player) => `${attach('ל', player)} נמסר שהוא פותח. הוא הודה להנהלה ושאל על מי הוא שומר.`,
    broken: (player) =>
      `${player} נשאר בחוץ אחרי שהובטח לו המשחק הזה. מול הקבוצה הוא שתק, ואחר כך שאל את מאמן הנוער אם להאמין לדבר הבא שיגידו לו.`,
  },

  // ------------------------------------------------------- Thursday's views
  day: {
    /** Two centre-backs as a pair. */
    pair: (a, b) => `${a} + ${b}`,
  },

  // ------------------------------------------------------ the match itself
  match: {
    /** The first match's result, once it has been played. */
    tuesday: (s) => `יום שלישי: ${score(s)}`,
    /** A final score in the run's facts (for a test report). */
    result: (fixture, s) => `${fixture === 1 ? 'יום שלישי' : 'שבת'}: ${score(s)}`,
    /** How a goal came about: who, from what, what led to it (`lead`, a whole sentence from `incidents`), and what we were doing. */
    goalStory: (p) => {
      const how: Record<GoalSource, string> = {
        corner: 'מקרן',
        freeKick: 'מבעיטה חופשית',
        penalty: 'פנדל',
        behind: 'כדור לעומק',
        press: p.ours ? 'חילוץ כדור גבוה' : 'חילוץ כדור בחצי שלנו',
        cross: 'נגיחה מהרמה',
        long: 'מרחוק',
        other: 'במשחק פתוח',
      };
      const doing: Record<Doing, string> = { long: 'שיחקנו ארוך', short: 'יצאנו במסירות', block: 'היינו בהגנה נמוכה', pushedUp: 'היינו בקו גבוה' };
      return [`${p.clock} ${p.scorer} (${p.club})`, p.source ? how[p.source] : '', p.lead ? p.lead.replace(/\.$/, '') : '', p.doing ? doing[p.doing] : '']
        .filter(Boolean)
        .join(' · ');
    },
  },

  /** A moment worth watching again, as the list beside the TV says it. Each is a whole sentence and is also quoted inside others. */
  incidents: {
    scored: (scorer, club) => `${scorer} כבש ${attach('ל', club)}.`,
    penalty: (club, by, on) => `פנדל ${attach('ל', club)}: עבירה של ${by} על ${on} ברחבה.`,
    fouled: (by, on, booked) => `${by} עשה עבירה על ${on}${booked ? ' וקיבל צהוב' : ''}.`,
    gotBehind: (runner, defender) => `${runner} ברח לעומק בצד של ${defender}.`,
    wonRace: (defender) => `${defender} הגיע ראשון לכדור לעומק.`,
    wonInOurHalf: (club) => `חילוץ כדור של ${club} בחצי שלנו.`,
    cutOut: (by, from) => `${by} חתך מסירה של ${from} בחצי שלנו.`,
    tackledInOurHalf: (by, from) => `${by} חילץ את הכדור ${attach('מ', from)} בחצי שלנו.`,
    looseInOurHalf: (by, from) => `${by} אסף כדור שהשתחרר ${attach('מ', from)} בחצי שלנו.`,
    tackled: (by, from) => `${by} חילץ את הכדור ${attach('מ', from)}.`,
    lostHeader: (loser, winner) => `${loser} הפסיד במאבק אוויר ${attach('ל', winner)}.`,
    wonHeader: (winner, loser) => `${winner} ניצח במאבק אוויר מול ${loser}.`,
    wonHeaderUpFront: (winner, loser) => `${winner} ניצח במאבק אוויר בחוד מול ${loser}.`,
    lostHeaderUpFront: (loser, winner) => `${loser} הפסיד במאבק אוויר בחוד ${attach('ל', winner)}.`,
    wentPast: (runner, defender) => `${runner} רץ עם הכדור על ${defender} ועבר אותו.`,
  },

  /** The same moments as the pitch says them while they happen: a few words over a player's head. */
  captions: {
    givesAwayPenalty: (by) => `${by} גורם לפנדל`,
    getsBehind: (runner, defender) => `${runner} בורח לעומק בצד של ${defender}`,
    winsRace: (defender) => `${defender} מגיע ראשון`,
    losesItTo: (from, by) => `${from} מאבד כדור ${attach('ל', by)}`,
    winsItHigh: (by) => `${by} מחלץ גבוה`,
    stops: (by, from) => `${by} עוצר את ${from}`,
    losesHeader: (loser) => `${loser} מפסיד בנגיחה`,
    winsHeader: (winner) => `${winner} לוקח את הנגיחה`,
    winsInAir: (winner) => `${winner} מנצח באוויר`,
    losesInAir: (loser) => `${loser} מפסיד באוויר`,
    goesPast: (runner, defender) => `${runner} עובר את ${defender}`,
  },

  /** The referee's whistle, over the pitch. Clubs by their three letters. */
  referee: {
    corner: (club) => `קרן ${attach('ל', club)}`,
    offside: (player) => `נבדל: ${player}`,
    penalty: (club) => `פנדל ${attach('ל', club)}!`,
    yellow: (player) => `כרטיס צהוב: ${player}`,
    freeKick: (club) => `בעיטה חופשית ${attach('ל', club)}`,
  },

  // ------------------------------------------------------------- the TV
  clips: {
    header: 'דצמבר: הקפטן לוקח את הנגיחה הראשונה',
    behind: 'דצמבר: נתפסים בכדור לעומק',
    /** Tuesday's opponent away at a side nobody has heard of, and that side passing its way through the press. */
    through: (opponent) => `${opponent} בחוץ: יוצאים במסירות דרך הלחץ שלה`,
    /** The match the December clips are from. */
    december: (opponent) => `דצמבר: ${opponent}`,
    /** The side an opponent of ours was watched against: its name, its three letters, and its one invented player. */
    typicalSide: 'קבוצה טיפוסית',
    typicalShort: 'טיפ',
    typicalPlayer: 'טיפוסי',
    noted: (clock, by) => `${clock}: נרשם ע"י ${by}`,
    /** `text` is a whole sentence from `incidents`. */
    incident: (clock, text) => `${clock}: ${text}`,
    /** A noted moment in the list of things to watch again. */
    notedBy: (by) => `נרשם ע"י ${by} (סקאוטינג ורכש).`,
  },

  // ------------------------------------------------------------ the review
  review: {
    headline: (s) => score(s),
    sold: (captain, yes, no, proposer) => `${captain} נמכר (${tally(yes, no)}, ${proposer}).`,
    signed: (player, yes, no, proposer) => `${player} הוחתם (${tally(yes, no)}, ${proposer}).`,
    signedNobody: (starter) => `אף אחד לא הוחתם: ${starter} שיחק.`,
    keptVotedDown: (captain, yes, no) => `${captain} נשאר: המכירה נפלה בהצבעה ${tally(yes, no)}.`,
    keptNoVote: (captain) => `${captain} נשאר: לא הייתה הצבעה על ההצעה.`,
    promised: (player, yes, no, proposer) => `${attach('ל', player)} הובטח המשחק בשבת (${tally(yes, no)}, ${proposer}).`,
    /** A vote that passed, by its ballot's label. */
    carried: (d) => `${d.label} (${tally(d.yes, d.no)}, ${d.proposer}).`,
    /** The same for a vote during the match, with the clock it was taken at. */
    carriedLive: (when, d) => `${when}: ${d.label} (${tally(d.yes, d.no)}, ${d.proposer}).`,
    sameBackFour: 'אותה רביעיית הגנה כמו ביום שלישי.',
    noTraining: 'בלי דגש באימון.',
    promiseKept: (player) => `ההבטחה ${attach('ל', player)}: קוימה.`,
    promiseBroken: (player) => `ההבטחה ${attach('ל', player)}: הופרה.`,

    /** A centre-back's counts: headers won of contested, runners who beat him of balls in behind, men stopped and men who went past. */
    headers: (won, contested) => `${won} מתוך ${contested}`,
    behind: (lost, faced) => `${lost} מתוך ${faced}`,
    duels: (stopped, beaten) => `${stopped} / ${beaten}`,

    /** What a change of shape did, counted either side of it. `to` is the new shape. */
    shapeChange: (p) =>
      `בריחות לעומק מאחורינו: ${p.behindBefore} לפני ${p.to === 'deep' ? 'הירידה להגנה נמוכה' : 'העלייה לקו גבוה'} ב-${p.clock}, ${p.behindAfter} אחרי. כניסות שלנו לשליש שלהם: ${p.entriesBefore} לפני, ${p.entriesAfter} אחרי.`,
    /** Balls lost in our half on Tuesday, either side of a change of plan if there was one. `plan` is how we were getting out at the end. */
    ballLost: (p) => {
      const plan = p.plan === 'long' ? 'כדור ארוך' : p.plan === 'short' ? 'מסירות קצרות' : 'משחק מעורב';
      const how = p.change ? `${p.change.before} לפני המעבר ${attach('ל', plan)} ב-${p.change.clock}, ${p.change.after} אחרי` : `${p.total} (${plan} לאורך כל המשחק)`;
      return `איבודי כדור בחצי שלנו: ${how}. בעיטות שלהם ישר מהאיבוד: ${p.shots}.`;
    },

    /** What each member wanted before the board talked. The screen heads the list "לפני שדיברתם". */
    noPreference: (member) => `${member}: בלי העדפה.`,
    wanted: (p) => {
      const wanted = `${p.pair ? p.pair.join(' + ') : 'בלי העדפה לצמד'}${p.training === null ? '' : p.training === 'none' ? ', אימון בלי דגש' : `, ${focus[p.training]}`}`;
      const outcome = {
        did: 'זה מה שההנהלה עשתה.',
        movedWithVote: 'ההנהלה הלכה על משהו אחר, וגם הקול הזה היה בעד: הדיון שכנע.',
        withoutVote: 'ההנהלה הלכה על משהו אחר, בלי הקול הזה.',
      }[p.outcome];
      return `${p.member}: ${wanted}. ${outcome}`;
    },
    played: (pair, trained) => `שיחקו: ${pair.join(' + ')}, ${trained ? focus[trained] : 'בלי דגש'}.`,

    /** What was in front of the board when it picked the team. */
    informedTuesday: (s) => `יום שלישי: ${score(s)}.`,
    /** A report on the table: its title, whose department, and who put it there. */
    tableItem: (title, role, from) => `${title} (${roleTitle[role]}, ע"י ${from})`,
    onTable: (items) => `על השולחן: ${items.join('; ')}.`,
    nothingOnTable: 'השולחן היה ריק.',
    onTv: (titles) => `בטלוויזיה: ${titles.join('; ')}.`,
    nothingOnTv: 'שום דבר לא הוקרן בטלוויזיה.',
    physio: 'הפיזיותרפיסט, על רגליים עייפות.',

    /** The football numbers behind it. */
    numbers: {
      chances: 'כמה היו שווים המצבים (שערים)',
      shots: 'בעיטות',
      entries: 'כניסות לשליש האחרון',
      behind: 'כדורים לעומק: ניסו / הגיעו',
      headers: 'ניצחונות במאבקי אוויר',
      corners: 'קרנות',
      fouls: 'עבירות (כרטיסים צהובים)',
      offsides: 'נבדלים',
    },
  },

  // ------------------------------------------------- the week, once it is over
  week: {
    meeting: (votes) => `בישיבה אישרה ההנהלה: ${carriedList(votes)}.`,
    meetingNothing: 'בישיבה ההנהלה לא שינתה כלום.',
    tuesday: (s) => `יום שלישי: ${score(s)}.`,
    thursday: (votes) => `ביום חמישי היא אישרה: ${carriedList(votes)}.`,
    thursdayNothing: 'ביום חמישי היא לא שינתה כלום.',
    saturday: (s) => `שבת: ${score(s)}.`,
    /** `terms` is the whole sentence from `promise.terms`. */
    promise: (terms, status) => `${terms} ${status === 'kept' ? 'ההבטחה קוימה.' : status === 'broken' ? 'ההבטחה הופרה.' : 'ההבטחה עדיין פתוחה.'}`,
    monday: (votes) => `ביום שני היא אישרה: ${carriedList(votes)}.`,
    ends: (cashK, wagesK) => `המועדון מסיים את השבוע עם ${money(cashK)} בבנק ושכר של ${money(wagesK)} בשבוע.`,
    /** How the week left the academy centre-back: by what became of the promise, and whether he was loaned out. */
    lastWord: {
      brokenLoaned: (player, to) => `${player} עזב ${attach('ל', to)} עוד באותו אחר צהריים. לחץ ידיים ולא הסתכל לאחור.`,
      brokenStayed: (player) => `${player} נשאר. את העונה הוא יסיים, ולסוכן שלו אמר לא לפתוח שיחות על חוזה חדש.`,
      keptLoaned: (player, to) => `${player} עבר ${attach('ל', to)} כמו שביקשו ממנו. אחרי שפתח בשבת, הוא רצה לדעת מה עשה לא בסדר.`,
      keptStayed: (player) => `${player} נשאר, וביקש אימונים נוספים עם מאמן ההגנה.`,
      noneLoaned: (player, to) => `${player} עבר ${attach('ל', to)} כדי לשחק. הוא הודה להנהלה שאמרו לו את האמת בפנים.`,
      noneStayed: (player) => `${player} נשאר כגיבוי. הוא עדיין לא יודע איפה הוא עומד.`,
    },
  },

  // -------------------------------------------- what the board answers to
  standing: {
    /** What the supporters' trust makes of something: Dot Akers, from the stand. */
    said: {
      sold: (captain) => `חצי מהיציע הצפוני הולך עם ${captain} על הגב. מכרתם את השחקן היחיד שהמגרש הזה קם בשבילו על הרגליים. כדאי מאוד שזה היה בשביל משהו.`,
      firm: (player) => `${player} הוא בלם אמיתי. עם זה אנשים יכולים לחיות.`,
      lead: (player) => `${player} הוא זה שכולם רצו. מתברר שלמישהו שם למעלה יש בכל זאת תוכנית.`,
      nobody: 'את הקפטן מכרתם, ואף אחד לא הבאתם. הכסף הזה הולך לכדורגל או לבנק?',
      kept: (club) => `ילד של ${club} פותח בבלם. בשביל זה בדיוק המועדון הזה קיים.`,
      broken: (player) => `${attach('ל', player)} אמרו שהוא משחק, והוא לא שיחק. כמה שווה עכשיו המילה של ההנהלה הזאת?`,
      won: (s) => `${s.home} ${s.homeGoals}, ${s.away} ${s.awayGoals}. אנשים הלכו הביתה בשירה. תעשו את זה שוב.`,
      drew: (s) => `${s.home} ${s.homeGoals}, ${s.away} ${s.awayGoals}. בתחתית הטבלה, נקודה זו נקודה.`,
      lost: (s) => `${s.home} ${s.homeGoals}, ${s.away} ${s.awayGoals}. אנשים משלמים כסף כדי לראות את זה, והם סופרים נקודות.`,
      loaned: (player) => `${player} נשלח בהשאלה. ילד שלנו, משחק אצל אחרים.`,
      stayed: (player) => `${player} נשאר. יפה. עכשיו תנו לו לשחק.`,
    },
    /** The same, in the minutes, in their words. */
    quoted: (who, text) => `${who}, עמותת האוהדים: "${text}"`,
    /** The supporters' mood, from worst to best. The screen writes "האוהדים <mood>". */
    mood: {
      out: 'דורשים שההנהלה תלך',
      restless: 'מאבדים סבלנות',
      watching: 'עוקבים מקרוב',
      behind: 'מאחוריכם',
      singing: 'שרים את השמות שלכם',
    },
    tableNote: {
      levelBelow: (club) => `${club} מתחת לקו האדום, בשוויון נקודות עם המקום הבטוח.`,
      below: (club, pts) => `${club} מתחת לקו האדום, במרחק ${points(pts)} מהמקום הבטוח.`,
      levelAbove: (club) => `${club} בשוויון נקודות עם הקו האדום.`,
      above: (club, pts) => `${club} ${points(pts)} מעל הקו האדום.`,
    },
    bank: {
      ok: (cashK, targetK) => `${money(cashK)} בחשבון, מול ${money(targetK)} שהבנק ביקש.`,
      short: (cashK, targetK) => `${money(cashK)} בחשבון. הבנק ביקש ${money(targetK)} עד יום שני: חסרים ${money(targetK - cashK)}.`,
    },
    objective: (bankTargetK) => ['להישאר מעל הקו האדום', 'לשמור על האוהדים', `${money(bankTargetK)} לבנק עד יום שני`],
    /** The three judges, once the week is over. */
    judges: {
      table: 'הטבלה',
      supporters: (who) => `${who}, עמותת האוהדים`,
      bank: (who) => `${who}, הבנק`,
    },
    /** What the trust says at the end, from best to worst. */
    trustVerdict: {
      behind: `"באסיפה הכללית העמותה תעמוד מאחורי ההנהלה הזאת. אל תבזבזו את זה."`,
      doubt: `"אתם נהנים מהספק, אבל באסיפה הכללית יהיו שאלות."`,
      motion: `"מסתובבת בין החברים הצעת אי אמון. אני לא חתמתי עליה. בינתיים."`,
      signed: `"להצעת אי האמון כבר יש את החתימות. ניפגש באסיפה הכללית."`,
    },
    /** Ms Okafor: polite and cold. */
    bankVerdict: {
      ok: `"מסגרת האשראי חודשה. תודה שהתייחסתם לעניין ברצינות."`,
      short: (targetK, cashK) => `"ביקשנו ${money(targetK)}, ויש לכם ${money(cashK)}. תקציב השכר של החודש הבא יופחת עד שהעניין יוסדר."`,
    },
    /** The headline, by how many of the three judges are satisfied: none, one, two, all. */
    verdict: ['ההנהלה איבדה את כולם', 'ההנהלה על זמן שאול', 'ההנהלה שרדה את השבוע', 'שבוע שההנהלה יכולה להתגאות בו'],
    /** Which way a proposal would move the two judges. Directions only: nobody knows the size. */
    sway: {
      sell: ['אוהדים ▼▼', 'בנק ▲▲'],
      signFirm: ['אוהדים ▲', 'בנק ▼'],
      signLead: ['אוהדים ▲', 'בנק ▼▼'],
      promise: ['אוהדים ▲ אם תקוים, ▼ אם תופר'],
      loan: ['אוהדים ▼', 'בנק ▲'],
      turnDown: ['אוהדים ▲'],
    },
    /** What the home end has painted on a bedsheet. */
    banner: {
      boardOut: 'הנהלה החוצה',
      thanks: (captain) => `תודה ${captain}`,
      believe: 'מאמינים',
      upThe: (clubShort) => `יאללה ${clubShort}`,
    },
  },

  // ----------------------------------------------------------- the reports
  //
  // One entry per report. The order of `lines` matters: the game shows a
  // chosen one or two of them by position (see evidence.ts), so every card
  // here has the same lines in the same order as the English one.
  evidence: {
    recBid: (f) => ({
      title: 'ההצעה',
      headline: `${money(f.bid.feeK)} על שחקן בן ${f.cap.age}. אף אחד לא ישלם יותר, וההצעה יורדת בדדליין.`,
      lines: [
        `${f.bid.from} משלמת עכשיו. היא לא תחכה ולא תחזור.`,
        `הוא מרוויח ${money(f.cap.wageK)} בשבוע, השכר הכי גבוה במועדון. אם הוא הולך, זה יורד מהשכר.`,
      ],
      basis: 'הצעה בכתב, נבדקה במזכירות.',
    }),
    recFirm: (f) => ({
      title: `${f.firm.name}: בטוח, היום`,
      headline: `${money(f.firm.feeK)} ועוד ${money(f.firm.wageK)} בשבוע. השכר נכנס בתקציב רק אחרי ${attach('ש', f.cap.name)} הולך.`,
      lines: [
        `שכר: ${money(f.firm.wageK)} בשבוע. ${f.firm.clause} כל עוד ${f.cap.name} כאן, השכר יהיה ${money(f.squadWagesK + f.firm.wageK)} מול תקציב של ${money(f.wageBudgetK)}.`,
        `הסקאוטים שלנו ראו אותו ${attach('ב', f.firm.from)}: ${headers(f.firm.seen)}, ו${racesWere(f.firm.seen)}. ברביעיית ההגנה שלנו לא ראינו אותו אף פעם.`,
      ],
      basis: basis(f.firm.seen, attach('ב', f.firm.from), f.spellSec),
    }),
    recLead: (f) => ({
      title: `${f.lead.name}: טוב יותר, לא בטוח`,
      headline: `טוב יותר ${attach('מ', f.firm.name)}. תשובה נקבל רק אחרי הדדליין, והסיכוי בערך ${odds(f.lead.chance)}.`,
      lines: [
        `${money(f.lead.feeK)} ועוד ${money(f.lead.wageK)} בשבוע. את הסכום הזה אין לנו, אלא אם ${f.cap.name} נמכר קודם.`,
        `${f.lead.clause} איש הקשר שלנו מעריך שהסיכוי שישחררו אותו הוא בערך ${odds(f.lead.chance)}.`,
        `הסקאוט שלנו בחו"ל ראה אותו: ${headers(f.lead.seen)}, ו${racesWere(f.lead.seen)}. זה בליגה אחרת.`,
        `איש הקשר שלנו מעריך שהסיכוי שישחררו אותו הוא בערך ${odds(f.lead.chance)}.`,
      ],
      basis: `${basis(f.lead.seen, 'בחו"ל', f.spellSec)} על הזמינות שלו יש רק שיחת טלפון אחת עם איש קשר אחד.`,
    }),
    recMoney: (f) => ({
      title: 'מה נשאר בכל מסלול',
      headline: `משאירים את ${f.cap.name}: ${money(f.cashK)}. מוכרים ומחתימים את ${f.firm.name}: ${money(f.cashK + f.bid.feeK - f.firm.feeK)}. מוכרים ומחתימים את ${f.lead.name}: ${money(f.cashK + f.bid.feeK - f.lead.feeK)}.`,
      lines: [
        `משאירים את ${f.cap.name}: ${money(f.cashK)} בבנק, שכר ${money(f.squadWagesK)} מתוך ${money(f.wageBudgetK)}.`,
        `מוכרים ומחתימים את ${f.firm.name}: ${money(f.cashK + f.bid.feeK - f.firm.feeK)}, שכר ${money(f.squadWagesK - f.cap.wageK + f.firm.wageK)}.`,
        `מוכרים ומשיגים את ${f.lead.name}: ${money(f.cashK + f.bid.feeK - f.lead.feeK)}, שכר ${money(f.squadWagesK - f.cap.wageK + f.lead.wageK)}.`,
      ],
      basis: 'ספרי המועדון, נכון להיום.',
    }),

    tacHigh: (f) => ({
      title: `קו גבוה עם ${f.cap.name}`,
      headline: `הקו הגבוה מייצר לנו את המצבים. שם גם רצים על ${f.cap.name}.`,
      lines: [
        `בדצמבר יריבות שיחקו ${balls(f.high.behindTried)} לעומק מאחורינו ${inSpells(f.high.spells)}, ${f.high.racesFaced} מהם בצד של ${f.cap.name}. ${runnerGotThere(f.high.behindReached)}.`,
        `הן הגיעו לשליש האחרון שלנו בערך ${rate(f.high.thirdEntries, f.high)} פעמים למקטע, ובסך הכול היו להן ${shots(f.high.shots)}.`,
        `המצבים שלנו היו שווים בערך ${worth(f.high.valueFor, f.high)} שער למקטע.`,
      ],
      basis: basis(f.high, 'שלנו בדצמבר', f.spellSec),
    }),
    tacPress: (f) => ({
      title: `הערב: ${f.opponent} לוחצת`,
      headline: `הם מחלצים כדור גבוה בערך ${rate(f.them.highRegains, f.them)} פעמים למחצית. לצאת דרך הלחץ, או מעליו.`,
      lines: [
        `מתוך ${shots(f.them.shots)} שלהם ${f.them.spells === 1 ? 'במקטע הזה' : f.them.spells === 2 ? 'בשני המקטעים האלה' : `ב-${f.them.spells} המקטעים האלה`}, ${f.them.pressShots} הגיעו בתוך עשר שניות מחילוץ כדור כזה.`,
        `ההצבעה החיה הערב היא על היציאה מאחור. מתחילים במסירות דרך הלחץ: כשזה עובד הכדור נשאר אצלנו, וכשלא, מאבדים אותו ליד השער שלנו.`,
        `כדור ארוך מדלג על הלחץ: נגיחה ${attach('ל', f.ourTarget)} ומלחמה על הכדור השני. מה נשאר מאחורי הלחץ שלהם כשקבוצה כן יוצאת דרכו, את זה האנליסט יראה.`,
        `כמעט לא הגנו נמוך (${spellsOf(f.deep.spells)}), אז אף אחד לא יכול להבטיח מה זה נותן. קו נמוך דורש יותר ממי שמרחיק בנגיחה; קו גבוה דורש יותר ממי שצריך להסתובב ולרוץ.`,
      ],
      basis: basis(f.them, `של ${f.opponent} מול קבוצה אחרת`, f.spellSec),
    }),
    tacWithout: (f) => ({
      title: `בלי ${f.cap.name}`,
      headline: `אף אחד לא ראה את רביעיית ההגנה הזאת בלי ${f.cap.name} שמנהל את הקו.`,
      lines: [
        `${f.cap.name} מנהל את הקו, ושלושת האחרים זזים איתו. ${f.partner} לא עושה את העבודה הזאת.`,
        `הדקות היחידות בלעדיו הן של ${f.kid.name}: ${spellsOf(f.successor.spells)}. בזמן הזה יריבות שיחקו ${balls(f.successor.behindTried)} לעומק והגיעו לשליש שלנו בערך ${rate(f.successor.thirdEntries, f.successor)} פעמים למקטע.`,
        `את ${f.firm.name} ואת ${f.lead.name} ראינו רק ברביעיות הגנה של קבוצות אחרות.`,
      ],
      basis: basis(f.successor, `בלי ${f.cap.name}`, f.spellSec),
    }),

    devKid: (f) => ({
      title: `${f.kid.name}, ${f.kid.age}`,
      headline: `שחקן ההגנה הכי מהיר שלנו, והכי פחות מוכח: ${count(f.successor.spells, 'מחצית אחת', 'שתי מחציות', 'מחציות')} בבוגרים.`,
      lines: [
        `הוא בן ${f.kid.age}. במקטעים האלה ${headers(f.successor)}. ${f.cap.name} ${headers(f.high)} בדצמבר.`,
        `${racesWere(f.successor)}.`,
        'אם ההנהלה מוכרת ואף אחד לא מגיע, הוא משחק הערב, בין שתכננו ובין שלא.',
      ],
      basis: basis(f.successor, 'בבוגרים', f.spellSec),
    }),
    devPromise: (f) => ({
      title: 'הבטחה',
      headline: 'הוא צריך דקות משחק. ההנהלה יכולה להבטיח לו מקום בהרכב בשבת.',
      lines: [
        'ההבטחה היא לשבת, לא להערב. היא נכנסת לפרוטוקול, והוא יקבל הודעה.',
        `אם ${f.cap.name} נשאר, לקיים אותה פירושו להשאיר בחוץ בשבת את ${f.cap.name} או את ${f.partner}. על זה תהיה הצבעה בבוא היום.`,
        'עוד משחק אחד שלו יגיד לנו יותר מכל הדוח הזה.',
      ],
      basis: 'שיחה עם השחקן ועם מאמן הנוער.',
    }),

    anaPrevents: (f) => ({
      title: `מה ${f.cap.name} לוקח באוויר`,
      headline: `${f.cap.name} מנצח בערך ב-${Math.round((f.high.headersWon / Math.max(1, f.high.headersWon + f.high.headersLost)) * 10)} מכל 10 מאבקי אוויר. זה מה שנמכור.`,
      lines: [
        `בדצמבר הוא ${headers(f.high)}.`,
        `${f.opponent} משחקת ארוך ${attach('ל', f.theirTarget)}: מול קבוצה אחרת היו לה ${longBalls(f.them.longBalls)} ${prefixed('ו', f.them.crosses, 'הרמה אחת', 'שתי הרמות', 'הרמות')} ${inSpells(f.them.spells)}.`,
        'כל מאבק אוויר שמפסידים הוא כדור שני שנופל מול השער שלנו.',
      ],
      basis: `${basis(f.high, 'שלנו בדצמבר', f.spellSec)} ${f.opponent}: ${spellsOf(f.them.spells)} מול קבוצה אחרת.`,
    }),
    anaThrough: (f) => {
      const out = f.them.out;
      const left = Math.round(out.shortGoalSide / Math.max(1, out.shortEscaped));
      const oneIn = out.longKept <= 0 ? 0 : Math.max(1, Math.round(out.longBalls / out.longKept));
      const kept = oneIn === 0 ? 'הכדור לא נשמר אף פעם' : oneIn === 1 ? 'הכדור נשמר כל פעם' : `הכדור נשמר פעם ב-${oneIn}`;
      return {
        title: `מאחורי הלחץ של ${f.opponent}`,
        headline: `דרך הלחץ: נשארים לעבור בערך ${count(left, 'שחקן הגנה אחד', 'שני שחקני הגנה', 'שחקני הגנה')}. מעל הלחץ: ${kept}.`,
        lines: [
          `ביציאה במסירות מהשליש שלה, הקבוצה ההיא איבדה את הכדור לפני קו האמצע ${times(out.shortLost)} ויצאה ${times(out.shortEscaped)}. ${out.shortEscaped === 1 ? 'מהיציאה הזאת' : `מ-${out.shortEscaped} היציאות האלה`} היא הגיעה לשליש האחרון של ${f.opponent} ${times(out.shortEntries)}, והיו לה ${shots(out.shortShots)}.`,
          `היא שיחקה ${longBalls(out.longBalls)} מאחור, והכדור נשאר אצלה אחר כך ${times(out.longKept)}. ${out.longKept === 1 ? 'מהפעם הזאת' : `מ-${out.longKept} הפעמים האלה`} היא הגיעה לשליש האחרון ${times(out.longEntries)}, והיו לה ${shots(out.longShots)}.`,
          'זו הייתה קבוצה אחרת, עם השחקנים שלה. זה מראה מה הלחץ משאיר פתוח, לא כמה טוב אנחנו נעשה את זה.',
        ],
        basis: basis(f.them, `של ${f.opponent} מול קבוצה אחרת`, f.spellSec),
      };
    },
    anaExposed: (f) => ({
      title: `איפה עוברים את ${f.cap.name}`,
      headline: `קבוצות משחקות לעומק מאחורי ${f.cap.name}. התוקף מגיע לפניו בערך פעם ב-${Math.max(2, Math.round(f.high.racesFaced / Math.max(1, f.high.racesLost)))}.`,
      lines: [
        `דצמבר: ${races(f.high)}. כל מצב כזה היה שווה בערך ${(f.high.raceValue / Math.max(1, f.high.racesLost)).toFixed(2)} שער.`,
        'הוא שחקן השדה הכי איטי שלנו. המיקום שלו מרחיק ממנו את רוב הכדורים האלה.',
        `${f.theirQuick[0]} ${attach('ו', f.theirQuick[1])} הם שני השחקנים הכי מהירים על המגרש הערב. מול קבוצה אחרת ${f.opponent} ניסתה ${balls(f.them.behindTried)} לעומק ${inSpells(f.them.spells)}.`,
      ],
      basis: basis(f.high, 'שלנו בדצמבר, הכול בקו גבוה', f.spellSec),
    }),

    // ---- Thursday, after the first match
    /** The board sold and waited, and the club it wanted will still sell. */
    dayRecDeal: (f) => ({
      title: `${f.lead.name}: עדיין למכירה`,
      headline: `${f.lead.from} עדיין מוכנה למכור אותו תמורת ${money(f.lead.feeK)}, עד שההרכב מוגש.`,
      lines: [
        `יש לנו ${money(f.cashK)}, ומקום של ${money(f.wageRoomK)} בשבוע בתקציב השכר. הוא יעלה ${money(f.lead.feeK)} ועוד ${money(f.lead.wageK)} בשבוע.`,
        `להחתים אותו זה עוד לא להעלות אותו בהרכב: זו הצבעה נפרדת. בלי חתימה היום עולים מול ${f.opponent} עם מי שיש, והעסקה יורדת מהפרק.`,
        `אף אחד לא ראה אותו ברביעיית ההגנה שלנו. בסך הכול צפינו רק ${inSpells(f.lead.spells)} שלו.`,
      ],
      basis: `שיחת טלפון שנייה עם ${f.lead.from}, הבוקר.`,
    }),
    /** No deal to do: a scout is coming on Saturday for the academy centre-back. */
    dayRecScout: (f) => ({
      title: `סקאוט בשביל ${f.kid.name}`,
      headline: `${f.loan.from} באה לראות את ${f.kid.name} בשבת. אם הוא משחק, השאלה שווה בערך ${money(f.loan.feeK)}; אם לא, ${money(f.loan.unseenFeeK)}.`,
      lines: [
        'הם גם ישלמו את השכר שלו. אם לשחרר אותו, זו ההצבעה של יום שני; אם הם יראו אותו, את זה קובע ההרכב של יום חמישי.',
        'בשבת הפנקס אצלך: רושמים עד חמישה רגעים במהלך המשחק, והם חוזרים כקטעים לקראת ההחלטה של יום שני.',
        `יש לנו ${money(f.cashK)}, ומקום של ${money(f.wageRoomK)} בשבוע בתקציב השכר. שום החתמה לא תספיק להיסגר עד המשחק הזה.`,
      ],
      basis: `שיחה עם ראש מחלקת הרכש של ${f.loan.from}. המספרים הם מה שהוא אמר, לא הצעה בכתב.`,
    }),
    dayTac: (f) => ({
      title: `${f.opponent}: קבוצת מתפרצות`,
      headline: `הם נותנים לנו את הכדור ומשאירים את ${f.quick[0]} ואת ${f.quick[1]} על קו האמצע. איבוד אחד, וזה מרוץ.`,
      lines: [
        `מול קבוצה שמחזיקה קו גבוה הם שיחקו ${balls(f.them.behindTried)} לעומק ${inSpells(f.them.spells)}, ו${runnerGotThere(f.them.behindReached)}.`,
        // Only a comparison that holds is worth a line on someone's desk.
        f.them.behindTried > f.tuesdayThem.behindTried
          ? `זה בערך ${rate(f.them.behindTried, f.them)} למקטע. ${f.tuesdayOpponent} הגיעה לבערך ${rate(f.tuesdayThem.behindTried, f.tuesdayThem)}.`
          : `זה בערך ${rate(f.them.behindTried, f.them)} למקטע, לא יותר ממה ${attach('ש', f.tuesdayOpponent)} ניסתה. ההבדל הוא מאיפה הם מתחילים: שני החלוצים מחכים על קו האמצע כשהכדור אצלנו, אז כל איבוד הוא מרוץ.`,
        'הם מגינים נמוך ומרחיקים הרמות בראש. יהיה לנו זמן על הכדור מאחור, ושטח מאחורינו אם נאבד אותו.',
        'שמירה מאחור בזמן התקפה, באימון, משאירה את רביעיית ההגנה עמוק יותר כשאנחנו תוקפים. קו נמוך לכל המשחק עושה אותו דבר, ועולה לנו יותר בהתקפה.',
      ],
      basis: basis(f.them, `של ${f.opponent} מול קבוצה אחרת`, f.spellSec),
    }),
    dayDev: (f) => ({
      title: `${f.kid.name}`,
      headline: f.kid.played
        ? `ביום שלישי: מאבקי אוויר ${f.kid.headersWon} מתוך ${f.kid.headersWon + f.kid.headersLost}, נעקף בעומק ${f.kid.racesLost} מתוך ${f.kid.racesFaced}.`
        : 'לא שיחק ביום שלישי. רענן, ועדיין שחקן ההגנה הכי מהיר שלנו.',
      lines: [
        f.promise ? `הגיע הזמן לקיים את ההבטחה של ההנהלה: ${f.promise.terms} ${f.promise.voted}` : 'ההנהלה לא הבטיחה לו כלום. אם לבחור בו או לא, זו החלטה מקצועית בלבד.',
        `החלוצים של ${f.opponent} מהירים יותר מאלה של יום שלישי. בשבת מהירות חשובה יותר ממשחק ראש.`,
      ],
      basis: f.kid.played ? 'מקטע אחד ביום שלישי. זה קרה, אבל זה מקטע אחד.' : 'אין חדש מאז הישיבה.',
    }),
    dayAna: (f) => {
      const duels = (p: Duels) => `${duelsInAir(p.headersWon + p.headersLost)}, ניצח ב-${p.headersWon}; ${behindLine(p.racesFaced, p.racesLost, false)}`;
      return {
        title: 'יום שלישי, מבט שני',
        // `incident.text` is a whole sentence from `incidents`.
        headline: f.incident
          ? `צפו שוב ב-${f.incident.clock}: ${f.incident.text}`
          : `שום דבר חד משמעי מיום שלישי. ${f.starter.name}: מאבקי אוויר ${f.starter.headersWon} מתוך ${f.starter.headersWon + f.starter.headersLost}, נעקף בעומק ${f.starter.racesLost} מתוך ${f.starter.racesFaced}.`,
        lines: [
          `${f.starter.name} ביום שלישי: ${duels(f.starter)}.`,
          `${f.tuesdayOpponent} שיחקה ${balls(f.behindTried)} לעומק מאחורינו, ו${runnerGotThere(f.behindReached)}. זה נגמר ${score(f.result)}.`,
          f.captainAtClub ? `${f.captain} עדיין כאן. השאלה היא אם הוא צריך לעמוד מול ${f.quick[0]}.` : `${f.captain} עזב. השאלה היא מי משחק ליד מי.`,
        ],
        basis: 'מקטע אחד ביום שלישי. תחליטו בעצמכם מה הוא מראה.',
      };
    },

    // ---- Monday, when the loan offer arrives
    monDev: (f) => {
      // How the promise was made, in the words of the minutes.
      const made = f.promiseVote ? `ההנהלה הבטיחה לו את המשחק הזה בהצבעה ${tally(f.promiseVote.yes, f.promiseVote.no)}, הצעה של ${f.promiseVote.proposer}.` : '';
      const sentences = (...parts: string[]) => parts.filter(Boolean).join(' ');
      const talk =
        f.promise === 'broken'
          ? {
              headline: `${f.kid} רוצה ללכת: "אמרתם שאני משחק. ראיתי את המשחק מהספסל."`,
              lines: [
                sentences('העמדה שלו השתנתה בגלל ההבטחה.', made, `ואז הוא נשאר בחוץ מול ${f.opponent}.`),
                `"${attach('ב', f.loan.from)} אומרים לי שאני משחק כל שבוע. כרגע אני מאמין להם יותר מאשר למועדון הזה."`,
                'אם ההנהלה משאירה אותו בניגוד לרצונו, הוא יישאר ויתאמן, אבל הוא אומר שעל חוזה חדש הוא לא מדבר.',
              ],
            }
          : f.promise === 'kept'
            ? {
                headline: `${f.kid} רוצה להישאר: "אמרתם שאני משחק, ושיחקתי."`,
                lines: [
                  sentences('העמדה שלו באה מזה שההבטחה קוימה.', made, `הוא פתח מול ${f.opponent}.`),
                  `הוא יודע ${attach('שב', f.loan.from)} הוא ישחק כל שבוע. לדעתו עוד פתיחה אחת בהרכב כאן שווה יותר.`,
                  'אם ההנהלה בכל זאת שולחת אותו, הוא ילך, וירצה לדעת מה הוא עשה לא בסדר.',
                ],
              }
            : {
                headline: `${attach('ל', f.kid)} אין עמדה חזקה: "אף אחד לא אמר לי איפה אני עומד."`,
                lines: [
                  'ההנהלה לא הבטיחה לו כלום השבוע, אז אין לו במה לתפוס אותה.',
                  f.playedSaturday ? `הוא שיחק מול ${f.opponent} וראה בזה סימן טוב.` : `הוא לא שיחק מול ${f.opponent}, וגם לא ציפה לשחק.`,
                  'הוא רוצה שמישהו יגיד לו מה התוכנית, לכאן או לכאן.',
                ],
              };
      return { title: `${f.kid}, במילים שלו`, ...talk, basis: 'שיחה בארבע עיניים. הוא ביקש שההנהלה תשמע את זה ממך.' };
    },
    monRec: (f) => ({
      title: `ההצעה של ${f.loan.from}`,
      headline: `${money(f.loanFeeK)} על השאלה של ${f.kid} עד ${f.loan.until}, השכר עליהם.`,
      lines: [
        // A whole sentence from the scenario.
        f.loan.pitch,
        f.playedSaturday
          ? 'הסקאוט שלהם ראה אותו בשבת. זה המחיר שלהם על שחקן שהם ראו.'
          : `הסקאוט שלהם הגיע בשבת, והוא לא שיחק. ${money(f.loanFeeK)} זה מה שהם משלמים על שחקן שלא ראו; זה היה יכול להיות ${money(f.loan.feeK)}.`,
        f.notes.length
          ? `בפנקס שלך משבת יש ${count(f.notes.length, 'רגע אחד', 'שני רגעים', 'רגעים')} (${f.notes.join(', ')}). ${f.notes.length === 1 ? 'הוא מחכה' : 'הם מחכים'} בטלוויזיה.`
          : 'לא רשמת כלום בשבת.',
        `אם הוא הולך, נשארים לנו ${centreBacks(f.centreBacksLeft)} לישורת האחרונה, ובבנק ${money(f.cashK + f.loanFeeK)}.`,
      ],
      basis: 'הצעה בכתב. הם רוצים תשובה היום.',
    }),
    monTac: (f) => ({
      title: 'בלעדיו',
      headline: f.centreBacksLeft <= 2 ? `אם הוא הולך, יש לנו ${centreBacks(f.centreBacksLeft)}. פציעה אחת, ואין אף אחד.` : `אפשר להסתדר: יישארו ${centreBacks(f.centreBacksLeft)}.`,
      lines: [
        f.playedSaturday
          ? `בשבת הוא נכנס ${prefixed('ל', f.duels.headersWon + f.duels.headersLost, 'מאבק אוויר אחד', 'שני מאבקי אוויר', 'מאבקי אוויר')} וניצח ב-${f.duels.headersWon}; ${behindLine(f.duels.racesFaced, f.duels.racesLost, true)}.`
          : 'השבוע הוא לא נגע בכדור בשבילנו.',
        'הוא שחקן ההגנה הכי מהיר במועדון, וזה היה חשוב מול קבוצה של מתפרצות.',
      ],
      basis: 'רשימת הסגל, ומקטע אחד בשבת.',
    }),
    monAna: (f) => ({
      title: f.incident ? 'השבת שלו' : 'אין מה להראות',
      headline: f.incident ? `צפו ב-${f.incident.clock}: ${f.incident.text}` : `אין צילומים של ${f.kid} מהשבוע הזה.`,
      lines: [f.incident ? 'רגע אחד הוא רגע אחד. ועדיין, זו העדות היחידה מהבוגרים השבוע.' : 'מה שההנהלה לא תחליט, היא מחליטה בלי שראתה אותו משחק.'],
      basis: f.incident ? 'קטע אחד משבת.' : 'בלי דקות משחק השבוע.',
    }),
  },
};
