import Phaser from 'phaser';
import { PITCH_LENGTH as L, PITCH_WIDTH as W, type MatchFrame, type MatchStatic } from '@fc/shared';
import { makeProjection, type Projection } from './projection';
import { SPRITE_H, makeBallTexture, makeTeamTextures, playerTextureKey } from './sprites';

// Draws confirmed match frames. The server sends ten frames a second; the
// scene renders slightly in the past and interpolates between two of them, so
// movement is smooth and every browser shows the same football.

const TICK_MS = 50;
const RENDER_DELAY_TICKS = 3;
const GRASS_A = 0x2f8f46;
const GRASS_B = 0x2a8240;
const SURROUND = 0x1f5f33;
const LINE = 0xf3f7f0;

interface Flash {
  idx: number;
  startMs: number;
}

export class PitchScene extends Phaser.Scene {
  private info!: MatchStatic;
  private proj!: Projection;
  private pitchGfx!: Phaser.GameObjects.Graphics;
  private underGfx!: Phaser.GameObjects.Graphics;
  private overGfx!: Phaser.GameObjects.Graphics;
  private sprites: Phaser.GameObjects.Image[] = [];
  private ball!: Phaser.GameObjects.Image;
  private frames: MatchFrame[] = [];
  private tickEstimate = 0;
  private lastAdopted = -1;
  private lastRun = -1;
  private flashes: Flash[] = [];
  private prevPos: number[] = [];
  private stridePhase: number[] = [];
  private ready = false;
  private pending: MatchFrame[] = [];
  private homeColor = 0xffffff;

  constructor() {
    super('pitch');
  }

  init(data: { info: MatchStatic }): void {
    this.info = data.info;
  }

  create(): void {
    makeTeamTextures(this, 'home', this.info.home.kit);
    makeTeamTextures(this, 'away', this.info.away.kit);
    makeBallTexture(this);
    this.homeColor = parseInt(this.info.home.kit.shirt.replace('#', ''), 16);

    this.pitchGfx = this.add.graphics().setDepth(-10);
    this.underGfx = this.add.graphics().setDepth(-5);
    this.overGfx = this.add.graphics().setDepth(100000);

    for (let i = 0; i < 22; i++) {
      const team = i < 11 ? this.info.home : this.info.away;
      const p = team.players[i % 11]!;
      const key = playerTextureKey(team.id, p.line === 'gk', p.captain, false);
      this.sprites.push(this.add.image(0, 0, key).setOrigin(0.5, 1));
      this.stridePhase.push(i * 37);
    }
    this.ball = this.add.image(0, 0, 'ball').setOrigin(0.5, 0.8);

    this.layout(this.scale.gameSize.width, this.scale.gameSize.height);
    this.scale.on(Phaser.Scale.Events.RESIZE, (size: Phaser.Structs.Size) => this.layout(size.width, size.height));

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
      this.lastRun = frame.run;
      this.lastAdopted = frame.adopted;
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
    if (Math.abs(diff) > 8 || frame.phase !== 'live') this.tickEstimate = frame.tick;
    else this.tickEstimate += diff * 0.12;

    // A player who has just reacted to the instruction gets a brief ring.
    if (frame.adopted !== this.lastAdopted) {
      const fresh = frame.adopted & ~this.lastAdopted;
      for (let i = 0; i < 11; i++) if (fresh & (1 << i)) this.flashes.push({ idx: i, startMs: this.time.now });
      this.lastAdopted = frame.adopted;
    }
  }

  private layout(w: number, h: number): void {
    this.proj = makeProjection(w, h);
    this.drawPitch(w, h);
  }

  private quad(g: Phaser.GameObjects.Graphics, x0: number, y0: number, x1: number, y1: number, color: number): void {
    const a = this.proj.toScreen(x0, y0);
    const b = this.proj.toScreen(x1, y0);
    const c = this.proj.toScreen(x1, y1);
    const d = this.proj.toScreen(x0, y1);
    g.fillStyle(color, 1);
    g.fillPoints([a, b, c, d].map((p) => new Phaser.Math.Vector2(Math.round(p.x), Math.round(p.y))), true);
  }

  private path(g: Phaser.GameObjects.Graphics, pts: Array<[number, number, number?]>, close = false): void {
    const out = pts.map(([x, y, z]) => {
      const p = this.proj.toScreen(x, y, z ?? 0);
      return new Phaser.Math.Vector2(Math.round(p.x) + 0.5, Math.round(p.y) + 0.5);
    });
    g.strokePoints(out, close);
  }

  private drawPitch(w: number, h: number): void {
    const g = this.pitchGfx;
    g.clear();
    g.fillStyle(0x0d1218, 1);
    g.fillRect(0, 0, w, h);

    // Stand and crowd behind the far touchline.
    const farLeft = this.proj.toScreen(-5, -5);
    const farRight = this.proj.toScreen(L + 5, -5);
    const standTop = Math.max(0, Math.round(farLeft.y) - 16);
    g.fillStyle(0x161d27, 1);
    g.fillRect(Math.round(farLeft.x) - 6, standTop, Math.round(farRight.x - farLeft.x) + 12, Math.round(farLeft.y) - standTop);
    const crowd = [0x2a3442, 0x39465a, 0x4a3038, 0x2f3d33];
    for (let row = 0; row < 4; row++) {
      for (let x = Math.round(farLeft.x) - 4; x < farRight.x + 4; x += 3) {
        const n = (x * 7 + row * 13) % 11;
        if (n < 4) continue;
        g.fillStyle(crowd[(x + row) % crowd.length]!, 1);
        g.fillRect(x, standTop + 2 + row * 3, 2, 2);
      }
    }

    this.quad(g, -5, -5, L + 5, W + 4, SURROUND);
    const stripes = 12;
    for (let i = 0; i < stripes; i++) {
      this.quad(g, (L / stripes) * i, 0, (L / stripes) * (i + 1), W, i % 2 ? GRASS_B : GRASS_A);
    }

    g.lineStyle(1, LINE, 0.9);
    this.path(g, [[0, 0], [L, 0], [L, W], [0, W]], true);
    this.path(g, [[L / 2, 0], [L / 2, W]]);
    const circle: Array<[number, number]> = [];
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      circle.push([L / 2 + Math.cos(a) * 9.15, W / 2 + Math.sin(a) * 9.15]);
    }
    this.path(g, circle);
    for (const side of [0, 1]) {
      const gx = side ? L : 0;
      const dir = side ? -1 : 1;
      this.path(g, [[gx, W / 2 - 20.16], [gx + dir * 16.5, W / 2 - 20.16], [gx + dir * 16.5, W / 2 + 20.16], [gx, W / 2 + 20.16]]);
      this.path(g, [[gx, W / 2 - 9.16], [gx + dir * 5.5, W / 2 - 9.16], [gx + dir * 5.5, W / 2 + 9.16], [gx, W / 2 + 9.16]]);
      const arc: Array<[number, number]> = [];
      for (let i = -10; i <= 10; i++) {
        const a = (i / 10) * 0.93;
        arc.push([gx + dir * (11 + Math.cos(a) * 9.15), W / 2 + Math.sin(a) * 9.15]);
      }
      this.path(g, arc);
      const spot = this.proj.toScreen(gx + dir * 11, W / 2);
      g.fillStyle(LINE, 0.9);
      g.fillRect(Math.round(spot.x), Math.round(spot.y), 1, 1);
    }
    const centre = this.proj.toScreen(L / 2, W / 2);
    g.fillStyle(LINE, 0.9);
    g.fillRect(Math.round(centre.x), Math.round(centre.y), 1, 1);

    // Goals: net first, then the frame.
    for (const side of [0, 1]) {
      const gx = side ? L : 0;
      const back = gx + (side ? 2.2 : -2.2);
      const y0 = W / 2 - 3.66;
      const y1 = W / 2 + 3.66;
      g.lineStyle(1, 0xcfd8e3, 0.45);
      this.path(g, [[gx, y0, 2.44], [back, y0, 1.6], [back, y0, 0]]);
      this.path(g, [[gx, y1, 2.44], [back, y1, 1.6], [back, y1, 0]]);
      this.path(g, [[back, y0, 1.6], [back, y1, 1.6]]);
      this.path(g, [[back, y0, 0], [back, y1, 0]]);
      g.lineStyle(1, 0xffffff, 1);
      this.path(g, [[gx, y0, 0], [gx, y0, 2.44], [gx, y1, 2.44], [gx, y1, 0]]);
    }
  }

  override update(_time: number, delta: number): void {
    const newest = this.frames[this.frames.length - 1];
    if (!newest) return;
    if (newest.phase === 'live') this.tickEstimate += delta / TICK_MS;

    // Pick the two frames around the render time.
    const renderTick = newest.phase === 'live' ? Math.min(this.tickEstimate - RENDER_DELAY_TICKS, newest.tick) : newest.tick;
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
      under.fillStyle(this.homeColor, 0.85);
      for (let y = 0; y < W; y += 3) {
        const p0 = this.proj.toScreen(lineX, y);
        const p1 = this.proj.toScreen(lineX, Math.min(W, y + 1.5));
        const x = Math.round(p0.x);
        under.fillRect(x, Math.round(p0.y), 1, Math.max(1, Math.round(p1.y - p0.y)));
      }
    }

    const owner = t < 0.5 ? a.ball[2] : b.ball[2];
    const now = this.time.now;
    const moved: number[] = [];
    for (let i = 0; i < 22; i++) {
      const x = mix(a.players[i * 2]!, b.players[i * 2]!);
      const y = mix(a.players[i * 2 + 1]!, b.players[i * 2 + 1]!);
      const s = this.proj.toScreen(x, y);
      const sx = Math.round(s.x);
      const sy = Math.round(s.y);

      under.fillStyle(0x0b2414, 0.55);
      under.fillRect(sx - 3, sy - 1, 7, 2);
      under.fillRect(sx - 2, sy + 1, 5, 1);
      if (i === owner) {
        under.lineStyle(1, 0xffffff, 0.95);
        under.strokeEllipse(sx + 0.5, sy + 0.5, 15, 7);
      }

      // Stride while moving.
      const px = this.prevPos[i * 2];
      const py = this.prevPos[i * 2 + 1];
      const speed = px === undefined || py === undefined || delta <= 0 ? 0 : Math.hypot(x - px, y - py) / (delta / 1000);
      moved.push(x, y);
      if (speed > 1.2) this.stridePhase[i]! += delta * (0.6 + speed * 0.12);
      const stride = speed > 1.2 && Math.floor(this.stridePhase[i]! / 150) % 2 === 1;
      const team = i < 11 ? this.info.home : this.info.away;
      const def = team.players[i % 11]!;
      const sprite = this.sprites[i]!;
      sprite.setTexture(playerTextureKey(team.id, def.line === 'gk', def.captain, stride));
      sprite.setPosition(sx, sy + 1);
      sprite.setDepth(sy);

      if (def.captain) {
        // Small marker above the captain's head.
        over.fillStyle(0xffd23f, 1);
        over.fillRect(sx - 2, sy - SPRITE_H - 4, 5, 1);
        over.fillRect(sx - 1, sy - SPRITE_H - 3, 3, 1);
        over.fillRect(sx, sy - SPRITE_H - 2, 1, 1);
      }
    }
    this.prevPos = moved;

    // Reaction rings.
    this.flashes = this.flashes.filter((f) => now - f.startMs < 900);
    for (const f of this.flashes) {
      const k = (now - f.startMs) / 900;
      const x = mix(a.players[f.idx * 2]!, b.players[f.idx * 2]!);
      const y = mix(a.players[f.idx * 2 + 1]!, b.players[f.idx * 2 + 1]!);
      const s = this.proj.toScreen(x, y);
      under.lineStyle(1, 0xffe27a, 1 - k);
      under.strokeEllipse(Math.round(s.x) + 0.5, Math.round(s.y) + 0.5, 12 + k * 22, 5 + k * 10);
    }

    const bs = this.proj.toScreen(mix(a.ball[0], b.ball[0]), mix(a.ball[1], b.ball[1]));
    const bx = Math.round(bs.x);
    const by = Math.round(bs.y);
    under.fillStyle(0x0b2414, 0.6);
    under.fillRect(bx - 2, by, 4, 2);
    this.ball.setPosition(bx, by);
    this.ball.setDepth(by + 0.5);
  }
}
