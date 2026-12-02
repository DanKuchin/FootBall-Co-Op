import type { Buildup, Lang, LineHeight } from '@fc/shared';
import { connection } from '../connection';

// The few words the pitch itself says: banners over the play, the advertising
// boards, which way each side attacks. Everything else on the pitch (names,
// captions, the supporters' bedsheet) arrives from the server already in the
// room's language.

export interface PitchWords {
  goal: string;
  shot: Record<'save' | 'parry' | 'post' | 'blocked' | 'wide', string>;
  instructionSent: string;
  line: Record<LineHeight, string>;
  buildup: Record<Buildup, string>;
  boards: { boardroom: string; coop: string; est: string; matchday: string; upThe: (shortName: string) => string };
  attack: (shortName: string) => string;
  aria: string;
}

export const PITCH_WORDS: Record<Lang, PitchWords> = {
  en: {
    goal: 'GOAL!',
    shot: { save: 'SAVED', parry: 'PUSHED AWAY', post: 'OFF THE POST', blocked: 'BLOCKED', wide: 'OFF TARGET' },
    instructionSent: 'INSTRUCTION SENT TO THE PLAYERS',
    line: { high: 'Pushed up, pressing', mid: 'Medium block', deep: 'In a block' },
    buildup: { short: 'Playing through the press', long: 'Going over the press', mixed: 'Short or long as they see fit' },
    boards: { boardroom: 'THE BOARDROOM', coop: 'CO-OP', est: 'EST 1899', matchday: 'MATCHDAY', upThe: (s) => `UP THE ${s}` },
    attack: (s) => `${s} ATTACK`,
    aria: 'Live match pitch. Click to point at a spot for the other board members.',
  },
  ru: {
    goal: 'ГОЛ!',
    shot: { save: 'ВРАТАРЬ ВЗЯЛ', parry: 'ОТБИЛ', post: 'ШТАНГА', blocked: 'ЗАБЛОКИРОВАН', wide: 'МИМО' },
    instructionSent: 'УСТАНОВКА ПЕРЕДАНА ИГРОКАМ',
    line: { high: 'Высоко и в прессинг', mid: 'Средний блок', deep: 'Низкий блок' },
    buildup: { short: 'Выходим через прессинг', long: 'Длинной за прессинг', mixed: 'Коротко или длинной, по ситуации' },
    boards: { boardroom: 'ПРАВЛЕНИЕ', coop: 'КООП', est: 'ОСН. 1899', matchday: 'ДЕНЬ МАТЧА', upThe: (s) => `ВПЕРЁД, ${s}` },
    attack: (s) => `${s} АТАКУЕТ`,
    aria: 'Поле, прямой эфир. Нажмите, чтобы показать точку остальным членам правления.',
  },
  he: {
    goal: 'גול!',
    shot: { save: 'השוער עצר', parry: 'נהדף', post: 'בקורה', blocked: 'נחסם', wide: 'החוצה' },
    instructionSent: 'ההוראה עברה לשחקנים',
    line: { high: 'קו גבוה ולחץ', mid: 'בלוק בינוני', deep: 'הגנה נמוכה' },
    buildup: { short: 'יוצאים במסירות דרך הלחץ', long: 'כדור ארוך מעל הלחץ', mixed: 'קצר או ארוך, לפי המצב' },
    boards: { boardroom: 'חדר הישיבות', coop: 'קו-אופ', est: 'נוסד 1899', matchday: 'יום משחק', upThe: (s) => `יאללה ${s}` },
    attack: (s) => `${s} תוקפת`,
    aria: 'המגרש, שידור חי. לחצו כדי להראות נקודה לשאר חברי ההנהלה.',
  },
};

/** The words for the room this browser is in (English until it is in one). */
export function pitchWords(): PitchWords {
  return PITCH_WORDS[connection.getState().room?.lang ?? 'en'] ?? PITCH_WORDS.en;
}
