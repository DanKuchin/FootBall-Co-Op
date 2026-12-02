import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { randomInt } from 'node:crypto';
import { WebSocketServer, type WebSocket } from 'ws';
import {
  CLOSE_SUPERSEDED,
  PROTOCOL_VERSION,
  TICKS_PER_SECOND,
  isLang,
  normalizeRoomCode,
  type ClientMessage,
  type ErrorCode,
  type Lang,
  type ServerMessage,
} from '@fc/shared';
import { Room, RoomError, langOfSave, type Member, type RoomWorld } from './room';
import { IncompatibleSave } from './saves';
import type { SaveStore } from './store';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const CODE_LENGTH = 4;
const HEARTBEAT_MS = 15_000;
const SWEEP_MS = 60_000;
/** Rooms with nobody connected stay in memory this long. */
const EMPTY_ROOM_TTL_MS = 60 * 60 * 1000;
const MAX_ROOMS = 200;

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.map': 'application/json',
};

interface Session {
  room: Room;
  member: Member;
}

export interface AppOptions {
  /** The scenario, the staff's numbers and the reports built from them, in the language a room gets when it asks for none (English). */
  world: RoomWorld;
  /** The same for each language a room can be created in (`buildWorlds`). A language that is missing here is played in `world`. */
  worlds?: Partial<Record<Lang, RoomWorld>>;
  /** Where saves live. Without one, rooms are lost when the server stops. */
  store?: SaveStore;
  /** Built client to serve (client/dist). Optional: in development Vite serves the client. */
  staticDir?: string;
  now?: () => number;
  /**
   * Saved weeks a new room can start from, by name. A week saved in another language is kept under
   * `<name>.<lang>` ("thursday.he"); a room in that language starts from it, and from the plain one if there is none.
   */
  demos?: Record<string, unknown>;
  /** Servers that help two browsers reach each other for voice (STUN, and TURN for strict networks). */
  ice?: Array<{ urls: string | string[]; username?: string; credential?: string }>;
}

export interface App {
  server: Server;
  rooms: Map<string, Room>;
  close(): Promise<void>;
}

export function createApp(opts: AppOptions): App {
  const now = opts.now ?? Date.now;
  const rooms = new Map<string, Room>();
  const sockets = new Map<Room, Map<string, WebSocket>>();
  const sessions = new WeakMap<WebSocket, Session>();
  const alive = new WeakMap<WebSocket, boolean>();
  const staticDir = opts.staticDir && existsSync(opts.staticDir) ? resolve(opts.staticDir) : null;

  /** The world a room in this language lives in. */
  const worldFor = (lang: Lang): RoomWorld => opts.worlds?.[lang] ?? opts.world;

  // What this file says before a browser has a room is said before it has a language: it stays in
  // English, and the client words it from the error's code. Everything said to someone inside a room
  // comes from that room's phrasebook, including the few things this file says to them.

  const server = createServer((req, res) => handleHttp(req, res));
  // Big enough for the voice set-up two browsers exchange through us; everything else is tiny.
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 16 * 1024 });

  function send(ws: WebSocket, msg: ServerMessage): void {
    if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg));
  }

  function sendError(ws: WebSocket, code: ErrorCode, message: string): void {
    send(ws, { type: 'error', code, message });
  }

  function broadcast(room: Room, msg: ServerMessage): void {
    const data = JSON.stringify(msg);
    for (const ws of sockets.get(room)?.values() ?? []) {
      if (ws.readyState === ws.OPEN) ws.send(data);
    }
  }

  /** Each member gets their own view: the reports on their desk are theirs alone. */
  function broadcastRoom(room: Room): void {
    const t = now();
    for (const [memberId, ws] of sockets.get(room) ?? []) send(ws, { type: 'room', room: room.view(t, memberId) });
  }

  const unsaved = new Set<Room>();
  function flush(): void {
    if (!opts.store) return;
    for (const room of unsaved) opts.store.save(room.toSave(), now());
    unsaved.clear();
  }

  function adopt(room: Room): void {
    rooms.set(room.code, room);
    sockets.set(room, new Map());
    room.setListener({
      roomChanged: () => broadcastRoom(room),
      frame: (frame) => broadcast(room, { type: 'frame', frame }),
      ping: (ping) => broadcast(room, { type: 'ping', ping }),
      callout: (callout) => broadcast(room, { type: 'callout', callout }),
      matchChanged: (match, frame) => broadcast(room, { type: 'match', match, frame }),
      dirty: () => unsaved.add(room),
      where: (at) => broadcast(room, { type: 'where', at }),
    });
  }

  /** A room in memory, or one brought back from its save. Throws RoomError if the save cannot be opened. */
  function findRoom(code: string): Room | null {
    const live = rooms.get(code);
    if (live) return live;
    const save = opts.store?.load(code);
    if (!save) return null;
    try {
      // A room comes back in the language it was played in: the texts in its save are in that language.
      const room = Room.fromSave(save, worldFor(langOfSave(save)), now());
      adopt(room);
      return room;
    } catch (e) {
      if (e instanceof IncompatibleSave) throw new RoomError('save_incompatible', e.message);
      console.error(`could not restore room ${code}`, e);
      throw new RoomError('save_incompatible', 'This room\'s save could not be read.');
    }
  }

  function createRoom(lang: Lang, demo?: string): Room {
    if (rooms.size >= MAX_ROOMS) throw new RoomError('not_allowed', 'The server is full. Try again later.');
    let code = '';
    do {
      code = Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');
    } while (rooms.has(code) || opts.store?.has(code));
    const template = demo === undefined ? null : (opts.demos?.[`${demo}.${lang}`] ?? opts.demos?.[demo]);
    const world = worldFor(lang);
    if (demo !== undefined && !template) throw new RoomError('bad_request', 'That demo is not available on this server.');
    let room: Room;
    try {
      room = template ? Room.fromTemplate(template, code, world, now()) : new Room(code, world, now());
    } catch (e) {
      if (e instanceof IncompatibleSave) throw new RoomError('save_incompatible', `The demo could not be opened. ${e.message}`);
      throw e;
    }
    adopt(room);
    return room;
  }

  function attach(ws: WebSocket, room: Room, member: Member): void {
    const map = sockets.get(room)!;
    const previous = map.get(member.id);
    if (previous && previous !== ws) {
      // The same member opened the room somewhere else: the newest tab wins.
      sessions.delete(previous);
      sendError(previous, 'superseded', room.t.errors.superseded);
      previous.close(CLOSE_SUPERSEDED, 'superseded');
    }
    map.set(member.id, ws);
    sessions.set(ws, { room, member });
    // Snapshot first, then mark connected so everyone (including this socket) gets the roster.
    const screen = room.screen();
    send(ws, {
      type: 'welcome',
      protocol: PROTOCOL_VERSION,
      you: { memberId: member.id, token: member.token, name: member.name },
      room: room.view(now(), member.id),
      match: screen.match,
      frame: screen.frame,
      ice: opts.ice ?? [],
    });
    if (member.connected) broadcastRoom(room);
    else room.setConnected(member.id, true, now());
  }

  function onHello(ws: WebSocket, msg: ClientMessage): void {
    if (msg.type === 'create_room') {
      if (typeof msg.name !== 'string') throw new RoomError('bad_request', 'Enter a display name.');
      const room = createRoom(isLang(msg.lang) ? msg.lang : 'en', typeof msg.demo === 'string' ? msg.demo : undefined);
      try {
        attach(ws, room, room.addMember(msg.name));
      } catch (e) {
        rooms.delete(room.code);
        sockets.delete(room);
        throw e;
      }
      return;
    }
    if (msg.type === 'join_room' || msg.type === 'resume') {
      if (typeof msg.code !== 'string') throw new RoomError('bad_request', 'Enter a room code.');
      const room = findRoom(normalizeRoomCode(msg.code));
      if (!room) throw new RoomError('room_not_found', 'That room does not exist any more.');
      if (msg.type === 'join_room') {
        if (typeof msg.name !== 'string') throw new RoomError('bad_request', 'Enter a display name.');
        attach(ws, room, room.addMember(msg.name));
      } else {
        if (typeof msg.memberId !== 'string' || typeof msg.token !== 'string') {
          throw new RoomError('bad_identity', 'This browser is not a member of that room.');
        }
        attach(ws, room, room.authenticate(msg.memberId, msg.token));
      }
      return;
    }
    throw new RoomError('bad_request', 'Create or join a room first.');
  }

  wss.on('connection', (ws) => {
    alive.set(ws, true);
    ws.on('pong', () => alive.set(ws, true));
    ws.on('error', () => ws.terminate());
    ws.on('message', (data, isBinary) => {
      const said = sessions.get(ws)?.room.t.errors;
      if (isBinary) return sendError(ws, 'bad_request', said?.textOnly ?? 'Text messages only.');
      let msg: ClientMessage;
      try {
        msg = JSON.parse(String(data));
        if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') throw new Error('shape');
      } catch {
        return sendError(ws, 'bad_request', said?.malformed ?? 'Malformed message.');
      }
      try {
        const session = sessions.get(ws);
        if (!session) onHello(ws, msg);
        else if (msg.type === 'rtc') {
          // Voice set-up goes from one member's browser to another's, and nowhere else. The server never hears the audio.
          const peer = typeof msg.to === 'string' && msg.to !== session.member.id ? sockets.get(session.room)?.get(msg.to) : undefined;
          if (peer) send(peer, { type: 'rtc', from: session.member.id, data: msg.data });
        } else session.room.handle(session.member.id, msg, now());
      } catch (e) {
        if (e instanceof RoomError) sendError(ws, e.code, e.message);
        else {
          console.error('unhandled error handling message', e);
          sendError(ws, 'bad_request', sessions.get(ws)?.room.t.errors.somethingWrong ?? 'Something went wrong.');
        }
      }
    });
    ws.on('close', () => {
      const session = sessions.get(ws);
      if (!session) return;
      const map = sockets.get(session.room);
      if (map?.get(session.member.id) === ws) {
        map.delete(session.member.id);
        session.room.setConnected(session.member.id, false, now());
      }
    });
  });

  const tickTimer = setInterval(() => {
    const t = now();
    for (const room of rooms.values()) room.advance(t);
    flush();
  }, 1000 / TICKS_PER_SECOND);

  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (alive.get(ws) === false) {
        ws.terminate();
        continue;
      }
      alive.set(ws, false);
      ws.ping();
    }
  }, HEARTBEAT_MS);

  const sweep = setInterval(() => {
    const t = now();
    for (const [code, room] of rooms) {
      // With a store the save stays on disk; this only frees memory.
      if (room.connectedCount() === 0 && t - room.lastActiveMs > EMPTY_ROOM_TTL_MS) {
        rooms.delete(code);
        sockets.delete(room);
      }
    }
  }, SWEEP_MS);

  function handleHttp(req: IncomingMessage, res: ServerResponse): void {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (url.pathname === '/healthz') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true, rooms: rooms.size }));
      return;
    }
    if (!staticDir || (req.method !== 'GET' && req.method !== 'HEAD')) {
      res.writeHead(404, { 'content-type': 'text/plain' });
      res.end(staticDir ? 'Not found' : 'Client not built. Run "npm run build", or use "npm run dev".');
      return;
    }
    let rel: string;
    try {
      rel = normalize(decodeURIComponent(url.pathname));
    } catch {
      res.writeHead(400).end();
      return;
    }
    let file = join(staticDir, rel);
    if (file !== staticDir && !file.startsWith(staticDir + sep)) {
      res.writeHead(403).end();
      return;
    }
    const isFile = (f: string) => existsSync(f) && statSync(f).isFile();
    if (!isFile(file)) {
      // Asset paths 404; anything else is the single-page app.
      if (extname(rel)) {
        res.writeHead(404, { 'content-type': 'text/plain' });
        res.end('Not found');
        return;
      }
      file = join(staticDir, 'index.html');
    }
    const immutable = rel.startsWith(`${sep}assets${sep}`);
    res.writeHead(200, {
      'content-type': MIME[extname(file)] ?? 'application/octet-stream',
      'cache-control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache',
    });
    if (req.method === 'HEAD') res.end();
    else createReadStream(file).pipe(res);
  }

  return {
    server,
    rooms,
    close: () =>
      new Promise<void>((done) => {
        clearInterval(tickTimer);
        clearInterval(heartbeat);
        clearInterval(sweep);
        for (const room of rooms.values()) unsaved.add(room);
        flush();
        for (const ws of wss.clients) ws.terminate();
        wss.close(() => server.close(() => done()));
      }),
  };
}
