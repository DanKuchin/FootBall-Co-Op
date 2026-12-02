# Less to read, a choice of how to watch, and the laws of the game: run WETV

The first whole week on match engine 5, with the three ways to take a match and the shortened screens. Scripted, two seats, normal speed, then a server restart and back into the room.

- `RUN WETV-1796211908537 | captain-decision v2 | save 6 | engine 5 | seeds 20270109/20270112 | spell 600s, deadline 300s, club day 240s | reading 220 wpm`
- `RESULTS WETV-1796211908537 | Tuesday MIL 2–2 CAS | Saturday MIL 1–0 NOR`
- `RESTART WETV-1796211908537 | engine 5, save 6 | same results, week, decisions, promise and money after a server restart`
- `VERDICT WETV-1796211908537 | The board survives the week | supporters 69 of 100`

**What this is.** `playtest/two-seats.cjs` followed by `playtest/after-restart.cjs`. Each seat reads at a fixed pace before it speaks or votes, and its choices are written into the script. It shows that the week fits its clocks and survives a restart. It does not show that a person would enjoy it, that the shorter texts are enough to decide on, or that the football looks right to someone watching.

## What it measured, against the last kept run (DYRA)

| | DYRA (the build before) | WETV (this build) |
|---|---|---|
| Whole week, sitting down to the verdict | 13:20 | 9:44 |
| Words in front of a seat when the meeting opens | 135 and 148 | 30 and 30 |
| Everything on a seat's desk, opened | 369 and 392 words | 318 and 340 words |
| Time to a recommendation after the meeting opened | 63 s and 61 s | 33 s and 29 s |
| Clock left at the first proposal | 218 s of 300 | 248 s of 300 |
| Tuesday's match, real time | 4:28 (the only way to take it) | 4:30, watched in full |
| Saturday's match, real time | 3:33 | 2:18, as highlights |
| What a match is | the last half hour, from 60:00 | the second half, from a kick-off at 45:00 |
| Referee | none | corners, free kicks, offsides, cards, penalties |

The four-person regression run counts the words each person has on screen at the same 23 stops of a week:

| | Before this pass | This build |
|---|---|---|
| Total over 23 stops | 17,218 | 6,219 |
| Heaviest screen | 1,244 (the final review) | 406 (Thursday at the table) |
| First screen | 365 | 160 |
| A desk in the first meeting | 402 | 224 |
| Tuesday's review | 959 | 329 |

## What it looks like now

A desk in the first meeting: one lead report, the rest behind "More".

![A desk](WETV/desk.png)

Before kick-off: everyone picks how to take the match, and sees who picked what.

![How to take the match](WETV/how-to-take-the-match.png)

A shot pushed away for a corner, captioned where it happened.

![A corner](WETV/corner.png)

Tuesday's review: one line a decision, one line a goal, the centre-backs as counts.

![Tuesday's review](WETV/tuesday-review.png)

## What this run showed and did not settle

- **The script's seats decide in half a minute.** That is the reading getting shorter, and it is also a script that never hesitates. Whether a real board with 30 words in front of each member has enough to argue from is not something this run can say.
- **The second seat changed its mind for a reason the screen gave it.** The review listed two runners in behind on Hallam's side; the script's Thursday selection left him out, kept the promise to Reyes, and Saturday was won 1–0 from a free kick. One match proves nothing about the choice.
- **The bank was £100k short again**, because the script always turns the loan down. Accepting it would have satisfied all three judges.
- **Highlights took 2:18**, close to the 2½ minutes the button promises. "Just the result" is covered by a server test (under six real seconds, same score) and by nothing a person has watched.

## The run, as the script printed it

```
RUN WETV-1796211908537 | captain-decision v2 | save 6 | engine 5 | seeds 20270109/20270112 | spell 600s, deadline 300s, club day 240s | reading 220 wpm
00:00 Room WETV. Both read the secretary's handover.
00:08 The meeting opens: five minutes on the clock.
      Ana's desk: 6 reports; shown first 30 words (8 s); every first sentence 93 words; everything 318 words (87 s)
      Ben's desk: 6 reports; shown first 30 words (8 s); every first sentence 110 words; everything 340 words (93 s)
      Time to a recommendation: Ana 33 s, Ben 29 s after the meeting opened
00:45 Ana tables the Maddox deal; Ben tables what Hallam prevents. Each reads the other's first sentence.
      Clock left at the first proposal: 248 s of 300
01:05 Ana proposes selling. Ben votes no: 1–1, Hallam stays.
01:08 They agree on one thing: Reyes is promised Saturday.
      Meeting length: 64 s from opening to the deadline being called
01:27 Tuesday kicks off: the second half, watched in full, Hallam in the side, playing through Castleton's press.
05:57 Tuesday ends Millfield 2–2 Castleton Athletic.
      happened: 48:54 Easton (CAS) · Easton took the ball off Brennan in our half · we were playing short
      happened: 67:45 Dacre (MIL) · header from a cross · we were playing short
      happened: Ball lost in our half: 8 (playing short throughout). Their shots straight from it: 2.
      incident: 48:54 Easton scored for Castleton Athletic.
      incident: 67:45 Dacre scored for Millfield.
      incident: 59:41 Sarr got in behind on Hallam's side.
      incident: 75:38 Moreau ran at Hallam with the ball and went past him.
      incident: 80:28 Sarr got in behind on Hallam's side.
      incident: 48:47 Easton took the ball off Brennan in our half.
06:13 Ben puts 48:54 back on the TV: Easton scored for Castleton Athletic.
      Ana's Thursday desk: 2 items, first sentences 29 words
      Ben's Thursday desk: 2 items, first sentences 27 words
      Time to a Thursday recommendation: 23 s
      Private views before talking: Ana: Hallam + Reyes, recovery (her desk has the promise and the physio's worry). Ben: Hallam + Brennan, rest defence (his desk has Northgate's forwards and Tuesday's moment).
      What Tuesday changed or strengthened: On Tuesday a runner got in behind Hallam, the physio says he is short of pace, and Northgate leave two quick forwards on halfway.
06:59 They vote 2–0 to start Reyes instead of Hallam. The promise will be kept.
07:04 Training: train rest defence.
      Thursday length: 35 s
      How Saturday is taken: highlights
07:05 Saturday kicks off against Northgate, as highlights.
09:23 Saturday ends Millfield 1–0 Northgate.
      decided: Start Reyes instead of Hallam (2–0, Ana).
      decided: Train rest defence (2–0, Ben).
      decided: Promise to Reyes: kept.
      happened: 59:33 Brennan (MIL) · from a free kick · we were pushed up
      Reyes: headers 4 of 6, beaten in behind 0 of 0, stopped / passed 1 / 2
      Brennan: headers 5 of 8, beaten in behind 1 of 1, stopped / passed 3 / 1
      before: Ana wanted Hallam + Reyes, recovery. The board did something else, with their vote: the talk moved them.
      before: Ben wanted Hallam + Brennan, rest defence. The board did something else, with their vote: the talk moved them.
      before: Played: Brennan + Reyes, rest defence.
      Promise: kept: Reyes was told he starts. He thanked the board and asked who he is marking.
09:23 Monday. Ana hears from the player: Reyes wants to stay: "You said I would play, and I played."
      week: In the meeting the board voted to: Promise Reyes a start (2–0, proposed by Ana).
      week: Tuesday: Millfield 2–2 Castleton Athletic.
      week: On Thursday it voted to: Start Reyes instead of Hallam (2–0, proposed by Ana); Train rest defence (2–0, proposed by Ben).
      week: Saturday: Millfield 1–0 Northgate.
      week: Reyes was promised a start against Northgate. It was kept.
      week: On Monday it voted to: Turn Fenwick Town down (2–0, proposed by Ana).
      week: Reyes stays, and has asked for extra sessions with the defence coach.
      week: The club ends the week with £4m in the bank and a wage bill of £395k a week.
      Whole flow: 09:44 from sitting down to the end of the week
RESULTS WETV-1796211908537 | Tuesday MIL 2–2 CAS | Saturday MIL 1–0 NOR
RESTART WETV-1796211908537 | engine 5, save 6 | same results, week, decisions, promise and money after a server restart
VERDICT WETV-1796211908537 | The board survives the week | supporters 69 of 100
      satisfied: The table: Millfield are 2 points above the bottom three.
      satisfied: Dot Akers, supporters' trust: "The trust will stand behind this board at the AGM. Don't waste it."
      not satisfied: Ms Okafor, the bank: "We asked for £4.1m and you have £4m. Next month's wage budget comes down until that is put right."
```
