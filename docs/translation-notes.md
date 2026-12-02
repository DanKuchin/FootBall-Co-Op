# Notes for whoever writes the game in another language

The game is played in one language per room: English, Hebrew or Russian.
The Hebrew and Russian versions are not translations of the English
sentences. They are the same game, said the way a football person would say
it in that language. If a sentence would make a Hebrew or Russian speaker
think "that was translated", rewrite it until it would not.

## What stays the same

- **The fiction.** Millfield is an English club in a relegation fight. The
  money is in pounds. Names are transliterated, not replaced.
- **The facts.** Every number, name, condition and consequence in a sentence
  must survive. A vote's terms are exact: nothing may be dropped or softened.
- **The length.** The English was cut hard so that nobody reads while others
  talk. A Hebrew or Russian line should be about as short as the English one.
  If it runs to twice the length, find a shorter way to say it.
- **The rules of the text.** A caption counts and does not blame ("a runner
  got in behind on Brennan's side", never "Brennan was beaten"). The review
  says what led to what and never what another vote would have done. The
  staff only know what has already been played.

## What changes

- **Idiom.** Use the words of the terraces, the dressing room and the sports
  pages, not of a dictionary. "A point is a point down here" should become
  what a supporter of a struggling club actually says.
- **Voices.** The staff write short and dry. Dot Akers of the supporters'
  trust speaks like someone from the stand, warm and blunt. Ms Okafor at the
  bank is polite and cold. The academy player is nineteen. The captain has
  been at the club eleven years.
- **Grammar.** Each language has its own plural and agreement rules, and each
  phrasebook has its own helpers for them. Never build a sentence out of
  English-shaped fragments.
- **Address.** Hebrew speaks to the board as אתם. Russian speaks to it as вы.

## Names

| English | Hebrew | Russian |
|---|---|---|
| Millfield (MIL) | מילפילד (מיל) | Милфилд (МИЛ) |
| Castleton Athletic (CAS) | קסלטון אתלטיק (קסל) | Каслтон Атлетик (КАС) |
| Northgate (NOR) | נורת'גייט (נור) | Нортгейт (НОР) |
| Harbour City | הארבור סיטי | Харбор Сити |
| Ravensworth | רייבנסוורת' | Рейвенсворт |
| Sankt Aurel | זנקט אורל | Санкт-Аурель |
| Fenwick Town | פנוויק טאון | Фенвик Таун |
| Hallam | האלאם | Холлам |
| Brennan | ברנן | Бреннан |
| Reyes | רייס | Рейес |
| Maddox | מדוקס | Мэддокс |
| Varga | ורגה | Варга |
| Dot Akers | דוט אייקרס | Дот Эйкерс |
| Ms Okafor | גב' אוקאפור | миссис Окафор |

Every other player and club is transliterated the same way, consistently.
Short club names are three letters.

## Football and boardroom vocabulary

| English | Hebrew | Russian |
|---|---|---|
| the board | ההנהלה | правление |
| supporters' trust | עמותת האוהדים | объединение болельщиков |
| captain | קפטן | капитан |
| centre-back | בלם | центральный защитник |
| full-back | מגן | крайний защитник |
| the eleven / team sheet | ההרכב | состав |
| hand in the team sheet | להגיש את ההרכב | подать состав |
| the bench | הספסל | скамейка |
| transfer funds | קופת הרכש | трансферный бюджет |
| wage bill | תקציב השכר | зарплатная ведомость |
| the deadline | הדדליין | дедлайн |
| a bid / an offer | הצעה | предложение |
| loan | השאלה | аренда |
| academy player | בוגר מחלקת הנוער | воспитанник академии |
| scout | סקאוט | скаут |
| the physio | הפיזיותרפיסט | врач команды |
| a ball in behind | כדור לעומק, מאחורי ההגנה | передача за спину |
| the runner got there first | התוקף הגיע ראשון | нападающий успел первым |
| a header (a duel in the air) | מאבק אוויר / נגיחה | верховая борьба |
| the press | הלחץ | прессинг |
| play through the press | לצאת במסירות דרך הלחץ | выходить через прессинг в короткий пас |
| go over the press | כדור ארוך מעל הלחץ | длинной передачей за прессинг |
| push up and press | קו גבוה ולחץ | высокая линия и прессинг |
| drop into a block | לרדת להגנה נמוכה | сесть в низкий блок |
| rest defence | שמירה מאחור בזמן התקפה | страховка сзади при атаке |
| recovery (training) | התאוששות | восстановление |
| playing out (training) | יציאה עם הכדור | выход из обороны |
| corner | קרן | угловой |
| free kick | בעיטה חופשית | штрафной |
| penalty | פנדל | пенальти |
| offside | נבדל | офсайд |
| yellow card | כרטיס צהוב | жёлтая карточка |
| the second half | המחצית השנייה | второй тайм |
| full time | סיום | финальный свисток |
| the table | הטבלה | таблица |
| the bottom three | הקו האדום | зона вылета |
| a vote / a proposal | הצבעה / הצעה | голосование / предложение |
| the minutes | הפרוטוקול | протокол |
| the meeting table | שולחן הישיבות | стол заседаний |
| watch it / highlights / just the result | לצפות / תקציר / רק התוצאה | смотреть / обзор / только результат |
| Recruitment | סקאוטינג ורכש | Селекция |
| Tactics | טקטיקה | Тактика |
| Development | מחלקת הנוער | Развитие игроков |
| Analysis | ניתוח יריבים | Аналитика |

These are the house choices. Where a line needs a different word to sound
right, the line wins, as long as the same thing keeps the same name across
the screens and the server's text.

## Money, numbers and direction

- Money comes from `money(k, lang)` in `shared/`: `£5.2m`, `£5.2 מיליון`,
  `£5,2 млн`. Do not format sums by hand.
- Clock times stay as they are inside a Hebrew line ("46:15"). A score or a
  vote count ("2–1") is read from the right in Hebrew, as the Israeli sports
  pages print it: the first number belongs to the side named first. The
  scoreboard above the pitch is a picture and keeps the home side on the left.
- Hebrew pages run right to left. The pitch does not mirror: the home side
  still attacks from left to right, and the Hebrew text says "משמאל לימין".
