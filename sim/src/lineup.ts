import type { Buildup, KitView, LineHeight, TeamId } from '@fc/shared';
import type { PassageDef, PlayerDef, TeamDef } from './types';

// Turning a club's squad and the board's choices into the eleven that plays.

export interface SquadPlayer extends PlayerDef {
  id: string;
  wageK?: number;
  age?: number;
}

export interface PassageSetup {
  seed: number;
  startClockSec: number;
  durationSec: number;
  clockRate?: number;
  score: { home: number; away: number };
  startingPossession: TeamId;
  startingOwner?: 'midfield' | 'keeper' | 'kickoff';
}

export interface ClubSheet {
  name: string;
  shortName: string;
  kit: KitView;
  lineHeight: LineHeight;
  /** How the side plays out from the back by default. */
  buildup?: Buildup;
}

/**
 * Build the passage for a chosen eleven. `xi` lists squad ids, goalkeeper
 * first; each player takes the formation slot of the player he replaces.
 */
export function buildPassage(opts: {
  id: string;
  version: number;
  title: string;
  club: ClubSheet;
  squad: SquadPlayer[];
  /** The scenario's default eleven: defines the formation slots. */
  baseXi: string[];
  /** The eleven actually playing, slot for slot. */
  xi: string[];
  captainId: string;
  opponent: TeamDef;
  passage: PassageSetup;
  /** Pace multipliers by squad id for players who are not fully fresh (1 = fresh). */
  freshness?: Record<string, number>;
  /** What the week's training changed about how the team plays. */
  training?: { restDefence?: boolean; passError?: number };
}): PassageDef {
  const byId = new Map(opts.squad.map((p) => [p.id, p]));
  const players: PlayerDef[] = opts.xi.map((id, slot) => {
    const p = byId.get(id);
    const slotOwner = byId.get(opts.baseXi[slot]!);
    if (!p || !slotOwner) throw new Error(`unknown player in eleven: ${id}`);
    return {
      number: p.number,
      name: p.name,
      line: slotOwner.line,
      y: slotOwner.y,
      pace: Math.round(p.pace * (opts.freshness?.[id] ?? 1) * 100) / 100,
      reaction: p.reaction,
      aerial: p.aerial,
      organisation: p.organisation,
      captain: id === opts.captainId,
    };
  });
  return {
    id: opts.id,
    version: opts.version,
    title: opts.title,
    ...opts.passage,
    home: { name: opts.club.name, shortName: opts.club.shortName, kit: opts.club.kit, lineHeight: opts.club.lineHeight, buildup: opts.club.buildup, ...opts.training, players },
    away: opts.opponent,
  };
}

/** A short description of a side the club has met or watched, turned into a full eleven. */
export interface OpponentSpec {
  name: string;
  shortName: string;
  lineHeight: LineHeight;
  counter?: boolean;
  /** Pace of the two wide forwards. */
  fwdPace: number;
  /** How good the centre forward is in the air. */
  targetAerial: number;
  cbAerial: number;
}

const SURNAMES = ['Abbot', 'Brook', 'Calder', 'Dunn', 'Ellery', 'Fenn', 'Garrow', 'Hale', 'Ives', 'Jessop', 'Kerr'];

/** An ordinary 4-3-3 with the given strengths. Used for teams that only appear in reports. */
export function elevenFrom(spec: OpponentSpec): TeamDef {
  const p = (i: number, line: PlayerDef['line'], y: number, pace: number, aerial: number, organisation?: number): PlayerDef => ({
    number: i + 1,
    name: SURNAMES[i]!,
    line,
    y,
    pace,
    reaction: 1.8,
    aerial,
    organisation,
  });
  return {
    name: spec.name,
    shortName: spec.shortName,
    kit: { shirt: '#5b6b8a', shorts: '#1b1b22', socks: '#5b6b8a', keeper: '#35c6d6' },
    lineHeight: spec.lineHeight,
    counter: spec.counter,
    players: [
      p(0, 'gk', 34, 6.4, 0.7),
      p(1, 'def', 10, 7.4, 0.45, 0.3),
      p(2, 'def', 26, 7.0, spec.cbAerial, 0.5),
      p(3, 'def', 42, 7.1, spec.cbAerial, 0.4),
      p(4, 'def', 58, 7.5, 0.45, 0.3),
      p(5, 'mid', 20, 7.3, 0.5),
      p(6, 'mid', 34, 7.0, 0.6),
      p(7, 'mid', 48, 7.3, 0.45),
      p(8, 'fwd', 12, spec.fwdPace, 0.4),
      p(9, 'fwd', 34, 7.6, spec.targetAerial),
      p(10, 'fwd', 56, spec.fwdPace, 0.4),
    ],
  };
}

/**
 * An ordinary 4-4-2 for a club we only know through one of its players: he
 * takes the first centre-back slot and everyone around him is average.
 */
export function hostEleven(name: string, shortName: string, player: PlayerDef): TeamDef {
  const avg = (number: number, line: PlayerDef['line'], y: number): PlayerDef => ({
    number,
    name: SURNAMES[number % SURNAMES.length]!,
    line,
    y,
    pace: line === 'gk' ? 6.4 : 7.3,
    reaction: 2,
    aerial: 0.5,
    organisation: line === 'def' ? 0.3 : undefined,
  });
  return {
    name,
    shortName,
    kit: { shirt: '#8a8f99', shorts: '#22252b', socks: '#8a8f99', keeper: '#e8902a' },
    lineHeight: 'high',
    players: [
      avg(1, 'gk', 34),
      avg(2, 'def', 10),
      { ...player, line: 'def', y: 27, captain: false },
      avg(6, 'def', 41),
      avg(3, 'def', 58),
      avg(7, 'mid', 9),
      avg(4, 'mid', 26),
      avg(8, 'mid', 42),
      avg(11, 'mid', 59),
      avg(9, 'fwd', 28),
      avg(10, 'fwd', 40),
    ],
  };
}

/** How fatigue is worked out. Kept in one place so the game and the balance report cannot disagree. */
export const LEGS = { base: 0.02, fromAge: 29, perYear: 0.012, cap: 0.1, recoveryShare: 0.75 };

/**
 * How much of his pace a player is missing after a match: older legs that
 * ran more carry more of it. `load` is his distance relative to the team's
 * average (1 = average).
 */
export function legCost(age: number, load = 1): number {
  // Everybody who played carries a little of it; the years add the rest.
  return Math.min(LEGS.cap, (LEGS.base + Math.max(0, age - LEGS.fromAge) * LEGS.perYear) * Math.min(1.15, Math.max(0.85, load)));
}
