# Co-op Football Management

A browser game where two to four friends run a football club by vote. This
build is the first week of the rescue: a rival bids for the captain, each
friend runs a department with its own evidence, the board votes, the back line
it chose plays Tuesday's match, and then the board picks the team and the
training for a very different opponent on Saturday.

## Run it

Requires Node 22.13 or newer (it uses Node's built-in SQLite).

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:5173, create a room, and open the invite link in a
second browser (or a private window) for each other board member. Each browser
profile holds one seat per room, so two tabs in the same profile are the same
person. The server takes a few seconds to start while the staff prepare their
reports.

| Command | What it does |
|---|---|
| `npm test` | Simulation, club, voting, room, restart and WebSocket tests |
| `npm run typecheck` | Type-check every package |
| `npm run build` then `npm start` | Build the client and serve everything from one port (`PORT`, default 8787) |
| `npm run sim:balance` | Developer tool: play both fixtures with every back pair, plan and training focus on paired seeds, and write `docs/balance-report.md` (scoring and conceding apart, results from a given scoreline, paired intervals) |

Saves are written to `data/saves.db` (set `DATA_DIR` to move it). A room comes
back from its save when a member returns after a server restart.

**Frozen build.** Commit `743217f` is the first complete playable week
("week-one": meeting, Tuesday, Thursday, Saturday). Two of its saves are kept
in `server/test/fixtures/` and every later version must keep opening them.

For a quick look, `FC_DEADLINE_SEC`, `FC_PASSAGE_SEC` and `FC_DAY_SEC` shorten
the meeting, the spells and the club day, for example
`FC_PASSAGE_SEC=60 npm run dev`. `FC_SEED_TUESDAY` and `FC_SEED_SATURDAY` play
a match nobody has seen before, for blind tests.

For a private deployment, run `npm run build` and `npm start` behind any HTTPS
proxy that forwards WebSockets, with `DATA_DIR` on persistent storage.

## How a session goes

1. **Before the meeting.** The secretary's handover, then each friend takes a
   department: recruitment, tactics, development or analysis. Spare departments
   are shared out, and a latecomer is given one.
2. **The meeting.** A five-minute clock runs on the offer. Each department sees
   only its own reports; a report reaches the others when its holder puts it on
   the table (or says it out loud). The analyst can play real clips on the TV.
   Selling the captain, signing the firm replacement and promising the academy
   player a start are separate votes. The board can also call the deadline early.
3. **After the deadline.** Unaccepted offers are gone. The club the board
   really wanted to buy from gives its answer, which is not known before.
4. **Tuesday's match.** The eleven follows from the decisions. Castleton
   press our defenders when we build up, and the live vote is how to get out:
   *play through the press* (keep the ball when it works, lose it near our own
   goal when it does not) or *go over the press* (skip it, and fight for the
   header and what drops). The panel beside the TV shows both plans, one
   sentence on what each changes, and which is in force. Anyone can point at
   the pitch.
5. **The review.** One column is what the votes caused (who was sold, who
   played, what was instructed, and who proposed it). The other is what then
   happened, as counts, with no claim about why. The match's key moments can be
   put back on the TV for everyone, so the board can argue about them.
6. **Thursday.** The eleven, the money and any promise carry over. Each
   department has one short item. The physio reports on tired legs. The board
   can vote to change a centre-back, choose one training focus (recovery, rest
   defence or playing out), and hand in the team sheet. A promise coming due
   shows its exact terms in every vote that affects it, and keeping or breaking
   it is recorded with the player's response.
   Before anyone talks, each member is asked for a private, non-binding view
   of Saturday's centre-backs and training. "No preference" is one click and
   counts as an answer. Voting opens when everyone in the room has answered,
   or after a minute whatever happens (the panel counts it down); a seat that
   is idle or has dropped out holds nobody up. Nobody sees another member's
   view until the team sheet is in; the final review then sets each view
   against what the board did.
7. **Saturday.** Northgate sit deep and leave two quick forwards on halfway.
   Pace at the back and where the line stands when we lose the ball matter far
   more than they did on Tuesday. The live vote here is the shape: *push up
   and press* (high line, full-backs forward, win it back early) or *drop into
   a block* (deep line, full-backs home, no high press). Each name says
   everything the plan changes.
8. **Monday.** A loan offer arrives for the academy centre-back. The
   development lead has spoken to him, and what he says depends on the week:
   promised and played, promised and left out, or never promised. Either vote
   ends the week, and how it leaves him is recorded for later decisions.

## Layout

| Folder | Responsibility |
|---|---|
| `shared/` | Protocol messages, voting thresholds and constants used by every package |
| `sim/` | Deterministic football simulation and its measurements. Runs on the server only |
| `scenario/` | Versioned JSON content: the club, the squad, the bid and the deals |
| `server/` | Rooms, the club's books, ballots, reports, saves and event order |
| `client/` | React UI and the Phaser pixel-art pitch |
| `playtest/` | Scripted sessions for checking a build, and a remote control for playing two seats by hand |
| `docs/` | The balance report and kept playtest records |

The server owns the truth. Browsers send intentions and render confirmed
state.

The staff only know what has already been played. `server/src/insights.ts`
simulates past matches: our December spells against other opponents, each
transfer target at his own club, and each opponent against a typical side.
Reports lead with one sentence and give counts underneath ("won 14 of 22
contested headers"), with how many spells they rest on. Nobody has seen a
target in our back four, and the reports say so. Playing the upcoming
fixtures with each option is a developer tool only (`npm run sim:stats`).

A clip is a match plus a time range: the simulation is deterministic, so a
moment is shown by playing the match back to it.

All art is generated in code. The interface uses two self-hosted pixel fonts
(Silkscreen and Pixelify Sans, both under the SIL Open Font License).

## Rules implemented

- A proposal shows the exact action and terms. The proposer counts as one yes.
- Passing needs 2 of 2, 2 of 3 or 3 of 4. A tie or an expired vote changes
  nothing. Eligible voters are fixed when the ballot opens. Votes are final.
- A commitment is checked again at the moment the vote passes (the offer may
  have lapsed, or the money may not be there) and then changes cash, roster and
  deal status together or not at all. An expired offer stays expired.
- The meeting clock only runs while someone is in the room.
- An approved tactical instruction reaches the simulation once. Players react
  individually; an organised back line reacts faster.
- A selection or training vote on Thursday changes Saturday's eleven and how it
  plays. A team sheet handed in without the promised player breaks the promise.
- Decisions, votes, promises, private views, money, both elevens, both matches
  and whatever stage is in progress are saved, and survive a server restart.
- Saves carry a format version (currently 4) and are migrated one step at a
  time when loaded (`server/src/saves.ts`). A save that cannot be brought
  forward is refused with a message the player can read.
- Each match records the engine version it was played under. Its numbers are
  kept for ever; it can only be replayed as a clip by the same engine.

## Watching the match

Our two centre-backs carry their names on the pitch. Each header or race they
win or lose, each ball lost in our own half to a press, and each header our
forwards contest is captioned where it happens and listed beside the TV. The
same captions appear again, at the same moments, when a moment is replayed.
A ball in behind is described by the side it went down ("on Brennan's side"),
not as his mistake: the replay is there to judge that. This came out of blind
tests: watching Tuesday from the pitch alone was not enough to form a view on
Saturday's eleven, and a caption that named a defender turned out, on replay,
to be about space a full-back had left.

## What the football models

Shape by line height, pressing, tackles, passes to feet, balls in behind,
long balls and crosses with contested headers, shots, and simple restarts.
A high line commits the full-backs forward and presses to win the ball back
early: that is where its extra chances come from, and what a deep line or a
week of rest-defence training gives up. `docs/balance-report.md` has the
numbers. A centre-back's pace, heading and organisation each change something you can
see and count, including how often a ball is played in behind on his side
and how often the runner gets there first. A counter-attacking opponent keeps
its forwards on halfway. A pressing opponent steps its whole block up while we
build in our own half and bites harder in the tackle; midfielders the ball
has gone past are slow to get back. Everyone who played on Tuesday carries a
little of it into Saturday, older legs more; a recovery week gives most of it
back. A goalkeeper holding the ball in his own area cannot be tackled. There
are no fouls, corners or
substitutions, and offside is handled by players not passing to a teammate in
an offside position.

## Playtest script

`playtest/four-friends.cjs` plays the whole week as four people on four screen
sizes, including a newcomer who never picks a department and someone who
arrives mid-meeting and later refreshes. It is the regression check: run it
against `FC_PASSAGE_SEC=60 npm run dev` and it takes about four minutes.

```bash
node playtest/four-friends.cjs
```

`playtest/two-seats.cjs` plays the week as two people at normal speed, each
holding two departments and reading at a fixed pace before speaking or voting.
It times how long each takes to have a recommendation, lodges each seat's
private view from its own desk, and prints what the board then did. It takes
about fifteen minutes. Its reading pace and its choices are scripted: it tests
that the flow fits the clock, not that a person would be persuaded.

Both scripts print a `RUN` line (room, scenario, save and engine versions,
seeds, durations) and a `RESULTS` line (final scores), so notes from different
runs cannot be mixed up.

```bash
node playtest/two-seats.cjs
```

`playtest/live-seats.cjs` decides nothing. It holds two seats open, records
each screen, and takes commands over a local port (read the screen, look at
the TV as the match plays, click, choose, make a note), so a person or an
agent can play both seats by hand with the clocks running. Every command goes
into a timeline. Kept runs are in `docs/playtests/`; `docs/playtests/XUSD/` is
one whole week at normal speed, with both screens recorded, the notes written
before each decision, and what the run found.

```bash
BASE=http://localhost:8787 node playtest/live-seats.cjs
```

Both need a running server and Playwright with Chromium available; Playwright
is not installed by `npm install`.

## Not built yet

- Selection beyond the two centre-back places, substitutions, and a calendar
  beyond this week.
- Anything after Monday: the player's standing is saved for later decisions
  but nothing reads it yet.
- The walkable boardroom and voice.
- Private replay tools for the analyst beyond the two authored clip searches.
- Any count or caption for a centre-back being run at and beaten with the ball
  (a recorded run conceded exactly that way and the review could not say so).
