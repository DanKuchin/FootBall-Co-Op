# Co-op Football Management

A browser game where two to four friends run a football club by vote. This
build is the first week of the rescue: a rival bids for the captain, each
friend runs a department with its own evidence, the board votes, the back line
it chose plays Tuesday's match, and then the board picks the team and the
training for a very different opponent on Saturday.

The week has something riding on it. Millfield are two points above the
bottom three, and the board answers to two people who want opposite things:
Dot Akers of the supporters' trust, who elected it, and Ms Okafor at the bank,
who wants £4.1m in the account by Monday. The foot of the table, the
supporters' mood and the bank's sum are shown in the lobby, the boardroom
and each review, every proposal
shows which way it pushes each of them, and the week ends with a verdict from
all three.

Between matches the board is on its feet in one small boardroom. Each
department's reports are at its own station; clips play on the TV; decisions
are proposed at the meeting table. With voice on, you hear whoever is standing
at the same station as you, and everyone when a vote is called, the bell is
rung, or a match kicks off.

## Languages

The game is played in English, Hebrew or Russian. The language is chosen on
the first screen when a room is created, and everyone who joins that room
plays in it: reports, votes, the review, the minutes, the supporters, the
captions on the pitch, the names. A room keeps its language when it is saved.

The Hebrew and Russian versions are not sentence-for-sentence translations.
Each is the same game written the way it would be said in that language:
its own plurals and agreement, its own football words, names transliterated,
money written its way (`£5.2m`, `£5.2 מיליון`, `£5,2 млн`). Hebrew runs right
to left; the pitch does not mirror. `docs/translation-notes.md` has the
names, the vocabulary and the rules, and is where to start for a fourth
language.

| Where | What |
|---|---|
| `server/src/text/{en,he,ru}.ts` | Every sentence the server says, one phrasebook per language |
| `client/src/i18n/{en,he,ru}.ts` | Every word the screens say on their own |
| `client/src/pitch/words.ts`, `pixelFont.ts` | The pitch's own banners and boards, and a pixel alphabet with Latin, Cyrillic and Hebrew letters |
| `scenario/rescue/names.{he,ru}.json` | How each language writes the clubs, the players and the scenario's own sentences |
| `scenario/demos/thursday.v1.{he,ru}.save.json` | The Thursday demo, saved in each language (`npm run demo:make -- he`) |

`playtest/languages.cjs` plays a short week in each language without reading
a word (every control is found by its test id), checks that no screen has a
word left in the wrong alphabet, and saves the screens for someone who reads
the language to look at.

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
| `npm run host` | Build the client and serve everything from one port (`PORT`, default 8787) |
| `npm run sim:balance` | Developer tool: play both fixtures with every back pair, plan and training focus on paired seeds, and write `docs/balance-report.md` (scoring and conceding apart, results from a given scoreline, paired intervals) |
| `npm run sim:realism` | Developer tool: play both fixtures many times and set what a match contains (goals, shots, corners, fouls, cards, offsides, penalties) beside what a real second half contains; writes `docs/realism-report.md` |

Saves are written to `data/saves.db` (set `DATA_DIR` to move it). A room comes
back from its save when a member returns after a server restart.

**Frozen build.** Commit `743217f` is the first complete playable week
("week-one": meeting, Tuesday, Thursday, Saturday). Two of its saves are kept
in `server/test/fixtures/` and every later version must keep opening them.

**The Thursday demo.** "Or start on Thursday" on the first screen opens a room
from a week saved straight after Tuesday's match (`scenario/demos/`): a 2–2
draw in which Castleton's goal came from a pass cut out in our own half and
a runner got in behind on the captain's partner's side. A new board takes the chairs, is dealt the departments, and
has about ten minutes: look at the clip, read the physio, remember the promise,
pick Saturday's centre-backs and training, and watch the start of the match.
`npm run demo:make` regenerates the save (needed whenever the match engine's
version changes; a test says so).

**Voice.** Sound goes browser to browser (WebRTC); the game server only passes
the set-up messages and never carries audio. Browsers only allow a microphone
on `https://` pages or on `localhost`, so friends on other machines need the
HTTPS deployment below. By default the server hands browsers one public STUN
server (`stun:stun.l.google.com:19302`) so two networks can find each other;
it sees addresses, not audio. Set `FC_ICE_SERVERS` to a JSON list to replace
it, for example with your own TURN server for networks that block direct
connections, or to `[]` for a single machine or LAN.

Voice can be joined from the lobby, before any clock is running. The voice
panel lists every other person as connecting, connected, connected through
the relay, or unable to connect, as both browsers report it; a pair that
cannot connect is also written into the minutes. "Copy test report" in the top
bar puts the whole sitting on the clipboard as text. `docs/voice-test.md` is
the run sheet for trying all of this with real people, which has not been
done yet.

For a quick look, `FC_DEADLINE_SEC`, `FC_PASSAGE_SEC` and `FC_DAY_SEC` shorten
the meeting, the spells and the club day, for example
`FC_PASSAGE_SEC=60 npm run dev` (a short spell stops after a minute of
football, not on the final whistle). `FC_SEED_TUESDAY` and `FC_SEED_SATURDAY` play
a match nobody has seen before, for blind tests.

For a private deployment, run `npm run build` and `npm start` behind any HTTPS
proxy that forwards WebSockets, with `DATA_DIR` on persistent storage.

## How a session goes

1. **Before the meeting.** The secretary's handover and what the board is
   answerable for this week (the table, the supporters, the bank), then each
   friend takes a department: recruitment, tactics, development or analysis.
   Spare departments are shared out, and a latecomer is given one.
2. **The meeting.** A five-minute clock runs on the offer. Everyone starts in a
   chair at the meeting table and can walk: click the floor or a name plate,
   or use the arrow keys. Wall to wall takes about three seconds.
   - *Your stations.* Each department has one (recruitment desk, tactics
     board, academy board, analyst's desk). Your reports are read there.
   - *Showing someone.* If you walk to another department's station while
     whoever runs it is standing there, you can read its reports too. When
     they walk away, you cannot. A report can also be put on the table, where
     everyone sitting down sees it, or simply said out loud.
   - *The TV.* Clips are put on by someone standing at the TV, and watched
     there. Anyone elsewhere sees the screen come on and is offered the walk.
   - *The table.* Proposals are made at the table (or in front of the TV).
     A vote is announced to the whole room and can be cast from anywhere.
   - *Voice.* "Join voice" asks for the microphone. You are heard by whoever
     is at your station (the whole table counts as one), and by anyone within
     a few steps as you pass. The panel always says who can hear you. M mutes.
     The bell on the table opens the whole room for twenty seconds; so does
     any vote; a match puts everyone in one channel. Each browser only sends
     its microphone to the people who should hear it, so a conversation at a
     desk is not transmitted to the other side of the room at all.

   Selling the captain, signing the firm replacement and promising the academy
   player a start are separate votes. The board can also call the deadline early.
   Each proposal carries its direction for the two judges before anyone votes
   ("Supporters ▼▼, Bank ▲▲" for the sale), and the supporters answer in
   their own words when it passes.
3. **After the deadline.** Unaccepted offers are gone. The club the board
   really wanted to buy from gives its answer, which is not known before.
   Moving on is a ready check, not a vote: when everyone present has pressed
   "Ready", the board goes to the match.
4. **Tuesday's match.** The second half, from 1–1 at half-time to the final
   whistle. Before kick-off, and at any time during the match, each member
   picks how to take it:
   - *Watch it* (about four and a half minutes): full speed whenever a side
     has the ball near the other's goal, a shot is in the air, a set piece is
     being taken or a vote is open; wound on in between.
   - *Highlights* (about two and a half minutes): only what happens in and
     around the penalty areas at full speed.
   - *Just the result* (a couple of seconds): the match is played out at
     once and the board goes straight to the review.

   The match is shown the way most of those present picked; a tie goes to
   the way that shows more. It is the same football whichever way it is
   taken. The eleven follows from the decisions. Castleton
   press our defenders when we build up, and the live vote is how to get out:
   *play through the press* (keep the ball when it works, lose it near our own
   goal when it does not) or *go over the press* (skip it, and fight for the
   header and what drops). Anyone can point at the pitch.
5. **The review.** On the left, what the board decided, one short line each
   ("Sold Hallam (3–1, Ana)."). On the right, one line per goal ("62:35 Brandt
   (CAS) · Brandt cut out Brennan's pass in our half · we were playing
   short"), what the live vote did either side of itself, and the two
   centre-backs as counts: headers won, times beaten in behind, men stopped
   and men who went past. It says what led to what; it does not say what a
   different vote would have done. Key moments can be put back on the TV; the
   match numbers (shots, corners, fouls, cards, offsides) open underneath.
6. **Thursday.** The eleven, the money and any promise carry over. Each
   department has one short item at its station, and Tuesday's moments can be
   put back on the TV. Recruitment's item is business of its own: if the board
   sold the captain and waited, the club it wanted will still sell until the
   team sheet goes in (signing him and picking him are separate votes);
   otherwise a club is sending a scout on Saturday to watch the academy
   centre-back, and what they offer on Monday depends on whether Thursday's
   team sheet lets them see him. The physio reports on tired legs, and says
   where tiredness shows. The board
   can vote to change a centre-back and choose one training focus (recovery,
   rest defence or playing out). Handing in the team sheet is a ready check:
   it goes in when everyone present is ready. A promise coming due
   shows its exact terms in every vote that affects it, and keeping or breaking
   it is recorded with the player's response.
   Before anyone talks, each member is asked for a private, non-binding view
   of Saturday's centre-backs and training. "No preference" is one click and
   counts as an answer. Voting opens when everyone in the room has answered,
   or after a minute whatever happens (the panel counts it down); a seat that
   is idle or has dropped out holds nobody up. Nobody sees another member's
   view until the team sheet is in; the final review then sets each view
   against what the board did.
7. **Saturday.** The second half again, from 0–0, with a banner in the
   stand that depends on what the supporters think of the board by then.
   Northgate sit deep and leave two quick forwards on halfway.
   Pace at the back and where the line stands when we lose the ball matter far
   more than they did on Tuesday. The live vote here is the shape: *push up
   and press* (high line, full-backs forward, win it back early) or *drop into
   a block* (deep line, full-backs home, no high press). Each name says
   everything the plan changes.
   On matchday recruitment keeps the notebook: up to five moments noted
   during the match come back as clips at the next meeting. The final review
   lists what was in front of the board when it picked the team (Tuesday's
   match, the reports on the table, the clips shown, the physio) and says
   plainly that it does not know which of them moved anyone.
8. **Monday.** A loan offer arrives for the academy centre-back. The
   development lead has spoken to him, and what he says depends on the week:
   promised and played, promised and left out, or never promised. Either vote
   ends the week, and how it leaves him is recorded for later decisions.
9. **The verdict.** The table, the supporters' trust and the bank each say
   whether the board did what they asked, and the headline is how many of the
   three it satisfied, from "A week the board can be proud of" to "The board
   has lost the room". Selling the captain pleases the bank and costs the
   supporters; results, a kept promise and a proper signing win them back.

## Layout

| Folder | Responsibility |
|---|---|
| `shared/` | Protocol messages, voting thresholds and constants used by every package |
| `sim/` | Deterministic football simulation and its measurements. Runs on the server only |
| `scenario/` | Versioned JSON content: the club, the squad, the bid and the deals |
| `server/` | Rooms, the club's books, ballots, reports, saves and event order |
| `client/` | React UI and the Phaser pixel-art pitch |
| `client/src/room/` | The walkable boardroom: its pixel art, the canvas, the station panels |
| `client/src/voice.ts` | Voice: one connection per other member, with a separate volume for each |
| `client/src/i18n/`, `server/src/text/` | The game's words in each language |
| `playtest/` | Scripted sessions for checking a build, and a remote control for playing two seats by hand |
| `docs/` | The balance report and kept playtest records |

The server owns the truth. Browsers send intentions and render confirmed
state.

The staff only know what has already been played. `server/src/insights.ts`
simulates past matches: our December spells against other opponents, each
transfer target at his own club, and each opponent against a typical side.
Each department has one lead report at its station and the rest behind
"More". A report is a title and one sentence, with its counts ("won 14 of 22
contested headers") and how many halves they rest on one click away. Nobody has seen a
target in our back four, and the reports say so. Playing the upcoming
fixtures with each option is a developer tool only (`npm run sim:balance`).

A clip is a match plus a time range: the simulation is deterministic, so a
moment is shown by playing the match back to it.

All art is generated in code. The interface uses two self-hosted pixel fonts
(Silkscreen and Pixelify Sans, both under the SIL Open Font License).

## Rules implemented

- A proposal shows the exact action and terms, and which way it pushes the
  supporters and the bank. The proposer counts as one yes.
- Only decisions are voted on. Leaving the meeting and handing in the team
  sheet happen when every member who is present has pressed "Ready".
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
- The server owns where everyone stands. What you can read, where you may
  propose and who hears whom all follow from it; where people stand is not
  saved, and everyone is back in a chair after a restart or a match.
- Time spent waiting on someone else, and which reports each member opened
  (their own and other departments'), are counted and shown at the end.
- The supporters' trust starts at 50 of 100 and moves by fixed, published
  amounts (`server/src/standing.ts`): the sale, each signing, a promise kept
  or broken, each result, the loan. The other clubs' results are drawn once
  per room and saved with it.
- Saves carry a format version (currently 6) and are migrated one step at a
  time when loaded (`server/src/saves.ts`). A save that cannot be brought
  forward is refused with a message the player can read.
- Each match records the engine version it was played under. Its numbers are
  kept for ever; it can only be replayed as a clip by the same engine.

## Watching the match

A match is ten minutes of simulated football presented as the second half,
45:00 to 90:00, starting from a kick-off. It has about a real half's goals,
shots, corners, fouls, cards and offsides in it (`docs/realism-report.md`
has the comparison); the passing in between is compressed, as in a
highlights programme. The server decides the speed tick by tick, by the way
the board has chosen to take the match.

The referee's decisions are captioned where they happen: corner, free kick,
offside, yellow card, penalty. A shot is a goal, held, pushed away, blocked,
off the post or off target, and says which.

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
long balls and crosses with contested headers, clearances, and shots that
are scored, held, parried, blocked, hit the woodwork or miss. The laws:
kick-offs, throw-ins, goal kicks, corners, fouls and free kicks with the
defenders ten yards back, penalties, yellow cards (a booked player dives in
less), and offside flags for a team-mate caught a stride beyond the last
defender or a runner who goes too soon.

A high line commits the full-backs forward and presses to win the ball back
early: that is where its extra chances come from, and what a deep line or a
week of rest-defence training gives up. `docs/balance-report.md` has the
numbers. A centre-back's pace, heading and organisation each change something
you can see and count, including how often a ball is played in behind on his
side and how often the runner gets there first. A counter-attacking opponent
keeps its forwards on halfway, at corners too. A pressing opponent steps its
whole block up while we build in our own half and bites harder in the
tackle. Everyone who played on Tuesday carries a little of it into Saturday,
older legs more; a recovery week gives most of it back.

Not modelled: red cards, substitutions, injuries, stoppage time, advantage,
and the first half.

## Playtest script

`playtest/four-friends.cjs` plays the whole week as four people on four screen
sizes, including a newcomer who never picks a department and someone who
arrives mid-meeting and later refreshes. It is the regression check: run it
against `FC_PASSAGE_SEC=60 npm run dev` and it takes about two minutes. It
also counts the words each person has in front of them at each stop, which
is how the reading on every screen is kept down.

```bash
node playtest/four-friends.cjs
```

`playtest/two-seats.cjs` plays the week as two people at normal speed, each
holding two departments and reading at a fixed pace before speaking or voting.
It times how long each takes to have a recommendation, lodges each seat's
private view from its own desk, and prints what the board then did. It
watches Tuesday in full and takes Saturday as highlights, and takes about
ten minutes. Its reading pace and its choices are scripted: it tests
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
before each decision, and what the run found. `docs/playtests/WETV.md` is the
scripted week on the current build, with its verdict, screenshots and what it
measured against the build before (`DYRA.md`).

```bash
BASE=http://localhost:8787 node playtest/live-seats.cjs
```

`playtest/thursday-demo.cjs` plays the Thursday demo as two people: they split
up to read at different stations, regroup at the TV for the clip, show each
other a report at a desk, decide at the table and watch the start of Saturday.
It times every walk and prints how long each seat waited and whose reports it
opened.

`playtest/voice-check.cjs` gives four seats Chromium's fake (beeping)
microphone and measures who actually receives sound: two pairs at two desks,
a mute, the bell, a vote, and kick-off. It proves the connections and the
routing. It cannot tell you what a conversation in the room is like, and it
has not been run on real devices or across real networks.

`playtest/after-restart.cjs` comes back to a finished room after the server
has been stopped and started, compares the week with what was left, and
prints the verdict.

All of them need a running server and Playwright with Chromium available;
Playwright is not installed by `npm install`.

## Not built yet

- Selection beyond the two centre-back places, substitutions, red cards, and
  a calendar beyond this week.
- Anything after Monday: the player's standing is saved for later decisions
  but nothing reads it yet.
- Voice on real devices: echo, headsets, phones, strict networks (TURN) and
  what four people talking at once in one channel is like have not been tried.
  There is no push-to-talk and no per-person volume.
- Sound: no crowd, no whistle, no chime for a goal. Only the bell and voices.
- A second decision inside each match, and something only each department
  can do during one (recruitment has the notebook; the others watch).
- A different match each sitting: the two fixtures use the same seeds every
  time unless the server is started with others.
- Votes revealed together: a ballot shows each vote as it is cast.

`reports/Football management game design.md` is the research the last four
come from.
