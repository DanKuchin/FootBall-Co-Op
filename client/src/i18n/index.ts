import { useSyncExternalStore } from 'react';
import { isLang, isRtl, type Lang } from '@fc/shared';
import { en } from './en';
import { he } from './he';
import { ru } from './ru';

export type { LobbyErrorKey, TrainingChoice } from './en';
export { rich } from './rich';

// Which language the screens are in, and the words for it.
//
// A room is played in one language, so inside a room it is the room's. Before
// that it is the visitor's own choice, remembered by this browser.

export type Dict = typeof en;

/**
 * Hebrew and Russian read the English text for now. Translators: write he.ts
 * and ru.ts beside en.ts (each `export const he: Dict = { ... }`) and put them
 * here in place of the two `en`s.
 */
export const DICTS: Record<Lang, Dict> = { en, he, ru };

const LANG_KEY = 'fc.lang';

function readOwn(): Lang {
  try {
    const stored = localStorage.getItem(LANG_KEY);
    if (isLang(stored)) return stored;
  } catch {
    // Storage unavailable: go by the browser's language.
  }
  const browser = (typeof navigator !== 'undefined' && navigator.language ? navigator.language : '').toLowerCase();
  return browser.startsWith('he') ? 'he' : browser.startsWith('ru') ? 'ru' : 'en';
}

let own: Lang = readOwn();
let roomLang: Lang | null = null;
const listeners = new Set<() => void>();

/** The language on screen right now: the room's when in one, else the visitor's own. */
export const currentLang = (): Lang => roomLang ?? own;

/** The words for the language on screen right now, for code that is not a React component. */
export const currentDict = (): Dict => DICTS[currentLang()];

/** The visitor's own choice, whatever room they may be in: what a room they create is played in. */
export const uiLang = (): Lang => own;

/** The page itself says which language it is in and which way it reads. */
function applyToPage(): void {
  if (typeof document === 'undefined') return;
  const lang = currentLang();
  document.documentElement.lang = lang;
  document.documentElement.dir = isRtl(lang) ? 'rtl' : 'ltr';
  document.title = DICTS[lang].app.documentTitle;
}

function changed(before: Lang): void {
  if (currentLang() === before) return;
  applyToPage();
  for (const fn of listeners) fn();
}

/** The visitor picks a language on the first screen. */
export function setUiLang(lang: Lang): void {
  const before = currentLang();
  own = lang;
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    // Storage unavailable: the choice lasts for this page only.
  }
  changed(before);
}

/** The connection says which room we are in (null: none). Its language wins while we are there. */
export function setRoomLang(lang: unknown): void {
  const before = currentLang();
  // A server from before languages says nothing, and speaks English.
  roomLang = lang === null ? null : isLang(lang) ? lang : 'en';
  changed(before);
}

const subscribe = (fn: () => void): (() => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

/** The words, the language and its direction, for a React component. */
export function useT(): { t: Dict; lang: Lang; rtl: boolean } {
  const lang = useSyncExternalStore(subscribe, currentLang);
  return { t: DICTS[lang], lang, rtl: isRtl(lang) };
}

/**
 * The visitor's own choice, for the language buttons on the first screen. It
 * can differ from `useT().lang` for a moment, while a room in another language
 * is on screen.
 */
export function useUiLang(): Lang {
  return useSyncExternalStore(subscribe, uiLang);
}

/**
 * Which key was pressed, as the Latin letter printed on it. With a Hebrew or
 * Russian layout switched on, the Y key types another letter; the shortcuts
 * (Y, N, M, W A S D) still go by the key.
 */
export function keyLetter(e: KeyboardEvent): string {
  if (/^[a-z]$/i.test(e.key)) return e.key.toLowerCase();
  return /^Key[A-Z]$/.test(e.code) ? e.code.slice(3).toLowerCase() : e.key.toLowerCase();
}

applyToPage();
