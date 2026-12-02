import { readFileSync } from 'node:fs';
import type { ClubSheet, OpponentSpec, PassageSetup, SquadPlayer, TeamDef } from '@fc/sim';

/** Authored content for the opening decision: the club, the bid and the options. */
export interface RescueScenario {
  id: string;
  version: number;
  title: string;
  club: ClubSheet & { cashK: number; wageBudgetK: number };
  squad: SquadPlayer[];
  /** The eleven the board inherits, goalkeeper first. */
  xi: string[];
  captainId: string;
  viceCaptainId: string;
  /** The captain's centre-back partner. */
  partnerId: string;
  /** The academy centre-back who could take the captain's minutes. */
  successorId: string;
  opponent: TeamDef;
  passage: PassageSetup;
  bid: { from: string; feeK: number; deadlineSec: number };
  firm: { from: string; feeK: number; wageK: number; clause: string; player: SquadPlayer };
  lead: {
    from: string;
    feeK: number;
    wageK: number;
    clause: string;
    /** Seconds after the deadline before his club answers. */
    newsDelaySec: number;
    /** Seconds the board then has to act. */
    windowSec: number;
    chance: number;
    player: SquadPlayer;
  };
  promise: { playerId: string };
  /** The loan offer for the academy centre-back that arrives after the second match. Additive: older saves default it. */
  loan: { from: string; feeK: number; until: string; pitch: string; /** What they pay if their scout did not see him play on Saturday. */ unseenFeeK?: number };
  /** What the board answers to: the supporters, the bank and the foot of the table. */
  standing: {
    trust: number;
    bankTargetK: number;
    supporters: string;
    banker: string;
    /** The league position of the first club listed, and the first position that goes down. */
    topPosition: number;
    dropFrom: number;
    table: Array<{ name: string; pts: number }>;
  };
  /** Everyone who can play centre-back, for the selection between fixtures. */
  centreBacks: string[];
  /** The second match of the week and the club day before it. */
  fixtureTwo: { title: string; opponent: TeamDef; passage: PassageSetup; daySec: number };
  /** Past matches the staff's reports are drawn from. Never the upcoming fixtures. */
  archive: {
    opponents: OpponentSpec[];
    runs: { captainHigh: number; captainDeep: number; successor: number; firm: number; lead: number; opponent: number };
  };
}

export function loadScenario(file = 'captain-decision.v1.json'): RescueScenario {
  const url = new URL(`../../scenario/rescue/${file}`, import.meta.url);
  const sc = JSON.parse(readFileSync(url, 'utf8')) as RescueScenario;
  const ids = new Set(everyone(sc).map((p) => p.id));
  for (const id of [...sc.xi, sc.captainId, sc.viceCaptainId, sc.partnerId, sc.successorId, sc.promise.playerId]) {
    if (!ids.has(id)) throw new Error(`scenario refers to unknown player "${id}"`);
  }
  if (sc.xi.length !== 11) throw new Error('scenario eleven must have 11 players');
  // Development knobs: shorten the meeting or the passage without editing content.
  const deadline = Number(process.env.FC_DEADLINE_SEC);
  const passage = Number(process.env.FC_PASSAGE_SEC);
  const day = Number(process.env.FC_DAY_SEC);
  // Held-out seeds for blind tests: a match nobody has seen play out.
  const seedTue = Number(process.env.FC_SEED_TUESDAY);
  const seedSat = Number(process.env.FC_SEED_SATURDAY);
  if (seedTue > 0) sc.passage.seed = seedTue;
  if (seedSat > 0) sc.fixtureTwo.passage.seed = seedSat;
  if (deadline > 0) sc.bid.deadlineSec = deadline;
  if (passage > 0) {
    sc.passage.durationSec = passage;
    sc.fixtureTwo.passage.durationSec = passage;
  }
  if (day > 0) sc.fixtureTwo.daySec = day;
  return sc;
}

/** Every player the scenario knows about: the squad and both transfer targets. */
export function everyone(sc: RescueScenario): SquadPlayer[] {
  return [...sc.squad, sc.firm.player, sc.lead.player];
}

export function playerById(sc: RescueScenario, id: string): SquadPlayer {
  const p = everyone(sc).find((x) => x.id === id);
  if (!p) throw new Error(`unknown player ${id}`);
  return p;
}
