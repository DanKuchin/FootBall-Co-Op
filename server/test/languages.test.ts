import { describe, expect, it } from 'vitest';
import type { Lang } from '@fc/shared';
import { setup, testWorldIn } from './helpers';

// A whole week in Hebrew and in Russian: everything a player is shown or told
// must be in the room's language. This cannot judge whether it reads well. It
// can tell that nothing was left in English, and that the week still works.

const BOARD: Record<'he' | 'ru', string[]> = { he: ['דנה', 'יואב'], ru: ['Аня', 'Боря'] };
const OWN: Record<'he' | 'ru', RegExp> = { he: /[א-ת]/, ru: /[Ѐ-ӿ]/ };

/** Every string inside a value, with the path it was found at. */
function* strings(value: unknown, path = ''): Generator<[string, string]> {
  if (typeof value === 'string') yield [path, value];
  else if (Array.isArray(value)) for (const [i, v] of value.entries()) yield* strings(v, `${path}[${i}]`);
  else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) yield* strings(v, `${path}.${k}`);
}

function week(lang: 'he' | 'ru') {
  const world = testWorldIn(lang as Lang);
  const sc = world.sc;
  const { room, members, clock, pass } = setup(BOARD[lang], 0, world);
  const [a] = members;
  const seen = new Map<string, string>();
  const skip = new Set<string>(['TEST', ...members.flatMap((m) => [m.id, m.token])]);
  const note = (where: string, value: unknown) => {
    for (const [path, text] of strings(value)) if (!skip.has(text)) seen.set(text, `${where}${path}`);
  };
  const look = (where: string) => {
    for (const m of members) note(`${where} view`, room.view(clock.now, m.id));
    note(`${where} tv`, room.matchStatic());
  };
  room.setListener({
    roomChanged() {},
    frame() {},
    ping() {},
    dirty() {},
    matchChanged: (m) => note('tv', m),
    callout: (c) => c.text !== undefined && note('callout', c.text),
  });
  const tell = (msg: Parameters<typeof room.handle>[1]) => {
    try {
      room.handle(a!.id, msg, clock.now);
    } catch (e) {
      // A refusal is something a player reads too.
      note('refusal', (e as Error).message);
    }
  };

  look('lobby');
  tell({ type: 'open_meeting' });
  look('meeting');
  // Something the room refuses, to hear how it says no.
  tell({ type: 'propose', actionId: 'firm.sign' });
  pass('bid.accept');
  pass('firm.sign');
  pass('promise.make');
  look('after the votes');
  pass('meeting.close');
  clock.run(sc.lead.newsDelaySec * 1000 + 200);
  look('after the deadline');
  pass('meeting.close');
  tell({ type: 'kick_off' });
  clock.run(60_000);
  look('Tuesday live');
  for (const m of members) room.handle(m.id, { type: 'watch', mode: 'result' }, clock.now);
  clock.run(6000);
  expect(room.phase).toBe('review');
  look('Tuesday review');
  tell({ type: 'next_day' });
  for (const m of members) room.handle(m.id, { type: 'prefer', a: null, b: null, training: null }, clock.now);
  look('Thursday');
  pass('train:restDefence');
  pass('day.close');
  clock.run(300);
  for (const m of members) room.handle(m.id, { type: 'watch', mode: 'highlights' }, clock.now);
  tell({ type: 'kick_off' });
  clock.run(20_000);
  pass('line.drop');
  for (const m of members) room.handle(m.id, { type: 'watch', mode: 'result' }, clock.now);
  clock.run(6000);
  look('Saturday review');
  tell({ type: 'next_day' });
  look('Monday');
  pass('loan.accept');
  expect(room.phase).toBe('done');
  look('the week');
  return { seen, room, clock, members, sc };
}

describe.each(['he', 'ru'] as const)('a week played in %s', (lang) => {
  const played = week(lang);

  it('leaves nothing in English: no sentence, no name, no label', () => {
    const stray: string[] = [];
    for (const [text, where] of played.seen) {
      // Values that are data (ids, phases, kinds) are single lower-case tokens; anything with a
      // space or a capital letter in the Latin alphabet is something a player would read.
      if (!/[A-Za-z]{3,}/.test(text)) continue;
      // A ballot's id is the room code and two numbers.
      if (/^TEST-\d+-\d+$/.test(text)) continue;
      if (!/\s/.test(text) && !/^[A-Z]/.test(text)) continue;
      stray.push(`${where}: ${text}`);
    }
    expect(stray.slice(0, 25)).toEqual([]);
  });

  it('says the week in its own alphabet, with the names written its way', () => {
    const view = played.room.view(played.clock.now, played.members[0]!.id);
    expect(view.lang).toBe(lang);
    for (const line of [...view.week, view.review?.headline ?? view.standing.verdict!.headline, ...view.log.map((l) => l.text)]) expect(line).toMatch(OWN[lang]);
    expect(view.standing.verdict!.judges).toHaveLength(3);
    // The scenario's own strings were replaced, never its ids.
    expect(played.sc.club.name).toMatch(OWN[lang]);
    expect(played.sc.captainId).toMatch(/^[a-z-]+$/);
    expect(played.room.matchStatic().home.players.every((p) => OWN[lang].test(p.name))).toBe(true);
  });

  it('keeps every promise of structure the screens rely on', () => {
    const view = played.room.view(played.clock.now, played.members[0]!.id);
    // Sway chips keep their arrows; money is written the language's way.
    const texts = [...played.seen.keys()];
    expect(texts.some((t) => /[▲▼]/.test(t))).toBe(true);
    expect(texts.some((t) => (lang === 'ru' ? /£\d+(,\d+)? млн/ : /£\d+(\.\d+)? מיליון/).test(t))).toBe(true);
    expect(view.week.length).toBeGreaterThanOrEqual(6);
  });
});
