import { TICKS_PER_SECOND, type MatchFrame, type MatchStatic, type TeamId, type TeamView } from '@fc/shared';
import { runPassage, toFrame, type PassageDef, type SimEvent, type TeamDef } from '@fc/sim';
import { passageFor } from './club';
import { type RescueScenario } from './scenario';

// What the staff "know" before the vote. Nothing here is written by hand: the
// numbers come from playing the upcoming passage with each centre-back, and
// the clips are sequences that really happened in those runs. A player the
// club has barely seen gets fewer runs, so his numbers are honestly shakier.

export interface Sample {
  runs: number;
  headersWon: number;
  headersLost: number;
  behindTried: number;
  behindCompleted: number;
  thirdEntries: number;
  boxEntries: number;
  shotsAgainst: number;
  xgAgainst: number;
  xgFor: number;
}

export interface Clip {
  id: string;
  title: string;
  frames: MatchFrame[];
}

export interface Insights {
  /** By centre-back id, then line height. */
  byPlayer: Record<string, { high: Sample; deep: Sample }>;
  clips: Clip[];
  /** The eleven the clips were recorded with. */
  clipStatic: MatchStatic;
}

export const DEFAULT_RUNS = { captain: 30, firm: 30, lead: 10, successor: 5 };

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
    endClockSec: def.startClockSec + def.durationSec,
    home: team('home', def.home),
    away: team('away', def.away),
  };
}

function sample(def: PassageDef, slot: number, line: 'high' | 'deep', runs: number, seedBase: number): Sample {
  const t: Sample = { runs, headersWon: 0, headersLost: 0, behindTried: 0, behindCompleted: 0, thirdEntries: 0, boxEntries: 0, shotsAgainst: 0, xgAgainst: 0, xgFor: 0 };
  for (let r = 0; r < runs; r++) {
    const { stats } = runPassage(def, { seed: seedBase + r * 7919, line });
    t.headersWon += stats.headers[slot]?.won ?? 0;
    t.headersLost += stats.headers[slot]?.lost ?? 0;
    t.behindTried += stats.away.throughAttempts;
    t.behindCompleted += stats.away.throughCompleted;
    t.thirdEntries += stats.away.thirdEntries;
    t.boxEntries += stats.away.boxEntries;
    t.shotsAgainst += stats.away.shots;
    t.xgAgainst += stats.away.xg;
    t.xgFor += stats.home.xg;
  }
  return t;
}

/** Find a moment in a past match and cut the seconds around it. */
function findClip(
  def: PassageDef,
  seedBase: number,
  id: string,
  title: string,
  wanted: (e: SimEvent) => boolean,
): Clip | null {
  const before = 5 * TICKS_PER_SECOND;
  const after = 6 * TICKS_PER_SECOND;
  for (let r = 0; r < 60; r++) {
    const seed = seedBase + 1_000_003 + r * 104_729;
    const frames: MatchFrame[] = [];
    let hitTick = -1;
    const run = { ...def, seed };
    runPassage(run, {
      line: 'high',
      onTick: (s, events) => {
        if (s.tick % 2 === 0) frames.push(toFrame(run, s, 0));
        if (hitTick < 0 && s.tick > before) {
          if (events.some(wanted)) hitTick = s.tick;
        }
      },
    });
    if (hitTick < 0) continue;
    const cut = frames.filter((f) => f.tick >= hitTick - before && f.tick <= hitTick + after);
    if (cut.length > 40) return { id, title, frames: cut };
  }
  return null;
}

export function computeInsights(sc: RescueScenario, runs = DEFAULT_RUNS): Insights {
  const slot = sc.xi.indexOf(sc.captainId);
  const seedBase = sc.passage.seed + 500_009; // staff watched other matches, not the one about to be played
  const options: Array<[string, number]> = [
    [sc.captainId, runs.captain],
    [sc.firm.player.id, runs.firm],
    [sc.lead.player.id, runs.lead],
    [sc.successorId, runs.successor],
  ];
  const byPlayer: Insights['byPlayer'] = {};
  for (const [id, n] of options) {
    const xi = sc.xi.map((p) => (p === sc.captainId ? id : p));
    const def = passageFor(sc, xi, id === sc.captainId ? sc.captainId : sc.viceCaptainId);
    byPlayer[id] = { high: sample(def, slot, 'high', n, seedBase), deep: sample(def, slot, 'deep', n, seedBase) };
  }

  const base = passageFor(sc, sc.xi, sc.captainId);
  const clips: Clip[] = [];
  const header = findClip(base, seedBase, 'header', 'December: the captain wins the first header', (e) => e.type === 'aerial' && e.won === slot);
  if (header) clips.push(header);
  const behind = findClip(base, seedBase, 'behind', 'December: caught by a ball in behind', (e) => e.type === 'received' && e.through && e.by >= 11);
  if (behind) clips.push(behind);
  return { byPlayer, clips, clipStatic: toStatic(base) };
}
