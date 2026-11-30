# Engine 4, closed: run QSUB

The first whole week on the fixed engine (the goalkeeper can no longer be tackled in his own area). Scripted, two seats, normal speed, then a server restart and back into the room.

- `RUN QSUB-1796045029697 | captain-decision v2 | save 4 | engine 4 | seeds 20270109/20270112 | spell 240s, deadline 300s, club day 240s | reading 220 wpm`
- `RESULTS QSUB-1796045029697 | Tuesday MIL 2–2 CAS | Saturday MIL 0–0 NOR`
- `RESTART QSUB-1796045029697 | engine 4, save 4 | same results, week, decisions, promise and money after a server restart`

**What this is.** `playtest/two-seats.cjs` on a frozen copy of the build, followed by `playtest/after-restart.cjs`. Each seat reads at a fixed pace before it speaks or votes, and its choices are written into the script. It shows that the week fits its clocks on the final engine and survives a restart. It does not show that a person would be persuaded: for that see `XUSD/`, which was played by hand on the engine before the fix.

**Tactical tuning is frozen at this engine version** for the next milestone (the walkable boardroom and voice). The balance report in `docs/balance-report.md` was generated on engine 4.

## The run, as the script printed it

```
RUN QSUB-1796045029697 | captain-decision v2 | save 4 | engine 4 | seeds 20270109/20270112 | spell 240s, deadline 300s, club day 240s | reading 220 wpm
00:00 Room QSUB. Both read the secretary's handover.
00:23 The meeting opens: five minutes on the clock.
      Ana's desk: 6 reports; first sentences 135 words (37 s); everything 505 words (138 s)
      Ben's desk: 5 reports; first sentences 113 words (31 s); everything 503 words (137 s)
      Time to a recommendation: Ana 76 s, Ben 69 s after the meeting opened
01:39 Ana tables the Maddox deal; Ben tables what Hallam prevents. Each reads the other's first sentence.
      Clock left at the first proposal: 208 s of 300
02:03 Ana proposes selling. Ben votes no: 1–1, Hallam stays.
02:09 They agree on one thing: Reyes is promised Saturday.
      Meeting length: 112 s from opening to the deadline being called
02:35 Tuesday kicks off: four minutes, Hallam in the side, playing through Castleton's press.
06:35 Tuesday ends Millfield 2–2 Castleton Athletic.
      happened: Hallam contested 1 header and won 1; 1 ball went in behind on his side and the runner got to it first.
      happened: Brennan contested 3 headers and won 1; no ball went in behind on his side.
      happened: Castleton Athletic won the ball in our half 1 time, with us playing through their press throughout. None of their shots came within ten seconds of one.
      happened: Castleton Athletic got into our final third 9 times and had 3 shots. We had 2.
      incident: 61:24 Brandt scored for Castleton Athletic.
      incident: 60:57 Dacre scored for Millfield.
      incident: 61:15 Sarr got in behind on Adeyemi's side.
      incident: 61:23 Brandt cut out Pryce's pass in our half.
07:04 Ben puts 61:24 back on the TV: Brandt scored for Castleton Athletic.
      Ana's Thursday desk: 2 items, first sentences 35 words
      Ben's Thursday desk: 2 items, first sentences 35 words
      Time to a Thursday recommendation: 51 s
      Private views before talking: Ana: Hallam + Reyes, recovery (her desk has the promise and the physio's worry). Ben: Hallam + Brennan, rest defence (his desk has Northgate's forwards and Tuesday's moment).
      What Tuesday changed or strengthened: On Tuesday nobody got in behind Hallam and he won his headers, so he keeps his place even though the physio says he is short of pace; the promise costs Brennan his.
08:26 They vote 2–0 to start Reyes instead of Brennan. The promise will be kept.
08:36 Training: train rest defence.
      Thursday length: 84 s
08:45 Saturday kicks off against Northgate.
12:45 Saturday ends Millfield 0–0 Northgate.
      decided: The board voted to start Reyes instead of Brennan (2–0, proposed by Ana).
      decided: It chose to train rest defence (2–0, proposed by Ben).
      decided: The promise to Reyes was kept. Reyes was told he starts. He thanked the board and asked who he is marking.
      happened: Hallam did not contest a header; 1 ball went in behind on his side and it was dealt with.
      happened: Reyes contested 2 headers and won 1; no ball went in behind on his side.
      happened: Northgate got into our final third 10 times and had 5 shots. We had 1.
      before: Ana came in wanting Hallam + Reyes, recovery. The board did something else, and they voted for it: the discussion moved them.
      before: Ben came in wanting Hallam + Brennan, rest defence. The board did something else, and they voted for it: the discussion moved them.
      before: The board played Hallam + Reyes with rest defence.
      Promise: kept: Reyes was told he starts. He thanked the board and asked who he is marking.
12:45 Monday. Ana hears from the player: Reyes wants to stay: "You said I would play and I played. I would rather fight for the shirt here."
      week: In the meeting the board voted to: Promise Reyes a start (2–0, proposed by Ana).
      week: Tuesday: Millfield 2–2 Castleton Athletic.
      week: On Thursday it voted to: Start Reyes instead of Brennan (2–0, proposed by Ana); Train rest defence (2–0, proposed by Ben).
      week: Saturday: Millfield 0–0 Northgate.
      week: The board promised Reyes a start against Northgate. It was kept.
      week: On Monday it voted to: Turn Fenwick Town down (2–0, proposed by Ana).
      week: Reyes stays, and has asked for extra sessions with the defence coach.
      week: The club ends the week with £4m in the bank and a wage bill of £395k a week.
      Whole flow: 13:10 from sitting down to the end of the week
RESULTS QSUB-1796045029697 | Tuesday MIL 2–2 CAS | Saturday MIL 0–0 NOR
RESTART QSUB-1796045029697 | engine 4, save 4 | same results, week, decisions, promise and money after a server restart
```
