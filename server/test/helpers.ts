import { BOARDROOM, type ActionId, type Lang, type StationId } from '@fc/shared';
import { Room, RoomError, type RoomWorld } from '../src/room';
import type { Phrases } from '../src/text';
import type { Names } from '../src/text/names';
import { watchOnce, worldIn, type Watching } from '../src/world';

let watched: Watching | null = null;
/** What the staff watched, once for every test world: few staff runs, so tests start quickly. */
export function testWatching(): Watching {
  watched ??= watchOnce({ captainHigh: 4, captainDeep: 2, successor: 2, firm: 3, lead: 2, opponent: 2 });
  return watched;
}

let cached: RoomWorld | null = null;
/** A small world, in English. */
export function testWorld(): RoomWorld {
  cached ??= worldIn(testWatching(), 'en');
  return cached;
}

/** The same small world in another language, or with a phrasebook and names of the test's own. Nothing is watched again. */
export function testWorldIn(lang: Lang, t?: Phrases, names?: Names): RoomWorld {
  return worldIn(testWatching(), lang, t, names);
}

export function setup(names: string[], roll = 0, world: RoomWorld = testWorld()) {
  let now = 1_000_000;
  const room = new Room('TEST', world, now, roll);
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
  /** Propose and carry a vote with every member saying yes. */
  const pass = (actionId: ActionId) => {
    // Leaving the meeting and handing in the team sheet are not votes: everyone says they are ready.
    if (actionId === 'day.close' || (actionId === 'meeting.close' && room.phase === 'aftermath')) {
      for (const m of members) room.handle(m.id, { type: 'ready', ready: true }, clock.now);
      return '';
    }
    room.handle(members[0]!.id, { type: 'propose', actionId }, clock.now);
    const ballotId = room.ballot?.id;
    for (const m of members.slice(1)) {
      if (!room.ballot) break;
      room.handle(m.id, { type: 'vote', ballotId: ballotId!, choice: 'yes' }, clock.now);
    }
    return ballotId!;
  };
  /** Walk a member to a station and wait for them to get there. */
  const go = (member: { id: string }, station: StationId) => {
    const spot = station === 'table' ? { x: BOARDROOM.chairs[0]![0], y: BOARDROOM.chairs[0]![1] } : BOARDROOM.stations[station];
    room.handle(member.id, { type: 'walk', x: spot.x, y: spot.y }, clock.now);
    clock.run(5000);
  };
  return { room, members, clock, pass, go };
}

export const code = (fn: () => void) => {
  try {
    fn();
  } catch (e) {
    if (e instanceof RoomError) return e.code;
    throw e;
  }
  return 'ok';
};
