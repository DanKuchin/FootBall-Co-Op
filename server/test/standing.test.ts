import { describe, expect, it } from 'vitest';
import { banner, reaction, standingView, sway, table } from '../src/standing';
import { newClub } from '../src/club';
import { code, setup, testWorld } from './helpers';
import { en } from '../src/text';

const sc = testWorld().sc;

describe('what the board answers to', () => {
  it('starts two points above the bottom three, with the supporters undecided and the bank short', () => {
    const view = standingView(sc, newClub(sc, 0.3, en), [], false, en);
    expect(view.table.map((r) => `${r.pos} ${r.name} ${r.pts}${r.down ? ' down' : ''}`)).toEqual([
      '15 Ashby Vale 36', '16 Kingsmoor 34', '17 Millfield 31', '18 Thornaby 29 down', '19 Port Elwin 28 down', '20 Sedge Park 24 down',
    ]);
    expect(view.tableNote).toBe('Millfield are 2 points above the bottom three.');
    expect(view.supporters).toMatchObject({ trust: 50, mood: 'watching closely', said: [] });
    expect(view.bank).toMatchObject({ ok: false, cashK: 4000, targetK: 4100 });
    expect(view.bank.text).toMatch(/The bank asked for £4.1m by Monday: £100k short\./);
    expect(view.objective).toHaveLength(3);
    expect(view.verdict).toBeNull();
  });

  it('lets a board that keeps the captain satisfy the bank only by loaning out a player the scout has seen', () => {
    const club = newClub(sc, 0.3, en);
    // The two things the loan can be worth: seen on Saturday, or not.
    club.cashK = 4000 + sc.loan.feeK;
    expect(standingView(sc, club, [], true, en).bank.ok).toBe(true);
    club.cashK = 4000 + sc.loan.unseenFeeK!;
    expect(standingView(sc, club, [], true, en).bank).toMatchObject({ ok: false });
    expect(standingView(sc, club, [], true, en).bank.text).toMatch(/£40k short/);
    // Selling him satisfies it even after the dearer signing.
    club.cashK = 4000 + sc.bid.feeK - sc.lead.feeK;
    expect(standingView(sc, club, [], true, en).bank.ok).toBe(true);
  });

  it('moves the table with our results, and the other clubs the same way every time', () => {
    const club = newClub(sc, 0.3, en);
    const won = table(sc, club, ['W', 'W']).find((r) => r.us)!;
    const lost = table(sc, club, ['L', 'L']).find((r) => r.us)!;
    expect(won.pts).toBe(37);
    expect(lost.pts).toBe(31);
    expect(won.pos).toBeLessThanOrEqual(lost.pos);
    expect(table(sc, club, ['D', 'L'])).toEqual(table(sc, club, ['D', 'L']));
    expect(table(sc, newClub(sc, 0.9, en), ['D', 'L'])).not.toEqual(table(sc, club, ['D', 'L']));
  });

  it('puts the two judges on opposite sides of the big decision, and says so before the vote', () => {
    expect(sway('bid.accept', en)).toEqual(['Supporters ▼▼', 'Bank ▲▲']);
    expect(sway('lead.sign', en)).toEqual(['Supporters ▲', 'Bank ▼▼']);
    expect(sway('train:recovery', en)).toEqual([]);
    expect(reaction(sc, 'sold', en).delta).toBeLessThan(0);
    expect(reaction(sc, 'won', en, { home: 'Millfield', homeGoals: 2, away: 'Northgate', awayGoals: 1 }).text).toMatch(/^Millfield 2, Northgate 1\. /);
    const { room, members, clock, pass } = setup(['Ana', 'Ben'], 0);
    room.handle(members[0]!.id, { type: 'open_meeting' }, clock.now);
    const sell = room.view(clock.now, members[0]!.id).proposals.find((p) => p.actionId === 'bid.accept')!;
    expect(sell.sway).toEqual(['Supporters ▼▼', 'Bank ▲▲']);
    room.handle(members[0]!.id, { type: 'propose', actionId: 'bid.accept' }, clock.now);
    expect(room.view(clock.now, members[1]!.id).ballot!.sway).toEqual(['Supporters ▼▼', 'Bank ▲▲']);
    room.handle(members[1]!.id, { type: 'vote', ballotId: room.ballot!.id, choice: 'yes' }, clock.now);

    // Sold: the bank is satisfied, the supporters are not, and both say so in their own words.
    let view = room.view(clock.now, members[0]!.id);
    expect(view.standing.bank.ok).toBe(true);
    expect(view.standing.supporters.trust).toBe(36);
    expect(view.standing.supporters.said.at(-1)!.text).toMatch(/You have sold the one player this ground stands up for/);
    expect(room.logText().some((l) => /Dot Akers, supporters' trust: "Half the North Stand/.test(l))).toBe(true);
    expect(room.logText().some((l) => /Hallam, on his way out: "Eleven years/.test(l))).toBe(true);
    expect(room.matchStatic().banner).toBe('THANKS HALLAM');

    // And signing nobody with the money costs more.
    pass('meeting.close');
    clock.run(sc.lead.newsDelaySec * 1000 + 200);
    pass('meeting.close');
    view = room.view(clock.now, members[0]!.id);
    expect(view.standing.supporters.trust).toBe(30);
    expect(view.standing.supporters.mood).toBe('restless');
    expect(banner(sc, room.club, en)).toBe('BOARD OUT');
    expect(code(() => room.handle(members[0]!.id, { type: 'kick_off' }, clock.now))).toBe('ok');
  });

  it('ends the week with a verdict from the table, the supporters and the bank', async () => {
    const { room, members, clock, pass } = setup(['Ana', 'Ben'], 0);
    const [ana] = members;
    room.handle(ana!.id, { type: 'open_meeting' }, clock.now);
    pass('meeting.close');
    clock.run(sc.lead.newsDelaySec * 1000 + 200);
    pass('meeting.close');
    room.handle(ana!.id, { type: 'kick_off' }, clock.now);
    clock.run(sc.passage.durationSec * 1000 + 200);
    const afterTuesday = room.view(clock.now, ana!.id).standing;
    expect(afterTuesday.supporters.said).toHaveLength(1); // they said something about the result
    expect(afterTuesday.table.find((r) => r.us)!.pts).toBeGreaterThanOrEqual(31);
    room.handle(ana!.id, { type: 'next_day' }, clock.now);
    for (const m of members) room.handle(m.id, { type: 'prefer', a: null, b: null, training: null }, clock.now);
    pass('day.close');
    clock.run(200);
    room.handle(ana!.id, { type: 'kick_off' }, clock.now);
    clock.run(sc.fixtureTwo.passage.durationSec * 1000 + 200);
    room.handle(ana!.id, { type: 'next_day' }, clock.now);
    expect(room.view(clock.now, ana!.id).standing.verdict).toBeNull();
    pass('week.close');
    const end = room.view(clock.now, ana!.id).standing;
    expect(end.verdict!.judges.map((j) => j.who)).toEqual(['The table', "Dot Akers, supporters' trust", 'Ms Okafor, the bank']);
    // Nothing was sold and nobody was loaned out, so the bank did not get its money, whatever else happened.
    expect(end.verdict!.judges[2]).toMatchObject({ ok: false });
    expect(end.verdict!.judges[2]!.text).toMatch(/We asked for £4.1m and you have £4m/);
    const ok = end.verdict!.judges.filter((j) => j.ok).length;
    expect(end.verdict!.headline).toBe(['The board has lost the room', 'The board is on borrowed time', 'The board survives the week'][ok]);
    // The verdict survives a restart.
    const again = (await import('../src/room')).Room.fromSave(JSON.parse(JSON.stringify(room.toSave())), testWorld(), clock.now);
    expect(again.view(clock.now, ana!.id).standing.verdict).toEqual(end.verdict);
  });
});
