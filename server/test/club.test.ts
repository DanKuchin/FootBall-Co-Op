import { describe, expect, it } from 'vitest';
import { advanceClock, blocker, commit, lineup, newClub, settleClock, wageBill } from '../src/club';
import { testWorld } from './helpers';

const sc = testWorld().sc;
const slot = sc.xi.indexOf(sc.captainId);
const partnerSlot = sc.xi.indexOf(sc.partnerId);
const toDeadline = (club: ReturnType<typeof newClub>) => advanceClock(club, sc.bid.deadlineSec * 1000);
const toNews = (club: ReturnType<typeof newClub>) => advanceClock(club, sc.lead.newsDelaySec * 1000);

describe('the club and the three paths', () => {
  it('keep the captain: the offer lapses and nothing else moves', () => {
    const club = newClub(sc, 0);
    expect(toDeadline(club)).toEqual(['deadline']);
    expect(club).toMatchObject({ bid: 'expired', firm: 'expired', cashK: sc.club.cashK });
    expect(wageBill(club, sc)).toBe(395);
    const side = lineup(club, sc);
    expect(side.xi).toEqual(sc.xi);
    expect(side.captainId).toBe(sc.captainId);
  });

  it('sell and sign the firm replacement: two separate commitments', () => {
    const club = newClub(sc, 0);
    expect(commit(club, sc, 'bid.accept').ok).toBe(true);
    expect(club.cashK).toBe(sc.club.cashK + sc.bid.feeK);
    expect(club.roster).not.toContain(sc.captainId);
    expect(lineup(club, sc).xi[slot]).toBe(sc.successorId); // sold, nobody signed yet
    expect(commit(club, sc, 'firm.sign').ok).toBe(true);
    expect(club.cashK).toBe(5400);
    expect(wageBill(club, sc)).toBe(371);
    const side = lineup(club, sc);
    expect(side.xi[slot]).toBe(sc.firm.player.id);
    expect(side.captainId).toBe(sc.viceCaptainId);
    expect(club.ledger.map((l) => l.amountK)).toEqual([4000, 5200, -3800]);
  });

  it('sell and wait: the target comes', () => {
    const club = newClub(sc, 0); // roll under the chance: available
    commit(club, sc, 'bid.accept');
    expect(blocker(club, sc, 'lead.sign')).toMatch(/not answered/);
    toDeadline(club);
    expect(club.firm).toBe('expired');
    expect(toNews(club)).toEqual(['leadNews']);
    expect(club.lead).toBe('available');
    expect(commit(club, sc, 'lead.sign').ok).toBe(true);
    expect(club.cashK).toBe(4600);
    expect(wageBill(club, sc)).toBe(385);
    expect(lineup(club, sc).xi[slot]).toBe(sc.lead.player.id);
  });

  it('sell and wait: the target does not come, so the academy player starts', () => {
    const club = newClub(sc, 0.99);
    commit(club, sc, 'bid.accept');
    toDeadline(club);
    toNews(club);
    expect(club.lead).toBe('gone');
    expect(commit(club, sc, 'lead.sign')).toMatchObject({ ok: false });
    expect(club.cashK).toBe(9200);
    expect(wageBill(club, sc)).toBe(333);
    const side = lineup(club, sc);
    expect(side.xi[slot]).toBe(sc.successorId);
    expect(side.notes[sc.successorId]).toMatch(/nobody was signed/);
  });

  it('refuses what the club cannot afford and changes nothing', () => {
    const club = newClub(sc, 0);
    // Cash is fine for the firm deal, but not the wages while the captain is still here.
    expect(blocker(club, sc, 'firm.sign')).toMatch(/Wages would be £433k/);
    const before = JSON.stringify(club);
    expect(commit(club, sc, 'firm.sign').ok).toBe(false);
    expect(JSON.stringify(club)).toBe(before);
    // The preferred target's fee needs the sale.
    toDeadline(club);
    toNews(club);
    expect(blocker(club, sc, 'lead.sign')).toMatch(/We have £4m and the fee is £4.6m/);
  });

  it('keeps an expired offer expired', () => {
    const club = newClub(sc, 0);
    toDeadline(club);
    const before = JSON.stringify(club);
    expect(commit(club, sc, 'bid.accept')).toMatchObject({ ok: false });
    expect(commit(club, sc, 'firm.sign')).toMatchObject({ ok: false });
    expect(JSON.stringify(club)).toBe(before);
    const reloaded = JSON.parse(before) as typeof club;
    expect(settleClock(reloaded)).toEqual([]);
    expect(blocker(reloaded, sc, 'bid.accept')).toMatch(/withdrew/);
  });

  it('a commitment is applied once', () => {
    const club = newClub(sc, 0);
    commit(club, sc, 'bid.accept');
    expect(commit(club, sc, 'bid.accept').ok).toBe(false);
    expect(club.cashK).toBe(9200);
    commit(club, sc, 'firm.sign');
    expect(commit(club, sc, 'firm.sign').ok).toBe(false);
    expect(club.roster.filter((id) => id === sc.firm.player.id)).toHaveLength(1);
  });

  it('a promise puts the academy player in the side', () => {
    const kept = newClub(sc, 0);
    commit(kept, sc, 'promise.make');
    const withCaptain = lineup(kept, sc);
    expect(withCaptain.xi[slot]).toBe(sc.captainId);
    expect(withCaptain.xi[partnerSlot]).toBe(sc.promise.playerId);

    const sold = newClub(sc, 0);
    commit(sold, sc, 'bid.accept');
    commit(sold, sc, 'firm.sign');
    commit(sold, sc, 'promise.make');
    const side = lineup(sold, sc);
    expect(side.xi[slot]).toBe(sc.firm.player.id);
    expect(side.xi[partnerSlot]).toBe(sc.promise.playerId);
    expect(new Set(side.xi).size).toBe(11);
  });

  it('calling the deadline early moves everything up', () => {
    const club = newClub(sc, 0);
    advanceClock(club, 20_000);
    commit(club, sc, 'meeting.close');
    expect(settleClock(club)).toEqual(['deadline']);
    expect(club.bid).toBe('expired');
    expect(advanceClock(club, sc.lead.newsDelaySec * 1000)).toEqual(['leadNews']);
    commit(club, sc, 'meeting.close');
    expect(settleClock(club)).toEqual(['closed']);
    expect(club.lead).toBe('expired');
  });
});
