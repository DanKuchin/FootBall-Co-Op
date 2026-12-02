import { money, type StandingView } from '@fc/shared';
import type { ClubState } from './club';
import { playerById, type RescueScenario } from './scenario';

// What the week is for. The board answers to two judges who want different
// things, the supporters who elected it and the bank that funds it, and to
// the league table. Each reacts in their own words; the game itself still
// makes no claim about why a match went the way it did.

export type TrustEvent = 'sold' | 'firm' | 'lead' | 'nobody' | 'kept' | 'broken' | 'won' | 'drew' | 'lost' | 'loaned' | 'stayed';

/** What the supporters' trust makes of something, and how far it moves them. */
export function reaction(sc: RescueScenario, ev: TrustEvent, detail = ''): { delta: number; text: string } {
  const cap = playerById(sc, sc.captainId).name;
  const kid = playerById(sc, sc.promise.playerId).name;
  switch (ev) {
    case 'sold':
      return { delta: -14, text: `Half the North Stand has ${cap} on its back. You have sold the one player this ground stands up for. It had better be for something.` };
    case 'firm':
      return { delta: 5, text: `${sc.firm.player.name} is a proper centre-half. People can live with that.` };
    case 'lead':
      return { delta: 8, text: `${sc.lead.player.name} is the one everybody wanted. Somebody up there has a plan after all.` };
    case 'nobody':
      return { delta: -6, text: `The captain sold and nobody signed. Is that money for football, or for the bank?` };
    case 'kept':
      return { delta: 6, text: `A ${sc.club.name} lad starting at centre-half. That is what this club is supposed to be for.` };
    case 'broken':
      return { delta: -8, text: `${kid} was told he would play and did not. What is this board's word worth now?` };
    case 'won':
      return { delta: 10, text: `${detail}. They went home singing. Do that again.` };
    case 'drew':
      return { delta: 1, text: `${detail}. A point is a point down here.` };
    case 'lost':
      return { delta: -8, text: `${detail}. People pay to watch this, and they are counting the points.` };
    case 'loaned':
      return { delta: -3, text: `${kid} sent out on loan. Our own, playing for somebody else.` };
    case 'stayed':
      return { delta: 2, text: `${kid} stays. Good. Play him.` };
  }
}

/** Move the supporters and remember what was said. */
export function react(club: ClubState, sc: RescueScenario, ev: TrustEvent, detail = ''): { delta: number; text: string } {
  const r = reaction(sc, ev, detail);
  club.trust = Math.max(0, Math.min(100, club.trust + r.delta));
  club.said.push(r);
  return r;
}

const mood = (trust: number) => (trust < 30 ? 'calling for the board to go' : trust < 45 ? 'restless' : trust < 60 ? 'watching closely' : trust < 75 ? 'behind you' : 'singing your names');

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

export function standingView(sc: RescueScenario, club: ClubState, ours: string[], over: boolean): StandingView {
  const t = table(sc, club, ours);
  const us = t.find((r) => r.us)!;
  const safe = t.filter((r) => !r.down);
  const firstDown = t.find((r) => r.down);
  const lastSafe = safe.at(-1)!;
  const gap = us.down ? lastSafe.pts - us.pts : us.pts - (firstDown?.pts ?? 0);
  const tableNote = us.down
    ? `${sc.club.name} are in the bottom three, ${gap === 0 ? 'level on points with safety' : `${gap} point${gap === 1 ? '' : 's'} from safety`}.`
    : gap === 0
      ? `${sc.club.name} are level on points with the bottom three.`
      : `${sc.club.name} are ${gap} point${gap === 1 ? '' : 's'} above the bottom three.`;
  const bankOk = club.cashK >= sc.standing.bankTargetK;
  const bankText = bankOk
    ? `${money(club.cashK)} in the account against the ${money(sc.standing.bankTargetK)} the bank asked for.`
    : `${money(club.cashK)} in the account. The bank asked for ${money(sc.standing.bankTargetK)} by Monday: ${money(sc.standing.bankTargetK - club.cashK)} short.`;

  let verdict: StandingView['verdict'] = null;
  if (over) {
    const league = { who: 'The table', ok: !us.down, text: tableNote };
    const fans = {
      who: `${sc.standing.supporters}, supporters' trust`,
      ok: club.trust >= 50,
      text:
        club.trust >= 65
          ? `"The trust will stand behind this board at the AGM. Don't waste it."`
          : club.trust >= 50
            ? `"You get the benefit of the doubt, and there will be questions at the AGM."`
            : club.trust >= 35
              ? `"There is a motion of no confidence going round. I have not signed it. Yet."`
              : `"The motion of no confidence has its signatures. We will see you at the AGM."`,
    };
    const bank = {
      who: `${sc.standing.banker}, the bank`,
      ok: bankOk,
      text: bankOk ? `"The facility is renewed. Thank you for taking it seriously."` : `"We asked for ${money(sc.standing.bankTargetK)} and you have ${money(club.cashK)}. Next month's wage budget comes down until that is put right."`,
    };
    const judges = [league, fans, bank];
    const ok = judges.filter((j) => j.ok).length;
    verdict = {
      headline: ok === 3 ? 'A week the board can be proud of' : ok === 2 ? 'The board survives the week' : ok === 1 ? 'The board is on borrowed time' : 'The board has lost the room',
      judges,
    };
  }
  return {
    objective: [
      `Stay out of the bottom three`,
      `Keep the supporters`,
      `${money(sc.standing.bankTargetK)} for the bank by Monday`,
    ],
    supporters: { trust: club.trust, mood: mood(club.trust), said: club.said.slice(-3) },
    bank: { cashK: club.cashK, targetK: sc.standing.bankTargetK, ok: bankOk, text: bankText },
    table: t,
    tableNote,
    verdict,
  };
}

/** What a proposal would do to the two judges, shown before anyone votes. Directions only: nobody knows the size. */
export function sway(actionId: string): string[] {
  switch (actionId) {
    case 'bid.accept':
      return ['Supporters ▼▼', 'Bank ▲▲'];
    case 'firm.sign':
      return ['Supporters ▲', 'Bank ▼'];
    case 'lead.sign':
      return ['Supporters ▲', 'Bank ▼▼'];
    case 'promise.make':
      return ['Supporters ▲ if kept, ▼ if broken'];
    case 'loan.accept':
      return ['Supporters ▼', 'Bank ▲'];
    case 'week.close':
      return ['Supporters ▲'];
    default:
      return [];
  }
}

/** What the home end has painted on a bedsheet this week. */
export function banner(sc: RescueScenario, club: ClubState): string {
  if (club.trust < 35) return 'BOARD OUT';
  if (club.bid === 'accepted' && club.trust < 50) return `THANKS ${playerById(sc, sc.captainId).name.toUpperCase()}`;
  if (club.trust >= 68) return 'WE BELIEVE';
  return `UP THE ${sc.club.shortName}`;
}
