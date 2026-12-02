import { PITCH_LENGTH as L, PITCH_WIDTH as W, type MatchStatic } from '@fc/shared';
import { Painter, hash2, mixRgb, rgb, shade, type RGB } from './painter';
import { pixelSafe, textWidth } from './pixelFont';
import { pitchWords } from './words';
import type { Projection } from './projection';

// Paints everything that does not move: night sky, stands and crowd,
// floodlights, advertising boards, the grass, the markings and the goals.

const GRASS_A = rgb('#2f8f46');
const GRASS_B = rgb('#2a8240');
const SURROUND = rgb('#1f5f33');
const APRON = rgb('#1a2233');
const LINE = rgb('#f3f7f0');
const SKY_TOP = rgb('#070a14');
const SKY_LOW = rgb('#121a31');
const SEAT = rgb('#1a2234');
const SKIN = [rgb('#e6bf98'), rgb('#c99668'), rgb('#8f5f3c')];
const COATS = [rgb('#2b3550'), rgb('#3a2f45'), rgb('#23303a'), rgb('#4a4f5c'), rgb('#5a2f2f')];

const SURROUND_X = 6;
const SURROUND_FAR = 4.5;
const SURROUND_NEAR = 4;

export function paintStadium(proj: Projection, info: MatchStatic): HTMLCanvasElement {
  const p = new Painter(proj.viewW, proj.viewH);
  const home = rgb(info.home.kit.shirt);
  const away = rgb(info.away.kit.shirt);
  const farY = Math.round(proj.toScreen(0, -SURROUND_FAR).y);

  /** A supporter, an empty seat, or a scarf in club colours. */
  const crowd = (cx: number, cy: number, homeShare: number): RGB => {
    const h = hash2(cx, cy);
    const k = hash2(cx + 91, cy + 17);
    if (h < 0.1) return SEAT;
    if (h < 0.1 + homeShare) return shade(home, 0.75 + k * 0.4);
    if (h < 0.2 + homeShare) return shade(rgb('#e9e4d4'), 0.7 + k * 0.3);
    if (h < 0.36 + homeShare) return shade(SKIN[Math.floor(k * SKIN.length)]!, 0.85);
    return COATS[Math.floor(k * COATS.length)]!;
  };

  // Sky.
  for (let y = 0; y < p.h; y++) {
    const t = Math.min(1, y / Math.max(1, farY));
    for (let x = 0; x < p.w; x++) {
      const dither = hash2(x, y) < 0.5 ? 0.04 : -0.04;
      p.px(x, y, mixRgb(SKY_TOP, SKY_LOW, Math.max(0, Math.min(1, t + dither))));
    }
  }

  // Ground, shaded per pixel through the inverse projection so stripes follow the camera.
  for (let y = farY; y < p.h; y++) {
    for (let x = 0; x < p.w; x++) {
      const g = proj.toPitch(x + 0.5, y + 0.5);
      const n = hash2(x, y);
      let c: RGB;
      if (g.x >= 0 && g.x <= L && g.y >= 0 && g.y <= W) {
        const stripe = Math.floor(g.x / (L / 12)) % 2 === 0;
        const band = Math.floor(g.y / (W / 8)) % 2 === 0;
        c = stripe ? GRASS_A : GRASS_B;
        if (band) c = shade(c, 1.035);
        if (n < 0.05) c = shade(c, 0.9);
        else if (n > 0.96) c = shade(c, 1.1);
      } else if (g.x >= -SURROUND_X && g.x <= L + SURROUND_X && g.y <= W + SURROUND_NEAR) {
        c = n < 0.08 ? shade(SURROUND, 0.88) : SURROUND;
      } else if (g.y <= W + SURROUND_NEAR) {
        // Stands behind each goal: rows of supporters receding with the camera.
        const row = Math.floor(g.y / 1.6);
        const seat = Math.floor((g.x < 0 ? -g.x : g.x - L) / 1.1);
        const awayEnd = g.x > L;
        c = row % 2 === 0 ? shade(SEAT, 0.8) : crowd(seat + (awayEnd ? 500 : 0), row, awayEnd ? 0.08 : 0.34);
        if (awayEnd && row % 2 !== 0 && hash2(seat, row + 7) < 0.22) c = shade(away, 0.8);
        c = shade(c, 0.78);
      } else {
        c = n < 0.1 ? shade(APRON, 0.85) : APRON;
      }
      p.px(x, y, c);
    }
  }

  // Main stand along the far touchline.
  const left = Math.round(proj.toScreen(-SURROUND_X - 3, -SURROUND_FAR).x);
  const right = Math.round(proj.toScreen(L + SURROUND_X + 3, -SURROUND_FAR).x);
  const top = Math.max(7, farY - Math.round(proj.viewH * 0.17));
  const fascia = top + Math.round((farY - top) * 0.46);
  for (let y = top; y < farY; y++) {
    for (let x = left; x < right; x++) {
      if (y < top + 3) {
        p.px(x, y, y === top + 2 ? rgb('#3a4868') : rgb('#10162a'));
      } else if (y >= fascia && y < fascia + 3) {
        p.px(x, y, y === fascia + 1 && Math.floor(x / 6) % 2 === 0 ? rgb('#efe6cf') : shade(home, 0.85));
      } else {
        const row = Math.floor((y - top) / 2);
        const col = Math.floor((x + (row % 2)) / 2);
        const lit = y < fascia ? 0.62 : 0.86;
        p.px(x, y, shade(crowd(col, row, 0.36), lit));
      }
    }
  }
  // Stairways.
  for (let k = 1; k < 6; k++) {
    const x = Math.round(left + ((right - left) * k) / 6);
    p.rect(x, top + 3, 1, farY - top - 3, rgb('#0d1220'), 0.8);
  }

  // Floodlights at both ends of the stand.
  for (const lx of [left + 8, right - 9]) {
    p.rect(lx, 5, 1, top - 3, rgb('#2b3550'));
    for (let j = 0; j < 4; j++) {
      for (let i = -4; i <= 4; i++) p.px(lx + i, 1 + j, (i + j) % 2 === 0 ? rgb('#fff6c9') : rgb('#ffd97a'));
    }
    for (let j = -8; j < 18; j++) {
      for (let i = -20; i <= 20; i++) {
        const d = Math.hypot(i, (j - 2) * 1.4);
        if (d < 18 && hash2(lx + i, j + 40) < (1 - d / 18) * 0.5) p.px(lx + i, 3 + j, rgb('#fff1b8'), 0.22);
      }
    }
  }

  // Advertising boards between the stand and the pitch.
  // One of them is a bedsheet the home end painted this week: it says what they think of the board.
  const words = pitchWords();
  // The bedsheet is two boards wide: what the supporters have to say is longer in some languages than in others.
  const boards: Array<[string, number]> = [
    [info.home.name, 1],
    [words.boards.boardroom, 1],
    [words.boards.coop, 1],
    [words.boards.est, 1],
    [info.banner ?? words.boards.upThe(info.home.shortName), 2],
    [words.boards.matchday, 1],
  ];
  const units = boards.reduce((n, [, w]) => n + w, 0);
  const palettes: Array<[RGB, RGB]> = [
    [shade(home, 0.9), rgb('#efe6cf')],
    [rgb('#efe6cf'), rgb('#1b2233')],
    [rgb('#1d2c5e'), rgb('#f2c14e')],
    [rgb('#f2c14e'), rgb('#1b2233')],
  ];
  const boardY = -2.6;
  const boardH = Math.max(7, Math.round(proj.scaleAt(boardY) * 2.3));
  let at = 0;
  boards.forEach(([label, wide], i) => {
    const a = proj.toScreen((L / units) * at, boardY);
    const b = proj.toScreen((L / units) * (at + wide), boardY);
    at += wide;
    const x0 = Math.round(a.x);
    const x1 = Math.round(b.x) - 1;
    const y1 = Math.round(a.y);
    const [bg, ink] = palettes[i % palettes.length]!;
    p.rect(x0, y1 - boardH, x1 - x0, boardH, bg);
    p.rect(x0, y1 - 1, x1 - x0, 1, shade(bg, 0.7));
    p.rect(x1, y1 - boardH, 1, boardH, rgb('#0b0f18'));
    let text = pixelSafe(label, 40);
    while (text.length && textWidth(text) > x1 - x0 - 4) text = [...text].slice(0, -1).join('');
    if (boardH >= 7 && text) p.text(text, x0 + Math.floor((x1 - x0 - textWidth(text)) / 2), y1 - boardH + Math.floor((boardH - 5) / 2), ink);
  });

  // Markings.
  const S = (x: number, y: number, z = 0) => proj.toScreen(x, y, z);
  const seg = (pts: Array<[number, number]>, close = false) => p.polyline(pts.map(([x, y]) => S(x, y)), LINE, 0.92, close);
  seg([[0, 0], [L, 0], [L, W], [0, W]], true);
  seg([[L / 2, 0], [L / 2, W]]);
  const ring = (cx: number, cy: number, r: number, from: number, to: number) => {
    const pts: Array<[number, number]> = [];
    for (let i = 0; i <= 48; i++) {
      const a = from + ((to - from) * i) / 48;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    seg(pts);
  };
  ring(L / 2, W / 2, 9.15, 0, Math.PI * 2);
  for (const side of [0, 1]) {
    const gx = side ? L : 0;
    const dir = side ? -1 : 1;
    seg([[gx, W / 2 - 20.16], [gx + dir * 16.5, W / 2 - 20.16], [gx + dir * 16.5, W / 2 + 20.16], [gx, W / 2 + 20.16]]);
    seg([[gx, W / 2 - 9.16], [gx + dir * 5.5, W / 2 - 9.16], [gx + dir * 5.5, W / 2 + 9.16], [gx, W / 2 + 9.16]]);
    const mid = side ? Math.PI : 0;
    ring(gx + dir * 11, W / 2, 9.15, mid - 0.93, mid + 0.93);
    const spot = S(gx + dir * 11, W / 2);
    p.px(spot.x, spot.y, LINE);
  }
  const centre = S(L / 2, W / 2);
  p.rect(Math.round(centre.x), Math.round(centre.y), 2, 1, LINE);

  // Goals: netting first, then the frame.
  for (const side of [0, 1]) {
    const gx = side ? L : 0;
    const back = gx + (side ? 2.4 : -2.4);
    const y0 = W / 2 - 3.66;
    const y1 = W / 2 + 3.66;
    const net = (x: number, y: number): RGB | null => ((x + y) % 2 === 0 ? rgb('#dfe6ee') : null);
    p.poly([S(gx, y0, 2.44), S(gx, y1, 2.44), S(back, y1, 1.7), S(back, y0, 1.7)], net, 0.4);
    p.poly([S(back, y0, 1.7), S(back, y1, 1.7), S(back, y1, 0), S(back, y0, 0)], net, 0.5);
    p.poly([S(gx, y0, 2.44), S(back, y0, 1.7), S(back, y0, 0), S(gx, y0, 0)], net, 0.3);
    p.polyline([S(back, y0, 0), S(back, y0, 1.7), S(back, y1, 1.7), S(back, y1, 0)], rgb('#aab4c0'), 0.7);
    p.polyline([S(gx, y0, 0), S(gx, y0, 2.44), S(gx, y1, 2.44), S(gx, y1, 0)], rgb('#ffffff'));
  }

  // Corner flags.
  for (const [cx, cy] of [[0, 0], [L, 0], [0, W], [L, W]] as const) {
    const f = S(cx, cy);
    const x = Math.round(f.x);
    const y = Math.round(f.y);
    p.rect(x, y - 6, 1, 6, rgb('#d9dee6'));
    p.rect(x + 1, y - 6, 2, 2, rgb('#f2c14e'));
  }

  // Which way each side is attacking, on the apron in front of the near touchline.
  const apronY = Math.min(p.h - 7, Math.round(S(0, W + SURROUND_NEAR).y) + 3);
  // The arrows are drawn apart from the words, so they point the way of play in a right-to-left language too.
  const homeText = pixelSafe(words.attack(info.home.shortName), 30);
  const awayText = pixelSafe(words.attack(info.away.shortName), 30);
  const arrow = textWidth('>>') + 4;
  const hx = Math.round(p.w * 0.25 - (textWidth(homeText) + arrow) / 2);
  const ax = Math.round(p.w * 0.75 - (textWidth(awayText) + arrow) / 2);
  p.rect(hx - 8, apronY, 5, 5, home);
  p.text(homeText, hx, apronY, rgb('#efe6cf'));
  p.text('>>', hx + textWidth(homeText) + 4, apronY, rgb('#efe6cf'));
  p.text('<<', ax, apronY, rgb('#efe6cf'));
  p.text(awayText, ax + arrow, apronY, rgb('#efe6cf'));
  p.rect(ax + arrow + textWidth(awayText) + 3, apronY, 5, 5, away);

  return p.finish();
}
