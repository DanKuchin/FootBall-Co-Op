// The tactical balance report. A developer tool: it plays the *upcoming*
// fixtures with every option on the same seeds, which no scout in the game
// could do. Its output is docs/balance-report.md.
//   npm run sim:balance [runs]
import { readFileSync, writeFileSync } from 'node:fs';
import {
  ENGINE_VERSION,
  LEGS,
  buildPassage,
  emptyBuildups,
  emptyChannel,
  legCost,
  runPassage,
  watchBuildups,
  type BuildupRecord,
  type ChannelRecord,
  type PassageDef,
  type ShotSource,
  type SquadPlayer,
} from '../src/index';

const sc = JSON.parse(readFileSync(new URL('../../scenario/rescue/captain-decision.v1.json', import.meta.url), 'utf8'));
const RUNS = Number(process.argv[2] ?? 120);
const squad: SquadPlayer[] = [...sc.squad, sc.firm.player, sc.lead.player];
const slotA = sc.xi.indexOf(sc.captainId);
const slotB = sc.xi.indexOf(sc.partnerId);
const name = (id: string) => squad.find((p) => p.id === id)!.name;

type Training = 'none' | 'recovery' | 'restDefence' | 'buildup';
interface Plan {
  label: string;
  a: string;
  b: string;
  fixture: 1 | 2;
  line: 'high' | 'deep';
  training: Training;
  /** Tuesday only: how we get out from the back. */
  out?: 'short' | 'long';
  /** Whether Tuesday is still in the legs of those who played it. */
  legs?: 'fresh' | 'tired';
}

function passage(p: Plan): PassageDef {
  const xi: string[] = sc.xi.map((id: string, i: number) => (i === slotA ? p.a : i === slotB ? p.b : id));
  const freshness: Record<string, number> = {};
  if (p.legs === 'tired') {
    // Everyone in Saturday's eleven who also played on Tuesday (the inherited eleven did).
    for (const id of xi.slice(1)) {
      if (!sc.xi.includes(id)) continue;
      const cost = legCost(squad.find((q) => q.id === id)!.age ?? 26) * (p.training === 'recovery' ? 1 - LEGS.recoveryShare : 1);
      if (cost > 0.004) freshness[id] = 1 - cost;
    }
  }
  return buildPassage({
    id: sc.id, version: sc.version, title: sc.title,
    club: { ...sc.club, buildup: p.fixture === 1 ? (p.out ?? sc.club.buildup) : undefined },
    squad, baseXi: sc.xi, xi,
    captainId: xi.includes(sc.captainId) ? sc.captainId : sc.viceCaptainId,
    opponent: p.fixture === 1 ? sc.opponent : sc.fixtureTwo.opponent,
    passage: p.fixture === 1 ? sc.passage : sc.fixtureTwo.passage,
    training: p.training === 'restDefence' ? { restDefence: true } : p.training === 'buildup' ? { passError: 0.6 } : undefined,
    freshness,
  });
}

/** Chance of each number of goals from a list of shot values. */
function goals(values: number[]): number[] {
  let dist = [1];
  for (const v of values) {
    const next = new Array(dist.length + 1).fill(0);
    dist.forEach((p, k) => {
      next[k] += p * (1 - v);
      next[k + 1] += p * v;
    });
    dist = next;
  }
  return dist;
}

interface Result {
  plan: Plan;
  valueFor: number;
  valueAgainst: number;
  /** Per run, so differences between plans can be paired seed by seed. */
  we: number[];
  they: number[];
  /** Chance that we outscore them by at least 2, 1, 0; and that they outscore us. */
  by2: number;
  by1: number;
  by0: number;
  behind: number;
  shotsFor: number;
  shotsAgainst: number;
  thirdFor: number;
  thirdAgainst: number;
  theirHighRegains: number;
  chA: ChannelRecord;
  chB: ChannelRecord;
  headersWon: number;
  headersLost: number;
  sources: Record<ShotSource, { shots: number; xg: number }>;
  /** What became of our attempts to get out of our own third. */
  out: BuildupRecord;
}

function measure(plan: Plan): Result {
  const def = passage(plan);
  const r: Result = {
    plan, valueFor: 0, valueAgainst: 0, we: [], they: [], by2: 0, by1: 0, by0: 0, behind: 0, shotsFor: 0, shotsAgainst: 0, thirdFor: 0, thirdAgainst: 0, theirHighRegains: 0,
    chA: emptyChannel(), chB: emptyChannel(), headersWon: 0, headersLost: 0,
    out: emptyBuildups(),
    sources: { behind: { shots: 0, xg: 0 }, press: { shots: 0, xg: 0 }, cross: { shots: 0, xg: 0 }, long: { shots: 0, xg: 0 }, other: { shots: 0, xg: 0 } },
  };
  const add = (into: ChannelRecord, from?: ChannelRecord) => {
    if (!from) return;
    for (const k of Object.keys(into) as Array<keyof ChannelRecord>) into[k] += from[k];
  };
  for (let i = 0; i < RUNS; i++) {
    const run = { ...def, seed: def.seed + i * 7919 };
    const watch = watchBuildups(run, 'home');
    const { stats } = runPassage(run, { line: plan.line, onTick: watch.onTick });
    for (const k of Object.keys(r.out) as Array<keyof BuildupRecord>) r.out[k] += watch.record[k];
    r.valueFor += stats.home.xg;
    r.valueAgainst += stats.away.xg;
    r.we.push(1 - stats.home.noGoal);
    r.they.push(1 - stats.away.noGoal);
    const gf = goals(stats.home.shotValues);
    const ga = goals(stats.away.shotValues);
    gf.forEach((pf, f) => ga.forEach((pa, a) => {
      const p = pf * pa;
      if (f - a >= 2) r.by2 += p;
      if (f - a >= 1) r.by1 += p;
      if (f - a >= 0) r.by0 += p;
      if (f - a <= -1) r.behind += p;
    }));
    r.shotsFor += stats.home.shots;
    r.shotsAgainst += stats.away.shots;
    r.thirdFor += stats.home.thirdEntries;
    r.thirdAgainst += stats.away.thirdEntries;
    r.theirHighRegains += stats.away.highRegains;
    add(r.chA, stats.races[slotA]);
    add(r.chB, stats.races[slotB]);
    r.headersWon += stats.headers[slotA]?.won ?? 0;
    r.headersLost += stats.headers[slotA]?.lost ?? 0;
    for (const k of Object.keys(r.sources) as ShotSource[]) {
      r.sources[k].shots += stats.away.sources[k].shots;
      r.sources[k].xg += stats.away.sources[k].xg;
    }
  }
  return r;
}

const avg = (v: number, d = 2) => (v / RUNS).toFixed(d);
const pct = (v: number) => `${Math.round((v / RUNS) * 100)}%`;
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
/** Paired difference b - a in percentage points, with a 95% interval across seeds. */
function paired(a: number[], b: number[]): string {
  const d = a.map((x, i) => (b[i]! - x) * 100);
  const m = mean(d);
  const sd = Math.sqrt(mean(d.map((x) => (x - m) ** 2)) * (d.length / (d.length - 1)));
  const half = (1.96 * sd) / Math.sqrt(d.length);
  const clear = Math.abs(m) > half;
  return `${m >= 0 ? '+' : ''}${m.toFixed(1)} ± ${half.toFixed(1)}${clear ? '' : ' (not clear of zero)'}`;
}
const out: string[] = [];
const w = (line = '') => out.push(line);

const TRAIN: Record<Training, string> = { none: 'no focus', recovery: 'recovery', restDefence: 'rest defence', buildup: 'playing out' };
const SHAPE = { high: 'push up and press', deep: 'drop into a block' };
const planName = (p: Plan) => (p.fixture === 1 ? (p.out === 'long' ? 'go over the press' : 'play through the press') : `${SHAPE[p.line]}, ${TRAIN[p.training]}`);

function mainTable(rows: Result[], first: string) {
  w(`| ${first} | Plan | Our chances (goals) | Their chances (goals) | We score | They score | From 0–1 down: draw or better / win | From 1–0 up: still winning | From level: win / lose |`);
  w('|---|---|---|---|---|---|---|---|---|');
  for (const r of rows) {
    w(`| ${r.plan.label} | ${planName(r.plan)} | ${avg(r.valueFor)} | ${avg(r.valueAgainst)} | ${pct(mean(r.we) * RUNS)} | ${pct(mean(r.they) * RUNS)} | ${pct(r.by1)} / ${pct(r.by2)} | ${pct(r.by0)} | ${pct(r.by1)} / ${pct(r.behind)} |`);
  }
}

function funnel(rows: Array<{ label: string; ch: ChannelRecord }>) {
  w('| Centre-back | Balls into his channel | Decided as a race (he or the runner got there) | Races lost | Keeper or a team-mate dealt with it | Ran dead | Chances after a lost race | Worth (goals) |');
  w('|---|---|---|---|---|---|---|---|');
  for (const { label, ch } of rows) {
    const races = ch.lost + ch.won;
    w(`| ${label} | ${ch.passes} (${avg(ch.passes)} a spell) | ${races} | ${ch.lost}${races ? ` (${Math.round((ch.lost / races) * 100)}% of ${races} races)` : ''} | ${ch.keeper + ch.cutOut} | ${ch.dead} | ${ch.chances} | ${ch.xg.toFixed(2)} in total |`);
  }
}

w('# Tactical balance report');
w();
w(`Run: scenario \`${sc.id}\` v${sc.version}, match engine ${ENGINE_VERSION}; ${RUNS} paired seeds per row (seed base ${sc.passage.seed} for Tuesday, ${sc.fixtureTwo.passage.seed} for Saturday, step 7919); spells of ${sc.passage.durationSec} s. Every row in a table plays the same ${RUNS} seeds, so differences between rows come from the plan, not the luck of the draw.`);
w();
w('This is a developer report. It plays the upcoming fixtures with every option, which nobody inside the game can do. "Chances (goals)" is the summed value of the shots per spell. "We score" and "They score" are the chance of at least one goal in the spell. The scoreline columns come from the full spread of goals each side might score from its shots in each run: a plan can raise both sides\' chances, so the columns say what that does to the result from a given start. Counts are totals over all runs unless they say "a spell". Differences are given with a 95% interval across seeds.');
w();

// ---------------------------------------------------------------- Tuesday
const cbs: string[] = [sc.captainId, sc.firm.player.id, sc.lead.player.id, sc.successorId];
w(`## Tuesday: ${sc.opponent.name}, who press our build-up`);
w();
w('The live decision is how to get out: play through their press, or go over it. Everything else is as the board inherited it.');
w();
const tue = cbs.flatMap((cb) => (['short', 'long'] as const).map((o) => measure({ label: name(cb), a: cb, b: sc.partnerId, fixture: 1, line: 'high', training: 'none', out: o })));
mainTable(tue, 'Centre-back');
w();
w('| Centre-back | Plan | Times they won it in our half | Their shots within 10 s of that | Our entries to their third | Going long instead of short: we score | they score |');
w('|---|---|---|---|---|---|---|');
for (let i = 0; i < tue.length; i += 2) {
  const [s, l] = [tue[i]!, tue[i + 1]!];
  for (const r of [s, l]) {
    w(`| ${r.plan.label} | ${planName(r.plan)} | ${avg(r.theirHighRegains, 1)} a spell | ${r.sources.press.shots} (${avg(r.sources.press.xg)} goals a spell) | ${avg(r.thirdFor, 1)} a spell | ${r === l ? paired(s.we, l.we) : ''} | ${r === l ? paired(s.they, l.they) : ''} |`);
  }
}
w();
w('### What each way out leads to');
w();
w('Every possession that starts in our own third is followed to its end. "Got out" means one of ours had the ball at his feet past halfway (playing short) or brought a long ball under control beyond the centre circle (going long). "Left to beat" is how many of their outfield players were still between the ball and their goal at that moment.');
w();
w('| Centre-back | Plan | Possessions starting in our third | Played short throughout: lost before halfway / got out | After getting out short: reached their third / shots / worth | Left to beat | Long balls from the back: header won / ours next | After a long ball we kept: reached their third / shots / worth | Left to beat |');
w('|---|---|---|---|---|---|---|---|---|');
for (const r of tue) {
  const o = r.out;
  const of = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : 'n/a');
  const per = (a: number, b: number, d = 2) => (b ? (a / b).toFixed(d) : 'n/a');
  const short = o.shortLost + o.shortEscaped;
  w(`| ${r.plan.label} | ${planName(r.plan)} | ${avg(o.started, 1)} a spell | ${avg(o.shortLost, 1)} / ${avg(o.shortEscaped, 1)} a spell (${of(o.shortEscaped, short)} got out) | ${of(o.shortEntries, o.shortEscaped)} / ${per(o.shortShots, o.shortEscaped)} each / ${per(o.shortXg, o.shortEscaped, 3)} goals each | ${per(o.shortGoalSide, o.shortEscaped, 1)} | ${avg(o.longBalls, 1)} a spell: ${of(o.longHeadersWon, o.longHeadersWon + o.longHeadersLost)} / ${of(o.longKept, o.longBalls)} | ${of(o.longEntries, o.longKept)} / ${per(o.longShots, o.longKept)} each / ${per(o.longXg, o.longKept, 3)} goals each | ${per(o.longGoalSide, o.longKept, 1)} |`);
}
w();
w(`Headers in the captain's slot (won of contested), playing through / going over: ${[0, 2, 4, 6].map((i) => `${tue[i]!.plan.label} ${tue[i]!.headersWon} of ${tue[i]!.headersWon + tue[i]!.headersLost} / ${tue[i + 1]!.headersWon} of ${tue[i + 1]!.headersWon + tue[i + 1]!.headersLost}`).join('; ')}.`);
w();

if (process.env.ONLY === 'tuesday') {
  console.log(out.join('\n'));
  process.exit(0);
}

// --------------------------------------------------------------- Saturday
w(`## Saturday: ${sc.fixtureTwo.opponent.name}, who sit deep and break`);
w();
w('### All four centre-backs under identical conditions');
w();
w(`Each plays in the captain's slot next to ${name(sc.partnerId)}, fresh, pushed up and pressing, with no training focus.`);
w();
const like = cbs.map((cb) => measure({ label: name(cb), a: cb, b: sc.partnerId, fixture: 2, line: 'high', training: 'none' }));
mainTable(like, 'Centre-back');
w();
funnel(like.map((r) => ({ label: r.plan.label, ch: r.chA })));
w();
w(`The partner's channel (${name(sc.partnerId)}) in the same runs:`);
w();
funnel(like.map((r) => ({ label: `${name(sc.partnerId)}, next to ${r.plan.label}`, ch: r.chB })));
w();
const drops = like.slice(1).map((r) => (like[0]!.valueAgainst - r.valueAgainst) / RUNS);
w(`In this setup, replacing ${name(sc.captainId)} next to ${name(sc.partnerId)} reduced ${sc.fixtureTwo.opponent.name}'s total chance value by ${Math.min(...drops).toFixed(2)}–${Math.max(...drops).toFixed(2)} a spell, including the effect of ${sc.fixtureTwo.opponent.name} switching to the other channel.`);
w();

w("### Thursday's real choices");
w();
w(`Back pairs the board can actually pick, with Tuesday in the legs of everyone who played it.`);
w();
const pairs: Array<[string, string, string]> = [
  [`${name(sc.captainId)} + ${name(sc.partnerId)}`, sc.captainId, sc.partnerId],
  [`${name(sc.captainId)} + ${name(sc.successorId)}`, sc.captainId, sc.successorId],
  [`${name(sc.successorId)} + ${name(sc.partnerId)}`, sc.successorId, sc.partnerId],
  [`${name(sc.firm.player.id)} + ${name(sc.partnerId)}`, sc.firm.player.id, sc.partnerId],
];
const focuses: Training[] = ['none', 'recovery', 'restDefence', 'buildup'];
const sat: Result[] = [];
for (const [label, a, b] of pairs) {
  for (const line of ['high', 'deep'] as const) for (const training of focuses) sat.push(measure({ label, a, b, fixture: 2, line, training, legs: 'tired' }));
}
mainTable(sat, 'Back pair');
w();

w('### What each training focus is worth');
w();
w('Change against "no focus" for the same pair, shape and seeds, in percentage points of scoring chance. "Not clear of zero" means the interval includes no difference at all.');
w();
w('| Back pair | Shape | Focus | We score | They score |');
w('|---|---|---|---|---|');
for (let i = 0; i < sat.length; i += focuses.length) {
  const base = sat[i]!;
  for (const r of sat.slice(i + 1, i + focuses.length)) {
    w(`| ${r.plan.label} | ${SHAPE[r.plan.line]} | ${TRAIN[r.plan.training]} | ${paired(base.we, r.we)} | ${paired(base.they, r.they)} |`);
  }
}
w();
w('The same eleven with fresh legs, for comparison (recovery then has nothing to restore):');
w();
const freshRows: Result[] = [];
for (const [label, a, b] of pairs.slice(0, 2)) {
  for (const line of ['high', 'deep'] as const) for (const training of ['none', 'restDefence', 'buildup'] as Training[]) freshRows.push(measure({ label, a, b, fixture: 2, line, training, legs: 'fresh' }));
}
mainTable(freshRows, 'Back pair (fresh)');
w();

w('### Where their chances come from');
w();
w(`${pairs[0]![0]}, tired. If closing the channel only moved the danger somewhere else, it shows here.`);
w();
w('| Plan | After a ball in behind | After winning it in our half | Headers from crosses | From 22 m or more | Other open play | All |');
w('|---|---|---|---|---|---|---|');
for (const r of sat.filter((x) => x.plan.label === pairs[0]![0])) {
  const cell = (k: ShotSource) => `${r.sources[k].shots} shots, ${avg(r.sources[k].xg)} a spell`;
  w(`| ${planName(r.plan)} | ${cell('behind')} | ${cell('press')} | ${cell('cross')} | ${cell('long')} | ${cell('other')} | ${avg(r.valueAgainst)} |`);
}
w();

w('### Which plan for which scoreline');
w();
for (const [label] of pairs) {
  const rows = sat.filter((r) => r.plan.label === label);
  const protect = [...rows].sort((x, y) => y.by0 - x.by0)[0]!;
  const chase = [...rows].sort((x, y) => y.by1 - x.by1)[0]!;
  const level = [...rows].sort((x, y) => y.by1 - y.behind - (x.by1 - x.behind))[0]!;
  w(`- **${label}.** 1–0 up, the plan most likely to still be winning at the end is *${planName(protect.plan)}* (${pct(protect.by0)}). 0–1 down, the plan most likely to get at least a draw is *${planName(chase.plan)}* (${pct(chase.by1)}; the 1–0-up plan gets there ${pct(protect.by1)} of the time). From level, the best balance of winning and losing is *${planName(level.plan)}* (win ${pct(level.by1)}, lose ${pct(level.behind)}).${protect === chase ? ' **One plan wins both arguments for this pair.**' : ''}`);
}
w();

const text = out.join('\n') + '\n';
writeFileSync(new URL('../../docs/balance-report.md', import.meta.url), text);
console.log(text);
