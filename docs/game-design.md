# Co-op Football Management: the game design, as built

This describes the game as it exists on the branch today, not the original
brief. Where something from the brief is not built, the last section says so.

## 1. The idea in one paragraph

Two to four friends are the board of a football club and run it by vote. Each
of them runs a department and sees evidence the others do not. Nobody controls
a player on the pitch. The board makes a small number of decisions that
matter, watches what the football does with them, and then has to answer for
what it decided to the league table, the supporters and the bank. The game is
the conversation between friends who each know something different.

## 2. The situation

**Millfield** were champions once. The ground still sells out. The club is two
points above relegation, has £4m to spend, and a wage bill of £395k a week
against a budget of £420k. It can afford one significant signing.

The week is built around one man: **Hallam**, the captain, a 34-year-old
centre-back. He organises the back four and wins the first header. He is the
slowest outfield player at the club and suffers when someone gets in behind
him. A rival has bid for him, and the offer runs out in five minutes.

| | Who | What the board should know |
|---|---|---|
| The captain | Hallam, 34, £62k a week | Wins headers, tells the line when to move, cannot turn and chase |
| His partner | Brennan, 27 | Quicker, ordinary in the air, does not organise |
| The academy option | Reyes, 19 | The quickest defender at the club, barely any senior football |
| The firm deal | Maddox, 29, from Ravensworth: £3.8m, £38k a week | Available today, only until the deadline |
| The uncertain lead | Varga, 26, from Sankt Aurel: £4.6m, £52k a week | The better player; his club only answers after the deadline, and it is a coin toss |
| The bid | Harbour City, £5.2m for Hallam | The most anyone will ever pay; gone at the deadline |

The sums are tight on purpose. Signing Maddox only fits the wage budget if
Hallam's wage has left it first. Selling Hallam and waiting for Varga may
leave the board with nobody.

### What the board answers for

The board was elected by the supporters and is funded by the bank, and they
want opposite things from this week.

| Judge | What they want | How it moves |
|---|---|---|
| The table | Millfield outside the bottom three on Monday | Three points for a win, one for a draw, in two matches. Five rivals around us play too; their results are drawn once per room |
| Dot Akers, supporters' trust | The captain kept, a Millfield lad playing, the board's word kept, and wins | Trust runs from 0 to 100 and starts at 50. Selling Hallam −14; signing Maddox +5 or Varga +8; selling and signing nobody −6; a promise kept +6, broken −8; a win +10, a draw +1, a defeat −8; loaning Reyes out −3, keeping him +2 |
| Ms Okafor, the bank | £4.1m in the account by Monday | The club starts with £4m. The sale brings £5.2m; Maddox costs £3.8m and Varga £4.6m; the loan on Monday brings £150k or £60k |

Selling the captain satisfies the bank at once, even after either signing,
and leaves the supporters between 30 and 44 of the 50 they need: only results and
a kept promise bring them back. Keeping him keeps the supporters and leaves
the bank £100k short. The one way to close that is Monday's loan, and only
at the full £150k, which Fenwick Town pay if their scout saw Reyes play on
Saturday. So a board that keeps its captain can satisfy the bank by
starting the academy player and then sending him away, which the supporters
do not like either. No route satisfies all three without points.

All three are shown in the lobby, in the boardroom and in each review. Every
proposal carries arrows for the supporters and the bank before anyone votes
("Supporters ▼▼ · Bank ▲▲"): directions, not sizes. When something happens,
Dot Akers says what she thinks of it in the minutes, and on Saturday there is
a banner in the stand that depends on where the trust has got to.

## 3. The board

### Departments

There are four, and every one always has exactly one holder. With two players
each runs two; a latecomer is given one.

| Department | Its question in the first meeting |
|---|---|
| Recruitment | What can the fee buy? |
| Tactics | How do we defend without Hallam? |
| Development | Can one of ours replace him? |
| Analysis | What does Hallam still give us? |

Whatever you run, you have **one vote**.

### Evidence

Each department has **one lead report** at its station: the answer to its
question, in a title and one sentence ("Varga: better, not sure. Better than
Maddox. We only hear after the deadline, and it is about 50–50."). Its other
reports wait behind **More**. Every report:

- has **one sentence worth saying out loud**;
- keeps its **counts** one click away ("won 23 of 39 contested headers"),
  never a bare percentage;
- says there **how solid it is** ("Thin: 5 halves watched. One afternoon
  moves every number").

The staff only know **what has already been played**: our own December
matches, each transfer target at his own club, each opponent against some
other side. Nobody has seen a target in our back four, and nobody has watched
the upcoming match. The reports say so. This is deliberate: the board is
arguing from incomplete, honest evidence, not reading a forecast.

Some reports come with a **clip**: a few seconds of a real past match, played
back exactly.

### Reading is a budget

The game is a conversation, and nobody talks while they are reading. So the
words on screen are counted. The four-person regression script stops at the
same 23 points of a week and counts what each person has in front of them.
Before this pass the total was 17,218 words and the heaviest screen had
1,244; it is now about 6,200 and the heaviest has about 410. The rules that
got it there:

- No sentence explains the interface. A label, a number or a tooltip does.
- A fact is a count before it is a sentence: "Headers 3 of 5", not "He
  contested five headers and won three".
- Anything that is a record and not a decision (the minutes, the league
  table, the match numbers, past votes) is one line that opens.
- The terms of a vote are still exact, and are still in front of every
  voter. They are shorter, not hidden.

### Voting

- A proposal shows the exact action and its exact terms.
- The proposer counts as a yes.
- It passes with 2 of 2, 2 of 3, or 3 of 4. A tie or an expired vote changes
  nothing.
- Who may vote is fixed when the ballot opens. Votes are final.
- One vote at a time. A vote needs at least two members online.
- A ballot lasts 45 seconds in a meeting and 30 seconds during a match.
- A commitment is **checked again at the moment it passes**: the offer may
  have lapsed or the money may no longer be there. It then changes cash,
  roster and deal status together, or not at all.
- Selling and signing are **separate votes**. Doing nothing is always allowed.
- **Only decisions are voted on.** Leaving the meeting and handing in the
  team sheet are a ready check: they happen when every member who is present
  has pressed "Ready". Every vote in the week is about the club.

Every decision is recorded with who proposed it and how each person voted.

## 4. The boardroom

Between matches the board is on its feet in one small pixel-art room. The
server owns where everyone stands, and what you can do follows from it.

| Place | What happens there |
|---|---|
| Your stations (recruitment desk, tactics board, academy board, analyst's desk) | You read your own department's reports |
| Someone else's station | If whoever runs it is standing there with you, they are showing you their reports. When they walk away, you cannot read them |
| The TV | Whoever stands here can put a clip on; whoever stands here watches it. Anyone elsewhere is told a clip is on and offered the walk |
| The meeting table | Shared information (deals, money, promises, the physio), reports people have put on the table, and where proposals are made |

Votes are announced to the whole room and can be cast from anywhere. Walking
wall to wall takes about three seconds.

A report can reach the others three ways: put it on the table, show it at
your station, or simply say it.

### Voice

Sound goes straight between the players' browsers; the game server never
carries it.

- You are heard by **whoever is at your station**. The whole table counts as
  one station. In passing, you hear someone within a few steps.
- **The bell** on the table opens the whole room for twenty seconds.
- **A vote** opens the whole room for as long as it is open.
- **A match** puts everyone in one channel.
- Each browser sends its microphone only to the people who should hear it, so
  a conversation at a desk is not transmitted across the room at all.
- The panel always says who can hear you, shows every microphone's state, and
  shows whether each connection is up.

The intent is that two people can go and work something out at a desk while
two others do the same elsewhere, and that calling everyone back is a
deliberate act.

## 5. The week

```
Lobby -> Meeting -> After the deadline -> Tuesday's match -> Review
      -> Thursday -> Saturday's match -> Review -> Monday -> The week, as the minutes have it
```

The whole thing takes somewhere between 15 and 25 minutes, depending on how much the board talks (a scripted run that only reads and votes takes under 10; `docs/playtests/WETV.md`). "Start on Thursday"
opens a saved week straight after Tuesday for a ten-minute sitting.

### 5.1 The meeting (five minutes)

The clock runs on Harbour City's offer and on the Maddox deal. The board can:

- **Sell Hallam** (£5.2m, frees his £62k a week).
- **Sign Maddox** (blocked, with the reason shown, while the wages do not fit).
- **Promise Reyes a start** on Saturday. A promise goes in the minutes with
  its exact terms and comes back later.
- **Call the deadline** early.

At the deadline, unaccepted offers are gone for good. Then Sankt Aurel give
their answer on Varga, which nobody could know before. If they will sell, the
board has a short window to sign him. When everyone is ready, the board goes
to the match.

### 5.2 Tuesday: Castleton Athletic

The second half, from 1–1 at half-time to the final whistle. The eleven
follows from the meeting: Hallam, or Maddox, or Varga, or Reyes next to
Brennan. The match ends in a result, the result moves the table, and the
supporters say what they made of it.

**How to take the match is the players' choice.** Before kick-off, and at
any time during it, each member picks one of three:

| Pick | What you get | Real time |
|---|---|---|
| Watch it | Full speed whenever a side has the ball near the other's goal, a shot is in the air, a set piece is taken or a vote is open; wound on in between | about 4½ minutes |
| Highlights | Full speed only for what happens in and around the penalty areas | about 2½ minutes |
| Just the result | The match is played out at once; straight to the review | 2 seconds |

The match is shown the way most of those present picked, and a tie goes to
the way that shows more. Everyone sees who picked what. It is the same
football whichever way it is taken: the choice changes what is watched, not
what happens. A board that takes the result gives up its live vote for that
match.

Castleton **press our defenders** when we build up and have a target man
(Brandt) for the long ball. The board has **one live decision**:

| Plan | What it changes |
|---|---|
| Play through the press (how we start) | Short passes from the back. We keep the ball when it works, and lose it near our goal when it does not |
| Go over the press | Long to the centre forward. Their press is skipped; we have to win the header and what drops |

A live vote is an instruction to the players, nothing more. They react one by
one; an organised back line reacts faster.

Recruitment keeps **the notebook** during a match: up to five moments noted,
which come back as clips at the next meeting.

### 5.3 The review

Two columns, kept apart on purpose:

- **You decided**: one short line a decision, with the count and who
  proposed it. "Sold Hallam (3–1, Ana)." "46:15: Go over the press (3–0,
  Ben)."
- **What happened**: one line a goal, as a chain: "80:28 Brandt (CAS) · from
  distance · Hallam lost a header to Tanaka · we were playing short". The
  middle part is only there when something captioned went against us in
  the ten seconds before one of theirs. Then what the live vote did either
  side of itself ("Ball lost in our half: 4 before going long at 61:20, 1
  after"). Then the two centre-backs as counts:

| | Headers | Beaten in behind | Stopped / passed |
|---|---|---|---|
| Hallam | 3 of 5 | 2 of 3 | 1 / 0 |
| Brennan | 4 of 6 | 0 of 1 | 2 / 1 |

The review says what led to what. It never says what a different vote would
have done, because nobody played that match.

Up to six key moments (goals first) can be put back on the TV, with the same
captions they had live. The match numbers (chances, shots, entries, corners,
fouls and cards, offsides) open underneath.

### 5.4 Thursday (four minutes)

The eleven, the money and any promise carry over. There is one place and one
training focus worth arguing about.

- **Each department has one item** at its station. Tactics: Saturday's
  opponent. Development: Reyes. Analysis: one moment from Tuesday to watch
  again. Recruitment: business of its own (below).
- **The physio** is on the table for everyone: who is tired, by how much, and
  where tiredness shows.
- **Your own view first.** Before the board talks, each member is asked
  privately for the centre-backs and training they would pick. It binds
  nobody and nobody else sees it. "No preference" is one click. Voting opens
  when everyone present has answered, or after a minute whatever happens.
- **Selection.** The board can vote one centre-back in for another.
- **Training.** One focus for the week:

| Focus | What it does |
|---|---|
| Recovery | Gives back about three-quarters of what Tuesday took out of the legs |
| Rest defence | The back four stays deeper while we attack and does not step up the moment the ball is lost. Fewer runs in behind; less support for the attack |
| Playing out | Fewer passes given away from the back |

- **The team sheet.** It goes in when everyone present is ready, and that
  ends Thursday. If the promised player is not in it, the promise is broken,
  and the ready check says so before anyone presses.

**Recruitment's Thursday.** If the board sold Hallam and signed nobody, and
Sankt Aurel would have sold, Varga can still be signed until the team sheet
goes in (signing him and picking him are separate votes). Otherwise, Fenwick
Town are sending a scout to watch Reyes on Saturday: what they offer on
Monday depends on whether Thursday's team sheet lets them see him.

### 5.5 Saturday: Northgate

The second half again, from 0–0. Northgate are the opposite problem:
they **sit deep and leave two quick forwards on halfway**. They give us the
ball, and every time we lose it there is a race. Pace at the back and where
the line stands matter far more than on Tuesday.

The live decision is our shape:

| Plan | What it changes |
|---|---|
| Push up and press (how we start) | High line, full-backs forward, press early. More chances for us; more space behind us |
| Drop into a block | Deep line, full-backs home, no high press. Less space behind us; fewer chances for us |

The final review adds two things:

- **Before you talked**: what each member privately wanted, set against what
  the board did, and whether they voted for the change.
- **What was in front of the board when it picked the team**: Tuesday's
  match, the reports on the table, the clips shown, the physio. It says
  plainly that the game does not know which of them moved anyone.

### 5.6 Monday

Fenwick Town make a loan offer for Reyes: £150k if their scout saw him play,
£60k if he did not, plus his wages. The development lead has spoken to him,
and what he says depends on the week: promised and played, promised and left
out, or never promised. Recruitment's notebook from Saturday is at the TV.

Either vote ends the week. How it leaves him is saved for later.

### 5.7 The verdict

The last screen is the week as the minutes have it, under a verdict. Each of
the three judges says whether the board did what they asked: the table by
position, Dot Akers in one of four tempers (from "The trust will stand behind
this board at the AGM" to "The motion of no confidence has its signatures"),
Ms Okafor by the sum. The headline counts them:

| Satisfied | Headline |
|---|---|
| 3 | A week the board can be proud of |
| 2 | The board survives the week |
| 1 | The board is on borrowed time |
| 0 | The board has lost the room |

## 6. The football

The match is a deterministic simulation that runs on the server. The same
seed and the same instructions always produce the same match, which is what
makes exact replays and honest testing possible. Browsers only draw it.

**What it models:** team shape by line height, pressing, tackles, passes to
feet, balls in behind, long balls and crosses with contested headers,
clearances, tired legs, and shots that are scored, held, pushed away,
blocked, hit the woodwork or miss.

**The laws:** kick-offs, throw-ins, goal kicks, corners, fouls and free
kicks with the defenders ten yards back, penalties, yellow cards (a booked
player dives in less), and offside flags for a team-mate a stride beyond the
last defender or a runner who goes too soon. At a corner both sides set up
in the area; a side that breaks leaves its forwards on halfway.

**What a centre-back's attributes do, visibly:**

| Attribute | What you can see and count |
|---|---|
| Pace | Whether he or the runner gets to a ball in behind |
| Heading | Headers won and lost |
| Organisation | How quickly the back four moves together, and how fast a new instruction reaches everyone |

**Opponents are different problems, not different difficulty levels.**
Castleton press and go long. Northgate sit deep and break.

**Fatigue.** Everyone who played on Tuesday is about 2% off their pace on
Saturday, older players more (Hallam about 7 to 9%, depending on how much he ran). Only a recovery week
gives it back.

**Not modelled:** red cards, substitutions, injuries, stoppage time,
advantage, and the first half.

### Watching it

- **A half in ten minutes of football.** The clock on the TV runs 45:00 to
  90:00 from a kick-off. How fast those ten minutes are shown is the
  players' choice (section 5.2): about four and a half minutes, about two
  and a half, or at once. Wound-on stretches are marked "▶▶".
- **The referee is captioned** where it happens: corner, free kick, offside,
  yellow card, penalty. A shot says what became of it: goal, saved, pushed
  away, blocked, off the post, off target.
- Our two centre-backs carry their names on the pitch.
- Each duel is captioned where it happens and listed beside the TV: a header
  won or lost, a race to a ball in behind, a ball lost to the press, a man
  running at a centre-back.
- A ball in behind is described by the side it went down ("on Brennan's
  side"), never as his mistake. The replay is there to judge that.

### Against the real game

`docs/realism-report.md` plays each fixture 200 times and sets what a match
contains beside what the second half of a real top-flight match contains.
Before this pass the engine had no corners, fouls, cards, offsides,
penalties or blocked shots at all. Now, per match and both sides together:

| | A real half | Tuesday | Saturday |
|---|---|---|---|
| Goals | 1.4 to 1.8 | 1.32 | 1.75 |
| Shots | 12.5 to 15.5 | 15.9 | 19.2 |
| On target | 32 to 37% | 38% | 34% |
| Blocked | 24 to 29% | 23% | 30% |
| Corners | 4.5 to 5.5 | 5.1 | 4.8 |
| Fouls | 10 to 12 | 11.5 | 9.3 |
| Yellow cards | 2 to 2.8 | 2.5 | 1.9 |
| Penalties | 0.12 to 0.18 | 0.10 | 0.13 |
| Offsides | 1.5 to 2.2 | 2.5 | 1.6 |
| Tackles won | 9 to 12 | 10.3 | 9.3 |

Of 32 figures, 13 are inside the real range, 14 are within 15% of it and 5
are further off. The five: about twice a real half's headers in both
fixtures (direct football by design, in a week about a centre-back who wins
them), too many shots on Saturday, too few goals per shot on Tuesday, and
too many of Tuesday's goals from set pieces. The passing between chances is
compressed on purpose (about 190 passes where a real half has 450), so
throw-ins and goal kicks are fewer too. The "real half" ranges are round
reference figures from published league averages, not one season's table.

### What the numbers say

A developer tool plays the real fixtures many times with every option
(`docs/balance-report.md`). Nobody inside the game can see it. On engine 5,
over 80 paired runs:

- **Tuesday, with Hallam.** Playing through the press loses the ball in our
  half 5.9 times a match against 4.6 going long, and Castleton's shots
  straight from it are worth about twice as much (0.17 goals a match
  against 0.08). Over the whole match the two plans now come out level:
  Castleton score in 46% of matches either way, and from 1–1 we win about a
  third and lose a little under a third. The vote changes how the match is
  played more than how it ends.
- **Saturday, same partner, pushed up and fresh.** Northgate score in 71% of
  matches against Hallam and 59 to 64% against any of the other three. From
  0–0 we lose 51% with Hallam and 38 to 47% with the others.
- **Saturday, the choices the board really has**, with Tuesday in the legs.
  The inherited pair pushed up with no training wins 13% and loses 60%.
  Reyes next to Brennan, pushed up, after a recovery week wins 27% and loses
  37%. Hallam and Brennan in a block after a recovery week win 22% and lose
  42%.
- **Training.** Behind a high line with Hallam in it, rest defence takes 10
  to 14 points off Northgate's chance of scoring, and recovery takes 5 to 6.
  Rest defence in a block does nothing or hurts.

Two things follow. Thursday's choices move Saturday by more than one match's
luck hides: the worst set-up loses 60% of the time and the best 37%. And
Saturday is hard but no longer close to hopeless: the best set-ups win about
one match in four, where the engine before this one never won more than one
in five. Tuesday's live vote is the weaker of the two decisions on results
alone; that is measured, not tuned, and is the first thing to look at next.

## 7. The rules the design keeps to

These came out of building and testing it, and they are the parts most worth
protecting.

1. **The staff know the past, not the future.** No report uses a fixture
   that has not been played.
2. **A vote grants exactly what it describes.** Plan names say everything
   the plan changes.
3. **The review separates what the board caused from what then happened.**
   It says what led to each goal and what the counts were before and after a
   change of plan. It never says what another vote would have done.
4. **A caption counts; it does not blame.** The engine does not know whose
   fault something was, so the game does not say.
5. **Private views are private and bind nobody**, and no idle or absent seat
   can hold the board up.
6. **A promise has exact terms**, shows up in every vote that affects it, and
   has a consequence.
7. **The server owns the truth**: the match, the money, the votes, and where
   everyone stands.
8. **A vote is for a decision.** Procedure is a ready check.
9. **Somebody in the story cares.** Every decision moves a judge who says so
   in their own voice; the game itself still offers no opinion.
10. **A match ends on the final whistle with a result**, and the result
    counts for something.
11. **How much football to watch is the players' choice**, made together,
    and it never changes the football.
12. **Reading is a budget.** Words on screen are counted on every build.

## 8. What survives, and what is measured

- Everything is saved: decisions, votes, promises, private views, money, both
  elevens, both matches, and whatever stage is in progress. A room comes back
  after a server restart, and saves from older versions are brought forward.
- Each match records the engine version, seed and length it was played with.
  Its numbers are kept for ever; it can be replayed only by the same engine.
- The game counts how long each member spent waiting on someone else and
  which reports they opened, their own and other departments'. "Copy test
  report" puts a whole sitting on the clipboard as text.

## 8a. Languages

A room is played in one language: English, Hebrew or Russian, chosen when
the room is created. A group of friends shares a language, and a room's
minutes, decisions and reports are written once, so the language belongs to
the room and not to each player.

The other languages are the same game said again, not translated: the staff
stay dry, Dot Akers still talks like the stand, the bank is still polite and
cold. Facts, numbers, conditions and the exact terms of a vote are the same
in all three. Names are transliterated and the club stays English, in pounds.
Hebrew pages run right to left, while the pitch, the scoreboard and the
boardroom drawing stay as they are. The words on the pitch are drawn in a
pixel alphabet that has all three scripts.

What is checked by machine: every sentence comes from a phrasebook (a test
plays six weeks with a marked phrasebook and fails on any text that did not
come from it); a whole week in Hebrew and in Russian leaves nothing in
English; the screens of a week in each language hold no word in another
alphabet. What is not: whether it reads well. That needs a reader.

## 9. Not built

- Substitutions, red cards, a first half, and selection beyond the two
  centre-back places.
- Anything after Monday. Reyes's standing, the trust and the table are saved,
  but no second week reads them.
- A calendar beyond this one week.
- A private replay tool for the analyst beyond the flagged moments and clips.
- Sound. There is no crowd, no whistle and no noise for a goal.
- A second decision inside each match, and something only each department
  can do while one is on. Recruitment has the notebook; the others watch.
- A different match each sitting. The fixtures use the same seeds every time,
  so a second evening sees the same football unless the server is started
  with other seeds.
- Votes revealed together. A ballot shows each vote as it is cast, so the
  second voter can follow the first.
- Push-to-talk, a microphone picker, per-person volume, and a relay server
  for networks that block direct voice connections.

## 10. Not yet known

- Whether the Hebrew and the Russian read as written, not translated, to
  people who speak them. I read both and they read naturally to me, but no
  native speaker has gone through every line, and two of the four writing
  passes were cut short before their own final checks.
- Whether a board with this little to read still has enough to argue from,
  or now decides on less than it should.
- Whether people pick "just the result", and whether a week taken that way
  is still a game.
- Whether the football now looks like football to someone who watches it.
  The counts are close to a real half; nobody has judged the movement.
- Whether the three judges pull a real board in different directions, or
  whether everyone just adds up the arrows.
- Whether the wound-on stretches of a match read as football or as a video
  being scrubbed.
- Whether walking over to a friend to show them something feels good.
- Whether one person can talk another round. Every disagreement so far was
  one tester playing two seats.
- Whether voice works on real microphones, headsets, phones and home
  networks. It has only been run with a fake microphone on one machine.
- Whether the football is readable when watched continuously by a person,
  rather than checked in stills.
