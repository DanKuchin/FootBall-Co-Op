import { BOARDROOM } from '@fc/shared';
import { FACES } from '../PixelAvatar';
import { seatColor } from '../seats';

// The boardroom, drawn pixel by pixel at 320x180 and scaled up whole. Like
// the pitch, all of it is made in code: there are no image files.

const B = BOARDROOM;
type Ctx = CanvasRenderingContext2D;

const px = (c: Ctx, x: number, y: number, w: number, h: number, color: string) => {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), w, h);
};

/** A deterministic speckle, so wood grain and cork look the same on every screen. */
const noise = (x: number, y: number) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

function frame(c: Ctx, x: number, y: number, w: number, h: number, edge: string, shade: string) {
  px(c, x - 2, y - 2, w + 4, h + 4, shade);
  px(c, x - 1, y - 1, w + 2, h + 2, edge);
}

function wall(c: Ctx) {
  px(c, 0, 0, B.w, B.floorTop, '#1c2e27');
  for (let x = 0; x < B.w; x += 16) px(c, x, 0, 8, B.floorTop, '#192a23');
  // Picture rail and wood panelling.
  px(c, 0, 4, B.w, 1, '#2c4439');
  px(c, 0, B.floorTop - 12, B.w, 12, '#3a2a22');
  px(c, 0, B.floorTop - 13, B.w, 2, '#6b4a34');
  for (let x = 6; x < B.w; x += 26) {
    px(c, x, B.floorTop - 9, 20, 7, '#33241d');
    px(c, x, B.floorTop - 9, 20, 1, '#4a3428');
  }
  px(c, 0, B.floorTop - 1, B.w, 1, '#1a1310');
}

function floor(c: Ctx) {
  for (let y = B.floorTop; y < B.h; y += 9) {
    const row = (y - B.floorTop) / 9;
    px(c, 0, y, B.w, 9, row % 2 ? '#4a372c' : '#4f3b2f');
    px(c, 0, y, B.w, 1, '#3d2d24');
    for (let x = (row % 2) * 23 - 10; x < B.w; x += 46) px(c, x, y, 1, 9, '#3d2d24');
  }
  for (let i = 0; i < 260; i++) {
    const x = Math.floor(noise(i, 3) * B.w);
    const y = B.floorTop + Math.floor(noise(i, 7) * (B.h - B.floorTop));
    px(c, x, y, 2, 1, noise(i, 11) > 0.5 ? '#574236' : '#443228');
  }
  // The rug under the meeting table.
  const r = { x: 92, y: 106, w: 136, h: 66 };
  px(c, r.x, r.y, r.w, r.h, '#5c1f2a');
  px(c, r.x + 2, r.y + 2, r.w - 4, r.h - 4, '#6d2532');
  px(c, r.x + 4, r.y + 4, r.w - 8, 1, '#d9a441');
  px(c, r.x + 4, r.y + r.h - 5, r.w - 8, 1, '#d9a441');
  px(c, r.x + 4, r.y + 4, 1, r.h - 8, '#d9a441');
  px(c, r.x + r.w - 5, r.y + 4, 1, r.h - 8, '#d9a441');
  for (let x = r.x + 10; x < r.x + r.w - 10; x += 8) {
    px(c, x, r.y + 8, 3, 1, '#8a3040');
    px(c, x + 4, r.y + r.h - 9, 3, 1, '#8a3040');
  }
}

function tv(c: Ctx) {
  const s = B.stations.tv;
  const x = s.x - 30;
  const y = 7;
  px(c, x - 2, y - 2, 64, 36, '#05060a');
  px(c, x, y, 60, 32, '#0b0d12');
  // Standby: a dim pitch.
  px(c, x + 2, y + 2, 56, 26, '#17472a');
  for (let i = 0; i < 7; i++) px(c, x + 2 + i * 8, y + 2, 4, 26, '#1a4f2f');
  px(c, x + 29, y + 2, 1, 26, '#cfe8d2');
  px(c, x + 2, y + 2, 56, 1, '#cfe8d2');
  px(c, x + 2, y + 27, 56, 1, '#cfe8d2');
  px(c, x + 2, y + 2, 1, 26, '#cfe8d2');
  px(c, x + 57, y + 2, 1, 26, '#cfe8d2');
  px(c, x + 26, y + 12, 7, 1, '#cfe8d2');
  px(c, x + 26, y + 18, 7, 1, '#cfe8d2');
  px(c, x + 25, y + 13, 1, 5, '#cfe8d2');
  px(c, x + 33, y + 13, 1, 5, '#cfe8d2');
  px(c, x + 4, y + 30, 3, 1, '#ffb52e');
  px(c, x + 52, y + 30, 4, 1, '#3a3f4d');
}

function tacticsBoard(c: Ctx) {
  const s = B.stations.tactics;
  const x = s.x - 28;
  const y = 9;
  frame(c, x, y, 56, 30, '#8a6420', '#3d2d0f');
  px(c, x, y, 56, 30, '#1e4d36');
  px(c, x + 3, y + 3, 50, 24, '#235c40');
  const line = '#dfeee2';
  px(c, x + 3, y + 3, 50, 1, line);
  px(c, x + 3, y + 26, 50, 1, line);
  px(c, x + 3, y + 3, 1, 24, line);
  px(c, x + 52, y + 3, 1, 24, line);
  px(c, x + 27, y + 3, 1, 24, line);
  px(c, x + 3, y + 10, 7, 1, line);
  px(c, x + 3, y + 19, 7, 1, line);
  px(c, x + 10, y + 10, 1, 10, line);
  px(c, x + 46, y + 10, 7, 1, line);
  px(c, x + 46, y + 19, 7, 1, line);
  px(c, x + 45, y + 10, 1, 10, line);
  // Magnets: our back four and their front three.
  for (const [mx, my] of [[14, 7], [13, 12], [13, 17], [14, 22], [22, 9], [21, 15], [22, 21]]) px(c, x + mx!, y + my!, 2, 2, '#d8344a');
  for (const [mx, my] of [[34, 8], [36, 15], [34, 21], [42, 12], [42, 18]]) px(c, x + mx!, y + my!, 2, 2, '#f4f6fb');
  // A chalk arrow in behind.
  for (let i = 0; i < 6; i++) px(c, x + 33 - i * 2, y + 14 - (i > 2 ? i - 2 : 0), 1, 1, '#ffd36b');
  // The tray.
  px(c, x + 6, y + 31, 44, 2, '#5a4033');
  px(c, x + 10, y + 30, 4, 1, '#d8344a');
  px(c, x + 16, y + 30, 4, 1, '#f4f6fb');
}

function academyBoard(c: Ctx) {
  const s = B.stations.development;
  const x = s.x - 28;
  const y = 9;
  frame(c, x, y, 56, 30, '#5a4033', '#2a1c14');
  for (let i = 0; i < 56; i += 2) for (let j = 0; j < 30; j += 2) px(c, x + i, y + j, 2, 2, noise(i, j) > 0.5 ? '#a9773f' : '#b58248');
  // Team photo, notes and a shirt number pinned up.
  px(c, x + 4, y + 4, 18, 11, '#efe6cf');
  px(c, x + 5, y + 5, 16, 6, '#27345c');
  for (let i = 0; i < 5; i++) px(c, x + 6 + i * 3, y + 7, 2, 3, i % 2 ? '#9c1f34' : '#c0354b');
  px(c, x + 6, y + 12, 12, 1, '#8a7f6a');
  px(c, x + 12, y + 3, 2, 2, '#d8344a');
  px(c, x + 26, y + 5, 12, 14, '#f7f0dc');
  for (let i = 0; i < 5; i++) px(c, x + 28, y + 8 + i * 2, i === 2 ? 5 : 8, 1, '#6f6656');
  px(c, x + 31, y + 4, 2, 2, '#f2c14e');
  px(c, x + 41, y + 4, 11, 9, '#9c1f34');
  px(c, x + 44, y + 6, 5, 5, '#efe6cf');
  px(c, x + 46, y + 3, 2, 2, '#4ec3f2');
  px(c, x + 6, y + 18, 14, 8, '#f7f0dc');
  for (let i = 0; i < 3; i++) px(c, x + 8, y + 20 + i * 2, 9, 1, '#6f6656');
  px(c, x + 40, y + 16, 12, 10, '#e9dfc4');
  px(c, x + 42, y + 18, 8, 4, '#3f7d4f');
  px(c, x + 45, y + 15, 2, 2, '#9fd356');
}

function pictures(c: Ctx) {
  // A scarf and an old team photograph, either side of the TV.
  frame(c, 100, 14, 14, 18, '#8a6420', '#3d2d0f');
  px(c, 100, 14, 14, 18, '#efe6cf');
  px(c, 102, 16, 10, 9, '#40506e');
  for (let i = 0; i < 3; i++) px(c, 103 + i * 3, 19, 2, 4, '#9c1f34');
  px(c, 103, 27, 8, 1, '#8a7f6a');
  frame(c, 206, 14, 14, 18, '#8a6420', '#3d2d0f');
  for (let i = 0; i < 18; i += 3) px(c, 206, 14 + i, 14, 3, (i / 3) % 2 ? '#efe6cf' : '#9c1f34');
  px(c, 211, 20, 4, 6, '#d9a441');
}

function desk(c: Ctx, x: number, y: number, right: boolean) {
  // Seen from above and in front: the top, then the face of the desk.
  px(c, x, y + 30, 34, 3, '#1f1612');
  px(c, x, y, 34, 24, '#7a563c');
  px(c, x, y, 34, 1, '#96704f');
  px(c, x, y + 24, 34, 7, '#4a3325');
  px(c, x + 2, y + 26, 13, 3, '#3a271c');
  px(c, x + 19, y + 26, 13, 3, '#3a271c');
  px(c, x + 8, y + 27, 2, 1, '#d9a441');
  px(c, x + 25, y + 27, 2, 1, '#d9a441');
  if (!right) {
    // Recruitment: contracts, a phone, a lamp.
    px(c, x + 4, y + 5, 11, 13, '#efe6cf');
    for (let i = 0; i < 4; i++) px(c, x + 6, y + 7 + i * 2, 7, 1, '#8a7f6a');
    px(c, x + 6, y + 15, 4, 1, '#9c1f34');
    px(c, x + 10, y + 9, 10, 12, '#f7f0dc');
    for (let i = 0; i < 4; i++) px(c, x + 12, y + 11 + i * 2, 6, 1, '#8a7f6a');
    px(c, x + 22, y + 13, 8, 6, '#16161d');
    px(c, x + 23, y + 14, 6, 1, '#3a3f4d');
    px(c, x + 23, y + 16, 2, 2, '#4ec3f2');
    px(c, x + 25, y + 3, 5, 3, '#d9a441');
    px(c, x + 27, y + 6, 1, 4, '#8a6420');
    px(c, x + 24, y + 10, 7, 1, '#8a6420');
    px(c, x + 22, y + 6, 11, 5, 'rgba(255, 213, 107, 0.16)');
  } else {
    // Analysis: a monitor with the match on it, a laptop, a mug.
    px(c, x + 5, y + 2, 18, 12, '#0b0d12');
    px(c, x + 6, y + 3, 16, 9, '#1f6b3a');
    px(c, x + 13, y + 3, 1, 9, '#cfe8d2');
    px(c, x + 8, y + 6, 2, 2, '#d8344a');
    px(c, x + 17, y + 8, 2, 2, '#f4f6fb');
    px(c, x + 12, y + 14, 4, 2, '#3a3f4d');
    px(c, x + 9, y + 16, 10, 1, '#3a3f4d');
    px(c, x + 22, y + 15, 9, 6, '#2b3040');
    px(c, x + 23, y + 16, 7, 3, '#4ec3f2');
    px(c, x + 3, y + 17, 4, 4, '#efe6cf');
    px(c, x + 4, y + 18, 2, 2, '#5a3a26');
  }
}

function table(c: Ctx) {
  const t = B.table;
  const w = t.x1 - t.x0;
  const h = t.y1 - t.y0;
  px(c, t.x0 + 2, t.y1 + 6, w - 4, 3, 'rgba(0, 0, 0, 0.35)');
  px(c, t.x0, t.y0, w, h, '#7a563c');
  px(c, t.x0, t.y0, w, 1, '#a17a57');
  px(c, t.x0 + 3, t.y0 + 3, w - 6, h - 6, '#825c41');
  for (let x = t.x0 + 6; x < t.x1 - 6; x += 9) px(c, x, t.y0 + 5, 5, 1, '#8d6648');
  px(c, t.x0, t.y1, w, 6, '#4a3325');
  px(c, t.x0, t.y1, w, 1, '#5d4130');
  px(c, t.x0 + 3, t.y1 + 6, 3, 4, '#33241d');
  px(c, t.x1 - 6, t.y1 + 6, 3, 4, '#33241d');
  // Agenda papers at each place, a water jug, and the bell.
  px(c, t.x0 + 6, t.y0 + 10, 9, 7, '#efe6cf');
  px(c, t.x1 - 15, t.y0 + 10, 9, 7, '#efe6cf');
  px(c, t.x0 + 16, t.y1 - 9, 9, 6, '#f7f0dc');
  px(c, t.x1 - 26, t.y1 - 9, 9, 6, '#f7f0dc');
  for (const [x, y] of [[t.x0 + 8, t.y0 + 12], [t.x1 - 13, t.y0 + 12], [t.x0 + 18, t.y1 - 7], [t.x1 - 24, t.y1 - 7]]) {
    px(c, x!, y!, 5, 1, '#8a7f6a');
    px(c, x!, y! + 2, 4, 1, '#8a7f6a');
  }
  px(c, t.x0 + 24, t.y0 + 6, 4, 6, '#9fc7d8');
  px(c, t.x0 + 25, t.y0 + 5, 2, 1, '#cfe8f2');
}

/** The brass bell on the table. `swing` is -1..1 while it rings. */
export function paintBell(c: Ctx, swing = 0) {
  const x = (B.table.x0 + B.table.x1) / 2 - 3 + Math.round(swing * 2);
  const y = B.table.y0 + 8;
  px(c, x + 2, y - 2, 2, 2, '#8a6420');
  px(c, x + 1, y, 4, 2, '#f2c14e');
  px(c, x, y + 2, 6, 3, '#d9a441');
  px(c, x - 1, y + 5, 8, 1, '#8a6420');
  px(c, x + 1, y + 1, 1, 3, '#fff0b8');
  px(c, x + 2 - Math.round(swing * 2), y + 6, 2, 1, '#5a4033');
}

function chairs(c: Ctx) {
  for (const [x, y] of B.chairs) {
    const below = y > B.table.y1;
    px(c, x - 5, y - (below ? 2 : 6), 10, 8, '#3d1620');
    px(c, x - 4, y - (below ? 1 : 5), 8, 6, '#6d2532');
    px(c, x - 5, y + (below ? 6 : -8), 10, 2, '#2a0f16');
  }
}

function corners(c: Ctx) {
  // A plant by the tactics board and the trophy cabinet by the academy board.
  px(c, 8, B.floorTop + 10, 10, 8, '#6b4a34');
  px(c, 9, B.floorTop + 10, 8, 1, '#8a6420');
  for (const [dx, dy, w, h] of [[2, -12, 6, 12], [-2, -8, 4, 7], [8, -9, 4, 8], [4, -17, 3, 6]]) px(c, 8 + dx!, B.floorTop + 10 + dy!, w!, h!, '#2f6b3f');
  for (const [dx, dy] of [[3, -10], [9, -7], [0, -5], [5, -15]]) px(c, 8 + dx!, B.floorTop + 10 + dy!, 2, 2, '#4a9358');
  const x = 296;
  px(c, x, B.floorTop - 22, 18, 40, '#3a271c');
  px(c, x + 1, B.floorTop - 21, 16, 26, '#1b2233');
  px(c, x + 1, B.floorTop - 8, 16, 1, '#5a4033');
  px(c, x + 4, B.floorTop - 18, 4, 6, '#d9a441');
  px(c, x + 3, B.floorTop - 19, 6, 2, '#f2c14e');
  px(c, x + 5, B.floorTop - 12, 2, 3, '#8a6420');
  px(c, x + 11, B.floorTop - 15, 3, 6, '#cfd4dc');
  px(c, x + 5, B.floorTop - 5, 8, 4, '#efe6cf');
  px(c, x + 2, B.floorTop + 8, 14, 1, '#5a4033');
  px(c, x + 8, B.floorTop + 11, 2, 2, '#d9a441');
}

/** Everything that never moves. Painted once into an offscreen canvas. */
export function paintRoom(c: Ctx) {
  wall(c);
  floor(c);
  tv(c);
  tacticsBoard(c);
  academyBoard(c);
  pictures(c);
  corners(c);
  desk(c, 8, B.stations.recruitment.y - 20, false);
  desk(c, B.w - 42, B.stations.analysis.y - 20, true);
  chairs(c);
  table(c);
}

/** The TV when something is on: brighter, and moving. */
export function paintTvOn(c: Ctx, t: number) {
  const s = B.stations.tv;
  const x = s.x - 28;
  const y = 9;
  px(c, x, y, 56, 26, '#1f7a3a');
  for (let i = 0; i < 7; i++) px(c, x + i * 8, y, 4, 26, '#23843f');
  px(c, x + 27, y, 1, 26, '#eaf7ec');
  const bx = x + 8 + ((t / 40) % 40);
  px(c, bx, y + 12 + Math.round(Math.sin(t / 300) * 6), 2, 2, '#ffffff');
  for (let i = 0; i < 5; i++) {
    px(c, x + 6 + i * 9 + Math.round(Math.sin(t / 500 + i) * 3), y + 5 + ((i * 7) % 17), 2, 3, i % 2 ? '#d8344a' : '#f4f6fb');
  }
  px(c, x - 2, y + 28, 3, 1, '#ff5a4d');
  // The glow it throws on the floor in front of it.
  px(c, s.x - 22, B.floorTop + 2, 44, 10, 'rgba(120, 230, 150, 0.07)');
}

/**
 * A board member on their feet: 10 wide, 17 tall, standing on (x, y).
 * `step` alternates the legs while walking; `left` turns them round.
 */
export function paintPerson(c: Ctx, x: number, y: number, seat: number, opts: { step?: number; left?: boolean; away?: boolean } = {}) {
  const face = FACES[seat % FACES.length]!;
  const ox = Math.round(x) - 5;
  const oy = Math.round(y) - 16;
  const bob = opts.step === 1 ? 1 : 0;
  c.globalAlpha = opts.away ? 0.4 : 1;
  px(c, ox + 1, oy + 15, 8, 2, 'rgba(0, 0, 0, 0.35)');
  // Legs.
  const legs = '#20242c';
  if (opts.step === 1) {
    px(c, ox + 2, oy + 11, 2, 4, legs);
    px(c, ox + 6, oy + 11, 2, 5, legs);
  } else if (opts.step === 2) {
    px(c, ox + 2, oy + 11, 2, 5, legs);
    px(c, ox + 6, oy + 11, 2, 4, legs);
  } else {
    px(c, ox + 2, oy + 11, 2, 5, legs);
    px(c, ox + 6, oy + 11, 2, 5, legs);
  }
  px(c, ox + 2, oy + 15, 3, 1, '#0b0d12');
  px(c, ox + 6, oy + 15, 3, 1, '#0b0d12');
  // Jacket, shirt and a tie in the seat's colour.
  px(c, ox + 1, oy + 6 + bob, 8, 6, face.jacket);
  px(c, ox, oy + 7 + bob, 1, 4, face.jacket);
  px(c, ox + 9, oy + 7 + bob, 1, 4, face.jacket);
  px(c, ox + 4, oy + 6 + bob, 2, 3, '#efe6cf');
  px(c, ox + (opts.left ? 4 : 5), oy + 7 + bob, 1, 3, seatColor(seat));
  px(c, ox, oy + 11 + bob, 1, 1, face.skin);
  px(c, ox + 9, oy + 11 + bob, 1, 1, face.skin);
  // Head.
  px(c, ox + 2, oy + 1 + bob, 6, 5, face.skin);
  px(c, ox + 2, oy + bob, 6, 2, face.hair);
  px(c, ox + (opts.left ? 7 : 2), oy + 1 + bob, 1, 3, face.hair);
  px(c, ox + (opts.left ? 3 : 6), oy + 3 + bob, 1, 1, '#16161d');
  px(c, ox + (opts.left ? 5 : 4), oy + 3 + bob, 1, 1, '#16161d');
  c.globalAlpha = 1;
}
