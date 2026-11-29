import { buildEvidence } from './evidence';
import { computeInsights, type WatchPlan } from './insights';
import type { RoomWorld } from './room';
import { loadScenario } from './scenario';

/** Load the scenario and have the staff write up what they have watched. Takes a few seconds at full size. */
export function buildWorld(plan?: WatchPlan): RoomWorld {
  const sc = loadScenario();
  const insights = computeInsights(sc, plan);
  return { sc, insights, evidence: buildEvidence(sc, insights) };
}
