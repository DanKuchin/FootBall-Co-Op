// Writes scenario/rescue/names.template.json: every name and authored sentence
// in the scenario that a player can see, each mapped to itself.
//
//   npx tsx server/scripts/make-names-template.ts
//
// To put the scenario's names into a language, copy the template to
// scenario/rescue/names.<lang>.json (names.he.json, names.ru.json) and replace
// each right-hand side. A string left as it is, or left out, stays as written.
// Ids are not in the list and never change. A test says so when the scenario
// has changed and the template needs writing again.
import { writeFileSync } from 'node:fs';
import { loadScenario } from '../src/scenario';
import { displayStrings } from '../src/text/names';

const strings = displayStrings(loadScenario());
const file = new URL('../../scenario/rescue/names.template.json', import.meta.url);
const about =
  'Copy this file to names.<lang>.json (names.he.json, names.ru.json) and replace each right-hand side with how that language writes it. ' +
  'The left-hand sides must stay exactly as they are: they are how the game finds the string. ' +
  'They are club names and their three-letter short names, players, people, and a few sentences written for this scenario; the last eleven surnames are the ones given to sides that only appear in clips.';
writeFileSync(file, JSON.stringify({ about, strings: Object.fromEntries(strings.map((s) => [s, s])) }, null, 2) + '\n');
console.log(`${strings.length} strings written to scenario/rescue/names.template.json`);
