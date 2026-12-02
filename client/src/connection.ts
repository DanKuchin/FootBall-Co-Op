import {
  CLOSE_SUPERSEDED,
  cleanName,
  normalizeRoomCode,
  type CalloutView,
  type ClientMessage,
  type ErrorCode,
  type LineHeight,
  type MatchFrame,
  type MatchPhase,
  type MatchStatic,
  type PingView,
  type RoomView,
  type ServerMessage,
} from '@fc/shared';
import { currentDict, setRoomLang, uiLang, type LobbyErrorKey } from './i18n';

// The browser's link to the room server. It sends intentions and keeps the
// last confirmed state. A dropped socket is resumed with the stored seat
// (member id + secret token), so a refresh returns to the same place.

export type Status = 'idle' | 'connecting' | 'online' | 'reconnecting' | 'superseded';

/** The slow-changing part of the match, for React. Positions go straight to the pitch. */
export interface Scoreboard {
  run: number;
  phase: MatchPhase;
  clockSec: number;
  score: [number, number];
  lineHeight: LineHeight;
  adoptedCount: number;
  /** More than 1 while a quiet spell is being skipped through. */
  speed: number;
}

export interface ConnState {
  status: Status;
  you: { memberId: string; name: string } | null;
  room: RoomView | null;
  match: MatchStatic | null;
  board: Scoreboard | null;
  /** serverNow - Date.now(), measured when the last room update arrived. */
  clockOffsetMs: number;
  /**
   * Why the first screen could not get into a room. Shown from the dictionary by
   * its key when the dictionary has it, else in the server's own words.
   */
  lobbyError: { key: LobbyErrorKey; message: string } | null;
  /** A refused action while in the room (e.g. "another vote is already open"). */
  notice: { id: number; text: string } | null;
}

interface Seat {
  memberId: string;
  token: string;
}

const seatKey = (code: string) => `fc.seat.${code}`;
const NAME_KEY = 'fc.name';

function readSeat(code: string): Seat | null {
  try {
    const raw = localStorage.getItem(seatKey(code));
    if (!raw) return null;
    const seat = JSON.parse(raw) as Seat;
    return typeof seat.memberId === 'string' && typeof seat.token === 'string' ? seat : null;
  } catch {
    return null;
  }
}

function writeSeat(code: string, seat: Seat | null): void {
  try {
    if (seat) localStorage.setItem(seatKey(code), JSON.stringify(seat));
    else localStorage.removeItem(seatKey(code));
  } catch {
    // Storage unavailable (private mode): the seat lasts for this page only.
  }
}

export function rememberedName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

export function roomCodeFromUrl(): string {
  return normalizeRoomCode(new URLSearchParams(location.search).get('room') ?? '');
}

export function hasSeat(code: string): boolean {
  return !!readSeat(code);
}

/**
 * What a refused hello means. Before a room exists the server's catch-all codes
 * each mean one thing the browser can tell apart by what it asked for.
 */
function lobbyErrorKey(hello: ClientMessage, code: ErrorCode): LobbyErrorKey {
  if (code === 'bad_request' && (hello.type === 'create_room' || hello.type === 'join_room')) {
    if (!cleanName(hello.name)) return 'bad_name';
    if (hello.type === 'create_room' && hello.demo) return 'demo_unavailable';
  }
  if (code === 'not_allowed' && hello.type === 'create_room') return 'server_full';
  return code;
}

function countBits(n: number): number {
  let c = 0;
  for (let v = n; v; v &= v - 1) c++;
  return c;
}

export class Connection {
  private state: ConnState = {
    status: 'idle',
    you: null,
    room: null,
    match: null,
    board: null,
    clockOffsetMs: 0,
    lobbyError: null,
    notice: null,
  };
  private listeners = new Set<() => void>();
  private frameListeners = new Set<(f: MatchFrame) => void>();
  private pingListeners = new Set<(p: PingView) => void>();
  private calloutListeners = new Set<(c: CalloutView) => void>();
  private rtcListeners = new Set<(from: string, data: unknown) => void>();
  /** Where everyone stands in the boardroom, as the server last said. Read by the room's canvas every frame. */
  positions = new Map<string, [number, number]>();
  /** Servers that help two browsers find each other for voice. */
  ice: RTCIceServer[] = [];
  private ws: WebSocket | null = null;
  private seat: (Seat & { code: string }) | null = null;
  private retryTimer: number | null = null;
  private retries = 0;
  private noticeSeq = 0;
  lastFrame: MatchFrame | null = null;

  getState = (): ConnState => this.state;

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  /** Every confirmed frame, for the pitch renderer. */
  onFrame(fn: (f: MatchFrame) => void): () => void {
    this.frameListeners.add(fn);
    return () => this.frameListeners.delete(fn);
  }

  /** Someone pointed at the pitch. */
  onPing(fn: (p: PingView) => void): () => void {
    this.pingListeners.add(fn);
    return () => this.pingListeners.delete(fn);
  }

  /** A goal, save or miss to announce over the pitch. */
  onCallout(fn: (c: CalloutView) => void): () => void {
    this.calloutListeners.add(fn);
    return () => this.calloutListeners.delete(fn);
  }

  /** Voice set-up from another member's browser. */
  onRtc(fn: (from: string, data: unknown) => void): () => void {
    this.rtcListeners.add(fn);
    return () => this.rtcListeners.delete(fn);
  }

  /** Send without complaint if the line is down: for chatter that is worthless a second later. */
  sendQuiet(msg: ClientMessage): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
  }

  private set(patch: Partial<ConnState>): void {
    if (patch.room) for (const m of patch.room.members) this.positions.set(m.id, m.pos);
    // The screens speak the room's language while we are in one.
    if (patch.room !== undefined) setRoomLang(patch.room ? patch.room.lang : null);
    this.state = { ...this.state, ...patch };
    for (const fn of this.listeners) fn();
  }

  /** The new room is played in the language its creator chose on the first screen. */
  createRoom(name: string, demo?: 'thursday'): void {
    this.rememberName(name);
    const lang = uiLang();
    this.open(demo ? { type: 'create_room', name, demo, lang } : { type: 'create_room', name, lang }, 'connecting');
  }

  joinRoom(code: string, name: string): void {
    this.rememberName(name);
    this.open({ type: 'join_room', code: normalizeRoomCode(code), name }, 'connecting');
  }

  /** Returns false when this browser has no seat in that room. */
  resume(code: string): boolean {
    const seat = readSeat(code);
    if (!seat) return false;
    this.seat = { code, ...seat };
    this.open({ type: 'resume', code, ...seat }, 'connecting');
    return true;
  }

  send(msg: ClientMessage): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
    else this.notify(currentDict().connection.notSent);
  }

  /** Back to the lobby. The seat stays stored, so the invite link still resumes it. */
  leave(): void {
    this.clearRetry();
    const ws = this.ws;
    this.ws = null;
    ws?.close();
    this.seat = null;
    this.lastFrame = null;
    history.replaceState(null, '', location.pathname);
    this.set({ status: 'idle', you: null, room: null, match: null, board: null, notice: null });
  }

  dismissNotice(): void {
    this.set({ notice: null });
  }

  private rememberName(name: string): void {
    try {
      localStorage.setItem(NAME_KEY, name);
    } catch {
      // ignore
    }
  }

  private notify(text: string): void {
    this.set({ notice: { id: ++this.noticeSeq, text } });
  }

  private clearRetry(): void {
    if (this.retryTimer !== null) clearTimeout(this.retryTimer);
    this.retryTimer = null;
  }

  private open(hello: ClientMessage, status: Status): void {
    this.clearRetry();
    const old = this.ws;
    this.ws = null;
    old?.close();
    this.set({ status, lobbyError: null });

    const scheme = location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${scheme}://${location.host}/ws`);
    this.ws = ws;
    let welcomed = false;

    ws.onopen = () => ws.send(JSON.stringify(hello));

    ws.onmessage = (event) => {
      if (this.ws !== ws) return;
      const msg = JSON.parse(String(event.data)) as ServerMessage;
      switch (msg.type) {
        case 'welcome': {
          welcomed = true;
          this.retries = 0;
          const code = msg.room.code;
          this.seat = { code, memberId: msg.you.memberId, token: msg.you.token };
          writeSeat(code, { memberId: msg.you.memberId, token: msg.you.token });
          if (roomCodeFromUrl() !== code) history.replaceState(null, '', `?room=${code}`);
          this.lastFrame = null;
          this.ice = msg.ice;
          this.positions.clear();
          this.set({
            status: 'online',
            you: { memberId: msg.you.memberId, name: msg.you.name },
            room: msg.room,
            match: msg.match,
            clockOffsetMs: msg.room.serverNowMs - Date.now(),
            lobbyError: null,
          });
          this.acceptFrame(msg.frame);
          break;
        }
        case 'room':
          this.set({ room: msg.room, clockOffsetMs: msg.room.serverNowMs - Date.now() });
          break;
        case 'frame':
          this.acceptFrame(msg.frame);
          break;
        case 'match':
          // A new eleven, or a clip starting or ending on the TV.
          this.lastFrame = null;
          this.set({ match: msg.match });
          this.acceptFrame(msg.frame);
          break;
        case 'ping':
          for (const fn of this.pingListeners) fn(msg.ping);
          break;
        case 'callout':
          for (const fn of this.calloutListeners) fn(msg.callout);
          break;
        case 'where':
          for (const [id, x, y] of msg.at) this.positions.set(id, [x, y]);
          break;
        case 'rtc':
          for (const fn of this.rtcListeners) fn(msg.from, msg.data);
          break;
        case 'error':
          if (msg.code === 'superseded') break; // handled on close
          if (welcomed) {
            this.notify(msg.message);
          } else {
            // The hello itself was refused. A seat the server no longer knows is useless.
            if (hello.type === 'resume' && (msg.code === 'room_not_found' || msg.code === 'bad_identity')) {
              writeSeat(hello.code, null);
            }
            this.ws = null;
            ws.close();
            this.seat = null;
            this.lastFrame = null;
            this.set({ status: 'idle', you: null, room: null, match: null, board: null, lobbyError: { key: lobbyErrorKey(hello, msg.code), message: msg.message } });
          }
          break;
      }
    };

    ws.onclose = (event) => {
      if (this.ws !== ws) return;
      this.ws = null;
      if (event.code === CLOSE_SUPERSEDED) {
        this.set({ status: 'superseded' });
        return;
      }
      if (this.seat && (welcomed || this.state.you)) {
        // Lost the line mid-session: keep showing the last state and resume.
        this.set({ status: 'reconnecting' });
        const seat = this.seat;
        const delay = Math.min(5000, 400 * 2 ** this.retries++);
        this.retryTimer = window.setTimeout(() => {
          this.open({ type: 'resume', code: seat.code, memberId: seat.memberId, token: seat.token }, 'reconnecting');
        }, delay);
        return;
      }
      if (this.state.status === 'connecting') {
        this.set({ status: 'idle', lobbyError: { key: 'unreachable', message: currentDict().errors.unreachable ?? '' } });
      }
    };
  }

  private acceptFrame(frame: MatchFrame): void {
    this.lastFrame = frame;
    for (const fn of this.frameListeners) fn(frame);
    const prev = this.state.board;
    const adoptedCount = countBits(frame.adopted);
    if (
      !prev ||
      prev.run !== frame.run ||
      prev.phase !== frame.phase ||
      Math.floor(prev.clockSec) !== Math.floor(frame.clockSec) ||
      prev.score[0] !== frame.score[0] ||
      prev.score[1] !== frame.score[1] ||
      prev.lineHeight !== frame.lineHeight ||
      prev.speed !== (frame.speed || 1) ||
      prev.adoptedCount !== adoptedCount
    ) {
      this.set({
        board: {
          run: frame.run,
          phase: frame.phase,
          clockSec: frame.clockSec,
          score: frame.score,
          lineHeight: frame.lineHeight,
          adoptedCount,
          speed: frame.speed || 1,
        },
      });
    }
  }
}

export const connection = new Connection();

// Read-only handle for the browser console and the scripted playtest.
(window as unknown as { __fc?: Connection }).__fc = connection;
