# The game in Hebrew and in Russian

`playtest/languages.cjs` played a short week (60-second spells) in each of the three languages, two seats each, finding every control by its test id.

- `RESULTS languages he,ru,en | all checks passed`
- Each language: the first screen switches language and direction; a second seat joining gets the room's language; Tuesday is played and reviewed; the week ends with a verdict from all three judges; no screen holds a word in another alphabet (apart from what players typed and the room code); no browser errors. 22 screens saved per language.
- The Thursday demo opens in each language from its own saved week: `מילפילד 2–2 קסלטון אתלטיק`, `Милфилд 2–2 Каслтон Атлетик`.
- In English nothing changed: `four-friends.cjs` 45 checks, `voice-check.cjs` 19, `thursday-demo.cjs` 14, all passing on the same build.

## What it looks like

Hebrew, right to left: a desk in the first meeting with everything opened.

![A desk in Hebrew](languages/he-desk.png)

Hebrew: the match. The page mirrors; the pitch and the scoreboard do not. Names, boards and captions are drawn in the pixel alphabet.

![The match in Hebrew](languages/he-match.png)

Russian: the meeting table after the captain is sold.

![The table in Russian](languages/ru-table.png)

Russian: Saturday's review.

![The review in Russian](languages/ru-review.png)

## What this does not show

- **Whether it reads well.** The script cannot read. I read both languages and the screens I looked at (about a dozen in each) read like football Hebrew and football Russian, not like translations. Nobody whose first language it is has read every line.
- **Two of the four writing passes were interrupted** before they ran their own final checks (the server's sentences, in both languages). The files were complete; I checked them by type (every entry present with the right shape), by a test week in each language with nothing left in English, and by reading samples of each voice. Lines that only appear in rare situations (a penalty, a vote arriving too late) were checked for shape, not read in place.
- **A room has one language.** A Hebrew speaker and a Russian speaker in the same room read the room's language, whichever it was created in.
- **Scores inside Hebrew text** are read from the right, as Israeli sports pages print them. The scoreboard above the pitch is a picture and keeps the home side on the left.
- **Phones and narrow screens** were not looked at in Hebrew or Russian. Russian lines run longer than English ones and a few buttons wrap to two lines.
