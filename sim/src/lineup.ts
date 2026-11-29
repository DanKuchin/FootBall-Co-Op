import type { KitView, LineHeight, TeamId } from '@fc/shared';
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
  score: { home: number; away: number };
  startingPossession: TeamId;
  startingOwner?: 'midfield' | 'keeper';
}

export interface ClubSheet {
  name: string;
  shortName: string;
  kit: KitView;
  lineHeight: LineHeight;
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
      pace: p.pace,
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
    home: { name: opts.club.name, shortName: opts.club.shortName, kit: opts.club.kit, lineHeight: opts.club.lineHeight, players },
    away: opts.opponent,
  };
}
