import { LANGS, type Lang } from '@fc/shared';
import { buildEvidence } from './evidence';
import { computeInsights, tellInsights, type WatchPlan, type Watched } from './insights';
import type { RoomWorld } from './room';
import { loadScenario, type RescueScenario } from './scenario';
import { phrasesFor, type Phrases } from './text';
import { loadNames, localizeScenario, renamer, type Names } from './text/names';

/** The scenario as written and what the staff counted when they watched: the same in every language. */
export interface Watching {
  sc: RescueScenario;
  seen: Watched;
}

/** Load the scenario and have the staff watch their matches. Takes a few seconds at full size; do it once. */
export function watchOnce(plan?: WatchPlan): Watching {
  const sc = loadScenario();
  return { sc, seen: computeInsights(sc, plan) };
}

/**
 * The world a room in one language lives in: the scenario with that language's names, and the staff's
 * reports written from its phrasebook. Nothing is watched again, so this is quick.
 */
export function worldIn(base: Watching, lang: Lang, t: Phrases = phrasesFor(lang), names: Names = loadNames(lang)): RoomWorld {
  const sc = localizeScenario(base.sc, lang, names);
  const insights = tellInsights(base.seen, sc, t, renamer(names));
  return { sc, insights, evidence: buildEvidence(sc, insights, t), lang, t };
}

/** One world per language a room can be played in. The staff watch once for all of them. */
export function buildWorlds(plan?: WatchPlan): Record<Lang, RoomWorld> {
  const base = watchOnce(plan);
  return Object.fromEntries(LANGS.map((lang) => [lang, worldIn(base, lang)])) as Record<Lang, RoomWorld>;
}

/** The English world on its own. */
export function buildWorld(plan?: WatchPlan): RoomWorld {
  return worldIn(watchOnce(plan), 'en');
}
