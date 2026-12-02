// Writes scenario/demos/thursday.v1.save.json: a room saved straight after
// Tuesday's match, for the Thursday demo. The last board kept the captain,
// promised the academy centre-back a start, and played through the press.
//
// The seed is searched for, not chosen by hand: the demo needs a Tuesday in
// which a ball went in behind on Brennan's side, because that is the clip the
// new board is asked to walk over and look at.
//
//   npm run demo:make
import { writeFileSync } from 'node:fs';
import { ENGINE_VERSION } from '@fc/sim';
import { Room } from '../src/room';
import { buildWorld } from '../src/world';

const world = buildWorld();
const sc = world.sc;
const partner = sc.squad.find((p) => p.id === sc.partnerId)!.name;

function play(seed: number) {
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
  const pass = (actionId: Parameters<Room['handle']>[1] & { type: 'propose' } extends infer P ? (P extends { actionId: infer A } ? A : never) : never) => {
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

for (let i = 0; i < 80; i++) {
  const seed = 31337011 + i * 7919;
  const { room, review } = play(seed);
  const side = review.incidents.find((x) => new RegExp(`got in behind on ${partner}'s side`).test(x.text));
  const [us, them] = review.headline.match(/(\d+)–(\d+)/)!.slice(1).map(Number) as [number, number];
  // A Tuesday worth arguing about: both sides scored after the hour, it finished level or by one, and the clip exists.
  if (!side || Math.abs(us - them) > 1 || us < 2 || them < 2) continue;
  const save = room.toSave();
  if (save.records[0]!.engine !== ENGINE_VERSION) throw new Error('engine mismatch');
  save.members = [];
  save.usage = {};
  const file = new URL('../../scenario/demos/thursday.v1.save.json', import.meta.url);
  writeFileSync(file, JSON.stringify(save, null, 1) + '\n');
  console.log(`seed ${seed} (try ${i + 1}), engine ${ENGINE_VERSION}: ${review.headline}`);
  console.log(`the clip: ${side.clock} ${side.text}`);
  for (const line of review.happened) console.log(`  ${line}`);
  process.exit(0);
}
throw new Error('no Tuesday with a ball in behind on the partner\'s side was found');
