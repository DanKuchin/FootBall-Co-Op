import { describe, expect, it } from 'vitest';
import { testWorld } from './helpers';

const { sc, insights, evidence } = testWorld();

describe('what the staff know', () => {
  it('comes only from matches already played, never the upcoming fixtures', () => {
    const past = sc.archive.opponents.map((o) => o.name);
    // The clips are from a December match against an archive opponent.
    expect(past).toContain(insights.clipStatic.away.name);
    expect(insights.clipStatic.away.name).not.toBe(sc.opponent.name);
    // Each sample is exactly as large as the staff's watching plan.
    expect(insights.captainHigh.spells).toBe(4);
    expect(insights.captainDeep.spells).toBe(2);
    expect(insights.successor.spells).toBe(2);
    expect(insights.firm.spells).toBe(3);
    expect(insights.lead.spells).toBe(2);
  });

  it('leads every report with one sentence and shows opportunities with outcomes', () => {
    for (const card of evidence) {
      expect(card.headline.length, card.id).toBeGreaterThan(30);
      expect(card.headline.length, card.id).toBeLessThan(190);
      expect(card.lines.length, card.id).toBeLessThanOrEqual(4);
      expect(card.basis.length, card.id).toBeGreaterThan(10);
    }
    const text = evidence.flatMap((c) => c.lines).join(' ');
    expect(text).toMatch(/won \d+ of \d+ contested headers?/);
    expect(text).not.toMatch(/(wins?|won|lost|loses?) \d+%/); // counts, not bare percentages
    // Nobody claims to know how a target would do in our back four.
    expect(evidence.find((c) => c.id === 'rec-firm')!.lines.join(' ')).toMatch(/never seen him in our back four/);
  });

  it('says so when the evidence is thin', () => {
    expect(evidence.find((c) => c.id === 'dev-kid')!.basis).toMatch(/^Thin: 2 watched/);
    expect(evidence.find((c) => c.id === 'tac-press')!.lines.join(' ')).toMatch(/barely defended deep \(2 spells\)/);
    // Tuesday's live vote has a report behind it, drawn from a match already played.
    expect(evidence.find((c) => c.id === 'tac-press')!.headline).toMatch(/won it in that side's half about \d+\.\d times a spell/);
  });
});
