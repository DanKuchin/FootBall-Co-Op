# Recorded two-seat week: run XUSD

> **Pre-fix recording.** This run was played on match engine 3, before the goalkeeper defect it exposed was fixed. Tuesday's 1–2 includes a goal that engine 4 does not allow (a forward tackling the goalkeeper in his own area). It is kept as the evidence of how that defect was found, not as a picture of the current game. The first run on the fixed engine is `docs/playtests/QSUB.md`.

**Run** `XUSD-1795990266605` · scenario `captain-decision` v2 · save format 4 · match engine 3 · seeds 48151623 (Tuesday) / 42108642 (Saturday), neither played before · spell 240 s, deadline 300 s, club day 240 s · normal speed, no restart, no pause.

**Result** Tuesday MIL 1–2 CAS · Saturday MIL 1–1 NOR. Duration 11 min 49 s from sitting down to the end of the week.

**How it was played.** Two browser seats (Ana: recruitment + development; Ben: tactics + analysis) held open by `playtest/live-seats.cjs`. One agent played both by hand: it read each seat's screen as text, looked at the TV in bursts of six pictures over about ten seconds, and clicked. Nothing was scripted in advance. The review, the developer statistics and the balance report were not consulted during play. Each decision was written down before it was made; those notes are in the timeline below, unedited.

## What is kept

| File | What it is |
|---|---|
| `ana.mp4`, `ben.mp4` | Each seat's screen for the whole run (960 px wide, 15 frames a second, no sound) |
| `timeline.json` | Every command and every note, with the time it happened |
| `room.save.json` | The room's save at the end of the week (seat tokens removed). Engine 3: it opens in later versions, which keep its numbers but will not replay its matches |
| `t1-ben.jpg`, `t5-ben.jpg`, `t6-ana.jpg` | Tuesday as it was watched: the opening, the moment before the vote, the vote landing |
| `02-ana-build-up-vote.jpg` | The build-up vote as the other seat saw it |
| `03-ben-tuesday-review.jpg`, `t10-goal-replay.jpg` | Tuesday's review and the replay of the goal |
| `s5-goal-replay.jpg` | Saturday's goal against, replayed |

## Was there enough to recommend a plan?

**Tuesday's build-up vote: enough to choose, not enough to know afterwards.** The tactics report said what Castleton do and what each plan gives up, and the panel beside the TV repeated it in one sentence each. Live, the two early giveaways were captioned on the pitch with names (Brennan to Brandt at 60:04, Adeyemi to Sarr at 60:10), so the thing the vote is about could be seen without the review. The cost of going long was visible within twelve seconds of the vote: three headers lost up front, each captioned. What one spell cannot do is confirm the choice. Castleton won the ball in our half twice in the 112 seconds before the vote and three times in the 128 after; the balance report (engine 4, 120 seeds) puts the real difference with Hallam in the side at about 2.8 a spell against 1.4, which is smaller than one spell's luck. The review reports the two counts and claims nothing, which is right.

**The vote itself rested partly on a defect.** What tipped it was a Castleton forward standing on our goalkeeper as he held the ball. Replaying the save afterwards showed why that mattered: at 63:16 Brandt took the ball off the goalkeeper two seconds after a save and scored. A goalkeeper holding the ball in his own area cannot be tackled. This is fixed in engine 4 with a test; this run was played on engine 3 and its Tuesday result includes that goal.

**Identifying Brennan and following him: yes.** His name stays on him. Three sequences were followed live: 60:03 to 60:04 (loses the first header to Brandt, wins the ball back, passes it straight to Brandt), 61:15 and 62:49 (headers lost to Brandt). The review's count (4 headers, won 1) matched what had been counted from the pitch, as did Hallam's (3, won 0).

**What decided Saturday's selection: three sources, each with a different piece.** Tuesday's football supplied the evidence about the defenders (Hallam 0 of 3 in the air, Brennan 1 of 4, nothing in behind either of them). Written down before opening Thursday's desk, that evidence alone gave: Hallam stays, Reyes for Brennan, unsure whether 0 of 3 was a bad night. The Northgate report (two forwards left on halfway) and the physio (Hallam about 7% short of his pace) are what changed the view of Hallam; the result on Tuesday changed nothing by itself. Brennan kept his place because nothing on Thursday's desk says Northgate play in the air and nobody had got in behind on his side. Ana's seat reached the same pair from a different desk (the promise, Reyes fresh, Hallam's headers). The final review now lists these sources separately and does not say which of them moved anyone.

**Saturday put the pair under a pressure the game cannot yet describe.** Nothing went in behind either centre-back. The goal against came from Ilori carrying the ball at both of them and scoring from the edge of the area. The replay shows it clearly; the review has no count and no caption for a defender being run at, so "what happened" says nothing about the one thing that went wrong.

**Role reports.** The press report (tactics, Tuesday) and the Northgate report (tactics, Thursday) each changed a decision. The analyst's Thursday item pointed at the goalkeeper goal, which said nothing about the back four. Recruitment's Thursday item ("nothing is on the table") gave that seat nothing to argue from.

## Problems found, and what was done

| Found | Status |
|---|---|
| A forward can tackle the goalkeeper in his own area and score | Fixed (engine 4), with a test that fails without the fix |
| The promise vote said Reyes starts "the next match"; it means Saturday | Fixed: the terms now name Saturday's opponent and say "not tonight's" |
| The review said "The board voted to keep Hallam (1–1, proposed by Ana)" when Ana had proposed selling him | Fixed: "A proposal to sell Hallam was not approved (1–1, proposed by Ana)" |
| The goal replay started about four seconds before the goal, too late to see how the scorer got there | Fixed: goals now replay from nine seconds before |
| Thursday's Northgate report compared them with Castleton using a number that pointed the other way (4.1 balls in behind a spell against 5.0) | Fixed: the comparison is only made when it holds; otherwise the report says what is actually different |
| A result banner (SAVED, OFF TARGET) can cover a duel caption for a second | Not fixed |
| No caption or count for a centre-back being dribbled past | Not built |
| Recruitment has nothing to say on Thursday | Not changed |

## What this run cannot show

- One agent played both seats. The seats disagreed once (the sale, 1–1), because their desks pointed different ways. After that they agreed. Whether one person can talk another round was not tested.
- The matches were watched as stills in bursts, not as continuous video: about 40% of Tuesday and under 20% of Saturday. Saturday's goal against was missed live and seen only on the replay. The recordings exist; the agent cannot watch them.
- One run. Nothing here says how often Tuesday is this readable.

## Timeline

Times are from sitting down. "Thought" rows were written before the action that follows them.

| At | Seat | What |
|---|---|---|
| 00:07 | Ana | clicked "Take Recruitment" |
| 00:07 | Ana | clicked "Take Development" |
| 00:07 | Ana | clicked "Open the meeting" |
| 00:22 | Ana | **Thought:** Read my six first sentences. Leaning: sell (the fee will never be better) and sign Maddox today; Reyes is too thin to be the plan. Want to hear what we lose without Hallam. |
| 00:22 | Ben | opened a report (tac-press) |
| 00:22 | Ben | opened a report (ana-prevents) |
| 00:34 | Ben | **Thought:** Read my five first sentences and opened two. Leaning: keep him. Castleton go long to Brandt tonight and Hallam wins the first header 6 in 10; nobody has seen this back four without him. Noted for the match: they press, we start by playing through it. |
| 00:34 | Ana | put a report on the table (rec-firm) |
| 00:34 | Ben | put a report on the table (ana-prevents) |
| 00:34 | Ana | clicked "Sell Hallam to Harbour City" |
| 00:34 | Ben | looked at the screen (01-ben-sale-vote.png) |
| 00:34 | Ben | clicked "Vote no" |
| 00:34 | Ana | clicked "Promise Reyes a start" |
| 00:43 | Ben | **Thought:** The promise vote says Reyes starts "the next match". I read that as tonight; the development report said Saturday. Voting yes on the Saturday reading. |
| 00:43 | Ben | clicked "Vote yes" |
| 00:43 | Ben | clicked "Call the deadline now" |
| 00:44 | Ana | clicked "Vote yes" |
| 00:59 | Ana | clicked "End the meeting and go to the match" |
| 00:59 | Ben | clicked "Vote yes" |
| 01:07 | Ben | clicked "Kick off" |
| 01:19 | Ben | watched the match from 60:00 to 60:10 (t1-ben.png) |
| 01:44 | Ana | watched the match from 60:24 to 60:36 (t2-ana.png) |
| 02:03 | Ben | watched the match from 60:44 to 60:55 (t3-ben.png) |
| 02:15 | Ben | **Thought:** 60:55. Two balls lost in our half in the first ten seconds (Brennan to Brandt, Adeyemi to Sarr), neither became a shot. Since then we have played out cleanly and Dacre had a header saved. Their one chance came from a ball in behind on Soto side and Hallam losing the header after it, not from the press. Staying with playing through; one more loss near our goal and I propose going long. |
| 02:26 | Ana | watched the match from 61:07 to 61:18 (t4-ana.png) |
| 02:46 | Ben | watched the match from 61:27 to 61:37 (t5-ben.png) |
| 02:58 | Ben | **Thought:** 61:38. Brandt has now had two efforts from the middle of our box and a Castleton forward is standing on Pryce as he tries to play out. That is the picture the plan panel warned about. Proposing: go over the press. |
| 02:58 | Ben | clicked "Propose: Go over the press" |
| 02:59 | Ana | looked at the screen (02-ana-build-up-vote.png) |
| 02:59 | Ana | **Thought:** I saw Brennan and Adeyemi give it away early and Dacre win one of two up front. The terms say what we give up (the header and the second ball). Voting yes. |
| 02:59 | Ana | clicked "Vote yes" |
| 03:11 | Ana | watched the match from 61:52 to 62:03 (t6-ana.png) |
| 03:32 | Ben | watched the match from 62:13 to 62:24 (t7-ben.png) |
| 03:54 | Ana | watched the match from 62:35 to 62:45 (t8-ana.png) |
| 04:12 | Ben | watched the match from 62:55 to 63:04 (t9-ben.png) |
| 05:15 | Ben | looked at the screen (03-ben-tuesday-review.png) |
| 05:24 | Ben | **Thought:** Review matches what I counted live: Hallam lost all three headers I saw him go for, Brennan won one of four. Going long did not stop them winning it in our half (2 before, 3 after) and cost us three headers up front straight away. Putting the goal back on the TV. |
| 05:24 | Ben | put the first listed moment back on the TV |
| 05:39 | Ana | watched the match from 64:00 to 64:00 (t10-goal-replay.png) |
| 06:06 | Ana | **Thought:** Watched the goal again. Pryce had the ball with Brandt standing on him; a second later it is 1-2 and the caption says only BRANDT WINS IT HIGH. I cannot tell from the replay whether Pryce was tackled or his kick was charged down. The clip starts about four seconds before the goal, which is not enough to see how Brandt got there. |
| 06:06 | Ben | **Thought:** Before Thursday, from the football alone: Hallam did not win a header tonight (0 of 3, all against Brandt, at 60:46, 62:18 and 63:36) and that is the one thing he is kept for. Brennan won 1 of 4. Nobody got in behind either of them; the one ball in behind was on Soto side. My pair for Saturday before reading anything: Reyes for Brennan (the promise has to be kept and Brennan was no better than Hallam in the air), Hallam stays only because nobody has seen the line without him. Unsure: whether 0 of 3 is a bad night or the real Hallam, and whether Northgate even play in the air. |
| 06:06 | Ana | clicked "On to Thursday: pick the team for Saturday" |
| 06:18 | Ana | chose Centre-backs: Brennan + Reyes |
| 06:18 | Ana | clicked "Lodge my view" |
| 06:18 | Ana | **Thought:** My view, privately: Brennan + Reyes, no preference on training. Hallam is kept for his heading and lost all three tonight; Reyes is fresh, quick and promised. Nothing on my desk tells me what to train. |
| 06:29 | Ben | chose Centre-backs: Brennan + Reyes |
| 06:29 | Ben | chose Training: restDefence |
| 06:29 | Ben | clicked "Lodge my view" |
| 06:29 | Ben | **Thought:** Thursday desk changed my mind. Before reading I had Hallam staying. Northgate leave two quick forwards on halfway, the physio has Hallam 7% short of his pace, and he won nothing in the air on Tuesday: the reason to keep him did not show up and the reason to drop him is what Saturday is about. My view, privately: Brennan + Reyes, rest defence. |
| 06:29 | Ben | opened a report (day-tac) |
| 06:40 | Ben | put a report on the table (day-tac) |
| 06:40 | Ana | put a report on the table (day-dev) |
| 06:40 | Ana | clicked "Start Reyes instead of Hallam" |
| 06:40 | Ben | looked at the screen (04-ben-selection-vote.png) |
| 06:41 | Ben | clicked "Vote yes" |
| 06:41 | Ben | clicked "Train rest defence" |
| 06:41 | Ana | **Thought:** Training: I had no view. With Hallam out, the physio says recovery would mostly help Marlow and Dacre. Ben has the Northgate report and wants rest defence; its terms say what it costs going forward. Voting yes. |
| 06:41 | Ana | clicked "Vote yes" |
| 06:41 | Ana | clicked "Hand in the team sheet" |
| 06:41 | Ben | clicked "Vote yes" |
| 06:50 | Ana | clicked "Kick off" |
| 07:01 | Ana | watched the match from 30:00 to 30:09 (s1-ana.png) |
| 07:45 | Ben | watched the match from 30:43 to 30:54 (s2-ben.png) |
| 08:37 | Ana | watched the match from 31:36 to 31:45 (s3-ana.png) |
| 08:48 | Ben | **Thought:** 31:46, 0-0. Shape decision: staying pushed up. Nobody has got in behind Brennan or Reyes, Reyes has won one header of two against Ilori, and we have the ball in their half. What we lack is a way through: three crosses, three headers lost by Lindqvist to their centre-backs. Dropping into a block would give that territory up for nothing I can see. |
| 09:49 | Ben | watched the match from 32:48 to 32:57 (s4-ben.png) |
| 09:57 | Ben | **Thought:** 32:57, 0-1. We are already pushed up and now need a goal: no vote to propose. I did not see the goal live (I was looking away for 50 seconds); I will ask for it on the TV afterwards. |
| 11:06 | Ben | put the first listed moment back on the TV |
| 11:21 | Ana | watched the match from 32:40 to 34:00 (s5-goal-replay.png) |
| 11:36 | Ana | **Thought:** Goal replay: Ilori carried the ball straight at Reyes and Brennan, both next to him, and scored from the edge of the area. Nobody was beaten for pace and nothing went in behind, so the review counts say nothing about it; there is no caption for a defender being run at. I can see it happened in front of both of them. I cannot see which of them should have stopped him. |
| 11:36 | Ana | clicked "On to Monday: an offer has come in" |
| 11:45 | Ana | put a report on the table (mon-dev) |
| 11:45 | Ana | clicked "Turn Fenwick Town down" |
| 11:46 | Ben | clicked "Vote yes" |
| 11:48 | Ben | looked at the screen (05-ben-week-end.png) |
