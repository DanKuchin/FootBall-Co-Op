// Writes scenario/demos/thursday.v1.save.json: a room saved straight after
// Tuesday's match, for the Thursday demo. The last board kept the captain,
// promised the academy centre-back a start, and played through the press.
//
// The seed is searched for, not chosen by hand: the demo needs a Tuesday in
// which a ball went in behind on Brennan's side, because that is the clip the
// new board is asked to walk over and look at.
//
//   npm run demo:make
//
// A save holds the minutes, the reports and the captions as they were written,
// so a week saved in English reads in English. Give a language to save the
// same week in it, as scenario/demos/thursday.v1.<lang>.save.json:
//
//   npm run demo:make -- he
//
// The football is the same in every language (same seed, same votes); only
// the stored text differs. The English file is only written when no language
// (or "en") is given.
import { writeFileSync } from 'node:fs';
import { LANGS, isLang, type ActionId, type Lang } from '@fc/shared';
import { ENGINE_VERSION } from '@fc/sim';
import { Room, type RoomWorld } from '../src/room';
import { buildWorlds } from '../src/world';

const arg = process.argv[2];
if (arg !== undefined && !isLang(arg)) throw new Error(`"${arg}" is not a language this game is played in (${LANGS.join(', ')})`);
const lang: Lang = arg ?? 'en';

const worlds = buildWorlds();

function play(world: RoomWorld, seed: number) {
  const sc = world.sc;
  // Same staff reports as any room; only Tuesday's match is played from another seed.
  const here = { ...world, sc: { ...sc, passage: { ...sc.passage, seed } } };
  let now = 1_000_000;
  const room = new Room('DEMO', here, now, 0.99);
  const members = ['Chair', 'Deputy'].map((n) => {
    const m = room.addMember(n);
    room.setConnected(m.id, true, now);
    return m;
  });
  const run = (ms: number) => {
    for (let t = 0; t < ms; t += 50) room.advance((now += 50));
  };
  const pass = (actionId: ActionId) => {
    room.handle(members[0]!.id, { type: 'propose', actionId }, now);
    room.handle(members[1]!.id, { type: 'vote', ballotId: room.ballot!.id, choice: 'yes' }, now);
  };
  room.handle(members[0]!.id, { type: 'open_meeting' }, now);
  // The sale is proposed and refused, so the minutes show the last board disagreed about the captain.
  room.handle(members[0]!.id, { type: 'propose', actionId: 'bid.accept' }, now);
  room.handle(members[1]!.id, { type: 'vote', ballotId: room.ballot!.id, choice: 'no' }, now);
  pass('promise.make');
  pass('meeting.close');
  run(sc.lead.newsDelaySec * 1000 + 200);
  for (const m of members) room.handle(m.id, { type: 'ready', ready: true }, now);
  room.handle(members[0]!.id, { type: 'kick_off' }, now);
  run(sc.passage.durationSec * 1000 + 200);
  const review = room.view(now, members[0]!.id).review!;
  return { room, review };
}

/** The first seed whose Tuesday is worth arguing about. Looked for in English: the match is the same in every language. */
function findSeed(): { seed: number; tries: number } {
  const partner = worlds.en.sc.squad.find((p) => p.id === worlds.en.sc.partnerId)!.name;
  for (let i = 0; i < 80; i++) {
    const seed = 31337011 + i * 7919;
    const { review } = play(worlds.en, seed);
    const side = review.incidents.find((x) => new RegExp(`got in behind on ${partner}'s side`).test(x.text));
    const [us, them] = review.headline.match(/(\d+)–(\d+)/)!.slice(1).map(Number) as [number, number];
    // Both sides scored after the hour, it finished level or by one, and the clip exists.
    if (!side || Math.abs(us - them) > 1 || us < 2 || them < 2) continue;
    return { seed, tries: i + 1 };
  }
  throw new Error("no Tuesday with a ball in behind on the partner's side was found");
}

const { seed, tries } = findSeed();
const { room, review } = play(worlds[lang], seed);
const save = room.toSave();
if (save.records[0]!.engine !== ENGINE_VERSION) throw new Error('engine mismatch');
save.members = [];
save.usage = {};
const name = lang === 'en' ? 'thursday.v1.save.json' : `thursday.v1.${lang}.save.json`;
writeFileSync(new URL(`../../scenario/demos/${name}`, import.meta.url), JSON.stringify(save, null, 1) + '\n');
console.log(`${name}: seed ${seed} (try ${tries}), engine ${ENGINE_VERSION}: ${review.headline}`);
for (const line of review.incidents) console.log(`  ${line.clock} ${line.text}`);
for (const line of review.happened) console.log(`  ${line}`);
