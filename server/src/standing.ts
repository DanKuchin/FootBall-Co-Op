import type { StandingView } from '@fc/shared';
import type { ClubState } from './club';
import { playerById, type RescueScenario } from './scenario';
import type { Phrases, Score } from './text';

// What the week is for. The board answers to two judges who want different
// things, the supporters who elected it and the bank that funds it, and to
// the league table. Each reacts in their own words; the game itself still
// makes no claim about why a match went the way it did.

export type TrustEvent = 'sold' | 'firm' | 'lead' | 'nobody' | 'kept' | 'broken' | 'won' | 'drew' | 'lost' | 'loaned' | 'stayed';

/** How far each thing moves the supporters. What they say about it is in the phrasebook. */
const DELTA: Record<TrustEvent, number> = { sold: -14, firm: 5, lead: 8, nobody: -6, kept: 6, broken: -8, won: 10, drew: 1, lost: -8, loaned: -3, stayed: 2 };

/** What the supporters' trust makes of something, and how far it moves them. A result comes with its score. */
export function reaction(sc: RescueScenario, ev: TrustEvent, t: Phrases, score?: Score): { delta: number; text: string } {
  const cap = playerById(sc, sc.captainId).name;
  const kid = playerById(sc, sc.promise.playerId).name;
  const said = t.standing.said;
  const result: Score = score ?? { home: sc.club.name, homeGoals: 0, away: '', awayGoals: 0 };
  const text: Record<TrustEvent, () => string> = {
    sold: () => said.sold(cap),
    firm: () => said.firm(sc.firm.player.name),
    lead: () => said.lead(sc.lead.player.name),
    nobody: () => said.nobody,
    kept: () => said.kept(sc.club.name),
    broken: () => said.broken(kid),
    won: () => said.won(result),
    drew: () => said.drew(result),
    lost: () => said.lost(result),
    loaned: () => said.loaned(kid),
    stayed: () => said.stayed(kid),
  };
  return { delta: DELTA[ev], text: text[ev]() };
}

/** Move the supporters and remember what was said. */
export function react(club: ClubState, sc: RescueScenario, ev: TrustEvent, t: Phrases, score?: Score): { delta: number; text: string } {
  const r = reaction(sc, ev, t, score);
  club.trust = Math.max(0, Math.min(100, club.trust + r.delta));
  club.said.push(r);
  return r;
}

const mood = (trust: number, t: Phrases) => {
  const m = t.standing.mood;
  return trust < 30 ? m.out : trust < 45 ? m.restless : trust < 60 ? m.watching : trust < 75 ? m.behind : m.singing;
};

/** A small repeatable shuffle, so the other clubs' results are the same every time this room is opened. */
function roll(seed: number, n: number): number {
  let t = (seed + n * 0x6d2b79f5) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** The foot of the table after the matches played so far. `ours` are our results in order: 'W', 'D' or 'L'. */
export function table(sc: RescueScenario, club: ClubState, ours: string[]): StandingView['table'] {
  const rows = sc.standing.table.map((t, i) => {
    let pts = t.pts;
    if (t.name === sc.club.name) for (const r of ours) pts += r === 'W' ? 3 : r === 'D' ? 1 : 0;
    else for (let k = 0; k < ours.length; k++) {
      const x = roll(club.rivalSeed, i * 7 + k);
      pts += x < 0.28 ? 3 : x < 0.58 ? 1 : 0;
    }
    return { name: t.name, pts, us: t.name === sc.club.name, order: i };
  });
  rows.sort((a, b) => b.pts - a.pts || a.order - b.order);
  const top = sc.standing.topPosition;
  return rows.map((r, i) => ({ pos: top + i, name: r.name, pts: r.pts, us: r.us, down: top + i >= sc.standing.dropFrom }));
}

export function standingView(sc: RescueScenario, club: ClubState, ours: string[], over: boolean, t: Phrases): StandingView {
  const st = t.standing;
  const rows = table(sc, club, ours);
  const us = rows.find((r) => r.us)!;
  const safe = rows.filter((r) => !r.down);
  const firstDown = rows.find((r) => r.down);
  const lastSafe = safe.at(-1)!;
  const gap = us.down ? lastSafe.pts - us.pts : us.pts - (firstDown?.pts ?? 0);
  const tableNote = us.down
    ? gap === 0
      ? st.tableNote.levelBelow(sc.club.name)
      : st.tableNote.below(sc.club.name, gap)
    : gap === 0
      ? st.tableNote.levelAbove(sc.club.name)
      : st.tableNote.above(sc.club.name, gap);
  const target = sc.standing.bankTargetK;
  const bankOk = club.cashK >= target;
  const bankText = bankOk ? st.bank.ok(club.cashK, target) : st.bank.short(club.cashK, target);

  let verdict: StandingView['verdict'] = null;
  if (over) {
    const league = { who: st.judges.table, ok: !us.down, text: tableNote };
    const v = st.trustVerdict;
    const fans = {
      who: st.judges.supporters(sc.standing.supporters),
      ok: club.trust >= 50,
      text: club.trust >= 65 ? v.behind : club.trust >= 50 ? v.doubt : club.trust >= 35 ? v.motion : v.signed,
    };
    const bank = {
      who: st.judges.bank(sc.standing.banker),
      ok: bankOk,
      text: bankOk ? st.bankVerdict.ok : st.bankVerdict.short(target, club.cashK),
    };
    const judges = [league, fans, bank];
    const ok = judges.filter((j) => j.ok).length;
    verdict = { headline: st.verdict[ok]!, judges };
  }
  return {
    objective: st.objective(target),
    supporters: { trust: club.trust, mood: mood(club.trust, t), said: club.said.slice(-3) },
    bank: { cashK: club.cashK, targetK: target, ok: bankOk, text: bankText },
    table: rows,
    tableNote,
    verdict,
  };
}

/** What a proposal would do to the two judges, shown before anyone votes. Directions only: nobody knows the size. */
export function sway(actionId: string, t: Phrases): string[] {
  const s = t.standing.sway;
  switch (actionId) {
    case 'bid.accept':
      return [...s.sell];
    case 'firm.sign':
      return [...s.signFirm];
    case 'lead.sign':
      return [...s.signLead];
    case 'promise.make':
      return [...s.promise];
    case 'loan.accept':
      return [...s.loan];
    case 'week.close':
      return [...s.turnDown];
    default:
      return [];
  }
}

/** What the home end has painted on a bedsheet this week. */
export function banner(sc: RescueScenario, club: ClubState, t: Phrases): string {
  const b = t.standing.banner;
  if (club.trust < 35) return b.boardOut;
  if (club.bid === 'accepted' && club.trust < 50) return b.thanks(playerById(sc, sc.captainId).name);
  if (club.trust >= 68) return b.believe;
  return b.upThe(sc.club.shortName);
}
