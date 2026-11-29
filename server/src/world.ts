import { buildEvidence } from './evidence';
import { DEFAULT_RUNS, computeInsights } from './insights';
import type { RoomWorld } from './room';
import { loadScenario } from './scenario';

/** Load the scenario and have the staff do their homework. Takes a few seconds at full size. */
export function buildWorld(runs = DEFAULT_RUNS): RoomWorld {
  const sc = loadScenario();
  const insights = computeInsights(sc, runs);
  return { sc, insights, evidence: buildEvidence(sc, insights) };
}
