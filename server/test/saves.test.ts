import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Room } from '../src/room';
import { ENGINE_VERSION } from '@fc/sim';
import { IncompatibleSave, SAVE_VERSION, migrateSave } from '../src/saves';
import { testWorld } from './helpers';

// Saves written by the frozen "week-one" build (save format 2). Every later
// version of the game has to keep opening them.
const fixture = (name: string) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8'));

describe('saves from older builds', () => {
  it('opens a finished week-one save with the same eleven, promise, votes and results', () => {
    const raw = fixture('week-one-final.save.json');
    const expected = fixture('week-one-final.expected.json');
    expect(raw.saveVersion).toBe(2);
    const room = Room.fromSave(raw, testWorld(), 1);
    const you = room.members[0]!;
    const view = room.view(1, you.id);
    expect(view.phase).toBe('review');
    expect(view.fixture).toBe(2);
    expect(view.lineup.map((x) => x.name)).toEqual(expected.lineup);
    // The promise is the one the old build recorded; only the sentence that states it is this build's.
    expect(view.promises[0]).toEqual({ ...expected.promise, terms: 'Reyes was promised a start against Northgate.' });
    expect(view.decisions.map((d) => ({ label: d.label, passed: d.passed, yes: d.yes, no: d.no, proposer: d.proposer }))).toEqual(expected.decisions);
    expect(view.review!.headline).toBe(expected.headline);
    // The same three things the old build said the board decided (expected.decided), in this build's shorter words.
    expect(expected.decided).toHaveLength(3);
    expect(view.review!.decided).toEqual(['Start Reyes instead of Brennan (2–0, Ana).', 'Train rest defence (2–0, Ana).', 'Promise to Reyes: kept.']);
    // The counts are the old build's (Hallam contested no header, Reyes won his one, nothing went in behind either); they are now a table, not sentences.
    expect(expected.happened[1]).toMatch(/Reyes contested 1 header and won 1; no ball went in behind/);
    expect(view.review!.backs).toEqual([
      { name: 'Hallam', headers: '0 of 0', behind: '0 of 0', duels: '0 / 0' },
      { name: 'Reyes', headers: '1 of 1', behind: '0 of 0', duels: '0 / 0' },
    ]);
    // Nobody scored and nobody changed shape, so there is nothing to tell; and an old match has no corners or fouls to list.
    expect(view.review!.happened).toEqual([]);
    expect(view.review!.numbers.find((n) => n.label === 'Shots')).toEqual({ label: 'Shots', ours: '0', theirs: '4' });
    expect(view.review!.numbers.some((n) => n.label === 'Corners')).toBe(false);
    expect(view.finance.cashK).toBe(expected.cashK);
    expect(view.lastResult).toBe(expected.tuesday);
    expect(room.authenticate(you.id, you.token).name).toBe('Ana');
    // It is now a current save, and the week can go on to Monday.
    expect(room.toSave().saveVersion).toBe(SAVE_VERSION);
    room.setConnected(you.id, true, 1);
    room.handle(you.id, { type: 'next_day' }, 2);
    expect(room.phase).toBe('monday');
    expect(room.view(2, you.id).desk.concat(room.view(2, room.members[1]!.id).desk).find((c) => c.id === 'mon-dev')!.headline).toMatch(/wants to stay/);
  });

  it('opens a week-one save from the middle of Thursday and carries on', () => {
    const room = Room.fromSave(fixture('week-one-thursday.save.json'), testWorld(), 1);
    const view = room.view(1, room.members[0]!.id);
    expect(view.phase).toBe('clubday');
    expect(view.lineup.map((x) => x.name)).toEqual(['Pryce', 'Adeyemi', 'Hallam', 'Reyes', 'Soto']);
    expect(view.training).toBe('Train rest defence');
    expect(view.promises[0]!.status).toBe('due');
    expect(view.preferences).toMatchObject({ mine: null, lodgedIds: [] });
    // Nobody had chosen how to build up in that version: both sides did as they saw fit, and still do.
    expect(room.match.teamBuildup).toEqual({ home: 'mixed', away: 'mixed' });
    expect(room.toSave().saveVersion).toBe(SAVE_VERSION);
  });

  it('keeps an old match\'s numbers but will not pretend to replay it under a different engine', () => {
    const room = Room.fromSave(fixture('week-one-final.save.json'), testWorld(), 1);
    const you = room.members[0]!;
    const review = room.view(1, you.id).review!;
    expect(review.numbers.length).toBeGreaterThan(3);
    expect(review.incidents.length).toBeGreaterThan(0);
    const why = (() => {
      try {
        room.handle(you.id, { type: 'play_clip', clipId: review.incidents[0]!.clipId }, 2);
      } catch (e) {
        return (e as Error).message;
      }
      return '';
    })();
    expect(why).toMatch(/older version of the match engine/);
  });

  it('refuses saves it cannot bring forward, with a reason a player can read', () => {
    const v1 = { ...fixture('week-one-final.save.json'), saveVersion: 1 };
    expect(() => migrateSave(v1)).toThrow(IncompatibleSave);
    expect(() => migrateSave(v1)).toThrow(/early version of the game \(save format 1\)/);
    expect(() => migrateSave({ ...v1, saveVersion: 99 })).toThrow(/newer version of the game/);
    expect(() => migrateSave({})).toThrow(/damaged/);
    const otherScenario = { ...fixture('week-one-final.save.json'), scenarioVersion: 1 };
    expect(() => Room.fromSave(otherScenario, testWorld(), 1)).toThrow(/different scenario \(captain-decision v1\)/);
  });
});

describe('the Thursday demo', () => {
  const template = JSON.parse(readFileSync(new URL('../../scenario/demos/thursday.v1.save.json', import.meta.url), 'utf8'));

  it('is a week saved straight after Tuesday, on the current engine, with nobody in the chairs', () => {
    expect(template.members).toEqual([]);
    expect(template.phase).toBe('review');
    // If this fails the engine has changed and the demo's match can no longer be replayed: run `npm run demo:make`.
    expect(template.records[0].engine).toBe(ENGINE_VERSION);
    expect(typeof template.records[0].seed).toBe('number');
    // It carries its own length, so its clips play on a server set up for shorter (or longer) spells.
    expect(template.records[0].spellSec).toBe(600);
    // The second half, from the kick-off: ten minutes of football for forty-five on the clock.
    expect(template.records[0].clockRate).toBe(4.5);
    expect(template.records[0].startClockSec).toBe(45 * 60);
  });

  it('gives a new board the clip, the fitness report, the promise and something for recruitment', () => {
    let now = 5_000_000;
    const room = Room.fromTemplate(template, 'DEMO', testWorld(), now);
    const run = (ms: number) => {
      for (let t = 0; t < ms; t += 50) room.advance((now += 50));
    };
    const [sam, jo] = ['Sam', 'Jo'].map((n) => {
      const m = room.addMember(n);
      room.setConnected(m.id, true, now);
      return m;
    }) as [ReturnType<Room['addMember']>, ReturnType<Room['addMember']>];
    // Two people, two departments each, without anyone having to choose.
    expect([sam.roles.length, jo.roles.length]).toEqual([2, 2]);
    let view = room.view(now, sam.id);
    expect(view.review!.headline).toBe('Millfield 2–2 Castleton Athletic');
    // The review tells how each goal came, one line a goal, and gives the centre-backs as counts.
    const goals = view.review!.happened.filter((l) => /^\d\d:\d\d \w+ \((MIL|CAS)\) · /.test(l));
    expect(goals).toHaveLength(2);
    // Ours came from a set piece; theirs names the duel that went against us just before it, and the plan we were on.
    expect(goals.find((l) => l.includes('(MIL)'))).toMatch(/ · from a free kick · we were playing short$/);
    expect(goals.find((l) => l.includes('(CAS)'))).toMatch(/ · Hallam lost a header to \w+ · we were playing short$/);
    expect(view.review!.backs.map((b) => b.name)).toEqual(['Hallam', 'Brennan']);
    expect(view.review!.backs.every((b) => /^\d+ of \d+$/.test(b.headers) && /^\d+ of \d+$/.test(b.behind) && /^\d+ \/ \d+$/.test(b.duels))).toBe(true);
    // A draw: one point on the 31 they started with.
    expect(view.standing.table.find((r) => r.us)).toMatchObject({ pts: 32 });
    expect(view.review!.incidents.some((i) => /got in behind on Brennan's side/.test(i.text))).toBe(true);
    expect(view.decisions.map((d) => `${d.label}: ${d.passed}`)).toEqual(expect.arrayContaining(['Promise Reyes a start: true']));

    room.handle(sam.id, { type: 'next_day' }, now);
    view = room.view(now, sam.id);
    expect(view.phase).toBe('clubday');
    const clip = view.replays.find((r) => /got in behind on Brennan's side/.test(r.text))!;
    expect(clip).toBeTruthy();
    expect(view.physio.join(' ')).toMatch(/Hallam \(34\): \d+% off his pace\..*Slow legs show when a man has to turn and chase\./);
    expect(view.physio.at(-1)).toMatch(/Only a recovery week gives pace back/);
    expect(view.promises[0]).toMatchObject({ status: 'due' });
    const all = [...view.desk, ...room.view(now, jo.id).desk];
    expect(all.find((c) => c.id === 'day-rec')!.headline).toMatch(/Fenwick Town watch Reyes on Saturday\. If he plays, a loan is worth about £150k; if not, £60k\./);

    // The clip plays, from the TV, exactly as it was on Tuesday.
    const walk = (m: { id: string }, x: number, y: number) => {
      room.handle(m.id, { type: 'walk', x, y }, now);
      run(4000);
    };
    walk(jo, 160, 66);
    room.handle(jo.id, { type: 'play_clip', clipId: clip.clipId }, now);
    expect(room.view(now, sam.id).tv!.title).toMatch(/Brennan's side/);
    run(16_000);

    // And the week goes on: a team, a training focus, Saturday.
    for (const m of [sam, jo]) room.handle(m.id, { type: 'prefer', a: null, b: null, training: null }, now);
    walk(jo, 140, 158);
    const pass = (actionId: Parameters<Room['handle']>[1] extends infer M ? (M extends { type: 'propose'; actionId: infer A } ? A : never) : never) => {
      room.handle(jo.id, { type: 'propose', actionId }, now);
      room.handle(sam.id, { type: 'vote', ballotId: room.ballot!.id, choice: 'yes' }, now);
    };
    pass('select:reyes:brennan');
    pass('train:recovery');
    for (const m of [sam, jo]) room.handle(m.id, { type: 'ready', ready: true }, now);
    run(200);
    expect(room.phase).toBe('matchday');
    expect(room.view(now, sam.id).lineup.map((x) => x.name)).toEqual(['Pryce', 'Adeyemi', 'Hallam', 'Reyes', 'Soto']);
    const informed = (() => {
      room.handle(sam.id, { type: 'kick_off' }, now);
      run(testWorld().sc.fixtureTwo.passage.durationSec * 1000 + 300);
      return room.view(now, sam.id).review!.informed;
    })();
    expect(informed.join(' ')).toMatch(/On the TV: \d\d:\d\d: \w+ got in behind on Brennan's side\./);
  });
});

