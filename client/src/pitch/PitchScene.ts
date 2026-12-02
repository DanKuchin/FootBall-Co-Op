import Phaser from 'phaser';
import {
  BUILDUP_LABEL,
  LINE_HEIGHT_LABEL,
  PITCH_LENGTH as L,
  PITCH_WIDTH as W,
  type CalloutView,
  type MatchFrame,
  type MatchStatic,
  type PingView,
} from '@fc/shared';
import { seatColorNumber } from '../seats';
import { pixelSafe, plotText, textWidth } from './pixelFont';
import { makeProjection, type Projection } from './projection';
import { SPRITE_H, makeBallTexture, makePlayerTextures, playerTextureKey } from './sprites';
import { paintStadium } from './stadium';

// Draws confirmed match frames. The server sends ten frames a second; the
// scene renders slightly in the past and interpolates between two of them, so
// movement is smooth and every browser shows the same football.

const TICK_MS = 50;
const RENDER_DELAY_TICKS = 3;
const INK = 0x0b1016;
const CREAM = 0xefe6cf;
const GOLD = 0xffd23f;
const BAD = 0xff8a7a;
const DIM = 0xb9b29c;
/** Our two centre-backs: the players this week's decisions are about. */
const CENTRE_BACKS = [2, 3];

interface Flash {
  idx: number;
  startMs: number;
}

interface Ping {
  x: number;
  y: number;
  color: number;
  name: string;
  startMs: number;
}

interface Banner {
  lines: Array<{ text: string; scale: number; color: number }>;
  startMs: number;
  durMs: number;
  blink: boolean;
  /** Screen anchor (centre of the block). */
  x: number;
  y: number;
}

export interface PitchSceneOptions {
  info: MatchStatic;
  /** The viewer clicked the pitch at this spot (metres). */
  onPoint(x: number, y: number): void;
  memberName(memberId: string): string;
}

export class PitchScene extends Phaser.Scene {
  private opts!: PitchSceneOptions;
  private info!: MatchStatic;
  private proj!: Projection;
  private backdrop: Phaser.GameObjects.Image | null = null;
  private backdropSeq = 0;
  private underGfx!: Phaser.GameObjects.Graphics;
  private overGfx!: Phaser.GameObjects.Graphics;
  private sprites: Phaser.GameObjects.Image[] = [];
  private ball!: Phaser.GameObjects.Image;
  private frames: MatchFrame[] = [];
  private tickEstimate = 0;
  private lastAdopted = -1;
  private lastRun = -1;
  private lastLineHeight = '';
  private lastBuildup = '';
  private lineX = 0;
  private ghost: { x: number; startMs: number } | null = null;
  private flashes: Flash[] = [];
  private pings: Ping[] = [];
  private banners: Banner[] = [];
  private trail: Array<{ x: number; y: number }> = [];
  private prevPos: number[] = [];
  private stridePhase: number[] = [];
  private ready = false;
  private pending: MatchFrame[] = [];
  private homeColor = 0xffffff;

  constructor() {
    super('pitch');
  }

  init(data: PitchSceneOptions): void {
    this.opts = data;
    this.info = data.info;
  }

  create(): void {
    makePlayerTextures(this, this.info);
    makeBallTexture(this);
    this.homeColor = parseInt(this.info.home.kit.shirt.replace('#', ''), 16);

    this.underGfx = this.add.graphics().setDepth(-5);
    this.overGfx = this.add.graphics().setDepth(100000);

    for (let i = 0; i < 22; i++) {
      this.sprites.push(this.add.image(0, 0, playerTextureKey(i, false)).setOrigin(0.5, 1));
      this.stridePhase.push(i * 37);
    }
    this.ball = this.add.image(0, 0, 'ball').setOrigin(0.5, 0.8);

    this.layout(this.scale.gameSize.width, this.scale.gameSize.height);
    this.scale.on(Phaser.Scale.Events.RESIZE, (size: Phaser.Structs.Size) => this.layout(size.width, size.height));

    // Click the pitch to point something out to the rest of the board.
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      const g = this.proj.toPitch(pointer.x, pointer.y);
      if (g.x < -3 || g.x > L + 3 || g.y < -3 || g.y > W + 3) return;
      this.opts.onPoint(Phaser.Math.Clamp(g.x, 0, L), Phaser.Math.Clamp(g.y, 0, W));
    });

    this.ready = true;
    for (const f of this.pending.splice(0)) this.pushFrame(f);
  }

  pushFrame(frame: MatchFrame): void {
    if (!this.ready) {
      this.pending.push(frame);
      return;
    }
    if (frame.run !== this.lastRun) {
      // New passage (or first frame): forget everything from the old one.
      this.frames = [];
      this.flashes = [];
      this.banners = [];
      this.trail = [];
      this.ghost = null;
      this.lastRun = frame.run;
      this.lastAdopted = frame.adopted;
      this.lastLineHeight = frame.lineHeight;
      this.lastBuildup = frame.buildup;
      this.tickEstimate = frame.tick;
      this.prevPos = [];
    }
    const last = this.frames[this.frames.length - 1];
    if (last && frame.tick < last.tick) return;
    if (last && frame.tick === last.tick) this.frames[this.frames.length - 1] = frame;
    else this.frames.push(frame);
    if (this.frames.length > 40) this.frames.splice(0, this.frames.length - 40);

    // Follow the server clock gently; jump only if we are far off (tab was asleep).
    const diff = frame.tick - this.tickEstimate;
    // While the match is being skipped through, ticks arrive several at a time.
    if (Math.abs(diff) > 8 * (frame.speed || 1) || frame.phase !== 'live') this.tickEstimate = frame.tick;
    else this.tickEstimate += diff * 0.12;

    if (frame.lineHeight !== this.lastLineHeight || frame.buildup !== this.lastBuildup) {
      // A new instruction: remember where the line stood, and say what was sent.
      const shape = frame.lineHeight !== this.lastLineHeight;
      this.lastLineHeight = frame.lineHeight;
      this.lastBuildup = frame.buildup;
      this.lastAdopted = frame.adopted;
      if (shape) this.ghost = { x: this.lineX, startMs: this.time.now };
      this.banners.push({
        lines: [
          { text: shape ? LINE_HEIGHT_LABEL[frame.lineHeight] : BUILDUP_LABEL[frame.buildup], scale: 3, color: GOLD },
          { text: 'INSTRUCTION SENT TO THE PLAYERS', scale: 1, color: CREAM },
        ],
        startMs: this.time.now,
        durMs: 3200,
        blink: false,
        x: this.proj.viewW / 2,
        y: this.proj.toScreen(L / 2, 8).y,
      });
    } else if (frame.adopted !== this.lastAdopted) {
      // A player who has just reacted to the instruction gets a brief ring.
      const fresh = frame.adopted & ~this.lastAdopted;
      for (let i = 0; i < 11; i++) if (fresh & (1 << i)) this.flashes.push({ idx: i, startMs: this.time.now });
      this.lastAdopted = frame.adopted;
    }
  }

  addPing(ping: PingView): void {
    if (!this.ready) return;
    this.pings.push({
      x: ping.x,
      y: ping.y,
      color: seatColorNumber(ping.seat),
      name: pixelSafe(this.opts.memberName(ping.memberId), 10),
      startMs: this.time.now,
    });
    if (this.pings.length > 12) this.pings.shift();
  }

  addCallout(c: CalloutView): void {
    if (!this.ready || c.run !== this.lastRun) return;
    if (c.kind === 'duel' || c.kind === 'ref') {
      // One of our centre-backs has just won or lost a duel, or the referee has blown: say so where it happened.
      const f = this.frames[this.frames.length - 1];
      if (!f || !c.text) return;
      const at = c.player >= 0 ? this.proj.toScreen(f.players[c.player * 2]!, f.players[c.player * 2 + 1]!, 6) : this.proj.toScreen(f.ball[0], f.ball[1], 6);
      this.banners.push({
        lines: [{ text: pixelSafe(c.text, 40), scale: 1, color: c.kind === 'ref' ? CREAM : c.good ? GOLD : BAD }],
        startMs: this.time.now,
        durMs: c.kind === 'ref' ? 2200 : 2600,
        blink: false,
        x: at.x,
        y: at.y - 6,
      });
      return;
    }
    const team = c.team === 'home' ? this.info.home : this.info.away;
    const player = team.players[c.player % 11];
    const name = pixelSafe(player?.name ?? '', 12);
    // Shots are aimed at the other side's goal.
    const goalX = c.team === 'home' ? L : 0;
    if (c.kind === 'goal') {
      this.banners.push({
        lines: [
          { text: 'GOAL!', scale: 5, color: GOLD },
          { text: `${name}  ${team.shortName}`, scale: 2, color: CREAM },
        ],
        startMs: this.time.now,
        durMs: 4200,
        blink: true,
        x: this.proj.viewW / 2,
        y: this.proj.toScreen(L / 2, 22).y,
      });
      return;
    }
    const at = this.proj.toScreen(goalX + (goalX ? -9 : 9), W / 2, 5);
    this.banners.push({
      lines: [
        { text: { save: 'SAVED', parry: 'PUSHED AWAY', post: 'OFF THE POST', blocked: 'BLOCKED', wide: 'OFF TARGET' }[c.kind] ?? 'OFF TARGET', scale: 2, color: CREAM },
        { text: name, scale: 1, color: CREAM },
      ],
      startMs: this.time.now,
      durMs: 1900,
      blink: false,
      x: at.x,
      y: at.y,
    });
  }

  private layout(w: number, h: number): void {
    this.proj = makeProjection(w, h);
    const key = `stadium-${++this.backdropSeq}`;
    this.textures.addCanvas(key, paintStadium(this.proj, this.info));
    const old = this.backdrop;
    this.backdrop = this.add.image(0, 0, key).setOrigin(0, 0).setDepth(-10);
    if (old) {
      const oldKey = old.texture.key;
      old.destroy();
      this.textures.remove(oldKey);
    }
  }

  private text(g: Phaser.GameObjects.Graphics, text: string, x: number, y: number, scale: number, color: number, alpha = 1): void {
    g.fillStyle(color, alpha);
    plotText(text, Math.round(x), Math.round(y), scale, (px, py, size) => g.fillRect(px, py, size, size));
  }

  /** A small plate with text, centred on x. */
  private label(g: Phaser.GameObjects.Graphics, text: string, cx: number, y: number, color: number, bg = INK, bgAlpha = 0.85): void {
    const w = textWidth(text);
    const x = Math.round(Phaser.Math.Clamp(cx - w / 2, 3, this.proj.viewW - w - 3));
    g.fillStyle(bg, bgAlpha);
    g.fillRect(x - 2, y - 2, w + 4, 9);
    this.text(g, text, x, y, 1, color);
  }

  override update(_time: number, delta: number): void {
    const newest = this.frames[this.frames.length - 1];
    if (!newest) return;
    const speed = newest.speed || 1;
    if (newest.phase === 'live') this.tickEstimate += (delta / TICK_MS) * speed;

    // Pick the two frames around the render time.
    const renderTick = newest.phase === 'live' ? Math.min(this.tickEstimate - RENDER_DELAY_TICKS * speed, newest.tick) : newest.tick;
    let a = this.frames[0]!;
    let b = a;
    for (let i = this.frames.length - 1; i >= 0; i--) {
      if (this.frames[i]!.tick <= renderTick) {
        a = this.frames[i]!;
        b = this.frames[Math.min(i + 1, this.frames.length - 1)]!;
        break;
      }
    }
    const span = b.tick - a.tick;
    const t = span > 0 ? Phaser.Math.Clamp((renderTick - a.tick) / span, 0, 1) : 0;
    const mix = (u: number, v: number) => u + (v - u) * t;
    const now = this.time.now;
    const P = this.proj;

    const under = this.underGfx;
    const over = this.overGfx;
    under.clear();
    over.clear();

    // Our back line, drawn on the grass so the instruction is easy to read.
    let lineX = 0;
    let defenders = 0;
    for (let i = 0; i < 11; i++) {
      if (this.info.home.players[i]!.line !== 'def') continue;
      lineX += mix(a.players[i * 2]!, b.players[i * 2]!);
      defenders++;
    }
    if (defenders) {
      lineX /= defenders;
      this.lineX = lineX;
      this.dashes(under, lineX, this.homeColor, 0.9);
    }

    // Where the line stood when the last instruction went out, fading away.
    if (this.ghost) {
      const k = (now - this.ghost.startMs) / 12000;
      if (k >= 1) this.ghost = null;
      else {
        const alpha = 0.75 * (1 - k);
        this.dashes(under, this.ghost.x, CREAM, alpha);
        const from = P.toScreen(this.ghost.x, W / 2);
        const to = P.toScreen(lineX, W / 2);
        const gap = Math.abs(to.x - from.x);
        if (gap > 14) {
          const glyph = to.x < from.x ? '<' : '>';
          const count = Math.min(6, Math.floor(gap / 8));
          const drift = ((now / 120) % 8) * (to.x < from.x ? -1 : 1);
          for (let i = 0; i < count; i++) {
            const x = Math.min(from.x, to.x) + ((i + 0.5) * gap) / count + drift * 0.5;
            this.text(under, glyph, x - 1, from.y - 2, 1, GOLD, alpha);
          }
        }
      }
    }

    // Pings: rings on the grass now, pins and names later (above the players).
    this.pings = this.pings.filter((p) => now - p.startMs < 4500);
    for (const p of this.pings) {
      const age = now - p.startMs;
      const s = P.toScreen(p.x, p.y);
      const sx = Math.round(s.x);
      const sy = Math.round(s.y);
      for (const offset of [0, 600]) {
        const k = ((age + offset) % 1200) / 1200;
        under.lineStyle(1, p.color, (1 - k) * Math.min(1, (4500 - age) / 600));
        under.strokeEllipse(sx + 0.5, sy + 0.5, 6 + k * 26, 3 + k * 12);
      }
      under.fillStyle(p.color, 1);
      under.fillRect(sx - 1, sy, 3, 1);
    }

    const owner = t < 0.5 ? a.ball[2] : b.ball[2];
    const moved: number[] = [];
    for (let i = 0; i < 22; i++) {
      const x = mix(a.players[i * 2]!, b.players[i * 2]!);
      const y = mix(a.players[i * 2 + 1]!, b.players[i * 2 + 1]!);
      const s = P.toScreen(x, y);
      const sx = Math.round(s.x);
      const sy = Math.round(s.y);

      under.fillStyle(0x0b2414, 0.55);
      under.fillRect(sx - 3, sy - 1, 7, 2);
      under.fillRect(sx - 2, sy + 1, 5, 1);
      if (i === owner) {
        under.lineStyle(1, 0xffffff, 0.95);
        under.strokeEllipse(sx + 0.5, sy + 0.5, 15, 7);
      }

      // Stride while moving: one frame, mirrored for the other leg.
      const px = this.prevPos[i * 2];
      const py = this.prevPos[i * 2 + 1];
      const speed = px === undefined || py === undefined || delta <= 0 ? 0 : Math.hypot(x - px, y - py) / (delta / 1000);
      moved.push(x, y);
      const running = speed > 1.2;
      if (running) this.stridePhase[i]! += delta * (0.6 + speed * 0.12);
      const step = Math.floor(this.stridePhase[i]! / 150) % 2;
      const sprite = this.sprites[i]!;
      sprite.setTexture(playerTextureKey(i, running));
      sprite.setFlipX(running && step === 1);
      sprite.setPosition(sx, sy + 1);
      sprite.setDepth(sy);

      const team = i < 11 ? this.info.home : this.info.away;
      const def = team.players[i % 11]!;
      let head = sy - SPRITE_H - 2;
      if (def.captain) {
        over.fillStyle(GOLD, 1);
        over.fillRect(sx - 2, head - 2, 5, 1);
        over.fillRect(sx - 1, head - 1, 3, 1);
        over.fillRect(sx, head, 1, 1);
        head -= 4;
      }
      if (i === owner) this.label(over, `${def.number} ${pixelSafe(def.name, 11)}`, sx, head - 6, CREAM);
      // Our centre-backs always carry their names, so a watcher knows who just won or lost a duel.
      else if (CENTRE_BACKS.includes(i)) this.label(over, pixelSafe(def.name, 11), sx, head - 6, DIM, INK, 0.55);
    }
    this.prevPos = moved;

    // Reaction rings.
    this.flashes = this.flashes.filter((f) => now - f.startMs < 900);
    for (const f of this.flashes) {
      const k = (now - f.startMs) / 900;
      const s = P.toScreen(mix(a.players[f.idx * 2]!, b.players[f.idx * 2]!), mix(a.players[f.idx * 2 + 1]!, b.players[f.idx * 2 + 1]!));
      under.lineStyle(1, 0xffe27a, 1 - k);
      under.strokeEllipse(Math.round(s.x) + 0.5, Math.round(s.y) + 0.5, 12 + k * 22, 5 + k * 10);
    }

    // Ball: shadow stays on the grass, the ball rises with its height.
    const bx = mix(a.ball[0], b.ball[0]);
    const by = mix(a.ball[1], b.ball[1]);
    const bz = mix(a.ball[3] ?? 0, b.ball[3] ?? 0);
    const ground = P.toScreen(bx, by);
    const air = P.toScreen(bx, by, bz);
    const gx = Math.round(ground.x);
    const gy = Math.round(ground.y);
    const ax = Math.round(air.x);
    const ay = Math.round(air.y);
    under.fillStyle(0x0b2414, 0.6);
    under.fillRect(gx - 2, gy, 4, 2);
    if (owner < 0 && newest.phase === 'live') {
      this.trail.push({ x: ax, y: ay });
      if (this.trail.length > 7) this.trail.shift();
    } else this.trail = [];
    this.trail.forEach((p, i) => {
      over.fillStyle(0xffffff, 0.08 + (i / this.trail.length) * 0.3);
      over.fillRect(p.x, p.y - 1, 1, 1);
    });
    this.ball.setPosition(ax, ay);
    this.ball.setDepth(gy + 0.5);

    // Ping pins and names, above the players.
    for (const p of this.pings) {
      const age = now - p.startMs;
      const s = P.toScreen(p.x, p.y);
      const sx = Math.round(s.x);
      const sy = Math.round(s.y);
      const bob = Math.round(Math.sin(age / 180) * 1.5);
      over.fillStyle(INK, 1);
      over.fillRect(sx - 1, sy - 13 + bob, 3, 13 - bob);
      over.fillRect(sx - 3, sy - 17 + bob, 7, 6);
      over.fillStyle(p.color, 1);
      over.fillRect(sx, sy - 12 + bob, 1, 12 - bob);
      over.fillRect(sx - 2, sy - 16 + bob, 5, 4);
      if (p.name) this.label(over, p.name, sx, sy - 27 + bob, p.color);
    }

    // Banners (goal, save, new instruction).
    this.banners = this.banners.filter((bn) => now - bn.startMs < bn.durMs);
    // The biggest news gets its place first; anything it would cover moves clear of it, so a
    // result (SAVED, GOAL) and the duel that led to it can both be read.
    const placed: Array<{ x: number; y: number; w: number; h: number }> = [];
    const order = [...this.banners].sort((a, c) => c.lines[0]!.scale - a.lines[0]!.scale || a.startMs - c.startMs);
    for (const bn of order) {
      const age = now - bn.startMs;
      const widths = bn.lines.map((l) => textWidth(l.text, l.scale));
      const boxW = Math.max(...widths) + 12;
      const boxH = bn.lines.reduce((sum, l) => sum + l.scale * 5 + 4, 0) + 6;
      const x = Math.round(Phaser.Math.Clamp(bn.x - boxW / 2, 2, P.viewW - boxW - 2));
      let y = Math.round(Phaser.Math.Clamp(bn.y - boxH / 2, 2, P.viewH - boxH - 2));
      for (let tries = 0; tries < 6; tries++) {
        const hit = placed.find((r) => x < r.x + r.w + 2 && x + boxW + 2 > r.x && y < r.y + r.h + 2 && y + boxH + 2 > r.y);
        if (!hit) break;
        const below = hit.y + hit.h + 3;
        y = below + boxH <= P.viewH - 2 ? below : hit.y - boxH - 3;
      }
      placed.push({ x, y, w: boxW, h: boxH });
      if (bn.blink && age < 1400 && Math.floor(age / 140) % 2 === 1) continue;
      over.fillStyle(INK, 0.88);
      over.fillRect(x, y, boxW, boxH);
      over.fillStyle(bn.lines[0]!.color, 1);
      over.fillRect(x, y, boxW, 1);
      over.fillRect(x, y + boxH - 1, boxW, 1);
      let ty = y + 5;
      bn.lines.forEach((l, i) => {
        this.text(over, l.text, x + (boxW - widths[i]!) / 2, ty, l.scale, l.color);
        ty += l.scale * 5 + 4;
      });
    }
  }

  /** A dashed line across the pitch at a fixed x. */
  private dashes(g: Phaser.GameObjects.Graphics, x: number, color: number, alpha: number): void {
    g.fillStyle(color, alpha);
    for (let y = 0; y < W; y += 3) {
      const p0 = this.proj.toScreen(x, y);
      const p1 = this.proj.toScreen(x, Math.min(W, y + 1.5));
      g.fillRect(Math.round(p0.x), Math.round(p0.y), 1, Math.max(1, Math.round(p1.y - p0.y)));
    }
  }
}
