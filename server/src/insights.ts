import { TICKS_PER_SECOND, type MatchFrame, type MatchStatic, type TeamId, type TeamView } from '@fc/shared';
import { elevenFrom, emptyBuildups, hostEleven, runPassage, toFrame, watchBuildups, type BuildupRecord, type PassageDef, type PlayerDef, type SimEvent, type TeamDef } from '@fc/sim';
import { passageFor } from './club';
import { type RescueScenario } from './scenario';
import type { Phrases } from './text';

// What the staff have actually seen. Every number here comes from matches
// that have already been played: our own December spells against other
// opponents, and the transfer targets playing for their own clubs. Nobody has
// watched the upcoming fixtures, and nobody has seen a target in our back
// four. A player who has been watched less has shakier numbers, honestly.
//
// (Playing the upcoming fixtures with each option is a developer tool:
// `npm run sim:stats`. It is deliberately not available to the board.)
//
// The watching is done once (`computeInsights`: it plays the past matches, and
// takes seconds). What was watched is the same in every language; only its
// words differ. `tellInsights` puts a language's names and titles on it, and
// costs nothing.

export interface Watch {
  spells: number;
  /** The watched player's own headers. */
  headersWon: number;
  headersLost: number;
  /** Balls played in behind into his channel, how many he lost, and what those chances were worth. */
  racesFaced: number;
  racesLost: number;
  raceValue: number;
  /** What the opposing side did as a whole. */
  behindTried: number;
  behindReached: number;
  crosses: number;
  longBalls: number;
  thirdEntries: number;
  shots: number;
  valueAgainst: number;
  valueFor: number;
  /** The opposing side's headers, all over the pitch. */
  theirHeadersWon: number;
  theirHeadersLost: number;
  /** How often the opposing side won the ball in the other half, and how many of its shots followed within ten seconds. */
  highRegains: number;
  pressShots: number;
  /** What became of the watched side's own attempts to get out of its third. */
  out: BuildupRecord;
}

/** The clips the staff cut from past matches. */
export type ClipId = 'header' | 'behind' | 'through';

/** A clip as it was cut: which moment it is, and the football. It has no words yet. */
export interface CutClip {
  id: ClipId;
  frames: MatchFrame[];
}

export interface Clip extends CutClip {
  title: string;
  /** The two elevens in it, when they are not our December side. */
  match?: MatchStatic;
}

/** What the staff counted, in no language. */
export interface Watched {
  /** Our December spells with the captain, on the high line we actually played. */
  captainHigh: Watch;
  /** The few spells we spent defending deep. */
  captainDeep: Watch;
  /** The academy centre-back's senior minutes. */
  successor: Watch;
  /** The firm target, watched at his own club. */
  firm: Watch;
  /** The preferred target, watched abroad. */
  lead: Watch;
  /** The two opponents of the week, watched against a typical side. */
  castleton: Watch;
  northgate: Watch;
  clips: CutClip[];
}

/** The same in a room's language: the clips have titles and the players in them have names. */
export interface Insights extends Omit<Watched, 'clips'> {
  clips: Clip[];
  /** The eleven the clips were recorded with. */
  clipStatic: MatchStatic;
}

export type WatchPlan = RescueScenario['archive']['runs'];

export function toStatic(def: PassageDef): MatchStatic {
  const team = (id: TeamId, t: TeamDef): TeamView => ({
    id,
    name: t.name,
    shortName: t.shortName,
    kit: t.kit,
    players: t.players.map((p) => ({ number: p.number, name: p.name, line: p.line, captain: !!p.captain })),
  });
  return {
    passageId: def.id,
    scenarioVersion: def.version,
    title: def.title,
    startClockSec: def.startClockSec,
    endClockSec: def.startClockSec + def.durationSec * (def.clockRate ?? 1),
    home: team('home', def.home),
    away: team('away', def.away),
  };
}

const emptyWatch = (): Watch => ({
  spells: 0,
  headersWon: 0,
  headersLost: 0,
  racesFaced: 0,
  racesLost: 0,
  raceValue: 0,
  behindTried: 0,
  behindReached: 0,
  crosses: 0,
  longBalls: 0,
  thirdEntries: 0,
  shots: 0,
  valueAgainst: 0,
  valueFor: 0,
  theirHeadersWon: 0,
  theirHeadersLost: 0,
  highRegains: 0,
  pressShots: 0,
  out: emptyBuildups(),
});

/** Watch `spells` spells, spread across the given matches, and count what the player in `slot` did. */
function watch(matches: PassageDef[], slot: number, line: 'high' | 'deep', spells: number, seedBase: number): Watch {
  const w = emptyWatch();
  for (let r = 0; r < spells; r++) {
    const def = { ...matches[r % matches.length]!, seed: seedBase + r * 7919 };
    const outs = watchBuildups(def, 'home');
    const { stats } = runPassage(def, { line, onTick: outs.onTick });
    for (const k of Object.keys(w.out) as Array<keyof BuildupRecord>) w.out[k] += outs.record[k];
    w.spells++;
    w.headersWon += stats.headers[slot]?.won ?? 0;
    w.headersLost += stats.headers[slot]?.lost ?? 0;
    w.racesFaced += stats.races[slot]?.passes ?? 0;
    w.racesLost += stats.races[slot]?.lost ?? 0;
    w.raceValue += stats.races[slot]?.xg ?? 0;
    w.behindTried += stats.away.throughAttempts;
    w.behindReached += stats.away.throughCompleted;
    w.crosses += stats.away.crosses;
    w.longBalls += stats.away.longBalls;
    w.thirdEntries += stats.away.thirdEntries;
    w.shots += stats.away.shots;
    w.valueAgainst += stats.away.xg;
    w.valueFor += stats.home.xg;
    w.theirHeadersWon += stats.away.headersWon;
    w.theirHeadersLost += stats.away.headersLost;
    w.highRegains += stats.away.highRegains;
    w.pressShots += stats.away.sources.press.shots;
  }
  return w;
}

/** Find a moment in a past match and cut the seconds around it. */
function findClip(matches: PassageDef[], seedBase: number, id: ClipId, wanted: (e: SimEvent) => boolean): CutClip | null {
  const before = 5 * TICKS_PER_SECOND;
  const after = 6 * TICKS_PER_SECOND;
  for (let r = 0; r < 60; r++) {
    const run = { ...matches[0]!, seed: seedBase + 1_000_003 + r * 104_729 };
    const frames: MatchFrame[] = [];
    let hitTick = -1;
    runPassage(run, {
      line: 'high',
      onTick: (s, events) => {
        if (s.tick % 2 === 0) frames.push(toFrame(run, s, 0));
        if (hitTick < 0 && s.tick > before && events.some(wanted)) hitTick = s.tick;
      },
    });
    if (hitTick < 0) continue;
    const cut = frames.filter((f) => f.tick >= hitTick - before && f.tick <= hitTick + after);
    if (cut.length > 40) return { id, frames: cut };
  }
  return null;
}

/** A past match in which a side played short through a press, got past halfway and made something of it. */
function findEscape(matches: PassageDef[], seedBase: number, id: ClipId): CutClip | null {
  const before = 7 * TICKS_PER_SECOND;
  const after = 8 * TICKS_PER_SECOND;
  for (let r = 0; r < 40; r++) {
    const run = { ...matches[0]!, seed: seedBase + 2_000_003 + r * 104_729 };
    const frames: MatchFrame[] = [];
    const outs = watchBuildups(run, 'home');
    runPassage(run, {
      line: 'high',
      onTick: (s, events) => {
        if (s.tick % 2 === 0) frames.push(toFrame(run, s, 0));
        outs.onTick(s, events);
      },
    });
    const best = outs.moments.filter((m) => m.kind === 'short' && m.entered && m.shots > 0 && m.tick > before).sort((a, b) => b.xg - a.xg)[0];
    if (!best) continue;
    const cut = frames.filter((f) => f.tick >= best.tick - before && f.tick <= best.tick + after);
    if (cut.length > 40) return { id, frames: cut };
  }
  return null;
}

/** Our eleven in December against each past opponent, with `cb` in the captain's place. */
function december(sc: RescueScenario, cb: string): PassageDef[] {
  return sc.archive.opponents.map(elevenFrom).map((opp) => ({ ...passageFor(sc, 1, sc.xi.map((p) => (p === sc.captainId ? cb : p)), cb === sc.captainId ? cb : sc.viceCaptainId), away: opp }));
}

/** The ordinary side an opponent of ours was watched against, and its one invented player. Its name is the phrasebook's to give. */
const TYPICAL: PlayerDef = { number: 5, name: '', line: 'def', y: 27, pace: 7.2, reaction: 1.5, aerial: 0.55, organisation: 0.4 };
function visiting(sc: RescueScenario, fixture: 1 | 2, side = { name: '', shortName: '', player: '' }): PassageDef[] {
  return [{ ...passageFor(sc, fixture, sc.xi, sc.captainId), home: hostEleven(side.name, side.shortName, { ...TYPICAL, name: side.player }) }];
}

export function computeInsights(sc: RescueScenario, plan: WatchPlan = sc.archive.runs): Watched {
  const slot = sc.xi.indexOf(sc.captainId);
  const seedBase = sc.passage.seed + 500_009;
  const past = sc.archive.opponents.map(elevenFrom);

  /** A target at his own club: an ordinary side around him. */
  const atHisClub = (club: string, player: PlayerDef) =>
    past.map((opp) => ({ ...passageFor(sc, 1, sc.xi, sc.captainId), home: hostEleven(club, club.slice(0, 3).toUpperCase(), player), away: opp }));

  const decemberWithCaptain = december(sc, sc.captainId);
  const clips: CutClip[] = [];
  const header = findClip(decemberWithCaptain, seedBase, 'header', (e) => e.type === 'aerial' && e.won === slot);
  if (header) clips.push(header);
  const behind = findClip(decemberWithCaptain, seedBase, 'behind', (e) => e.type === 'received' && e.through && e.by >= 11);
  if (behind) clips.push(behind);
  // The other side of the press: what is left when a team passes its way through it.
  const through = findEscape(visiting(sc, 1), seedBase, 'through');
  if (through) clips.push(through);

  return {
    captainHigh: watch(decemberWithCaptain, slot, 'high', plan.captainHigh, seedBase),
    captainDeep: watch(decemberWithCaptain, slot, 'deep', plan.captainDeep, seedBase + 11),
    successor: watch(december(sc, sc.successorId), slot, 'high', plan.successor, seedBase + 23),
    firm: watch(atHisClub(sc.firm.from, sc.firm.player), 2, 'high', plan.firm, seedBase + 37),
    lead: watch(atHisClub(sc.lead.from, sc.lead.player), 2, 'high', plan.lead, seedBase + 41),
    castleton: watch(visiting(sc, 1), 2, 'high', plan.opponent, seedBase + 53),
    northgate: watch(visiting(sc, 2), 2, 'high', plan.opponent, seedBase + 67),
    clips,
  };
}

/**
 * What the staff watched, in a room's language: `sc` is the scenario with that language's names,
 * `t` its phrasebook, and `rename` how it writes a name the scenario does not hold (the surnames
 * the engine gives the sides that only appear in clips). Nothing is played again.
 */
export function tellInsights(seen: Watched, sc: RescueScenario, t: Phrases, rename: (name: string) => string = (name) => name): Insights {
  const named = (team: TeamView, skip = ''): TeamView => ({ ...team, players: team.players.map((p) => (p.name === skip ? p : { ...p, name: rename(p.name) })) });
  // The December clips are our eleven against the first opponent in the archive.
  const dec = december(sc, sc.captainId)[0]!;
  const decStatic = toStatic({ ...dec, title: t.clips.december(dec.away.name) });
  const clipStatic = { ...decStatic, away: named(decStatic.away) };
  // The press clip is Tuesday's opponent, away at a side nobody has heard of.
  const typical = { name: t.clips.typicalSide, shortName: t.clips.typicalShort, player: t.clips.typicalPlayer };
  const awayStatic = toStatic(visiting(sc, 1, typical)[0]!);
  const throughStatic = { ...awayStatic, home: named(awayStatic.home, typical.player) };
  const title: Record<ClipId, string> = { header: t.clips.header, behind: t.clips.behind, through: t.clips.through(sc.opponent.name) };
  return {
    ...seen,
    clips: seen.clips.map((c) => ({ ...c, title: title[c.id], ...(c.id === 'through' ? { match: throughStatic } : {}) })),
    clipStatic,
  };
}
