import { describe, expect, it } from 'vitest';
import { code, setup, testWorld } from './helpers';

const sc = testWorld().sc;

/** Get a board of `names` to kick-off on Tuesday, having changed nothing. */
function toMatchday(names: string[]) {
  const t = setup(names);
  const { room, members, clock, pass } = t;
  room.handle(members[0]!.id, { type: 'open_meeting' }, clock.now);
  pass('meeting.close');
  clock.run(sc.lead.newsDelaySec * 1000 + 200);
  pass('meeting.close');
  expect(room.phase).toBe('matchday');
  return t;
}

/** Kick off and count the real seconds until the review. */
function playOut(t: ReturnType<typeof setup>): number {
  const { room, members, clock } = t;
  room.handle(members[0]!.id, { type: 'kick_off' }, clock.now);
  const start = clock.now;
  while (room.phase === 'matchday' && clock.now - start < 900_000) clock.run(250);
  expect(room.phase).toBe('review');
  return (clock.now - start) / 1000;
}

describe('how to take the match', () => {
  it('starts on the whole match, and only matchday offers the choice', () => {
    const { room, members, clock } = setup(['Ana', 'Ben']);
    expect(room.view(clock.now, members[0]!.id).watch).toEqual({ mode: 'full', mine: 'full', picks: { full: ['Ana', 'Ben'], highlights: [], result: [] } });
    expect(code(() => room.handle(members[0]!.id, { type: 'watch', mode: 'result' }, clock.now))).toBe('not_allowed');
  });

  it('shows the match the way most of those present picked, and a tie goes to the fuller way', () => {
    const { room, members, clock } = toMatchday(['Ana', 'Ben', 'Cy']);
    const [ana, ben, cy] = members;
    room.handle(ana!.id, { type: 'watch', mode: 'result' }, clock.now);
    // One of three: still the whole match.
    expect(room.view(clock.now, ben!.id).watch).toMatchObject({ mode: 'full', mine: 'full', picks: { full: ['Ben', 'Cy'], result: ['Ana'] } });
    room.handle(ben!.id, { type: 'watch', mode: 'highlights' }, clock.now);
    // One each: the fullest of the tied ways.
    expect(room.view(clock.now, ben!.id).watch.mode).toBe('full');
    room.handle(cy!.id, { type: 'watch', mode: 'highlights' }, clock.now);
    expect(room.view(clock.now, ana!.id).watch).toMatchObject({ mode: 'highlights', mine: 'result' });
    expect(room.logText().some((l) => /The board is taking this match as highlights\./.test(l))).toBe(true);
    // Someone who has dropped out does not count.
    room.setConnected(cy!.id, false, clock.now);
    expect(room.view(clock.now, ana!.id).watch.mode).toBe('highlights');
    room.handle(ben!.id, { type: 'watch', mode: 'result' }, clock.now);
    expect(room.view(clock.now, ana!.id).watch.mode).toBe('result');
    expect(code(() => room.handle(ana!.id, { type: 'watch', mode: 'slow' as never }, clock.now))).toBe('bad_request');
  });

  it('plays the same match whichever way it is taken, in very different amounts of time', () => {
    const times: Record<string, number> = {};
    const scores: string[] = [];
    for (const mode of ['full', 'highlights', 'result'] as const) {
      const t = toMatchday(['Ana', 'Ben']);
      for (const m of t.members) t.room.handle(m.id, { type: 'watch', mode }, t.clock.now);
      times[mode] = playOut(t);
      scores.push(t.room.view(t.clock.now, t.members[0]!.id).review!.headline);
    }
    // Nobody voted during any of them, so it is the same football each time.
    expect(new Set(scores).size).toBe(1);
    expect(times.result).toBeLessThan(6);
    expect(times.highlights).toBeLessThan(times.full! * 0.75);
    expect(times.full).toBeGreaterThan(150);
    expect(times.full).toBeLessThan(330);
    console.log(`real seconds: whole match ${times.full}, highlights ${times.highlights}, result ${times.result}`);
  });

  it('can be changed while the match is on', () => {
    const t = toMatchday(['Ana', 'Ben']);
    const { room, members, clock } = t;
    room.handle(members[0]!.id, { type: 'kick_off' }, clock.now);
    clock.run(20_000);
    expect(room.phase).toBe('matchday');
    for (const m of members) room.handle(m.id, { type: 'watch', mode: 'result' }, clock.now);
    clock.run(5000);
    expect(room.phase).toBe('review');
  });
});
