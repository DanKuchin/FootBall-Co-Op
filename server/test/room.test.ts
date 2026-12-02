import { describe, expect, it } from 'vitest';
import { MEETING_BALLOT_DURATION_MS, ROLE_IDS } from '@fc/shared';
import { replayFrames } from '@fc/sim';
import { Room } from '../src/room';
import { code, setup, testWorld } from './helpers';

const sc = testWorld().sc;
const slot = sc.xi.indexOf(sc.captainId);
const restart = (room: Room, now: number) => Room.fromSave(JSON.parse(JSON.stringify(room.toSave())), testWorld(), now);
/** Everyone lodges "not sure" so that Thursday's voting can begin. */
const lodge = (room: Room, members: Array<{ id: string }>, now: number) => {
  for (const m of members) room.handle(m.id, { type: 'prefer', a: null, b: null, training: null }, now);
};

describe('seats and desks', () => {
  it('gives every department one holder, and a latecomer something to run', () => {
    const { room, members, clock } = setup(['Ana', 'Ben', 'Cy']);
    room.handle(members[1]!.id, { type: 'claim_role', role: 'analysis' }, clock.now);
    expect(code(() => room.handle(members[2]!.id, { type: 'claim_role', role: 'analysis' }, clock.now))).toBe('not_allowed');
    room.handle(members[0]!.id, { type: 'open_meeting' }, clock.now);
    const held = room.members.flatMap((m) => m.roles).sort();
    expect(held).toEqual([...ROLE_IDS].sort());
    expect(room.members.every((m) => m.roles.length >= 1)).toBe(true);
    expect(room.members[1]!.roles).toContain('analysis');

    const late = room.addMember('Di');
    expect(late.roles).toHaveLength(1);
    expect(room.members.flatMap((m) => m.roles).sort()).toEqual([...ROLE_IDS].sort());
    expect(room.members.every((m) => m.roles.length === 1)).toBe(true);
  });

  it('shows each member only their own reports until someone shares one', () => {
    const { room, members, clock } = setup(['Ana', 'Ben']);
    room.handle(members[0]!.id, { type: 'claim_role', role: 'recruitment' }, clock.now);
    room.handle(members[0]!.id, { type: 'claim_role', role: 'development' }, clock.now);
    expect(room.view(clock.now, members[0]!.id).desk).toEqual([]); // nothing before the meeting
    room.handle(members[0]!.id, { type: 'open_meeting' }, clock.now);
    const ana = room.view(clock.now, members[0]!.id);
    const ben = room.view(clock.now, members[1]!.id);
    expect(new Set(ana.desk.map((c) => c.role))).toEqual(new Set(['recruitment', 'development']));
    expect(new Set(ben.desk.map((c) => c.role))).toEqual(new Set(['tactics', 'analysis']));
    expect(ben.table).toEqual([]);
    // Everyone sees the headline terms of the deals.
    expect(ben.deals.map((d) => d.status)).toEqual(['open', 'open', 'unknown']);

    expect(code(() => room.handle(members[1]!.id, { type: 'share', evidenceId: 'rec-lead' }, clock.now))).toBe('not_allowed');
    room.handle(members[0]!.id, { type: 'share', evidenceId: 'rec-lead' }, clock.now);
    room.handle(members[0]!.id, { type: 'share', evidenceId: 'rec-lead' }, clock.now);
    const table = room.view(clock.now, members[1]!.id).table;
    expect(table).toHaveLength(1);
    expect(table[0]).toMatchObject({ sharedById: members[0]!.id, card: { id: 'rec-lead' } });
  });

  it('lets the analyst put a real clip on the TV for everyone', () => {
    const { room, members, clock, go } = setup(['Ana', 'Ben']);
    room.handle(members[1]!.id, { type: 'claim_role', role: 'analysis' }, clock.now);
    room.handle(members[0]!.id, { type: 'open_meeting' }, clock.now);
    const frames: number[] = [];
    const statics: string[] = [];
    room.setListener({ roomChanged() {}, ping() {}, callout() {}, dirty() {}, frame: (f) => frames.push(f.tick), matchChanged: (m) => statics.push(m.home.players[slot]!.name) });
    // Clips are played from the TV, by someone standing at it.
    expect(code(() => room.handle(members[1]!.id, { type: 'play_clip', clipId: 'header' }, clock.now))).toBe('not_allowed');
    go(members[0]!, 'tv');
    go(members[1]!, 'tv');
    expect(code(() => room.handle(members[0]!.id, { type: 'play_clip', clipId: 'header' }, clock.now))).toBe('not_allowed');
    room.handle(members[1]!.id, { type: 'play_clip', clipId: 'header' }, clock.now);
    expect(room.view(clock.now, members[0]!.id).tv).toMatchObject({ byId: members[1]!.id });
    clock.run(14_000);
    expect(room.view(clock.now, members[0]!.id).tv).toBeNull();
    expect(frames.length).toBeGreaterThan(80);
    expect(frames).toEqual([...frames].sort((a, b) => a - b));
    expect(statics).toHaveLength(2); // switched to the clip's eleven, then back
  });
});

describe('the captain decision', () => {
  it('records who proposed and who approved, and applies the sale once', () => {
    const { room, members, clock, pass } = setup(['Ana', 'Ben']);
    room.handle(members[0]!.id, { type: 'open_meeting' }, clock.now);
    clock.run(2000);
    const ballotId = pass('bid.accept');
    expect(room.club).toMatchObject({ bid: 'accepted', cashK: 9200 });
    const after = JSON.stringify(room.club);
    // A retried vote and a second proposal change nothing.
    room.handle(members[1]!.id, { type: 'vote', ballotId, choice: 'yes' }, clock.now);
    expect(code(() => room.handle(members[0]!.id, { type: 'propose', actionId: 'bid.accept' }, clock.now))).toBe('not_allowed');
    expect(JSON.stringify(room.club)).toBe(after);
    const view = room.view(clock.now, members[0]!.id);
    expect(view.decisions).toEqual([
      expect.objectContaining({ label: 'Sell Hallam to Harbour City', passed: true, voided: false, proposer: 'Ana', yes: 2, no: 0 }),
    ]);
    expect(view.finance.cashK).toBe(9200);
    expect(view.lineup[2]).toMatchObject({ name: 'Reyes', note: expect.stringMatching(/nobody was signed/) });
    expect(view.lineup.some((s) => s.captain)).toBe(false); // the armband is now in midfield
  });

  it('shows the exact terms and refuses a proposal the club cannot afford', () => {
    const { room, members, clock } = setup(['Ana', 'Ben']);
    room.handle(members[0]!.id, { type: 'open_meeting' }, clock.now);
    const view = room.view(clock.now, members[0]!.id);
    const firm = view.proposals.find((p) => p.actionId === 'firm.sign')!;
    expect(firm).toMatchObject({ available: false, reason: expect.stringMatching(/Wages would be £433k/) });
    expect(firm.terms).toMatch(/^£3\.8m, £38k a week\. .*Funds £200k; wages £433k of £420k\.$/);
    expect(code(() => room.handle(members[0]!.id, { type: 'propose', actionId: 'firm.sign' }, clock.now))).toBe('not_allowed');
    expect(code(() => room.handle(members[0]!.id, { type: 'propose', actionId: 'lead.sign' }, clock.now))).toBe('not_allowed');
    expect(code(() => room.handle(members[0]!.id, { type: 'propose', actionId: 'line.drop' }, clock.now))).toBe('not_allowed');
    expect(code(() => room.handle(members[0]!.id, { type: 'propose', actionId: 'constructor' as never }, clock.now))).toBe('bad_request');
  });

  it('rejects an acceptance when the bid expires during the vote', () => {
    const { room, members, clock } = setup(['Ana', 'Ben', 'Cy']);
    room.handle(members[0]!.id, { type: 'open_meeting' }, clock.now);
    clock.run(sc.bid.deadlineSec * 1000 - 5000);
    room.handle(members[0]!.id, { type: 'propose', actionId: 'bid.accept' }, clock.now);
    const ballotId = room.ballot!.id;
    clock.run(6000); // the deadline passes while the board is looking at the ballot
    expect(room.phase).toBe('aftermath');
    expect(room.ballot).toBeNull();
    expect(room.lastBallot).toMatchObject({ status: 'failed', reason: 'expired' });
    expect(code(() => room.handle(members[1]!.id, { type: 'vote', ballotId, choice: 'yes' }, clock.now))).toBe('not_allowed');
    expect(room.club).toMatchObject({ bid: 'expired', cashK: 4000 });
    expect(room.club.roster).toContain(sc.captainId);
  });

  it('keeps the plan on a split vote and when a vote runs out of time', () => {
    const { room, members, clock } = setup(['Ana', 'Ben', 'Cy', 'Di']);
    const ids = members.map((m) => m.id);
    room.handle(ids[0]!, { type: 'open_meeting' }, clock.now);
    room.handle(ids[0]!, { type: 'propose', actionId: 'bid.accept' }, clock.now);
    let ballotId = room.ballot!.id;
    room.handle(ids[1]!, { type: 'vote', ballotId, choice: 'yes' }, clock.now);
    room.handle(ids[2]!, { type: 'vote', ballotId, choice: 'no' }, clock.now);
    room.handle(ids[3]!, { type: 'vote', ballotId, choice: 'no' }, clock.now);
    expect(room.lastBallot).toMatchObject({ status: 'failed', reason: 'cannot-pass' });
    expect(room.club.bid).toBe('open');

    room.handle(ids[1]!, { type: 'propose', actionId: 'bid.accept' }, clock.now);
    ballotId = room.ballot!.id;
    clock.run(MEETING_BALLOT_DURATION_MS + 100);
    expect(room.lastBallot).toMatchObject({ id: ballotId, status: 'failed', reason: 'expired' });
    expect(room.club.bid).toBe('open');
    expect(room.view(clock.now, ids[0]!).decisions.map((d) => d.passed)).toEqual([false, false]);
  });

  it('stops the meeting clock while nobody is in the room', () => {
    const { room, members, clock } = setup(['Ana', 'Ben']);
    room.handle(members[0]!.id, { type: 'open_meeting' }, clock.now);
    clock.run(10_000);
    for (const m of members) room.setConnected(m.id, false, clock.now);
    clock.run(sc.bid.deadlineSec * 1000 * 2);
    expect(room.club.bid).toBe('open');
    room.setConnected(members[0]!.id, true, clock.now);
    clock.run(1000);
    expect(Math.round(room.club.meetingMs / 1000)).toBe(11);
  });
});

describe('from the decision to the match and back', () => {
  /** Play one branch through to the review. */
  function play(branch: 'keep' | 'firm' | 'wait', roll = 0) {
    const s = setup(['Ana', 'Ben'], roll);
    const { room, members, clock, pass } = s;
    room.handle(members[0]!.id, { type: 'open_meeting' }, clock.now);
    if (branch !== 'keep') pass('bid.accept');
    if (branch === 'firm') pass('firm.sign');
    pass('meeting.close'); // call the deadline
    expect(room.phase).toBe('aftermath');
    clock.run(sc.lead.newsDelaySec * 1000 + 200);
    if (branch === 'wait' && room.club.lead === 'available') pass('lead.sign');
    return s;
  }

  it.each([
    ['keep', 0, 'Hallam', 4000, 395, 'hallam'],
    ['firm', 0, 'Maddox', 5400, 371, 'marlow'],
    ['wait', 0, 'Varga', 4600, 385, 'marlow'],
    ['wait', 0.99, 'Reyes', 9200, 333, 'marlow'],
  ] as const)('%s (roll %s): the right eleven, money and wages, before and after a restart', (branch, roll, starter, cash, wages, captain) => {
    const { room, members, clock, pass } = play(branch, roll);
    pass('meeting.close'); // end the meeting
    expect(room.phase).toBe('matchday');
    const check = (r: Room) => {
      const view = r.view(clock.now, members[0]!.id);
      expect(view.phase).toBe('matchday');
      expect(view.lineup[2]!.name).toBe(starter);
      expect(view.finance).toMatchObject({ cashK: cash, wageBillK: wages });
      expect(r.currentXi().captainId).toBe(captain);
      expect(r.def.home.players[slot]!.name).toBe(starter);
      expect(r.def.home.players.filter((p) => p.captain)).toHaveLength(1);
      expect(view.deals.find((d) => d.id === 'bid')!.status).toBe(branch === 'keep' ? 'gone' : 'done');
      expect(code(() => r.handle(members[0]!.id, { type: 'propose', actionId: 'bid.accept' }, clock.now))).toBe('not_allowed');
    };
    check(room);
    const back = restart(room, clock.now);
    for (const m of back.members) back.setConnected(m.id, true, clock.now);
    check(back);
    expect(back.authenticate(members[1]!.id, members[1]!.token).name).toBe('Ben');
    expect(back.view(clock.now, members[0]!.id).decisions).toEqual(room.view(clock.now, members[0]!.id).decisions);
  });

  it('plays the passage with the chosen eleven, takes a tactical vote, and can be played back exactly', () => {
    const { room, members, clock, pass } = play('firm');
    pass('meeting.close');
    expect(room.view(clock.now, members[0]!.id).lineup.map((s) => s.name)).toEqual(['Pryce', 'Adeyemi', 'Maddox', 'Brennan', 'Soto']);
    expect(code(() => room.handle(members[0]!.id, { type: 'propose', actionId: 'build.long' }, clock.now))).toBe('not_allowed'); // not before kick-off
    room.handle(members[0]!.id, { type: 'kick_off' }, clock.now);
    clock.run(3000);
    // Tuesday's live decision is how to get out against a pressing side. The shape is Saturday's question.
    let plan = room.view(clock.now, members[0]!.id);
    expect(plan.instruction).toMatchObject({ title: 'Getting out from the back', buildup: 'short', decidedBy: null });
    expect(plan.instruction.options.map((o) => [o.label, o.active])).toEqual([['Play through the press', true], ['Go over the press', false]]);
    expect(plan.instruction.options.every((o) => o.terms.length > 40)).toBe(true);
    expect(plan.proposals.map((p) => p.label)).toEqual(['Go over the press']);
    expect(code(() => room.handle(members[0]!.id, { type: 'propose', actionId: 'line.drop' }, clock.now))).toBe('not_allowed');
    const tick = room.match.tick;
    const ballotId = pass('build.long');
    expect(room.match.teamBuildup.home).toBe('long');
    expect(room.match.teamLine.home).toBe('high');
    expect(room.match.appliedInstructionIds).toEqual([ballotId]);
    plan = room.view(clock.now, members[0]!.id);
    expect(plan.instruction.options.map((o) => o.active)).toEqual([false, true]);
    expect(plan.proposals.map((p) => p.label)).toEqual(['Play through the press']);

    // Restart in the middle of the match: same clock, same instruction, same score.
    clock.run(5000);
    const mid = restart(room, clock.now);
    expect(mid.match).toEqual(room.match);
    expect(mid.view(clock.now, members[0]!.id).instruction).toMatchObject({ buildup: 'long', lineHeight: 'high', decidedBy: { proposerName: 'Ana' } });

    clock.run(sc.passage.durationSec * 1000);
    expect(room.phase).toBe('review');
    // A clip is the match plus a time range: playing it back from the start lands on the same final positions.
    const end = room.frame();
    const again = replayFrames(room.def, [{ tick, instruction: { id: ballotId, type: 'buildup', team: 'home', value: 'long' } }], end.tick, end.tick, end.run);
    expect(again).toHaveLength(1);
    expect({ ...again[0], phase: end.phase }).toEqual(end);

    // The same passage can be set up again with the same eleven; the club's decisions stand.
    room.handle(members[0]!.id, { type: 'restart_passage' }, clock.now);
    expect(room.phase).toBe('matchday');
    expect(room.match.tick).toBe(0);
    expect(room.def.home.players[slot]!.name).toBe('Maddox');
    expect(room.club.cashK).toBe(5400);
  });

  it('plays the second half in a few minutes: quick through quiet spells, normal speed when it matters', () => {
    const { room, members, clock, pass } = play('keep');
    pass('meeting.close');
    room.handle(members[0]!.id, { type: 'kick_off' }, clock.now);
    const speeds: number[] = [];
    const clocks: number[] = [];
    room.setListener({ roomChanged() {}, ping() {}, callout() {}, dirty() {}, matchChanged() {}, frame: (f) => (speeds.push(f.speed), clocks.push(f.clockSec)) });
    // Half-time: the second half starts from the centre spot.
    expect(room.frame().clockSec).toBe(45 * 60);
    expect(room.match.restart).toMatchObject({ kind: 'kickoff', team: 'away' });
    // The opening seconds are shown as they are.
    clock.run(3000);
    expect(new Set(speeds)).toEqual(new Set([1]));
    // While a vote is open nothing is skipped: people are deciding.
    clock.run(20_000);
    room.handle(members[0]!.id, { type: 'propose', actionId: 'build.long' }, clock.now);
    speeds.length = 0;
    clock.run(8000);
    expect(new Set(speeds)).toEqual(new Set([1]));
    room.handle(members[1]!.id, { type: 'vote', ballotId: room.ballot!.id, choice: 'no' }, clock.now);
    // Then it runs to the final whistle in well under the ten minutes of football it contains.
    speeds.length = 0;
    let waited = 0;
    while (room.phase === 'matchday' && waited < sc.passage.durationSec * 1000) {
      clock.run(1000);
      waited += 1000;
    }
    expect(room.phase).toBe('review');
    expect(waited).toBeLessThan(sc.passage.durationSec * 1000 * 0.6);
    expect(speeds.some((v) => v > 1)).toBe(true);
    expect(speeds.some((v) => v === 1)).toBe(true);
    expect(clocks.at(-1)).toBe(90 * 60);
    expect(clocks).toEqual([...clocks].sort((a, b) => a - b));
    expect(room.logText().some((l) => /Full time: MIL \d–\d CAS\./.test(l))).toBe(true);
    expect(room.view(clock.now, members[0]!.id).review!.headline).toMatch(/^Millfield \d–\d Castleton Athletic$/);
  });

  it('lapses an open vote when the server restarts', () => {
    const { room, members, clock } = setup(['Ana', 'Ben']);
    room.handle(members[0]!.id, { type: 'open_meeting' }, clock.now);
    room.handle(members[0]!.id, { type: 'propose', actionId: 'bid.accept' }, clock.now);
    const back = restart(room, clock.now);
    expect(back.ballot).toBeNull();
    expect(back.club.bid).toBe('open');
    expect(back.logText().at(-1)).toMatch(/has lapsed/);
  });
});

describe('the week: review, club day and the second match', () => {
  const kid = sc.promise.playerId;

  /** Through the meeting and the first match, to its review. */
  function toFirstReview(branch: 'keep' | 'firm' | 'wait', opts: { promise?: boolean; roll?: number } = {}) {
    const s = setup(['Ana', 'Ben'], opts.roll ?? 0);
    const { room, members, clock, pass } = s;
    room.handle(members[0]!.id, { type: 'open_meeting' }, clock.now);
    if (branch !== 'keep') pass('bid.accept');
    if (branch === 'firm') pass('firm.sign');
    if (opts.promise) pass('promise.make');
    pass('meeting.close');
    clock.run(sc.lead.newsDelaySec * 1000 + 200);
    if (branch === 'wait' && room.club.lead === 'available') pass('lead.sign');
    pass('meeting.close');
    room.handle(members[0]!.id, { type: 'kick_off' }, clock.now);
    clock.run(sc.passage.durationSec * 1000 + 200);
    expect(room.phase).toBe('review');
    return s;
  }

  function toSecondReview(s: ReturnType<typeof setup>) {
    s.pass('day.close');
    s.clock.run(200);
    expect(s.room.phase).toBe('matchday');
    s.room.handle(s.members[0]!.id, { type: 'kick_off' }, s.clock.now);
    s.clock.run(sc.fixtureTwo.passage.durationSec * 1000 + 200);
    expect(s.room.phase).toBe('review');
  }

  it('keeps what the board caused apart from what then happened, and offers the moments as clips', () => {
    const { room, members, clock } = toFirstReview('firm');
    const review = room.view(clock.now, members[0]!.id).review!;
    expect(review.decided).toEqual(['Sold Hallam (2–0, Ana).', 'Signed Maddox (2–0, Ana).']);
    // First how each goal came about, as the football went, one line a goal. Nothing says what Hallam would have done.
    const goals = review.happened.filter((l) => /^\d\d:\d\d \w+ \((MIL|CAS)\) · /.test(l));
    expect(goals.length).toBe(Number(review.headline.match(/(\d)–(\d)/)![1]) + Number(review.headline.match(/(\d)–(\d)/)![2]) - 2); // it started 1–1
    // Each says how it came (or the caption of the ball lost that led to it), and what we were doing at the time.
    for (const g of goals) {
      expect(g).toMatch(/ · (from a corner|from a free kick|penalty|ball in behind|won the ball high|won the ball in our half|header from a cross|from distance|open play|[^·]+ in our half|[^·]+ got in behind on \w+'s side|[^·]+ lost a header to \w+)( · |$)/);
      expect(g).toMatch(/ · we were (playing short|going long)$/);
    }
    // Then the thing Tuesday's vote could change, as counts.
    expect(review.happened.at(-1)).toMatch(/^Ball lost in our half: \d+ \(playing short throughout\)\. Their shots straight from it: \d+\.$/);
    // The centre-backs are a table of counts: the man who played instead of Hallam, and his partner.
    expect(review.backs.map((b) => b.name)).toEqual(['Maddox', 'Brennan']);
    for (const b of review.backs) expect(b).toMatchObject({ headers: expect.stringMatching(/^\d+ of \d+$/), behind: expect.stringMatching(/^\d+ of \d+$/), duels: expect.stringMatching(/^\d+ \/ \d+$/) });
    expect(review.happened.join(' ')).not.toMatch(/Hallam|usually|because|cost/i);
    // The referee's part of the match is in the numbers.
    expect(review.numbers.map((n) => n.label)).toEqual(expect.arrayContaining(['Shots', 'Corners', 'Fouls (yellow cards)', 'Offsides']));
    expect(review.next).toBe('clubday');
    expect(review.incidents.length).toBeGreaterThan(0);

    // Anyone can put a moment on the TV; it is this match played back around that tick.
    const frames: number[] = [];
    const captions: Array<{ text: string; run: number; tick: number }> = [];
    let clipRun = 0;
    room.setListener({
      roomChanged() {},
      ping() {},
      callout: (c) => c.kind === 'duel' && captions.push({ text: c.text!, run: c.run, tick: c.tick }),
      dirty() {},
      matchChanged() {},
      frame: (f) => {
        frames.push(f.tick);
        clipRun = f.run;
      },
    });
    // A moment that was captioned on the pitch when it happened (a duel, not a goal).
    const moment = review.incidents.find((i) => /header|got in behind|in our half|took the ball/.test(i.text)) ?? review.incidents[0]!;
    room.handle(members[1]!.id, { type: 'play_clip', clipId: moment.clipId }, clock.now);
    expect(room.view(clock.now, members[0]!.id).tv!.title).toContain(moment.text);
    clock.run(17_000);
    expect(frames.length).toBeGreaterThan(60);
    // The replay says what the live match said, at the same moments, so the duel can be found again.
    expect(captions.length).toBeGreaterThan(0);
    expect(captions.every((c) => c.run === clipRun && c.tick >= frames[0]! && c.tick <= frames.at(-1)!)).toBe(true);
    expect(code(() => room.handle(members[1]!.id, { type: 'play_clip', clipId: 'incident:2:0' }, clock.now))).toBe('bad_request');
  });

  it.each([
    ['keep', 0, 'Hallam', 4000],
    ['firm', 0, 'Maddox', 5400],
    ['wait', 0, 'Varga', 4600],
    ['wait', 0.99, 'Reyes', 9200],
  ] as const)('%s (roll %s) opens a coherent next day, before and after a restart', (branch, roll, starter, cash) => {
    const { room, members, clock } = toFirstReview(branch, { roll });
    room.handle(members[0]!.id, { type: 'next_day' }, clock.now);
    lodge(room, members, clock.now);
    const check = (r: Room) => {
      const ana = r.view(clock.now, members[0]!.id);
      const ben = r.view(clock.now, members[1]!.id);
      expect(ana.phase).toBe('clubday');
      expect(ana.opponentName).toBe('Northgate');
      expect(ana.lineup[2]!.name).toBe(starter); // the eleven carries forward
      expect(ana.finance.cashK).toBe(cash);
      expect(ana.clockSecondsLeft).toBeGreaterThan(200);
      // One short item per department, split across the two desks.
      expect([...ana.desk, ...ben.desk].map((c) => c.id).sort()).toEqual(['day-ana', 'day-dev', 'day-rec', 'day-tac']);
      expect(ana.desk.every((c) => c.headline.length > 20)).toBe(true);
      expect(ana.physio.join(' ')).toMatch(branch === 'keep' ? /Hallam \(34\): \d+% off his pace\./ : /Reyes: (fresh|\d+% off his pace|fine)\./);
      expect(ana.proposals.map((p) => p.actionId)).toEqual(expect.arrayContaining(['train:recovery', 'train:restDefence', 'train:buildup']));
      // Handing in the team sheet is a ready check, not a vote.
      expect(ana.proposals.some((p) => p.actionId === 'day.close')).toBe(false);
      expect(ana.gate).toMatchObject({ label: 'Hand in the team sheet' });
      expect(ana.proposals.filter((p) => p.actionId.startsWith('select:')).length).toBe(starter === 'Reyes' ? 0 : 2);
      expect(ana.promises).toEqual([]);
    };
    check(room);
    const back = restart(room, clock.now);
    for (const m of back.members) back.setConnected(m.id, true, clock.now);
    check(back);
  });

  it('lets the board change one place and one training focus, and Saturday is played that way', () => {
    const s = toFirstReview('keep');
    const { room, members, clock, pass } = s;
    room.handle(members[0]!.id, { type: 'next_day' }, clock.now);
    lodge(room, members, clock.now);
    const tired = room.view(clock.now, members[0]!.id).physio.find((l) => l.startsWith('Hallam'))!;
    expect(tired).toMatch(/^Hallam \(34\): [4-9]% off his pace/);

    pass(`select:${kid}:${sc.partnerId}`);
    pass('train:restDefence');
    let view = room.view(clock.now, members[0]!.id);
    expect(view.lineup.map((x) => x.name)).toEqual(['Pryce', 'Adeyemi', 'Hallam', 'Reyes', 'Soto']);
    expect(view.lineup[3]!.note).toMatch(/Picked ahead of Brennan by a 2–0 vote, proposed by Ana/);
    expect(view.bench.map((b) => b.name)).toEqual(['Brennan']);
    expect(view.training).toBe('Train rest defence');
    expect(code(() => room.handle(members[0]!.id, { type: 'propose', actionId: 'train:restDefence' }, clock.now))).toBe('not_allowed');
    expect(code(() => room.handle(members[0]!.id, { type: 'propose', actionId: `select:${kid}:${sc.partnerId}` }, clock.now))).toBe('not_allowed'); // he is already in
    expect(code(() => room.handle(members[0]!.id, { type: 'propose', actionId: 'select:pryce:hallam' }, clock.now))).toBe('bad_request');

    // A restart in the middle of the club day keeps the changed eleven and the clock.
    const mid = restart(room, clock.now);
    expect(mid.view(clock.now, members[0]!.id).lineup).toEqual(view.lineup);
    expect(mid.view(clock.now, members[0]!.id).training).toBe('Train rest defence');

    toSecondReview(s);
    expect(room.fixture).toBe(2);
    expect(room.def.away.name).toBe('Northgate');
    expect(room.def.away.counter).toBe(true);
    expect(room.def.home.restDefence).toBe(true);
    expect(room.def.home.players[3]!.name).toBe('Reyes');
    expect(room.def.home.players[slot]!.pace).toBeLessThan(6.1); // Hallam is carrying Tuesday
    view = room.view(clock.now, members[0]!.id);
    expect(view.review!.decided).toEqual(['Start Reyes instead of Brennan (2–0, Ana).', 'Train rest defence (2–0, Ana).']);
    expect(view.review!.next).toBe('monday');
    expect(view.review!.backs.map((b) => b.name)).toEqual(['Hallam', 'Reyes']);

    // After a restart the save remembers both matches and what was decided.
    const after = restart(room, clock.now);
    expect(after.view(clock.now, members[0]!.id).review).toEqual(view.review);
    expect(after.view(clock.now, members[0]!.id).decisions.map((d) => d.label)).toEqual(view.decisions.map((d) => d.label));
  });

  it('a recovery week gives tired legs most of their pace back', () => {
    const paceWith = (training?: 'train:recovery') => {
      const s = toFirstReview('keep');
      s.room.handle(s.members[0]!.id, { type: 'next_day' }, s.clock.now);
      lodge(s.room, s.members, s.clock.now);
      if (training) s.pass(training);
      s.pass('day.close');
      s.clock.run(200);
      return s.room.def.home.players[slot]!.pace;
    };
    const tired = paceWith();
    const rested = paceWith('train:recovery');
    expect(tired).toBeLessThan(5.9);
    expect(rested).toBeGreaterThan(tired + 0.15);
    expect(rested).toBeLessThanOrEqual(6.1);
  });

  it('shows the exact terms of a promise before the vote, and records it as kept', () => {
    const s = toFirstReview('keep', { promise: true });
    const { room, members, clock, pass } = s;
    expect(room.view(clock.now, members[0]!.id).review!.decided.at(-1)).toBe('Promised Reyes Saturday (2–0, Ana).');
    room.handle(members[0]!.id, { type: 'next_day' }, clock.now);
    lodge(room, members, clock.now);
    const view = room.view(clock.now, members[0]!.id);
    expect(view.promises).toEqual([
      { terms: 'Reyes was promised a start against Northgate.', status: 'due', detail: 'Voted 2–0, proposed by Ana.' },
    ]);
    const proposal = (id: string) => view.proposals.find((p) => p.actionId === id)!;
    // The ready check says, before anyone presses, what handing this sheet in does to the promise.
    expect(view.gate!.note).toBe('This eleven plays Northgate. Reyes is NOT in it: this breaks the promise.');
    expect(proposal(`select:${kid}:${sc.partnerId}`).terms).toMatch(/^Reyes starts; Brennan is on the bench\. .*This keeps the promise to Reyes\.$/);
    expect(proposal(`select:${kid}:${sc.captainId}`).terms).toMatch(/Marlow is captain\. This keeps the promise to Reyes\.$/);
    expect(proposal(`select:${sc.partnerId}:${kid}`)).toBeUndefined(); // he is not in the side to be taken out of it

    pass(`select:${kid}:${sc.captainId}`); // the captain makes way
    expect(room.currentXi().captainId).toBe(sc.viceCaptainId);
    toSecondReview(s);
    const after = room.view(clock.now, members[0]!.id);
    expect(after.promises[0]).toMatchObject({ status: 'kept', detail: expect.stringMatching(/thanked the board/) });
    expect(after.review!.decided).toContain('Promise to Reyes: kept.');
    expect(room.view(clock.now, members[0]!.id).gate).toBeNull();
    expect(room.logText().join(' ')).toMatch(/Promise kept/);
  });

  it('records a broken promise with a proportionate response, and remembers it after a restart', () => {
    const s = toFirstReview('firm', { promise: true });
    const { room, members, clock } = s;
    room.handle(members[0]!.id, { type: 'next_day' }, clock.now);
    lodge(room, members, clock.now);
    toSecondReview(s); // the team sheet goes in without him
    const check = (r: Room) => {
      const v = r.view(clock.now, members[0]!.id);
      expect(v.promises[0]).toMatchObject({ status: 'broken', detail: expect.stringMatching(/left out after being promised this match/) });
      expect(v.review!.decided).toContain('Promise to Reyes: broken.');
      expect(r.club.promise).toBe('broken');
      expect(r.club.roster).toContain(kid); // he is disappointed, not gone
    };
    check(room);
    check(restart(room, clock.now));
  });

  it('hands in the eleven as it stands when the club day runs out of time', () => {
    const { room, members, clock } = toFirstReview('keep');
    room.handle(members[0]!.id, { type: 'next_day' }, clock.now);
    lodge(room, members, clock.now);
    room.handle(members[0]!.id, { type: 'propose', actionId: 'train:buildup' }, clock.now);
    clock.run(sc.fixtureTwo.daySec * 1000 + 200);
    expect(room.phase).toBe('matchday');
    expect(room.fixture).toBe(2);
    expect(room.ballot).toBeNull();
    expect(room.club.training).toBeNull(); // the vote was still open when the sheet went in
    expect(room.def.home.players.map((p) => p.name).slice(0, 5)).toEqual(['Pryce', 'Adeyemi', 'Hallam', 'Brennan', 'Soto']);
  });
});

describe('private views before Thursday\'s discussion', () => {
  function toThursday(promise = true) {
    const s = setup(['Ana', 'Ben'], 0);
    const { room, members, clock, pass } = s;
    room.handle(members[0]!.id, { type: 'open_meeting' }, clock.now);
    if (promise) pass('promise.make');
    pass('meeting.close');
    clock.run(sc.lead.newsDelaySec * 1000 + 200);
    pass('meeting.close');
    room.handle(members[0]!.id, { type: 'kick_off' }, clock.now);
    clock.run(sc.passage.durationSec * 1000 + 200);
    room.handle(members[0]!.id, { type: 'next_day' }, clock.now);
    return s;
  }
  const kid = sc.promise.playerId;

  it('keeps each view private and holds the voting until everyone has lodged one', () => {
    const { room, members, clock } = toThursday();
    const [ana, ben] = members as [typeof members[0], typeof members[0]];
    let view = room.view(clock.now, ana!.id);
    expect(view.preferences).toMatchObject({ mine: null, lodgedIds: [], waitingFor: ['Ana', 'Ben'] });
    expect(view.preferences!.pairs.map((p) => p.label)).toEqual(['Hallam + Brennan', 'Hallam + Reyes', 'Brennan + Reyes']);
    expect(view.proposals.every((p) => !p.available && p.reason === 'Own views first (Ana, Ben): 60s at most.')).toBe(true);
    expect(code(() => room.handle(ana!.id, { type: 'propose', actionId: 'train:recovery' }, clock.now))).toBe('not_allowed');
    expect(code(() => room.handle(ana!.id, { type: 'share', evidenceId: view.desk[0]!.id }, clock.now))).toBe('not_allowed');

    room.handle(ana!.id, { type: 'prefer', a: sc.captainId, b: kid, training: 'restDefence' }, clock.now);
    expect(code(() => room.handle(ben!.id, { type: 'prefer', a: 'pryce', b: kid, training: null }, clock.now))).toBe('bad_request');
    expect(code(() => room.handle(ben!.id, { type: 'prefer', a: kid, b: kid, training: null }, clock.now))).toBe('bad_request');
    // Ben can see that Ana has lodged, never what.
    view = room.view(clock.now, ben!.id);
    expect(view.preferences).toMatchObject({ mine: null, lodgedIds: [ana!.id], waitingFor: ['Ben'] });
    expect(JSON.stringify(view)).not.toContain('restDefence":');
    room.handle(ben!.id, { type: 'prefer', a: sc.captainId, b: sc.partnerId, training: 'buildup' }, clock.now);
    expect(room.view(clock.now, ana!.id).proposals.some((p) => p.available)).toBe(true);
    // A view survives a restart, still private.
    const back = restart(room, clock.now);
    expect(back.view(clock.now, ben!.id).preferences!.mine).toEqual({ pair: [sc.captainId, sc.partnerId], training: 'buildup' });
  });

  it('does not wait for ever: after a minute the board can vote without a missing view', () => {
    const { room, members, clock } = toThursday();
    room.handle(members[0]!.id, { type: 'prefer', a: null, b: null, training: null }, clock.now);
    let view = room.view(clock.now, members[0]!.id);
    expect(view.proposals.some((p) => p.available)).toBe(false);
    expect(view.preferences!.opensInSec).toBe(60);
    clock.run(20_000);
    view = room.view(clock.now, members[0]!.id);
    expect(view.preferences!.opensInSec).toBe(40);
    expect(view.proposals[0]!.reason).toBe('Own views first (Ben): 40s at most.');
    clock.run(41_000);
    view = room.view(clock.now, members[0]!.id);
    expect(view.preferences).toMatchObject({ opensInSec: 0, waitingFor: [] });
    expect(view.proposals.some((p) => p.available)).toBe(true);
  });

  it('takes "no preference" as an answer, and never waits for a seat that has gone', () => {
    const { room, members, clock, pass } = toThursday();
    const [ana, ben] = members as [typeof members[0], typeof members[0]];
    // Ben has no view and says so: that is an answer, and the board can get on.
    room.handle(ben!.id, { type: 'prefer', a: null, b: null, training: null }, clock.now);
    expect(room.view(clock.now, ben!.id).preferences!.mine).toEqual({ pair: null, training: null });
    room.handle(ana!.id, { type: 'prefer', a: sc.captainId, b: kid, training: 'recovery' }, clock.now);
    expect(room.view(clock.now, ana!.id).proposals.some((p) => p.available)).toBe(true);
    pass('day.close');
    clock.run(200);
    room.handle(ana!.id, { type: 'kick_off' }, clock.now);
    clock.run(sc.fixtureTwo.passage.durationSec * 1000 + 200);
    expect(room.view(clock.now, ana!.id).review!.before).toContain('Ben: no preference.');

    // A seat that drops out before answering holds nobody up.
    const other = toThursday();
    other.room.handle(other.members[0]!.id, { type: 'prefer', a: null, b: null, training: null }, other.clock.now);
    expect(other.room.view(other.clock.now, other.members[0]!.id).preferences!.waitingFor).toEqual(['Ben']);
    other.room.setConnected(other.members[1]!.id, false, other.clock.now);
    expect(other.room.view(other.clock.now, other.members[0]!.id).preferences!.waitingFor).toEqual([]);
  });

  it('shows afterwards who came in wanting what, and whether the discussion moved them', () => {
    const { room, members, clock, pass } = toThursday();
    const [ana, ben] = members as [typeof members[0], typeof members[0]];
    room.handle(ana!.id, { type: 'prefer', a: sc.captainId, b: kid, training: 'restDefence' }, clock.now);
    room.handle(ben!.id, { type: 'prefer', a: sc.captainId, b: sc.partnerId, training: 'buildup' }, clock.now);
    pass(`select:${kid}:${sc.partnerId}`); // Ben votes yes: he has been persuaded
    pass('train:restDefence');
    // Once voting has started the first view is fixed.
    expect(code(() => room.handle(ben!.id, { type: 'prefer', a: sc.captainId, b: kid, training: 'restDefence' }, clock.now))).toBe('not_allowed');
    pass('day.close');
    clock.run(200);
    room.handle(ana!.id, { type: 'kick_off' }, clock.now);
    clock.run(sc.fixtureTwo.passage.durationSec * 1000 + 200);
    const review = room.view(clock.now, ben!.id).review!;
    expect(review.before).toEqual([
      'Ana wanted Hallam + Reyes, rest defence. The board did that.',
      'Ben wanted Hallam + Brennan, playing out. The board did something else, with their vote: the talk moved them.',
      'Played: Hallam + Reyes, rest defence.',
    ]);
  });
});

describe('recruitment owns something after the meeting', () => {
  const kid = sc.promise.playerId;

  it('can still finish the signing the board waited for, until the team sheet goes in', () => {
    // Sold the captain, the club they wanted would sell, and the board let the meeting end without signing.
    const s = setup(['Ana', 'Ben'], 0);
    const { room, members, clock, pass } = s;
    room.handle(members[0]!.id, { type: 'claim_role', role: 'recruitment' }, clock.now);
    room.handle(members[0]!.id, { type: 'open_meeting' }, clock.now);
    pass('bid.accept');
    pass('meeting.close');
    clock.run(sc.lead.newsDelaySec * 1000 + 200);
    expect(room.club.lead).toBe('available');
    pass('meeting.close');
    room.handle(members[0]!.id, { type: 'kick_off' }, clock.now);
    clock.run(sc.passage.durationSec * 1000 + 200);
    expect(room.club.lead).toBe('expired');
    room.handle(members[0]!.id, { type: 'next_day' }, clock.now);
    lodge(room, members, clock.now);

    let view = room.view(clock.now, members[0]!.id);
    const item = view.desk.find((c) => c.id === 'day-rec')!;
    expect(item.title).toBe('Varga: still for sale');
    expect(item.headline).toBe('Sankt Aurel will still sell him for £4.6m, until the team sheet goes in.');
    expect(view.proposals.map((p) => p.actionId)).toContain('lead.sign');
    const cash = room.club.cashK;
    pass('lead.sign');
    expect(room.club.cashK).toBe(cash - sc.lead.feeK);
    // Signing him does not pick him: he is on the bench until the board votes him in.
    view = room.view(clock.now, members[0]!.id);
    expect(view.bench.map((b) => b.name)).toContain('Varga');
    expect(view.lineup.map((x) => x.name)).not.toContain('Varga');
    pass(`select:${sc.lead.player.id}:${sc.partnerId}`);
    expect(room.view(clock.now, members[0]!.id).lineup.map((x) => x.name)).toContain('Varga');
  });

  it('loses that deal when the team sheet goes in without it', () => {
    const s = setup(['Ana', 'Ben'], 0);
    const { room, members, clock, pass } = s;
    room.handle(members[0]!.id, { type: 'open_meeting' }, clock.now);
    pass('bid.accept');
    pass('meeting.close');
    clock.run(sc.lead.newsDelaySec * 1000 + 200);
    pass('meeting.close');
    room.handle(members[0]!.id, { type: 'kick_off' }, clock.now);
    clock.run(sc.passage.durationSec * 1000 + 200);
    room.handle(members[0]!.id, { type: 'next_day' }, clock.now);
    lodge(room, members, clock.now);
    pass('day.close');
    clock.run(200);
    expect(room.club.lead).toBe('expired');
    expect(room.club.roster).not.toContain(sc.lead.player.id);
  });

  function saturday(play: boolean) {
    const s = setup(['Ana', 'Ben'], 0);
    const { room, members, clock, pass } = s;
    room.handle(members[0]!.id, { type: 'claim_role', role: 'recruitment' }, clock.now);
    room.handle(members[0]!.id, { type: 'open_meeting' }, clock.now);
    pass('meeting.close');
    clock.run(sc.lead.newsDelaySec * 1000 + 200);
    pass('meeting.close');
    room.handle(members[0]!.id, { type: 'kick_off' }, clock.now);
    clock.run(sc.passage.durationSec * 1000 + 200);
    room.handle(members[0]!.id, { type: 'next_day' }, clock.now);
    lodge(room, members, clock.now);
    return s;
  }

  it('with no deal to do, has a scout coming whose offer depends on Thursday\'s team sheet', () => {
    for (const play of [true, false]) {
      const s = saturday(play);
      const { room, members, clock, pass, go } = s;
      const [ana, ben] = members as [typeof members[0], typeof members[0]];
      const item = room.view(clock.now, ana!.id).desk.find((c) => c.id === 'day-rec')!;
      expect(item.headline).toBe('Fenwick Town watch Reyes on Saturday. If he plays, a loan is worth about £150k; if not, £60k.');
      // Ben is shown it at the recruitment desk, opens it, and it is on the table when the board votes.
      go(ana!, 'recruitment');
      go(ben!, 'recruitment');
      room.handle(ben!.id, { type: 'look', evidenceId: 'day-rec' }, clock.now);
      room.handle(ana!.id, { type: 'share', evidenceId: 'day-rec' }, clock.now);
      go(ana!, 'table');
      if (play) pass(`select:${kid}:${sc.partnerId}`);
      pass('day.close');
      clock.run(200);
      room.handle(ana!.id, { type: 'kick_off' }, clock.now);

      // Matchday: the notebook is recruitment's, and nobody else's.
      clock.run(5000);
      expect(room.view(clock.now, ana!.id).notebook).toMatchObject({ yours: true, keeper: 'Ana', left: 5, notes: [] });
      expect(code(() => room.handle(ben!.id, { type: 'mark' }, clock.now))).toBe('not_allowed');
      room.handle(ana!.id, { type: 'mark' }, clock.now);
      room.handle(ana!.id, { type: 'mark' }, clock.now); // a double click is one note
      clock.run(20_000);
      room.handle(ana!.id, { type: 'mark' }, clock.now);
      const book = room.view(clock.now, ben!.id).notebook!;
      expect(book).toMatchObject({ yours: false, left: 3 });
      expect(book.notes).toHaveLength(2);
      clock.run(sc.fixtureTwo.passage.durationSec * 1000);

      // The review says what was in front of the board, and claims nothing about what moved it.
      const review = room.view(clock.now, ben!.id).review!;
      expect(review.informed[0]).toMatch(/^Tuesday: MIL \d–\d CAS\.$/);
      expect(review.informed[1]).toMatch(/^On the table: A scout for Reyes \(recruitment, from Ana\)\.$/);
      expect(review.informed[2]).toBe('Nothing shown on the TV.');
      expect(review.informed.at(-1)).toBe('The physio on tired legs.');
      // A list of what was there. It gives no reasons and draws no conclusion.
      expect(review.informed).toHaveLength(4);
      expect(review.informed.join(' ')).not.toMatch(/because|led to|caused|moved/i);
      expect(room.view(clock.now, ben!.id).meta.usage[1]).toMatchObject({ name: 'Ben', lookedOthers: 1 });

      // Monday: the offer is for a player they saw, or did not; and the notes are at the TV.
      room.handle(ana!.id, { type: 'next_day' }, clock.now);
      const monday = room.view(clock.now, ana!.id);
      const offer = monday.desk.find((c) => c.id === 'mon-rec')!;
      expect(offer.headline).toMatch(play ? /^£150k to take Reyes on loan until .*, wages covered\.$/ : /^£60k to take Reyes on loan until .*, wages covered\.$/);
      expect(offer.lines.join(' ')).toMatch(play ? /Their scout watched him on Saturday/ : /he did not play. £60k is what they will pay for a player they have not seen; it would have been £150k/);
      expect(monday.replays.filter((r) => r.clipId.startsWith('mark:2:')).map((r) => r.text)).toEqual(['Noted by Ana (recruitment).', 'Noted by Ana (recruitment).']);
      go(ana!, 'tv');
      room.handle(ana!.id, { type: 'play_clip', clipId: 'mark:2:1' }, clock.now);
      expect(room.view(clock.now, ben!.id).tv!.title).toMatch(/noted by Ana$/);
      clock.run(15_000);
      go(ana!, 'table');
      const before = room.club.cashK;
      pass('loan.accept');
      expect(room.club.cashK).toBe(before + (play ? 150 : 60));
    }
  });
});

describe('Monday: the promise comes back', () => {
  const kid = sc.promise.playerId;
  /** The whole week up to Monday, with the promise made or not, and kept or not. */
  function toMonday(promise: 'kept' | 'broken' | 'none') {
    const s = setup(['Ana', 'Ben'], 0);
    const { room, members, clock, pass } = s;
    room.handle(members[0]!.id, { type: 'claim_role', role: 'development' }, clock.now);
    room.handle(members[0]!.id, { type: 'open_meeting' }, clock.now);
    if (promise !== 'none') pass('promise.make');
    pass('meeting.close');
    clock.run(sc.lead.newsDelaySec * 1000 + 200);
    pass('meeting.close');
    room.handle(members[0]!.id, { type: 'kick_off' }, clock.now);
    clock.run(sc.passage.durationSec * 1000 + 200);
    room.handle(members[0]!.id, { type: 'next_day' }, clock.now);
    lodge(room, members, clock.now);
    if (promise === 'kept') pass(`select:${kid}:${sc.partnerId}`);
    pass('day.close');
    clock.run(200);
    room.handle(members[0]!.id, { type: 'kick_off' }, clock.now);
    clock.run(sc.fixtureTwo.passage.durationSec * 1000 + 200);
    expect(room.view(clock.now, members[0]!.id).review!.next).toBe('monday');
    room.handle(members[1]!.id, { type: 'next_day' }, clock.now);
    expect(room.phase).toBe('monday');
    return s;
  }
  const talk = (s: ReturnType<typeof setup>) => s.room.view(s.clock.now, s.members[0]!.id).desk.find((c) => c.id === 'mon-dev')!;

  it('he raises the broken promise himself, and the report says why his position changed', () => {
    const s = toMonday('broken');
    const card = talk(s);
    expect(card.headline).toBe('Reyes wants to go: "You said I would play. I watched from the bench."');
    expect(card.lines[0]).toBe('His position changed because of the promise. The board promised him this match by 2–0, proposed by Ana. He was then left out against Northgate.');
    // Only the development lead hears it; the other seat sees the offer but not the conversation.
    const ben = s.room.view(s.clock.now, s.members[1]!.id);
    expect(ben.desk.map((c) => c.id)).not.toContain('mon-dev');
    expect(ben.deals).toEqual([expect.objectContaining({ id: 'loan', status: 'open' })]);
    expect(ben.proposals.map((p) => p.label)).toEqual(['Loan Reyes to Fenwick Town', 'Turn Fenwick Town down']);

    s.pass('week.close'); // keep him against his wishes
    expect(s.room.phase).toBe('done');
    expect(s.room.club).toMatchObject({ loan: 'declined', playerStanding: 'unsettled' });
    expect(s.room.club.playerLastWord).toMatch(/not to open talks on a new contract/);
    expect(s.room.club.roster).toContain(kid);
  });

  it('a kept promise makes him want to stay, and sending him away puzzles him', () => {
    const s = toMonday('kept');
    expect(talk(s).headline).toBe('Reyes wants to stay: "You said I would play, and I played."');
    expect(talk(s).lines[0]).toMatch(/comes from the promise being kept\. The board promised him this match by 2–0, proposed by Ana\. He started against Northgate/);
    const before = s.room.club.cashK;
    s.pass('loan.accept');
    expect(s.room.club).toMatchObject({ loan: 'accepted', playerStanding: 'away', cashK: before + sc.loan.feeK });
    expect(s.room.club.playerLastWord).toMatch(/wanted to know what he had done wrong/);
    expect(s.room.club.roster).not.toContain(kid);
    expect(s.room.club.ledger.at(-1)).toEqual({ label: 'Reyes loaned to Fenwick Town', amountK: sc.loan.feeK });
  });

  it('with no promise there is nothing to hold the board to', () => {
    const s = toMonday('none');
    expect(talk(s).headline).toMatch(/Reyes has no strong view/);
    expect(talk(s).lines[0]).toBe('The board made him no promise this week, so there is nothing for him to hold it to.');
    s.pass('week.close');
    expect(s.room.club).toMatchObject({ loan: 'declined', playerStanding: 'settled' });
  });

  it('gives proportionate endings: six different outcomes from three histories and two choices', () => {
    const endings = new Set<string>();
    for (const promise of ['kept', 'broken', 'none'] as const) {
      for (const action of ['loan.accept', 'week.close'] as const) {
        const s = toMonday(promise);
        s.pass(action);
        endings.add(`${s.room.club.playerStanding}|${s.room.club.playerLastWord}`);
      }
    }
    expect(endings.size).toBe(6);
  });

  it('closes the week with a summary that survives a restart', () => {
    const s = toMonday('broken');
    s.pass('loan.accept');
    const check = (r: Room) => {
      const v = r.view(s.clock.now, s.members[0]!.id);
      expect(v.phase).toBe('done');
      expect(v.week[0]).toBe('In the meeting the board voted to: Promise Reyes a start (2–0, proposed by Ana).');
      expect(v.week.join(' ')).toMatch(/Reyes was promised a start against Northgate\. It was broken\./);
      expect(v.week.join(' ')).toMatch(/On Monday it voted to: Loan Reyes to Fenwick Town \(2–0, proposed by Ana\)/);
      expect(v.week.join(' ')).toMatch(/shook hands and did not look back/);
      expect(v.meta.results).toHaveLength(2);
      expect(v.proposals).toEqual([]);
    };
    check(s.room);
    check(restart(s.room, s.clock.now));
  });
});

describe('the pitch', () => {
  it('relays pings with the sender\'s seat, clamped and rate limited', () => {
    const { room, members, clock } = setup(['Ana', 'Ben']);
    const pings: unknown[] = [];
    room.setListener({ roomChanged() {}, frame() {}, callout() {}, matchChanged() {}, dirty() {}, ping: (p) => pings.push(p) });
    room.handle(members[1]!.id, { type: 'ping', x: 40.26, y: 500 }, clock.now);
    room.handle(members[1]!.id, { type: 'ping', x: 41, y: 20 }, clock.now); // same instant: dropped
    clock.run(1000);
    room.handle(members[1]!.id, { type: 'ping', x: -9, y: 20 }, clock.now);
    expect(pings).toEqual([
      { memberId: members[1]!.id, seat: 1, x: 40.3, y: 68 },
      { memberId: members[1]!.id, seat: 1, x: 0, y: 20 },
    ]);
    expect(code(() => room.handle(members[0]!.id, { type: 'ping', x: Number.NaN, y: 1 }, clock.now))).toBe('bad_request');
  });
});
