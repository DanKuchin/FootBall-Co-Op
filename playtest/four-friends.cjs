// A scripted four-person session, for checking the build the way a playtest
// observer would: four separate browsers and screen sizes, people who arrive
// late, skim, disagree, point at the pitch and refresh.
//
//   FC_PASSAGE_SEC=60 npm run dev    (in another terminal; short spells keep this to about four minutes)
//   node playtest/four-friends.cjs   (needs Playwright with Chromium available)
//
// Options (environment): BASE=http://localhost:5173  OUT=playtest/out
//
// It prints a timeline and its checks, and saves what each person was looking
// at to OUT. Read the screenshots persona by persona and ask at every step:
// would they know what to do, can they see the control, can they tell what
// the others are doing, and did the game show them what happened?
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const BASE = process.env.BASE || 'http://localhost:5173';
const OUT = path.resolve(process.env.OUT || path.join(__dirname, 'out'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const started = Date.now();
const at = () => ((Date.now() - started) / 1000).toFixed(1).padStart(5);
const say = (...a) => console.log(at(), ...a);
const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok });
  console.log(`      ${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  (' + detail + ')' : ''}`);
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const problems = [];

  const person = async (name, width, height, about) => {
    const ctx = await browser.newContext({ viewport: { width, height } });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => problems.push(`${name}: ${e.message}`));
    page.on('console', (m) => m.type() === 'error' && problems.push(`${name}: ${m.text()}`));
    return { name, page, about };
  };
  const join = async (p, code) => {
    await p.page.goto(code ? `${BASE}/?room=${code}` : BASE);
    await p.page.getByPlaceholder('e.g. Sam').fill(p.name);
    await p.page.getByRole('button', { name: code ? `Join room ${code}` : 'Create room' }).click();
    await p.page.getByTestId('phase').waitFor();
    say(`${p.name} sits down (${p.about})`);
  };
  /** A screenshot, and how many words that person has in front of them at that moment. */
  const words = [];
  const shot = async (p, file, fullPage = false) => {
    const n = await p.page.evaluate(() => document.body.innerText.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length);
    words.push([file.replace(/\.png$/, ''), n]);
    return p.page.screenshot({ path: path.join(OUT, file), fullPage });
  };
  const room = (p) => p.page.evaluate(() => window.__fc.getState().room);
  const frame = (p) => p.page.evaluate(() => window.__fc.lastFrame);
  /** Walk to a station in the boardroom and wait to arrive. */
  const go = async (p, station) => {
    if ((await p.page.getByTestId(`station-${station}`).count()) > 0) return;
    await p.page.getByTestId(`go-${station}`).click();
    await p.page.getByTestId(`station-${station}`).waitFor({ timeout: 10000 });
  };
  /** The station a report is read at: its department's. */
  const deskOf = (id) => ({ rec: 'recruitment', tac: 'tactics', dev: 'development', ana: 'analysis' })[/(rec|tac|dev|ana)/.exec(id)[1]];
  /** Proposals are made at the meeting table (during a match there is no room to walk in). */
  const propose = async (p, label) => {
    if ((await p.page.getByTestId('boardroom').count()) > 0) await go(p, 'table');
    await p.page.getByRole('button', { name: label, exact: false }).click();
  };
  const vote = async (p, choice) => {
    await p.page.getByTestId('ballot').waitFor();
    await p.page.getByRole('button', { name: `Vote ${choice}` }).click();
  };
  const settled = async (p, label) => {
    await p.page.waitForFunction((l) => { const r = window.__fc.getState().room; return !r.ballot && r.lastBallot && r.lastBallot.label === l; }, label);
  };
  const inView = async (p, locator) => {
    const box = await locator.boundingBox();
    return !!box && box.y >= 0 && box.y + box.height <= p.page.viewportSize().height;
  };

  const ana = await person('Ana', 1440, 900, 'host, has read the brief');
  const ben = await person('Ben', 1366, 768, 'newcomer, clicks before reading');
  const cy = await person('Cy', 1280, 720, 'small laptop, likes the football more than the money');
  const di = await person('Di', 1024, 768, 'arrives late on a small screen');
  const everyone = [ana, ben, cy, di];

  // --- Arrivals and departments ------------------------------------------------
  await join(ana);
  const code = new URL(ana.page.url()).searchParams.get('room');
  const meta = (await room(ana)).meta;
  console.log(`RUN ${code}-${started} | ${meta.scenario} v${meta.scenarioVersion} | save ${meta.saveVersion} | engine ${meta.engine} | seeds ${meta.seeds.tuesday}/${meta.seeds.saturday} | spell ${meta.spellSec}s, deadline ${meta.deadlineSec}s, club day ${meta.daySec}s`);
  await sleep(800);
  await join(ben, code);
  await join(cy, code);
  await shot(ben, '01-ben-first-screen.png');
  await ana.page.getByRole('button', { name: 'Take Recruitment' }).click();
  await cy.page.getByRole('button', { name: 'Take Analysis' }).click();
  await sleep(600);
  await ana.page.getByRole('button', { name: 'Open the meeting' }).click();
  const opened = Date.now();
  await ben.page.getByTestId('meeting-clock').waitFor();
  say('Ana opens the meeting. Ben never chose a department.');
  await sleep(700);
  let r = await room(ben);
  const held = r.members.flatMap((m) => m.roles).sort().join(',');
  check('every department has a holder, including for someone who never picked', held === 'analysis,development,recruitment,tactics', held);
  check('Ben has reports on his desk', r.desk.length > 0, `${r.desk.length} reports`);
  check('Ben cannot see Recruitment\'s reports', !r.desk.some((c) => c.role === 'recruitment') && r.table.length === 0);
  await shot(ben, '02-ben-desk.png');
  await shot(cy, '03-cy-desk-small-laptop.png');

  // --- Sharing evidence ----------------------------------------------------------
  check('everyone starts at the meeting table', (await room(ana)).members.every((m) => m.at === 'table'));
  await go(cy, 'tv');
  check('walking to the TV takes seconds, and everyone sees you there', (await room(ana)).members.find((m) => m.name === 'Cy').at === 'tv');
  await cy.page.locator('.clip-btn').first().click();
  say('Cy walks to the TV and plays a December clip');
  await sleep(500);
  check('someone still at the table is told a clip is on and offered the walk', /Cy has a clip on the TV/.test(await ana.page.getByTestId('where').innerText()));
  await ana.page.getByRole('button', { name: 'Walk to the TV' }).click();
  await go(ben, 'tv');
  await ana.page.locator('.tv.small canvas').waitFor();
  await sleep(4500);
  await shot(ana, '04-ana-watches-cys-clip.png');
  check('the clip is on everyone\'s TV', (await ben.page.locator('.tv.small canvas').count()) === 1 && (await frame(ben)).tick > 0);
  await go(ana, 'recruitment');
  await go(ben, 'recruitment');
  check('a visitor at the desk is shown its reports while the holder is there', (await ben.page.getByTestId('being-shown').count()) === 1 && (await ben.page.getByTestId('report-rec-lead').count()) === 1);
  await ana.page.getByTestId('report-rec-lead').getByRole('button', { name: 'Put on the table' }).click();
  await go(ana, 'table');
  check('and not once the holder has walked away', (await ben.page.getByTestId('not-yours').count()) === 1);
  await go(ben, 'table');
  await ben.page.getByTestId('report-rec-lead').waitFor();
  say('Ana puts the report on the uncertain target on the table');
  check('a shared report reaches the others, with who shared it', await ben.page.getByText('shared by Ana').isVisible());

  await join(di, code);
  await sleep(900);
  r = await room(di);
  check('a latecomer is given a department and its reports', r.desk.length > 0 && r.members.every((m) => m.roles.length === 1), r.members.map((m) => `${m.name}:${m.roles.join('+')}`).join(' '));
  await shot(di, '05-di-arrives-mid-meeting.png');
  await ana.page.waitForFunction(() => !window.__fc.getState().room.tv, null, { timeout: 20000 });

  // --- The captain vote: a real disagreement ---------------------------------------
  check('the firm deal is blocked, with the reason, while the captain is still here', await ana.page.getByText(/Wages would be £433k/).isVisible());
  await propose(ana, 'Sell Hallam to Harbour City');
  say(`Ana proposes selling the captain, ${((Date.now() - opened) / 1000).toFixed(0)} s into the meeting`);
  await cy.page.getByTestId('ballot').waitFor();
  await sleep(500);
  await shot(cy, '06-cy-captain-vote.png');
  check('the vote and its exact terms are in view on a 1280x720 laptop', (await inView(cy, cy.page.getByRole('button', { name: 'Vote yes' }))) && (await cy.page.getByText(/Cannot be undone/).first().isVisible()));
  await vote(ben, 'no');
  await cy.page.keyboard.press('y');
  await vote(di, 'yes');
  await settled(ana, 'Sell Hallam to Harbour City');
  r = await room(ana);
  check('3 of 4 sells the captain despite one no', r.finance.cashK === 9200 && r.deals[0].status === 'done');
  check('the defence everyone sees now has the academy player in it', r.lineup[2].name === 'Reyes');

  await propose(ben, 'Promise Reyes a start');
  await vote(cy, 'yes');
  await vote(di, 'yes');
  await settled(ben, 'Promise Reyes a start');
  r = await room(ben);
  check('the promise is recorded with its terms and is for Saturday, not tonight', r.promises.length === 1 && r.promises[0].status === 'due' && r.lineup[3].name === 'Brennan', r.promises[0] && r.promises[0].terms);

  await propose(cy, 'Sign Maddox from Ravensworth');
  await vote(ana, 'yes');
  await vote(ben, 'yes');
  await settled(cy, 'Sign Maddox from Ravensworth');
  r = await room(cy);
  check('signing the replacement is a separate vote and moves the money', r.finance.cashK === 5400 && r.finance.wageBillK === 371 && r.lineup[2].name === 'Maddox');
  await shot(ana, '07-ana-after-both-deals.png', true);

  // --- The deadline and its aftermath -------------------------------------------------
  await propose(ana, 'Call the deadline now');
  await vote(ben, 'yes');
  await vote(cy, 'yes');
  await ana.page.waitForFunction(() => window.__fc.getState().room.phase === 'aftermath');
  say('The board calls the deadline');
  await ana.page.waitForFunction(() => window.__fc.getState().room.deals[2].status !== 'unknown', null, { timeout: 30000 });
  r = await room(ana);
  say(`News on the target they did not wait for: ${r.deals[2].statusText}`);
  await shot(di, '08-di-aftermath.png');
  // Leaving the meeting is not a vote: everyone says they are ready.
  const ready = (p) => p.page.getByTestId('ready').click();
  await ready(di);
  await sleep(300);
  check('one person being ready does not move the board on, and everyone sees who it is waiting for', (await room(ana)).phase === 'aftermath' && /Waiting for you and Ben and Cy/.test(await ana.page.getByTestId('ready-who').innerText()), await ana.page.getByTestId('ready-who').innerText());
  for (const p of [ana, ben, cy]) await ready(p);
  await ben.page.getByRole('button', { name: 'Kick off' }).waitFor();
  await sleep(600);
  await shot(ben, '09-ben-before-kick-off.png');
  check('the briefing says who is playing because of the board', await ben.page.getByText(/Signed from Ravensworth to replace Hallam/).first().isVisible());

  // How to take the match: everyone picks, the most picked way is used.
  await ben.page.getByTestId('watch-highlights').click();
  await sleep(400);
  r = await room(ana);
  check('one pick of four does not change how the match is shown, and everyone sees who picked what', r.watch.mode === 'full' && r.watch.picks.highlights.join() === 'Ben' && r.watch.picks.full.length === 3, JSON.stringify(r.watch));
  await ben.page.getByTestId('watch-full').click();

  // --- The match ---------------------------------------------------------------------
  await ben.page.getByRole('button', { name: 'Kick off' }).click();
  say('Ben kicks off');
  await sleep(7000);
  const canvas = await cy.page.locator('.pitch-canvas canvas').boundingBox();
  await cy.page.mouse.click(canvas.x + canvas.width * 0.38, canvas.y + canvas.height * 0.6);
  await sleep(600);
  check('Tuesday offers the build-up decision, with what each plan changes', /play through the press[\s\S]*go over the press/i.test(await ben.page.getByTestId('plans').innerText()) && /play through the press/i.test(await ben.page.getByTestId('plan').innerText()));
  await propose(ben, 'Propose: Go over the press');
  await cy.page.getByTestId('ballot').waitFor();
  await shot(cy, '10-cy-live-vote.png');
  await cy.page.keyboard.press('y');
  await vote(di, 'yes');
  await ana.page.waitForFunction(() => window.__fc.getState().room.instruction.buildup === 'long');
  say('Go over the press passes 3 of 4');
  await sleep(2500);
  check('the plan panel shows the new plan as current', /go over the press/i.test(await ana.page.getByTestId('plan').innerText()));
  await shot(ana, '11-ana-going-long.png');

  await di.page.getByTestId('review').waitFor({ timeout: 400000 });
  say('The first match ends');
  await sleep(500);
  await shot(di, '12-di-review-small-screen.png');
  await shot(ana, '13-ana-review.png');
  let review = (await room(ana)).review;
  check('the review lists what the votes caused, with proposers', review.decided[0] === 'Sold Hallam (3–1, Ana).' && /Signed Maddox \(3–0, Cy\)/.test(review.decided[1]), review.decided.join(' | '));
  check('what happened is counts and the chain of play, with both centre-backs as numbers and no "because"', review.happened.length >= 1 && review.backs.length === 2 && /^\d+ of \d+$/.test(review.backs[0].headers) && !/usually|because/i.test(review.happened.join(' ')), `${review.happened[0]} | ${JSON.stringify(review.backs[0])}`);
  if (review.incidents.length) {
    await di.page.locator('.incidents button').first().click();
    await ana.page.locator('.clip-tag').waitFor();
    say(`Di replays a moment for everyone: ${review.incidents[0].clock} ${review.incidents[0].text}`);
    await sleep(3000);
    await shot(ana, '14-ana-watches-incident.png');
    check('a moment from the match can be put back on everyone\'s TV', (await ben.page.locator('.clip-tag').count()) === 1);
    await ana.page.waitForFunction(() => !window.__fc.getState().room.tv, null, { timeout: 30000 });
  }

  // --- Thursday: the ten minutes between fixtures ---------------------------------------
  await ana.page.getByRole('button', { name: /On to Thursday/ }).click();
  await cy.page.getByTestId('meeting-clock').waitFor();
  say('Ana moves the board on to Thursday');
  await sleep(700);
  const desks = await Promise.all(everyone.map(room));
  check('each of the four has exactly one item on their desk', desks.every((d) => d.desk.length === 1), desks.map((d) => d.desk.map((c) => c.id).join('+')).join(' '));
  check('the eleven, the money and the promise carried over', desks[0].lineup[2].name === 'Maddox' && desks[0].finance.cashK === 5400 && desks[0].promises[0].status === 'due');
  check('the physio speaks in football terms, to everyone', desks[2].physio.some((l) => /Reyes: fresh/.test(l)), desks[2].physio[0]);
  await shot(ben, '15-ben-thursday.png');
  await shot(di, '16-di-thursday-small-screen.png', true);

  // Everyone lodges their own view before the board talks.
  check('voting is held until every seat has lodged its own view', (await room(di)).proposals.every((p) => !p.available));
  const views = [['Hallam + Reyes', 'restDefence'], ['Hallam + Brennan', 'buildup'], ['Hallam + Brennan', 'restDefence'], ['Hallam + Reyes', '']];
  check('the wait for own views has a visible end', /Voting opens in \d+s/.test(await di.page.getByTestId('own-view-deadline').innerText()));
  for (const [i, p] of everyone.entries()) {
    if (i === 3) {
      // Di has no view and says so in one click.
      await p.page.getByTestId('no-preference').click();
      await p.page.getByTestId('own-view-lodged').waitFor();
      check('"no preference" is an answer', /no preference/i.test(await p.page.getByTestId('own-view-lodged').innerText()));
      continue;
    }
    const want = views[i][0].replace('Hallam', 'Maddox'); // Hallam was sold in this run
    const options = await p.page.getByLabel('Centre-backs').locator('option').allInnerTexts();
    const pick = options.find((o) => o.split(' + ').sort().join() === want.split(' + ').sort().join()) || options[1];
    await p.page.getByLabel('Centre-backs').selectOption({ label: pick });
    await p.page.getByLabel('Training').selectOption(views[i][1]);
    await p.page.getByRole('button', { name: 'Lodge my view' }).click();
    await p.page.getByTestId('own-view-lodged').waitFor();
  }
  await sleep(400);
  r = await room(ben);
  check('each seat sees who has lodged a view, never what', r.preferences.lodgedIds.length === 4 && r.preferences.waitingFor.length === 0);
  await shot(ben, '16b-ben-own-view-lodged.png');

  await propose(di, 'Start Reyes instead of Brennan');
  await cy.page.getByTestId('ballot').waitFor();
  await sleep(400);
  await shot(cy, '17-cy-selection-vote.png');
  check('the selection vote shows the promise and what this choice does to it', await cy.page.getByText(/This keeps the promise to Reyes/).first().isVisible());
  await vote(ana, 'yes');
  await vote(ben, 'no');
  await cy.page.keyboard.press('n');
  await settled(di, 'Start Reyes instead of Brennan');
  check('a 2-2 split leaves the eleven as it was', (await room(di)).lineup[3].name === 'Brennan');

  await propose(ben, 'Train rest defence');
  await vote(ana, 'yes');
  await vote(cy, 'yes');
  await settled(ben, 'Train rest defence');
  check('handing in the sheet says plainly that it breaks the promise', /NOT in it: this breaks the promise/.test(await cy.page.getByTestId('gate').innerText()));
  for (const p of everyone) await ready(p);
  await ben.page.getByRole('button', { name: 'Kick off' }).waitFor({ timeout: 20000 });
  r = await room(ben);
  check('the broken promise is recorded with the player\'s response', r.promises[0].status === 'broken' && /left out after being promised/.test(r.promises[0].detail));
  await sleep(500);
  await shot(ben, '18-ben-before-saturday.png');
  check('Saturday is a different opponent', (await ben.page.evaluate(() => window.__fc.getState().match.away.name)) === 'Northgate');

  // --- Saturday -------------------------------------------------------------------------
  for (const p of [ana, ben, cy]) await p.page.getByTestId('watch-highlights').click();
  await sleep(400);
  check('three of four picking highlights makes it highlights for everyone', (await room(di)).watch.mode === 'highlights' && (await room(di)).watch.mine === 'full');
  await ana.page.getByRole('button', { name: 'Kick off' }).click();
  say('Ana kicks off against Northgate');
  await sleep(9000);
  check('Saturday offers the shape decision under its honest names', /push up and press/i.test(await cy.page.getByTestId('plan').innerText()) && (await cy.page.getByRole('button', { name: 'Propose: Drop into a block' }).isVisible()));
  await shot(cy, '19-cy-saturday-live.png');
  await di.page.getByTestId('review').waitFor({ timeout: 400000 });
  say('The second match ends');
  await sleep(500);
  await shot(ana, '20-ana-final-review.png');
  review = (await room(ana)).review;
  check('the final review names the unchanged eleven, the training vote and the broken promise', /Same back four/.test(review.decided[0]) && /Train rest defence \(3–0, Ben\)/.test(review.decided[1]) && /Promise to Reyes: broken/.test(review.decided[2]), review.decided.join(' | '));

  check('the final review shows what each seat wanted before the board talked', review.before.length === 5 && / wanted |no preference/.test(review.before[0]), review.before[1]);

  // --- Monday: the promise comes back --------------------------------------------------
  await ben.page.getByRole('button', { name: /On to Monday/ }).click();
  await di.page.getByTestId('meeting-clock').waitFor();
  await sleep(600);
  const monday = await Promise.all(everyone.map(room));
  const dev = monday.find((m) => m.desk.some((c) => c.id === 'mon-dev'));
  check('only the development lead hears the player, and he raises the broken promise himself', monday.filter((m) => m.desk.some((c) => c.id === 'mon-dev')).length === 1 && /wants to go: "You said I would play\. I watched from the bench/.test(dev.desk.find((c) => c.id === 'mon-dev').headline));
  await shot(di, '21-di-monday-conversation.png', true);
  await propose(cy, 'Turn Fenwick Town down');
  await vote(ana, 'yes');
  await vote(ben, 'yes');
  await di.page.getByTestId('week').waitFor({ timeout: 20000 });
  await sleep(400);
  await shot(ana, '22-ana-the-week.png');
  const week = (await room(ana)).week.join(' ');
  check('the week closes with what the broken promise cost', /It was broken/.test(week) && /not to open talks on a new contract/.test(week));

  // --- A refresh keeps everything -----------------------------------------------------
  await di.page.reload();
  await di.page.getByTestId('week').waitFor();
  const states = await Promise.all(everyone.map(room));
  const same = states.every((x) => x.finance.cashK === 5400 && x.phase === 'done' && x.decisions.length === states[0].decisions.length && x.week.join() === states[0].week.join());
  check('after a refresh all four agree on the week, the money and the decisions', same);
  check('no browser errors', problems.length === 0, problems.slice(0, 3).join(' | '));
  console.log(`WORDS on screen at each stop: ${words.map(([f, n]) => `${f} ${n}`).join(' | ')}`);
  console.log(`WORDS total ${words.reduce((t, [, n]) => t + n, 0)} over ${words.length} stops`);
  console.log(`RESULTS ${code}-${started} | ${states[0].meta.results.join(' | ')} | ran ${at().trim()} s`);

  console.log(`\nScreenshots: ${OUT}`);
  await browser.close();
  if (checks.some((c) => !c.ok)) process.exit(1);
})().catch((e) => {
  console.error('PLAYTEST FAILED', e);
  process.exit(1);
});
