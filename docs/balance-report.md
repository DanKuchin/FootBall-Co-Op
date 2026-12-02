# Tactical balance report

Run: scenario `captain-decision` v2, match engine 5; 80 paired seeds per row (seed base 20270109 for Tuesday, 20270112 for Saturday, step 7919); spells of 600 s. Every row in a table plays the same 80 seeds, so differences between rows come from the plan, not the luck of the draw.

This is a developer report. It plays the upcoming fixtures with every option, which nobody inside the game can do. "Chances (goals)" is the summed value of the shots per spell. "We score" and "They score" are the chance of at least one goal in the spell. The scoreline columns come from the full spread of goals each side might score from its shots in each run: a plan can raise both sides' chances, so the columns say what that does to the result from a given start. Counts are totals over all runs unless they say "a spell". Differences are given with a 95% interval across seeds.

## Tuesday: Castleton Athletic, who press our build-up

The live decision is how to get out: play through their press, or go over it. Everything else is as the board inherited it.

| Centre-back | Plan | Our chances (goals) | Their chances (goals) | We score | They score | From 0–1 down: draw or better / win | From 1–0 up: still winning | From level: win / lose |
|---|---|---|---|---|---|---|---|---|
| Hallam | play through the press | 0.71 | 0.62 | 50% | 46% | 33% / 11% | 72% | 33% / 28% |
| Hallam | go over the press | 0.64 | 0.62 | 48% | 46% | 31% / 8% | 71% | 31% / 29% |
| Maddox | play through the press | 0.75 | 0.60 | 53% | 45% | 35% / 11% | 74% | 35% / 26% |
| Maddox | go over the press | 0.66 | 0.48 | 49% | 38% | 35% / 10% | 77% | 35% / 23% |
| Varga | play through the press | 0.74 | 0.55 | 52% | 42% | 36% / 11% | 76% | 36% / 24% |
| Varga | go over the press | 0.74 | 0.49 | 52% | 39% | 37% / 12% | 78% | 37% / 22% |
| Reyes | play through the press | 0.70 | 0.62 | 51% | 45% | 34% / 10% | 72% | 34% / 28% |
| Reyes | go over the press | 0.68 | 0.49 | 50% | 38% | 35% / 10% | 77% | 35% / 23% |

| Centre-back | Plan | Times they won it in our half | Their shots within 10 s of that | Our entries to their third | Going long instead of short: we score | they score |
|---|---|---|---|---|---|---|
| Hallam | play through the press | 5.9 a spell | 128 (0.17 goals a spell) | 23.8 a spell |  |  |
| Hallam | go over the press | 4.6 a spell | 80 (0.08 goals a spell) | 23.6 a spell | -2.3 ± 5.7 (not clear of zero) | -0.1 ± 4.7 (not clear of zero) |
| Maddox | play through the press | 5.5 a spell | 118 (0.17 goals a spell) | 24.8 a spell |  |  |
| Maddox | go over the press | 3.9 a spell | 46 (0.05 goals a spell) | 24.7 a spell | -4.4 ± 4.6 (not clear of zero) | -7.0 ± 5.2 |
| Varga | play through the press | 5.1 a spell | 123 (0.16 goals a spell) | 25.5 a spell |  |  |
| Varga | go over the press | 3.9 a spell | 60 (0.05 goals a spell) | 23.6 a spell | -0.5 ± 5.2 (not clear of zero) | -3.3 ± 5.1 (not clear of zero) |
| Reyes | play through the press | 5.9 a spell | 115 (0.15 goals a spell) | 24.4 a spell |  |  |
| Reyes | go over the press | 3.7 a spell | 49 (0.05 goals a spell) | 24.0 a spell | -1.1 ± 5.6 (not clear of zero) | -6.9 ± 5.1 |

### What each way out leads to

Every possession that starts in our own third is followed to its end. "Got out" means one of ours had the ball at his feet past halfway (playing short) or brought a long ball under control beyond the centre circle (going long). "Left to beat" is how many of their outfield players were still between the ball and their goal at that moment.

| Centre-back | Plan | Possessions starting in our third | Played short throughout: lost before halfway / got out | After getting out short: reached their third / shots / worth | Left to beat | Long balls from the back: header won / ours next | After a long ball we kept: reached their third / shots / worth | Left to beat |
|---|---|---|---|---|---|---|---|---|
| Hallam | play through the press | 18.6 a spell | 5.1 / 11.7 a spell (70% got out) | 88% / 0.36 each / 0.029 goals each | 3.8 | 1.6 a spell: 67% / 19% | 58% / 0.17 each / 0.012 goals each | 3.1 |
| Hallam | go over the press | 19.4 a spell | 1.9 / 3.5 a spell (65% got out) | 88% / 0.33 each / 0.029 goals each | 3.7 | 14.0 a spell: 65% / 33% | 71% / 0.23 each / 0.021 goals each | 3.5 |
| Maddox | play through the press | 18.9 a spell | 5.0 / 12.1 a spell (71% got out) | 89% / 0.34 each / 0.029 goals each | 3.8 | 1.6 a spell: 61% / 20% | 56% / 0.20 each / 0.018 goals each | 3.0 |
| Maddox | go over the press | 19.0 a spell | 1.5 / 3.1 a spell (67% got out) | 93% / 0.33 each / 0.028 goals each | 3.7 | 14.4 a spell: 64% / 35% | 72% / 0.31 each / 0.025 goals each | 3.5 |
| Varga | play through the press | 17.9 a spell | 4.3 / 12.0 a spell (73% got out) | 88% / 0.36 each / 0.029 goals each | 3.8 | 1.4 a spell: 73% / 17% | 47% / 0.26 each / 0.021 goals each | 3.3 |
| Varga | go over the press | 18.7 a spell | 1.6 / 3.0 a spell (66% got out) | 91% / 0.39 each / 0.028 goals each | 3.6 | 14.2 a spell: 66% / 37% | 69% / 0.27 each / 0.023 goals each | 3.5 |
| Reyes | play through the press | 19.3 a spell | 5.2 / 12.2 a spell (70% got out) | 88% / 0.37 each / 0.030 goals each | 3.8 | 1.8 a spell: 66% / 23% | 67% / 0.18 each / 0.011 goals each | 3.3 |
| Reyes | go over the press | 19.2 a spell | 1.3 / 3.1 a spell (70% got out) | 89% / 0.40 each / 0.033 goals each | 3.7 | 14.8 a spell: 65% / 35% | 69% / 0.23 each / 0.018 goals each | 3.5 |

Headers in the captain's slot (won of contested), playing through / going over: Hallam 256 of 379 / 241 of 374; Maddox 201 of 445 / 211 of 441; Varga 276 of 437 / 295 of 467; Reyes 210 of 499 / 201 of 464.

## Saturday: Northgate, who sit deep and break

### All four centre-backs under identical conditions

Each plays in the captain's slot next to Brennan, fresh, pushed up and pressing, with no training focus.

| Centre-back | Plan | Our chances (goals) | Their chances (goals) | We score | They score | From 0–1 down: draw or better / win | From 1–0 up: still winning | From level: win / lose |
|---|---|---|---|---|---|---|---|---|
| Hallam | push up and press, no focus | 0.60 | 1.22 | 45% | 71% | 18% / 5% | 49% | 18% / 51% |
| Maddox | push up and press, no focus | 0.63 | 0.88 | 47% | 59% | 25% / 6% | 61% | 25% / 39% |
| Varga | push up and press, no focus | 0.66 | 0.88 | 48% | 59% | 26% / 7% | 62% | 26% / 38% |
| Reyes | push up and press, no focus | 0.53 | 0.99 | 41% | 64% | 20% / 5% | 53% | 20% / 47% |

| Centre-back | Balls into his channel | Decided as a race (he or the runner got there) | Races lost | Keeper or a team-mate dealt with it | Ran dead | Chances after a lost race | Worth (goals) |
|---|---|---|---|---|---|---|---|
| Hallam | 695 (8.69 a spell) | 439 | 346 (79% of 439 races) | 139 | 114 | 178 | 20.53 in total |
| Maddox | 155 (1.94 a spell) | 107 | 69 (64% of 107 races) | 34 | 14 | 32 | 2.66 in total |
| Varga | 93 (1.16 a spell) | 60 | 33 (55% of 60 races) | 20 | 12 | 13 | 0.76 in total |
| Reyes | 76 (0.95 a spell) | 48 | 20 (42% of 48 races) | 14 | 14 | 12 | 0.95 in total |

The partner's channel (Brennan) in the same runs:

| Centre-back | Balls into his channel | Decided as a race (he or the runner got there) | Races lost | Keeper or a team-mate dealt with it | Ran dead | Chances after a lost race | Worth (goals) |
|---|---|---|---|---|---|---|---|
| Brennan, next to Hallam | 137 (1.71 a spell) | 92 | 70 (76% of 92 races) | 26 | 18 | 36 | 3.01 in total |
| Brennan, next to Maddox | 423 (5.29 a spell) | 266 | 139 (52% of 266 races) | 61 | 94 | 44 | 3.71 in total |
| Brennan, next to Varga | 321 (4.01 a spell) | 172 | 79 (46% of 172 races) | 71 | 77 | 23 | 2.74 in total |
| Brennan, next to Reyes | 498 (6.22 a spell) | 323 | 160 (50% of 323 races) | 85 | 88 | 45 | 4.85 in total |

In this setup, replacing Hallam next to Brennan reduced Northgate's total chance value by 0.23–0.35 a spell, including the effect of Northgate switching to the other channel.

### Thursday's real choices

Back pairs the board can actually pick, with Tuesday in the legs of everyone who played it.

| Back pair | Plan | Our chances (goals) | Their chances (goals) | We score | They score | From 0–1 down: draw or better / win | From 1–0 up: still winning | From level: win / lose |
|---|---|---|---|---|---|---|---|---|
| Hallam + Brennan | push up and press, no focus | 0.50 | 1.39 | 39% | 76% | 13% / 3% | 40% | 13% / 60% |
| Hallam + Brennan | push up and press, recovery | 0.64 | 1.18 | 46% | 70% | 20% / 6% | 50% | 20% / 50% |
| Hallam + Brennan | push up and press, rest defence | 0.50 | 0.97 | 39% | 62% | 19% / 4% | 54% | 19% / 46% |
| Hallam + Brennan | push up and press, playing out | 0.54 | 1.39 | 41% | 75% | 15% / 3% | 42% | 15% / 58% |
| Hallam + Brennan | drop into a block, no focus | 0.44 | 1.03 | 36% | 65% | 15% / 3% | 50% | 15% / 50% |
| Hallam + Brennan | drop into a block, recovery | 0.59 | 0.93 | 45% | 60% | 22% / 6% | 58% | 22% / 42% |
| Hallam + Brennan | drop into a block, rest defence | 0.45 | 1.08 | 36% | 66% | 16% / 3% | 49% | 16% / 51% |
| Hallam + Brennan | drop into a block, playing out | 0.43 | 0.83 | 34% | 56% | 18% / 4% | 57% | 18% / 43% |
| Hallam + Reyes | push up and press, no focus | 0.56 | 1.28 | 42% | 73% | 16% / 4% | 45% | 16% / 55% |
| Hallam + Reyes | push up and press, recovery | 0.55 | 1.12 | 43% | 68% | 18% / 4% | 50% | 18% / 50% |
| Hallam + Reyes | push up and press, rest defence | 0.52 | 1.00 | 40% | 63% | 19% / 4% | 53% | 19% / 47% |
| Hallam + Reyes | push up and press, playing out | 0.52 | 1.25 | 41% | 72% | 16% / 3% | 45% | 16% / 55% |
| Hallam + Reyes | drop into a block, no focus | 0.46 | 0.88 | 37% | 58% | 19% / 4% | 57% | 19% / 43% |
| Hallam + Reyes | drop into a block, recovery | 0.53 | 0.82 | 41% | 57% | 22% / 6% | 60% | 22% / 40% |
| Hallam + Reyes | drop into a block, rest defence | 0.40 | 1.07 | 33% | 66% | 14% / 3% | 48% | 14% / 52% |
| Hallam + Reyes | drop into a block, playing out | 0.45 | 0.84 | 37% | 57% | 19% / 4% | 57% | 19% / 43% |
| Reyes + Brennan | push up and press, no focus | 0.58 | 0.98 | 43% | 64% | 21% / 5% | 55% | 21% / 45% |
| Reyes + Brennan | push up and press, recovery | 0.67 | 0.85 | 49% | 57% | 27% / 8% | 63% | 27% / 37% |
| Reyes + Brennan | push up and press, rest defence | 0.51 | 0.91 | 40% | 60% | 19% / 4% | 56% | 19% / 44% |
| Reyes + Brennan | push up and press, playing out | 0.58 | 0.94 | 44% | 61% | 22% / 5% | 57% | 22% / 43% |
| Reyes + Brennan | drop into a block, no focus | 0.50 | 0.94 | 38% | 61% | 19% / 5% | 55% | 19% / 45% |
| Reyes + Brennan | drop into a block, recovery | 0.53 | 0.88 | 40% | 58% | 22% / 5% | 58% | 22% / 42% |
| Reyes + Brennan | drop into a block, rest defence | 0.45 | 1.05 | 36% | 66% | 16% / 3% | 49% | 16% / 51% |
| Reyes + Brennan | drop into a block, playing out | 0.49 | 0.78 | 38% | 55% | 21% / 5% | 60% | 21% / 40% |
| Maddox + Brennan | push up and press, no focus | 0.60 | 0.96 | 44% | 62% | 22% / 6% | 57% | 22% / 43% |
| Maddox + Brennan | push up and press, recovery | 0.60 | 0.94 | 45% | 62% | 23% / 6% | 57% | 23% / 43% |
| Maddox + Brennan | push up and press, rest defence | 0.48 | 1.00 | 38% | 64% | 17% / 4% | 52% | 17% / 48% |
| Maddox + Brennan | push up and press, playing out | 0.53 | 0.95 | 40% | 61% | 20% / 5% | 55% | 20% / 45% |
| Maddox + Brennan | drop into a block, no focus | 0.47 | 0.94 | 37% | 61% | 18% / 4% | 54% | 18% / 46% |
| Maddox + Brennan | drop into a block, recovery | 0.62 | 0.84 | 47% | 57% | 25% / 6% | 62% | 25% / 38% |
| Maddox + Brennan | drop into a block, rest defence | 0.38 | 1.17 | 32% | 70% | 12% / 2% | 43% | 12% / 57% |
| Maddox + Brennan | drop into a block, playing out | 0.48 | 0.93 | 38% | 61% | 19% / 4% | 54% | 19% / 46% |

### What each training focus is worth

Change against "no focus" for the same pair, shape and seeds, in percentage points of scoring chance. "Not clear of zero" means the interval includes no difference at all.

| Back pair | Shape | Focus | We score | They score |
|---|---|---|---|---|
| Hallam + Brennan | push up and press | recovery | +7.5 ± 6.1 | -6.3 ± 3.2 |
| Hallam + Brennan | push up and press | rest defence | +0.4 ± 5.5 (not clear of zero) | -13.9 ± 3.7 |
| Hallam + Brennan | push up and press | playing out | +2.5 ± 6.2 (not clear of zero) | -1.2 ± 3.2 (not clear of zero) |
| Hallam + Brennan | drop into a block | recovery | +9.5 ± 6.2 | -4.3 ± 5.0 (not clear of zero) |
| Hallam + Brennan | drop into a block | rest defence | +0.5 ± 6.2 (not clear of zero) | +1.3 ± 4.6 (not clear of zero) |
| Hallam + Brennan | drop into a block | playing out | -1.0 ± 5.8 (not clear of zero) | -8.4 ± 5.5 |
| Hallam + Reyes | push up and press | recovery | +0.2 ± 5.5 (not clear of zero) | -5.4 ± 3.9 |
| Hallam + Reyes | push up and press | rest defence | -2.0 ± 6.3 (not clear of zero) | -9.8 ± 3.9 |
| Hallam + Reyes | push up and press | playing out | -1.8 ± 5.4 (not clear of zero) | -1.2 ± 3.6 (not clear of zero) |
| Hallam + Reyes | drop into a block | recovery | +3.7 ± 5.9 (not clear of zero) | -0.9 ± 4.9 (not clear of zero) |
| Hallam + Reyes | drop into a block | rest defence | -4.3 ± 5.7 (not clear of zero) | +8.1 ± 4.8 |
| Hallam + Reyes | drop into a block | playing out | -0.1 ± 4.7 (not clear of zero) | -0.1 ± 5.3 (not clear of zero) |
| Reyes + Brennan | push up and press | recovery | +5.2 ± 6.1 (not clear of zero) | -6.6 ± 4.2 |
| Reyes + Brennan | push up and press | rest defence | -3.2 ± 6.5 (not clear of zero) | -3.5 ± 4.1 (not clear of zero) |
| Reyes + Brennan | push up and press | playing out | +0.4 ± 5.6 (not clear of zero) | -3.0 ± 4.3 (not clear of zero) |
| Reyes + Brennan | drop into a block | recovery | +2.4 ± 6.2 (not clear of zero) | -3.2 ± 4.4 (not clear of zero) |
| Reyes + Brennan | drop into a block | rest defence | -2.0 ± 6.1 (not clear of zero) | +4.3 ± 4.4 (not clear of zero) |
| Reyes + Brennan | drop into a block | playing out | -0.3 ± 7.1 (not clear of zero) | -6.7 ± 4.2 |
| Maddox + Brennan | push up and press | recovery | +1.2 ± 6.4 (not clear of zero) | -0.1 ± 4.2 (not clear of zero) |
| Maddox + Brennan | push up and press | rest defence | -6.1 ± 5.9 | +2.5 ± 4.1 (not clear of zero) |
| Maddox + Brennan | push up and press | playing out | -3.8 ± 6.4 (not clear of zero) | -0.6 ± 4.5 (not clear of zero) |
| Maddox + Brennan | drop into a block | recovery | +9.7 ± 5.5 | -3.6 ± 4.4 (not clear of zero) |
| Maddox + Brennan | drop into a block | rest defence | -5.5 ± 5.7 (not clear of zero) | +8.7 ± 4.8 |
| Maddox + Brennan | drop into a block | playing out | +0.8 ± 5.5 (not clear of zero) | +0.5 ± 4.3 (not clear of zero) |

The same eleven with fresh legs, for comparison (recovery then has nothing to restore):

| Back pair (fresh) | Plan | Our chances (goals) | Their chances (goals) | We score | They score | From 0–1 down: draw or better / win | From 1–0 up: still winning | From level: win / lose |
|---|---|---|---|---|---|---|---|---|
| Hallam + Brennan | push up and press, no focus | 0.60 | 1.22 | 45% | 71% | 18% / 5% | 49% | 18% / 51% |
| Hallam + Brennan | push up and press, rest defence | 0.56 | 0.93 | 44% | 61% | 22% / 5% | 57% | 22% / 43% |
| Hallam + Brennan | push up and press, playing out | 0.52 | 1.15 | 40% | 69% | 17% / 4% | 48% | 17% / 52% |
| Hallam + Brennan | drop into a block, no focus | 0.56 | 0.89 | 43% | 59% | 22% / 5% | 58% | 22% / 42% |
| Hallam + Brennan | drop into a block, rest defence | 0.63 | 1.04 | 47% | 65% | 22% / 6% | 55% | 22% / 45% |
| Hallam + Brennan | drop into a block, playing out | 0.55 | 0.82 | 42% | 56% | 23% / 6% | 60% | 23% / 40% |
| Hallam + Reyes | push up and press, no focus | 0.63 | 1.15 | 47% | 68% | 20% / 5% | 52% | 20% / 48% |
| Hallam + Reyes | push up and press, rest defence | 0.59 | 0.96 | 45% | 62% | 23% / 6% | 56% | 23% / 44% |
| Hallam + Reyes | push up and press, playing out | 0.59 | 1.14 | 45% | 69% | 19% / 4% | 50% | 19% / 50% |
| Hallam + Reyes | drop into a block, no focus | 0.60 | 0.83 | 44% | 56% | 25% / 7% | 62% | 25% / 38% |
| Hallam + Reyes | drop into a block, rest defence | 0.52 | 1.07 | 40% | 66% | 18% / 4% | 51% | 18% / 49% |
| Hallam + Reyes | drop into a block, playing out | 0.66 | 0.77 | 48% | 53% | 28% / 9% | 65% | 28% / 35% |

### Where their chances come from

Hallam + Brennan, tired. If closing the channel only moved the danger somewhere else, it shows here.

| Plan | After a ball in behind | After winning it in our half | Headers from crosses | From 22 m or more | Other open play | All |
|---|---|---|---|---|---|---|
| push up and press, no focus | 306 shots, 0.42 a spell | 116 shots, 0.17 a spell | 126 shots, 0.12 a spell | 258 shots, 0.12 a spell | 338 shots, 0.56 a spell | 1.39 |
| push up and press, recovery | 258 shots, 0.37 a spell | 96 shots, 0.14 a spell | 98 shots, 0.09 a spell | 219 shots, 0.10 a spell | 304 shots, 0.49 a spell | 1.18 |
| push up and press, rest defence | 53 shots, 0.08 a spell | 109 shots, 0.14 a spell | 120 shots, 0.12 a spell | 309 shots, 0.14 a spell | 319 shots, 0.49 a spell | 0.97 |
| push up and press, playing out | 303 shots, 0.41 a spell | 113 shots, 0.16 a spell | 126 shots, 0.13 a spell | 251 shots, 0.12 a spell | 321 shots, 0.58 a spell | 1.39 |
| drop into a block, no focus | 0 shots, 0.00 a spell | 125 shots, 0.17 a spell | 101 shots, 0.09 a spell | 211 shots, 0.10 a spell | 402 shots, 0.66 a spell | 1.03 |
| drop into a block, recovery | 0 shots, 0.00 a spell | 120 shots, 0.16 a spell | 110 shots, 0.10 a spell | 212 shots, 0.10 a spell | 379 shots, 0.56 a spell | 0.93 |
| drop into a block, rest defence | 0 shots, 0.00 a spell | 138 shots, 0.20 a spell | 125 shots, 0.10 a spell | 194 shots, 0.11 a spell | 486 shots, 0.67 a spell | 1.08 |
| drop into a block, playing out | 1 shots, 0.00 a spell | 126 shots, 0.19 a spell | 104 shots, 0.08 a spell | 177 shots, 0.08 a spell | 336 shots, 0.47 a spell | 0.83 |

### Which plan for which scoreline

- **Hallam + Brennan.** 1–0 up, the plan most likely to still be winning at the end is *drop into a block, recovery* (58%). 0–1 down, the plan most likely to get at least a draw is *drop into a block, recovery* (22%; the 1–0-up plan gets there 22% of the time). From level, the best balance of winning and losing is *drop into a block, recovery* (win 22%, lose 42%). **One plan wins both arguments for this pair.**
- **Hallam + Reyes.** 1–0 up, the plan most likely to still be winning at the end is *drop into a block, recovery* (60%). 0–1 down, the plan most likely to get at least a draw is *drop into a block, recovery* (22%; the 1–0-up plan gets there 22% of the time). From level, the best balance of winning and losing is *drop into a block, recovery* (win 22%, lose 40%). **One plan wins both arguments for this pair.**
- **Reyes + Brennan.** 1–0 up, the plan most likely to still be winning at the end is *push up and press, recovery* (63%). 0–1 down, the plan most likely to get at least a draw is *push up and press, recovery* (27%; the 1–0-up plan gets there 27% of the time). From level, the best balance of winning and losing is *push up and press, recovery* (win 27%, lose 37%). **One plan wins both arguments for this pair.**
- **Maddox + Brennan.** 1–0 up, the plan most likely to still be winning at the end is *drop into a block, recovery* (62%). 0–1 down, the plan most likely to get at least a draw is *drop into a block, recovery* (25%; the 1–0-up plan gets there 25% of the time). From level, the best balance of winning and losing is *drop into a block, recovery* (win 25%, lose 38%). **One plan wins both arguments for this pair.**

