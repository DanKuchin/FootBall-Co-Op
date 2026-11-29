import { describe, expect, it } from 'vitest';
import { BALLOT_DURATION_MS } from '@fc/shared';
import { Room, RoomError } from '../src/room';
import { loadPassage } from '../src/scenario';

const def = loadPassage();

function setup(names: string[]) {
  let now = 1_000_000;
  const room = new Room('TEST', def, now);
  const members = names.map((n) => {
    const m = room.addMember(n);
    room.setConnected(m.id, true, now);
    return m;
  });
  const clock = {
    get now() {
      return now;
    },
    /** Advance wall-clock time in 50 ms steps, as the server loop does. */
    run(ms: number) {
      for (let t = 0; t < ms; t += 50) room.advance((now += 50));
    },
  };
  return { room, members, clock };
}

const code = (fn: () => void) => {
  try {
    fn();
  } catch (e) {
    if (e instanceof RoomError) return e.code;
    throw e;
  }
  return 'ok';
};

describe('room', () => {
  it('runs the clock only after kick-off', () => {
    const { room, members, clock } = setup(['Ana', 'Ben']);
    clock.run(1000);
    expect(room.match.tick).toBe(0);
    room.handle(members[0]!.id, { type: 'kick_off' }, clock.now);
    clock.run(2000);
    expect(room.match.tick).toBe(40);
    expect(room.frame().clockSec).toBe(def.startClockSec + 2);
  });

  it('applies an approved instruction exactly once, even if votes are retried', () => {
    const { room, members, clock } = setup(['Ana', 'Ben']);
    const [ana, ben] = members as [typeof members[0], typeof members[0]];
    room.handle(ana!.id, { type: 'kick_off' }, clock.now);
    clock.run(500);
    room.handle(ana!.id, { type: 'propose', actionId: 'line.drop' }, clock.now);
    const ballotId = room.ballot!.id;
    expect(room.match.teamLine.home).toBe('high');

    room.handle(ben!.id, { type: 'vote', ballotId, choice: 'yes' }, clock.now);
    expect(room.match.teamLine.home).toBe('deep');
    expect(room.match.appliedInstructionIds).toEqual([ballotId]);
    const snapshot = JSON.stringify(room.match);

    // The same vote again (double click, network retry) changes nothing.
    room.handle(ben!.id, { type: 'vote', ballotId, choice: 'yes' }, clock.now);
    room.handle(ana!.id, { type: 'vote', ballotId, choice: 'yes' }, clock.now);
    expect(JSON.stringify(room.match)).toBe(snapshot);
    expect(room.match.appliedInstructionIds).toEqual([ballotId]);
    expect(room.view(clock.now).instruction).toMatchObject({
      lineHeight: 'deep',
      decidedBy: { proposerName: 'Ana', yes: 2, no: 0 },
    });
    expect(room.logText().filter((l) => l.includes('Approved'))).toHaveLength(1);
  });

  it('keeps the current plan on a 2-2 split', () => {
    const { room, members, clock } = setup(['Ana', 'Ben', 'Cy', 'Di']);
    const ids = members.map((m) => m.id);
    room.handle(ids[0]!, { type: 'kick_off' }, clock.now);
    clock.run(500);
    room.handle(ids[0]!, { type: 'propose', actionId: 'line.drop' }, clock.now);
    const ballotId = room.ballot!.id;
    room.handle(ids[1]!, { type: 'vote', ballotId, choice: 'yes' }, clock.now);
    room.handle(ids[2]!, { type: 'vote', ballotId, choice: 'no' }, clock.now);
    expect(room.ballot).not.toBeNull();
    room.handle(ids[3]!, { type: 'vote', ballotId, choice: 'no' }, clock.now);
    expect(room.ballot).toBeNull();
    expect(room.lastBallot).toMatchObject({ status: 'failed', reason: 'cannot-pass' });
    expect(room.match.teamLine.home).toBe('high');
    expect(room.match.appliedInstructionIds).toEqual([]);
  });

  it('keeps the current plan when a vote expires', () => {
    const { room, members, clock } = setup(['Ana', 'Ben', 'Cy']);
    room.handle(members[0]!.id, { type: 'kick_off' }, clock.now);
    clock.run(500);
    room.handle(members[0]!.id, { type: 'propose', actionId: 'line.drop' }, clock.now);
    const ballotId = room.ballot!.id;
    clock.run(BALLOT_DURATION_MS + 100);
    expect(room.ballot).toBeNull();
    expect(room.lastBallot).toMatchObject({ status: 'failed', reason: 'expired' });
    expect(room.match.teamLine.home).toBe('high');
    // A late yes cannot revive it.
    expect(code(() => room.handle(members[1]!.id, { type: 'vote', ballotId, choice: 'yes' }, clock.now))).toBe('not_allowed');
    expect(room.match.teamLine.home).toBe('high');
  });

  it('fixes eligible voters when the ballot opens', () => {
    const { room, members, clock } = setup(['Ana', 'Ben', 'Cy']);
    const [ana, ben, cy] = members;
    room.handle(ana!.id, { type: 'kick_off' }, clock.now);
    clock.run(500);
    room.handle(ana!.id, { type: 'propose', actionId: 'line.drop' }, clock.now);
    const ballotId = room.ballot!.id;
    expect(room.ballot!.threshold).toBe(2);

    // A latecomer cannot vote, and a disconnect does not lower the bar.
    const late = room.addMember('Di');
    room.setConnected(late.id, true, clock.now);
    expect(code(() => room.handle(late.id, { type: 'vote', ballotId, choice: 'yes' }, clock.now))).toBe('not_allowed');
    room.setConnected(ben!.id, false, clock.now);
    room.setConnected(cy!.id, false, clock.now);
    clock.run(1000);
    expect(room.ballot).toMatchObject({ status: 'open', threshold: 2 });
    expect(room.match.teamLine.home).toBe('high');
  });

  it('refuses proposals that cannot be a real vote', () => {
    const solo = setup(['Ana']);
    solo.room.handle(solo.members[0]!.id, { type: 'kick_off' }, solo.clock.now);
    expect(code(() => solo.room.handle(solo.members[0]!.id, { type: 'propose', actionId: 'line.drop' }, solo.clock.now))).toBe('not_allowed');

    const { room, members, clock } = setup(['Ana', 'Ben']);
    // Not before kick-off.
    expect(code(() => room.handle(members[0]!.id, { type: 'propose', actionId: 'line.drop' }, clock.now))).toBe('not_allowed');
    room.handle(members[0]!.id, { type: 'kick_off' }, clock.now);
    // Already the plan.
    expect(code(() => room.handle(members[0]!.id, { type: 'propose', actionId: 'line.push' }, clock.now))).toBe('not_allowed');
    // Unknown action ids, including prototype keys.
    expect(code(() => room.handle(members[0]!.id, { type: 'propose', actionId: 'toString' as never }, clock.now))).toBe('bad_request');
    room.handle(members[0]!.id, { type: 'propose', actionId: 'line.drop' }, clock.now);
    // One vote at a time.
    expect(code(() => room.handle(members[1]!.id, { type: 'propose', actionId: 'line.drop' }, clock.now))).toBe('not_allowed');
  });

  it('relays pitch pings with the sender\'s seat, clamped and rate limited', () => {
    const { room, members, clock } = setup(['Ana', 'Ben']);
    const pings: unknown[] = [];
    room.setListener({ roomChanged() {}, frame() {}, callout() {}, ping: (p) => pings.push(p) });
    room.handle(members[1]!.id, { type: 'ping', x: 40.26, y: 500 }, clock.now);
    room.handle(members[1]!.id, { type: 'ping', x: 41, y: 20 }, clock.now); // same instant: dropped
    clock.run(1000);
    room.handle(members[1]!.id, { type: 'ping', x: -9, y: 20 }, clock.now);
    expect(pings).toEqual([
      { memberId: members[1]!.id, seat: 1, x: 40.3, y: 68 },
      { memberId: members[1]!.id, seat: 1, x: 0, y: 20 },
    ]);
    expect(code(() => room.handle(members[0]!.id, { type: 'ping', x: Number.NaN, y: 1 }, clock.now))).toBe('bad_request');
    expect(code(() => room.handle(members[0]!.id, { type: 'ping', x: '4' as never, y: 1 }, clock.now))).toBe('bad_request');
  });

  it('announces goals and missed shots over the pitch', () => {
    const { room, members, clock } = setup(['Ana', 'Ben']);
    const callouts: Array<{ kind: string; run: number }> = [];
    room.setListener({ roomChanged() {}, frame() {}, ping() {}, callout: (c) => callouts.push(c) });
    room.handle(members[0]!.id, { type: 'kick_off' }, clock.now);
    clock.run(def.durationSec * 1000 + 1000);
    expect(room.match.phase).toBe('finished');
    const goals = room.match.score.home + room.match.score.away - def.score.home - def.score.away;
    expect(callouts.filter((c) => c.kind === 'goal')).toHaveLength(goals);
    expect(callouts.some((c) => c.kind === 'save' || c.kind === 'wide')).toBe(true);
    expect(callouts.every((c) => c.run === 1)).toBe(true);
  });

  it('keeps the match running while a member is away and caps the room at four', () => {
    const { room, members, clock } = setup(['Ana', 'Ben', 'Cy', 'Di']);
    room.handle(members[0]!.id, { type: 'kick_off' }, clock.now);
    room.setConnected(members[1]!.id, false, clock.now);
    clock.run(3000);
    expect(room.match.tick).toBe(60);
    expect(room.authenticate(members[1]!.id, members[1]!.token).name).toBe('Ben');
    expect(code(() => room.authenticate(members[1]!.id, 'wrong-token'))).toBe('bad_identity');
    expect(code(() => room.addMember('Eve'))).toBe('room_full');
  });
});
