# The walkable boardroom and voice: what was run

Everything here was run on the build this file was committed with: match engine 4 (frozen), save format 5. All of it is scripted or uses a fake microphone. Nobody has yet walked this room with a friend, and no real microphone, headset, phone or home network has been involved.

## What each run shows, and what it cannot

| Run | Shows | Cannot show |
|---|---|---|
| Thursday demo, two seats (`playtest/thursday-demo.cjs`) | From the save after Tuesday, two people can split up and read at different stations, regroup at the TV for the clip of the ball in behind on Brennan's side, show each other a report at a desk, decide at the table, and watch the start of Saturday. No walk took 3 seconds. | Whether "come and look at this" feels good, or whether anyone would bother to walk. The seats follow a script and took 34 seconds over a Thursday that gives people four minutes. |
| Voice, four seats (`playtest/voice-check.cjs`) | All four connect to each other within a second. Two pairs at two desks each hear themselves and receive nothing at all from the other pair. A mute reaches nobody and shows for everyone. The bell and a vote each open the whole room. All four arrive in the match channel still connected. | Anything about real sound: echo, delay, people talking over each other, a phone's speaker feeding its own microphone, a network that blocks direct connections (that needs a TURN server, which is not set up). |
| The whole week, two seats, normal speed (`playtest/two-seats.cjs`, then a restart) | The week still fits its clocks when seats have to walk to a desk to read and back to the table to propose (13 min 27 s), and survives a server restart. | Persuasion. Its choices are written into the script. |
| The whole week, four seats, short spells (`playtest/four-friends.cjs`) | The regression: 42 checks, including a latecomer, a refresh, four screen sizes, a visitor being shown a desk and losing sight of it when the holder walks away. | The same. |

## Problems these runs found, and what was done

| Found | Status |
|---|---|
| Two voice connections sometimes never came up: both browsers could start the set-up at once, and an address could overtake the description it belonged to | Fixed. One side (the member whose id sorts first) always makes the offer, messages are handled strictly in order, each attempt is named so a stale one is replaced, and a connection that is not up in ten seconds is started again. After it: four clean runs, one run with a single borderline reading that turned out to be the check's own measurement (next row), then four more clean runs. Connections now come up in 0.1 to 0.2 s. |
| The voice check's own loudness measurement missed beeps when the machine was busy | Fixed: it now reads the browser's running total of received audio |
| Two people at the TV stood on top of each other, and their names covered the TV's name plate | Fixed: people stand side by side by seat, a step back from the wall |
| Neighbouring stations (tactics board and recruitment desk) could overhear each other | Fixed: hearing range shortened so every station is its own conversation; a test checks no two stations are within earshot |
| A new board of two in the demo was dealt three departments and one | Fixed: a room started from a saved week deals them evenly |
| The two-seat script wrote down the finished week before the second seat had received it, so the restart check reported a difference that was not there | Fixed in the script. The save itself was complete. |

## The runs

### Thursday demo

```
RUN EXQW-1796048281541 | Thursday demo | captain-decision v2 | save 5 | engine 4 | Saturday seed 20270112 | spell 240s, club day 240s
00:00 Room EXQW opens on Tuesday's review: Millfield 1–1 Castleton Athletic. Sam: recruitment + tactics; Jo: analysis + development.
      PASS  a new board of two is dealt two departments each
      PASS  the minutes are the last board's, and say so
      PASS  everyone starts at the meeting table
00:08 They split up and read. Sam is tactics, Jo is development.
      PASS  they were at different stations, each reading their own department
00:10 Jo walks to the TV and puts on the ball in behind on Brennan's side.
      PASS  the other is told the clip is on, from where they stand
      PASS  walking over to the TV takes seconds  (1.5 s)
      PASS  both are at the TV watching the same clip
00:24 Sam shows Jo the scout's visit at the recruitment desk.
      PASS  a visitor reads another department's report at its desk, with its holder there
00:29 Jo shows Sam what is at the analysis station.
      PASS  at the table both see the physio, the promise and the result
00:35 Team sheet in after 34 s of Thursday: Hallam + Reyes, recovery.
      PASS  the eleven is the one they picked  (Pryce Adeyemi Hallam Reyes Soto)
00:50 Saturday, first moment worth a second look: 30:13 Doran cut out Dacre's pass in our half.
      PASS  recruitment has the notebook on matchday, and only recruitment
      Walking: 12 walks, longest 2.3 s, average 1.3 s
      Sam: waited 3 s on the other; opened 2 of their own reports and 1 of another department's
      Jo: waited 2 s on the other; opened 2 of their own reports and 1 of another department's
      PASS  each of them opened at least one report from a department they do not run  (Sam 1, Jo 1)
      PASS  nobody walked for more than six seconds
      PASS  no browser errors
RESULTS EXQW-1796048281541 | Thursday took 34 s | all checks passed | ran 51 s
```

### Voice

```
RUN FBTG-1796049349951 | captain-decision v2 | save 5 | engine 4 | voice check, fake microphones
  1s       voice connected for all four 0.1 s after the last of them joined
  4s PASS  all four are connected to each other for voice  (Ana: connected/connected/connected Ben: connected/connected/connected Cy: connected/connected/connected Di: connected/connected/connected)
  4s PASS  every seat shows every microphone as on
  9s PASS  each pair hears itself at its desk  (Ana hears Ben 0.484, Cy 0.000, Di 0.000 | Ben hears Ana 0.527, Cy 0.000, Di 0.000 | Cy hears Ana 0.000, Ben 0.000, Di 0.515 | Di hears Ana 0.000, Ben 0.000, Cy 0.542)
  9s PASS  neither pair hears the other across the room  (Ana hears Ben 0.484, Cy 0.000, Di 0.000 | Ben hears Ana 0.527, Cy 0.000, Di 0.000 | Cy hears Ana 0.000, Ben 0.000, Di 0.515 | Di hears Ana 0.000, Ben 0.000, Cy 0.542)
  9s PASS  nobody is even sent the other pair's sound
  9s PASS  the voice panel says who can hear you  (Heard by Ben. Anyone further away cannot hear you.)
 12s PASS  a muted microphone reaches nobody, and everyone sees it is muted  (Ana hears Ben 0)
 13s PASS  M unmutes
 13s PASS  the bell is announced to everyone
 17s PASS  while the bell rings, everyone hears everyone from where they stand  (Ana hears Ben 0.524, Cy 0.545, Di 0.515 | Ben hears Ana 0.544, Cy 0.541, Di 0.485 | Cy hears Ana 0.543, Ben 0.544, Di 0.542 | Di hears Ana 0.484, Ben 0.543, Cy 0.484)
 36s PASS  when it stops, the desks are private again  (Ana hears Ben 0.475, Cy 0.000, Di 0.000 | Ben hears Ana 0.478, Cy 0.000, Di 0.000 | Cy hears Ana 0.000, Ben 0.000, Di 0.483 | Di hears Ana 0.000, Ben 0.000, Cy 0.566)
 40s PASS  a vote is heard by the whole room  (Ana hears Ben 0.501, Cy 0.513, Di 0.520 | Ben hears Ana 0.540, Cy 0.513, Di 0.482 | Cy hears Ana 0.539, Ben 0.471, Di 0.550 | Di hears Ana 0.503, Ben 0.539, Cy 0.517)
 47s PASS  at kick-off all four are in one channel and nobody was dropped  (Ana hears Ben 0.528, Cy 0.547, Di 0.504 | Ben hears Ana 0.528, Cy 0.540, Di 0.526 | Cy hears Ana 0.522, Ben 0.467, Di 0.549 | Di hears Ana 0.535, Ben 0.539, Cy 0.538)
 47s PASS  the match screen keeps the microphone button
 47s PASS  no browser errors
RESULTS FBTG-1796049349951 | all voice checks passed | ran 47 s
```

### Two seats, normal speed, then a restart

```
RUN FJJB-1796048332577 | captain-decision v2 | save 5 | engine 4 | seeds 20270109/20270112 | spell 240s, deadline 300s, club day 240s | reading 220 wpm
      Time to a recommendation: Ana 79 s, Ben 79 s after the meeting opened
      Meeting length: 118 s from opening to the deadline being called
      Thursday length: 95 s
      Whole flow: 13:27 from sitting down to the end of the week
RESULTS FJJB-1796048332577 | Tuesday MIL 2–2 CAS | Saturday MIL 0–0 NOR
RESTART FJJB-1796048332577 | engine 4, save 5 | same results, week, decisions, promise and money after a server restart
```

### Four seats, short spells

```
RUN WYBL-1796049171541 | captain-decision v2 | save 5 | engine 4 | seeds 20270109/20270112 | spell 60s, deadline 300s, club day 240s
RESULTS WYBL-1796049171541 | Tuesday MIL 1–1 CAS | Saturday MIL 0–0 NOR | ran 178.1 s
42 checks passed, none failed.
```

## Pictures

- `boardroom/02-sam-thursday-at-the-table.jpg`: Thursday, everyone in a chair.
- `boardroom/04-both-at-the-tv.jpg`: both seats at the TV, the Brennan clip playing.
- `boardroom/05-shown-at-the-recruitment-desk.jpg`: a visitor reading recruitment's item with its holder beside them.
- `boardroom/06-jo-back-at-the-table.jpg`: back at the table to decide.
- `boardroom/tv-and-bell.jpg`: the bell ringing.
- `boardroom/phone.jpg`: the room on a phone-sized screen (small; the name plates are the way to walk).
