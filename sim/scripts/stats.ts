// Headless tuning aid. Plays the captain-decision passage many times for each
// centre-back option and each line height, using the same seeds for every
// variant so the comparison is like for like.
//   npm run sim:stats [runs]
import { readFileSync } from 'node:fs';
import { applyInstruction, buildPassage, createMatch, kickOff, runPassage, step, type PassageDef, type SquadPlayer } from '../src/index';

const sc = JSON.parse(readFileSync(new URL('../../scenario/rescue/captain-decision.v1.json', import.meta.url), 'utf8'));
const RUNS = Number(process.argv[2] ?? 150);
const squad: SquadPlayer[] = [...sc.squad, sc.firm.player, sc.lead.player];

function passageFor(cb: string): PassageDef {
  const xi = sc.xi.map((id: string) => (id === sc.captainId ? cb : id));
  return buildPassage({
    id: sc.id, version: sc.version, title: sc.title, club: sc.club, squad, baseXi: sc.xi, xi,
    captainId: cb === sc.captainId ? cb : sc.viceCaptainId, opponent: sc.opponent, passage: sc.passage,
  });
}

const f = (n: number, d = 2) => (n / RUNS).toFixed(d).padStart(6);
console.log(`Per ${sc.passage.durationSec / 60}-minute passage, average of ${RUNS} paired seeds. "Against" = what Castleton did to us.\n`);
console.log('centre-back line  | headers won | behind att/comp | 3rd entries | box entries | shots (long) | xG against | xG for | line m');
for (const cb of [sc.captainId, sc.firm.player.id, sc.lead.player.id, sc.successorId]) {
  const def = passageFor(cb);
  const slot = sc.xi.indexOf(sc.captainId);
  for (const line of ['high', 'deep'] as const) {
    const t = { won: 0, lost: 0, att: 0, comp: 0, third: 0, box: 0, shots: 0, long: 0, xga: 0, xgf: 0, line: 0 };
    for (let r = 0; r < RUNS; r++) {
      const { stats, homeLineX } = runPassage(def, { seed: sc.passage.seed + r * 7919, line });
      const h = stats.headers[slot];
      t.won += h?.won ?? 0;
      t.lost += h?.lost ?? 0;
      t.att += stats.away.throughAttempts;
      t.comp += stats.away.throughCompleted;
      t.third += stats.away.thirdEntries;
      t.box += stats.away.boxEntries;
      t.shots += stats.away.shots;
      t.long += stats.away.longShots;
      t.xga += stats.away.xg;
      t.xgf += stats.home.xg;
      t.line += homeLineX;
    }
    const pct = t.won + t.lost ? `${Math.round((t.won / (t.won + t.lost)) * 100)}%` : ' - ';
    console.log(
      `${cb.padEnd(9)} ${line.padEnd(5)} | ${pct.padStart(4)} of${f(t.won + t.lost, 1)} | ${f(t.att)}/${f(t.comp)} | ${f(t.third)}      | ${f(t.box)}      | ${f(t.shots)} (${f(t.long).trim()}) | ${f(t.xga, 3)}     | ${f(t.xgf, 3)} | ${f(t.line, 1)}`,
    );
  }
}

// How long does a friend wait to see a vote matter? Drop the line ten seconds
// in and time the next moment Castleton threaten the space it was about.
{
  const def = passageFor(sc.captainId);
  let total = 0;
  let n = 0;
  for (let r = 0; r < RUNS; r++) {
    const d = { ...def, seed: sc.passage.seed + r * 7919 };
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
  console.log(`\nAfter an instruction, the next Castleton attack that tests it comes ${(total / Math.max(1, n)).toFixed(1)} s later on average (${n}/${RUNS} runs had one).`);
}
