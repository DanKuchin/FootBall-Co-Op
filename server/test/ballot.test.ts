import { describe, expect, it } from 'vitest';
import { BALLOT_DURATION_MS, passThreshold } from '@fc/shared';
import { castVote, expireBallot, openBallot, tally } from '../src/ballot';

const open = (eligible: string[]) =>
  openBallot({ id: 'b1', actionId: 'line.drop', label: 'Drop defensive line', terms: 'Defend deeper.', proposerId: eligible[0]!, eligible, nowMs: 1000, clockSec: 3600 });

describe('ballot rules', () => {
  it('uses thresholds 2 of 2, 2 of 3, 3 of 4', () => {
    expect([2, 3, 4].map(passThreshold)).toEqual([2, 2, 3]);
  });

  it("counts the proposer's vote as one yes and shows the exact action", () => {
    const b = open(['a', 'b']);
    expect(tally(b)).toEqual({ yes: 1, no: 0 });
    expect(b.label).toBe('Drop defensive line');
    expect(b.status).toBe('open');
  });

  it('passes 2 of 2 on the second distinct yes', () => {
    const b = open(['a', 'b']);
    expect(castVote(b, 'b', 'yes')).toBe('recorded');
    expect(b.status).toBe('passed');
  });

  it('ignores a repeated vote and never counts it twice', () => {
    const b = open(['a', 'b', 'c', 'd']);
    expect(castVote(b, 'a', 'yes')).toBe('duplicate');
    expect(castVote(b, 'b', 'yes')).toBe('recorded');
    expect(castVote(b, 'b', 'yes')).toBe('duplicate');
    expect(tally(b)).toEqual({ yes: 2, no: 0 });
    expect(b.status).toBe('open');
  });

  it('keeps votes final', () => {
    const b = open(['a', 'b', 'c']);
    castVote(b, 'b', 'no');
    expect(castVote(b, 'b', 'yes')).toBe('already_voted');
    expect(tally(b)).toEqual({ yes: 1, no: 1 });
  });

  it('fails a 2-2 split in a four-person room', () => {
    const b = open(['a', 'b', 'c', 'd']);
    castVote(b, 'b', 'yes');
    castVote(b, 'c', 'no');
    expect(b.status).toBe('open');
    castVote(b, 'd', 'no');
    expect(b.status).toBe('failed');
    expect(b.reason).toBe('cannot-pass');
  });

  it('needs 3 of 4 and 2 of 3', () => {
    const four = open(['a', 'b', 'c', 'd']);
    castVote(four, 'b', 'yes');
    expect(four.status).toBe('open');
    castVote(four, 'c', 'yes');
    expect(four.status).toBe('passed');
    const three = open(['a', 'b', 'c']);
    castVote(three, 'b', 'no');
    expect(three.status).toBe('open');
    castVote(three, 'c', 'yes');
    expect(three.status).toBe('passed');
  });

  it('rejects voters who were not eligible when the ballot opened', () => {
    const b = open(['a', 'b']);
    expect(castVote(b, 'z', 'yes')).toBe('not_eligible');
    expect(b.status).toBe('open');
  });

  it('expires as a failure and then refuses votes', () => {
    const b = open(['a', 'b', 'c']);
    expect(expireBallot(b, 1000 + BALLOT_DURATION_MS - 1)).toBe(false);
    expect(expireBallot(b, 1000 + BALLOT_DURATION_MS)).toBe(true);
    expect(b.status).toBe('failed');
    expect(b.reason).toBe('expired');
    expect(castVote(b, 'b', 'yes')).toBe('closed');
  });
});
