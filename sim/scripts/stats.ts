// Developer balancing aid. This is the one place that plays the *upcoming*
// fixtures with each option; nothing here is shown to players (their reports
// come from past matches, see server/src/insights.ts).
//   npm run sim:stats [runs]
import { readFileSync } from 'node:fs';
import { applyInstruction, buildPassage, createMatch, kickOff, runPassage, step, type PassageDef, type SquadPlayer } from '../src/index';

const sc = JSON.parse(readFileSync(new URL('../../scenario/rescue/captain-decision.v1.json', import.meta.url), 'utf8'));
const RUNS = Number(process.argv[2] ?? 150);
const squad: SquadPlayer[] = [...sc.squad, sc.firm.player, sc.lead.player];
const slot = sc.xi.indexOf(sc.captainId);

function passageFor(cb: string, fixture: 1 | 2, training?: { restDefence?: boolean; passError?: number }, freshness?: Record<string, number>): PassageDef {
  const xi = sc.xi.map((id: string) => (id === sc.captainId ? cb : id));
  return buildPassage({
    id: sc.id, version: sc.version, title: sc.title, club: sc.club, squad, baseXi: sc.xi, xi,
    captainId: cb === sc.captainId ? cb : sc.viceCaptainId,
    opponent: fixture === 1 ? sc.opponent : sc.fixtureTwo.opponent,
    passage: fixture === 1 ? sc.passage : sc.fixtureTwo.passage,
    training, freshness,
  });
}

const f = (n: number, d = 2) => (n / RUNS).toFixed(d).padStart(6);

function table(title: string, rows: Array<[string, PassageDef, 'high' | 'deep']>) {
  console.log(`\n${title}`);
  console.log('variant                 | headers won | behind att/comp | races in his channel: faced / lost / value | 3rd entries | shots | value against | value for');
  for (const [label, def, line] of rows) {
    const t = { won: 0, lost: 0, att: 0, comp: 0, third: 0, shots: 0, xga: 0, xgf: 0, faced: 0, rlost: 0, rxg: 0 };
    for (let r = 0; r < RUNS; r++) {
      const { stats } = runPassage(def, { seed: def.seed + r * 7919, line });
      const h = stats.headers[slot];
      const race = stats.races[slot];
      t.won += h?.won ?? 0;
      t.lost += h?.lost ?? 0;
      t.att += stats.away.throughAttempts;
      t.comp += stats.away.throughCompleted;
      t.third += stats.away.thirdEntries;
      t.shots += stats.away.shots;
      t.xga += stats.away.xg;
      t.xgf += stats.home.xg;
      t.faced += race?.faced ?? 0;
      t.rlost += race?.lost ?? 0;
      t.rxg += race?.xg ?? 0;
    }
    const pct = t.won + t.lost ? `${Math.round((t.won / (t.won + t.lost)) * 100)}%` : ' - ';
    const lostPct = t.faced ? `${Math.round((t.rlost / t.faced) * 100)}%` : ' - ';
    const perLoss = t.rlost ? (t.rxg / t.rlost).toFixed(2) : ' - ';
    console.log(
      `${label.padEnd(23)} | ${pct.padStart(4)} of${f(t.won + t.lost, 1)} | ${f(t.att)}/${f(t.comp)} | ${f(t.faced)} faced, ${lostPct.padStart(4)} lost, ${perLoss} a goal per loss | ${f(t.third)} | ${f(t.shots)} | ${f(t.xga, 3)} | ${f(t.xgf, 3)}`,
    );
  }
}

console.log(`Averages over ${RUNS} paired seeds of a ${sc.passage.durationSec / 60}-minute spell. "Against" = what the opponent did to us. "Value" = what the chances were worth in goals.`);

const cbs: string[] = [sc.captainId, sc.firm.player.id, sc.lead.player.id, sc.successorId];
table(
  `Fixture one: ${sc.opponent.name}`,
  cbs.flatMap((cb) => (['high', 'deep'] as const).map((line): [string, PassageDef, 'high' | 'deep'] => [`${cb} ${line}`, passageFor(cb, 1), line])),
);
table(
  `Fixture two: ${sc.fixtureTwo.opponent.name} (low block, breaks)`,
  cbs.flatMap((cb) => (['high', 'deep'] as const).map((line): [string, PassageDef, 'high' | 'deep'] => [`${cb} ${line}`, passageFor(cb, 2), line])),
);
table(
  `Fixture two: what training changes (high line)`,
  [sc.captainId, sc.successorId].flatMap((cb) => [
    [`${cb} no focus`, passageFor(cb, 2), 'high'] as [string, PassageDef, 'high'],
    [`${cb} rest defence`, passageFor(cb, 2, { restDefence: true }), 'high'] as [string, PassageDef, 'high'],
    [`${cb} playing out`, passageFor(cb, 2, { passError: 0.6 }), 'high'] as [string, PassageDef, 'high'],
    [`${cb} tired (-6% pace)`, passageFor(cb, 2, undefined, { [cb]: 0.94 }), 'high'] as [string, PassageDef, 'high'],
  ]),
);

// How long does a friend wait to see a vote matter?
{
  const def = passageFor(sc.captainId, 1);
  let total = 0;
  let n = 0;
  for (let r = 0; r < RUNS; r++) {
    const d = { ...def, seed: def.seed + r * 7919 };
    const s = createMatch(d);
    kickOff(s);
    let appliedAt = -1;
    while (s.phase === 'live') {
      if (s.tick === 200) {
        applyInstruction(d, s, { id: 'x', type: 'lineHeight', team: 'home', value: 'deep' });
        appliedAt = s.tick;
      }
      const hit = step(d, s).some((e) => appliedAt >= 0 && ((e.type === 'entry' && e.team === 'away') || (e.type === 'pass' && e.through && e.from >= 11)));
      if (hit) {
        total += (s.tick - appliedAt) / 20;
        n++;
        break;
      }
    }
  }
  console.log(`\nAfter an instruction in fixture one, the next attack that tests it comes ${(total / Math.max(1, n)).toFixed(1)} s later on average.`);
}
