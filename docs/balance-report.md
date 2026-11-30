# Tactical balance report

Run: scenario `captain-decision` v2, match engine 4; 120 paired seeds per row (seed base 20270109 for Tuesday, 20270112 for Saturday, step 7919); spells of 240 s. Every row in a table plays the same 120 seeds, so differences between rows come from the plan, not the luck of the draw.

This is a developer report. It plays the upcoming fixtures with every option, which nobody inside the game can do. "Chances (goals)" is the summed value of the shots per spell. "We score" and "They score" are the chance of at least one goal in the spell. The scoreline columns come from the full spread of goals each side might score from its shots in each run: a plan can raise both sides' chances, so the columns say what that does to the result from a given start. Counts are totals over all runs unless they say "a spell". Differences are given with a 95% interval across seeds.

## Tuesday: Castleton Athletic, who press our build-up

The live decision is how to get out: play through their press, or go over it. Everything else is as the board inherited it.

| Centre-back | Plan | Our chances (goals) | Their chances (goals) | We score | They score | From 0–1 down: draw or better / win | From 1–0 up: still winning | From level: win / lose |
|---|---|---|---|---|---|---|---|---|
| Hallam | play through the press | 0.32 | 0.34 | 28% | 29% | 21% / 3% | 78% | 21% / 22% |
| Hallam | go over the press | 0.31 | 0.26 | 27% | 23% | 22% / 3% | 82% | 22% / 18% |
| Maddox | play through the press | 0.32 | 0.32 | 28% | 27% | 21% / 3% | 79% | 21% / 21% |
| Maddox | go over the press | 0.29 | 0.29 | 25% | 25% | 20% / 3% | 80% | 20% / 20% |
| Varga | play through the press | 0.33 | 0.27 | 29% | 24% | 23% / 3% | 82% | 23% / 18% |
| Varga | go over the press | 0.32 | 0.25 | 28% | 22% | 23% / 3% | 83% | 23% / 17% |
| Reyes | play through the press | 0.34 | 0.30 | 29% | 26% | 23% / 4% | 80% | 23% / 20% |
| Reyes | go over the press | 0.33 | 0.30 | 28% | 26% | 22% / 3% | 80% | 22% / 20% |

| Centre-back | Plan | Times they won it in our half | Their shots within 10 s of that | Our entries to their third | Going long instead of short: we score | they score |
|---|---|---|---|---|---|---|
| Hallam | play through the press | 2.8 a spell | 63 (0.06 goals a spell) | 9.7 a spell |  |  |
| Hallam | go over the press | 1.4 a spell | 16 (0.01 goals a spell) | 10.0 a spell | -0.9 ± 2.7 (not clear of zero) | -5.2 ± 3.2 |
| Maddox | play through the press | 2.8 a spell | 47 (0.05 goals a spell) | 9.9 a spell |  |  |
| Maddox | go over the press | 1.6 a spell | 19 (0.02 goals a spell) | 9.8 a spell | -2.5 ± 2.8 (not clear of zero) | -2.3 ± 3.1 (not clear of zero) |
| Varga | play through the press | 2.4 a spell | 38 (0.04 goals a spell) | 9.8 a spell |  |  |
| Varga | go over the press | 1.6 a spell | 8 (0.01 goals a spell) | 9.6 a spell | -0.7 ± 3.2 (not clear of zero) | -1.4 ± 3.4 (not clear of zero) |
| Reyes | play through the press | 2.6 a spell | 45 (0.05 goals a spell) | 10.0 a spell |  |  |
| Reyes | go over the press | 1.8 a spell | 17 (0.02 goals a spell) | 9.8 a spell | -1.5 ± 2.9 (not clear of zero) | +0.4 ± 3.4 (not clear of zero) |

### What each way out leads to

Every possession that starts in our own third is followed to its end. "Got out" means one of ours had the ball at his feet past halfway (playing short) or brought a long ball under control beyond the centre circle (going long). "Left to beat" is how many of their outfield players were still between the ball and their goal at that moment.

| Centre-back | Plan | Possessions starting in our third | Played short throughout: lost before halfway / got out | After getting out short: reached their third / shots / worth | Left to beat | Long balls from the back: header won / ours next | After a long ball we kept: reached their third / shots / worth | Left to beat |
|---|---|---|---|---|---|---|---|---|
| Hallam | play through the press | 7.7 a spell | 2.1 / 4.5 a spell (69% got out) | 89% / 0.31 each / 0.028 goals each | 3.9 | 0.9 a spell: 66% / 14% | 50% / 0.25 each / 0.031 goals each | 3.2 |
| Hallam | go over the press | 7.2 a spell | 0.4 / 1.2 a spell (76% got out) | 89% / 0.31 each / 0.025 goals each | 3.8 | 5.7 a spell: 62% / 35% | 73% / 0.29 each / 0.027 goals each | 3.5 |
| Maddox | play through the press | 8.0 a spell | 2.2 / 4.7 a spell (68% got out) | 92% / 0.34 each / 0.029 goals each | 3.9 | 0.9 a spell: 74% / 13% | 71% / 0.07 each / 0.008 goals each | 3.4 |
| Maddox | go over the press | 7.8 a spell | 0.4 / 1.0 a spell (70% got out) | 93% / 0.29 each / 0.024 goals each | 3.9 | 6.3 a spell: 65% / 34% | 66% / 0.22 each / 0.020 goals each | 3.4 |
| Varga | play through the press | 7.4 a spell | 1.9 / 4.5 a spell (70% got out) | 91% / 0.31 each / 0.028 goals each | 3.9 | 0.8 a spell: 69% / 21% | 48% / 0.10 each / 0.007 goals each | 3.1 |
| Varga | go over the press | 7.4 a spell | 0.3 / 0.9 a spell (73% got out) | 91% / 0.30 each / 0.028 goals each | 3.8 | 6.1 a spell: 65% / 31% | 66% / 0.25 each / 0.022 goals each | 3.5 |
| Reyes | play through the press | 7.9 a spell | 2.2 / 4.7 a spell (68% got out) | 89% / 0.37 each / 0.033 goals each | 4.0 | 0.8 a spell: 65% / 18% | 53% / 0.18 each / 0.022 goals each | 3.1 |
| Reyes | go over the press | 8.2 a spell | 0.4 / 1.1 a spell (73% got out) | 91% / 0.31 each / 0.028 goals each | 3.9 | 6.6 a spell: 66% / 36% | 70% / 0.23 each / 0.019 goals each | 3.5 |

Headers in the captain's slot (won of contested), playing through / going over: Hallam 170 of 288 / 164 of 276; Maddox 109 of 312 / 127 of 306; Varga 210 of 364 / 171 of 333; Reyes 110 of 342 / 107 of 330.

## Saturday: Northgate, who sit deep and break

### All four centre-backs under identical conditions

Each plays in the captain's slot next to Brennan, fresh, pushed up and pressing, with no training focus.

| Centre-back | Plan | Our chances (goals) | Their chances (goals) | We score | They score | From 0–1 down: draw or better / win | From 1–0 up: still winning | From level: win / lose |
|---|---|---|---|---|---|---|---|---|
| Hallam | push up and press, no focus | 0.21 | 0.53 | 19% | 41% | 12% / 1% | 64% | 12% / 36% |
| Maddox | push up and press, no focus | 0.22 | 0.43 | 20% | 35% | 14% / 1% | 70% | 14% / 30% |
| Varga | push up and press, no focus | 0.21 | 0.40 | 19% | 33% | 14% / 1% | 72% | 14% / 28% |
| Reyes | push up and press, no focus | 0.24 | 0.40 | 21% | 34% | 15% / 2% | 72% | 15% / 28% |

| Centre-back | Balls into his channel | Decided as a race (he or the runner got there) | Races lost | Keeper or a team-mate dealt with it | Ran dead | Chances after a lost race | Worth (goals) |
|---|---|---|---|---|---|---|---|
| Hallam | 578 (4.82 a spell) | 341 | 275 (81% of 341 races) | 116 | 114 | 132 | 17.29 in total |
| Maddox | 131 (1.09 a spell) | 83 | 54 (65% of 83 races) | 33 | 14 | 24 | 2.14 in total |
| Varga | 75 (0.63 a spell) | 51 | 27 (53% of 51 races) | 17 | 7 | 14 | 1.07 in total |
| Reyes | 71 (0.59 a spell) | 42 | 15 (36% of 42 races) | 14 | 14 | 7 | 0.73 in total |

The partner's channel (Brennan) in the same runs:

| Centre-back | Balls into his channel | Decided as a race (he or the runner got there) | Races lost | Keeper or a team-mate dealt with it | Ran dead | Chances after a lost race | Worth (goals) |
|---|---|---|---|---|---|---|---|
| Brennan, next to Hallam | 93 (0.78 a spell) | 50 | 43 (86% of 50 races) | 23 | 16 | 20 | 2.18 in total |
| Brennan, next to Maddox | 307 (2.56 a spell) | 197 | 116 (59% of 197 races) | 49 | 58 | 46 | 4.51 in total |
| Brennan, next to Varga | 233 (1.94 a spell) | 146 | 90 (62% of 146 races) | 30 | 53 | 40 | 4.00 in total |
| Brennan, next to Reyes | 386 (3.22 a spell) | 252 | 144 (57% of 252 races) | 60 | 70 | 60 | 5.40 in total |

In this setup, replacing Hallam next to Brennan reduced Northgate's total chance value by 0.10–0.12 a spell, including the effect of Northgate switching to the other channel.

### Thursday's real choices

Back pairs the board can actually pick, with Tuesday in the legs of everyone who played it.

| Back pair | Plan | Our chances (goals) | Their chances (goals) | We score | They score | From 0–1 down: draw or better / win | From 1–0 up: still winning | From level: win / lose |
|---|---|---|---|---|---|---|---|---|
| Hallam + Brennan | push up and press, no focus | 0.17 | 0.69 | 16% | 51% | 9% / 1% | 55% | 9% / 45% |
| Hallam + Brennan | push up and press, recovery | 0.20 | 0.57 | 18% | 44% | 11% / 1% | 62% | 11% / 38% |
| Hallam + Brennan | push up and press, rest defence | 0.16 | 0.43 | 15% | 35% | 10% / 1% | 69% | 10% / 31% |
| Hallam + Brennan | push up and press, playing out | 0.18 | 0.66 | 17% | 49% | 9% / 1% | 57% | 9% / 43% |
| Hallam + Brennan | drop into a block, no focus | 0.12 | 0.35 | 11% | 30% | 8% / 0% | 73% | 8% / 27% |
| Hallam + Brennan | drop into a block, recovery | 0.18 | 0.32 | 17% | 27% | 13% / 1% | 76% | 13% / 24% |
| Hallam + Brennan | drop into a block, rest defence | 0.12 | 0.48 | 11% | 38% | 7% / 1% | 65% | 7% / 35% |
| Hallam + Brennan | drop into a block, playing out | 0.12 | 0.31 | 11% | 27% | 9% / 0% | 76% | 9% / 24% |
| Hallam + Reyes | push up and press, no focus | 0.19 | 0.61 | 17% | 46% | 11% / 1% | 60% | 11% / 40% |
| Hallam + Reyes | push up and press, recovery | 0.22 | 0.50 | 20% | 40% | 13% / 1% | 66% | 13% / 34% |
| Hallam + Reyes | push up and press, rest defence | 0.17 | 0.43 | 16% | 35% | 11% / 1% | 69% | 11% / 31% |
| Hallam + Reyes | push up and press, playing out | 0.20 | 0.58 | 18% | 45% | 11% / 1% | 61% | 11% / 39% |
| Hallam + Reyes | drop into a block, no focus | 0.13 | 0.38 | 12% | 32% | 9% / 1% | 71% | 9% / 29% |
| Hallam + Reyes | drop into a block, recovery | 0.16 | 0.37 | 15% | 31% | 10% / 1% | 73% | 10% / 27% |
| Hallam + Reyes | drop into a block, rest defence | 0.13 | 0.44 | 12% | 36% | 8% / 1% | 67% | 8% / 33% |
| Hallam + Reyes | drop into a block, playing out | 0.14 | 0.29 | 13% | 26% | 10% / 1% | 77% | 10% / 23% |
| Reyes + Brennan | push up and press, no focus | 0.20 | 0.42 | 18% | 34% | 13% / 1% | 70% | 13% / 30% |
| Reyes + Brennan | push up and press, recovery | 0.21 | 0.42 | 19% | 34% | 13% / 1% | 71% | 13% / 29% |
| Reyes + Brennan | push up and press, rest defence | 0.13 | 0.43 | 12% | 35% | 9% / 1% | 68% | 9% / 32% |
| Reyes + Brennan | push up and press, playing out | 0.17 | 0.43 | 16% | 35% | 11% / 1% | 69% | 11% / 31% |
| Reyes + Brennan | drop into a block, no focus | 0.13 | 0.35 | 12% | 30% | 9% / 1% | 73% | 9% / 27% |
| Reyes + Brennan | drop into a block, recovery | 0.14 | 0.36 | 13% | 30% | 9% / 1% | 73% | 9% / 27% |
| Reyes + Brennan | drop into a block, rest defence | 0.09 | 0.46 | 9% | 37% | 6% / 0% | 65% | 6% / 35% |
| Reyes + Brennan | drop into a block, playing out | 0.14 | 0.32 | 13% | 27% | 10% / 1% | 76% | 10% / 24% |
| Maddox + Brennan | push up and press, no focus | 0.19 | 0.43 | 17% | 35% | 12% / 1% | 69% | 12% / 31% |
| Maddox + Brennan | push up and press, recovery | 0.20 | 0.41 | 18% | 33% | 13% / 1% | 72% | 13% / 28% |
| Maddox + Brennan | push up and press, rest defence | 0.16 | 0.41 | 15% | 34% | 11% / 1% | 70% | 11% / 30% |
| Maddox + Brennan | push up and press, playing out | 0.19 | 0.44 | 17% | 36% | 12% / 1% | 69% | 12% / 31% |
| Maddox + Brennan | drop into a block, no focus | 0.14 | 0.36 | 13% | 31% | 9% / 1% | 72% | 9% / 28% |
| Maddox + Brennan | drop into a block, recovery | 0.15 | 0.36 | 14% | 30% | 10% / 1% | 73% | 10% / 27% |
| Maddox + Brennan | drop into a block, rest defence | 0.11 | 0.44 | 11% | 36% | 7% / 0% | 67% | 7% / 33% |
| Maddox + Brennan | drop into a block, playing out | 0.15 | 0.34 | 14% | 29% | 10% / 1% | 74% | 10% / 26% |

### What each training focus is worth

Change against "no focus" for the same pair, shape and seeds, in percentage points of scoring chance. "Not clear of zero" means the interval includes no difference at all.

| Back pair | Shape | Focus | We score | They score |
|---|---|---|---|---|
| Hallam + Brennan | push up and press | recovery | +2.1 ± 3.0 (not clear of zero) | -6.4 ± 3.9 |
| Hallam + Brennan | push up and press | rest defence | -1.1 ± 2.9 (not clear of zero) | -15.2 ± 3.9 |
| Hallam + Brennan | push up and press | playing out | +0.6 ± 2.8 (not clear of zero) | -1.9 ± 3.8 (not clear of zero) |
| Hallam + Brennan | drop into a block | recovery | +5.7 ± 3.0 | -2.2 ± 3.3 (not clear of zero) |
| Hallam + Brennan | drop into a block | rest defence | -0.0 ± 2.6 (not clear of zero) | +8.7 ± 3.7 |
| Hallam + Brennan | drop into a block | playing out | +0.4 ± 2.3 (not clear of zero) | -2.8 ± 3.4 (not clear of zero) |
| Hallam + Reyes | push up and press | recovery | +2.8 ± 3.2 (not clear of zero) | -6.3 ± 3.7 |
| Hallam + Reyes | push up and press | rest defence | -1.7 ± 3.0 (not clear of zero) | -10.7 ± 3.7 |
| Hallam + Reyes | push up and press | playing out | +0.6 ± 3.1 (not clear of zero) | -1.4 ± 3.8 (not clear of zero) |
| Hallam + Reyes | drop into a block | recovery | +2.8 ± 2.8 | -1.0 ± 3.4 (not clear of zero) |
| Hallam + Reyes | drop into a block | rest defence | +0.4 ± 2.4 (not clear of zero) | +3.7 ± 3.6 |
| Hallam + Reyes | drop into a block | playing out | +1.5 ± 2.4 (not clear of zero) | -6.6 ± 3.2 |
| Reyes + Brennan | push up and press | recovery | +1.2 ± 3.1 (not clear of zero) | -0.0 ± 4.0 (not clear of zero) |
| Reyes + Brennan | push up and press | rest defence | -5.4 ± 3.0 | +1.0 ± 4.1 (not clear of zero) |
| Reyes + Brennan | push up and press | playing out | -2.1 ± 2.7 (not clear of zero) | +1.0 ± 3.8 (not clear of zero) |
| Reyes + Brennan | drop into a block | recovery | +0.7 ± 2.6 (not clear of zero) | +0.7 ± 3.7 (not clear of zero) |
| Reyes + Brennan | drop into a block | rest defence | -3.4 ± 2.5 | +7.7 ± 3.6 |
| Reyes + Brennan | drop into a block | playing out | +1.0 ± 2.6 (not clear of zero) | -2.6 ± 3.5 (not clear of zero) |
| Maddox + Brennan | push up and press | recovery | +1.1 ± 2.8 (not clear of zero) | -1.9 ± 3.8 (not clear of zero) |
| Maddox + Brennan | push up and press | rest defence | -2.1 ± 2.6 (not clear of zero) | -1.3 ± 3.7 (not clear of zero) |
| Maddox + Brennan | push up and press | playing out | +0.2 ± 3.0 (not clear of zero) | +0.5 ± 3.6 (not clear of zero) |
| Maddox + Brennan | drop into a block | recovery | +1.3 ± 2.9 (not clear of zero) | -0.2 ± 3.3 (not clear of zero) |
| Maddox + Brennan | drop into a block | rest defence | -2.1 ± 2.5 (not clear of zero) | +5.1 ± 3.5 |
| Maddox + Brennan | drop into a block | playing out | +0.9 ± 2.6 (not clear of zero) | -1.4 ± 3.2 (not clear of zero) |

The same eleven with fresh legs, for comparison (recovery then has nothing to restore):

| Back pair (fresh) | Plan | Our chances (goals) | Their chances (goals) | We score | They score | From 0–1 down: draw or better / win | From 1–0 up: still winning | From level: win / lose |
|---|---|---|---|---|---|---|---|---|
| Hallam + Brennan | push up and press, no focus | 0.21 | 0.53 | 19% | 41% | 12% / 1% | 64% | 12% / 36% |
| Hallam + Brennan | push up and press, rest defence | 0.19 | 0.43 | 18% | 36% | 12% / 1% | 69% | 12% / 31% |
| Hallam + Brennan | push up and press, playing out | 0.22 | 0.55 | 20% | 43% | 13% / 2% | 63% | 13% / 37% |
| Hallam + Brennan | drop into a block, no focus | 0.16 | 0.35 | 15% | 30% | 11% / 1% | 74% | 11% / 26% |
| Hallam + Brennan | drop into a block, rest defence | 0.14 | 0.48 | 13% | 39% | 8% / 1% | 65% | 8% / 35% |
| Hallam + Brennan | drop into a block, playing out | 0.16 | 0.29 | 15% | 25% | 12% / 1% | 78% | 12% / 22% |
| Hallam + Reyes | push up and press, no focus | 0.20 | 0.55 | 18% | 43% | 11% / 1% | 63% | 11% / 37% |
| Hallam + Reyes | push up and press, rest defence | 0.18 | 0.42 | 17% | 35% | 12% / 1% | 70% | 12% / 30% |
| Hallam + Reyes | push up and press, playing out | 0.22 | 0.54 | 20% | 42% | 13% / 1% | 64% | 13% / 36% |
| Hallam + Reyes | drop into a block, no focus | 0.16 | 0.35 | 15% | 29% | 11% / 1% | 74% | 11% / 26% |
| Hallam + Reyes | drop into a block, rest defence | 0.16 | 0.45 | 14% | 36% | 10% / 1% | 68% | 10% / 32% |
| Hallam + Reyes | drop into a block, playing out | 0.19 | 0.31 | 17% | 27% | 13% / 1% | 77% | 13% / 23% |

### Where their chances come from

Hallam + Brennan, tired. If closing the channel only moved the danger somewhere else, it shows here.

| Plan | After a ball in behind | After winning it in our half | Headers from crosses | From 22 m or more | Other open play | All |
|---|---|---|---|---|---|---|
| push up and press, no focus | 245 shots, 0.24 a spell | 69 shots, 0.07 a spell | 77 shots, 0.09 a spell | 53 shots, 0.02 a spell | 252 shots, 0.28 a spell | 0.69 |
| push up and press, recovery | 179 shots, 0.18 a spell | 57 shots, 0.06 a spell | 72 shots, 0.08 a spell | 46 shots, 0.02 a spell | 224 shots, 0.23 a spell | 0.57 |
| push up and press, rest defence | 30 shots, 0.03 a spell | 56 shots, 0.06 a spell | 74 shots, 0.08 a spell | 35 shots, 0.01 a spell | 243 shots, 0.25 a spell | 0.43 |
| push up and press, playing out | 213 shots, 0.21 a spell | 58 shots, 0.06 a spell | 68 shots, 0.08 a spell | 53 shots, 0.02 a spell | 268 shots, 0.29 a spell | 0.66 |
| drop into a block, no focus | 3 shots, 0.00 a spell | 73 shots, 0.07 a spell | 46 shots, 0.04 a spell | 34 shots, 0.01 a spell | 251 shots, 0.22 a spell | 0.35 |
| drop into a block, recovery | 1 shots, 0.00 a spell | 67 shots, 0.06 a spell | 39 shots, 0.03 a spell | 36 shots, 0.01 a spell | 246 shots, 0.21 a spell | 0.32 |
| drop into a block, rest defence | 0 shots, 0.00 a spell | 113 shots, 0.11 a spell | 42 shots, 0.03 a spell | 36 shots, 0.01 a spell | 351 shots, 0.32 a spell | 0.48 |
| drop into a block, playing out | 0 shots, 0.00 a spell | 58 shots, 0.06 a spell | 56 shots, 0.04 a spell | 28 shots, 0.01 a spell | 237 shots, 0.20 a spell | 0.31 |

### Which plan for which scoreline

- **Hallam + Brennan.** 1–0 up, the plan most likely to still be winning at the end is *drop into a block, recovery* (76%). 0–1 down, the plan most likely to get at least a draw is *drop into a block, recovery* (13%; the 1–0-up plan gets there 13% of the time). From level, the best balance of winning and losing is *drop into a block, recovery* (win 13%, lose 24%). **One plan wins both arguments for this pair.**
- **Hallam + Reyes.** 1–0 up, the plan most likely to still be winning at the end is *drop into a block, playing out* (77%). 0–1 down, the plan most likely to get at least a draw is *push up and press, recovery* (13%; the 1–0-up plan gets there 10% of the time). From level, the best balance of winning and losing is *drop into a block, playing out* (win 10%, lose 23%).
- **Reyes + Brennan.** 1–0 up, the plan most likely to still be winning at the end is *drop into a block, playing out* (76%). 0–1 down, the plan most likely to get at least a draw is *push up and press, recovery* (13%; the 1–0-up plan gets there 10% of the time). From level, the best balance of winning and losing is *drop into a block, playing out* (win 10%, lose 24%).
- **Maddox + Brennan.** 1–0 up, the plan most likely to still be winning at the end is *drop into a block, playing out* (74%). 0–1 down, the plan most likely to get at least a draw is *push up and press, recovery* (13%; the 1–0-up plan gets there 10% of the time). From level, the best balance of winning and losing is *push up and press, recovery* (win 13%, lose 28%).

