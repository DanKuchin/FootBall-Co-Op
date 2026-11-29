import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyInstruction, backLineX, createMatch, kickOff, step, toFrame, type MatchState, type PassageDef, type SimEvent } from '../src/index';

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
    let n = 0;
    for (let i = 0; i < 6000; i++) {
      step(def, high);
      step(def, deep);
      if (i > 200 && i % 20 === 0) {
        sumHigh += backLineX(def, high, 'home');
        sumDeep += backLineX(def, deep, 'home');
        n++;
      }
    }
    expect(sumHigh / n - sumDeep / n).toBeGreaterThan(5);
  });
});
