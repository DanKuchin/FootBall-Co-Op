import { hearing, stationAt, type LinkState, type MicState, type RoomView } from '@fc/shared';
import { connection } from './connection';

// Voice between the board members. Audio goes browser to browser; the game
// server only passes the set-up messages along and never hears a word.
//
// Each browser decides who it sends its microphone to: a separate volume for
// every other member, set from where the two of them stand. Someone across
// the room is sent silence, so a private conversation at a desk stays private
// even from a listener who has tampered with their own page.

export type VoiceStatus = 'off' | 'asking' | 'on' | 'muted' | 'denied' | 'unavailable';

interface Peer {
  pc: RTCPeerConnection;
  /** Our microphone, at the volume this member should hear it. */
  gain: GainNode;
  audio: HTMLAudioElement;
  analyser: AnalyserNode | null;
  /** One side always makes the offer (the member whose id sorts first), so the two can never talk over each other. */
  initiator: boolean;
  /** Names this attempt at connecting. A message from an older attempt is ignored; a newer one starts us afresh. */
  sid: string;
  sending: number;
  /** Set-up messages are handled one at a time, in the order they arrived. */
  queue: Promise<void>;
  /** When this connection was started, to notice one that never completes. */
  since: number;
  /** Once connected: straight to them, or through a relay. */
  via?: LinkState;
}

type Signal = { sid: string; description?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit; hello?: true };

const SPEAKING = 0.02;

class Voice {
  status: VoiceStatus = 'off';
  /** Members whose voice is reaching us right now (and ourselves, when we are making sound). */
  speaking = new Set<string>();
  private listeners = new Set<() => void>();
  private ctx: AudioContext | null = null;
  private mic: MediaStream | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private mine: AnalyserNode | null = null;
  private peers = new Map<string, Peer>();
  private room: RoomView | null = null;
  private me: string | null = null;
  private timer: number | null = null;
  private lastBell = 0;
  /** How many times in a row each connection has failed to come up. */
  private attempts = new Map<string, number>();
  /** What we last told the room about each connection. */
  private told = new Map<string, LinkState>();
  /** The browser refused to play someone's voice until this page is clicked. */
  blocked = false;

  constructor() {
    connection.onRtc((from, data) => void this.onSignal(from, data as Signal));
  }

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  getStatus = (): VoiceStatus => this.status;

  private emit(): void {
    for (const fn of this.listeners) fn();
  }

  private setStatus(status: VoiceStatus): void {
    this.status = status;
    const mic: MicState = status === 'on' ? 'on' : status === 'muted' ? 'muted' : 'off';
    connection.sendQuiet({ type: 'mic', state: mic });
    this.emit();
  }

  /** Ask for the microphone and start talking to whoever else has joined. */
  async join(): Promise<void> {
    if (this.status === 'on' || this.status === 'muted' || this.status === 'asking') return;
    if (!navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection === 'undefined') {
      this.status = 'unavailable';
      return this.emit();
    }
    this.status = 'asking';
    this.emit();
    try {
      this.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch {
      this.status = 'denied';
      return this.emit();
    }
    this.ctx = new AudioContext();
    this.source = this.ctx.createMediaStreamSource(this.mic);
    this.mine = this.ctx.createAnalyser();
    this.mine.fftSize = 512;
    this.source.connect(this.mine);
    this.timer = window.setInterval(() => this.tick(), 120);
    this.setStatus('on');
    this.sync();
  }

  toggleMute(): void {
    if (this.status !== 'on' && this.status !== 'muted') return;
    const muted = this.status === 'on';
    for (const t of this.mic?.getAudioTracks() ?? []) t.enabled = !muted;
    this.setStatus(muted ? 'muted' : 'on');
    this.applyVolumes();
  }

  leave(): void {
    for (const id of [...this.peers.keys()]) this.drop(id);
    for (const t of this.mic?.getTracks() ?? []) t.stop();
    if (this.timer !== null) clearInterval(this.timer);
    void this.ctx?.close();
    this.ctx = null;
    this.mic = null;
    this.source = null;
    this.mine = null;
    this.timer = null;
    this.speaking.clear();
    this.attempts.clear();
    this.told.clear();
    this.blocked = false;
    this.setStatus('off');
  }

  /** The room as the server last described it: who is here, who has a microphone, who hears whom. */
  update(room: RoomView | null, me: string | null): void {
    const bell = room?.voice.bell;
    if (bell && Date.now() - this.lastBell > 5000 && (!this.room?.voice.bell || this.room.code !== room.code)) {
      this.lastBell = Date.now();
      this.chime();
    }
    this.room = room;
    this.me = me;
    if (!room && this.status !== 'off') return this.leave();
    // After a reconnect or a server restart the room may have forgotten our microphone: say it again.
    const mine = room?.members.find((m) => m.id === me)?.mic;
    const mic: MicState = this.status === 'on' ? 'on' : this.status === 'muted' ? 'muted' : 'off';
    if (mine !== undefined && mine !== mic && this.status !== 'asking') {
      this.told.clear();
      connection.sendQuiet({ type: 'mic', state: mic });
    }
    this.sync();
  }

  private live(): boolean {
    return (this.status === 'on' || this.status === 'muted') && !!this.ctx && !!this.room && !!this.me;
  }

  /** One connection to every other member who has joined voice, and none to anyone else. */
  private sync(): void {
    if (!this.live()) return;
    const wanted = new Set(this.room!.members.filter((m) => m.id !== this.me && m.connected && m.mic !== 'off').map((m) => m.id));
    for (const id of [...this.peers.keys()]) {
      if (wanted.has(id)) continue;
      this.drop(id);
      this.attempts.delete(id);
      this.told.delete(id);
    }
    for (const id of wanted) if (!this.peers.has(id)) this.connect(id);
    this.applyVolumes();
  }

  private connect(id: string, announce = true): Peer {
    const ctx = this.ctx!;
    const pc = new RTCPeerConnection({ iceServers: connection.ice });
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const out = ctx.createMediaStreamDestination();
    this.source!.connect(gain).connect(out);
    const audio = new Audio();
    audio.autoplay = true;
    const initiator = this.me! < id;
    const peer: Peer = { pc, gain, audio, analyser: null, initiator, sid: initiator ? Math.random().toString(36).slice(2) : '', sending: 0, queue: Promise.resolve(), since: Date.now() };
    this.peers.set(id, peer);
    const tell = (data: Omit<Signal, 'sid'>) => connection.sendQuiet({ type: 'rtc', to: id, data: { ...data, sid: peer.sid } });
    for (const track of out.stream.getAudioTracks()) pc.addTrack(track, out.stream);

    pc.ontrack = (e) => {
      const stream = e.streams[0] ?? new MediaStream([e.track]);
      audio.srcObject = stream;
      void audio.play().catch(() => {
        // Some browsers will not start sound until the page has been clicked. Say so, with a button.
        this.blocked = true;
        this.emit();
      });
      peer.analyser = ctx.createAnalyser();
      peer.analyser.fftSize = 512;
      ctx.createMediaStreamSource(stream).connect(peer.analyser);
    };
    pc.onicecandidate = (e) => {
      if (e.candidate) tell({ candidate: e.candidate.toJSON() });
    };
    pc.onconnectionstatechange = () => {
      if (this.peers.get(id) !== peer) return;
      peer.since = Date.now(); // the watchdog measures how long it has been in this state
      if (pc.connectionState === 'connected') {
        this.attempts.delete(id);
        void this.route(peer).then((via) => {
          peer.via = via;
          if (this.peers.get(id) === peer) this.tell(id, via);
        });
      } else if (pc.connectionState === 'failed') {
        this.retry(id);
      }
      this.emit();
    };
    this.tell(id, (this.attempts.get(id) ?? 0) >= 2 ? 'failed' : 'connecting');
    if (initiator) {
      peer.queue = peer.queue.then(async () => {
        try {
          await pc.setLocalDescription(await pc.createOffer());
          tell({ description: pc.localDescription!.toJSON() });
        } catch (e) {
          console.warn('voice offer failed', e);
        }
      });
    } else if (announce) {
      // "I am ready (again)": the other side makes the offer, or makes a new one if it thought we were already talking.
      tell({ hello: true });
    }
    return peer;
  }

  /** Tell the room how our connection to this member is doing, once per change. */
  private tell(id: string, state: LinkState): void {
    if (this.told.get(id) === state) return;
    this.told.set(id, state);
    connection.sendQuiet({ type: 'voice_link', to: id, state });
  }

  /** Whether the sound is going straight to them or through a relay server. */
  private async route(peer: Peer): Promise<LinkState> {
    try {
      const stats = await peer.pc.getStats();
      for (const s of stats.values()) {
        if (s.type !== 'candidate-pair' || s.state !== 'succeeded' || !(s.nominated || s.selected)) continue;
        if (stats.get(s.localCandidateId)?.candidateType === 'relay' || stats.get(s.remoteCandidateId)?.candidateType === 'relay') return 'relay';
      }
    } catch {
      // Not knowing the route is not worth an error: it is connected.
    }
    return 'direct';
  }

  /** A connection that failed or never came up: start it again, and after two tries say plainly that it is not working. */
  private retry(id: string): void {
    const n = (this.attempts.get(id) ?? 0) + 1;
    this.attempts.set(id, n);
    this.drop(id);
    if (n >= 2) this.tell(id, 'failed');
    window.setTimeout(() => this.sync(), Math.min(15_000, 500 * n * n));
  }

  /** Whether this server gave us a relay to fall back on when two networks cannot connect directly. */
  hasRelay(): boolean {
    return connection.ice.some((s) => [s.urls].flat().some((u) => u.startsWith('turn')));
  }

  /** Called from a click: start any voice the browser was holding back. */
  unblock(): void {
    this.blocked = false;
    void this.ctx?.resume();
    for (const peer of this.peers.values()) void peer.audio.play().catch(() => (this.blocked = true));
    this.emit();
  }

  private drop(id: string): void {
    const peer = this.peers.get(id);
    if (!peer) return;
    peer.pc.close();
    peer.gain.disconnect();
    peer.audio.srcObject = null;
    this.peers.delete(id);
    this.totals.delete(id);
    this.speaking.delete(id);
  }

  /**
   * Two browsers agreeing how to connect. Each message waits for the one before it: an address
   * that overtakes the description it belongs to would be lost.
   */
  private onSignal(from: string, data: Signal): Promise<void> {
    if (!this.live() || !data || typeof data !== 'object' || !this.room!.members.some((m) => m.id === from)) return Promise.resolve();
    const peer = this.peers.get(from) ?? this.connect(from, false);
    peer.queue = peer.queue.then(() => this.handle(from, peer, data).catch((e) => console.warn('voice set-up failed', e)));
    return peer.queue;
  }

  private async handle(from: string, was: Peer, data: Signal): Promise<void> {
    let peer = this.peers.get(from);
    if (!peer || peer !== was) return; // that attempt has been replaced
    const tell = (p: Peer, d: Omit<Signal, 'sid'>) => connection.sendQuiet({ type: 'rtc', to: from, data: { ...d, sid: p.sid } });
    if (data.hello) {
      if (!peer.initiator) return;
      if (peer.pc.remoteDescription) {
        // We thought we were connected to something that no longer exists: start again.
        this.drop(from);
        this.connect(from);
      } else if (peer.pc.localDescription) {
        tell(peer, { description: peer.pc.localDescription.toJSON() });
      }
      return;
    }
    if (data.description?.type === 'offer') {
      if (peer.initiator) return;
      if (peer.sid && peer.sid !== data.sid) {
        // A new attempt from their side: ours belongs to the old one.
        this.drop(from);
        peer = this.connect(from, false);
        peer.queue = peer.queue.then(() => this.handle(from, peer!, data));
        return;
      }
      peer.sid = data.sid;
      await peer.pc.setRemoteDescription(data.description);
      await peer.pc.setLocalDescription(await peer.pc.createAnswer());
      tell(peer, { description: peer.pc.localDescription!.toJSON() });
    } else if (data.description?.type === 'answer') {
      if (!peer.initiator || data.sid !== peer.sid || peer.pc.signalingState !== 'have-local-offer') return;
      await peer.pc.setRemoteDescription(data.description);
    } else if (data.candidate) {
      if (data.sid !== peer.sid || !peer.pc.remoteDescription) return;
      await peer.pc.addIceCandidate(data.candidate);
    }
  }

  /** How well each member hears us (and we them), from where everyone stands right now. */
  private volumeFor(id: string): number {
    const room = this.room;
    if (!room || !this.me) return 0;
    const place = (memberId: string) => {
      const pos = connection.positions.get(memberId) ?? room.members.find((m) => m.id === memberId)?.pos ?? [0, 0];
      return { pos, at: stationAt(pos[0], pos[1]) };
    };
    return hearing(room.voice.mode, place(this.me), place(id));
  }

  private applyVolumes(): void {
    if (!this.ctx) return;
    for (const [id, peer] of this.peers) {
      const v = this.volumeFor(id);
      peer.sending = this.status === 'on' ? v : 0;
      peer.gain.gain.setTargetAtTime(peer.sending, this.ctx.currentTime, 0.06);
      peer.audio.volume = v;
    }
  }

  private static level(a: AnalyserNode | null, buf: Float32Array<ArrayBuffer>): number {
    if (!a) return 0;
    a.getFloatTimeDomainData(buf);
    let sum = 0;
    for (const v of buf) sum += v * v;
    return Math.sqrt(sum / buf.length);
  }

  private buf = new Float32Array(new ArrayBuffer(512 * 4));

  private tick(): void {
    this.applyVolumes();
    // Keep the room's picture of our connections true, including after it has forgotten them.
    for (const [id, peer] of this.peers) {
      if (peer.pc.connectionState === 'connected') {
        if (peer.via) this.tell(id, peer.via);
      } else this.tell(id, (this.attempts.get(id) ?? 0) >= 2 ? 'failed' : 'connecting');
    }
    // A connection that has not come up in ten seconds is started again from scratch.
    for (const [id, peer] of this.peers) {
      const state = peer.pc.connectionState;
      if (state !== 'connected' && Date.now() - peer.since > (state === 'disconnected' ? 8000 : 10_000) + (peer.initiator ? 0 : 1500)) this.retry(id);
    }
    const now = new Set<string>();
    if (this.me && this.status === 'on' && Voice.level(this.mine, this.buf) > SPEAKING) now.add(this.me);
    for (const [id, peer] of this.peers) {
      if (Voice.level(peer.analyser, this.buf) > SPEAKING) now.add(id);
    }
    if (now.size !== this.speaking.size || [...now].some((id) => !this.speaking.has(id))) {
      this.speaking = now;
      this.emit();
    }
  }

  /** Who can hear us at the moment: the members we are sending more than a whisper to. */
  heardBy(): string[] {
    if (this.status !== 'on' || !this.room) return [];
    return this.room.members.filter((m) => this.peers.has(m.id) && this.volumeFor(m.id) > 0.15).map((m) => m.name);
  }

  /**
   * For the scripted check: each connection's state, how loud we are sending, and how loud what we
   * received has been since last asked (from the browser's own running total, so nothing is missed).
   */
  async report(): Promise<Record<string, { state: string; sending: number; heard: number }>> {
    const out: Record<string, { state: string; sending: number; heard: number }> = {};
    for (const [id, peer] of this.peers) {
      let energy = 0;
      let seconds = 0;
      for (const stat of (await peer.pc.getStats()).values()) {
        if (stat.type === 'inbound-rtp' && stat.kind === 'audio') {
          energy = stat.totalAudioEnergy ?? 0;
          seconds = stat.totalSamplesDuration ?? 0;
        }
      }
      const was = this.totals.get(id) ?? { energy: 0, seconds: 0 };
      this.totals.set(id, { energy, seconds });
      const dt = seconds - was.seconds;
      const name = this.room?.members.find((m) => m.id === id)?.name ?? id;
      out[name] = { state: peer.pc.connectionState, sending: Math.round(peer.sending * 100) / 100, heard: dt > 0 ? Math.round(Math.sqrt(Math.max(0, energy - was.energy) / dt) * 1000) / 1000 : 0 };
    }
    return out;
  }

  private totals = new Map<string, { energy: number; seconds: number }>();

  /** The bell: two brass notes, played on this device for whoever is in the room. */
  private chime(): void {
    try {
      const ctx = this.ctx ?? new AudioContext();
      for (const [i, hz] of [1318.5, 1046.5].entries()) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.value = hz;
        const t = ctx.currentTime + i * 0.28;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.25, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
        o.connect(g).connect(ctx.destination);
        o.start(t);
        o.stop(t + 1.2);
      }
      if (!this.ctx) window.setTimeout(() => void ctx.close(), 2500);
    } catch {
      // No sound on this device: the bell is also shown on screen.
    }
  }
}

export const voice = new Voice();

// For the browser console and the scripted voice check.
(window as unknown as { __voice?: Voice }).__voice = voice;
