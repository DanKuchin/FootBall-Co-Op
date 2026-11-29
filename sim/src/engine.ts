import {
  PITCH_LENGTH as L,
  PITCH_WIDTH as W,
  TICKS_PER_SECOND,
  type LineHeight,
  type MatchFrame,
  type TeamId,
} from '@fc/shared';
import type {
  MatchState,
  PassageDef,
  PlayerDef,
  PlayerState,
  ShotOutcome,
  SimEvent,
  TurnoverCause,
  SimInstruction,
} from './types';

// A deliberately small football model. Positions are pitch coordinates in
// metres; home defends x=0 and attacks towards x=105. "Local" coordinates
// mirror the pitch so that every team defends x=0, which lets both teams
// share the same shape and decision code.

export const DT = 1 / TICKS_PER_SECOND;
const secs = (s: number) => Math.round(s * TICKS_PER_SECOND);

interface LineParams {
  /**
   * Out of possession the back line slides between `min` (ball at `ballLow` or
   * nearer our goal) and `max` (ball at `ballHigh` or further away). It gives
   * ground more slowly than the ball advances, so a runner meets the line.
   */
  min: number;
  max: number;
  ballLow: number;
  ballHigh: number;
  /** In possession: the same three numbers. */
  possBehind: number;
  possMin: number;
  possMax: number;
  /** Distance from back line to midfield line, and midfield to forwards. */
  gapMid: number;
  gapFwd: number;
}

export const LINE_PARAMS: Record<LineHeight, LineParams> = {
  high: { min: 19, max: 50, ballLow: 30, ballHigh: 75, possBehind: 20, possMin: 24, possMax: 58, gapMid: 12, gapFwd: 13 },
  mid: { min: 18, max: 43, ballLow: 31, ballHigh: 78, possBehind: 24, possMin: 20, possMax: 52, gapMid: 12, gapFwd: 13 },
  deep: { min: 17, max: 34, ballLow: 34, ballHigh: 80, possBehind: 26, possMin: 18, possMax: 50, gapMid: 9, gapFwd: 16 },
};

// ------------------------------------------------------------------ helpers

export const teamOf = (idx: number): TeamId => (idx < 11 ? 'home' : 'away');
const other = (t: TeamId): TeamId => (t === 'home' ? 'away' : 'home');
const teamStart = (t: TeamId) => (t === 'home' ? 0 : 11);
const gkOf = (t: TeamId) => teamStart(t);
const lx = (t: TeamId, x: number) => (t === 'home' ? x : L - x);
const ly = (t: TeamId, y: number) => (t === 'home' ? y : W - y);
const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);

export function playerDef(def: PassageDef, idx: number): PlayerDef {
  return idx < 11 ? def.home.players[idx]! : def.away.players[idx - 11]!;
}

/** mulberry32; the generator state lives in the match state so snapshots resume exactly. */
function rnd(s: MatchState): number {
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function inOwnBox(t: TeamId, x: number, y: number): boolean {
  return lx(t, x) < 16.5 && Math.abs(y - W / 2) < 20.16;
}

function nearestOpponentDist(s: MatchState, team: TeamId, x: number, y: number): number {
  const o = teamStart(other(team));
  let best = Infinity;
  for (let i = o; i < o + 11; i++) {
    const d = dist(s.players[i]!.x, s.players[i]!.y, x, y);
    if (d < best) best = d;
  }
  return best;
}

/** Smallest distance from any opponent to the segment, ignoring the first `tMin` of it. */
function laneClearance(
  s: MatchState,
  team: TeamId,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  tMin: number,
  tMax: number,
): number {
  const o = teamStart(other(team));
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len2 = dx * dx + dy * dy || 1;
  let best = Infinity;
  for (let i = o; i < o + 11; i++) {
    const p = s.players[i]!;
    const t = ((p.x - x0) * dx + (p.y - y0) * dy) / len2;
    if (t < tMin || t > tMax) continue;
    const d = dist(p.x, p.y, x0 + dx * t, y0 + dy * t);
    if (d < best) best = d;
  }
  return best;
}

/** Offside line for `team`'s attackers, in that team's local x. */
function offsideLine(s: MatchState, team: TeamId): number {
  const o = teamStart(other(team));
  let deepest = 0;
  for (let i = o + 1; i < o + 11; i++) {
    const x = lx(team, s.players[i]!.x);
    if (x > deepest) deepest = x;
  }
  return Math.max(deepest, lx(team, s.ball.x), L / 2);
}

// -------------------------------------------------------------------- setup

export function validatePassage(def: PassageDef): void {
  for (const side of ['home', 'away'] as const) {
    const team = def[side];
    if (team.players.length !== 11) throw new Error(`${side} must field exactly 11 players`);
    if (team.players[0]!.line !== 'gk') throw new Error(`${side} player 0 must be the goalkeeper`);
    if (team.players.slice(1).some((p) => p.line === 'gk')) throw new Error(`${side} has two goalkeepers`);
  }
  if (def.durationSec <= 0) throw new Error('durationSec must be positive');
}

export function createMatch(def: PassageDef): MatchState {
  validatePassage(def);
  const players: PlayerState[] = [];
  for (let i = 0; i < 22; i++) {
    const t = teamOf(i);
    players.push({
      x: L / 2,
      y: W / 2,
      vx: 0,
      vy: 0,
      lineHeight: def[t].lineHeight,
      pendingLineHeight: null,
      adoptAtTick: 0,
      immuneUntilTick: 0,
    });
  }
  const s: MatchState = {
    version: 1,
    tick: 0,
    phase: 'pre',
    durationTicks: secs(def.durationSec),
    rng: def.seed | 0,
    score: { ...def.score },
    possession: def.startingPossession,
    players,
    ball: {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      mode: 'owned',
      ownerIdx: -1,
      lastTouchIdx: -1,
      targetIdx: -1,
      destX: 0,
      destY: 0,
      startTick: 0,
      arriveTick: 0,
      lofted: false,
      shot: null,
      noTouchIdx: -1,
      noTouchUntilTick: 0,
    },
    teamLine: { home: def.home.lineHeight, away: def.away.lineHeight },
    pressers: [-1, -1],
    decisionAtTick: secs(1.2),
    restart: null,
    appliedInstructionIds: [],
  };

  // The passage opens with the starting team's deepest midfielder on the ball,
  // just inside his own half, with both teams already in shape.
  const t = def.startingPossession;
  const base = teamStart(t);
  let owner = base + 1;
  let bestOff = Infinity;
  for (let i = base + 1; i < base + 11; i++) {
    const d = playerDef(def, i);
    if (d.line !== 'mid') continue;
    const off = Math.abs(d.y - W / 2);
    if (off < bestOff) {
      bestOff = off;
      owner = i;
    }
  }
  s.ball.ownerIdx = owner;
  s.ball.lastTouchIdx = owner;
  s.ball.x = lx(t, 45);
  s.ball.y = W / 2;
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < 22; i++) {
      const tgt = shapeTarget(def, s, i);
      players[i]!.x = tgt.x;
      players[i]!.y = tgt.y;
    }
  }
  players[owner]!.x = s.ball.x;
  players[owner]!.y = s.ball.y;
  return s;
}

export function kickOff(s: MatchState): boolean {
  if (s.phase !== 'pre') return false;
  s.phase = 'live';
  return true;
}

/**
 * Apply a board-approved instruction. Returns false (and changes nothing) when
 * this instruction id was already applied, so a retried command cannot stack.
 * Players adopt it individually after their own reaction time.
 */
export function applyInstruction(def: PassageDef, s: MatchState, ins: SimInstruction): boolean {
  if (s.appliedInstructionIds.includes(ins.id)) return false;
  s.appliedInstructionIds.push(ins.id);
  s.teamLine[ins.team] = ins.value;
  const base = teamStart(ins.team);
  for (let i = base; i < base + 11; i++) {
    const p = s.players[i]!;
    if (s.phase !== 'live') {
      p.lineHeight = ins.value;
      p.pendingLineHeight = null;
      continue;
    }
    p.pendingLineHeight = ins.value;
    p.adoptAtTick = s.tick + Math.max(1, secs(playerDef(def, i).reaction + rnd(s) * 0.4));
  }
  return true;
}

// --------------------------------------------------------------------- step

/** Advance the match by one tick (1/20 s). Mutates `s`; returns what happened. */
export function step(def: PassageDef, s: MatchState): SimEvent[] {
  const ev: SimEvent[] = [];
  if (s.phase !== 'live') return ev;
  s.tick++;

  for (let i = 0; i < 22; i++) {
    const p = s.players[i]!;
    if (p.pendingLineHeight && s.tick >= p.adoptAtTick) {
      p.lineHeight = p.pendingLineHeight;
      p.pendingLineHeight = null;
      ev.push({ type: 'adopted', tick: s.tick, player: i, lineHeight: p.lineHeight });
    }
  }

  if (s.restart) {
    updateRestart(s, ev);
  } else {
    updateBall(def, s, ev);
    if (s.ball.mode === 'owned') tryTackles(s, ev);
    if (s.ball.mode === 'owned' && !s.restart) {
      const owner = s.ball.ownerIdx;
      const pressure = nearestOpponentDist(s, teamOf(owner), s.players[owner]!.x, s.players[owner]!.y);
      // A man closing in forces the decision.
      if (pressure < 1.7 && s.decisionAtTick > s.tick + 10) s.decisionAtTick = s.tick + 10;
      if (s.tick >= s.decisionAtTick) decide(def, s, ev);
    }
  }

  movePlayers(def, s);

  if (s.ball.mode === 'owned') {
    const o = s.players[s.ball.ownerIdx]!;
    const sp = Math.hypot(o.vx, o.vy);
    const dir = teamOf(s.ball.ownerIdx) === 'home' ? 1 : -1;
    s.ball.x = clamp(o.x + (sp > 0.5 ? (o.vx / sp) * 0.6 : dir * 0.5), 0.2, L - 0.2);
    s.ball.y = clamp(o.y + (sp > 0.5 ? (o.vy / sp) * 0.6 : 0), 0.2, W - 0.2);
    s.ball.vx = 0;
    s.ball.vy = 0;
  }

  if (s.tick >= s.durationTicks) {
    s.phase = 'finished';
    ev.push({ type: 'finished', tick: s.tick });
  }
  return ev;
}

function give(s: MatchState, idx: number, ev: SimEvent[], via: TurnoverCause, immuneSecs = 0.6): void {
  const b = s.ball;
  const team = teamOf(idx);
  if (team !== s.possession) ev.push({ type: 'turnover', tick: s.tick, to: team, by: idx, via });
  s.possession = team;
  b.mode = 'owned';
  b.ownerIdx = idx;
  b.lastTouchIdx = idx;
  b.targetIdx = -1;
  b.shot = null;
  b.lofted = false;
  b.noTouchIdx = -1;
  s.players[idx]!.immuneUntilTick = s.tick + secs(immuneSecs);
  const isKeeper = idx === gkOf(team);
  s.decisionAtTick = s.tick + secs((isKeeper ? 2.2 : 1.0) + rnd(s) * 1.8);
}

function deadBall(s: MatchState, kind: 'kickoff' | 'goalKick' | 'throwIn', team: TeamId, x: number, y: number, takerIdx: number, delaySecs: number): void {
  const b = s.ball;
  b.mode = 'dead';
  b.ownerIdx = -1;
  b.targetIdx = -1;
  b.shot = null;
  b.x = x;
  b.y = y;
  b.vx = 0;
  b.vy = 0;
  s.possession = team;
  s.pressers = [-1, -1];
  s.restart = { kind, team, takerIdx, readyTick: s.tick + secs(delaySecs) };
}

function nearestOutfield(s: MatchState, team: TeamId, x: number, y: number): number {
  const base = teamStart(team);
  let best = base + 1;
  let bd = Infinity;
  for (let i = base + 1; i < base + 11; i++) {
    const d = dist(s.players[i]!.x, s.players[i]!.y, x, y);
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return best;
}

function goalKick(s: MatchState, team: TeamId): void {
  const side = s.ball.y < W / 2 ? -5 : 5;
  deadBall(s, 'goalKick', team, lx(team, 5.5), W / 2 + side, gkOf(team), 3);
}

function updateRestart(s: MatchState, ev: SimEvent[]): void {
  const r = s.restart!;
  const taker = s.players[r.takerIdx]!;
  const there = dist(taker.x, taker.y, s.ball.x, s.ball.y) < 1.3;
  if (s.tick >= r.readyTick && (there || s.tick >= r.readyTick + secs(8))) {
    s.restart = null;
    give(s, r.takerIdx, ev, 'restart', 1.5);
  }
}

function updateBall(def: PassageDef, s: MatchState, ev: SimEvent[]): void {
  const b = s.ball;
  if (b.mode !== 'flight' && b.mode !== 'loose') return;
  b.x += b.vx * DT;
  b.y += b.vy * DT;

  if (b.mode === 'flight' && b.shot) {
    if (s.tick >= b.arriveTick) resolveShot(def, s, ev);
    return;
  }

  if (b.mode === 'loose') {
    b.vx *= 0.94;
    b.vy *= 0.94;
  }

  // Who can reach the ball this tick?
  const span = Math.max(1, b.arriveTick - b.startTick);
  const progress = b.mode === 'flight' ? (s.tick - b.startTick) / span : 1;
  const playable = !(b.mode === 'flight' && b.lofted && progress < 0.8);
  if (playable) {
    let best = -1;
    let bd = Infinity;
    for (let i = 0; i < 22; i++) {
      if (i === b.noTouchIdx && s.tick < b.noTouchUntilTick) continue;
      const p = s.players[i]!;
      const isKeeper = i === gkOf(teamOf(i));
      let reach = b.mode === 'loose' ? 1.2 : 0.75;
      if (i === b.targetIdx) reach = 1.8;
      else if (isKeeper && inOwnBox(teamOf(i), b.x, b.y)) reach = 2.0;
      const d = dist(p.x, p.y, b.x, b.y);
      if (d < reach && d / reach < bd) {
        bd = d / reach;
        best = i;
      }
    }
    if (best >= 0) {
      give(s, best, ev, b.mode === 'flight' ? 'interception' : 'loose');
      return;
    }
  }

  if (b.x < 0 || b.x > L) {
    goalKick(s, b.x < 0 ? 'home' : 'away');
    return;
  }
  if (b.y < 0 || b.y > W) {
    const team = other(teamOf(Math.max(0, b.lastTouchIdx)));
    const x = clamp(b.x, 1, L - 1);
    const y = b.y < 0 ? 0.4 : W - 0.4;
    deadBall(s, 'throwIn', team, x, y, nearestOutfield(s, team, x, y), 1.5);
    return;
  }

  if (b.mode === 'flight' && s.tick >= b.arriveTick) {
    b.mode = 'loose';
    b.targetIdx = -1;
    b.vx *= 0.45;
    b.vy *= 0.45;
  }
}

function resolveShot(def: PassageDef, s: MatchState, ev: SimEvent[]): void {
  const b = s.ball;
  const shooter = b.lastTouchIdx;
  const team = teamOf(shooter);
  const defending = other(team);
  const outcome = b.shot!;
  ev.push({ type: 'shotEnd', tick: s.tick, by: shooter, outcome });
  if (outcome === 'goal') {
    s.score[team]++;
    ev.push({ type: 'goal', tick: s.tick, team, scorer: shooter });
    const base = teamStart(defending);
    let taker = base + 10;
    let bestOff = Infinity;
    for (let i = base + 1; i < base + 11; i++) {
      const d = playerDef(def, i);
      if (d.line !== 'fwd') continue;
      const off = Math.abs(d.y - W / 2);
      if (off < bestOff) {
        bestOff = off;
        taker = i;
      }
    }
    deadBall(s, 'kickoff', defending, L / 2, W / 2, taker, 6);
  } else if (outcome === 'save') {
    give(s, gkOf(defending), ev, 'save', 2);
  } else {
    goalKick(s, defending);
  }
}

function tryTackles(s: MatchState, ev: SimEvent[]): void {
  const b = s.ball;
  const owner = b.ownerIdx;
  const o = s.players[owner]!;
  if (s.tick < o.immuneUntilTick) return;
  const team = teamOf(owner);
  const base = teamStart(other(team));
  for (let i = base; i < base + 11; i++) {
    const p = s.players[i]!;
    if (dist(p.x, p.y, o.x, o.y) > 1.4) continue;
    // Challenges come quicker close to goal.
    const rate = lx(other(team), o.x) < 30 ? 1.1 : 0.45;
    if (rnd(s) >= rate * DT) continue;
    if (rnd(s) < 0.65) {
      give(s, i, ev, 'tackle', 0.8);
    } else {
      // The challenge knocks the ball loose.
      const ang = rnd(s) * Math.PI * 2;
      const sp = 4 + rnd(s) * 4;
      b.mode = 'loose';
      b.ownerIdx = -1;
      b.lastTouchIdx = i;
      b.vx = Math.cos(ang) * sp;
      b.vy = Math.sin(ang) * sp;
      b.noTouchIdx = owner;
      b.noTouchUntilTick = s.tick + secs(0.5);
    }
    return;
  }
}

// ---------------------------------------------------------------- decisions

type Option =
  | { kind: 'shoot'; score: number }
  | { kind: 'dribble'; score: number }
  | { kind: 'pass'; score: number; to: number; x: number; y: number; through: boolean; speed: number };

function decide(def: PassageDef, s: MatchState, ev: SimEvent[]): void {
  const b = s.ball;
  const me = b.ownerIdx;
  const team = teamOf(me);
  const base = teamStart(team);
  const p = s.players[me]!;
  const cx = lx(team, p.x);
  const cy = ly(team, p.y);
  const pressure = nearestOpponentDist(s, team, p.x, p.y);
  const distGoal = dist(cx, cy, L, W / 2);
  const isKeeper = me === gkOf(team);
  const options: Option[] = [];

  if (!isKeeper && distGoal < 22 && Math.abs(cy - W / 2) < distGoal * 0.9 + 4) {
    options.push({ kind: 'shoot', score: 2.45 - distGoal * 0.11 - (pressure < 2 ? 0.45 : 0) + rnd(s) * 0.5 });
  }

  const offs = offsideLine(s, team);
  const oppBase = teamStart(other(team));
  const oppKeeper = s.players[oppBase]!;

  for (let j = base; j < base + 11; j++) {
    if (j === me) continue;
    const jd = playerDef(def, j);
    const q = s.players[j]!;
    if (jd.line === 'gk' && !(pressure < 4 && cx < 35)) continue;

    // Pass to feet (slightly led).
    const rx = clamp(q.x + q.vx * 0.4, 1.5, L - 1.5);
    const ry = clamp(q.y + q.vy * 0.4, 1.5, W - 1.5);
    const d = dist(p.x, p.y, rx, ry);
    if (d >= 5 && d <= 45) {
      const lane = laneClearance(s, team, p.x, p.y, rx, ry, 0.08, 1.0);
      const open = nearestOpponentDist(s, team, rx, ry);
      const prog = lx(team, rx) - cx;
      let score =
        0.045 * clamp(prog, -20, 30) +
        0.11 * Math.min(open, 9) +
        0.22 * Math.min(lane, 4.5) -
        (d > 28 ? (d - 28) * 0.06 : 0) -
        0.35 +
        rnd(s) * 0.5;
      if (lane < 1.3) score -= 1.5;
      else if (lane < 2.2) score -= 0.6;
      if (isKeeper) score += 0.3;
      options.push({ kind: 'pass', score, to: j, x: rx, y: ry, through: false, speed: clamp(9 + d * 0.5, 11, 23) });
    }

    // Ball in behind for a runner holding the last line.
    const qx = lx(team, q.x);
    if ((jd.line === 'fwd' || jd.line === 'mid') && qx > cx + 3 && qx > offs - 8) {
      const keeperX = lx(team, oppKeeper.x);
      const space = Math.min(keeperX, L - 11) - offs;
      if (space >= 14) {
        const depth = Math.min(16, space * 0.55);
        const tyLocal = ly(team, q.y) + (W / 2 - ly(team, q.y)) * 0.25;
        const tx = lx(team, offs + depth);
        const ty = ly(team, tyLocal);
        const dBall = dist(p.x, p.y, tx, ty);
        if (dBall <= 42) {
          const tRun = dist(q.x, q.y, tx, ty) / (jd.pace * 0.95);
          let tDef = Infinity;
          for (let k = oppBase + 1; k < oppBase + 11; k++) {
            const t = dist(s.players[k]!.x, s.players[k]!.y, tx, ty) / playerDef(def, k).pace + 0.25;
            if (t < tDef) tDef = t;
          }
          const tKeeper = dist(oppKeeper.x, oppKeeper.y, tx, ty) / 6.5 + 0.3;
          const tBall = dBall / 20;
          const margin = Math.min(tDef, tKeeper) - Math.max(tRun, tBall);
          const lane = laneClearance(s, team, p.x, p.y, tx, ty, 0.08, 0.85);
          if (lane >= 1.6 && margin > 0.2) {
            const speed = clamp(dBall / Math.max(tRun * 0.9, 0.5), 12, 22);
            options.push({ kind: 'pass', score: 1.0 + margin * 0.6 + rnd(s) * 0.5, to: j, x: tx, y: ty, through: true, speed });
          }
        }
      }
    }
  }

  if (!isKeeper) {
    // Space to run into?
    let ahead = 12;
    for (let k = oppBase; k < oppBase + 11; k++) {
      const o = s.players[k]!;
      const ox = lx(team, o.x) - cx;
      if (ox < -1) continue;
      const d = dist(o.x, o.y, p.x, p.y);
      if (Math.abs(o.y - p.y) < 6 && d < ahead) ahead = d;
    }
    options.push({ kind: 'dribble', score: 0.35 + ahead * 0.065 + rnd(s) * 0.4 - (pressure < 2.8 ? 0.6 : 0) });
  }

  let choice: Option = { kind: 'dribble', score: -Infinity };
  for (const o of options) if (o.score > choice.score) choice = o;
  if (choice.score === -Infinity && isKeeper) {
    // No outlet: kick long towards the forwards.
    const j = base + 10;
    const q = s.players[j]!;
    choice = { kind: 'pass', score: 0, to: j, x: q.x, y: q.y, through: false, speed: 22 };
  }

  if (choice.kind === 'dribble') {
    s.decisionAtTick = s.tick + secs(0.6 + rnd(s) * 0.6);
    return;
  }

  b.mode = 'flight';
  b.ownerIdx = -1;
  b.lastTouchIdx = me;
  b.startTick = s.tick;
  b.noTouchIdx = me;
  b.noTouchUntilTick = s.tick + secs(1.2);

  if (choice.kind === 'shoot') {
    const angle = clamp(1 - Math.abs(cy - W / 2) / (distGoal + 4), 0.3, 1);
    const xg = clamp(0.5 * Math.exp(-distGoal / 11) * (pressure < 2 ? 0.7 : 1) * angle, 0.02, 0.6);
    const r = rnd(s);
    const outcome: ShotOutcome = r < xg ? 'goal' : r < xg + 0.34 ? 'save' : 'wide';
    const keeper = s.players[gkOf(other(team))]!;
    let dx: number;
    let dy: number;
    if (outcome === 'goal') {
      dx = lx(team, L + 0.6);
      dy = W / 2 + (rnd(s) - 0.5) * 6;
    } else if (outcome === 'save') {
      dx = keeper.x;
      dy = keeper.y;
    } else {
      dx = lx(team, L + 1.5);
      dy = W / 2 + (rnd(s) < 0.5 ? -1 : 1) * (4.6 + rnd(s) * 5);
    }
    const d = dist(p.x, p.y, dx, dy);
    const speed = 26;
    b.vx = ((dx - p.x) / d) * speed;
    b.vy = ((dy - p.y) / d) * speed;
    b.destX = dx;
    b.destY = dy;
    b.arriveTick = s.tick + Math.max(1, Math.ceil(d / speed / DT));
    b.targetIdx = -1;
    b.lofted = false;
    b.shot = outcome;
    ev.push({ type: 'shot', tick: s.tick, by: me, outcome });
    return;
  }

  // Pass: a little error, more under pressure and over distance.
  const d0 = dist(p.x, p.y, choice.x, choice.y);
  const err = (rnd(s) - rnd(s)) * (0.035 + (pressure < 3 ? 0.05 : 0) + d0 * 0.001);
  const ang = Math.atan2(choice.y - p.y, choice.x - p.x) + err;
  const tx = clamp(p.x + Math.cos(ang) * d0, 1, L - 1);
  const ty = clamp(p.y + Math.sin(ang) * d0, 1, W - 1);
  const d = Math.max(0.5, dist(p.x, p.y, tx, ty));
  b.vx = ((tx - p.x) / d) * choice.speed;
  b.vy = ((ty - p.y) / d) * choice.speed;
  b.destX = tx;
  b.destY = ty;
  b.arriveTick = s.tick + Math.max(1, Math.ceil(d / choice.speed / DT));
  b.targetIdx = choice.to;
  b.lofted = d > 30;
  b.shot = null;
  ev.push({ type: 'pass', tick: s.tick, from: me, to: choice.to, through: choice.through });
}

// ----------------------------------------------------------------- movement

interface Target {
  x: number;
  y: number;
  /** Fraction of top speed the player is willing to use. */
  effort: number;
}

/** Where the team shape wants this player, given the line height he is playing to. */
export function shapeTarget(def: PassageDef, s: MatchState, idx: number): Target {
  const team = teamOf(idx);
  const d = playerDef(def, idx);
  const p = s.players[idx]!;
  const P = LINE_PARAMS[p.lineHeight];
  const bx = lx(team, s.ball.x);
  const by = ly(team, s.ball.y);
  const inPoss = s.possession === team;

  let line: number;
  if (inPoss) {
    line = clamp(bx - P.possBehind, P.possMin, P.possMax);
  } else {
    line = P.min + (P.max - P.min) * clamp((bx - P.ballLow) / (P.ballHigh - P.ballLow), 0, 1);
    // Never leave the ball behind you: get goal-side.
    if (bx < line + 3) line = Math.max(6, bx - 3);
  }

  if (d.line === 'gk') {
    const sweep = line < 24 ? 2.5 : clamp((line - 30) * 0.5 + 4, 3, 16);
    const near = bx < 28;
    const gy = W / 2 + clamp((by - W / 2) * (near ? 0.25 : 0.12), -3.6, 3.6);
    return { x: lx(team, near ? 2.5 : sweep), y: ly(team, gy), effort: 0.8 };
  }

  let x = line;
  if (d.line === 'mid') x = line + P.gapMid + (inPoss ? (Math.abs(d.y - W / 2) > 20 ? 10 : 4) : 0);
  if (d.line === 'fwd') x = line + P.gapMid + P.gapFwd + (inPoss ? 8 : 0);
  if (inPoss) {
    if (d.line === 'mid') x = Math.max(x, bx - 8);
    const offs = offsideLine(s, team);
    // Forwards play on the shoulder of the last defender once the ball is near enough to find them.
    if (d.line === 'fwd') x = Math.max(x, bx + 8, Math.min(offs, bx + 26));
    if (d.line !== 'def') x = Math.min(x, offs - 0.6);
  }

  let y: number;
  if (inPoss) y = W / 2 + (d.y - W / 2) * 1.1 + (by - W / 2) * 0.15;
  else y = W / 2 + (d.y - W / 2) * 0.85 + (by - W / 2) * 0.38;

  // A little individual drift so the shape breathes.
  x += Math.sin(s.tick * 0.021 + idx * 1.7) * 0.7;
  y += Math.cos(s.tick * 0.017 + idx * 2.3) * 0.7;

  if (s.restart?.kind === 'kickoff') x = Math.min(x, s.restart.team === team ? 51 : 42);

  return { x: lx(team, clamp(x, 2, L - 2)), y: ly(team, clamp(y, 2, W - 2)), effort: 0.8 };
}

function movePlayers(def: PassageDef, s: MatchState): void {
  const b = s.ball;
  const targets: Target[] = [];
  for (let i = 0; i < 22; i++) targets.push(shapeTarget(def, s, i));

  const urgent = (i: number, x: number, y: number) => {
    targets[i] = { x, y, effort: 1 };
  };

  if (s.restart) {
    urgent(s.restart.takerIdx, b.x, b.y);
  } else if (b.mode === 'owned') {
    const owner = b.ownerIdx;
    const team = teamOf(owner);
    const o = s.players[owner]!;
    if (owner === gkOf(team)) {
      targets[owner] = { x: o.x, y: o.y, effort: 0.5 };
    } else {
      targets[owner] = dribbleTarget(s, owner);
    }
    assignPressers(def, s, targets);
  } else if (b.mode === 'flight' && !b.shot) {
    if (b.targetIdx >= 0) urgent(b.targetIdx, b.destX, b.destY);
    const passer = teamOf(Math.max(0, b.lastTouchIdx));
    const defending = other(passer);
    const chaser = closestTo(def, s, defending, b.destX, b.destY);
    if (chaser >= 0) {
      const c = s.players[chaser]!;
      const tArrive = dist(c.x, c.y, b.destX, b.destY) / playerDef(def, chaser).pace;
      const tBall = (b.arriveTick - s.tick) * DT;
      if (b.targetIdx < 0 || tArrive < tBall - 0.15) {
        // He can win it: go for the ball.
        urgent(chaser, b.destX, b.destY);
      } else {
        // Otherwise close the receiver down from goal-side.
        const gx = lx(defending, 0) - b.destX;
        const gy = W / 2 - b.destY;
        const gl = Math.hypot(gx, gy) || 1;
        urgent(chaser, b.destX + (gx / gl) * 2.4, b.destY + (gy / gl) * 2.4);
      }
    }
    if (b.targetIdx < 0) {
      const own = closestTo(def, s, passer, b.destX, b.destY);
      if (own >= 0) urgent(own, b.destX, b.destY);
    }
  } else if (b.mode === 'loose') {
    const px = clamp(b.x + b.vx * 0.3, 0.5, L - 0.5);
    const py = clamp(b.y + b.vy * 0.3, 0.5, W - 0.5);
    for (const t of ['home', 'away'] as const) {
      const c = closestTo(def, s, t, px, py, b.noTouchIdx, s.tick < b.noTouchUntilTick);
      if (c >= 0) urgent(c, px, py);
    }
  }

  for (let i = 0; i < 22; i++) {
    const p = s.players[i]!;
    const t = targets[i]!;
    const dx = t.x - p.x;
    const dy = t.y - p.y;
    const d = Math.hypot(dx, dy);
    const pace = playerDef(def, i).pace;
    const effort = d > 8 ? Math.max(t.effort, 0.93) : t.effort;
    const sp = Math.min(pace * effort, d * 3.5);
    const wx = d > 0.01 ? (dx / d) * sp : 0;
    const wy = d > 0.01 ? (dy / d) * sp : 0;
    let ax = wx - p.vx;
    let ay = wy - p.vy;
    const a = Math.hypot(ax, ay);
    const maxDv = 10 * DT;
    if (a > maxDv) {
      ax = (ax / a) * maxDv;
      ay = (ay / a) * maxDv;
    }
    p.vx += ax;
    p.vy += ay;
    p.x = clamp(p.x + p.vx * DT, 0.5, L - 0.5);
    p.y = clamp(p.y + p.vy * DT, 0.5, W - 0.5);
  }
}

function dribbleTarget(s: MatchState, owner: number): Target {
  const team = teamOf(owner);
  const o = s.players[owner]!;
  const cx = lx(team, o.x);
  const cy = ly(team, o.y);
  let ty = cx > 70 ? cy + (W / 2 - cy) * 0.2 : cy;
  const base = teamStart(other(team));
  let nearest = 5;
  for (let k = base; k < base + 11; k++) {
    const q = s.players[k]!;
    const qx = lx(team, q.x);
    if (qx < cx - 1) continue;
    const d = dist(q.x, q.y, o.x, o.y);
    if (d < nearest) {
      nearest = d;
      const qy = ly(team, q.y);
      ty = cy + (qy > cy ? -3.5 : 3.5);
    }
  }
  return { x: lx(team, Math.min(cx + 8, 99)), y: ly(team, clamp(ty, 2, W - 2)), effort: 0.72 };
}

/** The player of `team` who gets to (x, y) first. The keeper only comes inside his own box. */
function closestTo(def: PassageDef, s: MatchState, team: TeamId, x: number, y: number, exclude = -1, useExclude = false): number {
  const base = teamStart(team);
  let best = -1;
  let bt = Infinity;
  for (let i = base; i < base + 11; i++) {
    if (useExclude && i === exclude) continue;
    if (i === base && !inOwnBox(team, x, y)) continue;
    const t = dist(s.players[i]!.x, s.players[i]!.y, x, y) / playerDef(def, i).pace;
    if (t < bt) {
      bt = t;
      best = i;
    }
  }
  return best;
}

function assignPressers(def: PassageDef, s: MatchState, targets: Target[]): void {
  const owner = s.ball.ownerIdx;
  const attacking = teamOf(owner);
  const team = other(attacking);
  const ti = team === 'home' ? 0 : 1;
  const base = teamStart(team);
  const o = s.players[owner]!;
  const carrierX = lx(team, o.x);

  const eligible = (i: number) => {
    const d = playerDef(def, i);
    if (d.line === 'gk') return false;
    // Defenders hold the line unless the carrier is close to it.
    if (d.line === 'def') return carrierX <= lx(team, targets[i]!.x) + 7;
    return true;
  };

  let first = -1;
  let second = -1;
  let d1 = Infinity;
  let d2 = Infinity;
  for (let i = base + 1; i < base + 11; i++) {
    if (!eligible(i)) continue;
    const d = dist(s.players[i]!.x, s.players[i]!.y, o.x, o.y);
    if (d < d1) {
      second = first;
      d2 = d1;
      first = i;
      d1 = d;
    } else if (d < d2) {
      second = i;
      d2 = d;
    }
  }
  // Stick with the current presser unless someone is clearly closer.
  const cur = s.pressers[ti];
  if (cur >= base && cur < base + 11 && cur !== first && eligible(cur)) {
    const dc = dist(s.players[cur]!.x, s.players[cur]!.y, o.x, o.y);
    if (dc <= d1 + 2) {
      second = first;
      first = cur;
    }
  }
  s.pressers[ti] = first;
  s.pressers[ti === 0 ? 1 : 0] = -1;

  const goalX = lx(team, 0);
  const gx = goalX - o.x;
  const gy = W / 2 - o.y;
  const gl = Math.hypot(gx, gy) || 1;
  // Jockey in midfield; get tight in our own third.
  const gap = carrierX < 36 ? 1.2 : 2.3;
  if (first >= 0) targets[first] = { x: o.x + (gx / gl) * gap, y: o.y + (gy / gl) * gap, effort: 1 };
  if (second >= 0 && second !== first && carrierX < 34) {
    targets[second] = { x: o.x + (gx / gl) * 3.5, y: o.y + (gy / gl) * 3.5, effort: 1 };
  }
}

// -------------------------------------------------------------------- views

const r1 = (v: number) => Math.round(v * 10) / 10;

export function toFrame(def: PassageDef, s: MatchState, run: number): MatchFrame {
  const players: number[] = [];
  for (const p of s.players) players.push(r1(p.x), r1(p.y));
  let adopted = 0;
  for (let i = 0; i < 11; i++) if (s.players[i]!.lineHeight === s.teamLine.home) adopted |= 1 << i;
  return {
    run,
    tick: s.tick,
    phase: s.phase,
    clockSec: def.startClockSec + s.tick / TICKS_PER_SECOND,
    score: [s.score.home, s.score.away],
    possession: s.possession,
    ball: [r1(s.ball.x), r1(s.ball.y), s.ball.mode === 'owned' ? s.ball.ownerIdx : -1, r1(ballHeight(s))],
    players,
    lineHeight: s.teamLine.home,
    adopted,
  };
}

/** The simulation is flat; height is a presentation arc so long balls and shots read as airborne. */
function ballHeight(s: MatchState): number {
  const b = s.ball;
  if (b.mode !== 'flight') return 0;
  const span = Math.max(1, b.arriveTick - b.startTick);
  const p = clamp((s.tick - b.startTick) / span, 0, 1);
  const length = Math.hypot(b.vx, b.vy) * span * DT;
  const peak = b.shot ? 1.4 : b.lofted ? Math.min(7, length * 0.14) : Math.min(0.8, length * 0.03);
  return peak * 4 * p * (1 - p);
}

/** Average x of a team's four defenders, in pitch coordinates. */
export function backLineX(def: PassageDef, s: MatchState, team: TeamId): number {
  const base = teamStart(team);
  let sum = 0;
  let n = 0;
  for (let i = base; i < base + 11; i++) {
    if (playerDef(def, i).line !== 'def') continue;
    sum += s.players[i]!.x;
    n++;
  }
  return n ? sum / n : 0;
}
