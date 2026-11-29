// The tactical balance report. A developer tool: it plays the *upcoming*
// fixtures with every option on the same seeds, which no scout in the game
// could do. Its output is docs/balance-report.md.
//   npm run sim:balance [runs]
import { readFileSync, writeFileSync } from 'node:fs';
import { buildPassage, emptyChannel, runPassage, type ChannelRecord, type PassageDef, type ShotSource, type SquadPlayer } from '../src/index';

const sc = JSON.parse(readFileSync(new URL('../../scenario/rescue/captain-decision.v1.json', import.meta.url), 'utf8'));
const RUNS = Number(process.argv[2] ?? 160);
const squad: SquadPlayer[] = [...sc.squad, sc.firm.player, sc.lead.player];
const slotA = sc.xi.indexOf(sc.captainId);
const slotB = sc.xi.indexOf(sc.partnerId);
const name = (id: string) => squad.find((p) => p.id === id)!.name;

type Training = 'none' | 'restDefence' | 'buildup';
interface Plan {
  label: string;
  a: string;
  b: string;
  fixture: 1 | 2;
  line: 'high' | 'deep';
  training: Training;
  tired?: boolean;
}

function passage(p: Plan): PassageDef {
  const xi = sc.xi.map((id: string, i: number) => (i === slotA ? p.a : i === slotB ? p.b : id));
  return buildPassage({
    id: sc.id, version: sc.version, title: sc.title, club: sc.club, squad, baseXi: sc.xi, xi,
    captainId: xi.includes(sc.captainId) ? sc.captainId : sc.viceCaptainId,
    opponent: p.fixture === 1 ? sc.opponent : sc.fixtureTwo.opponent,
    passage: p.fixture === 1 ? sc.passage : sc.fixtureTwo.passage,
    training: p.training === 'restDefence' ? { restDefence: true } : p.training === 'buildup' ? { passError: 0.6 } : undefined,
    freshness: p.tired ? { [sc.captainId]: 0.94 } : undefined,
  });
}

interface Result {
  plan: Plan;
  valueFor: number;
  valueAgainst: number;
  pWeScore: number;
  pTheyScore: number;
  shotsFor: number;
  shotsAgainst: number;
  thirdFor: number;
  thirdAgainst: number;
  chA: ChannelRecord;
  chB: ChannelRecord;
  headersWon: number;
  headersLost: number;
  sources: Record<ShotSource, { shots: number; xg: number }>;
}

function measure(plan: Plan): Result {
  const def = passage(plan);
  const r: Result = {
    plan, valueFor: 0, valueAgainst: 0, pWeScore: 0, pTheyScore: 0, shotsFor: 0, shotsAgainst: 0, thirdFor: 0, thirdAgainst: 0,
    chA: emptyChannel(), chB: emptyChannel(), headersWon: 0, headersLost: 0,
    sources: { behind: { shots: 0, xg: 0 }, cross: { shots: 0, xg: 0 }, long: { shots: 0, xg: 0 }, other: { shots: 0, xg: 0 } },
  };
  const add = (into: ChannelRecord, from?: ChannelRecord) => {
    if (!from) return;
    for (const k of Object.keys(into) as Array<keyof ChannelRecord>) into[k] += from[k];
  };
  for (let i = 0; i < RUNS; i++) {
    const { stats } = runPassage(def, { seed: def.seed + i * 7919, line: plan.line });
    r.valueFor += stats.home.xg;
    r.valueAgainst += stats.away.xg;
    r.pWeScore += 1 - stats.home.noGoal;
    r.pTheyScore += 1 - stats.away.noGoal;
    r.shotsFor += stats.home.shots;
    r.shotsAgainst += stats.away.shots;
    r.thirdFor += stats.home.thirdEntries;
    r.thirdAgainst += stats.away.thirdEntries;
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
const out: string[] = [];
const w = (line = '') => out.push(line);

const TRAIN: Record<Training, string> = { none: 'no focus', restDefence: 'rest defence', buildup: 'playing out' };
const planName = (p: Plan) => `${p.line} line, ${TRAIN[p.training]}`;

function mainTable(rows: Result[], first: string) {
  w(`| ${first} | Plan | Our chances (goals) | Their chances (goals) | We score | They score | Our shots | Their shots | Their entries to our third |`);
  w('|---|---|---|---|---|---|---|---|---|');
  for (const r of rows) {
    w(`| ${r.plan.label} | ${planName(r.plan)} | ${avg(r.valueFor)} | ${avg(r.valueAgainst)} | ${pct(r.pWeScore)} | ${pct(r.pTheyScore)} | ${avg(r.shotsFor, 1)} | ${avg(r.shotsAgainst, 1)} | ${avg(r.thirdAgainst, 1)} |`);
  }
}

function funnel(rows: Array<{ label: string; ch: ChannelRecord }>) {
  w('| Centre-back | Balls into his channel | Decided as a race (he or the runner got there) | Races lost | Keeper or a team-mate dealt with it | Ran dead | Chances after a lost race | Worth (goals) |');
  w('|---|---|---|---|---|---|---|---|');
  for (const { label, ch } of rows) {
    const races = ch.lost + ch.won;
    w(`| ${label} | ${ch.passes} (${avg(ch.passes)} a spell) | ${races} | ${ch.lost}${races ? ` (${Math.round((ch.lost / races) * 100)}% of races)` : ''} | ${ch.keeper + ch.cutOut} | ${ch.dead} | ${ch.chances} | ${ch.xg.toFixed(2)} in total |`);
  }
}

w('# Tactical balance report');
w();
w(`Run: scenario \`${sc.id}\` v${sc.version}; ${RUNS} paired seeds per row (seed base ${sc.passage.seed} for Tuesday, ${sc.fixtureTwo.passage.seed} for Saturday, step 7919); spells of ${sc.passage.durationSec} s. Every row in a table plays the same ${RUNS} seeds, so differences between rows come from the plan, not the luck of the draw.`);
w();
w('This is a developer report. It plays the upcoming fixtures with every option, which nobody inside the game can do. "Chances (goals)" is the summed value of the shots per spell. "We score" and "They score" are the chance of at least one goal in the spell, worked out from each shot\'s value. Counts are totals over all runs unless they say "a spell".');
w();

// ---------------------------------------------------------------- Tuesday
const cbs: string[] = [sc.captainId, sc.firm.player.id, sc.lead.player.id, sc.successorId];
w(`## Tuesday: ${sc.opponent.name}`);
w();
const tue = cbs.flatMap((cb) => (['high', 'deep'] as const).map((line) => measure({ label: name(cb), a: cb, b: sc.partnerId, fixture: 1, line, training: 'none' })));
mainTable(tue, 'Centre-back');
w();
w('What became of the balls played in behind, high line:');
w();
funnel(tue.filter((r) => r.plan.line === 'high').map((r) => ({ label: r.plan.label, ch: r.chA })));
w();
w(`Headers in the captain's slot (won of contested, high line): ${tue.filter((r) => r.plan.line === 'high').map((r) => `${r.plan.label} ${r.headersWon} of ${r.headersWon + r.headersLost}`).join('; ')}.`);
w();

// --------------------------------------------------------------- Saturday
w(`## Saturday: ${sc.fixtureTwo.opponent.name}`);
w();
w('### All four centre-backs under identical conditions');
w();
w(`Each plays in the captain's slot next to ${name(sc.partnerId)}, fresh, on a high line with no training focus. This is the like-for-like comparison: is ${sc.fixtureTwo.opponent.name}'s threat specific to ${name(sc.captainId)}?`);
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

w('### Thursday\'s real choices');
w();
w(`Back pairs the board can actually pick, with ${name(sc.captainId)} carrying Tuesday in his legs (6% off his pace) where he plays.`);
w();
const pairs: Array<[string, string, string]> = [
  [`${name(sc.captainId)} + ${name(sc.partnerId)}`, sc.captainId, sc.partnerId],
  [`${name(sc.captainId)} + ${name(sc.successorId)}`, sc.captainId, sc.successorId],
  [`${name(sc.successorId)} + ${name(sc.partnerId)}`, sc.successorId, sc.partnerId],
  [`${name(sc.firm.player.id)} + ${name(sc.partnerId)}`, sc.firm.player.id, sc.partnerId],
  [`${name(sc.firm.player.id)} + ${name(sc.successorId)}`, sc.firm.player.id, sc.successorId],
];
const plans: Array<['high' | 'deep', Training]> = [['high', 'none'], ['high', 'restDefence'], ['high', 'buildup'], ['deep', 'none'], ['deep', 'buildup']];
const sat: Result[] = [];
for (const [label, a, b] of pairs) {
  for (const [line, training] of plans) sat.push(measure({ label, a, b, fixture: 2, line, training, tired: a === sc.captainId }));
}
mainTable(sat, 'Back pair');
w();

w('### Where their chances come from');
w();
w(`${pairs[0]![0]}, tired captain. If closing the channel only moved the danger somewhere else, it shows here.`);
w();
w('| Plan | After a ball in behind | Headers from crosses | From 22 m or more | Other open play | All |');
w('|---|---|---|---|---|---|');
for (const r of sat.filter((x) => x.plan.label === pairs[0]![0])) {
  const cell = (k: ShotSource) => `${r.sources[k].shots} shots, ${avg(r.sources[k].xg)} a spell`;
  w(`| ${planName(r.plan)} | ${cell('behind')} | ${cell('cross')} | ${cell('long')} | ${cell('other')} | ${avg(r.valueAgainst)} |`);
}
w();

w('### Two plans, and when a board would want each');
w();
for (const [label] of pairs) {
  const rows = sat.filter((r) => r.plan.label === label);
  const protect = [...rows].sort((x, y) => x.pTheyScore - y.pTheyScore)[0]!;
  const chase = [...rows].sort((x, y) => y.pWeScore - x.pWeScore)[0]!;
  if (protect === chase) {
    w(`- **${label}: one plan wins both arguments.** ${planName(protect.plan)} gives both the best chance of scoring (${pct(protect.pWeScore)}) and the lowest chance of conceding (${pct(protect.pTheyScore)}). This pairing has no real choice of plan.`);
  } else {
    w(`- **${label}.** Protecting a lead: ${planName(protect.plan)} (they score in ${pct(protect.pTheyScore)} of spells, we score in ${pct(protect.pWeScore)}). Chasing a goal: ${planName(chase.plan)} (we score in ${pct(chase.pWeScore)}, they score in ${pct(chase.pTheyScore)}). Going for it buys ${Math.round(((chase.pWeScore - protect.pWeScore) / RUNS) * 100)} points of scoring chance for ${Math.round(((chase.pTheyScore - protect.pTheyScore) / RUNS) * 100)} points of conceding risk.`);
  }
}
w();

const text = out.join('\n') + '\n';
writeFileSync(new URL('../../docs/balance-report.md', import.meta.url), text);
console.log(text);
