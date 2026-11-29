import { mkdtempSync, rmSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { CLOSE_SUPERSEDED, type ClientMessage, type MatchFrame, type MatchStatic, type RoomView, type ServerMessage } from '@fc/shared';
import { createApp, type App } from '../src/app';
import { SaveStore } from '../src/store';
import { testWorld } from './helpers';

/** A test browser: one socket plus the last confirmed state it has seen. */
class Client {
  ws: WebSocket;
  welcome: Extract<ServerMessage, { type: 'welcome' }> | null = null;
  room: RoomView | null = null;
  frame: MatchFrame | null = null;
  match: MatchStatic | null = null;
  errors: string[] = [];
  closeCode: number | null = null;
  private waiters: Array<() => void> = [];

  constructor(url: string) {
    this.ws = new WebSocket(url);
    this.ws.on('message', (data) => {
      const msg = JSON.parse(String(data)) as ServerMessage;
      if (msg.type === 'welcome') {
        this.welcome = msg;
        this.room = msg.room;
        this.frame = msg.frame;
        this.match = msg.match;
      } else if (msg.type === 'room') this.room = msg.room;
      else if (msg.type === 'frame') this.frame = msg.frame;
      else if (msg.type === 'match') {
        this.match = msg.match;
        this.frame = msg.frame;
      } else if (msg.type === 'error') this.errors.push(msg.code);
      this.wake();
    });
    this.ws.on('close', (code) => {
      this.closeCode = code;
      this.wake();
    });
  }

  private wake() {
    for (const w of this.waiters.splice(0)) w();
  }

  open(): Promise<void> {
    return new Promise((ok, fail) => {
      this.ws.once('open', () => ok());
      this.ws.once('error', fail);
    });
  }

  send(msg: ClientMessage) {
    this.ws.send(JSON.stringify(msg));
  }

  async until(cond: () => boolean, label: string, timeoutMs = 5000): Promise<void> {
    const deadline = Date.now() + timeoutMs;
    while (!cond()) {
      const left = deadline - Date.now();
      if (left <= 0) throw new Error(`timed out waiting for: ${label}`);
      await new Promise<void>((ok) => {
        const timer = setTimeout(ok, Math.min(left, 100));
        this.waiters.push(() => {
          clearTimeout(timer);
          ok();
        });
      });
    }
  }
}

describe('room server over WebSocket', () => {
  let dir: string;
  let store: SaveStore;
  let app: App;
  let url: string;
  const clients: Client[] = [];

  const start = async () => {
    store = new SaveStore(join(dir, 'saves.db'));
    app = createApp({ world: testWorld(), store });
    await new Promise<void>((ok) => app.server.listen(0, '127.0.0.1', ok));
    url = `ws://127.0.0.1:${(app.server.address() as AddressInfo).port}/ws`;
  };
  const stop = async () => {
    for (const c of clients.splice(0)) c.ws.terminate();
    await app.close();
    store.close();
  };
  const connect = async () => {
    const c = new Client(url);
    clients.push(c);
    await c.open();
    return c;
  };
  /** Propose from `a` and approve from `b`. */
  const carry = async (a: Client, b: Client, actionId: Parameters<Client['send']>[0] extends infer M ? (M extends { type: 'propose'; actionId: infer A } ? A : never) : never) => {
    a.send({ type: 'propose', actionId });
    await b.until(() => !!b.room!.ballot, `ballot for ${actionId}`);
    const ballotId = b.room!.ballot!.id;
    for (let i = 0; i < 3; i++) b.send({ type: 'vote', ballotId, choice: 'yes' }); // a client retrying
    await a.until(() => a.room!.lastBallot?.id === ballotId, `result for ${actionId}`);
    return ballotId;
  };

  beforeEach(async () => {
    dir = mkdtempSync(join(tmpdir(), 'fc-saves-'));
    await start();
  });

  afterEach(async () => {
    await stop();
    rmSync(dir, { recursive: true, force: true });
  });

  it('two friends sell the captain, sign his replacement, and the save survives a server restart', async () => {
    const ana = await connect();
    ana.send({ type: 'create_room', name: 'Ana' });
    await ana.until(() => !!ana.welcome, 'ana welcome');
    const code = ana.welcome!.room.code;
    const ben = await connect();
    ben.send({ type: 'join_room', code: code.toLowerCase(), name: 'Ben' });
    await ben.until(() => !!ben.welcome, 'ben welcome');
    expect(ben.room!.phase).toBe('lobby');
    expect(ben.room!.handover.length).toBeGreaterThan(1);

    ana.send({ type: 'claim_role', role: 'recruitment' });
    ana.send({ type: 'open_meeting' });
    await ben.until(() => ben.room!.phase === 'meeting' && ben.room!.desk.length > 0, 'meeting opens');
    // Each browser is sent only its own desk.
    expect(ana.room!.desk.some((c) => c.role === 'recruitment')).toBe(true);
    expect(ben.room!.desk.some((c) => c.role === 'recruitment')).toBe(false);
    expect(ben.room!.clockSecondsLeft).toBeGreaterThan(200);

    await carry(ana, ben, 'bid.accept');
    await carry(ben, ana, 'firm.sign');
    expect(ana.room!.finance).toMatchObject({ cashK: 5400, wageBillK: 371 });
    expect(app.rooms.get(code)!.club.ledger).toHaveLength(3);
    expect(ana.errors).toEqual([]);
    expect(ben.errors).toEqual([]);

    // Stop the server and start a new one on the same save file.
    const seats = [ana.welcome!.you, ben.welcome!.you];
    await stop();
    await start();
    expect(app.rooms.size).toBe(0); // nothing in memory until someone comes back

    const ana2 = await connect();
    ana2.send({ type: 'resume', code, memberId: seats[0]!.memberId, token: seats[0]!.token });
    await ana2.until(() => !!ana2.welcome, 'ana resumes after restart');
    const room = ana2.welcome!.room;
    expect(room.phase).toBe('meeting');
    expect(room.finance).toMatchObject({ cashK: 5400, wageBillK: 371 });
    expect(room.deals.map((d) => d.status)).toEqual(['done', 'done', 'unknown']);
    expect(room.lineup[2]).toMatchObject({ name: 'Maddox' });
    expect(room.decisions.map((d) => [d.label, d.proposer, d.yes])).toEqual([
      ['Sell Hallam to Harbour City', 'Ana', 2],
      ['Sign Maddox from Ravensworth', 'Ben', 2],
    ]);
    expect(room.members.map((m) => m.name)).toEqual(['Ana', 'Ben']);
    expect(room.desk.some((c) => c.role === 'recruitment')).toBe(true);

    // Carry on to the match: the eleven on the TV is the one the board chose.
    const ben2 = await connect();
    ben2.send({ type: 'resume', code, memberId: seats[1]!.memberId, token: seats[1]!.token });
    await ben2.until(() => !!ben2.welcome, 'ben resumes after restart');
    await carry(ana2, ben2, 'meeting.close');
    await ana2.until(() => ana2.room!.phase === 'aftermath', 'deadline called');
    await carry(ben2, ana2, 'meeting.close');
    await ana2.until(() => ana2.room!.phase === 'matchday', 'matchday');
    await ben2.until(() => ben2.match!.home.players[2]!.name === 'Maddox', 'new eleven on the TV');
    expect(ben2.match!.home.players.find((p) => p.captain)!.name).toBe('Marlow');

    ana2.send({ type: 'kick_off' });
    await ben2.until(() => ben2.frame!.phase === 'live' && ben2.frame!.tick > 4, 'play');
    await ana2.until(() => ana2.frame!.tick >= ben2.frame!.tick, 'ana catches up');
    await ben2.until(() => ben2.frame!.tick >= ana2.frame!.tick, 'same tick');
    expect(ben2.frame).toEqual(ana2.frame);
  });

  it('tells a player plainly when a room was saved by a version it can no longer open', async () => {
    store.put('OLDX', { saveVersion: 1, code: 'OLDX', scenarioId: 'captain-decision', scenarioVersion: 1 }, Date.now());
    const c = await connect();
    const messages: string[] = [];
    c.ws.on('message', (d) => {
      const m = JSON.parse(String(d));
      if (m.type === 'error') messages.push(`${m.code}: ${m.message}`);
    });
    c.send({ type: 'join_room', code: 'OLDX', name: 'Ana' });
    await c.until(() => c.errors.length === 1, 'refusal');
    expect(messages[0]).toMatch(/^save_incompatible: This room was saved by an early version of the game \(save format 1\)/);
    expect(app.rooms.has('OLDX')).toBe(false);
  });

  it('rejects bad identities and unknown rooms, and lets the newest tab take the seat', async () => {
    const ana = await connect();
    ana.send({ type: 'create_room', name: 'Ana' });
    await ana.until(() => !!ana.welcome, 'welcome');
    const { memberId, token } = ana.welcome!.you;
    const code = ana.welcome!.room.code;

    const stranger = await connect();
    stranger.send({ type: 'resume', code, memberId, token: 'not-the-token' });
    await stranger.until(() => stranger.errors.length === 1, 'bad identity');
    stranger.send({ type: 'join_room', code: 'ZZZZ', name: 'Zed' });
    await stranger.until(() => stranger.errors.length === 2, 'room not found');
    stranger.send({ type: 'open_meeting' });
    await stranger.until(() => stranger.errors.length === 3, 'must join first');
    expect(stranger.errors).toEqual(['bad_identity', 'room_not_found', 'bad_request']);
    expect(app.rooms.get(code)!.phase).toBe('lobby');

    const secondTab = await connect();
    secondTab.send({ type: 'resume', code, memberId, token });
    await secondTab.until(() => !!secondTab.welcome, 'second tab welcome');
    await ana.until(() => ana.closeCode !== null, 'first tab closed');
    expect(ana.closeCode).toBe(CLOSE_SUPERSEDED);
    await new Promise((ok) => setTimeout(ok, 100));
    expect(app.rooms.get(code)!.members[0]!.connected).toBe(true);
    expect(app.rooms.get(code)!.members).toHaveLength(1);
  });
});
