import { MAX_MEMBERS } from '@fc/shared';
import type { Dict } from './index';

// Every word the screens say on their own, in Russian. Not a translation of
// en.ts sentence by sentence: the same game, said the way it is said in
// Russian (see docs/translation-notes.md). The board is addressed as «вы».
//
// Names (of members, players and clubs) arrive as they are and stay in the
// nominative: a sentence is turned round rather than a name declined.

/** The Russian plural form for a count: 1 голос, 2 голоса, 5 голосов, 21 голос. */
const plural = (n: number, one: string, few: string, many: string): string => {
  const hundred = Math.abs(n) % 100;
  const ten = hundred % 10;
  if (hundred > 10 && hundred < 20) return many;
  if (ten === 1) return one;
  if (ten >= 2 && ten <= 4) return few;
  return many;
};

/** «Аня», «Аня и Боря», «Аня, Боря и Вика». */
const and = (names: string[]): string => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} и ${names[names.length - 1]}`);

export const ru: Dict = {
  /** The first screen, before any room. */
  app: {
    documentTitle: 'Футбольный кооп — Правление',
    eyebrow: 'Кооперативный футбольный менеджер',
    title: 'Правление',
    intro: 'Создайте комнату, отправьте ссылку друзьям и руководите клубом голосованием. Матч смотрите вместе, до четырёх человек, по телевизору в зале правления.',
    language: 'Язык',
    nameLabel: 'Ваше имя',
    namePlaceholder: 'например, Саша',
    createRoom: 'Создать комнату',
    connecting: 'Подключаемся…',
    startThursday: 'Или начните с четверга: выберите состав на субботу (10 минут)',
    orJoin: 'или зайдите к другу',
    codePlaceholder: 'КОД',
    codeLabel: 'Код комнаты',
    joinRoom: 'Войти в комнату',
    joinRoomCode: (code) => `Войти в комнату ${code}`,
    joining: 'Входим…',
    createInstead: 'Лучше создать другую комнату',
    returning: (code) => `Возвращаемся в комнату ${code}…`,
    supersededTitle: 'Открыто в другой вкладке',
    supersededBody: 'Ваше место в этой комнате перешло в более новую вкладку или окно. У каждого члена правления одно место.',
    useThisTab: 'Играть в этой вкладке',
  },

  /** Why the first screen could not get into a room, by code. */
  errors: {
    unreachable: 'Не удалось связаться с сервером комнат.',
    room_not_found: 'Этой комнаты больше нет.',
    room_full: `В этой комнате уже ${MAX_MEMBERS} ${plural(MAX_MEMBERS, 'член правления', 'члена правления', 'членов правления')}.`,
    bad_identity: 'Этот браузер в той комнате не числится.',
    bad_name: 'Введите имя.',
    demo_unavailable: 'Этого демо на сервере нет.',
    server_full: 'Сервер переполнен. Попробуйте позже.',
  },

  connection: {
    notSent: 'Нет связи. Ваше действие не отправлено.',
  },

  /** The top bar of a room, and the last page of the week. */
  room: {
    brand: 'Правление',
    roomLabel: 'Комната',
    copyInvite: 'Скопировать ссылку',
    inviteCopied: 'Ссылка скопирована',
    invitePrompt: 'Скопируйте ссылку-приглашение',
    copyReport: 'Скопировать отчёт о тесте',
    reportCopied: 'Отчёт скопирован',
    copyReportTitle: 'Что сыграли, подключился ли голос, кто ждал и кто что прочёл: текстом, чтобы отправить тому, кто чинит игру',
    reportSelect: 'Выделите всё это и скопируйте:',
    close: 'Закрыть',
    connected: 'На связи',
    reconnecting: 'Переподключаемся…',
    leave: 'Выйти',
    phase: {
      lobby: 'Перед заседанием',
      meeting: 'Заседание правления',
      aftermath: 'Заседание правления',
      matchdayTuesday: 'Вторник: день матча',
      matchdaySaturday: 'Суббота: день матча',
      review: 'После матча',
      clubday: 'Четверг: состав',
      monday: 'Понедельник: предложение',
      done: 'Итоги недели',
    },
    verdict: 'Вердикт',
    week: 'Итоги недели',
    results: (results) => results.join(' · '),
    savedAs: (code) => `Сохранено: комната ${code}.`,
    savedTitle: (scenario, scenarioVersion, saveVersion, engine) =>
      `${scenario}, версия ${scenarioVersion} · формат сохранения ${saveVersion} · движок ${engine}`,
  },

  /** The departments, as short names. */
  roles: {
    recruitment: 'Селекция',
    tactics: 'Тактика',
    development: 'Развитие игроков',
    analysis: 'Аналитика',
  },

  /** The places in the boardroom, as written on their name plates. */
  stations: {
    tactics: 'Тактическая доска',
    tv: 'Телевизор',
    development: 'Доска академии',
    recruitment: 'Стол селекции',
    analysis: 'Стол аналитика',
    table: 'Стол заседаний',
  },

  /** In the room, before the meeting opens. */
  lobby: {
    secretary: 'От секретаря клуба',
    takeDepartment: 'Возьмите отдел',
    yours: 'За вами',
    free: 'Свободно',
    giveUp: 'Освободить',
    take: {
      recruitment: 'Взять селекцию',
      tactics: 'Взять тактику',
      development: 'Взять развитие игроков',
      analysis: 'Взять аналитику',
    },
    ready: 'Готовы?',
    needTwo: 'Для голосования нужны двое: отправьте ссылку-приглашение.',
    startsClock: 'Часы пойдут сразу.',
    openMeeting: 'Открыть заседание',
  },

  /** The list of chairs. */
  seats: {
    title: 'Правление',
    you: '(вы)',
    away: 'не в сети',
    noDepartment: 'без отдела',
    departments: (names) => names.join(' + '),
    where: {
      table: 'за столом',
      tv: 'у телевизора',
      recruitment: 'у стола селекции',
      tactics: 'у тактической доски',
      development: 'у доски академии',
      analysis: 'у стола аналитика',
      walking: 'на ходу',
    },
    emptySeat: 'пустое кресло',
    noVote: 'без голоса',
    voted: { yes: 'за', no: 'против', pending: '…' },
  },

  /** What the board answers to: supporters, bank and league table. */
  standing: {
    title: 'С вас спросят',
    supporters: 'Болельщики: {mood}',
    trustLabel: (trust) => `Доверие болельщиков: ${trust} из 100`,
    saidUp: (text) => `▲ «${text}»`,
    saidDown: (text) => `▼ «${text}»`,
    bank: 'Банк: {state}',
    bankOk: (cash, target) => `${cash} из ${target} ✓`,
    bankShort: (cash, target, short) => `${cash} из ${target} · не хватает ${short}`,
    table: 'Таблица: {place}',
    place: (position, points) => `${position}-е место · ${points} ${plural(points, 'очко', 'очка', 'очков')}`,
  },

  /** A formal vote: the bar where everyone is looking, and the paper record. */
  ballot: {
    voteTag: 'Голосуем {seconds}',
    seconds: (n) => `${n} с`,
    someone: 'Кто-то',
    member: 'Член правления',
    yesNeeded: (yes, threshold) => `${yes} из ${threshold} ${plural(threshold, 'нужного голоса', 'нужных голосов', 'нужных голосов')} «за»`,
    pip: {
      yes: (name) => `${name}: за`,
      no: (name) => `${name}: против`,
      pending: (name) => `${name}: голоса пока нет`,
    },
    need: (yes, threshold) => `${yes}/${threshold} за`,
    voteYesLabel: 'Голосовать за',
    voteNoLabel: 'Голосовать против',
    yesButton: '{key} За',
    noButton: '{key} Против',
    // The physical Y and N keys, whatever the layout: the Latin letters are what is printed on them.
    yesKey: 'Y',
    noKey: 'N',
    openedBefore: 'Открыто до вашего прихода',
    youVoted: { yes: 'Ваш голос: за', no: 'Ваш голос: против' },
    reconnecting: 'Переподключаемся…',
    formalVote: 'Официальное голосование',
    lastVote: 'Прошлое голосование',
    mark: { yes: 'За', no: 'Против', pending: '…' },
    proposer: 'инициатор',
    needs: (threshold, eligible) => `Нужно ${threshold} из ${eligible}. Переголосовать нельзя.`,
    approved: (yes, no) => `Принято ${yes}–${no}.`,
    approvedTooLate: (yes, no) => `Принято ${yes}–${no}, но предложение уже не действовало. Ничего не изменилось.`,
    ranOut: (yes, no) => `Время вышло при счёте ${yes}–${no}. Ничего не изменилось.`,
    notApproved: (yes, no) => `Не принято, ${yes}–${no}. Ничего не изменилось.`,
    stamp: { approved: 'Принято', tooLate: 'Поздно', expired: 'Время вышло', rejected: 'Отклонено' },
  },

  minutes: {
    title: (count) => `Протокол (${count})`,
  },

  /** A staff report card. */
  report: {
    sharedBy: (name) => `делится ${name}`,
    numbers: (count) => `Цифры (${count})`,
  },

  lineup: {
    /** The captain's mark after his name. */
    captain: 'К',
  },

  /** The head of a promise card, by how the promise stands. */
  promise: {
    due: 'Обещание за вами',
    kept: 'Обещание сдержано',
    broken: 'Обещание нарушено',
  },

  /** Between matches: the room you walk around, and the panel for where you stand. */
  boardroom: {
    someone: 'Кто-то',
    youAre: {
      table: 'Вы за столом.',
      tv: 'Вы у телевизора.',
      recruitment: 'Вы у стола селекции.',
      tactics: 'Вы у тактической доски.',
      development: 'Вы у доски академии.',
      analysis: 'Вы у стола аналитика.',
      walking: 'Вы идёте.',
    },
    clipOnTv: (name) => `${name} показывает эпизод по телевизору.`,
    walkToTv: 'Подойти к телевизору',
    voteFromHere: 'Голосовать можно отсюда.',
    walkTo: {
      tactics: 'Подойти к тактической доске',
      tv: 'Подойти к телевизору',
      development: 'Подойти к доске академии',
      recruitment: 'Подойти к столу селекции',
      analysis: 'Подойти к столу аналитика',
      table: 'Подойти к столу заседаний',
    },
    marks: {
      yourReports: (n) => `${plural(n, 'ваш', 'ваши', 'ваши')} ${n} ${plural(n, 'отчёт', 'отчёта', 'отчётов')}`,
      yours: 'за вами',
      clipOn: 'идёт эпизод',
      reports: (n) => `${n} ${plural(n, 'отчёт', 'отчёта', 'отчётов')}`,
    },
    clock: {
      meeting: { title: 'Перед дедлайном', to: 'до дедлайна' },
      aftermath: { title: 'После дедлайна', to: 'до начала матча' },
      clubday: { title: 'Четверг', to: 'до подачи состава' },
      monday: { title: 'Понедельник', to: 'предложение ждёт ответа' },
    },

    // The meeting table.
    mondayIntro: 'Отдать в аренду или оставить?',
    dayIntro: (opponent) => `Выберите центральных защитников и тренировку. Соперник — ${opponent}.`,
    whatAbout: 'О чём речь?',
    funds: 'На трансферы {amount}',
    wages: 'Зарплаты {bill} / {budget}',
    training: 'Тренировка: {focus}',
    trainingNone: 'без акцента',
    physio: 'Врач команды',
    nothingOnTable: 'На столе пока пусто.',
    putToVote: 'Вынести на голосование',
    defenceTonight: 'Оборона на вечер',
    defenceFor: (opponent) => `Оборона, соперник — ${opponent}`,
    defenceSaturday: 'Оборона на субботу',

    // The TV.
    clip: 'Эпизод',
    shownBy: (name) => `показывает ${name}`,
    tuning: 'Настраиваем телевизор…',
    everyoneWatches: 'Смотрят все, кто стоит здесь.',
    putClipOn: 'Включить эпизод',
    noClips: 'Эпизодов пока нет.',
    clipMoment: (clock, text) => `${clock} ${text}`,

    // A department's desk.
    onTable: 'На столе',
    putOnTable: 'Выложить на стол',
    clipAtTv: 'Эпизод — у телевизора.',
    deskYours: 'за вами',
    deskNobody: 'свободно',
    showingYou: (name) => `${name} показывает вам эти отчёты.`,
    notYours: (name) => `Отдел ведёт ${name}. Читать можно, когда ${name} здесь, рядом с вами.`,
    nobodyRuns: 'Этот отдел никто не ведёт.',
    nothingNew: 'Ничего нового.',
    more: (count) => `Ещё (${count})`,

    // Standing nowhere in particular.
    onYourFeet: 'На ходу',
    clickPlate: 'Нажмите на табличку, чтобы подойти.',

    // The gate before a stage moves on.
    readyUndo: 'Готово ✓ (отменить)',
    ready: (label) => `Готово: ${label.toLowerCase()}`,
    movesOn: 'Идём дальше, когда все готовы.',
    waitingFor: (names) => `Ждём: ${and(names)}.`,
    waitingYou: 'вы',
  },

  /** Thursday's private form: each member's own view, lodged before anyone talks. */
  ownView: {
    title: 'Сначала ваше мнение',
    lodged: 'Записано: {view}.',
    noPreference: 'без предпочтений',
    both: (pair, training) => `${pair}; ${training}`,
    pairNone: 'пара: без предпочтений',
    pairUnknown: 'одна из пар',
    onTraining: {
      '': 'тренировка: без предпочтений',
      none: 'тренировка: без акцента',
      recovery: 'тренировка: восстановление',
      restDefence: 'тренировка: страховка сзади при атаке',
      buildup: 'тренировка: выход из обороны',
    },
    change: 'Изменить',
    privateNote: 'Тайно. Никого не обязывает.',
    centreBacks: 'Центральные защитники',
    training: 'Тренировка',
    noPreferenceOption: 'Без предпочтений',
    lodge: 'Записать мнение',
    deadline: (seconds, names) =>
      `Голосование — через ${seconds} ${plural(seconds, 'секунду', 'секунды', 'секунд')} или как только ответят все. Ждём: ${and(names)}.`,
  },

  /** What the squad can work on, as offered on Thursday's form. */
  training: {
    '': 'Без предпочтений',
    none: 'Без акцента',
    recovery: 'Восстановление',
    restDefence: 'Страховка сзади при атаке',
    buildup: 'Выход из обороны',
  },

  /** Voice between the board members. */
  voice: {
    title: 'Голосовая связь',
    join: 'Войти в голосовой чат',
    asking: 'Ждём доступа к микрофону…',
    denied: 'Браузер не дал доступ к микрофону. Разрешите его для этого сайта и попробуйте ещё раз.',
    unavailable: 'В этом браузере голос здесь не заработает: нужны защищённая страница и микрофон.',
    micOn: 'Микрофон вкл.',
    muted: 'Микрофон выкл.',
    micOnTitle: 'Микрофон включён',
    mutedTitle: 'Микрофон выключен',
    meterTitle: 'Загорается, когда микрофон вас слышит',
    leave: 'Выйти из чата',
    unblock: 'Браузер придерживает звук: нажмите, чтобы слышать остальных',
    // The physical M key: the Latin letter is what is printed on it.
    mutedHint: 'Микрофон выключен. Нажмите M, чтобы говорить.',
    nobodyJoined: 'В голосовом чате пока только вы.',
    heardBy: (names) => (names.length === 1 ? `Вас слышит ${names[0]}.` : `Вас слышат ${and(names)}.`),
    nobodyNear: 'Рядом никого: вас никто не слышит.',
    unknownName: '?',
    link: {
      direct: 'на связи',
      relay: 'на связи через ретранслятор',
      connecting: 'соединяемся…',
      failed: 'нет соединения',
    },
    failedWithRelay:
      'Ваш браузер и браузер собеседника не могут связаться даже через ретранслятор. Проверьте, не блокирует ли звонки сеть у кого-то из вас; сама игра при этом работает.',
    failedNoRelay:
      'Напрямую ваши сети не соединяются, а запасного ретранслятора (ТУРН-сервера) на этом сервере нет. Игра работает; пока созвонитесь по телефону и сообщите тому, кто держит сервер.',
    ringBell: 'Позвонить в колокольчик',
    bellRinging: (secondsLeft) => `Колокольчик · ${secondsLeft} с`,
  },

  /** How to take a match: everyone picks, most picks wins. */
  watch: {
    question: 'Как смотрим матч? Решает большинство.',
    modes: {
      full: { name: 'Смотреть', time: 'около 4½ мин', tip: 'Смотреть: около 4½ мин' },
      highlights: { name: 'Обзор', time: 'около 2½ мин', tip: 'Обзор: около 2½ мин' },
      result: { name: 'Только результат', time: 'несколько секунд', tip: 'Только результат: несколько секунд' },
    },
    picks: (names) => names.join(', '),
    nobody: '—',
  },

  /** Matchday: the TV and the panel beside it. */
  match: {
    us: 'мы',
    score: (home, away) => `${home}–${away}`,
    scoreline: (home, homeGoals, awayGoals, away) => `${home} ${homeGoals}–${awayGoals} ${away}`,
    tuning: 'Настраиваем телевизор…',
    // What is about to be played.
    halfTime: 'Перерыв · впереди второй тайм',
    toFullTime: (clock) => `${clock} · до финального свистка`,
    shortSpell: (clock) => `${clock} · короткий отрезок`,
    attack: '{team} атакует слева направо.',
    theyPress: 'Соперник прессингует.',
    theySitDeep: 'Соперник сидит низко и ждёт контратак.',
    playerNote: '{name}: {note}',
    trained: (focus) => `Тренировка: ${focus}.`,
    kickOff: 'Начать матч',
    clipTag: (title) => `Эпизод · ${title}`,
    live: 'В эфире',
    standby: 'Скоро эфир',
    ended: 'Матч окончен',
    skipping: '▶▶',
    skippingTitle: 'У обоих ворот ничего не происходит, поэтому матч показывают ускоренно',
    // What the marks on the pitch mean.
    keyBackLine: 'наша линия обороны',
    keyOnBall: 'с мячом',
    keyCaptain: 'капитан',
    keyPoint: 'нажмите на поле, чтобы показать точку',
    currentPlan: 'действующий план',
    propose: (label) => `Предложить: ${label}`,
    decidedBy: (yes, no, clock, proposer) => `${yes}–${no} на отметке ${clock}, ${proposer}.`,
    reacted: (count, of) =>
      `${count} из ${of} ${plural(of, 'игрока', 'игроков', 'игроков')} ${plural(count, 'перестроился', 'перестроились', 'перестроились')}`,
    needTwo: 'Для голосования нужны двое.',
    notebook: 'Блокнот',
    noteMoment: (left) => `Отметить момент (осталось ${left})`,
    hasNotebook: (name) => `Блокнот ведёт ${name}.`,
    nobodyNotebook: 'Блокнот никто не ведёт.',
    noted: (clocks) => `Отмечено: ${clocks.join(', ')}`,
    moments: 'Моменты',
    ourDefence: 'Наша оборона',
    votesSoFar: (count) => `Голосования (${count})`,
    decision: {
      yes: (yes, no, proposer) => `принято ${yes}–${no}, ${proposer}`,
      no: (yes, no, proposer) => `не принято ${yes}–${no}, ${proposer}`,
      tooLate: (yes, no, proposer) => `поздно ${yes}–${no}, ${proposer}`,
    },
  },

  /** After a match. */
  review: {
    youDecided: 'Вы решили',
    whatHappened: 'Что произошло',
    headers: 'Верховая борьба',
    headersTitle: 'Выиграно верховых единоборств из тех, в которые он вступал',
    beatenBehind: 'Убежали за спину',
    beatenBehindTitle: 'Сколько раз нападающий успел первым, из передач за спину на его стороне',
    stoppedPassed: 'Остановил / прошли',
    stoppedPassedTitle: 'Соперники, шедшие на него с мячом: остановил / прошли',
    beforeYouTalked: 'До обсуждения',
    whatYouHadSeen: 'Что вы уже видели',
    watchAgain: 'Пересмотреть',
    moment: (clock, text) => `${clock} ${text}`,
    matchNumbers: 'Цифры матча',
    onToThursday: 'Дальше — четверг',
    onToMonday: 'Дальше — понедельник',
    replay: 'Сыграть заново',
  },
};
