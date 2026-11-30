import { BOARDROOM, type StationId } from '@fc/shared';

// Walking around the boardroom. The server owns where everyone stands: what
// a member can read, who may propose and who hears whom all follow from it.

export type Spot = [number, number];

const B = BOARDROOM;
const MARGIN = 6;
/** The table plus the room a body needs to get round it. */
const block = { x0: B.table.x0 - MARGIN, y0: B.table.y0 - MARGIN, x1: B.table.x1 + MARGIN, y1: B.table.y1 + MARGIN };
const inBlock = (x: number, y: number) => x > block.x0 && x < block.x1 && y > block.y0 && y < block.y1;

/** The nearest place a person can actually stand. */
export function standable(x: number, y: number): Spot {
  let px = Math.min(B.w - 10, Math.max(10, Number.isFinite(x) ? x : B.w / 2));
  let py = Math.min(B.h - 6, Math.max(B.floorTop + 6, Number.isFinite(y) ? y : B.h / 2));
  if (inBlock(px, py)) {
    // Step out of the table by the shortest way.
    const out: Array<[number, Spot]> = [
      [px - block.x0, [block.x0, py]],
      [block.x1 - px, [block.x1, py]],
      [py - block.y0, [px, block.y0]],
      [block.y1 - py, [px, block.y1]],
    ];
    out.sort((a, b) => a[0] - b[0]);
    [px, py] = out[0]![1];
  }
  return [Math.round(px), Math.round(py)];
}

function crossesTable(a: Spot, b: Spot): boolean {
  const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (inBlock(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)) return true;
  }
  return false;
}

/** The way from one spot to another: straight, or round a corner of the table. */
export function planPath(from: Spot, wanted: Spot): Spot[] {
  const to = standable(wanted[0], wanted[1]);
  if (!crossesTable(from, to)) return [to];
  const corners: Spot[] = [
    [block.x0 - 2, block.y0 - 2],
    [block.x1 + 2, block.y0 - 2],
    [block.x0 - 2, block.y1 + 2],
    [block.x1 + 2, block.y1 + 2],
  ];
  const len = (p: Spot[]) => p.reduce((sum, q, i) => sum + Math.hypot(q[0] - (i ? p[i - 1]! : from)[0], q[1] - (i ? p[i - 1]! : from)[1]), 0);
  let best: Spot[] | null = null;
  for (const c of corners) {
    if (crossesTable(from, c)) continue;
    const direct: Spot[] = [c, to];
    if (!crossesTable(c, to) && (!best || len(direct) < len(best))) best = direct;
    for (const d of corners) {
      if (d === c || crossesTable(c, d) || crossesTable(d, to)) continue;
      const round: Spot[] = [c, d, to];
      if (!best || len(round) < len(best)) best = round;
    }
  }
  return best ?? [to];
}

/** Walk `distance` pixels along a path. Returns the new spot; the path is shortened in place. */
export function stepAlong(pos: Spot, path: Spot[], distance: number): Spot {
  let [x, y] = pos;
  let left = distance;
  while (path.length && left > 0) {
    const [tx, ty] = path[0]!;
    const d = Math.hypot(tx - x, ty - y);
    if (d <= left) {
      x = tx;
      y = ty;
      left -= d;
      path.shift();
    } else {
      x += ((tx - x) / d) * left;
      y += ((ty - y) / d) * left;
      left = 0;
    }
  }
  return [x, y];
}

/** Where to stand to be at a station: its spot, or for the table the chair nearest to you. */
export function spotFor(station: StationId, from: Spot): Spot {
  if (station !== 'table') return [B.stations[station].x, B.stations[station].y];
  return [...B.chairs].sort((a, b) => Math.hypot(a[0] - from[0], a[1] - from[1]) - Math.hypot(b[0] - from[0], b[1] - from[1]))[0]!;
}
