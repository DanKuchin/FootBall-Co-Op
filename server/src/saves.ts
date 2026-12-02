import type { RoomSave } from './room';

// Save versions, and how an older save becomes a current one.
//
//   1  the captain decision only (before the club day existed)
//   2  the first complete week ("week-one"): meeting, Tuesday, Thursday, Saturday
//   3  adds private preferences, the Monday loan decision, and the match-engine
//      version each fixture was played under
//   4  adds how each side gets the ball out from the back (Tuesday's live decision)
//   5  adds what each member waited for and looked at (where people stand is never saved)
//   6  adds the supporters' trust and the league table
//
// A save is migrated one version at a time when it is loaded. Versions that
// cannot be brought forward are refused with a message a player can read.

export const SAVE_VERSION = 6;

export class IncompatibleSave extends Error {
  constructor(message: string) {
    super(message);
  }
}

type Loose = Record<string, any>; // a save of unknown age, straight off the disk

const steps: Record<number, (save: Loose) => void> = {
  2: (save) => {
    // Version 2 knew nothing of preferences, the loan, or engine versions.
    save.prefs = {};
    save.mondayEvidence = [];
    save.club.loan = 'none';
    save.club.playerStanding = '';
    save.club.playerLastWord = '';
    // Its matches were played under engine 1 and cannot be replayed exactly by a later engine.
    for (const record of save.records ?? []) if (record) record.engine = 1;
    for (const d of save.decisions ?? []) d.stage ??= 'meeting';
    save.saveVersion = 3;
  },
  3: (save) => {
    // Version 3 had no build-up instruction: both sides mixed short and long as they saw fit.
    if (save.match) save.match.teamBuildup ??= { home: 'mixed', away: 'mixed' };
    save.saveVersion = 4;
  },
  4: (save) => {
    save.usage = {};
    save.saveVersion = 5;
  },
  5: (save) => {
    // Older weeks were played before anyone was watching: the supporters start where they would have, and stay quiet.
    save.club.trust = 50;
    save.club.said = [];
    save.club.rivalSeed = 17;
    save.saveVersion = 6;
  },
};

/** Bring a save from disk up to the current version, or explain why it cannot be opened. */
export function migrateSave(raw: unknown): RoomSave {
  const save = raw as Loose;
  const from = Number(save?.saveVersion);
  if (!Number.isInteger(from) || from < 1) throw new IncompatibleSave('This save file is damaged and cannot be opened.');
  if (from > SAVE_VERSION) {
    throw new IncompatibleSave(`This room was saved by a newer version of the game (save format ${from}; this server reads up to ${SAVE_VERSION}). Update the server to open it.`);
  }
  if (from < 2) {
    throw new IncompatibleSave(`This room was saved by an early version of the game (save format ${from}) that this version can no longer open. Its week cannot be continued; start a new room.`);
  }
  for (let v = from; v < SAVE_VERSION; v++) steps[v]!(save);
  return save as RoomSave;
}
