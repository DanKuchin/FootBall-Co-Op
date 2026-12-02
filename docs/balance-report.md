# Tactical balance report

Run: scenario `captain-decision` v2, match engine 4; 80 paired seeds per row (seed base 20270109 for Tuesday, 20270112 for Saturday, step 7919); spells of 600 s. Every row in a table plays the same 80 seeds, so differences between rows come from the plan, not the luck of the draw.

This is a developer report. It plays the upcoming fixtures with every option, which nobody inside the game can do. "Chances (goals)" is the summed value of the shots per spell. "We score" and "They score" are the chance of at least one goal in the spell. The scoreline columns come from the full spread of goals each side might score from its shots in each run: a plan can raise both sides' chances, so the columns say what that does to the result from a given start. Counts are totals over all runs unless they say "a spell". Differences are given with a 95% interval across seeds.

## Tuesday: Castleton Athletic, who press our build-up

The live decision is how to get out: play through their press, or go over it. Everything else is as the board inherited it.

| Centre-back | Plan | Our chances (goals) | Their chances (goals) | We score | They score | From 0–1 down: draw or better / win | From 1–0 up: still winning | From level: win / lose |
|---|---|---|---|---|---|---|---|---|
| Hallam | play through the press | 0.86 | 0.88 | 58% | 58% | 33% / 11% | 66% | 33% / 34% |
| Hallam | go over the press | 0.79 | 0.74 | 55% | 53% | 34% / 11% | 69% | 34% / 31% |
| Maddox | play through the press | 0.87 | 0.80 | 59% | 55% | 35% / 12% | 69% | 35% / 31% |
| Maddox | go over the press | 0.78 | 0.72 | 53% | 51% | 33% / 11% | 69% | 33% / 31% |
| Varga | play through the press | 0.85 | 0.69 | 58% | 50% | 37% / 12% | 73% | 37% / 27% |
| Varga | go over the press | 0.80 | 0.66 | 56% | 48% | 36% / 12% | 73% | 36% / 27% |
| Reyes | play through the press | 0.91 | 0.78 | 60% | 54% | 37% / 13% | 70% | 37% / 30% |
| Reyes | go over the press | 0.82 | 0.78 | 57% | 54% | 34% / 11% | 69% | 34% / 31% |

| Centre-back | Plan | Times they won it in our half | Their shots within 10 s of that | Our entries to their third | Going long instead of short: we score | they score |
|---|---|---|---|---|---|---|
| Hallam | play through the press | 6.9 a spell | 102 (0.17 goals a spell) | 24.4 a spell |  |  |
| Hallam | go over the press | 3.8 a spell | 31 (0.04 goals a spell) | 24.3 a spell | -3.1 ± 3.3 (not clear of zero) | -5.8 ± 4.3 |
| Maddox | play through the press | 7.2 a spell | 90 (0.14 goals a spell) | 25.1 a spell |  |  |
| Maddox | go over the press | 3.9 a spell | 35 (0.04 goals a spell) | 24.1 a spell | -5.4 ± 3.9 | -4.0 ± 4.1 (not clear of zero) |
| Varga | play through the press | 6.3 a spell | 85 (0.14 goals a spell) | 24.8 a spell |  |  |
| Varga | go over the press | 3.9 a spell | 20 (0.02 goals a spell) | 24.0 a spell | -2.0 ± 3.7 (not clear of zero) | -1.2 ± 4.7 (not clear of zero) |
| Reyes | play through the press | 6.9 a spell | 83 (0.13 goals a spell) | 25.2 a spell |  |  |
| Reyes | go over the press | 4.1 a spell | 30 (0.04 goals a spell) | 23.8 a spell | -3.0 ± 3.6 (not clear of zero) | +0.7 ± 4.4 (not clear of zero) |

### What each way out leads to

Every possession that starts in our own third is followed to its end. "Got out" means one of ours had the ball at his feet past halfway (playing short) or brought a long ball under control beyond the centre circle (going long). "Left to beat" is how many of their outfield players were still between the ball and their goal at that moment.

| Centre-back | Plan | Possessions starting in our third | Played short throughout: lost before halfway / got out | After getting out short: reached their third / shots / worth | Left to beat | Long balls from the back: header won / ours next | After a long ball we kept: reached their third / shots / worth | Left to beat |
|---|---|---|---|---|---|---|---|---|
| Hallam | play through the press | 19.6 a spell | 5.6 / 11.8 a spell (68% got out) | 90% / 0.33 each / 0.030 goals each | 3.9 | 2.1 a spell: 67% / 14% | 57% / 0.30 each / 0.039 goals each | 3.3 |
| Hallam | go over the press | 18.6 a spell | 1.1 / 2.9 a spell (74% got out) | 94% / 0.37 each / 0.031 goals each | 3.8 | 14.7 a spell: 68% / 34% | 70% / 0.26 each / 0.023 goals each | 3.5 |
| Maddox | play through the press | 19.8 a spell | 5.5 / 11.8 a spell (68% got out) | 92% / 0.36 each / 0.032 goals each | 3.9 | 2.4 a spell: 72% / 13% | 73% / 0.12 each / 0.011 goals each | 3.4 |
| Maddox | go over the press | 19.7 a spell | 1.1 / 2.7 a spell (72% got out) | 94% / 0.31 each / 0.027 goals each | 3.8 | 15.9 a spell: 62% / 34% | 65% / 0.21 each / 0.020 goals each | 3.5 |
| Varga | play through the press | 19.1 a spell | 5.2 / 11.7 a spell (69% got out) | 93% / 0.34 each / 0.031 goals each | 3.9 | 2.0 a spell: 66% / 22% | 51% / 0.20 each / 0.016 goals each | 3.1 |
| Varga | go over the press | 18.8 a spell | 1.0 / 2.7 a spell (73% got out) | 93% / 0.34 each / 0.031 goals each | 3.8 | 15.3 a spell: 61% / 35% | 68% / 0.24 each / 0.021 goals each | 3.5 |
| Reyes | play through the press | 20.0 a spell | 5.7 / 12.0 a spell (68% got out) | 89% / 0.36 each / 0.033 goals each | 3.9 | 2.2 a spell: 65% / 15% | 67% / 0.26 each / 0.024 goals each | 3.2 |
| Reyes | go over the press | 20.1 a spell | 1.0 / 3.0 a spell (75% got out) | 92% / 0.33 each / 0.031 goals each | 3.8 | 16.3 a spell: 66% / 35% | 69% / 0.26 each / 0.022 goals each | 3.5 |

Headers in the captain's slot (won of contested), playing through / going over: Hallam 260 of 422 / 269 of 451; Maddox 191 of 533 / 208 of 505; Varga 304 of 548 / 281 of 525; Reyes 193 of 574 / 165 of 522.

## Saturday: Northgate, who sit deep and break

### All four centre-backs under identical conditions

Each plays in the captain's slot next to Brennan, fresh, pushed up and pressing, with no training focus.

| Centre-back | Plan | Our chances (goals) | Their chances (goals) | We score | They score | From 0–1 down: draw or better / win | From 1–0 up: still winning | From level: win / lose |
|---|---|---|---|---|---|---|---|---|
| Hallam | push up and press, no focus | 0.56 | 1.45 | 43% | 77% | 15% / 3% | 41% | 15% / 59% |
| Maddox | push up and press, no focus | 0.58 | 1.08 | 44% | 67% | 20% / 5% | 52% | 20% / 48% |
| Varga | push up and press, no focus | 0.51 | 1.02 | 40% | 64% | 18% / 4% | 52% | 18% / 48% |
| Reyes | push up and press, no focus | 0.57 | 1.01 | 44% | 64% | 20% / 5% | 54% | 20% / 46% |

| Centre-back | Balls into his channel | Decided as a race (he or the runner got there) | Races lost | Keeper or a team-mate dealt with it | Ran dead | Chances after a lost race | Worth (goals) |
|---|---|---|---|---|---|---|---|
| Hallam | 985 (12.31 a spell) | 608 | 498 (82% of 608 races) | 194 | 177 | 249 | 31.89 in total |
| Maddox | 215 (2.69 a spell) | 140 | 82 (59% of 140 races) | 52 | 22 | 37 | 3.37 in total |
| Varga | 160 (2.00 a spell) | 104 | 50 (48% of 104 races) | 34 | 22 | 28 | 2.27 in total |
| Reyes | 125 (1.56 a spell) | 70 | 29 (41% of 70 races) | 22 | 33 | 17 | 1.85 in total |

The partner's channel (Brennan) in the same runs:

| Centre-back | Balls into his channel | Decided as a race (he or the runner got there) | Races lost | Keeper or a team-mate dealt with it | Ran dead | Chances after a lost race | Worth (goals) |
|---|---|---|---|---|---|---|---|
| Brennan, next to Hallam | 166 (2.08 a spell) | 106 | 83 (78% of 106 races) | 37 | 23 | 40 | 3.96 in total |
| Brennan, next to Maddox | 494 (6.17 a spell) | 324 | 195 (60% of 324 races) | 74 | 95 | 85 | 8.69 in total |
| Brennan, next to Varga | 399 (4.99 a spell) | 260 | 141 (54% of 260 races) | 53 | 86 | 53 | 5.30 in total |
| Brennan, next to Reyes | 615 (7.69 a spell) | 392 | 201 (51% of 392 races) | 110 | 111 | 80 | 7.24 in total |

In this setup, replacing Hallam next to Brennan reduced Northgate's total chance value by 0.37–0.44 a spell, including the effect of Northgate switching to the other channel.

### Thursday's real choices

Back pairs the board can actually pick, with Tuesday in the legs of everyone who played it.

| Back pair | Plan | Our chances (goals) | Their chances (goals) | We score | They score | From 0–1 down: draw or better / win | From 1–0 up: still winning | From level: win / lose |
|---|---|---|---|---|---|---|---|---|
| Hallam + Brennan | push up and press, no focus | 0.44 | 1.63 | 36% | 81% | 9% / 2% | 32% | 9% / 68% |
| Hallam + Brennan | push up and press, recovery | 0.49 | 1.56 | 39% | 80% | 11% / 2% | 36% | 11% / 64% |
| Hallam + Brennan | push up and press, rest defence | 0.40 | 1.15 | 32% | 69% | 13% / 3% | 44% | 13% / 56% |
| Hallam + Brennan | push up and press, playing out | 0.49 | 1.57 | 39% | 80% | 11% / 2% | 35% | 11% / 65% |
| Hallam + Brennan | drop into a block, no focus | 0.33 | 0.95 | 28% | 62% | 13% / 2% | 49% | 13% / 51% |
| Hallam + Brennan | drop into a block, recovery | 0.45 | 0.88 | 36% | 59% | 18% / 4% | 55% | 18% / 45% |
| Hallam + Brennan | drop into a block, rest defence | 0.27 | 1.20 | 23% | 71% | 9% / 1% | 39% | 9% / 61% |
| Hallam + Brennan | drop into a block, playing out | 0.36 | 0.86 | 31% | 58% | 15% / 3% | 54% | 15% / 46% |
| Hallam + Reyes | push up and press, no focus | 0.47 | 1.51 | 37% | 79% | 11% / 2% | 36% | 11% / 64% |
| Hallam + Reyes | push up and press, recovery | 0.58 | 1.38 | 44% | 76% | 15% / 4% | 43% | 15% / 57% |
| Hallam + Reyes | push up and press, rest defence | 0.42 | 1.14 | 35% | 68% | 14% / 3% | 46% | 14% / 54% |
| Hallam + Reyes | push up and press, playing out | 0.52 | 1.47 | 40% | 78% | 13% / 3% | 39% | 13% / 61% |
| Hallam + Reyes | drop into a block, no focus | 0.32 | 0.95 | 27% | 62% | 12% / 2% | 49% | 12% / 51% |
| Hallam + Reyes | drop into a block, recovery | 0.41 | 0.95 | 34% | 62% | 16% / 3% | 52% | 16% / 48% |
| Hallam + Reyes | drop into a block, rest defence | 0.29 | 1.03 | 25% | 64% | 11% / 2% | 46% | 11% / 54% |
| Hallam + Reyes | drop into a block, playing out | 0.36 | 0.80 | 30% | 55% | 16% / 3% | 56% | 16% / 44% |
| Reyes + Brennan | push up and press, no focus | 0.48 | 1.09 | 38% | 66% | 17% / 4% | 49% | 17% / 51% |
| Reyes + Brennan | push up and press, recovery | 0.52 | 1.03 | 41% | 65% | 19% / 4% | 52% | 19% / 48% |
| Reyes + Brennan | push up and press, rest defence | 0.34 | 1.13 | 29% | 68% | 12% / 2% | 44% | 12% / 56% |
| Reyes + Brennan | push up and press, playing out | 0.48 | 1.07 | 38% | 67% | 17% / 4% | 49% | 17% / 51% |
| Reyes + Brennan | drop into a block, no focus | 0.32 | 0.95 | 27% | 61% | 13% / 2% | 49% | 13% / 51% |
| Reyes + Brennan | drop into a block, recovery | 0.37 | 0.91 | 31% | 60% | 15% / 3% | 52% | 15% / 48% |
| Reyes + Brennan | drop into a block, rest defence | 0.26 | 1.17 | 23% | 70% | 8% / 1% | 39% | 8% / 61% |
| Reyes + Brennan | drop into a block, playing out | 0.40 | 0.77 | 33% | 54% | 18% / 3% | 59% | 18% / 41% |
| Maddox + Brennan | push up and press, no focus | 0.49 | 1.16 | 39% | 69% | 16% / 3% | 47% | 16% / 53% |
| Maddox + Brennan | push up and press, recovery | 0.53 | 1.07 | 42% | 66% | 18% / 4% | 51% | 18% / 49% |
| Maddox + Brennan | push up and press, rest defence | 0.39 | 1.13 | 32% | 68% | 13% / 3% | 45% | 13% / 55% |
| Maddox + Brennan | push up and press, playing out | 0.51 | 1.12 | 40% | 67% | 17% / 4% | 49% | 17% / 51% |
| Maddox + Brennan | drop into a block, no focus | 0.36 | 0.93 | 30% | 61% | 14% / 2% | 51% | 14% / 49% |
| Maddox + Brennan | drop into a block, recovery | 0.39 | 0.90 | 32% | 59% | 16% / 3% | 54% | 16% / 46% |
| Maddox + Brennan | drop into a block, rest defence | 0.28 | 1.09 | 25% | 67% | 10% / 1% | 43% | 10% / 57% |
| Maddox + Brennan | drop into a block, playing out | 0.38 | 0.85 | 32% | 58% | 16% / 3% | 55% | 16% / 45% |

### What each training focus is worth

Change against "no focus" for the same pair, shape and seeds, in percentage points of scoring chance. "Not clear of zero" means the interval includes no difference at all.

| Back pair | Shape | Focus | We score | They score |
|---|---|---|---|---|
| Hallam + Brennan | push up and press | recovery | +3.6 ± 4.6 (not clear of zero) | -1.4 ± 2.5 (not clear of zero) |
| Hallam + Brennan | push up and press | rest defence | -3.4 ± 5.1 (not clear of zero) | -12.4 ± 2.9 |
| Hallam + Brennan | push up and press | playing out | +3.1 ± 3.9 (not clear of zero) | -1.3 ± 2.8 (not clear of zero) |
| Hallam + Brennan | drop into a block | recovery | +8.4 ± 4.9 | -3.3 ± 3.7 (not clear of zero) |
| Hallam + Brennan | drop into a block | rest defence | -4.3 ± 4.6 (not clear of zero) | +8.2 ± 3.0 |
| Hallam + Brennan | drop into a block | playing out | +2.8 ± 4.6 (not clear of zero) | -4.2 ± 4.2 |
| Hallam + Reyes | push up and press | recovery | +7.1 ± 4.4 | -3.1 ± 2.6 |
| Hallam + Reyes | push up and press | rest defence | -2.7 ± 4.4 (not clear of zero) | -10.3 ± 3.1 |
| Hallam + Reyes | push up and press | playing out | +3.2 ± 4.5 (not clear of zero) | -0.7 ± 2.8 (not clear of zero) |
| Hallam + Reyes | drop into a block | recovery | +7.3 ± 4.8 | -0.2 ± 3.7 (not clear of zero) |
| Hallam + Reyes | drop into a block | rest defence | -1.8 ± 4.7 (not clear of zero) | +2.3 ± 4.1 (not clear of zero) |
| Hallam + Reyes | drop into a block | playing out | +3.2 ± 4.5 (not clear of zero) | -6.7 ± 3.7 |
| Reyes + Brennan | push up and press | recovery | +2.9 ± 4.3 (not clear of zero) | -1.0 ± 4.1 (not clear of zero) |
| Reyes + Brennan | push up and press | rest defence | -9.4 ± 4.4 | +1.9 ± 4.2 (not clear of zero) |
| Reyes + Brennan | push up and press | playing out | +0.3 ± 3.8 (not clear of zero) | +0.7 ± 3.8 (not clear of zero) |
| Reyes + Brennan | drop into a block | recovery | +3.9 ± 4.1 (not clear of zero) | -1.0 ± 4.0 (not clear of zero) |
| Reyes + Brennan | drop into a block | rest defence | -4.6 ± 3.5 | +8.2 ± 3.2 |
| Reyes + Brennan | drop into a block | playing out | +5.9 ± 4.5 | -7.3 ± 4.1 |
| Maddox + Brennan | push up and press | recovery | +2.6 ± 4.1 (not clear of zero) | -3.2 ± 4.2 (not clear of zero) |
| Maddox + Brennan | push up and press | rest defence | -7.5 ± 4.3 | -0.7 ± 3.4 (not clear of zero) |
| Maddox + Brennan | push up and press | playing out | +1.2 ± 4.5 (not clear of zero) | -1.7 ± 3.3 (not clear of zero) |
| Maddox + Brennan | drop into a block | recovery | +1.8 ± 4.2 (not clear of zero) | -1.8 ± 3.5 (not clear of zero) |
| Maddox + Brennan | drop into a block | rest defence | -5.4 ± 3.2 | +6.0 ± 3.5 |
| Maddox + Brennan | drop into a block | playing out | +1.7 ± 3.9 (not clear of zero) | -3.1 ± 4.2 (not clear of zero) |

The same eleven with fresh legs, for comparison (recovery then has nothing to restore):

| Back pair (fresh) | Plan | Our chances (goals) | Their chances (goals) | We score | They score | From 0–1 down: draw or better / win | From 1–0 up: still winning | From level: win / lose |
|---|---|---|---|---|---|---|---|---|
| Hallam + Brennan | push up and press, no focus | 0.56 | 1.45 | 43% | 77% | 15% / 3% | 41% | 15% / 59% |
| Hallam + Brennan | push up and press, rest defence | 0.49 | 1.15 | 39% | 69% | 16% / 4% | 47% | 16% / 53% |
| Hallam + Brennan | push up and press, playing out | 0.57 | 1.39 | 43% | 76% | 16% / 4% | 42% | 16% / 58% |
| Hallam + Brennan | drop into a block, no focus | 0.45 | 0.86 | 36% | 58% | 19% / 4% | 56% | 19% / 44% |
| Hallam + Brennan | drop into a block, rest defence | 0.35 | 1.16 | 30% | 69% | 11% / 2% | 43% | 11% / 57% |
| Hallam + Brennan | drop into a block, playing out | 0.50 | 0.75 | 39% | 53% | 22% / 5% | 62% | 22% / 38% |
| Hallam + Reyes | push up and press, no focus | 0.56 | 1.33 | 43% | 75% | 16% / 4% | 44% | 16% / 56% |
| Hallam + Reyes | push up and press, rest defence | 0.49 | 1.06 | 39% | 66% | 17% / 4% | 50% | 17% / 50% |
| Hallam + Reyes | push up and press, playing out | 0.54 | 1.33 | 42% | 74% | 15% / 3% | 44% | 15% / 56% |
| Hallam + Reyes | drop into a block, no focus | 0.42 | 0.87 | 34% | 58% | 17% / 3% | 55% | 17% / 45% |
| Hallam + Reyes | drop into a block, rest defence | 0.37 | 1.09 | 31% | 66% | 13% / 2% | 46% | 13% / 54% |
| Hallam + Reyes | drop into a block, playing out | 0.46 | 0.73 | 37% | 52% | 21% / 5% | 62% | 21% / 38% |

### Where their chances come from

Hallam + Brennan, tired. If closing the channel only moved the danger somewhere else, it shows here.

| Plan | After a ball in behind | After winning it in our half | Headers from crosses | From 22 m or more | Other open play | All |
|---|---|---|---|---|---|---|
| push up and press, no focus | 407 shots, 0.60 a spell | 99 shots, 0.15 a spell | 111 shots, 0.20 a spell | 92 shots, 0.05 a spell | 386 shots, 0.64 a spell | 1.63 |
| push up and press, recovery | 313 shots, 0.48 a spell | 98 shots, 0.16 a spell | 131 shots, 0.22 a spell | 72 shots, 0.04 a spell | 413 shots, 0.66 a spell | 1.56 |
| push up and press, rest defence | 55 shots, 0.07 a spell | 108 shots, 0.17 a spell | 154 shots, 0.27 a spell | 55 shots, 0.03 a spell | 398 shots, 0.61 a spell | 1.15 |
| push up and press, playing out | 362 shots, 0.53 a spell | 93 shots, 0.15 a spell | 105 shots, 0.18 a spell | 88 shots, 0.04 a spell | 411 shots, 0.67 a spell | 1.57 |
| drop into a block, no focus | 5 shots, 0.01 a spell | 128 shots, 0.19 a spell | 86 shots, 0.10 a spell | 55 shots, 0.03 a spell | 465 shots, 0.63 a spell | 0.95 |
| drop into a block, recovery | 1 shots, 0.00 a spell | 129 shots, 0.19 a spell | 77 shots, 0.09 a spell | 63 shots, 0.03 a spell | 429 shots, 0.57 a spell | 0.88 |
| drop into a block, rest defence | 0 shots, 0.00 a spell | 207 shots, 0.32 a spell | 73 shots, 0.08 a spell | 54 shots, 0.03 a spell | 577 shots, 0.76 a spell | 1.20 |
| drop into a block, playing out | 0 shots, 0.00 a spell | 120 shots, 0.17 a spell | 93 shots, 0.11 a spell | 46 shots, 0.02 a spell | 422 shots, 0.55 a spell | 0.86 |

### Which plan for which scoreline

- **Hallam + Brennan.** 1–0 up, the plan most likely to still be winning at the end is *drop into a block, recovery* (55%). 0–1 down, the plan most likely to get at least a draw is *drop into a block, recovery* (18%; the 1–0-up plan gets there 18% of the time). From level, the best balance of winning and losing is *drop into a block, recovery* (win 18%, lose 45%). **One plan wins both arguments for this pair.**
- **Hallam + Reyes.** 1–0 up, the plan most likely to still be winning at the end is *drop into a block, playing out* (56%). 0–1 down, the plan most likely to get at least a draw is *drop into a block, playing out* (16%; the 1–0-up plan gets there 16% of the time). From level, the best balance of winning and losing is *drop into a block, playing out* (win 16%, lose 44%). **One plan wins both arguments for this pair.**
- **Reyes + Brennan.** 1–0 up, the plan most likely to still be winning at the end is *drop into a block, playing out* (59%). 0–1 down, the plan most likely to get at least a draw is *push up and press, recovery* (19%; the 1–0-up plan gets there 18% of the time). From level, the best balance of winning and losing is *drop into a block, playing out* (win 18%, lose 41%).
- **Maddox + Brennan.** 1–0 up, the plan most likely to still be winning at the end is *drop into a block, playing out* (55%). 0–1 down, the plan most likely to get at least a draw is *push up and press, recovery* (18%; the 1–0-up plan gets there 16% of the time). From level, the best balance of winning and losing is *drop into a block, playing out* (win 16%, lose 45%).

