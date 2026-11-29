# Co-op Football Management

A browser game where two to four friends run a football club by vote. This
build is the opening decision of the rescue: a rival bids for the captain, each
friend runs a department with its own evidence, the board votes, and the
back line it chose then defends a dangerous four-minute spell.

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
| `npm run sim:stats` | Play the spell many times for each centre-back and line height and print the football numbers |

Saves are written to `data/saves.db` (set `DATA_DIR` to move it). A room comes
back from its save when a member returns after a server restart.

For a quick look, `FC_DEADLINE_SEC` and `FC_PASSAGE_SEC` shorten the meeting
and the spell, for example `FC_PASSAGE_SEC=60 npm run dev`.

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
4. **The match.** The eleven follows from the decisions. The board can vote
   live to drop or push the defensive line, and anyone can point at the pitch.
5. **The review.** The result is traced back to the votes: who proposed what,
   who played because of it, and how he did.

## Layout

| Folder | Responsibility |
|---|---|
| `shared/` | Protocol messages, voting thresholds and constants used by every package |
| `sim/` | Deterministic football simulation and its measurements. Runs on the server only |
| `scenario/` | Versioned JSON content: the club, the squad, the bid and the deals |
| `server/` | Rooms, the club's books, ballots, reports, saves and event order |
| `client/` | React UI and the Phaser pixel-art pitch |
| `playtest/` | Scripted four-person session for checking a build |

The server owns the truth. Browsers send intentions and render confirmed
state. The reports are not written by hand: `server/src/insights.ts` plays the
upcoming spell with each centre-back and the reports quote those numbers. A
player the club has barely seen gets fewer runs, so his report is honestly
less certain. Clips are sequences that happened in those runs.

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
- Decisions, votes, promises, money, the eleven and the match in progress are
  saved, and survive a server restart.

## What the football models

Shape by line height, pressing, tackles, passes to feet, balls in behind,
long balls and crosses with contested headers, shots, and simple restarts.
A centre-back's pace, heading and organisation each change something you can
see and count. There are no fouls, corners or substitutions, and offside is
handled by players not passing to a teammate in an offside position.

## Playtest script

`playtest/four-friends.cjs` plays a session as four people on four screen
sizes, including a newcomer who never picks a department and someone who
arrives mid-meeting and later refreshes. It checks what an observer would look
for and saves what each person saw.

```bash
node playtest/four-friends.cjs
```

It needs the dev server running and Playwright with Chromium available; it is
not installed by `npm install`.

## Not built yet

- Fixture two, training, fitness and the wider calendar.
- Private conversations with players, and promises with consequences beyond
  the next eleven.
- The walkable boardroom and voice.
- Private replay tools for the analyst beyond the two authored clip searches.
