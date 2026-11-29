// Headless tuning aid: run the test passage many times with a high and a deep
// line and print what kind of football comes out.
//   npm run sim:stats
import { readFileSync } from 'node:fs';
import { applyInstruction, backLineX, createMatch, kickOff, step, type PassageDef } from '../src/index';

const def = JSON.parse(
  readFileSync(new URL('../../scenario/passages/line-height-test.v1.json', import.meta.url), 'utf8'),
) as PassageDef;

const RUNS = Number(process.argv[2] ?? 40);

for (const mode of ['high', 'deep'] as const) {
  const via: Record<string, number> = {};
  const t = { passes: 0, through: 0, turnovers: 0, shotsH: 0, shotsA: 0, goalsH: 0, goalsA: 0, line: 0, lineN: 0, possA: 0, ticks: 0 };
  for (let r = 0; r < RUNS; r++) {
    const d = { ...def, seed: def.seed + r * 7919 };
    const s = createMatch(d);
    kickOff(s);
    if (mode === 'deep') applyInstruction(d, s, { id: 'x', type: 'lineHeight', team: 'home', value: 'deep' });
    while (s.phase === 'live') {
      for (const e of step(d, s)) {
        if (e.type === 'pass') {
          t.passes++;
          if (e.through) t.through++;
        } else if (e.type === 'turnover') {
          t.turnovers++;
          via[e.via] = (via[e.via] ?? 0) + 1;
        }
        else if (e.type === 'shot') e.by < 11 ? t.shotsH++ : t.shotsA++;
        else if (e.type === 'goal') e.team === 'home' ? t.goalsH++ : t.goalsA++;
      }
      t.ticks++;
      if (s.possession === 'away') {
        t.possA++;
        if (s.ball.x > 40 && s.ball.x < 70) {
          t.line += backLineX(d, s, 'home');
          t.lineN++;
        }
      }
    }
  }
  const per = (n: number) => (n / RUNS).toFixed(2);
  console.log('   turnovers by cause', Object.fromEntries(Object.entries(via).map(([k, v]) => [k, +(v / RUNS).toFixed(1)])));
  console.log(
    `${mode.padEnd(5)} per 15 min: passes ${per(t.passes)}  through ${per(t.through)}  turnovers ${per(t.turnovers)}  ` +
      `shots H/A ${per(t.shotsH)}/${per(t.shotsA)}  goals H/A ${per(t.goalsH)}/${per(t.goalsA)}  ` +
      `away poss ${((t.possA / t.ticks) * 100).toFixed(0)}%  home back line (ball in midfield) ${(t.line / Math.max(1, t.lineN)).toFixed(1)} m`,
  );
}
