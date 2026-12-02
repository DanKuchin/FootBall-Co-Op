// How the football compares with the real game. A developer tool: it plays
// both fixtures as the board inherits them, many times, counts what a match
// contains, and sets the averages beside what a real second half contains.
// Its output is docs/realism-report.md.
//   npm run sim:realism [runs]
import { readFileSync, writeFileSync } from 'node:fs';
import { ENGINE_VERSION, buildPassage, createMatch, kickOff, step, type PassageDef, type SimEvent, type SquadPlayer } from '../src/index';

const sc = JSON.parse(readFileSync(new URL('../../scenario/rescue/captain-decision.v1.json', import.meta.url), 'utf8'));
const RUNS = Number(process.argv[2] ?? 100);
const squad: SquadPlayer[] = [...sc.squad, sc.firm.player, sc.lead.player];

function passage(fixture: 1 | 2): PassageDef {
  return buildPassage({
    id: sc.id, version: sc.version, title: sc.title,
    club: { ...sc.club, buildup: fixture === 1 ? sc.club.buildup : undefined },
    squad, baseXi: sc.xi, xi: sc.xi, captainId: sc.captainId,
    opponent: fixture === 1 ? sc.opponent : sc.fixtureTwo.opponent,
    passage: fixture === 1 ? sc.passage : sc.fixtureTwo.passage,
  });
}

interface Count {
  goals: number; shots: number; onTarget: number; blocked: number; offTarget: number; woodwork: number;
  xg: number; shotDist: number; headersAtGoal: number;
  passes: number; completed: number; longBalls: number; crosses: number; through: number;
  aerials: number; tackles: number; interceptions: number;
  corners: number; throwIns: number; goalKicks: number; freeKicks: number; fouls: number; yellows: number; reds: number; penalties: number; offsides: number;
  homeTicks: number; ticks: number; goalless: number; setPieceGoals: number;
}
const zero = (): Count => ({
  goals: 0, shots: 0, onTarget: 0, blocked: 0, offTarget: 0, woodwork: 0, xg: 0, shotDist: 0, headersAtGoal: 0,
  passes: 0, completed: 0, longBalls: 0, crosses: 0, through: 0, aerials: 0, tackles: 0, interceptions: 0,
  corners: 0, throwIns: 0, goalKicks: 0, freeKicks: 0, fouls: 0, yellows: 0, reds: 0, penalties: 0, offsides: 0,
  homeTicks: 0, ticks: 0, goalless: 0, setPieceGoals: 0,
});

function play(def: PassageDef, seed: number, c: Count): void {
  const d = { ...def, seed };
  const s = createMatch(d);
  kickOff(s);
  let lastRestart = '';
  let goals = 0;
  let setPieceUntil = -1;
  while (s.phase === 'live') {
    const events: SimEvent[] = step(d, s);
    c.ticks++;
    if (s.possession === 'home') c.homeTicks++;
    const kind = s.restart ? `${s.restart.kind}@${s.restart.readyTick}` : '';
    if (kind && kind !== lastRestart) {
      const k = s.restart!.kind as string;
      if (k === 'throwIn') c.throwIns++;
      else if (k === 'goalKick') c.goalKicks++;
      else if (k === 'corner') c.corners++;
      else if (k === 'freeKick') c.freeKicks++;
      else if (k === 'penalty') c.penalties++;
      // A goal counts as coming from a set piece when it follows a corner, a penalty or a free kick near goal within ten seconds of it being taken.
      if (k === 'corner' || k === 'penalty' || (k === 'freeKick' && s.restart!.setPiece)) setPieceUntil = s.restart!.readyTick + 10 * 20;
    }
    lastRestart = kind;
    for (const e of events as Array<SimEvent & Record<string, unknown>>) {
      switch (e.type as string) {
        case 'pass': c.passes++; if (e.cross) c.crosses++; else if (e.lofted) c.longBalls++; if (e.through) c.through++; break;
        case 'received': c.completed++; break;
        case 'aerial': c.aerials++; break;
        case 'turnover': if (e.via === 'tackle') c.tackles++; else if (e.via === 'interception') c.interceptions++; break;
        case 'shot': {
          c.shots++; c.xg += e.xg as number; c.shotDist += e.dist as number; if (e.header) c.headersAtGoal++;
          const o = e.outcome as string;
          if (o === 'goal' || o === 'save' || o === 'parry') c.onTarget++;
          else if (o === 'blocked') c.blocked++;
          else { c.offTarget++; if (o === 'post') c.woodwork++; }
          break;
        }
        case 'goal': c.goals++; goals++; if (s.tick <= setPieceUntil) c.setPieceGoals++; break;
        case 'foul': c.fouls++; if (e.card === 'yellow') c.yellows++; if (e.card === 'red') c.reds++; break;
        case 'offside': c.offsides++; break;
      }
    }
  }
  if (goals === 0) c.goalless++;
}

interface Row { what: string; real: string; lo: number; hi: number; get: (c: Count) => number; digits?: number; unit?: string }
const per = (v: number) => v / RUNS;
// What a real second half contains, both sides together. Whole-match league averages halved, with the
// second half's larger share of goals and cards. These are round reference ranges, not one season's table.
const rows: Row[] = [
  { what: 'Goals', real: '1.4 to 1.8', lo: 1.4, hi: 1.8, get: (c) => per(c.goals), digits: 2 },
  { what: 'Halves with no goal', real: '20 to 25%', lo: 20, hi: 25, get: (c) => (c.goalless / RUNS) * 100, digits: 0, unit: '%' },
  { what: 'Shots', real: '12.5 to 15.5', lo: 12.5, hi: 15.5, get: (c) => per(c.shots) },
  { what: 'Shots on target', real: '32 to 37% of shots', lo: 32, hi: 37, get: (c) => (c.onTarget / Math.max(1, c.shots)) * 100, digits: 0, unit: '%' },
  { what: 'Shots blocked', real: '24 to 29% of shots', lo: 24, hi: 29, get: (c) => (c.blocked / Math.max(1, c.shots)) * 100, digits: 0, unit: '%' },
  { what: 'Goals per shot', real: '10 to 12%', lo: 10, hi: 12, get: (c) => (c.goals / Math.max(1, c.shots)) * 100, digits: 1, unit: '%' },
  { what: 'Average shot distance', real: '16 to 18 m', lo: 16, hi: 18, get: (c) => c.shotDist / Math.max(1, c.shots), unit: ' m' },
  { what: 'Goals from a set piece', real: '25 to 33% of goals', lo: 25, hi: 33, get: (c) => (c.setPieceGoals / Math.max(1, c.goals)) * 100, digits: 0, unit: '%' },
  { what: 'Corners', real: '4.5 to 5.5', lo: 4.5, hi: 5.5, get: (c) => per(c.corners) },
  { what: 'Fouls', real: '10 to 12', lo: 10, hi: 12, get: (c) => per(c.fouls) },
  { what: 'Yellow cards', real: '2 to 2.8', lo: 2, hi: 2.8, get: (c) => per(c.yellows) },
  { what: 'Penalties', real: '0.12 to 0.18', lo: 0.12, hi: 0.18, get: (c) => per(c.penalties), digits: 2 },
  { what: 'Offsides', real: '1.5 to 2.2', lo: 1.5, hi: 2.2, get: (c) => per(c.offsides) },
  { what: 'Headers contested', real: '14 to 20', lo: 14, hi: 20, get: (c) => per(c.aerials) },
  { what: 'Tackles that win the ball', real: '9 to 12', lo: 9, hi: 12, get: (c) => per(c.tackles) },
  { what: 'Passes completed', real: '78 to 85% of passes', lo: 78, hi: 85, get: (c) => (c.completed / Math.max(1, c.passes)) * 100, digits: 0, unit: '%' },
  { what: 'Crosses', real: '15 to 20', lo: 15, hi: 20, get: (c) => per(c.crosses) },
  { what: 'Throw-ins', real: '18 to 24', lo: 18, hi: 24, get: (c) => per(c.throwIns) },
  { what: 'Goal kicks', real: '7 to 10', lo: 7, hi: 10, get: (c) => per(c.goalKicks) },
  { what: 'Passes', real: '420 to 480', lo: 420, hi: 480, get: (c) => per(c.passes), digits: 0 },
];

// Passes, throw-ins and goal kicks are squeezed on purpose: the match is a half shown as ten minutes of play.
const COMPRESSED = new Set(['Passes', 'Throw-ins', 'Goal kicks', 'Passes completed']);

const out: string[] = [];
const w = (s = '') => out.push(s);
const fix = [
  { name: `Tuesday: ${sc.opponent.name}`, def: passage(1), c: zero() },
  { name: `Saturday: ${sc.fixtureTwo.opponent.name}`, def: passage(2), c: zero() },
];
for (const f of fix) for (let i = 0; i < RUNS; i++) play(f.def, f.def.seed + i * 7919, f.c);

const mins = (sc.passage.durationSec * (sc.passage.clockRate ?? 1)) / 60;
w('# The football against the real game');
w();
w(`Run: scenario \`${sc.id}\` v${sc.version}, match engine ${ENGINE_VERSION}; ${RUNS} matches of each fixture as the board inherits it. A match here is ${sc.passage.durationSec / 60} minutes of simulated football that stands for ${Math.round(mins)} minutes on the clock.`);
w();
w('"A real half" is what the second half of a top-flight match contains, both sides together: whole-match league averages halved, with the second half\'s larger share of goals and cards. They are round reference ranges, not one season\'s table. A figure is marked "close" when it is within 15% of the range and "off" when it is further away.');
w();
const tally = { in: 0, close: 0, off: 0 };
const table = (which: Row[], judge: boolean) => {
  w(`| Per match, both sides | A real half | ${fix.map((f) => f.name).join(' | ')} |`);
  w(`|---|---|${fix.map(() => '---').join('|')}|`);
  for (const r of which) {
    const cells = fix.map((f) => {
      const v = r.get(f.c);
      const text = `${v.toFixed(r.digits ?? 1)}${r.unit ?? ''}`;
      if (!judge) return text;
      if (v >= r.lo * 0.999 && v <= r.hi * 1.001) {
        tally.in++;
        return text;
      }
      const near = v < r.lo ? v >= r.lo * 0.85 : v <= r.hi * 1.15;
      tally[near ? 'close' : 'off']++;
      return `${text} (${near ? 'close' : 'off'}: ${v < r.lo ? 'low' : 'high'})`;
    });
    w(`| ${r.what} | ${r.real} | ${cells.join(' | ')} |`);
  }
};
w('## What a half contains');
w();
table(rows.filter((r) => !COMPRESSED.has(r.what)), true);
w();
w(`Of ${tally.in + tally.close + tally.off} figures, ${tally.in} are inside the real range, ${tally.close} are close to it and ${tally.off} are further off.`);
w();
w('Known and left alone: there are more headers than in a top-flight half, because both fixtures are direct football by design (one opponent presses and goes long, the other breaks) and the week is about a centre-back who wins them. Shots run a little high and from a little closer in than the real thing.');
w();
w('## Compressed on purpose');
w();
w('The match is shown as a highlights programme of a half: a real half\'s chances, goals, set pieces and whistles, in a fraction of its passing. These are listed so that nobody mistakes them for a claim.');
w();
table(rows.filter((r) => COMPRESSED.has(r.what)), false);
w();
w('## Not modelled');
w();
w('Red cards, substitutions, injuries, stoppage time, advantage, and the first half.');
w();
writeFileSync(new URL('../../docs/realism-report.md', import.meta.url), out.join('\n'));
console.log(out.join('\n'));
