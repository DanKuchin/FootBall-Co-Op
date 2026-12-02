import { BOARDROOM, hearing, stationAt } from '@fc/shared';
import { describe, expect, it } from 'vitest';
import { planPath, standable, stepAlong, type Spot } from '../src/boardroom';
import { code, setup } from './helpers';

const B = BOARDROOM;

describe('walking round the boardroom', () => {
  it('knows which station a spot belongs to', () => {
    for (const id of ['tactics', 'tv', 'development', 'recruitment', 'analysis'] as const) expect(stationAt(B.stations[id].x, B.stations[id].y)).toBe(id);
    for (const [x, y] of B.chairs) expect(stationAt(x, y)).toBe('table');
    expect(stationAt(100, 98)).toBeNull(); // open floor between the stations
    // No two stations are within earshot of each other: each is its own conversation.
    const spots = (['tactics', 'tv', 'development', 'recruitment', 'analysis'] as const).map((id) => B.stations[id]);
    for (const a of spots) for (const b of spots) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(B.hear.none);
    for (const a of spots) for (const [x, y] of B.chairs) expect(Math.hypot(a.x - x, a.y - y)).toBeGreaterThan(B.hear.none);
  });

  it('never routes through the table, and never leaves anyone standing in it', () => {
    const inTable = (p: Spot) => p[0] > B.table.x0 && p[0] < B.table.x1 && p[1] > B.table.y0 && p[1] < B.table.y1;
    expect(inTable(standable(160, 132))).toBe(false);
    // Chair on the left to chair on the right: the straight line crosses the table.
    const from: Spot = [B.chairs[0]![0], B.chairs[0]![1]];
    const path = planPath(from, [B.chairs[1]![0], B.chairs[1]![1]]);
    expect(path.length).toBeGreaterThan(1);
    let pos = from;
    const walk = [...path];
    for (let i = 0; i < 400 && walk.length; i++) {
      pos = stepAlong(pos, walk, 2);
      expect(inTable(pos)).toBe(false);
    }
    expect(pos).toEqual(path.at(-1));
  });

  it('crosses the room in seconds', () => {
    const { room, members, clock } = setup(['Ana', 'Ben']);
    room.handle(members[0]!.id, { type: 'open_meeting' }, clock.now);
    const seen: Array<[string, number, number]> = [];
    room.setListener({ roomChanged() {}, ping() {}, callout() {}, dirty() {}, frame() {}, matchChanged() {}, where: (at) => seen.push(...at) });
    room.handle(members[0]!.id, { type: 'walk', x: B.stations.analysis.x, y: B.stations.analysis.y }, clock.now);
    clock.run(1000);
    expect(room.view(clock.now, members[1]!.id).members[0]!.at).not.toBe('analysis');
    clock.run(2500);
    const ana = room.view(clock.now, members[1]!.id).members[0]!;
    expect(ana).toMatchObject({ at: 'analysis', pos: [B.stations.analysis.x, B.stations.analysis.y] });
    expect(seen.filter(([id]) => id === members[0]!.id).length).toBeGreaterThan(10); // everyone watched her walk
    expect(code(() => room.handle(members[0]!.id, { type: 'walk', x: Number.NaN, y: 0 }, clock.now))).toBe('bad_request');
  });
});

describe('what you can do depends on where you stand', () => {
  function meeting() {
    const s = setup(['Ana', 'Ben']);
    s.room.handle(s.members[0]!.id, { type: 'claim_role', role: 'recruitment' }, s.clock.now);
    s.room.handle(s.members[0]!.id, { type: 'claim_role', role: 'development' }, s.clock.now);
    s.room.handle(s.members[0]!.id, { type: 'open_meeting' }, s.clock.now);
    return s;
  }

  it('lets a department show its reports to someone who walks over, and only then', () => {
    const { room, members, clock, go } = meeting();
    const [ana, ben] = members as [typeof members[0], typeof members[0]];
    const visiting = () => room.view(clock.now, ben!.id).visiting.map((c) => c.id);
    expect(visiting()).toEqual([]);
    go(ben!, 'recruitment'); // Ben stands at the recruitment desk, but Ana is not there
    expect(visiting()).toEqual([]);
    go(ana!, 'recruitment');
    expect(visiting()).toEqual(expect.arrayContaining(['rec-bid', 'rec-firm']));
    expect(visiting().every((id) => id.startsWith('rec-'))).toBe(true);
    // Ana sees nothing extra at her own desk, and Ben's own desk is still only his.
    expect(room.view(clock.now, ana!.id).visiting).toEqual([]);
    expect(room.view(clock.now, ben!.id).desk.every((c) => c.role === 'tactics' || c.role === 'analysis')).toBe(true);
    go(ana!, 'table');
    expect(visiting()).toEqual([]);
  });

  it('takes proposals at the table or the TV, and votes from anywhere', () => {
    const { room, members, clock, go } = meeting();
    const [ana, ben] = members as [typeof members[0], typeof members[0]];
    go(ana!, 'recruitment');
    go(ben!, 'analysis');
    expect(code(() => room.handle(ana!.id, { type: 'propose', actionId: 'promise.make' }, clock.now))).toBe('not_allowed');
    go(ana!, 'tv');
    room.handle(ana!.id, { type: 'propose', actionId: 'promise.make' }, clock.now);
    room.handle(ben!.id, { type: 'vote', ballotId: room.ballot!.id, choice: 'yes' }, clock.now); // from the analyst's desk
    expect(room.club.promise).toBe('made');
  });

  it('keeps desks private by distance, and opens the whole room for the bell and for a vote', () => {
    const { room, members, clock, go } = meeting();
    const [ana, ben] = members as [typeof members[0], typeof members[0]];
    const hears = () => {
      const v = room.view(clock.now, ana!.id);
      return hearing(v.voice.mode, v.members[0]!, v.members[1]!);
    };
    expect(hears()).toBe(1); // both at the table
    go(ana!, 'recruitment');
    go(ben!, 'analysis');
    expect(room.view(clock.now, ana!.id).voice.mode).toBe('near');
    expect(hears()).toBe(0);
    go(ben!, 'recruitment');
    expect(hears()).toBe(1);
    go(ben!, 'analysis');

    room.handle(ben!.id, { type: 'bell' }, clock.now);
    let voice = room.view(clock.now, ana!.id).voice;
    expect(voice).toMatchObject({ mode: 'all', bell: { byId: ben!.id, secondsLeft: B.bellSec } });
    expect(voice.why).toMatch(/Ben rang the bell/);
    expect(hears()).toBe(1);
    clock.run(B.bellSec * 1000 + 200);
    expect(room.view(clock.now, ana!.id).voice).toMatchObject({ mode: 'near', bell: null });

    go(ana!, 'table');
    room.handle(ana!.id, { type: 'propose', actionId: 'promise.make' }, clock.now);
    voice = room.view(clock.now, ben!.id).voice;
    expect(voice).toMatchObject({ mode: 'all' });
    expect(voice.why).toMatch(/vote is open/);
    room.handle(ben!.id, { type: 'vote', ballotId: room.ballot!.id, choice: 'no' }, clock.now);
    expect(room.view(clock.now, ben!.id).voice.mode).toBe('near');

    // Each browser says how its connection to the other is doing; the room shows the pair's state to everyone.
    const links = () => room.view(clock.now, ana!.id).voice.links.map((l) => l.state);
    expect(links()).toEqual([]); // nobody has joined voice
    room.handle(ana!.id, { type: 'mic', state: 'on' }, clock.now);
    room.handle(ben!.id, { type: 'mic', state: 'on' }, clock.now);
    expect(links()).toEqual(['connecting']);
    room.handle(ana!.id, { type: 'voice_link', to: ben!.id, state: 'direct' }, clock.now);
    expect(links()).toEqual(['connecting']); // only one side has said so
    room.handle(ben!.id, { type: 'voice_link', to: ana!.id, state: 'relay' }, clock.now);
    expect(links()).toEqual(['relay']);
    room.handle(ben!.id, { type: 'voice_link', to: ana!.id, state: 'failed' }, clock.now);
    expect(links()).toEqual(['failed']);
    expect(room.logText().filter((l) => /Voice could not connect Ben and Ana/.test(l))).toHaveLength(1);
    room.handle(ben!.id, { type: 'voice_link', to: ana!.id, state: 'direct' }, clock.now);
    expect(links()).toEqual(['direct']);
    expect(code(() => room.handle(ben!.id, { type: 'voice_link', to: 'nobody', state: 'direct' }, clock.now))).toBe('bad_request');
    room.handle(ana!.id, { type: 'mic', state: 'off' }, clock.now);
    expect(links()).toEqual([]);
    room.handle(ana!.id, { type: 'mic', state: 'on' }, clock.now);
    expect(links()).toEqual(['connecting']); // a fresh start, not the old report
    room.handle(ana!.id, { type: 'mic', state: 'off' }, clock.now);
    room.handle(ben!.id, { type: 'mic', state: 'off' }, clock.now);

    // A microphone is reported as the member says it is, and nothing else.
    room.handle(ben!.id, { type: 'mic', state: 'muted' }, clock.now);
    expect(room.view(clock.now, ana!.id).members[1]!.mic).toBe('muted');
    expect(code(() => room.handle(ben!.id, { type: 'mic', state: 'loud' as never }, clock.now))).toBe('bad_request');
  });

  it('counts whose evidence each member opened and how long they waited on others', () => {
    const { room, members, clock, go } = meeting();
    const [ana, ben] = members as [typeof members[0], typeof members[0]];
    room.handle(ana!.id, { type: 'look', evidenceId: 'rec-firm' }, clock.now);
    room.handle(ana!.id, { type: 'look', evidenceId: 'rec-firm' }, clock.now); // once is once
    room.handle(ben!.id, { type: 'look', evidenceId: 'rec-firm' }, clock.now); // not his, not shown to him: not counted
    room.handle(ana!.id, { type: 'share', evidenceId: 'rec-firm' }, clock.now);
    room.handle(ben!.id, { type: 'look', evidenceId: 'rec-firm' }, clock.now); // on the table now
    go(ana!, 'table');
    room.handle(ana!.id, { type: 'propose', actionId: 'promise.make' }, clock.now);
    clock.run(6000); // Ana has voted (she proposed) and waits for Ben
    room.handle(ben!.id, { type: 'vote', ballotId: room.ballot!.id, choice: 'yes' }, clock.now);
    const usage = room.view(clock.now, ana!.id).meta.usage;
    expect(usage[0]).toMatchObject({ name: 'Ana', lookedOwn: 1, lookedOthers: 0 });
    expect(usage[0]!.waitedSec).toBeGreaterThanOrEqual(5);
    expect(usage[1]).toMatchObject({ name: 'Ben', lookedOwn: 0, lookedOthers: 1, waitedSec: 0 });
  });

  it('moves on when everyone present says they are ready, without a vote, and never waits for a seat that has gone', () => {
    const { room, members, clock, pass } = meeting();
    const [ana, ben] = members as [typeof members[0], typeof members[0]];
    expect(room.view(clock.now, ana!.id).gate).toBeNull(); // nothing to move on from while the offer is open
    pass('meeting.close'); // calling the deadline is a real decision, and stays a vote
    expect(room.phase).toBe('aftermath');
    let view = room.view(clock.now, ana!.id);
    expect(view.gate).toEqual({ label: 'Go to the match', note: 'Any offer still open is left behind. The eleven is set from the decisions made so far.' });
    expect(view.proposals.some((p) => p.actionId === 'meeting.close')).toBe(false);
    room.handle(ana!.id, { type: 'ready', ready: true }, clock.now);
    view = room.view(clock.now, ben!.id);
    expect(view.members.map((m) => m.ready)).toEqual([true, false]);
    expect(room.phase).toBe('aftermath');
    // She can change her mind.
    room.handle(ana!.id, { type: 'ready', ready: false }, clock.now);
    expect(room.view(clock.now, ben!.id).members[0]!.ready).toBe(false);
    room.handle(ana!.id, { type: 'ready', ready: true }, clock.now);
    // Ben drops out: the one person left is everyone present.
    room.setConnected(ben!.id, false, clock.now);
    room.handle(ana!.id, { type: 'ready', ready: false }, clock.now);
    room.handle(ana!.id, { type: 'ready', ready: true }, clock.now);
    expect(room.phase).toBe('matchday');
    expect(room.logText().some((l) => /Everyone is ready: go to the match\./.test(l))).toBe(true);
    expect(room.ballot).toBeNull();
    expect(room.view(clock.now, ana!.id).members.every((m) => !m.ready)).toBe(true);
  });
});
