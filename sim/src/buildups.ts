import { PITCH_LENGTH, type TeamId } from '@fc/shared';
import { playerDef } from './engine';
import type { MatchState, PassageDef, SimEvent } from './types';

// What becomes of one side's attempts to get the ball out of its own third.
// This only watches; it changes nothing in the match. It exists to answer one
// question with football rather than with a scoreline: when playing through a
// press works, what does it buy that going over it does not?

export interface BuildupRecord {
  /** Possessions that began with the ball in our own third. */
  started: number;
  /** ...in which a back player hit a long ball. The rest were played short throughout. */
  wentLong: number;
  /** Short build-ups that lost the ball before halfway / got a player on the ball past halfway. */
  shortLost: number;
  shortEscaped: number;
  /** After a short escape, in the same possession: reached the final third, shots, and what those were worth. */
  shortEntries: number;
  shortShots: number;
  shortXg: number;
  /** Opponents still between the ball and their goal at the moment of a short escape, summed. */
  shortGoalSide: number;
  /** Long balls from the back: how many, how often our man won the header, and whose ball it was next. */
  longBalls: number;
  longHeadersWon: number;
  longHeadersLost: number;
  longKept: number;
  /** After a long ball we kept, in the same possession. */
  longEntries: number;
  longShots: number;
  longXg: number;
  /** Opponents goal-side when we first had the ball under control after a long ball we kept, summed. */
  longGoalSide: number;
}

export const emptyBuildups = (): BuildupRecord => ({
  started: 0, wentLong: 0, shortLost: 0, shortEscaped: 0, shortEntries: 0, shortShots: 0, shortXg: 0, shortGoalSide: 0,
  longBalls: 0, longHeadersWon: 0, longHeadersLost: 0, longKept: 0, longEntries: 0, longShots: 0, longXg: 0, longGoalSide: 0,
});

export interface BuildupMoment {
  /** The tick a short build-up got past halfway, or a long ball was brought under control. */
  tick: number;
  kind: 'short' | 'long';
  /** What that possession went on to do. Filled in when it ends. */
  entered: boolean;
  shots: number;
  xg: number;
  goalSide: number;
}

/** Feed it every tick of a match; read `record` (and `moments`, for clips) at the end. */
export function watchBuildups(def: PassageDef, team: TeamId) {
  const record = emptyBuildups();
  const moments: BuildupMoment[] = [];
  const lx = (x: number) => (team === 'home' ? x : PITCH_LENGTH - x);
  const ours = (i: number) => (team === 'home' ? i < 11 : i >= 11);
  const oppStart = team === 'home' ? 11 : 0;
  const goalSide = (s: MatchState) => {
    let n = 0;
    for (let i = oppStart + 1; i < oppStart + 11; i++) if (lx(s.players[i]!.x) > lx(s.ball.x) + 1) n++;
    return n;
  };

  /** The possession being followed: null when the other side has it or it did not start in our third. */
  let cur: null | { long: boolean; escaped: BuildupMoment | null; awaitingLong: boolean } = null;
  let had = false;

  const end = () => {
    if (cur && !cur.long && !cur.escaped) record.shortLost++;
    cur = null;
  };

  return {
    record,
    moments,
    onTick(s: MatchState, events: SimEvent[]): void {
      const has = s.possession === team;
      if (has && !had && lx(s.ball.x) < 35) {
        cur = { long: false, escaped: null, awaitingLong: false };
        record.started++;
      } else if (!has && had) end();
      had = has;
      if (!cur) return;

      for (const e of events) {
        if (e.type === 'pass' && ours(e.from) && e.lofted && !e.cross && !e.through) {
          const line = playerDef(def, e.from).line;
          if ((line === 'gk' || line === 'def') && lx(s.players[e.from]!.x) < 50) {
            if (!cur.long) record.wentLong++;
            cur.long = true;
            cur.awaitingLong = true;
            record.longBalls++;
          }
        } else if (e.type === 'aerial' && cur.awaitingLong) {
          if (ours(e.won)) record.longHeadersWon++;
          else if (ours(e.lost)) record.longHeadersLost++;
        } else if (e.type === 'entry' && e.team === team && e.zone === 'third' && cur.escaped && !cur.escaped.entered) {
          cur.escaped.entered = true;
          if (cur.escaped.kind === 'short') record.shortEntries++;
          else record.longEntries++;
        } else if (e.type === 'shot' && ours(e.by) && cur.escaped) {
          cur.escaped.shots++;
          cur.escaped.xg += e.xg;
          if (cur.escaped.kind === 'short') { record.shortShots++; record.shortXg += e.xg; }
          else { record.longShots++; record.longXg += e.xg; }
        }
      }

      // Under control: one of ours has the ball at his feet.
      const owner = s.ball.mode === 'owned' ? s.ball.ownerIdx : -1;
      if (owner < 0 || !ours(owner)) return;
      if (cur.awaitingLong) {
        // The long ball came down and it is ours.
        cur.awaitingLong = false;
        if (!cur.escaped && lx(s.ball.x) > 45) {
          record.longKept++;
          const n = goalSide(s);
          record.longGoalSide += n;
          cur.escaped = { tick: s.tick, kind: 'long', entered: false, shots: 0, xg: 0, goalSide: n };
          moments.push(cur.escaped);
        }
      } else if (!cur.long && !cur.escaped && lx(s.ball.x) > 55) {
        record.shortEscaped++;
        const n = goalSide(s);
        record.shortGoalSide += n;
        cur.escaped = { tick: s.tick, kind: 'short', entered: false, shots: 0, xg: 0, goalSide: n };
        moments.push(cur.escaped);
      }
    },
  };
}
