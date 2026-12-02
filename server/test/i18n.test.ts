import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { BOARDROOM, LANGS, type ClientMessage, type RoomView, type ServerMessage, type StationId } from '@fc/shared';
import { createApp } from '../src/app';
import { blocker, newClub } from '../src/club';
import { Room, RoomError, langOfSave, type RoomWorld } from '../src/room';
import { loadScenario } from '../src/scenario';
import { banner, standingView } from '../src/standing';
import { SaveStore } from '../src/store';
import { PHRASES, en, phrasesFor, type Phrases } from '../src/text';
import { displayStrings, localizeScenario } from '../src/text/names';
import { buildWorlds } from '../src/world';
import { setup, testWatching, testWorld, testWorldIn } from './helpers';

// A room is played in one language. These tests play whole weeks with a
// phrasebook that says what the English one says but wraps every entry in
// «…», and with every name in the scenario wrapped in ⟦…⟧. Whatever a player
// could then read that has letters outside both kinds of bracket was written
// by the code itself, in English, and no translator will ever see it.

type Msg = ClientMessage | { type: string; [key: string]: unknown };

/** A phrasebook that says what `en` says with every entry wrapped in «…», and notes which entries were asked for. */
function markedPhrases(used: Set<string>): Phrases {
  const mark = (v: unknown): unknown =>
    typeof v === 'string' ? `«${v}»` : Array.isArray(v) ? v.map(mark) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, mark(x)])) : v;
  const wrap = (value: unknown, path: string): unknown => {
    if (typeof value === 'function') {
      return (...args: unknown[]) => {
        used.add(path);
        return mark((value as (...a: unknown[]) => unknown)(...args));
      };
    }
    if (typeof value === 'string' || Array.isArray(value)) {
      used.add(path);
      return mark(value);
    }
    return new Proxy(value as object, { get: (target, key) => wrap(Reflect.get(target, key), path ? `${path}.${String(key)}` : String(key)) });
  };
  return wrap(en, '') as Phrases;
}

/** Every entry of a phrasebook, by its path: "log.joined", "standing.said.sold", … */
function entries(value: unknown, path = ''): string[] {
  if (typeof value === 'function' || typeof value === 'string' || Array.isArray(value)) return [path];
  return Object.entries(value as object).flatMap(([k, v]) => entries(v, path ? `${path}.${k}` : k));
}

/** What is left of a text once everything a phrasebook said and every name has been taken out. */
function leftOver(text: string): string {
  let s = text;
  for (let before = ''; before !== s; ) {
    before = s;
    s = s.replace(/«[^«»]*»/g, '');
  }
  return s.replace(/⟦[^⟦⟧]*⟧/g, '');
}
const hasLetters = (s: string) => /\p{L}/u.test(s);

/**
 * Strings that are not text: ids, enums, colours. Everything else a view holds is checked.
 * Matched against a path such as "deals[].status" or "ballot.votes.<member id>".
 */
const DATA = [
  /(^|\.)(code|phase|id|holderId|actionId|role|status|clipId|sharedById|byId|mode|lang|kind|stamp|choice|proposerId|ballotId|lineHeight|buildup|next|at|mic|scenario|passageId|line|team|state|a|b)$/,
  /(^|\.)(roles|eligible|lodgedIds|pair)\[\]$/,
  /(^|\.)(ballot|lastBallot)\.(reason|votes\..+)$/,
  /(^|\.)preferences\.mine\.training$/,
  /(^|\.)watch\.mine$/,
  /(^|\.)kit\./,
];

function strings(value: unknown, path = ''): Array<[string, string]> {
  if (typeof value === 'string') return [[path, value]];
  if (Array.isArray(value)) return value.flatMap((v) => strings(v, `${path}[]`));
  if (value && typeof value === 'object') return Object.entries(value).flatMap(([k, v]) => strings(v, path ? `${path}.${k}` : k));
  return [];
}

describe('a room says nothing that is not in its phrasebook', () => {
  const used = new Set<string>();
  const base = testWatching();
  const names = Object.fromEntries(displayStrings(base.sc).map((s) => [s, `⟦${s}⟧`]));
  const world: RoomWorld = testWorldIn('ru', markedPhrases(used), names);
  const sc = world.sc;

  /** Everything a player was shown or told, with where it came from. */
  let checked = 0;
  const stray: string[] = [];
  const check = (where: string, text: string) => {
    checked++;
    if (hasLetters(leftOver(text))) stray.push(`${where}: ${text}`);
  };
  const gather = (where: string, value: unknown) => {
    for (const [path, text] of strings(value)) if (!DATA.some((re) => re.test(path))) check(`${where} ${path}`, text);
  };

  /** A board to play a week with: every message goes through `send`, and a refusal is kept as something a player read. */
  function board(tag: string, people: string[], roll: number, from?: { template?: unknown; world?: RoomWorld }) {
    const here = from?.world ?? world;
    const g = from?.template ? null : setup(people.map((n) => `⟦${n}⟧`), roll, here);
    let now = 1_000_000;
    const room = g ? g.room : Room.fromTemplate(from!.template, 'DEMO', here, now);
    const members = g
      ? g.members
      : people.map((n) => {
          const m = room.addMember(`⟦${n}⟧`);
          room.setConnected(m.id, true, now);
          return m;
        });
    const run = (ms: number) => {
      if (g) g.clock.run(ms);
      else for (let t = 0; t < ms; t += 50) room.advance((now += 50));
    };
    const at = () => (g ? g.clock.now : now);
    const listen = (r: Room, where: string) =>
      r.setListener({
        roomChanged() {},
        frame() {},
        ping() {},
        dirty() {},
        callout: (c) => c.text !== undefined && check(`${where} callout`, c.text),
        matchChanged: (m) => gather(`${where} tv`, m),
      });
    listen(room, tag);
    const tell = (r: Room, who: string, msg: Msg, where: string): boolean => {
      try {
        r.handle(who, msg as ClientMessage, at());
        return true;
      } catch (e) {
        if (!(e instanceof RoomError)) throw e;
        check(`${where} refusal of ${JSON.stringify(msg)}`, e.message);
        return false;
      }
    };
    const send = (i: number, msg: Msg) => tell(room, members[i]!.id, msg, tag);
    const pass = (actionId: string, how: 'yes' | 'no' = 'yes') => {
      if (!send(0, { type: 'propose', actionId })) return;
      const ballotId = room.ballot?.id;
      for (let i = 1; i < members.length; i++) if (room.ballot) send(i, { type: 'vote', ballotId, choice: how });
    };
    const ready = () => {
      for (let i = 0; i < members.length; i++) send(i, { type: 'ready', ready: true });
      run(200);
    };
    const go = (i: number, station: StationId) => {
      const spot = station === 'table' ? { x: BOARDROOM.chairs[0]![0], y: BOARDROOM.chairs[0]![1] } : BOARDROOM.stations[station];
      send(i, { type: 'walk', x: spot.x, y: spot.y });
      run(5000);
    };
    const holder = (role: string) => members.findIndex((m) => (m.roles as string[]).includes(role));
    const view = (i = 0): RoomView => room.view(at(), members[i]!.id);
    const restored = () => {
      const copy = Room.fromSave(JSON.parse(JSON.stringify(room.toSave())), here, at());
      for (const m of copy.members) copy.setConnected(m.id, true, at());
      return copy;
    };
    /** Read everything every member can see right now, and everything a browser is told if it asks at the wrong moment. */
    const look = (label: string, probe = true) => {
      const where = `${tag}/${label}`;
      for (const m of members) gather(`${where} view`, room.view(at(), m.id));
      gather(`${where} static`, room.matchStatic());
      gather(`${where} screen`, room.screen().match);
      const copy = restored();
      for (const m of copy.members) gather(`${where} restored view`, copy.view(at(), m.id));
      if (!probe) return;
      for (const who of [0, 1]) {
        for (const msg of WRONG) {
          const fresh = restored();
          listen(fresh, where);
          tell(fresh, fresh.members[who]!.id, msg, where);
          gather(`${where} log after ${msg.type}`, fresh.logText().slice(-2));
        }
      }
    };
    return { room, members, send, pass, ready, go, run, holder, view, look, tell, at };
  }

  /** What a browser might send at the wrong moment (or the right one). */
  const WRONG: Msg[] = [
    { type: 'claim_role', role: 'nonsense' },
    { type: 'claim_role', role: 'tactics' },
    { type: 'walk', x: 'a', y: 2 },
    { type: 'mic', state: 'loud' },
    { type: 'voice_link', to: 'nobody', state: 'direct' },
    { type: 'look', evidenceId: 3 },
    { type: 'prefer', a: 'hallam', b: 'hallam', training: null },
    { type: 'prefer', a: null, b: null, training: null },
    { type: 'share', evidenceId: 'nope' },
    { type: 'share', evidenceId: 'rec-bid' },
    { type: 'share', evidenceId: 'day-rec' },
    { type: 'share', evidenceId: 'day-ana' },
    { type: 'mark' },
    { type: 'play_clip', clipId: 5 },
    { type: 'play_clip', clipId: 'header' },
    { type: 'play_clip', clipId: 'mark:1:9' },
    { type: 'play_clip', clipId: 'incident:1:999' },
    { type: 'play_clip', clipId: 'incident:1:0' },
    { type: 'play_clip', clipId: 'nothing' },
    { type: 'watch', mode: 'sideways' },
    { type: 'watch', mode: 'result' },
    { type: 'kick_off' },
    { type: 'restart_passage' },
    { type: 'ping', x: NaN, y: 1 },
    { type: 'propose', actionId: 'no.such' },
    { type: 'propose', actionId: 'bid.accept' },
    { type: 'propose', actionId: 'firm.sign' },
    { type: 'propose', actionId: 'lead.sign' },
    { type: 'propose', actionId: 'promise.make' },
    { type: 'propose', actionId: 'meeting.close' },
    { type: 'propose', actionId: 'day.close' },
    { type: 'propose', actionId: 'loan.accept' },
    { type: 'propose', actionId: 'train:recovery' },
    { type: 'propose', actionId: 'select:reyes:hallam' },
    { type: 'propose', actionId: 'line.drop' },
    { type: 'propose', actionId: 'build.long' },
    { type: 'vote', ballotId: 'x', choice: 'maybe' },
    { type: 'vote', ballotId: 'x', choice: 'yes' },
    { type: 'next_day' },
    { type: 'nonsense' },
  ];

  const tuesday = sc.passage.durationSec * 1000 + 200;
  const saturday = sc.fixtureTwo.passage.durationSec * 1000 + 200;
  const shareAll = (g: ReturnType<typeof board>) => g.members.forEach((_, i) => g.view(i).desk.forEach((card) => g.send(i, { type: 'share', evidenceId: card.id })));
  /** Take the match as a result only: everybody agrees, and it is over in a moment. */
  const resultOnly = (g: ReturnType<typeof board>) => {
    g.members.forEach((_, i) => g.send(i, { type: 'watch', mode: 'result' }));
    g.send(0, { type: 'kick_off' });
    g.run(10_000);
  };
  let afterTuesday: unknown = null;
  let thursday: unknown = null;

  it('through a week in which the captain stays, everything is looked at, and both matches are watched in full', () => {
    const g = board('kept', ['Ana', 'Ben', 'Cy'], 0.7);
    g.look('lobby');
    g.send(0, { type: 'claim_role', role: 'recruitment' });
    g.send(1, { type: 'claim_role', role: 'recruitment' });
    g.send(0, { type: 'open_meeting' });
    g.look('meeting');
    shareAll(g);
    g.send(0, { type: 'bell' });
    g.look('bell', false);
    const analyst = g.holder('analysis');
    g.send(analyst, { type: 'play_clip', clipId: 'header' }); // not from here
    g.go(analyst, 'tv');
    for (const clip of ['header', 'behind', 'through']) {
      g.send(analyst, { type: 'play_clip', clipId: clip });
      g.send(analyst, { type: 'play_clip', clipId: clip }); // one at a time
      g.run(1000);
      g.look(`clip ${clip}`, false);
      g.run(25_000);
    }
    g.go(analyst, 'table');
    g.go(1, 'tactics');
    g.send(1, { type: 'propose', actionId: 'promise.make' }); // not from there
    g.go(1, 'table');
    g.pass('bid.accept', 'no');
    g.pass('promise.make');
    g.send(0, { type: 'mic', state: 'on' });
    g.send(1, { type: 'mic', state: 'on' });
    g.send(0, { type: 'voice_link', to: g.members[1]!.id, state: 'failed' });
    g.send(0, { type: 'voice_link', to: g.members[1]!.id, state: 'odd' });
    g.send(0, { type: 'propose', actionId: 'meeting.close' });
    g.send(1, { type: 'propose', actionId: 'bid.accept' }); // one vote at a time
    g.send(0, { type: 'vote', ballotId: g.room.ballot!.id, choice: 'no' }); // the proposer has voted
    // Someone who walks in during a vote has no say in it.
    const late = g.room.addMember('⟦Zed⟧');
    g.room.setConnected(late.id, true, g.at());
    g.tell(g.room, late.id, { type: 'vote', ballotId: g.room.ballot!.id, choice: 'yes' }, 'kept');
    g.room.setConnected(late.id, false, g.at());
    g.look('vote open');
    g.send(1, { type: 'vote', ballotId: g.room.ballot!.id, choice: 'yes' });
    g.send(1, { type: 'vote', ballotId: g.room.lastBallot!.id, choice: 'no' }); // closed
    g.look('aftermath');
    g.run(sc.lead.newsDelaySec * 1000 + 200);
    g.look('news', false);
    g.ready();
    g.look('before kick-off');
    g.send(1, { type: 'watch', mode: 'highlights' });
    g.send(2, { type: 'watch', mode: 'highlights' });
    g.send(1, { type: 'watch', mode: 'full' });
    g.send(2, { type: 'watch', mode: 'full' });
    g.send(0, { type: 'kick_off' });
    g.run(60_000);
    const scout = g.holder('recruitment');
    g.send(scout, { type: 'mark' });
    g.send((scout + 1) % 3, { type: 'mark' }); // not theirs
    g.pass('build.long');
    g.look('tuesday');
    g.run(120_000);
    g.pass('build.short', 'no');
    g.send(0, { type: 'propose', actionId: 'build.short' });
    g.run(31_000); // it lapses
    g.run(tuesday);
    expect(g.room.phase).toBe('review');
    g.look('review');
    afterTuesday = JSON.parse(JSON.stringify(g.room.toSave()));
    g.send(0, { type: 'play_clip', clipId: g.view().review!.incidents[0]!.clipId });
    g.run(2000);
    g.look('review clip', false);
    g.run(40_000);
    g.send(0, { type: 'next_day' });
    g.look('thursday');
    g.send(0, { type: 'prefer', a: 'reyes', b: 'hallam', training: 'recovery' });
    g.send(1, { type: 'prefer', a: null, b: null, training: null });
    g.look('thursday waiting', false);
    g.send(2, { type: 'prefer', a: 'hallam', b: 'brennan', training: 'none' });
    shareAll(g);
    g.go(1, 'tv');
    for (const r of g.view(1).replays.slice(0, 3)) {
      g.send(1, { type: 'play_clip', clipId: r.clipId });
      g.run(1500);
      g.look('replay', false);
      g.run(30_000);
    }
    g.go(1, 'table');
    g.pass('select:reyes:brennan');
    g.pass('train:recovery');
    g.send(0, { type: 'propose', actionId: 'train:recovery' }); // already the focus
    g.send(0, { type: 'prefer', a: null, b: null, training: null }); // too late
    g.look('thursday decided');
    thursday = JSON.parse(JSON.stringify(g.room.toSave()));
    g.ready();
    expect(g.room.phase).toBe('matchday');
    g.send(0, { type: 'kick_off' });
    g.run(100_000);
    g.pass('line.drop');
    for (let i = 0; i < 7; i++) {
      g.send(scout, { type: 'mark' }); // the sixth and seventh do not fit
      g.run(10_000);
    }
    g.look('saturday');
    g.run(saturday);
    g.look('second review');
    g.send(0, { type: 'next_day' });
    g.look('monday');
    shareAll(g);
    g.go(0, 'tv');
    g.send(0, { type: 'play_clip', clipId: 'mark:2:0' });
    g.run(1500);
    g.look('monday clip', false);
    g.run(30_000);
    g.go(0, 'table');
    g.pass('loan.accept');
    expect(g.room.phase).toBe('done');
    expect(g.view().lang).toBe('ru');
    g.look('done');
    expect(stray).toEqual([]);
  });

  it('through a week in which he is sold, the better signing lands, and the promise is broken', () => {
    const g = board('sold', ['Ana', 'Ben'], 0);
    g.send(0, { type: 'open_meeting' });
    g.pass('bid.accept');
    g.look('sold');
    g.send(0, { type: 'propose', actionId: 'firm.sign' });
    g.run(46_000);
    g.pass('meeting.close');
    g.run(sc.lead.newsDelaySec * 1000 + 200);
    g.look('news');
    g.pass('lead.sign');
    g.pass('promise.make');
    g.look('signed', false);
    g.ready();
    g.look('team', false);
    resultOnly(g);
    g.look('review');
    g.send(0, { type: 'restart_passage' });
    resultOnly(g);
    g.send(0, { type: 'next_day' });
    g.send(0, { type: 'prefer', a: null, b: null, training: 'buildup' });
    g.send(1, { type: 'prefer', a: 'varga', b: 'brennan', training: null });
    g.look('thursday');
    g.pass('train:buildup');
    g.pass('train:restDefence');
    g.ready();
    resultOnly(g);
    g.look('second review');
    g.send(0, { type: 'next_day' });
    g.look('monday');
    g.pass('week.close');
    expect(g.room.phase).toBe('done');
    g.look('done', false);
    expect(stray).toEqual([]);
  });

  it('through a week in which he is sold, nobody is signed until Thursday, and the clocks decide', () => {
    const g = board('late', ['Ana', 'Ben', 'Cy', 'Di'], 0);
    g.send(0, { type: 'open_meeting' });
    g.pass('bid.accept');
    g.pass('meeting.close');
    g.run(sc.lead.newsDelaySec * 1000 + 200);
    g.ready();
    g.look('team', false);
    g.members.forEach((_, i) => g.send(i, { type: 'watch', mode: 'highlights' }));
    g.send(0, { type: 'kick_off' });
    g.run(tuesday);
    g.look('review', false);
    g.send(0, { type: 'next_day' });
    g.look('thursday');
    g.run(61_000);
    g.pass('lead.sign');
    g.pass('select:varga:reyes');
    g.pass('select:reyes:brennan');
    g.pass('train:restDefence', 'no');
    g.look('thursday decided', false);
    g.run(sc.fixtureTwo.daySec * 1000);
    g.send(0, { type: 'kick_off' });
    g.run(40_000);
    g.pass('line.drop');
    g.run(40_000);
    g.pass('line.push');
    g.run(saturday);
    g.look('second review', false);
    g.send(0, { type: 'next_day' });
    g.pass('week.close', 'no');
    g.look('monday', false);
    g.pass('loan.accept');
    expect(g.room.phase).toBe('done');
    g.look('done', false);
    expect(stray).toEqual([]);
  });

  it('through weeks in which the sure signing is made, and in which nobody is signed at all', () => {
    const d = board('sure', ['Ana', 'Ben'], 0.99);
    d.send(0, { type: 'open_meeting' });
    d.pass('promise.make');
    d.pass('bid.accept');
    d.pass('firm.sign');
    d.look('signed');
    d.run(sc.bid.deadlineSec * 1000 + 500);
    d.look('deadline', false);
    d.run(sc.lead.newsDelaySec * 1000 + 500);
    d.look('news');
    d.run(sc.lead.windowSec * 1000 + 500);
    resultOnly(d);
    d.look('review', false);
    d.send(0, { type: 'next_day' });
    d.look('thursday', false);
    d.run(sc.fixtureTwo.daySec * 1000 + 500);
    resultOnly(d);
    d.look('second review', false);
    d.send(0, { type: 'next_day' });
    d.look('monday', false);
    d.pass('loan.accept');
    d.look('done', false);

    const e = board('nobody', ['Ana', 'Ben'], 0.99);
    e.send(0, { type: 'open_meeting' });
    e.pass('promise.make');
    e.pass('bid.accept');
    e.pass('meeting.close');
    e.run(sc.lead.newsDelaySec * 1000 + 200);
    e.look('news');
    e.ready();
    e.look('team', false);
    resultOnly(e);
    e.look('review', false);
    e.send(0, { type: 'next_day' });
    e.send(0, { type: 'prefer', a: 'reyes', b: 'brennan', training: 'restDefence' });
    e.send(1, { type: 'prefer', a: 'reyes', b: 'brennan', training: 'recovery' });
    e.look('thursday', false);
    e.pass('train:restDefence');
    e.ready();
    resultOnly(e);
    e.look('second review', false);
    e.send(0, { type: 'next_day' });
    e.look('monday', false);
    e.pass('week.close');
    e.look('done', false);
    expect(stray).toEqual([]);
  });

  it('through a week in which nobody proposes anything until Monday', () => {
    const g = board('quiet', ['Ana', 'Ben'], 0);
    g.send(0, { type: 'open_meeting' });
    // One member on their own cannot hold a vote, and is told why.
    g.room.setConnected(g.members[1]!.id, false, g.at());
    g.send(0, { type: 'propose', actionId: 'promise.make' });
    gather('quiet/alone view', g.view());
    g.room.setConnected(g.members[1]!.id, true, g.at());
    g.run(sc.bid.deadlineSec * 1000 + 500);
    g.run(sc.lead.newsDelaySec * 1000 + 500);
    g.send(0, { type: 'propose', actionId: 'lead.sign' }); // they would sell, and we cannot pay
    g.look('news', false);
    g.run(sc.lead.windowSec * 1000 + 500);
    resultOnly(g);
    g.look('review', false);
    g.send(0, { type: 'next_day' });
    g.run(sc.fixtureTwo.daySec * 1000 + 500);
    resultOnly(g);
    g.look('second review', false);
    g.send(0, { type: 'next_day' });
    g.pass('week.close');
    expect(g.room.phase).toBe('done');
    g.look('done', false);
    expect(stray).toEqual([]);
  });

  it('when a new board takes over a saved week', () => {
    expect(afterTuesday).not.toBeNull();
    expect(langOfSave(afterTuesday)).toBe('ru');
    const g = board('taken over', ['Sam', 'Kit'], 0, { template: afterTuesday });
    g.look('taken over', false);
    g.send(0, { type: 'next_day' });
    g.look('thursday', false);

    // Taken over on Thursday with the last board's reports still on the table: nobody here put them there.
    const t = board('taken over on thursday', ['Sam', 'Kit'], 0, { template: thursday });
    t.ready();
    resultOnly(t);
    expect(t.view().review!.informed.length).toBeGreaterThan(1);
    t.look('second review', false);

    // A match played under an older engine keeps its numbers and cannot be shown again.
    const old = JSON.parse(JSON.stringify(afterTuesday));
    old.records[0].engine = 0;
    const o = board('old engine', ['Sam', 'Kit'], 0, { template: old });
    o.send(0, { type: 'play_clip', clipId: 'incident:1:0' });
    o.send(0, { type: 'play_clip', clipId: 'mark:1:0' });
    expect(stray).toEqual([]);
  });

  it('in a match cut short, and in the states of the club a week does not have to reach', () => {
    // A server set up for a short passage: the match ends before ninety minutes.
    const short = { ...world, sc: { ...sc, passage: { ...sc.passage, durationSec: 20 } } };
    const g = board('short', ['Ana', 'Ben'], 0.99, { world: short });
    g.send(0, { type: 'open_meeting' });
    g.pass('meeting.close');
    g.run(sc.lead.newsDelaySec * 1000 + 200);
    g.ready();
    g.send(0, { type: 'kick_off' });
    g.run(21_000);
    expect(g.room.phase).toBe('review');
    g.look('review', false);

    // The supporters and the table at their best and worst, and every reason a deal can be refused.
    const t = world.t;
    for (const trust of [10, 40, 55, 70, 90]) {
      for (const cashK of [0, 9000]) {
        for (const bid of ['open', 'accepted'] as const) {
          const club = { ...newClub(sc, 0.5, t), trust, cashK, bid };
          gather('standing', standingView(sc, club, ['W', 'L'], true, t));
          check('banner', banner(sc, club, t));
        }
      }
    }
    for (const delta of [-9, -3, -2, 0, 3]) {
      const table = sc.standing.table.map((r) => (r.name === sc.club.name ? { ...r, pts: r.pts + delta } : r));
      gather('table', standingView({ ...sc, standing: { ...sc.standing, table } }, newClub(sc, 0.5, t), [], false, t));
    }
    // In the bottom three on the same points as the club above the line.
    const level = sc.standing.table.map((r, i) => ({ ...r, pts: [36, 29, 29, 30, 28, 24][i]! }));
    gather('table', standingView({ ...sc, standing: { ...sc.standing, table: level } }, newClub(sc, 0.5, t), [], false, t));
    const fresh = newClub(sc, 0.5, t);
    const states = [
      fresh,
      { ...fresh, bid: 'accepted' as const },
      { ...fresh, bid: 'expired' as const, firm: 'expired' as const, lead: 'expired' as const, promise: 'made' as const },
      { ...fresh, firm: 'signed' as const, lead: 'signed' as const, roster: [] },
      { ...fresh, lead: 'gone' as const, cashK: 0 },
      { ...fresh, lead: 'available' as const, cashK: 0 },
      { ...fresh, lead: 'available' as const, cashK: 99_000 },
    ];
    for (const club of states) for (const action of ['bid.accept', 'firm.sign', 'lead.sign', 'promise.make', 'meeting.close', 'day.close'] as const) check(`blocker ${action}`, blocker(club, sc, action, t));
    expect(stray).toEqual([]);
  });

  it('in what the connection itself says to someone who is in the room', async () => {
    const app = createApp({ world });
    await new Promise<void>((ok) => app.server.listen(0, '127.0.0.1', ok));
    const url = `ws://127.0.0.1:${(app.server.address() as AddressInfo).port}/ws`;
    /** A socket that keeps what it is told. */
    const open = async () => {
      const ws = new WebSocket(url);
      const got: ServerMessage[] = [];
      ws.on('message', (data) => got.push(JSON.parse(String(data)) as ServerMessage));
      await new Promise<void>((ok, fail) => {
        ws.once('open', () => ok());
        ws.once('error', fail);
      });
      const next = async (type: ServerMessage['type']) => {
        for (let i = 0; i < 100 && !got.some((m) => m.type === type); i++) await new Promise((ok) => setTimeout(ok, 20));
        const found = got.find((m) => m.type === type);
        if (!found) throw new Error(`no ${type} message arrived`);
        got.splice(got.indexOf(found), 1);
        return found;
      };
      return { ws, next };
    };
    try {
      const first = await open();
      first.ws.send(JSON.stringify({ type: 'create_room', name: '⟦Ana⟧', lang: 'ru' } satisfies ClientMessage));
      const welcome = (await first.next('welcome')) as Extract<ServerMessage, { type: 'welcome' }>;
      gather('socket welcome', welcome.room);
      gather('socket welcome static', welcome.match);
      first.ws.send('not json');
      first.ws.send(Buffer.from([1, 2, 3]));
      first.ws.send(JSON.stringify({ type: 'kick_off' }));
      for (let i = 0; i < 3; i++) check('socket refusal', ((await first.next('error')) as Extract<ServerMessage, { type: 'error' }>).message);
      // The same seat opened somewhere else: the first tab is told so, in the room's words.
      const second = await open();
      second.ws.send(JSON.stringify({ type: 'resume', code: welcome.room.code, memberId: welcome.you.memberId, token: welcome.you.token } satisfies ClientMessage));
      await second.next('welcome');
      const told = (await first.next('error')) as Extract<ServerMessage, { type: 'error' }>;
      expect(told.code).toBe('superseded');
      check('socket superseded', told.message);
      // Before there is a room there is no language: plain English, and a code for the client to word.
      const stranger = await open();
      stranger.ws.send('not json');
      expect(await stranger.next('error')).toMatchObject({ code: 'bad_request', message: 'Malformed message.' });
      stranger.ws.send(JSON.stringify({ type: 'join_room', code: 'ZZZZ', name: 'Zed' } satisfies ClientMessage));
      expect(await stranger.next('error')).toMatchObject({ code: 'room_not_found', message: 'That room does not exist any more.' });
      for (const c of [first, second, stranger]) c.ws.terminate();
    } finally {
      await app.close();
    }
    expect(stray).toEqual([]);
  });

  it('and every entry in the phrasebook was said along the way, bar a few that cannot be', () => {
    expect(checked).toBeGreaterThan(20_000);
    const never = entries(en).filter((e) => !used.has(e));
    expect(never.sort()).toEqual([...NEVER].sort());
  });

  /**
   * Entries no test week reaches, so nothing above has read them. They are still in the phrasebook, and still
   * come out of it; what is not proved for them here is that nothing is glued on around them.
   *  - a penalty (in the minutes, in the list of moments, over the pitch): no match played here has one;
   *  - guards for things the room does not let happen: a vote that passes and then cannot be carried out, a
   *    clip with no frames, a tactical vote in the instant between the whistle and the review, a name
   *    wanted for a member the room has no record of, and the apology for an error nobody foresaw.
   */
  const NEVER = [
    'log.penalty',
    'incidents.penalty',
    'captions.givesAwayPenalty',
    'referee.penalty',
    'log.approvedElevenChanged',
    'log.approvedNotDone',
    'errors.emptyClip',
    'whyNot.matchOver',
    'log.unknownMember',
    'voice.someone',
    'errors.somethingWrong',
  ];
});

describe('the scenario in another language', () => {
  const sc = loadScenario();

  it('changes what is shown and never an id', () => {
    const he = localizeScenario(sc, 'he', { Hallam: 'הלם', Millfield: 'מילפילד', MIL: 'מיל', hallam: 'X', high: 'X', def: 'X', home: 'X', 'captain-decision': 'X' });
    const captain = he.squad.find((p) => p.id === he.captainId)!;
    expect(captain).toMatchObject({ id: 'hallam', name: 'הלם', line: 'def' });
    expect(he.club).toMatchObject({ name: 'מילפילד', shortName: 'מיל', lineHeight: sc.club.lineHeight, kit: sc.club.kit });
    expect(he.standing.table.map((r) => r.name)).toContain('מילפילד');
    // Ids, the eleven, settings and numbers are exactly as written.
    expect(he.id).toBe(sc.id);
    expect(he.squad.map((p) => p.id)).toEqual(sc.squad.map((p) => p.id));
    expect([he.xi, he.centreBacks, he.captainId, he.promise.playerId]).toEqual([sc.xi, sc.centreBacks, sc.captainId, sc.promise.playerId]);
    expect(he.passage).toEqual(sc.passage);
    expect(he.squad.map(({ name: _n, ...rest }) => rest)).toEqual(sc.squad.map(({ name: _n, ...rest }) => rest));
    // The scenario it was made from is untouched, and a name nobody translated stays as written.
    expect(sc.squad.find((p) => p.id === sc.captainId)!.name).toBe('Hallam');
    expect(he.opponent.name).toBe(sc.opponent.name);
    // With no names there is nothing to do.
    expect(localizeScenario(sc, 'he', {})).toBe(sc);
    expect(localizeScenario(sc, 'en')).toBe(sc);
  });

  it('has a template listing every string there is to translate', () => {
    const template = JSON.parse(readFileSync(new URL('../../scenario/rescue/names.template.json', import.meta.url), 'utf8')) as { strings: Record<string, string> };
    // If this fails the scenario has changed: run `npx tsx server/scripts/make-names-template.ts`.
    expect(Object.keys(template.strings)).toEqual(displayStrings(sc));
    for (const [k, v] of Object.entries(template.strings)) expect(v).toBe(k);
    for (const s of ['Millfield', 'MIL', 'Hallam', 'Harbour City', 'Sankt Aurel', 'Dot Akers', 'Ms Okafor', 'Kingsmoor', 'Dunmore', 'the end of the season', sc.firm.clause, sc.loan.pitch, sc.title, sc.fixtureTwo.title]) {
      expect(template.strings).toHaveProperty([s]);
    }
    // Nothing that is an id, a setting or a colour.
    for (const s of ['hallam', 'captain-decision', 'high', 'def', 'kickoff', sc.club.kit.shirt]) expect(template.strings).not.toHaveProperty([s]);
  });

  it('puts the names in the room and the phrasebook around them, with the same football', () => {
    const names = { Hallam: 'Халлам', Millfield: 'Милфилд', 'Castleton Athletic': 'Каслтон', 'Harbour City': 'Харбор Сити', Abbot: 'Эббот' };
    const ru = testWorldIn('ru', en, names);
    const english = testWorld();
    expect(ru.lang).toBe('ru');
    expect(ru.sc.squad.find((p) => p.id === 'hallam')!.name).toBe('Халлам');
    // The staff watched once: the numbers are the very same, only the words differ.
    expect(ru.insights.captainHigh).toBe(english.insights.captainHigh);
    expect(ru.insights.clips.map((c) => c.frames)).toEqual(english.insights.clips.map((c) => c.frames));
    expect(ru.evidence.map((c) => c.id)).toEqual(english.evidence.map((c) => c.id));
    expect(ru.evidence.find((c) => c.id === 'ana-prevents')!.title).toBe('What Халлам wins');
    expect(english.evidence.find((c) => c.id === 'ana-prevents')!.title).toBe('What Hallam wins');
    // A side that only exists in a clip is named too.
    expect(ru.insights.clipStatic.home.name).toBe('Милфилд');
    expect(ru.insights.clipStatic.away.players[0]!.name).toBe('Эббот');
    expect(english.insights.clipStatic.away.players[0]!.name).toBe('Abbot');
    expect(ru.insights.clips.find((c) => c.id === 'through')!.title).toBe('Каслтон away: their press played through');

    // The same week in both: same match, tick for tick, said with different names.
    const play = (world: RoomWorld) => {
      const { room, members, clock, pass } = setup(['Ana', 'Ben'], 0, world);
      room.handle(members[0]!.id, { type: 'open_meeting' }, clock.now);
      pass('bid.accept');
      pass('meeting.close');
      clock.run(world.sc.lead.newsDelaySec * 1000 + 200);
      pass('meeting.close');
      for (const m of members) room.handle(m.id, { type: 'watch', mode: 'result' }, clock.now);
      room.handle(members[0]!.id, { type: 'kick_off' }, clock.now);
      clock.run(10_000);
      return { view: room.view(clock.now, members[0]!.id), save: room.toSave() };
    };
    const [a, b] = [play(english), play(ru)];
    expect(b.view.lang).toBe('ru');
    expect(b.save.lang).toBe('ru');
    expect(b.save.records[0]!.score).toEqual(a.save.records[0]!.score);
    expect(b.save.match).toEqual(a.save.match);
    expect(b.save.records[0]!.stats).toEqual(a.save.records[0]!.stats);
    expect(a.view.review!.headline).toMatch(/^Millfield \d+–\d+ Castleton Athletic$/);
    expect(b.view.review!.headline).toMatch(/^Милфилд \d+–\d+ Каслтон$/);
    expect(b.view.review!.decided[0]).toBe(a.view.review!.decided[0]!.replace('Hallam', 'Халлам'));
    expect(b.view.finance.ledger[1]!.label).toBe('Халлам sold to Харбор Сити');
  });
});

describe('a room has one language', () => {
  it('has a phrasebook of the same shape for every language', () => {
    // Hebrew and Russian are English until he.ts and ru.ts exist; the room still knows which it is.
    for (const lang of LANGS) expect(Object.keys(PHRASES[lang])).toEqual(Object.keys(en));
    expect(phrasesFor('en')).toBe(en);
    expect(langOfSave({})).toBe('en');
    expect(langOfSave({ lang: 'ru' })).toBe('ru');
    expect(langOfSave({ lang: 'xx' })).toBe('en');
  });

  it('is asked for when the room is created, shown in every view, and kept through a save', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'fc-lang-'));
    const base = testWatching();
    const worlds = { en: testWorld(), he: testWorldIn('he'), ru: testWorldIn('ru') };
    expect(base.sc).toBe(worlds.en.sc);
    const demo = JSON.parse(readFileSync(new URL('../../scenario/demos/thursday.v1.save.json', import.meta.url), 'utf8'));
    const start = async () => {
      const store = new SaveStore(join(dir, 'saves.db'));
      // A week saved in Hebrew stands in for the demo there; Russian has none and starts from the plain one.
      const app = createApp({ world: worlds.en, worlds, store, demos: { thursday: demo, 'thursday.he': { ...demo, lang: 'he', phase: 'review' } } });
      await new Promise<void>((ok) => app.server.listen(0, '127.0.0.1', ok));
      return { app, store, url: `ws://127.0.0.1:${(app.server.address() as AddressInfo).port}/ws` };
    };
    /** Open a socket, say one thing, and wait for the welcome (or the refusal). */
    const hello = (url: string, msg: ClientMessage) =>
      new Promise<{ ws: WebSocket; welcome: Extract<ServerMessage, { type: 'welcome' }> }>((ok, fail) => {
        const ws = new WebSocket(url);
        ws.on('open', () => ws.send(JSON.stringify(msg)));
        ws.on('error', fail);
        ws.on('message', (data) => {
          const m = JSON.parse(String(data)) as ServerMessage;
          if (m.type === 'welcome') ok({ ws, welcome: m });
          else if (m.type === 'error') fail(new Error(`${m.code}: ${m.message}`));
        });
      });

    let server = await start();
    try {
      const he = await hello(server.url, { type: 'create_room', name: 'Dana', lang: 'he' });
      const plain = await hello(server.url, { type: 'create_room', name: 'Erin' });
      const odd = await hello(server.url, { type: 'create_room', name: 'Finn', lang: 'xx' as never });
      const demoHe = await hello(server.url, { type: 'create_room', name: 'Gil', lang: 'he', demo: 'thursday' });
      const demoRu = await hello(server.url, { type: 'create_room', name: 'Hana', lang: 'ru', demo: 'thursday' });
      expect(he.welcome.room.lang).toBe('he');
      expect(plain.welcome.room.lang).toBe('en');
      expect(odd.welcome.room.lang).toBe('en');
      expect(demoHe.welcome.room).toMatchObject({ lang: 'he', phase: 'review' });
      expect(demoRu.welcome.room).toMatchObject({ lang: 'ru', phase: 'review' });
      const code = he.welcome.room.code;
      expect(server.app.rooms.get(code)!.lang).toBe('he');
      // Someone joining gets the room's language, whatever their own browser is set to.
      const joiner = await hello(server.url, { type: 'join_room', code, name: 'Noa' });
      expect(joiner.welcome.room.lang).toBe('he');
      for (const c of [he, plain, odd, demoHe, demoRu, joiner]) c.ws.terminate();
      await server.app.close();
      // The save says which language it is in, and the room comes back in it.
      expect(server.store.load(code)).toMatchObject({ lang: 'he', saveVersion: 6 });
      expect(server.store.load(plain.welcome.room.code)).toMatchObject({ lang: 'en' });
      expect(server.store.load(demoRu.welcome.room.code)).toMatchObject({ lang: 'ru' });
      server.store.close();

      server = await start();
      const back = await hello(server.url, { type: 'resume', code, memberId: he.welcome.you.memberId, token: he.welcome.you.token });
      expect(back.welcome.room.lang).toBe('he');
      expect(back.welcome.room.members.map((m) => m.name)).toEqual(['Dana', 'Noa']);
      expect(server.app.rooms.get(code)!.lang).toBe('he');
      const backPlain = await hello(server.url, { type: 'resume', code: plain.welcome.room.code, memberId: plain.welcome.you.memberId, token: plain.welcome.you.token });
      expect(backPlain.welcome.room.lang).toBe('en');
      back.ws.terminate();
      backPlain.ws.terminate();
    } finally {
      await server.app.close();
      server.store.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('builds a world for each language from one watching', () => {
    const worlds = buildWorlds({ captainHigh: 1, captainDeep: 1, successor: 1, firm: 1, lead: 1, opponent: 1 });
    expect(Object.keys(worlds)).toEqual(LANGS);
    for (const lang of LANGS) {
      expect(worlds[lang].lang).toBe(lang);
      expect(worlds[lang].t).toBe(PHRASES[lang]);
      expect(worlds[lang].insights.captainHigh).toBe(worlds.en.insights.captainHigh);
    }
  });
});
