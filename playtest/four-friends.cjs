// A scripted four-person session, for checking the build the way a playtest
// observer would: four separate browsers and screen sizes, people who arrive
// late, skim, disagree, point at the pitch and refresh.
//
//   FC_PASSAGE_SEC=60 npm run dev    (in another terminal; the short passage keeps this to about two minutes)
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
  const shot = (p, file, fullPage = false) => p.page.screenshot({ path: path.join(OUT, file), fullPage });
  const room = (p) => p.page.evaluate(() => window.__fc.getState().room);
  const frame = (p) => p.page.evaluate(() => window.__fc.lastFrame);
  const propose = (p, label) => p.page.getByRole('button', { name: label }).click();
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
  await cy.page.getByRole('button', { name: 'Play the clip for everyone' }).first().click();
  say('Cy plays a December clip on the boardroom TV');
  await ana.page.locator('.tv.small canvas').waitFor();
  await sleep(4500);
  await shot(ana, '04-ana-watches-cys-clip.png');
  check('the clip is on everyone\'s TV', (await ben.page.locator('.tv.small canvas').count()) === 1 && (await frame(ben)).tick > 0);
  await ana.page.getByTestId('report-rec-lead').getByRole('button', { name: 'Put on the table' }).click();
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
  check('the vote and its exact terms are in view on a 1280x720 laptop', (await inView(cy, cy.page.getByRole('button', { name: 'Vote yes' }))) && (await cy.page.getByText(/This cannot be undone/).first().isVisible()));
  await vote(ben, 'no');
  await cy.page.keyboard.press('y');
  await vote(di, 'yes');
  await settled(ana, 'Sell Hallam to Harbour City');
  r = await room(ana);
  check('3 of 4 sells the captain despite one no', r.finance.cashK === 9200 && r.deals[0].status === 'done');
  check('the defence everyone sees now has the academy player in it', r.lineup[2].name === 'Reyes');

  await propose(ben, 'Promise Reyes a start');
  await vote(ana, 'no');
  await vote(cy, 'no');
  await settled(ben, 'Promise Reyes a start');
  check('a promise the board rejects is not made', (await room(ben)).promises.length === 0);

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
  await propose(di, 'End the meeting and go to the match');
  await vote(ana, 'yes');
  await vote(cy, 'yes');
  await ben.page.getByRole('button', { name: 'Kick off' }).waitFor();
  await sleep(600);
  await shot(ben, '09-ben-before-kick-off.png');
  check('the briefing says who is playing because of the board', await ben.page.getByText(/Signed from Ravensworth to replace Hallam/).first().isVisible());

  // --- The match ---------------------------------------------------------------------
  await ben.page.getByRole('button', { name: 'Kick off' }).click();
  say('Ben kicks off');
  await sleep(7000);
  const canvas = await cy.page.locator('.pitch-canvas canvas').boundingBox();
  await cy.page.mouse.click(canvas.x + canvas.width * 0.38, canvas.y + canvas.height * 0.6);
  await sleep(600);
  await propose(ben, 'Propose: Drop defensive line');
  await cy.page.getByTestId('ballot').waitFor();
  await shot(cy, '10-cy-live-vote.png');
  await cy.page.keyboard.press('y');
  await vote(di, 'yes');
  await ana.page.waitForFunction(() => window.__fc.getState().room.instruction.lineHeight === 'deep');
  say('Drop defensive line passes 3 of 4');
  await sleep(2500);
  await shot(ana, '11-ana-line-dropping.png');

  await di.page.getByTestId('review').waitFor({ timeout: 400000 });
  say('The passage ends');
  await sleep(500);
  await shot(di, '12-di-review-small-screen.png');
  await shot(ana, '13-ana-review.png');
  const text = await ana.page.getByTestId('review').innerText();
  check('the review names the vote that sold the captain and who proposed it', /The board sold Hallam \(3–1, proposed by Ana\)/.test(text));
  check('the review says who played instead and how he did in the air', /signed Maddox \(3–0, proposed by Cy\)/.test(text) && /Maddox (won \d+ of \d+ headers|was not asked)/.test(text));
  check('the review ties the tactical vote to its proposer', /drop defensive line \(proposed by Ben\)/i.test(text));

  // --- A refresh keeps everything -----------------------------------------------------
  await di.page.reload();
  await di.page.getByTestId('review').waitFor();
  const states = await Promise.all(everyone.map(room));
  const same = states.every((s) => s.finance.cashK === 5400 && s.phase === 'review' && s.decisions.length === states[0].decisions.length && s.review.headline === states[0].review.headline);
  check('after a refresh all four agree on the result, the money and the decisions', same, states[0].review.headline);
  check('no browser errors', problems.length === 0, problems.slice(0, 3).join(' | '));

  console.log(`\nScreenshots: ${OUT}`);
  await browser.close();
  if (checks.some((c) => !c.ok)) process.exit(1);
})().catch((e) => {
  console.error('PLAYTEST FAILED', e);
  process.exit(1);
});
