# The week with a result: run DYRA

The first whole week on the build that has ten-minute matches ending on the final whistle, the table, the supporters and the bank, goal stories in the review, and the ready check. Scripted, two seats, normal speed, then a server restart and back into the room.

- `RUN DYRA-1796204603435 | captain-decision v2 | save 6 | engine 4 | seeds 20270109/20270112 | spell 600s, deadline 300s, club day 240s | reading 220 wpm`
- `RESULTS DYRA-1796204603435 | Tuesday MIL 3–2 CAS | Saturday MIL 0–2 NOR`
- `RESTART DYRA-1796204603435 | engine 4, save 6 | same results, week, decisions, promise and money after a server restart`
- `VERDICT DYRA-1796204603435 | The board survives the week | supporters 60 of 100`

**What this is.** `playtest/two-seats.cjs` followed by `playtest/after-restart.cjs`. Each seat reads at a fixed pace before it speaks or votes, and its choices are written into the script. It shows that the week fits its clocks and survives a restart. It does not show that a person would enjoy it or be persuaded by anything.

## What it measured, against the last kept run (QSUB)

| | QSUB (four-minute spells) | DYRA (this build) |
|---|---|---|
| Whole week, sitting down to the verdict | 13:10 | 13:20 |
| Tuesday's match, real time | 4:00 | 4:28 |
| Saturday's match, real time | 4:00 | 3:33 |
| Football simulated per match | 4 minutes | 10 minutes, shown as 60:00 to 90:00 |
| Goals in the week | 2 (both in the first 90 seconds of Tuesday) | 5 |
| How the matches ended | "The passage has ended" after four minutes: two draws | Full time: a win and a defeat |
| First-meeting reading for a seat, everything opened | 505 and 503 words | 369 and 392 words |
| First-meeting reading for a seat, as first shown | all of it | the first sentences: 135 and 148 words |
| Time to a recommendation after the meeting opened | 76 s and 69 s | 63 s and 61 s |
| Leaving the meeting, handing in the team sheet | two votes | two ready checks |

The week takes the same time as before and has two and a half times the football in it.

## The verdict

![The verdict after a restart](DYRA/verdict-after-restart.png)

This board kept its captain, promised Reyes a start and kept the promise, beat Castleton, lost to Northgate, and turned the loan down. The table and the supporters were satisfied; the bank was £100k short. Fenwick Town's scout had seen Reyes on Saturday, so their offer on Monday was the full £150k: accepting it would have satisfied the bank and cost three points of trust, leaving the supporters at 55 and the board with all three. The script turns the loan down every time; nobody in this run was weighing that.

## Tuesday's review

![Tuesday's review](DYRA/tuesday-review.png)

## What was wrong in this run

- **The script's own reasoning was false once.** Before Thursday's selection it printed "On Tuesday nobody got in behind Hallam". The review on the screen at that moment said three balls went in behind on his side and the runner got to two. The script was looking in the minutes for that caption and the caption is in the review. It has been fixed to read the review; the line is left in the transcript below as printed.
- **One goal story reads oddly.** "68:09 Ilori scored for Northgate after they won the ball in our half. Just before it: Reyes won a header against Kovac." Both halves are true and the second does not explain the first: the last captioned moment before a goal is not always what led to it.
- **Saturday is hard.** The balance report on ten-minute matches says the set-up this board chose (Hallam and Reyes, pushed up, rest defence) loses from 0–0 a little over half the time and wins about one in seven.

## The run, as the script printed it

```
RUN DYRA-1796204603435 | captain-decision v2 | save 6 | engine 4 | seeds 20270109/20270112 | spell 600s, deadline 300s, club day 240s | reading 220 wpm
00:00 Room DYRA. Both read the secretary's handover.
00:23 The meeting opens: five minutes on the clock.
      Ana's desk: 6 reports; first sentences 135 words (37 s); everything 369 words (101 s)
      Ben's desk: 6 reports; first sentences 148 words (40 s); everything 392 words (107 s)
      Time to a recommendation: Ana 63 s, Ben 61 s after the meeting opened
01:29 Ana tables the Maddox deal; Ben tables what Hallam prevents. Each reads the other's first sentence.
      Clock left at the first proposal: 218 s of 300
01:53 Ana proposes selling. Ben votes no: 1–1, Hallam stays.
01:59 They agree on one thing: Reyes is promised Saturday.
      Meeting length: 102 s from opening to the deadline being called
02:20 Tuesday kicks off: the last half hour, Hallam in the side, playing through Castleton's press.
06:48 Tuesday ends Millfield 3–2 Castleton Athletic.
      happened: 62:51 Dacre scored for Millfield after we won the ball in their half. We were playing through their press.
      happened: 64:13 Brandt scored for Castleton Athletic after they won the ball in our half. Just before it: Brandt cut out Pryce's pass in our half. We were playing through their press.
      happened: 79:51 Lindqvist scored for Millfield from open play. We were playing through their press.
      happened: Hallam contested 3 headers and won 2; 3 balls went in behind on his side and the runner got to 2 first.
      happened: Brennan contested 11 headers and won 7; 1 ball went in behind on his side and the runner got to it first; he took the ball off a man running at him twice.
      happened: Castleton Athletic won the ball in our half 3 times, with us playing through their press throughout. 1 of their shots came within ten seconds of one.
      happened: Castleton Athletic got into our final third 21 times and had 7 shots. We had 11.
      incident: 64:13 Brandt scored for Castleton Athletic.
      incident: 62:51 Dacre scored for Millfield.
      incident: 79:51 Lindqvist scored for Millfield.
      incident: 63:45 Sarr got in behind on Adeyemi's side.
      incident: 65:21 Sarr got in behind on Hallam's side.
      incident: 64:11 Brandt cut out Pryce's pass in our half.
07:40 Ben puts 64:13 back on the TV: Brandt scored for Castleton Athletic.
      Ana's Thursday desk: 2 items, first sentences 46 words
      Ben's Thursday desk: 2 items, first sentences 35 words
      Time to a Thursday recommendation: 61 s
      Private views before talking: Ana: Hallam + Reyes, recovery (her desk has the promise and the physio's worry). Ben: Hallam + Brennan, rest defence (his desk has Northgate's forwards and Tuesday's moment).
      What Tuesday changed or strengthened: On Tuesday nobody got in behind Hallam and he won his headers, so he keeps his place even though the physio says he is short of pace; the promise costs Brennan his.
09:12 They vote 2–0 to start Reyes instead of Brennan. The promise will be kept.
09:22 Training: train rest defence.
      Thursday length: 86 s
09:22 Saturday kicks off against Northgate.
12:55 Saturday ends Millfield 0–2 Northgate.
      decided: The board voted to start Reyes instead of Brennan (2–0, proposed by Ana).
      decided: It chose to train rest defence (2–0, proposed by Ben).
      decided: The promise to Reyes was kept. Reyes was told he starts. He thanked the board and asked who he is marking.
      happened: 68:09 Ilori scored for Northgate after they won the ball in our half. Just before it: Reyes won a header against Kovac. We were pushed up and pressing.
      happened: 85:00 Ilori scored for Northgate from open play. We were pushed up and pressing.
      happened: Hallam contested 5 headers and won 3; no ball went in behind on his side.
      happened: Reyes contested 8 headers and won 6; no ball went in behind on his side; an opponent ran at him with the ball and went past once; he took the ball off a man running at him once.
      happened: Northgate got into our final third 24 times and had 8 shots. We had 5.
      before: Ana came in wanting Hallam + Reyes, recovery. The board did something else, and they voted for it: the discussion moved them.
      before: Ben came in wanting Hallam + Brennan, rest defence. The board did something else, and they voted for it: the discussion moved them.
      before: The board played Hallam + Reyes with rest defence.
      Promise: kept: Reyes was told he starts. He thanked the board and asked who he is marking.
12:56 Monday. Ana hears from the player: Reyes wants to stay: "You said I would play and I played. I would rather fight for the shirt here."
      week: In the meeting the board voted to: Promise Reyes a start (2–0, proposed by Ana).
      week: Tuesday: Millfield 3–2 Castleton Athletic.
      week: On Thursday it voted to: Start Reyes instead of Brennan (2–0, proposed by Ana); Train rest defence (2–0, proposed by Ben).
      week: Saturday: Millfield 0–2 Northgate.
      week: The board promised Reyes a start against Northgate. It was kept.
      week: On Monday it voted to: Turn Fenwick Town down (2–0, proposed by Ana).
      week: Reyes stays, and has asked for extra sessions with the defence coach.
      week: The club ends the week with £4m in the bank and a wage bill of £395k a week.
      Whole flow: 13:20 from sitting down to the end of the week
RESULTS DYRA-1796204603435 | Tuesday MIL 3–2 CAS | Saturday MIL 0–2 NOR
RESTART DYRA-1796204603435 | engine 4, save 6 | same results, week, decisions, promise and money after a server restart
VERDICT DYRA-1796204603435 | The board survives the week | supporters 60 of 100
      satisfied: The table: Millfield are 2 points above the bottom three.
      satisfied: Dot Akers, supporters' trust: "You get the benefit of the doubt, and there will be questions at the AGM."
      not satisfied: Ms Okafor, the bank: "We asked for £4.1m and you have £4m. Next month's wage budget comes down until that is put right."
```
