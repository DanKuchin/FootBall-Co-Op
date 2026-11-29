import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Room } from '../src/room';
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
    expect(view.promises[0]).toEqual(expected.promise);
    expect(view.decisions.map((d) => ({ label: d.label, passed: d.passed, yes: d.yes, no: d.no, proposer: d.proposer }))).toEqual(expected.decisions);
    expect(view.review!.headline).toBe(expected.headline);
    expect(view.review!.decided).toEqual(expected.decided);
    // The counts are the old build's; the sentence around them is this build's ("on his side", not "into his channel").
    expect(view.review!.happened).toEqual(expected.happened);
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
    expect(room.toSave().saveVersion).toBe(4);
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
