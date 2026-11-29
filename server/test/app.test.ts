import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { CLOSE_SUPERSEDED, type ClientMessage, type MatchFrame, type RoomView, type ServerMessage } from '@fc/shared';
import { createApp, type App } from '../src/app';
import { loadPassage } from '../src/scenario';

/** A test browser: one socket plus the last confirmed state it has seen. */
class Client {
  ws: WebSocket;
  welcome: Extract<ServerMessage, { type: 'welcome' }> | null = null;
  room: RoomView | null = null;
  frame: MatchFrame | null = null;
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
      } else if (msg.type === 'room') this.room = msg.room;
      else if (msg.type === 'frame') this.frame = msg.frame;
      else if (msg.type === 'error') this.errors.push(msg.code);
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

  async until(cond: () => boolean, label: string, timeoutMs = 4000): Promise<void> {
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
  let app: App;
  let url: string;
  const clients: Client[] = [];

  const connect = async () => {
    const c = new Client(url);
    clients.push(c);
    await c.open();
    return c;
  };

  beforeEach(async () => {
    app = createApp({ passage: loadPassage() });
    await new Promise<void>((ok) => app.server.listen(0, '127.0.0.1', ok));
    url = `ws://127.0.0.1:${(app.server.address() as AddressInfo).port}/ws`;
  });

  afterEach(async () => {
    for (const c of clients.splice(0)) c.ws.terminate();
    await app.close();
  });

  it('two friends vote, both see the instruction, and a refresh restores the live state', async () => {
    const ana = await connect();
    ana.send({ type: 'create_room', name: 'Ana' });
    await ana.until(() => !!ana.welcome, 'ana welcome');
    const code = ana.welcome!.room.code;
    expect(code).toMatch(/^[A-Z]{4}$/);

    const ben = await connect();
    ben.send({ type: 'join_room', code: code.toLowerCase(), name: 'Ben' });
    await ben.until(() => !!ben.welcome, 'ben welcome');
    await ana.until(() => ana.room!.members.filter((m) => m.connected).length === 2, 'ana sees ben');
    expect(ben.welcome!.match.home.players).toHaveLength(11);
    expect(ben.frame!.phase).toBe('pre');

    ana.send({ type: 'kick_off' });
    await ben.until(() => ben.frame!.phase === 'live' && ben.frame!.tick > 4, 'ben sees play');

    ana.send({ type: 'propose', actionId: 'line.drop' });
    await ben.until(() => !!ben.room!.ballot, 'ben sees the ballot');
    const ballot = ben.room!.ballot!;
    expect(ballot.label).toBe('Drop defensive line');
    expect(ballot.threshold).toBe(2);
    expect(ben.frame!.lineHeight).toBe('high');

    // Ben votes yes, and his client retries the same vote twice.
    for (let i = 0; i < 3; i++) ben.send({ type: 'vote', ballotId: ballot.id, choice: 'yes' });
    await ana.until(() => ana.room!.instruction.lineHeight === 'deep', 'ana sees the approval');
    await ben.until(() => ben.frame!.lineHeight === 'deep', 'ben sees the instruction in a frame');
    expect(ana.room!.ballot).toBeNull();
    expect(ana.room!.lastBallot).toMatchObject({ status: 'passed', votes: { [ana.welcome!.you.memberId]: 'yes' } });
    expect(ben.errors).toEqual([]);
    const room = app.rooms.get(code)!;
    expect(room.match.appliedInstructionIds).toEqual([ballot.id]);

    // Ben refreshes: the socket drops, the match carries on, and he resumes with his identity.
    const tickAtDrop = ben.frame!.tick;
    ben.ws.close();
    await ana.until(() => ana.room!.members.find((m) => m.name === 'Ben')!.connected === false, 'ana sees ben drop');
    await ana.until(() => ana.frame!.tick > tickAtDrop + 10, 'clock keeps running');

    const ben2 = await connect();
    ben2.send({ type: 'resume', code, memberId: ben.welcome!.you.memberId, token: ben.welcome!.you.token });
    await ben2.until(() => !!ben2.welcome, 'ben resumes');
    expect(ben2.welcome!.you.name).toBe('Ben');
    expect(ben2.welcome!.room.members).toHaveLength(2);
    expect(ben2.welcome!.room.instruction).toMatchObject({ lineHeight: 'deep', decidedBy: { proposerName: 'Ana' } });
    expect(ben2.welcome!.frame).toMatchObject({ phase: 'live', lineHeight: 'deep', score: [1, 1] });
    expect(ben2.welcome!.frame.tick).toBeGreaterThan(tickAtDrop + 10);
    expect(ben2.welcome!.frame.players).toHaveLength(44);

    // Both browsers agree on score, minute, instruction and positions.
    await ben2.until(() => ben2.frame!.tick > ben2.welcome!.frame.tick, 'ben gets live frames');
    await ana.until(() => ana.frame!.tick >= ben2.frame!.tick, 'ana catches up');
    await ben2.until(() => ben2.frame!.tick >= ana.frame!.tick, 'same tick');
    expect(ben2.frame).toEqual(ana.frame);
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
    stranger.send({ type: 'kick_off' });
    await stranger.until(() => stranger.errors.length === 3, 'must join first');
    expect(stranger.errors).toEqual(['bad_identity', 'room_not_found', 'bad_request']);
    expect(app.rooms.get(code)!.match.phase).toBe('pre');

    const secondTab = await connect();
    secondTab.send({ type: 'resume', code, memberId, token });
    await secondTab.until(() => !!secondTab.welcome, 'second tab welcome');
    await ana.until(() => ana.closeCode !== null, 'first tab closed');
    expect(ana.closeCode).toBe(CLOSE_SUPERSEDED);
    // The seat stays connected: the old socket closing must not mark it offline.
    await new Promise((ok) => setTimeout(ok, 100));
    expect(app.rooms.get(code)!.members[0]!.connected).toBe(true);
    expect(app.rooms.get(code)!.members).toHaveLength(1);
  });
});
