# Co-op Football Management: the game design, as built

This describes the game as it exists on the branch today, not the original
brief. Where something from the brief is not built, the last section says so.

## 1. The idea in one paragraph

Two to four friends are the board of a football club and run it by vote. Each
of them runs a department and sees evidence the others do not. Nobody controls
a player on the pitch. The board makes a small number of decisions that
matter, watches what the football does with them, and then has to live with
what it decided. The game is the conversation between friends who each know
something different.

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

## 3. The board

### Departments

There are four, and every one always has exactly one holder. With two players
each runs two; a latecomer is given one.

| Department | Its question in the first meeting |
|---|---|
| Recruitment and contracts | What could Hallam's fee actually buy before the deadline? |
| First-team tactics | How would we defend with Hallam, and how without him? |
| Player development | Could someone already at the club take his minutes? |
| Opposition analysis | What does Hallam still prevent, and where do opponents expose him? |

Whatever you run, you have **one vote**.

### Evidence

Each department has its own reports. A report:

- starts with **one sentence worth saying out loud**;
- gives **counts** underneath ("won 23 of 39 contested headers"), never a bare
  percentage;
- says **how solid it is** ("Thin: 5 watched spells. One good or bad
  afternoon moves every number here").

The staff only know **what has already been played**: our own December
matches, each transfer target at his own club, each opponent against some
other side. Nobody has seen a target in our back four, and nobody has watched
the upcoming match. The reports say so. This is deliberate: the board is
arguing from incomplete, honest evidence, not reading a forecast.

Some reports come with a **clip**: a few seconds of a real past match, played
back exactly.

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

The whole thing takes somewhere between 15 and 25 minutes, depending on how much the board talks (a scripted run that only reads and votes takes 13 and a half). "Start on Thursday"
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
board has a short window to sign him.

### 5.2 Tuesday: Castleton Athletic

A four-minute spell, starting at 60:00 and 1–1. The eleven follows from the
meeting: Hallam, or Maddox, or Varga, or Reyes next to Brennan.

Castleton **press our defenders** when we build up and have a target man
(Brandt) for the long ball. The board has **one live decision**:

| Plan | What it changes |
|---|---|
| Play through the press (how we start) | The keeper and defenders pass short. Clean possession when it works; the ball lost near our own goal when it does not |
| Go over the press | They go long to the centre forward. The press is bypassed; we have to win the header and the second ball |

A live vote is an instruction to the players, nothing more. They react one by
one; an organised back line reacts faster.

Recruitment keeps **the notebook** during a match: up to five moments noted,
which come back as clips at the next meeting.

### 5.3 The review

Two columns, kept apart on purpose:

- **What the board decided**: who was sold, who was signed, who played, what
  was instructed, and who proposed each.
- **What happened**: counts only. "Hallam contested 3 headers and won 0."
  It never says why, and never says what a different vote would have done.

Below that, the match's key moments can be put back on the TV, with the same
captions they had live.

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

- **The team sheet.** Handing it in ends Thursday. If the promised player is
  not in it, the promise is broken, and the vote says so before anyone votes.

**Recruitment's Thursday.** If the board sold Hallam and signed nobody, and
Sankt Aurel would have sold, Varga can still be signed until the team sheet
goes in (signing him and picking him are separate votes). Otherwise, Fenwick
Town are sending a scout to watch Reyes on Saturday: what they offer on
Monday depends on whether Thursday's team sheet lets them see him.

### 5.5 Saturday: Northgate

A four-minute spell from 30:00 at 0–0. Northgate are the opposite problem:
they **sit deep and leave two quick forwards on halfway**. They give us the
ball, and every time we lose it there is a race. Pace at the back and where
the line stands matter far more than on Tuesday.

The live decision is our shape:

| Plan | What it changes |
|---|---|
| Push up and press (how we start) | High line, full-backs join the attack, we press to win it back early. More chances for us; more space behind us |
| Drop into a block | Deep line, full-backs stay home, no high press. Less space behind us; fewer chances for us |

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

## 6. The football

The match is a deterministic simulation that runs on the server. The same
seed and the same instructions always produce the same match, which is what
makes exact replays and honest testing possible. Browsers only draw it.

**What it models:** team shape by line height, pressing, tackles, passes to
feet, balls in behind, long balls and crosses with contested headers, shots,
simple restarts, and tired legs.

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

**Left out on purpose so far:** fouls, corners, substitutions. Offside is
handled by players not passing to a team-mate in an offside position.

### Watching it

- Our two centre-backs carry their names on the pitch.
- Each duel is captioned where it happens and listed beside the TV: a header
  won or lost, a race to a ball in behind, a ball lost to the press, a header
  up front.
- A ball in behind is described by the side it went down ("on Brennan's
  side"), never as his mistake. The replay is there to judge that.
- Goals and saves get a banner; captions and banners never cover each other.

### What the numbers say

A developer tool plays the real fixtures many times with every option
(`docs/balance-report.md`). Nobody inside the game can see it. On the current
engine, over 120 paired runs:

- **Tuesday, with Hallam.** Going long halves how often Castleton win the
  ball in our half (2.8 a spell to 1.4) and cuts their chance of scoring from
  29% to 23%, for one point of ours (28% to 27%). Playing short arrives in
  their third under control about 4 times a spell against about 2.5.
- **Saturday, same partner, pushed up.** Northgate score in 41% of spells
  against Hallam and 33 to 35% against any of the other three.
- **Training.** With Hallam pushed up, recovery takes about 6 points off
  their chance of scoring and rest defence 11 to 15. Rest defence hurts in a
  block. Playing out helps mainly in a block.

No option wins everywhere, and most single differences are small next to one
spell's luck. That is intended: the board should be arguing about football,
not finding the answer.

## 7. The rules the design keeps to

These came out of building and testing it, and they are the parts most worth
protecting.

1. **The staff know the past, not the future.** No report uses a fixture
   that has not been played.
2. **A vote grants exactly what it describes.** Plan names say everything
   the plan changes.
3. **The review separates what the board caused from what then happened**,
   and claims no link between them.
4. **A caption counts; it does not blame.** The engine does not know whose
   fault something was, so the game does not say.
5. **Private views are private and bind nobody**, and no idle or absent seat
   can hold the board up.
6. **A promise has exact terms**, shows up in every vote that affects it, and
   has a consequence.
7. **The server owns the truth**: the match, the money, the votes, and where
   everyone stands.

## 8. What survives, and what is measured

- Everything is saved: decisions, votes, promises, private views, money, both
  elevens, both matches, and whatever stage is in progress. A room comes back
  after a server restart, and saves from older versions are brought forward.
- Each match records the engine version, seed and length it was played with.
  Its numbers are kept for ever; it can be replayed only by the same engine.
- The game counts how long each member spent waiting on someone else and
  which reports they opened, their own and other departments'. "Copy test
  report" puts a whole sitting on the clipboard as text.

## 9. Not built

- Substitutions, a half-time, and selection beyond the two centre-back places.
- Anything after Monday. Reyes's standing is saved, but nothing reads it yet.
- A calendar beyond this one week.
- A private replay tool for the analyst beyond the flagged moments and clips.
- Any count or caption for a centre-back being run at and beaten with the
  ball.
- Push-to-talk, a microphone picker, per-person volume, and a relay server
  for networks that block direct voice connections.
- Anything to do in the room besides walk to a station.

## 10. Not yet known

- Whether walking over to a friend to show them something feels good.
- Whether one person can talk another round. Every disagreement so far was
  one tester playing two seats.
- Whether voice works on real microphones, headsets, phones and home
  networks. It has only been run with a fake microphone on one machine.
- Whether the football is readable when watched continuously by a person,
  rather than checked in stills.
