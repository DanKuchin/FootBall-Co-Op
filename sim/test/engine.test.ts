import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyInstruction, backLineX, buildPassage, createMatch, kickOff, runPassage, step, toFrame, type MatchState, type PassageDef, type SimEvent } from '../src/index';

function run2(d: PassageDef, s: MatchState, ticks: number): void {
  for (let i = 0; i < ticks; i++) step(d, s);
}

const def = JSON.parse(
  readFileSync(new URL('../../scenario/passages/line-height-test.v1.json', import.meta.url), 'utf8'),
) as PassageDef;

function live(): MatchState {
  const s = createMatch(def);
  kickOff(s);
  return s;
}

function run(s: MatchState, ticks: number): SimEvent[] {
  const all: SimEvent[] = [];
  for (let i = 0; i < ticks; i++) all.push(...step(def, s));
  return all;
}

const DROP = { id: 'ballot-1', type: 'lineHeight', team: 'home', value: 'deep' } as const;


describe('headers, organisation and balls in behind', () => {
  // The captain-decision passage, with whichever centre-back the test wants.
  const sc = JSON.parse(readFileSync(new URL('../../scenario/rescue/captain-decision.v1.json', import.meta.url), 'utf8'));
  const squad = [...sc.squad, sc.firm.player, sc.lead.player];
  const slot = sc.xi.indexOf(sc.captainId);
  const passage = (cb: string) =>
    buildPassage({
      id: sc.id, version: sc.version, title: sc.title, club: sc.club, squad, baseXi: sc.xi,
      xi: sc.xi.map((id: string) => (id === sc.captainId ? cb : id)),
      captainId: cb === sc.captainId ? cb : sc.viceCaptainId, opponent: sc.opponent, passage: { ...sc.passage, durationSec: 240 },
    });
  const total = (cb: string, line: 'high' | 'deep', runs: number) => {
    const t = { won: 0, lost: 0, behind: 0, third: 0, xgFor: 0 };
    for (let r = 0; r < runs; r++) {
      const { stats } = runPassage(passage(cb), { seed: 4242 + r * 7919, line });
      t.won += stats.headers[slot]?.won ?? 0;
      t.lost += stats.headers[slot]?.lost ?? 0;
      t.behind += stats.away.throughAttempts;
      t.third += stats.away.thirdEntries;
      t.xgFor += stats.home.xg;
    }
    return t;
  };

  it('gives the captain something a replacement lacks: he wins far more headers', () => {
    const captain = total(sc.captainId, 'high', 24);
    const academy = total(sc.successorId, 'high', 24);
    expect(captain.won + captain.lost).toBeGreaterThan(20);
    expect(captain.won / (captain.won + captain.lost)).toBeGreaterThan(academy.won / (academy.won + academy.lost) + 0.12);
  });

  it('makes dropping deep a real trade: no balls in behind, but more territory conceded and less created', () => {
    const high = total(sc.captainId, 'high', 24);
    const deep = total(sc.captainId, 'deep', 24);
    expect(high.behind).toBeGreaterThan(10);
    expect(deep.behind).toBeLessThan(high.behind / 4);
    expect(deep.third).toBeGreaterThan(high.third);
    expect(deep.xgFor).toBeLessThan(high.xgFor);
  });

  it('lets a runner who was onside when the pass was played get beyond the last defender', () => {
    const def = passage(sc.captainId);
    let beyond = 0;
    let played = 0;
    for (let r = 0; r < 12 && beyond < 3; r++) {
      const d = { ...def, seed: 99 + r * 7919 };
      const s = createMatch(d);
      kickOff(s);
      let runner = -1;
      let until = 0;
      while (s.phase === 'live') {
        for (const e of step(d, s)) {
          if (e.type === 'pass' && e.through && e.from >= 11) {
            const deepest = Math.min(...s.players.slice(1, 11).map((p) => p.x));
            // Onside at the moment of the pass (the away side attacks towards x = 0).
            expect(s.players[e.to]!.x).toBeGreaterThanOrEqual(deepest - 0.35);
            runner = e.to;
            until = s.tick + 60;
            played++;
          }
        }
        if (runner >= 0) {
          const deepest = Math.min(...s.players.slice(1, 11).map((p) => p.x));
          if (s.players[runner]!.x < deepest - 1) {
            beyond++;
            runner = -1;
          } else if (s.tick > until) runner = -1;
        }
      }
    }
    expect(played).toBeGreaterThanOrEqual(3);
    expect(beyond).toBeGreaterThanOrEqual(3);
  });

  it('tells a less organised back line the new plan more slowly', () => {
    const react = (cb: string) => {
      const d = passage(cb);
      const s = createMatch(d);
      kickOff(s);
      run2(d, s, 60);
      applyInstruction(d, s, { id: 'x', type: 'lineHeight', team: 'home', value: 'deep' });
      const before = s.tick;
      const ticks: number[] = [];
      for (let i = 0; i < 200; i++) for (const e of step(d, s)) if (e.type === 'adopted' && [1, 3, 4].includes(e.player)) ticks.push(e.tick - before);
      return Math.max(...ticks);
    };
    expect(react(sc.successorId)).toBeGreaterThan(react(sc.captainId) + 10);
  });
});

describe('getting out against a side that presses', () => {
  const sc = JSON.parse(readFileSync(new URL('../../scenario/rescue/captain-decision.v1.json', import.meta.url), 'utf8'));
  const squad = [...sc.squad, sc.firm.player, sc.lead.player];
  const passage = (out: 'short' | 'long', durationSec = 240) =>
    buildPassage({ id: sc.id, version: sc.version, title: sc.title, club: { ...sc.club, buildup: out }, squad, baseXi: sc.xi, xi: sc.xi, captainId: sc.captainId, opponent: sc.opponent, passage: { ...sc.passage, durationSec } });
  const total = (out: 'short' | 'long', runs: number, durationSec = 240) => {
    const t = { lostHigh: 0, pressShots: 0, backLong: 0, backShort: 0 };
    const d = passage(out, durationSec);
    for (let i = 0; i < runs; i++) {
      const { stats } = runPassage(d, {
        seed: d.seed + i * 7919,
        onTick: (_s, events) => {
          for (const e of events) {
            if (e.type !== 'pass' || e.from >= 11) continue;
            const line = d.home.players[e.from]!.line;
            if (line === 'def' || line === 'gk') e.lofted ? t.backLong++ : t.backShort++;
          }
        },
      });
      t.lostHigh += stats.away.highRegains;
      t.pressShots += stats.away.sources.press.shots;
    }
    return t;
  };

  it('makes the two plans look different and cost different things', () => {
    expect(sc.opponent.press).toBe(true);
    // Whole matches, and enough of them: over a few short spells the difference drowns in luck.
    const short = total('short', 24, 600);
    const long = total('long', 24, 600);
    // Told to go over the press, the back players mostly do; told to play through it, they almost never do.
    expect(long.backLong).toBeGreaterThan(long.backShort * 0.7);
    expect(short.backLong).toBeLessThan(short.backShort * 0.4);
    // Playing through it is where the ball gets lost in our own half, and where their quick shots come from.
    expect(short.lostHigh).toBeGreaterThan(long.lostHigh * 1.25);
    expect(short.pressShots).toBeGreaterThan(long.pressShots);
  });

  it('changes plan the moment the instruction lands, once', () => {
    const d = passage('short');
    const s = createMatch(d);
    kickOff(s);
    expect(s.teamBuildup).toEqual({ home: 'short', away: 'mixed' });
    const go = { id: 'b-long', type: 'buildup', team: 'home', value: 'long' } as const;
    expect(applyInstruction(d, s, go)).toBe(true);
    expect(applyInstruction(d, s, go)).toBe(false);
    expect(s.teamBuildup.home).toBe('long');
    expect(toFrame(d, s, 1).buildup).toBe('long');
  });
});

describe('the goalkeeper', () => {
  const sc = JSON.parse(readFileSync(new URL('../../scenario/rescue/captain-decision.v1.json', import.meta.url), 'utf8'));
  const squad = [...sc.squad, sc.firm.player, sc.lead.player];

  it('is never tackled while he holds the ball in his own area', () => {
    // Found in a playtest: a forward took the ball off the keeper straight after a save and scored.
    const d = buildPassage({ id: sc.id, version: sc.version, title: sc.title, club: sc.club, squad, baseXi: sc.xi, xi: sc.xi, captainId: sc.captainId, opponent: sc.opponent, passage: { ...sc.passage, durationSec: 240 } });
    let saves = 0;
    for (let r = 0; r < 8; r++) {
      const run = { ...d, seed: 48151623 + r * 7919 };
      const s = createMatch(run);
      kickOff(s);
      while (s.phase === 'live') {
        const keeper = s.ball.mode === 'owned' && (s.ball.ownerIdx === 0 || s.ball.ownerIdx === 11) ? s.ball.ownerIdx : -1;
        const inBox = keeper >= 0 && (keeper === 0 ? s.players[0]!.x < 16.5 : s.players[11]!.x > 105 - 16.5) && Math.abs(s.players[keeper]!.y - 34) < 20.16;
        for (const e of step(run, s)) {
          if (e.type === 'turnover' && e.via === 'save') saves++;
          // Whatever takes the ball from a keeper in his box, it is not a tackle (or a ball knocked loose by one).
          if (inBox && e.type === 'turnover' && (e.via === 'tackle' || e.via === 'loose')) throw new Error(`keeper dispossessed at tick ${e.tick} of run ${r}`);
        }
        if (inBox && s.ball.mode === 'loose') throw new Error(`ball knocked out of the keeper's hands at tick ${s.tick} of run ${r}`);
      }
    }
    expect(saves).toBeGreaterThan(3);
  });
});

describe('the laws of the game', () => {
  // The captain-decision passage as the board inherits it: a second half that starts from the centre spot.
  const sc = JSON.parse(readFileSync(new URL('../../scenario/rescue/captain-decision.v1.json', import.meta.url), 'utf8'));
  const squad = [...sc.squad, sc.firm.player, sc.lead.player];
  const base = buildPassage({
    id: sc.id, version: sc.version, title: sc.title, club: sc.club, squad, baseXi: sc.xi, xi: sc.xi,
    captainId: sc.captainId, opponent: sc.opponent, passage: { ...sc.passage, durationSec: 240 },
  });
  const seeded = (r: number): PassageDef => ({ ...base, seed: 4242 + r * 7919 });
  const L = 105;
  const W = 68;
  /** Play `runs` short matches; call `each` after every tick with what the restart was before it. */
  const playAll = (runs: number, each: (d: PassageDef, s: MatchState, ev: SimEvent[], before: MatchState['restart'], ballBefore: [number, number]) => void) => {
    for (let r = 0; r < runs; r++) {
      const d = seeded(r);
      const s = createMatch(d);
      kickOff(s);
      while (s.phase === 'live') {
        const before = s.restart ? { ...s.restart } : null;
        const ball: [number, number] = [s.ball.x, s.ball.y];
        each(d, s, step(d, s), before, ball);
      }
    }
  };

  it('starts the half from the centre spot, each side in its own half', () => {
    expect(sc.passage).toMatchObject({ startingOwner: 'kickoff', startClockSec: 45 * 60, clockRate: 4.5 });
    const s = createMatch(base);
    expect(s.restart).toMatchObject({ kind: 'kickoff', team: 'away' });
    expect(s.ball).toMatchObject({ mode: 'dead', x: L / 2, y: W / 2 });
    // Home defend x = 0. Nobody is over halfway, and the kicker stands on the ball.
    for (let i = 0; i < 11; i++) expect(s.players[i]!.x, `home ${i}`).toBeLessThan(L / 2);
    for (let i = 11; i < 22; i++) expect(s.players[i]!.x, `away ${i}`).toBeGreaterThan(L / 2);
    const kicker = s.players[s.restart!.takerIdx]!;
    expect(Math.hypot(kicker.x - L / 2, kicker.y - W / 2)).toBeLessThan(1.3);
    expect(toFrame(base, s, 1).clockSec).toBe(45 * 60);
    // Two seconds in, he has kicked off and the ball is in play with his side.
    kickOff(s);
    run2(base, s, 60);
    expect(s.restart).toBeNull();
    expect(s.possession).toBe('away');
    expect(s.ball.mode).not.toBe('dead');
  });

  it('has corners, fouls, bookings and offsides, and remembers who is on a yellow card', () => {
    const n = { corner: 0, foul: 0, offside: 0, setPiece: 0, cards: 0 };
    let bookedAtTheEnd = 0;
    playAll(12, (_d, s, ev) => {
      for (const e of ev) {
        if (e.type === 'corner') n.corner++;
        else if (e.type === 'offside') n.offside++;
        else if (e.type === 'setPiece') n.setPiece++;
        else if (e.type === 'foul') {
          n.foul++;
          if (e.card) {
            n.cards++;
            // A foul is one side on the other, and the card goes to the man who committed it.
            expect(s.booked).toContain(e.by);
          }
          expect(e.by < 11).not.toBe(e.on < 11);
        } else if (e.type === 'finished') {
          // Nobody is booked twice: a man on a yellow stays on his feet.
          expect(new Set(s.booked).size).toBe(s.booked!.length);
          bookedAtTheEnd += s.booked!.length;
        }
      }
    });
    // Twelve four-minute matches: a few of each a match, as in a real game (the realism report has the rates).
    expect(n.corner).toBeGreaterThan(10);
    expect(n.foul).toBeGreaterThan(25);
    expect(n.offside).toBeGreaterThan(4);
    expect(n.setPiece).toBeGreaterThan(5);
    expect(n.cards).toBeGreaterThan(3);
    expect(n.cards).toBeLessThan(n.foul * 0.4);
    expect(bookedAtTheEnd).toBe(n.cards);
  });

  it('awards a corner or a free kick to the right side, and takes a corner from the flag', () => {
    let corners = 0;
    let pending: 'home' | 'away' | null = null;
    playAll(8, (_d, s, ev, before, ball) => {
      for (const e of ev) {
        if (e.type === 'corner') {
          expect(s.restart).toMatchObject({ kind: 'corner', team: e.team });
          // At the goal line the side is attacking, on one touchline or the other.
          expect(Math.abs(s.ball.x - (e.team === 'home' ? L : 0))).toBeLessThan(1);
          expect(Math.min(s.ball.y, W - s.ball.y)).toBeLessThan(1);
          pending = e.team;
        }
        if (e.type === 'foul' && !e.penalty) expect(s.restart).toMatchObject({ kind: 'freeKick', team: e.on < 11 ? 'home' : 'away' });
        if (e.type === 'offside') expect(s.restart).toMatchObject({ kind: 'freeKick', team: e.player < 11 ? 'away' : 'home' });
      }
      // The corner is swung into the area: a lofted cross from the flag by the side that won it.
      if (before?.kind === 'corner' && !s.restart) {
        corners++;
        expect(before.team).toBe(pending);
        expect(Math.min(ball[1], W - ball[1])).toBeLessThan(1);
        expect(s.ball).toMatchObject({ mode: 'flight', cross: true, lofted: true, setPiece: true });
        expect(Math.abs(s.ball.destX - (before.team === 'home' ? L : 0))).toBeLessThan(14);
        expect(ev.some((e) => e.type === 'pass' && e.cross && e.from === before.takerIdx)).toBe(true);
      }
    });
    expect(corners).toBeGreaterThan(5);
  });

  it('moves the other side back ten yards from a free kick', () => {
    let kicks = 0;
    let clear = 0;
    let offenderBack = 0;
    let offender = -1;
    playAll(40, (_d, s, ev, before, ball) => {
      for (const e of ev) {
        if (e.type === 'foul') offender = e.by;
        if (e.type === 'offside') offender = e.player;
      }
      // An ordinary free kick (not one near goal, where both sides set up) has just been taken.
      if (!(before?.kind === 'freeKick' && !before.setPiece && !s.restart)) return;
      kicks++;
      const base = before.team === 'home' ? 11 : 0;
      let nearest = Infinity;
      for (let i = base + 1; i < base + 11; i++) {
        const p = s.players[i]!;
        const d = Math.hypot(p.x - ball[0], p.y - ball[1]);
        nearest = Math.min(nearest, d);
        // Nobody stands over the ball: anyone closer than ten yards is on the move.
        if (Math.hypot(p.vx, p.vy) < 1.5) expect(d, `player ${i} standing ${d.toFixed(1)} m from a free kick`).toBeGreaterThan(8);
      }
      if (nearest >= 8.5) clear++;
      // And nobody at all is close when it is taken, moving or not.
      expect(nearest, `someone ${nearest.toFixed(1)} m from a free kick as it is taken`).toBeGreaterThan(7.5);
      // The man who gave it away has gone back.
      const o = s.players[offender]!;
      const d = Math.hypot(o.x - ball[0], o.y - ball[1]);
      expect(d).toBeGreaterThan(7);
      if (d >= 9) offenderBack++;
    });
    expect(kicks).toBeGreaterThan(80);
    expect(offenderBack / kicks).toBeGreaterThan(0.9);
    // Nearly always nobody at all is inside ten yards, give or take a stride.
    expect(clear / kicks).toBeGreaterThan(0.95);
  });

  it('gives a penalty for a foul in the area: from the spot, with only the keeper to beat', () => {
    let penalties = 0;
    let taker = -1;
    let waiting = false;
    playAll(24, (_d, s, ev, before) => {
      for (const e of ev) {
        if (e.type === 'foul' && e.penalty) {
          penalties++;
          waiting = true;
          const attacking = e.on < 11 ? 'home' : 'away';
          // The foul was by a defender inside his own area.
          const o = s.players[e.on]!;
          expect(attacking === 'home' ? L - o.x : o.x).toBeLessThan(16.5);
          expect(s.restart).toMatchObject({ kind: 'penalty', team: attacking });
          expect(s.ball.mode).toBe('dead');
          expect(Math.abs(s.ball.x - (attacking === 'home' ? L - 11 : 11))).toBeLessThan(0.01);
          expect(s.ball.y).toBe(W / 2);
          taker = s.restart!.takerIdx;
          expect(ev.some((x) => x.type === 'setPiece' && x.kind === 'penalty' && x.taker === taker)).toBe(true);
        }
        if (e.type === 'shot' && waiting) {
          // The next shot is the penalty itself.
          waiting = false;
          expect(before?.kind).toBe('penalty');
          expect(e).toMatchObject({ by: taker, xg: 0.76, header: false });
          expect(e.dist).toBeCloseTo(11, 0);
          expect(e.outcome).not.toBe('blocked');
          // Everyone else is out of the area when it is struck.
          const attacking = taker < 11 ? 'home' : 'away';
          for (let i = 0; i < 22; i++) {
            if (i === taker || i === (attacking === 'home' ? 11 : 0)) continue;
            const p = s.players[i]!;
            const depth = attacking === 'home' ? L - p.x : p.x;
            expect(depth > 16.5 || Math.abs(p.y - W / 2) > 20.16, `player ${i} is in the area`).toBe(true);
          }
        }
      }
    });
    expect(penalties).toBeGreaterThanOrEqual(1);
    expect(waiting).toBe(false);
  });

  it('lets a shot be blocked, pushed away or hit the post, and counts a goal only when the ball goes in', () => {
    const shots: Record<string, number> = {};
    const ends: Record<string, number> = {};
    let goals = 0;
    let scored = 0;
    playAll(40, (d, s, ev) => {
      for (const e of ev) {
        if (e.type === 'shot') {
          shots[e.outcome] = (shots[e.outcome] ?? 0) + 1;
          expect(e.xg).toBeGreaterThan(0);
          expect(e.xg).toBeLessThanOrEqual(0.76);
          // Nobody blocks a header; a block needs a defender in the way of a shot.
          if (e.header) expect(e.outcome).not.toBe('blocked');
        } else if (e.type === 'shotEnd') ends[e.outcome] = (ends[e.outcome] ?? 0) + 1;
        else if (e.type === 'goal') goals++;
        else if (e.type === 'finished') scored += s.score.home + s.score.away - d.score.home - d.score.away;
      }
    });
    const all = Object.values(shots).reduce((a, b) => a + b, 0);
    expect(Object.keys(shots).sort()).toEqual(expect.arrayContaining(['blocked', 'goal', 'parry', 'save', 'wide']));
    // Roughly a real match's mix: about a quarter blocked, about one in ten a goal.
    expect(shots.blocked! / all).toBeGreaterThan(0.15);
    expect(shots.blocked! / all).toBeLessThan(0.4);
    expect(shots.goal! / all).toBeGreaterThan(0.04);
    expect(shots.goal! / all).toBeLessThan(0.16);
    // A goal is a shot that ended in the net: the three counts agree (a shot still in the air at the whistle never lands).
    expect(ends.goal).toBe(goals);
    expect(scored).toBe(goals);
    expect(shots.goal! - goals).toBeGreaterThanOrEqual(0);
    expect(shots.goal! - goals).toBeLessThanOrEqual(2);
  });
});

describe('match engine', () => {
  it('does nothing until kick-off', () => {
    const s = createMatch(def);
    const before = JSON.stringify(s);
    step(def, s);
    expect(JSON.stringify(s)).toBe(before);
  });

  it('is deterministic for the same seed', () => {
    const a = live();
    const b = live();
    run(a, 2400);
    run(b, 2400);
    expect(a).toEqual(b);
  });

  it('continues identically from a JSON snapshot', () => {
    const a = live();
    run(a, 700);
    const b = JSON.parse(JSON.stringify(a)) as MatchState;
    run(a, 1500);
    run(b, 1500);
    expect(b).toEqual(a);
  });

  it('keeps everyone on the pitch and the state finite', () => {
    const s = live();
    for (let i = 0; i < 6000; i++) {
      step(def, s);
      for (const p of s.players) {
        expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.x).toBeLessThanOrEqual(105);
        expect(p.y).toBeGreaterThanOrEqual(0);
        expect(p.y).toBeLessThanOrEqual(68);
      }
      expect(Number.isFinite(s.ball.x) && Number.isFinite(s.ball.y)).toBe(true);
    }
  });

  it('ends the passage after its duration', () => {
    const s = live();
    const events = run(s, def.durationSec * 20 + 50);
    expect(s.phase).toBe('finished');
    expect(s.tick).toBe(def.durationSec * 20);
    expect(events.filter((e) => e.type === 'finished')).toHaveLength(1);
  });

  it('applies an instruction exactly once per id', () => {
    const s = live();
    run(s, 100);
    expect(applyInstruction(def, s, DROP)).toBe(true);
    const after = JSON.stringify(s);
    expect(applyInstruction(def, s, DROP)).toBe(false);
    expect(JSON.stringify(s)).toBe(after);
    expect(s.appliedInstructionIds).toEqual(['ballot-1']);
    expect(s.teamLine.home).toBe('deep');
  });

  it('lets players react individually, the captain first', () => {
    const s = live();
    run(s, 100);
    applyInstruction(def, s, DROP);
    expect(s.players.slice(0, 11).every((p) => p.lineHeight === 'high')).toBe(true);
    const adopted = run(s, 200).filter((e) => e.type === 'adopted');
    expect(adopted).toHaveLength(11);
    const captain = def.home.players.findIndex((p) => p.captain);
    expect(adopted[0]).toMatchObject({ player: captain, lineHeight: 'deep' });
    const ticks = new Set(adopted.map((e) => e.tick));
    expect(ticks.size).toBeGreaterThan(5);
    expect(toFrame(def, s, 1).adopted).toBe(0b11111111111);
    // The opposition never received the instruction.
    expect(s.players.slice(11).every((p) => p.lineHeight === 'mid')).toBe(true);
  });

  it('visibly drops the back line when the ball is in midfield', () => {
    // Same seed, same moment; the only difference is the instruction.
    const high = live();
    const deep = live();
    applyInstruction(def, deep, DROP);
    let sumHigh = 0;
    let sumDeep = 0;
    let nHigh = 0;
    let nDeep = 0;
    for (let i = 0; i < 6000; i++) {
      step(def, high);
      step(def, deep);
      if (i <= 200 || i % 20 !== 0) continue;
      // Open play only: at a corner or a free kick everyone goes where the set piece puts them.
      if (!high.restart) {
        sumHigh += backLineX(def, high, 'home');
        nHigh++;
      }
      if (!deep.restart) {
        sumDeep += backLineX(def, deep, 'home');
        nDeep++;
      }
    }
    expect(sumHigh / nHigh - sumDeep / nDeep).toBeGreaterThan(5);
  });
});
