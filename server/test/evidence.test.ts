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
    // What the staff watched is a half now, and two of them is thin.
    expect(evidence.find((c) => c.id === 'dev-kid')!.basis).toMatch(/^Thin: 2 halves watched of senior football\. One afternoon moves every number\./);
    // Short enough to be read against a five-minute clock: a sentence to say, and at most two or three lines behind it.
    const words = (t: string) => t.trim().split(/\s+/).length;
    expect(evidence.every((c) => c.lines.length <= 3)).toBe(true);
    expect(evidence.reduce((n, c) => n + words(c.headline) + words(c.lines.join(' ')), 0)).toBeLessThan(520);
    // No first sentence runs past what can be said in one breath.
    for (const c of evidence) expect(words(c.headline), c.id).toBeLessThanOrEqual(22);
    // Tuesday's live vote has a report behind it, drawn from a match already played.
    expect(evidence.find((c) => c.id === 'tac-press')!.headline).toMatch(/^They win the ball high about \d+\.\d times a half\. Play through it, or go over it\.$/);
  });

  it('puts one report in front of each department and keeps the rest behind "more"', () => {
    const lead = evidence.filter((c) => !c.more);
    expect(lead.map((c) => c.id).sort()).toEqual(['ana-prevents', 'dev-kid', 'rec-lead', 'tac-without']);
    // Exactly one each: the answer to that department's first question.
    expect(new Set(lead.map((c) => c.role)).size).toBe(4);
    // Nothing is lost: every department still has more to open, and the clips are still attached.
    for (const role of ['recruitment', 'tactics', 'development', 'analysis'] as const) expect(evidence.some((c) => c.role === role && c.more), role).toBe(true);
    expect(evidence.filter((c) => c.clipId).length).toBeGreaterThanOrEqual(2);
  });
});
