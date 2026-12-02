import { existsSync, readFileSync } from 'node:fs';
import type { Lang } from '@fc/shared';
import { elevenFrom, hostEleven } from '@fc/sim';
import type { RescueScenario } from '../scenario';

// The scenario's own words: clubs, players, people, and a few authored
// sentences. They are written once, in English, in the scenario file; a
// language that wants them in its own script supplies
// scenario/rescue/names.<lang>.json:
//
//   { "strings": { "Millfield": "…", "Hallam": "…", … } }
//
// Every display string in the scenario that matches a key exactly is replaced
// by its value. Ids are never touched: a save, a ballot or a clip refers to
// "hallam" in every language. scenario/rescue/names.template.json lists every
// string there is to translate (`npx tsx server/scripts/make-names-template.ts`
// rewrites it).

export type Names = Record<string, string>;

/** Keys whose values are ids, settings or colours: never text, and never replaced. */
const NOT_TEXT = new Set(['id', 'xi', 'centreBacks', 'kit', 'line', 'lineHeight', 'buildup', 'startingPossession', 'startingOwner']);
const isText = (key: string) => !NOT_TEXT.has(key) && !key.endsWith('Id');

/** A copy of `value` with every display string passed through `fn`. */
function mapStrings<T>(value: T, fn: (s: string) => string, key = ''): T {
  if (!isText(key)) return value;
  if (typeof value === 'string') return fn(value) as T;
  if (Array.isArray(value)) return value.map((v) => mapStrings(v, fn, key)) as T;
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, mapStrings(v, fn, k)])) as T;
  return value;
}

/** How a name is written in this language: its entry in the names file, or itself. */
export const renamer =
  (names: Names) =>
  (s: string): string =>
    Object.hasOwn(names, s) ? names[s]! : s;

/** The names file for a language, or nothing if there is none. English is the scenario as written. */
export function loadNames(lang: Lang): Names {
  if (lang === 'en') return {};
  const url = new URL(`../../../scenario/rescue/names.${lang}.json`, import.meta.url);
  if (!existsSync(url)) return {};
  const strings = (JSON.parse(readFileSync(url, 'utf8')) as { strings?: unknown }).strings;
  if (!strings || typeof strings !== 'object') throw new Error(`names.${lang}.json must look like { "strings": { "English": "…" } }`);
  return Object.fromEntries(Object.entries(strings).filter((e): e is [string, string] => typeof e[1] === 'string' && e[1] !== ''));
}

/**
 * The scenario with its display strings in another language. Only what is
 * shown changes: every id, number and setting is the same, so the football
 * and the saves are too. With no names for the language it is returned as it is.
 */
export function localizeScenario(sc: RescueScenario, lang: Lang, names: Names = loadNames(lang)): RescueScenario {
  if (!Object.keys(names).length) return sc;
  return mapStrings(structuredClone(sc), renamer(names));
}

/**
 * Every distinct display string a translator can replace: the scenario's own,
 * and the surnames the match engine gives the sides that only appear in clips.
 */
export function displayStrings(sc: RescueScenario): string[] {
  const seen = new Set<string>();
  mapStrings(sc, (s) => (seen.add(s), s));
  const typical = { number: 5, name: '', line: 'def' as const, y: 27, pace: 7, reaction: 2 };
  for (const team of [...sc.archive.opponents.map(elevenFrom), hostEleven('', '', typical)]) for (const p of team.players) if (p.name) seen.add(p.name);
  return [...seen];
}
