import { money as written, type RoleId, type TacticId, type TrainingId } from '@fc/shared';
import type { Watch } from '../insights';
import type { CardText, Carried, Doing, Duels, GoalSource, Phrases, Score } from './index';

// The Russian phrasebook: every sentence the server says to a player, in Russian.
//
// It is not en.ts sentence by sentence: it is the same game, said the way it
// is said in Russian (see docs/translation-notes.md). The vocabulary is the
// screens' own (client/src/i18n/ru.ts). The board is addressed as «вы».
//
// Names of players, clubs and members arrive in the nominative and stay in
// it: a sentence is turned round rather than a name declined («соперник —
// Нортгейт», «зона — Холлам»), and nothing after a member's name is a verb in
// the past tense, because nobody knows whether Саша is he or she. The code
// also looks for a player's name inside an incident's sentence, so it has to
// be there letter for letter.

// ---------------------------------------------------------------- helpers

/** Money in thousands of pounds, the Russian way: «£5,2 млн», «£60 тыс.». */
const money = (amountK: number) => written(amountK, 'ru');

/** The Russian plural form for a count: 1 мяч, 2 мяча, 5 мячей, 21 мяч. */
const plural = (n: number, one: string, few: string, many: string): string => {
  const hundred = Math.abs(n) % 100;
  const ten = hundred % 10;
  if (hundred > 10 && hundred < 20) return many;
  if (ten === 1) return one;
  if (ten >= 2 && ten <= 4) return few;
  return many;
};
/** The count with its word: «3 удара». */
const count = (n: number, one: string, few: string, many: string) => `${n} ${plural(n, one, few, many)}`;
/** «1 раз», «2 раза», «5 раз»: a bare count of times, as the staff write it. */
const xTimes = (n: number) => count(n, 'раз', 'раза', 'раз');
/** «один раз», «дважды», «5 раз»: the same, said in a sentence. */
const times = (n: number) => (n <= 0 ? 'ни разу' : n === 1 ? 'один раз' : n === 2 ? 'дважды' : xTimes(n));
/** «Аня», «Аня и Боря», «Аня, Боря и Вика». */
const and = (names: string[]): string => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} и ${names[names.length - 1]}`);
/** A vote, «за» first. */
const tally = (yes: number, no: number) => `${yes}–${no}`;
const score = (s: Score) => `${s.home} ${s.homeGoals}–${s.awayGoals} ${s.away}`;
/** Ends a sentence, unless it already ends («£60 тыс.» brings its own full stop). */
const dot = (s: string) => (/[.!?…]$/.test(s) ? s : `${s}.`);
const noDot = (s: string) => s.replace(/\.$/, '');
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** A number with a decimal comma. */
const num = (value: number, digits: number) => value.toFixed(digits).replace('.', ',');

const roleTitle: Record<RoleId, string> = {
  recruitment: 'Селекция',
  tactics: 'Тактика',
  development: 'Развитие игроков',
  analysis: 'Аналитика',
};

const tactic: Record<TacticId, { label: string; terms: string }> = {
  // The names say everything the plan changes: a vote must not grant more than it describes.
  'line.drop': {
    label: 'Сесть в низкий блок',
    terms: 'Линия глубоко, крайние защитники дома, без высокого прессинга. Места за спиной меньше, но и моментов у нас меньше.',
  },
  'line.push': {
    label: 'Высокая линия и прессинг',
    terms: 'Линия высоко, крайние защитники впереди, прессинг сразу. Моментов у нас больше, но и места за спиной больше.',
  },
  'build.short': {
    label: 'Выходить через прессинг в короткий пас',
    terms: 'Короткие передачи от своих ворот. Получается — мяч у нас; не получается — теряем его у своих ворот.',
  },
  'build.long': {
    label: 'Длинной передачей за прессинг',
    terms: 'Длинная на центрфорварда. Их прессинг остаётся не у дел; нам нужно выиграть верх и подбор.',
  },
};

// A label is shown by the screen as «Тренировка: <label>», so it is a noun; the terms say that it is the week's training.
const training: Record<TrainingId, { label: string; terms: string }> = {
  recovery: {
    label: 'Восстановление',
    terms: 'Лёгкая тренировочная неделя. Уставшие возвращают почти всю скорость. Больше ничего не отрабатываем.',
  },
  restDefence: {
    label: 'Страховка сзади при атаке',
    terms: 'На тренировках: четвёрка защитников держится глубже, пока мы атакуем. Нам реже убегают за спину; атаке меньше поддержки.',
  },
  buildup: {
    label: 'Выход из обороны',
    terms: 'На тренировках: меньше потерь при передачах, чуть больше моментов. Ни усталости, ни месту за спиной это не помогает.',
  },
};

/** A training focus named in passing, as in «Рейес + Холлам, восстановление». */
const focus: Record<TrainingId, string> = { recovery: 'восстановление', restDefence: 'страховка сзади при атаке', buildup: 'выход из обороны' };

// ------------------------------------------------- helpers for the reports

/** One watched spell: a half, or a shorter stretch of a match. */
const isHalf = (sec: number) => sec >= 44 * 60;
/** «18 таймов», «3 отрезка»: how many spells. */
const spellCount = (n: number, sec: number) => (isHalf(sec) ? count(n, 'тайм', 'тайма', 'таймов') : count(n, 'отрезок', 'отрезка', 'отрезков'));
/** «за тайм», «за отрезок»: per spell. */
const perSpell = (sec: number) => (isHalf(sec) ? 'за тайм' : 'за отрезок');
/** «один тайм», «один отрезок». */
const oneSpell = (sec: number) => (isHalf(sec) ? 'один тайм' : 'один отрезок');
/** The same count with how long each spell is, for the line that says what a report rests on. */
function spellsWatched(n: number, sec: number): string {
  if (isHalf(sec)) return spellCount(n, sec);
  if (sec >= 120) {
    const minutes = Math.round(sec / 60);
    return `${spellCount(n, sec)} по ${minutes} ${plural(minutes, 'минуте', 'минуты', 'минут')}`;
  }
  return `${spellCount(n, sec)} по ${sec} ${plural(sec, 'секунде', 'секунды', 'секунд')}`;
}

/** «выиграл 14 из 22 верховых единоборств». */
const headersOf = (won: number, contested: number) => `выиграл ${won} из ${contested} ${plural(contested, 'верхового единоборства', 'верховых единоборств', 'верховых единоборств')}`;
const headers = (w: Watch) => headersOf(w.headersWon, w.headersWon + w.headersLost);
/** Whether the runner got to the ball first, and how often. */
const gotFirst = (lost: number) => (lost <= 0 ? 'нападающий не успел первым ни разу' : `нападающий успел первым ${times(lost)}`);
/** What happened to the balls played in behind on one centre-back's side. It counts; it does not blame. */
const behind = (faced: number, lost: number) =>
  faced ? `за спину в его зону — ${count(faced, 'передача', 'передачи', 'передач')}, ${gotFirst(lost)}` : 'за спину в его зону не играли';
const races = (w: Watch) => behind(w.racesFaced, w.racesLost);
const rate = (total: number, w: Watch) => num(total / Math.max(1, w.spells), 1);
const worth = (value: number, w: Watch) => num(value / Math.max(1, w.spells), 2);
/** «примерно 50 на 50», from the chance that the answer is yes. */
const odds = (chance: number) => `${Math.round(chance * 100)} на ${Math.round((1 - chance) * 100)}`;

/**
 * How much a report rests on, said plainly. `tail` says what was watched and
 * follows the count: « в клубе Рейвенсворт», «, когда Холлам не играл».
 */
function basis(w: Watch, tail: string, sec: number): string {
  const watched = `${spellsWatched(w.spells, sec)}${tail}`;
  if (w.spells >= 16) return `Просмотрено: ${watched}.`;
  if (w.spells >= 8) return `Просмотрено всего ${watched}. Это впечатление, а не приговор.`;
  return `Мало: ${watched}. Один матч — и все цифры поплывут.`;
}

/** The same count for the Monday report, where the sentence is about one match. */
function behindLine(passes: number, lost: number): string {
  if (!passes) return 'за спину в его зону не играли';
  if (passes === 1) return `за спину в его зону сыграли один раз, ${lost ? 'и нападающий успел первым' : 'без последствий'}`;
  return `за спину в его зону сыграли ${xTimes(passes)}, ${lost ? `нападающий успел первым ${lost === passes ? 'каждый раз' : times(lost)}` : 'всякий раз без последствий'}`;
}

const centreBacks = (n: number) => count(n, 'центральный защитник', 'центральных защитника', 'центральных защитников');
const points = (n: number) => count(n, 'очко', 'очка', 'очков');
const minutesLeft = (n: number) => count(n, 'минуту', 'минуты', 'минут');

/** The votes of one sitting, as one list: each by its ballot's label, as a title. */
const carriedList = (items: Carried[]) => items.map((d) => `«${d.label}» (${tally(d.yes, d.no)}, инициатор — ${d.proposer})`).join('; ');

// ------------------------------------------------------------ the phrases

export const ru: Phrases = {
  // ------------------------------------------------------- the departments
  roles: {
    title: roleTitle,
    /** The first question each department should answer in the rescue. */
    question: {
      recruitment: (_captain) => 'Что можно купить на эти деньги?',
      tactics: (captain) => `Как обороняться, если ${captain} уйдёт?`,
      development: (_captain) => 'Заменит ли его кто-то из своих?',
      analysis: (captain) => `Что ${captain} ещё даёт команде?`,
    },
  },

  // ------------------------------------------------------------ the lobby
  /** The secretary's handover and the situation. */
  handover: (p) => [
    `${p.bidder} даёт ${money(p.feeK)} за вашего капитана. Это ${p.captain}, ему ${p.age}: верх выигрывает, а бегать наперегонки уже не может.`,
    `У вас ${count(p.minutes, 'минута', 'минуты', 'минут')}. Каждому — отдел, каждому — голос.`,
  ],

  // ---------------------------------------------------------- the minutes
  log: {
    joined: (name) => `${name} входит в правление.`,
    newBoard: 'В кресла садится новое правление. Протокол выше — от прежнего.',
    rangBell: (name) => `${name} звонит в колокольчик.`,
    voiceFailed: (a, b) => `Нет голосовой связи между двумя местами: ${a} и ${b}. Всё остальное у обоих работает.`,
    openedMeeting: (name, bidder, minutes) => `${name} открывает заседание. ${bidder} ждёт ответа через ${minutesLeft(minutes)}.`,
    shared: (name, title) => `${name} выкладывает на стол отчёт «${title}».`,
    noted: (name, clock) => `${name} берёт на заметку ${clock} — к следующему заседанию.`,
    playedClip: (name, title) => `${name} показывает правлению эпизод: ${title}`,
    movedToThursday: (name, opponent, minutes) => `${name} переводит правление в четверг. Соперник — ${opponent}, состав нужно подать через ${minutesLeft(minutes)}.`,
    movedToMonday: (name, club, player) => `${name} переводит правление в понедельник. ${player} нужен клубу ${club} в аренду.`,
    /** How the board is taking the match, when what most of them picked changes. */
    watching: {
      full: 'Правление смотрит этот матч целиком.',
      highlights: 'Правление смотрит этот матч в обзоре.',
      result: 'Правление узнаёт только результат этого матча.',
    },
    startedMatch: (name) => `${name} начинает матч.`,
    setUpAgain: (name) => `${name} запускает отрезок заново.`,
    weekOver: 'Неделя окончена и сохранена.',

    // A ballot's label is a title, and it comes first: «Продажа: Холлам в Харбор Сити — принято 2–0.»
    proposed: (name, label) => `${label} — предлагает ${name}.`,
    voteExpired: (label) => `${label} — время вышло. Ничего не меняется.`,
    notApproved: (yes, no, label) => `${label} — не принято, ${tally(yes, no)}. Ничего не меняется.`,
    approved: (yes, no, label) => `${label} — принято ${tally(yes, no)}.`,
    approvedInstruction: (yes, no, label) => `${label} — принято ${tally(yes, no)}. Установка передана игрокам.`,
    approvedElevenChanged: (yes, no, label) => `${label} — принято ${tally(yes, no)}, но состав к этому времени уже изменился.`,
    /** `reason` is a whole sentence from `club.blocked`. */
    approvedNotDone: (yes, no, label, reason) => `${label} — принято ${tally(yes, no)}, но выполнить не удалось. ${reason}`,
    voteLapsedOnRestart: 'Когда сервер остановился, шло голосование. Оно отменено; ничего не изменилось.',

    captainLeaves: (captain) => `${captain}, уходя: «Одиннадцать лет. Скажите ребятам: в субботу я буду на гостевой трибуне».`,
    deadlineSold: (captain, bidder) => `Дедлайн прошёл. ${captain} — игрок клуба ${bidder}.`,
    deadlineKept: (captain, bidder) => `Дедлайн прошёл. ${bidder} отзывает предложение; ${captain} остаётся.`,
    firmGone: (player) => `${player} подписал контракт с другим клубом.`,
    leadAvailable: (club, player, feeK) => `${club} отпускает игрока: ${player}, ${money(feeK)}. У правления есть время до конца заседания.`,
    leadKept: (club, player) => `${club} не продаёт: ${player} остаётся там.`,

    /** `changes` are the players the board's decisions put in the side, each with his note from `club.notes`. */
    elevenSet: (changes) => `Состав определён. ${changes.map((c) => `${c.name}: ${c.note}`).join(' ')}`,
    elevenUnchanged: 'Состав без изменений.',
    /** `response` is what the player said: a whole sentence from `promise`. */
    promiseKept: (response) => `Обещание сдержано. ${response}`,
    promiseBroken: (response) => `Обещание нарушено. ${response}`,
    teamSheetIn: (trained) => `Состав подан. ${trained ? `Тренировка: ${training[trained].label.toLowerCase()}.` : 'Тренировка без акцента.'}`,

    goal: (club, scorer, s) => `Гол! ${club}, забил ${scorer}. ${score(s)}.`,
    fullTime: (s) => `Финальный свисток: ${score(s)}.`,
    passageEnded: (s) => `Отрезок окончен: ${score(s)}.`,
    penalty: (p) => `${p.clock} Пенальти, бьёт ${p.club}: ${p.by} сфолил в штрафной, сбит ${p.on}.${p.booked ? ` ${p.by} получил жёлтую карточку.` : ''}`,
    booked: (p) => `${p.clock} ${p.by} (${p.club}) получил жёлтую карточку за фол: сбит ${p.on}.`,

    /** A member who has left the room's records, where a name is wanted. */
    unknownMember: 'Неизвестный',
    someone: 'кто-то',
  },

  // ------------------------------------------------------------- voice
  voice: {
    match: 'Голос на матче: все слышат всех.',
    everyone: 'Все слышат всех.',
    voteOpen: 'Идёт голосование: его слышит вся комната.',
    bell: (name) => `${name} звонит в колокольчик: слушает вся комната.`,
    someone: 'Кто-то',
  },

  // ----------------------------------------------- moving on without a vote
  // The screen shows a label as «Готово: <label>», in lower case.
  gate: {
    toMatch: { label: 'Перейти к матчу', ready: 'Все готовы: переходим к матчу.' },
    teamSheet: { label: 'Подать состав', ready: 'Все готовы: подаём состав.' },
  },

  // -------------------------------------------------- what a player is told
  errors: {
    unknownMember: 'Такого члена правления нет.',
    unexpected: 'Неожиданное сообщение.',
    walkWhere: 'Куда идти?',
    unknownMic: 'Неизвестное состояние микрофона.',
    unknownLink: 'Неизвестное состояние соединения.',
    unknownReport: 'Такого отчёта нет.',
    unknownDepartment: 'Такого отдела нет.',
    departmentsSettled: 'После открытия заседания отделы не меняются.',
    departmentTaken: (holder) => `Этот отдел уже ведёт ${holder}.`,
    preferOnThursday: 'Этот вопрос — на четверг.',
    preferPair: 'Выберите двух разных центральных защитников или отметьте «без предпочтений».',
    preferTooLate: 'Правление уже голосует. Ваше первое мнение остаётся как было.',
    notYourReport: 'Этого отчёта на вашем столе нет.',
    lodgeFirst: 'Сначала запишите своё мнение (или «без предпочтений») — до того, как правление начнёт обсуждение.',
    notesDuringMatch: 'Моменты отмечают, пока идёт матч.',
    notebookIsRecruitments: 'В день матча блокнот ведёт селекция.',
    notebookFull: (moments) => `В блокнот входит ${count(moments, 'момент', 'момента', 'моментов')} за матч.`,
    unknownClip: 'Такого эпизода нет.',
    clipsInMeetings: 'Эпизоды показывают на заседаниях и после матча.',
    clipPlaying: 'Эпизод уже идёт.',
    clipsAtTv: 'Эпизоды включают у телевизора. Подойдите к нему.',
    oldEngineNote: 'Тот матч сыгран на старой версии движка. Пересмотреть его уже нельзя.',
    oldEngineMatch: 'Тот матч сыгран на старой версии движка. Цифры сохранены, но пересмотреть его уже нельзя.',
    analystOnly: 'Пока эпизод не на столе, включить его может только аналитик.',
    emptyClip: 'Этот эпизод пуст.',
    nextDayAfterMatch: 'Следующий день в клубе — после первого матча.',
    watchModes: 'Выберите один из трёх способов смотреть матч.',
    watchOnMatchday: 'Это выбирают в день матча.',
    matchAfterMeeting: 'Матч — после заседания.',
    nothingToReplay: 'Сыграть заново пока нечего.',
    badPitchSpot: 'Неверная точка на поле.',
    unknownProposal: 'Такого предложения нет.',
    proposeAtTable: 'Предложения вносят у стола заседаний или у телевизора. Подойдите туда; если остальные в другом месте, позвоните в колокольчик.',
    voteAlreadyOpen: 'Уже идёт другое голосование.',
    needTwo: 'Для голосования нужны хотя бы двое членов правления в сети.',
    yesOrNo: 'Голосуйте «за» или «против».',
    voteClosed: 'Это голосование уже закрыто.',
    notEligible: 'Это голосование открыли до вашего прихода.',
    alreadyVoted: 'Ваш голос уже учтён.',
    // Said by the connection itself to someone who is in the room.
    superseded: 'Это место открыто в другой вкладке.',
    textOnly: 'Только текстовые сообщения.',
    malformed: 'Сообщение повреждено.',
    somethingWrong: 'Что-то пошло не так.',
  },

  /** Why something cannot be put to the board right now. */
  whyNot: {
    notNow: 'Сейчас правление это не решает.',
    beforeKickOff: 'Голосования по тактике открываются со стартовым свистком.',
    matchOver: 'Матч окончен.',
    ownViewsFirst: (waitingFor, seconds) => `Сначала свои мнения (ждём: ${and(waitingFor)}): не дольше ${seconds} с.`,
    alreadyFocus: 'Эта тренировка уже выбрана на неделю.',
    oneAtATime: 'По одному голосованию за раз.',
    needTwo: 'Для голосования нужны хотя бы двое членов правления в сети.',
  },

  // ------------------------------------------------- the club and its books
  club: {
    /** Why a commitment cannot be made right now. */
    blocked: {
      cash: (cashK, feeK) => dot(`У нас ${money(cashK)}, а просят ${money(feeK)}`),
      wages: (billK, budgetK) => dot(`Зарплаты вышли бы на ${money(billK)} в неделю при бюджете ${money(budgetK)}`),
      saleAgreed: 'Продажа уже согласована.',
      bidWithdrawn: (bidder) => `С дедлайном ${bidder} отозвал предложение.`,
      alreadySigned: 'Контракт с ним уже подписан.',
      dealLapsed: 'Сделка сгорела с дедлайном.',
      noAnswerYet: (club) => `${club} пока молчит.`,
      keepingHim: (club) => `${club} его не отпускает.`,
      tooLate: 'Мы слишком долго тянули.',
      promiseMade: 'Обещание уже дано.',
      notAtClub: 'Его уже нет в клубе.',
      notClubDecision: 'Это решает не клуб.',
    },
    /** Lines in the accounts. */
    ledger: {
      opening: 'Трансферный бюджет на начало окна',
      sold: (player, to) => `Продажа: ${player} в ${to}`,
      signed: (player, from) => `Покупка: ${player} (${from})`,
      loaned: (player, to) => `Аренда: ${player} в ${to}`,
    },
    /** Why a player is in the side, when the board's decisions put him there. */
    notes: {
      signedToReplace: (from, captain) => `Куплен (${from}) на место, где играл ${captain}.`,
      startsUnsigned: (captain) => `В старте, потому что ${captain} продан, а замену не купили.`,
      armband: (captain) => `Капитанская повязка теперь у него: ${captain} ушёл.`,
      pickedAhead: (p) => `Выбран в старт, ${p.out} в запасе: голосование ${tally(p.yes, p.no)}, инициатор — ${p.proposer}.`,
    },
    /** The back five on the team sheet, goalkeeper first. */
    positions: ['Вратарь', 'Правый защитник', 'Центральный защитник', 'Центральный защитник', 'Левый защитник'],
    onBench: 'Центральный защитник, в запасе',
  },

  // ---------------------------------------- the exact wording of a decision
  //
  // A label is a title led by a noun, with every name in the nominative. The
  // minutes put it first («… — принято 2–0.»), the week's summary puts it in «…».
  wording: {
    tactic,
    training,
    sell: {
      label: (captain, bidder) => `Продажа: ${captain} в ${bidder}`,
      terms: (p) =>
        `${money(p.feeK)} сразу. На трансферы будет ${money(p.fundsK)}, зарплаты — ${money(p.wagesK)} в неделю. Капитаном становится ${p.newCaptain}. Отменить нельзя.`,
    },
    signFirm: {
      label: (player, from) => `Подписание: ${player} (${from})`,
      /** `clause` is a whole sentence from the scenario. */
      terms: (p) =>
        `${money(p.feeK)} и ${money(p.wageK)} в неделю. ${p.clause} На трансферы останется ${money(p.fundsK)}; ${dot(`зарплаты — ${money(p.wagesK)} из ${money(p.budgetK)}`)}`,
    },
    signLead: {
      label: (player, from) => `Подписание: ${player} (${from})`,
      terms: (p) => `${money(p.feeK)} и ${money(p.wageK)} в неделю. На трансферы останется ${money(p.fundsK)}; ${dot(`зарплаты — ${money(p.wagesK)} из ${money(p.budgetK)}`)}`,
    },
    promise: {
      label: (player) => `Обещание: ${player} в старте`,
      terms: (player, opponent) => `В субботу ${player} выходит в старте (соперник — ${opponent}), что бы ещё ни решили. Не сегодня вечером.`,
    },
    teamSheet: {
      label: 'Подать состав',
      /** `promised` is the player the board promised a start, if it did; `kept` is whether he is in this eleven. */
      terms: (p) =>
        `Этот состав выходит на матч, соперник — ${p.opponent}.${p.promised ? ` ${p.promised} ${p.kept ? 'в старте: обещание сдержано' : 'в старт НЕ попал: обещание будет нарушено'}.` : ''}`,
    },
    loan: {
      label: (player, to) => `Аренда: ${player} в ${to}`,
      terms: (p) => `В ${p.to} до ${p.until} за ${money(p.feeK)}, зарплату платят они. ${dot(`На трансферы будет ${money(p.fundsK)}`)} На этом неделя заканчивается.`,
    },
    turnDown: {
      label: (club) => `Отказ клубу ${club}`,
      terms: (player) => `${player} остаётся. На этом неделя заканчивается.`,
    },
    endMeeting: { label: 'Закрыть заседание и перейти к матчу', terms: 'Открытые предложения сгорают.' },
    callDeadline: {
      label: 'Объявить дедлайн сейчас',
      terms: (club, player) => `Часы останавливаются. Открытые предложения сгорают; затем ${club} даёт ответ — ${player} продаётся или нет.`,
    },
    swap: {
      label: (playerIn, playerOut) => `В старте ${playerIn}, а не ${playerOut}`,
      /** `physioIn` and `physioOut` are whole sentences from `physio`. */
      terms: (p) =>
        [
          `${p.playerIn} в старте, ${p.playerOut} на скамейке.`,
          `${p.physioIn} ${p.physioOut}`,
          ...(p.newCaptain ? [`Капитан — ${p.newCaptain}.`] : []),
          ...(p.promised ? [p.kept ? `С таким составом обещание сдержано: ${p.promised} в старте.` : `С таким составом обещание не сдержано: ${p.promised} вне старта.`] : []),
        ].join(' '),
    },
  },

  /** The live decision each match offers: its heading (the two plans are in `wording.tactic`). */
  tactics: {
    gettingOut: 'Как выходим из обороны',
    ourShape: 'Наше построение',
  },

  // -------------------------------------------------- the deals on the table
  deals: {
    bid: {
      title: (captain, age) => `Продажа: ${captain}, ${age}`,
      lines: (p) => [`${money(p.feeK)}, платит ${p.from}`, `Освободит ${money(p.wageK)} в неделю`],
      open: 'Предложение в силе',
      accepted: (feeK) => `Продан за ${money(feeK)}`,
      expired: 'Отозвано с дедлайном',
    },
    /** Either signing: the sure one and the uncertain one. */
    target: {
      title: (player, age) => `${player}, ${age}`,
      lines: (p) => [`${money(p.feeK)}`, `${money(p.wageK)} в неделю`],
    },
    firmStatus: { open: 'До дедлайна', signed: 'Подписан', expired: 'Ушёл в другой клуб' },
    leadStatus: {
      waiting: 'Ждём их ответа',
      afterDeadline: 'Ответ после дедлайна',
      available: 'Продают',
      gone: 'Не отпускают',
      signed: 'Подписан',
      expired: 'Не успели',
    },
    loan: {
      title: (player, to) => `Аренда: ${player} в ${to}`,
      lines: (p) => [`${money(p.feeK)}, зарплату платят они`, `До ${p.until}`],
      status: { accepted: 'Ушёл в аренду', declined: 'Отказано', open: 'Ответ нужен сегодня' },
    },
  },

  // --------------------------------------------------------------- physio
  physio: {
    fresh: (player) => `${player}: свежий.`,
    /** Clearly slower. `recovering`: this week's training gives most of it back. */
    tired: (p) => `${p.player} (${p.age}): минус ${p.percent}% скорости.${p.recovering ? ' Восстановление вернёт почти всё.' : ''}`,
    offPace: (player, percent) => `${player}: минус ${percent}% скорости.`,
    fine: (player) => `${player}: в порядке.`,
    general: 'Усталость видна, когда надо развернуться и догонять. Скорость возвращает только неделя восстановления.',
  },

  // ----------------------------------------------------------- the promise
  promise: {
    terms: (player, opponent) => `${player} получил обещание: место в старте, соперник — ${opponent}.`,
    voted: (yes, no, proposer) => `Голосование ${tally(yes, no)}, инициатор — ${proposer}.`,
    /** What the player said when it was kept, and when it was broken. */
    kept: (player) => `${player} узнал, что выходит в старте. Поблагодарил правление и спросил, кого ему держать.`,
    broken: (player) =>
      `${player} остался вне старта, хотя этот матч ему обещали. При команде промолчал, а потом спросил тренера академии, стоит ли верить тому, что ему скажут в следующий раз.`,
  },

  // ------------------------------------------------------- Thursday's views
  day: {
    /** Two centre-backs as a pair. */
    pair: (a, b) => `${a} + ${b}`,
  },

  // ------------------------------------------------------ the match itself
  match: {
    /** The first match's result, once it has been played. */
    tuesday: (s) => `Вторник: ${score(s)}`,
    /** A final score in the run's facts (for a test report). */
    result: (fixture, s) => `${fixture === 1 ? 'Вторник' : 'Суббота'} ${score(s)}`,
    /** How a goal came about: who, from what, what led to it (`lead`, a whole sentence from `incidents`), and what we were doing. */
    goalStory: (p) => {
      const how: Record<GoalSource, string> = {
        corner: 'с углового',
        freeKick: 'со штрафного',
        penalty: 'с пенальти',
        behind: 'передача за спину',
        press: p.ours ? 'отобрали мяч высоко' : 'отбор на нашей половине',
        cross: 'головой после навеса',
        long: 'дальний удар',
        other: 'с игры',
      };
      const doing: Record<Doing, string> = { long: 'играли длинными', short: 'играли в короткий пас', block: 'сидели в низком блоке', pushedUp: 'играли высоко' };
      return [`${p.clock} ${p.scorer} (${p.club})`, p.source ? how[p.source] : '', p.lead ? noDot(p.lead) : '', p.doing ? `мы ${doing[p.doing]}` : '']
        .filter(Boolean)
        .join(' · ');
    },
  },

  /**
   * A moment worth watching again, as the list beside the TV says it. Each is
   * one sentence with one full stop: it is also read after «Пересмотрите 60:53:»
   * and, without the full stop, inside the story of a goal.
   */
  incidents: {
    scored: (scorer, club) => `${scorer} забил за ${club}.`,
    penalty: (club, by, on) => `Пенальти, бьёт ${club}: ${by} сфолил в штрафной, сбит ${on}.`,
    fouled: (by, on, booked) => (booked ? `${by} сфолил и получил жёлтую карточку, сбит ${on}.` : `${by} сфолил, сбит ${on}.`),
    gotBehind: (runner, defender) => `${runner} убежал за спину, зона — ${defender}.`,
    wonRace: (defender) => `${defender} успел первым к передаче за спину.`,
    wonInOurHalf: (club) => `${club} отобрал мяч на нашей половине.`,
    cutOut: (by, from) => `${from} отдал пас на нашей половине, перехватил ${by}.`,
    tackledInOurHalf: (by, from) => `${from} потерял мяч на нашей половине, отобрал ${by}.`,
    looseInOurHalf: (by, from) => `${from} упустил мяч на нашей половине, подобрал ${by}.`,
    tackled: (by, from) => `${by} отобрал мяч, ${from} остановлен.`,
    lostHeader: (loser, winner) => `${loser} проиграл верховую борьбу, выиграл ${winner}.`,
    wonHeader: (winner, loser) => `${winner} выиграл верховую борьбу, соперник — ${loser}.`,
    wonHeaderUpFront: (winner, loser) => `${winner} выиграл верховую борьбу впереди, соперник — ${loser}.`,
    lostHeaderUpFront: (loser, winner) => `${loser} проиграл верховую борьбу впереди, выиграл ${winner}.`,
    wentPast: (runner, defender) => `${runner} пошёл с мячом в обводку и прошёл, ${defender} обыгран.`,
  },

  /** The same moments as the pitch says them while they happen: a few words over a player's head. The pitch shows forty characters. */
  captions: {
    givesAwayPenalty: (by) => `${by} привозит пенальти`,
    getsBehind: (runner, defender) => `${runner} ушёл за спину, зона — ${defender}`,
    winsRace: (defender) => `${defender} успевает первым`,
    losesItTo: (from, by) => `${from} теряет мяч, забрал ${by}`,
    winsItHigh: (by) => `${by} отбирает мяч высоко`,
    stops: (by, from) => `${by} в отборе: ${from} не прошёл`,
    losesHeader: (loser) => `${loser} проигрывает верховую борьбу`,
    winsHeader: (winner) => `${winner} выигрывает верховую борьбу`,
    winsInAir: (winner) => `${winner} выигрывает борьбу в воздухе`,
    losesInAir: (loser) => `${loser} проигрывает борьбу в воздухе`,
    goesPast: (runner, defender) => `${runner} проходит, ${defender} обыгран`,
  },

  /** The referee's whistle, over the pitch. Clubs by their three letters. */
  referee: {
    corner: (club) => `Угловой, подаёт ${club}`,
    offside: (player) => `Офсайд: ${player}`,
    penalty: (club) => `Пенальти! Бьёт ${club}`,
    yellow: (player) => `Жёлтая карточка: ${player}`,
    freeKick: (club) => `Штрафной, бьёт ${club}`,
  },

  // ------------------------------------------------------------- the TV
  clips: {
    header: 'Декабрь: капитан выигрывает первый верховой мяч',
    behind: 'Декабрь: нас поймали передачей за спину',
    through: (opponent) => `${opponent} в гостях: их прессинг пройден в короткий пас`,
    /** The match the December clips are from. */
    december: (opponent) => `Декабрь: ${opponent}`,
    /** The side an opponent of ours was watched against: its name, its three letters, and its one invented player. */
    typicalSide: 'Типичная команда',
    typicalShort: 'ТИП',
    typicalPlayer: 'Типичный',
    noted: (clock, by) => `${clock}: момент из блокнота (${by})`,
    /** `text` is a whole sentence from `incidents`. */
    incident: (clock, text) => `${clock}: ${text}`,
    /** A noted moment in the list of things to watch again. */
    notedBy: (by) => `Момент из блокнота: ${by}, селекция.`,
  },

  // ------------------------------------------------------------ the review
  review: {
    headline: (s) => score(s),
    sold: (captain, yes, no, proposer) => `${captain} продан (${tally(yes, no)}, ${proposer}).`,
    signed: (player, yes, no, proposer) => `${player} подписан (${tally(yes, no)}, ${proposer}).`,
    signedNobody: (starter) => `Никого не подписали: сыграл ${starter}.`,
    keptVotedDown: (captain, yes, no) => `${captain} остался: продажу отклонили, ${tally(yes, no)}.`,
    keptNoVote: (captain) => `${captain} остался: по предложению не голосовали.`,
    promised: (player, yes, no, proposer) => `${player} получил обещание на субботу (${tally(yes, no)}, ${proposer}).`,
    /** A vote that passed, by its ballot's label. */
    carried: (d) => `${d.label} (${tally(d.yes, d.no)}, ${d.proposer}).`,
    /** The same for a vote during the match, with the clock it was taken at. */
    carriedLive: (when, d) => `${when}: ${d.label} (${tally(d.yes, d.no)}, ${d.proposer}).`,
    sameBackFour: 'Та же четвёрка защитников, что во вторник.',
    noTraining: 'Тренировка без акцента.',
    promiseKept: (player) => `${player}: обещание сдержано.`,
    promiseBroken: (player) => `${player}: обещание нарушено.`,

    /** A centre-back's counts: headers won of contested, runners who beat him of balls in behind, men stopped and men who went past. */
    headers: (won, contested) => `${won} из ${contested}`,
    behind: (lost, faced) => `${lost} из ${faced}`,
    duels: (stopped, beaten) => `${stopped} / ${beaten}`,

    /** What a change of shape did, counted either side of it. `to` is the new shape. */
    shapeChange: (p) =>
      `Нам убегали за спину: ${p.behindBefore} до ${p.to === 'deep' ? 'перехода в низкий блок' : 'перехода на высокую линию'} (${p.clock}), ${p.behindAfter} после. Наши входы в их треть: ${p.entriesBefore} до, ${p.entriesAfter} после.`,
    /** Balls lost in our half on Tuesday, either side of a change of plan if there was one. `plan` is how we were getting out at the end. */
    ballLost: (p) => {
      const to = p.plan === 'long' ? 'на длинные передачи' : p.plan === 'short' ? 'на короткий пас' : 'на игру по ситуации';
      const throughout = p.plan === 'long' ? 'весь матч играли длинными' : p.plan === 'short' ? 'весь матч играли в короткий пас' : 'весь матч играли по ситуации';
      const how = p.change ? `${p.change.before} до перехода ${to} (${p.change.clock}), ${p.change.after} после` : `${p.total} (${throughout})`;
      return `Потери мяча на нашей половине: ${how}. Их удары сразу после потерь: ${p.shots}.`;
    },

    /** What each member wanted before the board talked. */
    noPreference: (member) => `${member}: без предпочтений.`,
    wanted: (p) => {
      const view = `${p.pair ? p.pair.join(' + ') : 'пара — без предпочтений'}${p.training === null ? '' : p.training === 'none' ? ', тренировка без акцента' : `, ${focus[p.training]}`}`;
      const outcome = {
        did: 'Правление так и сделало.',
        movedWithVote: 'Правление решило иначе, и этот голос был «за»: обсуждение переубедило.',
        withoutVote: 'Правление решило иначе, без этого голоса.',
      }[p.outcome];
      return `${p.member}: ${view}. ${outcome}`;
    },
    played: (pair, trained) => `Сыграли: ${pair.join(' + ')}, ${trained ? focus[trained] : 'тренировка без акцента'}.`,

    /** What was in front of the board when it picked the team. */
    informedTuesday: (s) => `Вторник: ${score(s)}.`,
    /** A report on the table: its title, whose department, and who put it there. */
    tableItem: (title, role, from) => `«${title}» (${roleTitle[role].toLowerCase()}, делится ${from})`,
    onTable: (items) => `На столе: ${items.join('; ')}.`,
    nothingOnTable: 'На столе ничего.',
    onTv: (titles) => `По телевизору: ${titles.map((title) => `«${noDot(title)}»`).join('; ')}.`,
    nothingOnTv: 'По телевизору ничего не показывали.',
    physio: 'Врач команды — об усталости.',

    /** The football numbers behind it. */
    numbers: {
      chances: 'На сколько голов наиграли',
      shots: 'Удары',
      entries: 'Входы в последнюю треть',
      behind: 'Передачи за спину: попытки / дошли',
      headers: 'Выиграно верховых единоборств',
      corners: 'Угловые',
      fouls: 'Фолы (жёлтые карточки)',
      offsides: 'Офсайды',
    },
  },

  // ------------------------------------------------- the week, once it is over
  week: {
    meeting: (votes) => `На заседании правление приняло: ${carriedList(votes)}.`,
    meetingNothing: 'На заседании правление ничего не изменило.',
    tuesday: (s) => `Вторник: ${score(s)}.`,
    thursday: (votes) => `В четверг правление приняло: ${carriedList(votes)}.`,
    thursdayNothing: 'В четверг правление ничего не изменило.',
    saturday: (s) => `Суббота: ${score(s)}.`,
    /** `terms` is the whole sentence from `promise.terms`. */
    promise: (terms, status) => `${terms} ${{ due: 'Обещание всё ещё за вами.', kept: 'Обещание сдержано.', broken: 'Обещание нарушено.' }[status]}`,
    monday: (votes) => `В понедельник правление приняло: ${carriedList(votes)}.`,
    ends: (cashK, wagesK) => `Клуб заканчивает неделю с ${money(cashK)} на счету и зарплатной ведомостью ${money(wagesK)} в неделю.`,
    /** How the week left the academy centre-back: by what became of the promise, and whether he was loaned out. */
    lastWord: {
      brokenLoaned: (player, to) => `${player} уехал в ${to} в тот же день. Пожал руки и не обернулся.`,
      brokenStayed: (player) => `${player} остаётся. Сезон он доиграет, но агенту велел не начинать разговор о новом контракте.`,
      keptLoaned: (player, to) => `${player} уехал в ${to}, как ему сказали. После выхода в старте в субботу он хотел понять, что сделал не так.`,
      keptStayed: (player) => `${player} остаётся и попросил дополнительные занятия с тренером по обороне.`,
      noneLoaned: (player, to) => `${player} уехал в ${to} — играть. Поблагодарил правление за то, что с ним говорили прямо.`,
      noneStayed: (player) => `${player} остаётся запасным. Он так и не знает, на что ему рассчитывать.`,
    },
  },

  // -------------------------------------------- what the board answers to
  standing: {
    /** What the supporters' trust makes of something. The screen and the minutes put it in «…»: no quotes inside. */
    said: {
      sold: (captain) => `Половина Северной трибуны ходит с фамилией ${captain} на спине. Вы продали единственного, ради кого этот стадион встаёт. Ну хоть бы не зря.`,
      firm: (player) => `${player} — настоящий центральный защитник. С таким народ жить может.`,
      lead: (player) => `${player} — тот, кого хотели все. Выходит, наверху всё-таки есть план.`,
      nobody: 'Капитана продали, никого не взяли. Деньги-то пойдут на футбол или в банк?',
      kept: (club) => `Свой парень, воспитанник клуба ${club}, в старте в центре обороны. Для того этот клуб и нужен.`,
      broken: (player) => `${player} слышал, что будет играть, и не сыграл. Чего теперь стоит слово этого правления?`,
      won: (s) => `${s.home} ${s.homeGoals}, ${s.away} ${s.awayGoals}. Народ шёл домой с песнями. Давайте ещё так же.`,
      drew: (s) => `${s.home} ${s.homeGoals}, ${s.away} ${s.awayGoals}. В нашем положении и очко — хлеб.`,
      lost: (s) => `${s.home} ${s.homeGoals}, ${s.away} ${s.awayGoals}. Люди за это деньги платят. И очки считать умеют.`,
      loaned: (player) => `${player} отправлен в аренду. Свой парень, а играть будет за чужих.`,
      stayed: (player) => `${player} остаётся. Правильно. Теперь ставьте его.`,
    },
    /** The same, in the minutes, in their words. */
    quoted: (who, text) => `${who}, объединение болельщиков: «${text}»`,
    /** The supporters' mood, from worst to best. The screen shows it as «Болельщики: <mood>». */
    mood: {
      out: 'требуют отставки правления',
      restless: 'ропщут',
      watching: 'присматриваются',
      behind: 'за вас',
      singing: 'поют ваши имена',
    },
    tableNote: {
      levelBelow: (club) => `${club} в зоне вылета, по очкам вровень со спасительным местом.`,
      below: (club, n) => `${club} в зоне вылета, до спасительного места ${points(n)}.`,
      levelAbove: (club) => `${club} идёт вровень по очкам с зоной вылета.`,
      above: (club, n) => `${club} на ${points(n)} выше зоны вылета.`,
    },
    bank: {
      ok: (cashK, targetK) => dot(`На счету ${money(cashK)}; банк просил ${money(targetK)}`),
      short: (cashK, targetK) => `${dot(`На счету ${money(cashK)}`)} Банк просил ${money(targetK)} к понедельнику: ${dot(`не хватает ${money(targetK - cashK)}`)}`,
    },
    objective: (bankTargetK) => ['Остаться вне зоны вылета', 'Не потерять болельщиков', `${money(bankTargetK)} для банка к понедельнику`],
    /** The three judges, once the week is over. */
    judges: {
      table: 'Таблица',
      supporters: (who) => `${who}, объединение болельщиков`,
      bank: (who) => `${capital(who)}, банк`,
    },
    /** What the trust says at the end, from best to worst. */
    trustVerdict: {
      behind: '«На общем собрании объединение встанет за это правление. Смотрите не разбазарьте».',
      doubt: '«Пока верим вам на слово. Но на общем собрании вопросы будут».',
      motion: '«По рукам ходит вотум недоверия. Я его не подписала. Пока».',
      signed: '«Подписи под вотумом недоверия собраны. Увидимся на общем собрании».',
    },
    bankVerdict: {
      ok: '«Кредитная линия продлена. Благодарю за серьёзное отношение».',
      short: (targetK, cashK) => `«У вас ${money(cashK)} вместо ${money(targetK)}, о которых мы просили. Зарплатный бюджет на следующий месяц будет сокращён, пока это не исправлено».`,
    },
    /** The headline, by how many of the three judges are satisfied: none, one, two, all. */
    verdict: ['Правлению больше не верят', 'Правление висит на волоске', 'Правление пережило эту неделю', 'Неделя, которой правление может гордиться'],
    /** Which way a proposal would move the two judges. Directions only: nobody knows the size. */
    sway: {
      sell: ['Болельщики ▼▼', 'Банк ▲▲'],
      signFirm: ['Болельщики ▲', 'Банк ▼'],
      signLead: ['Болельщики ▲', 'Банк ▼▼'],
      promise: ['Болельщики: сдержите — ▲, нарушите — ▼'],
      loan: ['Болельщики ▼', 'Банк ▲'],
      turnDown: ['Болельщики ▲'],
    },
    /** What the home end has painted on a bedsheet. */
    banner: {
      boardOut: 'ПРАВЛЕНИЕ ВОН!',
      thanks: (captain) => `СПАСИБО, ${captain.toUpperCase()}`,
      believe: 'МЫ ВЕРИМ',
      upThe: (clubShort) => `ВПЕРЁД, ${clubShort}`,
    },
  },

  // ----------------------------------------------------------- the reports
  //
  // One entry per report. The order of `lines` matters: the game shows a
  // chosen one or two of them by position (see evidence.ts), so every card
  // here has the same lines in the same order as the English one.
  evidence: {
    recBid: (f): CardText => ({
      title: 'Предложение',
      headline: `${money(f.bid.feeK)} за ${f.cap.age}-летнего. Больше никто не даст, а с дедлайном предложение сгорит.`,
      lines: [
        `${f.bid.from} платит сразу. Ждать не станет и второй раз не придёт.`,
        `Он получает ${money(f.cap.wageK)} в неделю — больше всех в клубе. Уйдёт он — уйдёт и эта сумма из ведомости.`,
      ],
      basis: 'Письменное предложение, проверено секретарём клуба.',
    }),
    recFirm: (f): CardText => ({
      title: `${f.firm.name}: надёжно и сегодня`,
      headline: `${money(f.firm.feeK)} и ${money(f.firm.wageK)} в неделю. Зарплата впишется в бюджет, только когда ${f.cap.name} уйдёт.`,
      lines: [
        `Зарплата — ${money(f.firm.wageK)} в неделю. ${f.firm.clause} Если ${f.cap.name} останется, ${dot(`ведомость выйдет на ${money(f.squadWagesK + f.firm.wageK)} при бюджете ${money(f.wageBudgetK)}`)}`,
        `Скауты смотрели его в клубе ${f.firm.from}: ${headers(f.firm.seen)}; ${races(f.firm.seen)}. В нашей четвёрке защитников его не видел никто.`,
      ],
      basis: basis(f.firm.seen, ` в клубе ${f.firm.from}`, f.spellSec),
    }),
    recLead: (f): CardText => ({
      title: `${f.lead.name}: сильнее, но не наверняка`,
      headline: `Сильнее, чем ${f.firm.name}. Ответ узнаем только после дедлайна, шансы — примерно ${odds(f.lead.chance)}.`,
      lines: [
        `${money(f.lead.feeK)} и ${money(f.lead.wageK)} в неделю. Такую сумму нам не заплатить, пока не продан ${f.cap.name}.`,
        `${f.lead.clause} Наш человек там считает: отпустят его или нет — примерно ${odds(f.lead.chance)}.`,
        `Наш скаут за границей видел: он ${headers(f.lead.seen)}; ${races(f.lead.seen)}. Но это другая лига.`,
        `Наш человек там считает: отпустят его или нет — примерно ${odds(f.lead.chance)}.`,
      ],
      basis: `${basis(f.lead.seen, ' за границей', f.spellSec)} О том, что он продаётся, — один телефонный разговор с одним человеком.`,
    }),
    recMoney: (f): CardText => ({
      title: 'Сколько останется в каждом случае',
      headline: [
        dot(`${f.cap.name} остаётся: ${money(f.cashK)}`),
        dot(`Продаём, приходит ${f.firm.name}: ${money(f.cashK + f.bid.feeK - f.firm.feeK)}`),
        dot(`Продаём, приходит ${f.lead.name}: ${money(f.cashK + f.bid.feeK - f.lead.feeK)}`),
      ].join(' '),
      lines: [
        dot(`${f.cap.name} остаётся: на счету ${money(f.cashK)}, зарплатная ведомость — ${money(f.squadWagesK)} из ${money(f.wageBudgetK)}`),
        dot(`Продаём, приходит ${f.firm.name}: ${money(f.cashK + f.bid.feeK - f.firm.feeK)}, ведомость — ${money(f.squadWagesK - f.cap.wageK + f.firm.wageK)}`),
        dot(`Продаём, и ${f.lead.name} всё-таки приходит: ${money(f.cashK + f.bid.feeK - f.lead.feeK)}, ведомость — ${money(f.squadWagesK - f.cap.wageK + f.lead.wageK)}`),
      ],
      basis: 'Счета клуба на сегодня.',
    }),

    tacHigh: (f): CardText => ({
      title: `Высокая линия, в центре ${f.cap.name}`,
      headline: `Высокая линия создаёт наши моменты. И при ней же ${f.cap.name} вынужден бегать наперегонки.`,
      lines: [
        `В декабре за ${spellCount(f.high.spells, f.spellSec)} нам сыграли за спину ${xTimes(f.high.behindTried)}, из них ${f.high.racesFaced} — в зону, где играет ${f.cap.name}. ${capital(gotFirst(f.high.behindReached))}.`,
        `До нашей последней трети соперники доходили примерно ${rate(f.high.thirdEntries, f.high)} раза ${perSpell(f.spellSec)}, а всего нанесли ${count(f.high.shots, 'удар', 'удара', 'ударов')}.`,
        `Наши собственные моменты тянули примерно на ${worth(f.high.valueFor, f.high)} гола ${perSpell(f.spellSec)}.`,
      ],
      basis: basis(f.high, ' наших декабрьских матчей', f.spellSec),
    }),
    tacPress: (f): CardText => ({
      title: `Сегодня вечером: ${f.opponent} прессингует`,
      headline: `Высоко они отбирают мяч примерно ${rate(f.them.highRegains, f.them)} раза за тайм. Либо выходить через прессинг в пас, либо играть за него длинной.`,
      lines: [
        `Из их ${f.them.shots} ${plural(f.them.shots, 'удара', 'ударов', 'ударов')} за ${spellCount(f.them.spells, f.spellSec)} ${f.them.pressShots} — в первые десять секунд после такого отбора.`,
        'Сегодня по ходу матча голосуем, как выходить из обороны. Начинаем через прессинг в короткий пас: получается — мяч у нас, не получается — теряем его у своих ворот.',
        `Длинная за прессинг его обходит: верховая борьба, в которую идёт ${f.ourTarget}, и драка за подбор. Что остаётся за их прессингом, когда его проходят в пас, — покажет аналитик.`,
        `Низко мы почти не оборонялись (${spellCount(f.deep.spells, f.spellSec)}), так что за результат никто не поручится. При низкой линии больше спрос с того, кто выносит мяч головой; при высокой — с того, кому разворачиваться и бежать.`,
      ],
      basis: basis(f.them, `, где ${f.opponent} играет с другим соперником`, f.spellSec),
    }),
    tacWithout: (f): CardText => ({
      title: `Если уйдёт ${f.cap.name}`,
      headline: `Эту четвёрку защитников никто не видел в деле, когда линией командует не ${f.cap.name}.`,
      lines: [
        `${f.cap.name} командует линией, остальные трое идут за ним. ${f.partner} эту работу не делает.`,
        `Без него играл только ${f.kid.name}: ${spellCount(f.successor.spells, f.spellSec)}. За это время нам сыграли за спину ${xTimes(f.successor.behindTried)}, а до нашей трети доходили примерно ${rate(f.successor.thirdEntries, f.successor)} раза ${perSpell(f.spellSec)}.`,
        `${f.firm.name} и ${f.lead.name} просмотрены только в чужих четвёрках защитников.`,
      ],
      basis: basis(f.successor, `, когда ${f.cap.name} не играл`, f.spellSec),
    }),

    devKid: (f): CardText => ({
      title: `${f.kid.name}, ${f.kid.age}`,
      headline: `Самый быстрый наш защитник и самый непроверенный: ${count(f.successor.spells, 'тайм', 'тайма', 'таймов')} во взрослом футболе.`,
      lines: [
        `Ему ${f.kid.age}. За это время он ${headers(f.successor)}. ${f.cap.name} в декабре — ${f.high.headersWon} из ${f.high.headersWon + f.high.headersLost}.`,
        `${capital(races(f.successor))}.`,
        'Если правление продаёт, а замена не приходит, он играет сегодня вечером — планировали мы это или нет.',
      ],
      basis: basis(f.successor, ' во взрослом футболе', f.spellSec),
    }),
    devPromise: (_f): CardText => ({
      title: 'Обещание',
      headline: 'Ему нужна игровая практика. Правление может пообещать ему место в старте в субботу.',
      lines: [
        'Обещание — на субботу, не на сегодняшний вечер. Оно попадёт в протокол, и ему о нём скажут.',
        `Если ${_f.cap.name} останется, то ради обещания в субботу в запас сядет либо ${_f.cap.name}, либо ${_f.partner}. Голосовать об этом будем уже тогда.`,
        'Ещё один его матч скажет нам больше, чем весь этот отчёт.',
      ],
      basis: 'Разговор с игроком и тренером академии.',
    }),

    anaPrevents: (f): CardText => ({
      title: `Что выигрывает ${f.cap.name}`,
      headline: `${f.cap.name} выигрывает вверху примерно ${xTimes(Math.round((f.high.headersWon / Math.max(1, f.high.headersWon + f.high.headersLost)) * 10))} из 10. Вот что мы продаём.`,
      lines: [
        `В декабре он ${headers(f.high)}.`,
        `${f.opponent} играет длинными, адресат — ${f.theirTarget}: в матчах с другим соперником — ${count(f.them.longBalls, 'длинная передача', 'длинные передачи', 'длинных передач')} и ${count(f.them.crosses, 'навес', 'навеса', 'навесов')} за ${spellCount(f.them.spells, f.spellSec)}.`,
        'Каждый проигранный верховой мяч — это подбор перед нашими воротами.',
      ],
      basis: `${basis(f.high, ' наших декабрьских матчей', f.spellSec)} ${f.opponent}: ${spellCount(f.them.spells, f.spellSec)} против другого соперника.`,
    }),
    anaThrough: (f): CardText => {
      const out = f.them.out;
      const left = Math.round(out.shortGoalSide / Math.max(1, out.shortEscaped));
      const kept = out.longKept <= 0 ? 'мяч не сохраняют ни разу' : `мяч сохраняют в одном случае из ${Math.max(1, Math.round(out.longBalls / out.longKept))}`;
      return {
        title: `${f.opponent}: что за прессингом`,
        headline: `Через прессинг в пас: дальше остаётся обыграть примерно ${count(left, 'защитника', 'защитников', 'защитников')}. Длинной за прессинг: ${kept}.`,
        lines: [
          `Выходя в короткий пас из своей трети, та команда теряла мяч до центра поля ${xTimes(out.shortLost)} и выбиралась ${xTimes(out.shortEscaped)}. Выбравшись, она ${xTimes(out.shortEntries)} дошла до последней трети соперника и нанесла ${count(out.shortShots, 'удар', 'удара', 'ударов')}.`,
          `От своих ворот она сделала ${count(out.longBalls, 'длинную передачу', 'длинные передачи', 'длинных передач')}, и мяч после них остался у неё ${xTimes(out.longKept)}. После этого она ${xTimes(out.longEntries)} дошла до последней трети и нанесла ${count(out.longShots, 'удар', 'удара', 'ударов')}.`,
          'Это была другая команда, со своими игроками. Видно, что оставляет их прессинг, а не то, как это получится у нас.',
        ],
        basis: basis(f.them, `, где ${f.opponent} играет с другим соперником`, f.spellSec),
      };
    },
    anaExposed: (f): CardText => ({
      title: `Где проигрывает ${f.cap.name}`,
      headline: `За спину играют туда, где ${f.cap.name}. Нападающий успевает первым примерно в одном случае из ${Math.max(2, Math.round(f.high.racesFaced / Math.max(1, f.high.racesLost)))}.`,
      lines: [
        `Декабрь: ${races(f.high)}. Каждый такой момент тянул примерно на ${num(f.high.raceValue / Math.max(1, f.high.racesLost), 2)} гола.`,
        'Он самый медленный из наших полевых игроков. Выбор позиции спасает его в большинстве случаев.',
        `${f.theirQuick[0]} и ${f.theirQuick[1]} — двое самых быстрых на поле сегодня вечером. ${f.opponent} в матчах с другим соперником: ${count(f.them.behindTried, 'попытка', 'попытки', 'попыток')} сыграть за спину за ${spellCount(f.them.spells, f.spellSec)}.`,
      ],
      basis: basis(f.high, ' наших декабрьских матчей, все с высокой линией', f.spellSec),
    }),

    // ---- Thursday, after the first match
    /** The board sold and waited, and the club it wanted will still sell. */
    dayRecDeal: (f): CardText => ({
      title: `${f.lead.name}: всё ещё продаётся`,
      headline: `${f.lead.from} всё ещё продаёт его за ${money(f.lead.feeK)} — пока не подан состав.`,
      lines: [
        `У нас ${money(f.cashK)} и запас по зарплатам ${money(f.wageRoomK)} в неделю. Он обойдётся в ${money(f.lead.feeK)} и ${money(f.lead.wageK)} в неделю.`,
        `Купить — ещё не значит поставить в состав: это отдельное голосование. Не купим сегодня — на матч (соперник — ${f.opponent}) выходим с теми, кто есть, а сделка сгорает.`,
        `В нашей четвёрке защитников его не видел никто. Всего с ним просмотрено лишь ${spellCount(f.lead.spells, f.spellSec)}.`,
      ],
      basis: `Второй звонок в клуб ${f.lead.from}, сегодня утром.`,
    }),
    /** No deal to do: a scout is coming on Saturday for the academy centre-back. */
    dayRecScout: (f): CardText => ({
      title: `${f.kid.name}: приедет скаут`,
      headline: `В субботу ${f.loan.from} смотрит, как играет ${f.kid.name}. Выйдет на поле — аренда стоит около ${money(f.loan.feeK)}; ${dot(`не выйдет — ${money(f.loan.unseenFeeK)}`)}`,
      lines: [
        'Зарплату они тоже возьмут на себя. Отпускать ли его — голосование в понедельник; увидят ли его — решает состав, который подаём в четверг.',
        'В субботу блокнот ведёте вы: отметьте по ходу матча до пяти моментов — к решению в понедельник они вернутся эпизодами.',
        `У нас ${money(f.cashK)} и запас по зарплатам ${money(f.wageRoomK)} в неделю. Подписать кого-то к этому матчу уже не успеть.`,
      ],
      basis: `Звонок главы селекции клуба ${f.loan.from}. Цифры — с его слов, письменного предложения нет.`,
    }),
    dayTac: (f): CardText => ({
      title: `${f.opponent}: играет на контратаках`,
      headline: `Мяч они отдают нам, а на центральной линии оставляют двоих: ${f.quick[0]} и ${f.quick[1]}. Потеряли — и начинается забег.`,
      lines: [
        `В матчах с командой, которая держит высокую линию: ${count(f.them.behindTried, 'передача', 'передачи', 'передач')} за спину за ${spellCount(f.them.spells, f.spellSec)}, ${gotFirst(f.them.behindReached)}.`,
        // Only a comparison that holds is worth a line on someone's desk.
        f.them.behindTried > f.tuesdayThem.behindTried
          ? `Это примерно ${rate(f.them.behindTried, f.them)} ${perSpell(f.spellSec)}. ${f.tuesdayOpponent} — около ${rate(f.tuesdayThem.behindTried, f.tuesdayThem)}.`
          : `Это примерно ${rate(f.them.behindTried, f.them)} ${perSpell(f.spellSec)} — не больше, чем пробовал ${f.tuesdayOpponent}. Разница в том, откуда они стартуют: пока мяч у нас, оба нападающих ждут на центральной линии, и каждая наша потеря — это забег.`,
        'Обороняются они низко и навесы выносят головой. Сзади у нас будет время с мячом — и свободное место за спиной, если мяч потеряем.',
        'Страховка сзади при атаке на тренировках — и четвёрка защитников держится глубже, пока мы атакуем. Низкая линия на весь матч даёт то же самое, но в атаке обходится дороже.',
      ],
      basis: basis(f.them, `, где ${f.opponent} играет с другим соперником`, f.spellSec),
    }),
    dayDev: (f): CardText => ({
      title: `${f.kid.name}`,
      headline: f.kid.played
        ? `Во вторник: верховая борьба — ${f.kid.headersWon} из ${f.kid.headersWon + f.kid.headersLost}, убежали за спину — ${f.kid.racesLost} из ${f.kid.racesFaced}.`
        : 'Во вторник не играл. Свежий — и по-прежнему самый быстрый наш защитник.',
      lines: [
        f.promise ? `Обещание правления пора выполнять. ${f.promise.terms} ${f.promise.voted}` : 'Правление ему ничего не обещало. Ставить его или нет — чисто футбольное решение.',
        `${f.opponent}: нападающие быстрее, чем были у соперника во вторник. В субботу скорость важнее игры головой.`,
      ],
      basis: f.kid.played ? `${capital(oneSpell(f.spellSec))} во вторник. Это было на поле, но это ${oneSpell(f.spellSec)}.` : 'После заседания ничего нового.',
    }),
    dayAna: (f): CardText => {
      const duels = (p: Duels) => `верховых единоборств — ${p.headersWon + p.headersLost}, выиграно ${p.headersWon}; ${behind(p.racesFaced, p.racesLost)}`;
      return {
        title: 'Ещё раз про вторник',
        // `incident.text` is a whole sentence from `incidents`.
        headline: f.incident
          ? `Пересмотрите ${f.incident.clock}: ${f.incident.text}`
          : `Вторник ничего ясного не показал. ${f.starter.name}: верховая борьба — ${f.starter.headersWon} из ${f.starter.headersWon + f.starter.headersLost}, убежали за спину — ${f.starter.racesLost} из ${f.starter.racesFaced}.`,
        lines: [
          `${f.starter.name} во вторник: ${duels(f.starter)}.`,
          `${f.tuesdayOpponent}: ${count(f.behindTried, 'передача', 'передачи', 'передач')} нам за спину, ${gotFirst(f.behindReached)}. Итог — ${score(f.result)}.`,
          f.captainAtClub ? `${f.captain} по-прежнему здесь. Вопрос в том, выпускать ли его, когда напротив — ${f.quick[0]}.` : `${f.captain} ушёл. Вопрос — кто с кем в паре.`,
        ],
        basis: `${capital(oneSpell(f.spellSec))} во вторник. Что он показывает — решайте сами.`,
      };
    },

    // ---- Monday, when the loan offer arrives
    monDev: (f): CardText => {
      // How the promise was made, in the words of the minutes.
      const made = f.promiseVote ? `Правление пообещало ему этот матч: ${tally(f.promiseVote.yes, f.promiseVote.no)}, инициатор — ${f.promiseVote.proposer}.` : '';
      const talk =
        f.promise === 'broken'
          ? {
              headline: `${f.kid} хочет уйти: «Вы сказали, что я сыграю. А я смотрел со скамейки».`,
              lines: [
                `Его позиция изменилась из-за обещания. ${made} А на матч (соперник — ${f.opponent}) его в старт не поставили.`,
                `«${f.loan.from} обещает, что я буду играть каждую неделю. Им я сейчас верю больше, чем этому клубу».`,
                'Если правление оставит его против воли, он останется и будет тренироваться, но о новом контракте, по его словам, говорить не станет.',
              ],
            }
          : f.promise === 'kept'
            ? {
                headline: `${f.kid} хочет остаться: «Вы сказали, что я сыграю, — и я сыграл».`,
                lines: [
                  `Его позиция — оттого, что обещание сдержали. ${made} Он вышел в старте, соперник — ${f.opponent}.`,
                  `Он знает, что ${f.loan.from} даст ему играть каждую неделю. Но считает, что ещё один выход в старте здесь стоит дороже.`,
                  'Если правление всё равно отправит его в аренду, он поедет — и захочет узнать, что сделал не так.',
                ],
              }
            : {
                headline: `${f.kid} ни на чём не настаивает: «Мне никто не сказал, на что рассчитывать».`,
                lines: [
                  'На этой неделе правление ему ничего не обещало, так что и спросить ему не с кого.',
                  f.playedSaturday ? `Он сыграл в субботу (соперник — ${f.opponent}) и счёл это хорошим знаком.` : `В субботу (соперник — ${f.opponent}) он не играл — и не ждал, что выйдет.`,
                  'Он хотел бы, чтобы ему кто-нибудь объяснил план — каким бы тот ни был.',
                ],
              };
      return { title: `${f.kid}: с его слов`, ...talk, basis: 'Разговор с глазу на глаз. Он просил, чтобы правление услышало это от вас.' };
    },
    monRec: (f): CardText => ({
      title: `Предложение: ${f.loan.from}`,
      headline: `Аренда до ${f.loan.until} за ${money(f.loanFeeK)}: ${f.kid} уезжает, зарплату платят они.`,
      lines: [
        // A whole sentence from the scenario.
        f.loan.pitch,
        f.playedSaturday
          ? 'Их скаут смотрел его в субботу. Это цена за игрока, которого они видели.'
          : `Их скаут приезжал в субботу, а он не играл. ${money(f.loanFeeK)} — столько они дадут за игрока, которого не видели; ${dot(`иначе было бы ${money(f.loan.feeK)}`)}`,
        f.notes.length ? `В вашем субботнем блокноте ${count(f.notes.length, 'момент', 'момента', 'моментов')} (${f.notes.join(', ')}). Они у телевизора.` : 'В субботу вы ничего не отметили.',
        `Если он уйдёт, на концовку сезона у нас ${centreBacks(f.centreBacksLeft)} и ${money(f.cashK + f.loanFeeK)} на счету.`,
      ],
      basis: 'Письменное предложение. Ответ им нужен сегодня.',
    }),
    monTac: (f): CardText => ({
      title: 'Без него',
      headline: f.centreBacksLeft <= 2 ? `Если он уйдёт, у нас ${centreBacks(f.centreBacksLeft)}. Одна травма — и играть некому.` : `Закрыть позицию сможем: останется ${centreBacks(f.centreBacksLeft)}.`,
      lines: [
        f.playedSaturday
          ? `В субботу: верховых единоборств — ${f.duels.headersWon + f.duels.headersLost}, выиграно ${f.duels.headersWon}; ${behindLine(f.duels.racesFaced, f.duels.racesLost)}.`
          : 'На этой неделе он за нас не сыграл ни минуты.',
        'Он самый быстрый защитник в клубе — против команды, которая играет на контратаках, это было важно.',
      ],
      basis: 'Заявка команды и то, что было в субботу.',
    }),
    monAna: (f): CardText => ({
      title: f.incident ? 'Его суббота' : 'Показать нечего',
      headline: f.incident ? `Посмотрите ${f.incident.clock}: ${f.incident.text}` : `Видео за эту неделю, где есть ${f.kid}, нет.`,
      lines: [f.incident ? 'Один момент — это один момент. Но другого взрослого материала за эту неделю нет.' : 'Что бы правление ни решило, оно решает, не видев его в игре.'],
      basis: f.incident ? 'Один субботний эпизод.' : 'На этой неделе — ни минуты на поле.',
    }),
  },
};
