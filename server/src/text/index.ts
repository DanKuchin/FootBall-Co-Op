import type { Lang } from '@fc/shared';
import { en } from './en';

// One phrasebook per language. A room is played in one language, so a room
// holds one of these and every sentence it says comes out of it.

export type { CardText, Carried, Doing, Duels, GoalSource, Score } from './en';

/** The shape every language's phrasebook has: the English one's. */
export type Phrases = typeof en;

/**
 * Hebrew and Russian are English for now. A translator writes `he.ts` and
 * `ru.ts` beside `en.ts` (`export const he: Phrases = { … }`, same entries,
 * its own helpers for money, plurals and so on) and replaces the two aliases here.
 */
export const PHRASES: Record<Lang, Phrases> = { en, he: en, ru: en };

export function phrasesFor(lang: Lang): Phrases {
  return PHRASES[lang] ?? en;
}

export { en };
