import { readFileSync } from 'node:fs';
import { validatePassage, type PassageDef } from '@fc/sim';

/** Load versioned scenario content from the repository's scenario/ folder. */
export function loadPassage(file = 'line-height-test.v1.json'): PassageDef {
  const url = new URL(`../../scenario/passages/${file}`, import.meta.url);
  const def = JSON.parse(readFileSync(url, 'utf8')) as PassageDef;
  validatePassage(def);
  return def;
}
