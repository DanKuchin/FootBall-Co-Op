import type { Lang } from '@fc/shared';
import { en } from './en';
import { he } from './he';
import { ru } from './ru';

// One phrasebook per language. A room is played in one language, so a room
// holds one of these and every sentence it says comes out of it.

export type { CardText, Carried, Doing, Duels, GoalSource, Score } from './en';

/** The shape every language's phrasebook has: the English one's. */
export type Phrases = typeof en;

/**
 * Each language is written in its own file beside `en.ts`: the same entries,
 * its own helpers for money, plurals and agreement. They are the game said in
 * that language, not `en.ts` sentence by sentence (docs/translation-notes.md).
 */
export const PHRASES: Record<Lang, Phrases> = { en, he, ru };

export function phrasesFor(lang: Lang): Phrases {
  return PHRASES[lang] ?? en;
}

export { en };
