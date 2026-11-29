// A scripted four-person session, for checking the build the way a playtest
// observer would: four separate browsers, four different screens, people who
// arrive late, hesitate, point at the pitch, disagree and refresh.
//
//   npm run dev                      (in another terminal)
//   node playtest/four-friends.cjs   (needs Playwright with Chromium available)
//
// Options (environment): BASE=http://localhost:5173  OUT=playtest/out
//
// It prints a timeline and the measurements below, and saves what each person
// was looking at to OUT. Read the screenshots persona by persona and ask, at
// every step: would they know what to do, can they see the control, can they
// tell what the others are doing, and did the game show them what happened?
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
    return { name, page, about, joinedAt: 0, firstChoiceAt: 0, pingsSeen: () => page.evaluate(() => window.__pings || 0) };
  };
  const join = async (p, code) => {
    await p.page.goto(code ? `${BASE}/?room=${code}` : BASE);
    await p.page.getByPlaceholder('e.g. Sam').fill(p.name);
    await p.page.getByRole('button', { name: code ? `Join room ${code}` : 'Create room' }).click();
    await p.page.getByTestId('plan').waitFor();
    await p.page.evaluate(() => {
      window.__pings = 0;
      window.__fc.onPing(() => window.__pings++);
    });
    p.joinedAt = Date.now();
    say(`${p.name} sits down (${p.about})`);
  };
  const shot = (p, file) => p.page.screenshot({ path: path.join(OUT, file) });
  const choose = (p) => (p.firstChoiceAt = p.firstChoiceAt || Date.now());
  const frame = (p) => p.page.evaluate(() => window.__fc.lastFrame);
  const plan = async (p) => (await p.page.getByTestId('plan').innerText()).toLowerCase();
  /** Can this person vote without looking away from the match? */
  const voteInsideScreen = async (p) => {
    const button = await p.page.getByRole('button', { name: 'Vote yes' }).boundingBox();
    const screen = await p.page.locator('.screen').boundingBox();
    const view = p.page.viewportSize();
    if (!button || !screen) return false;
    return button.y >= screen.y && button.y + button.height <= screen.y + screen.height && button.y + button.height <= view.height;
  };

  const ana = await person('Ana', 1440, 900, 'host, knows football, proposes quickly');
  const ben = await person('Ben', 1366, 768, 'newcomer, reads everything before voting');
  const cy = await person('Cy', 1280, 720, 'small laptop, eyes on the pitch, votes by keyboard');
  const di = await person('Di', 1024, 768, 'arrives late on a small screen, refreshes mid-vote');
  const everyone = [ana, ben, cy, di];

  // --- Arrivals -------------------------------------------------------------
  await join(ana);
  const code = new URL(ana.page.url()).searchParams.get('room');
  await sleep(1200);
  await join(ben, code);
  await sleep(1000);
  await join(cy, code);
  await sleep(2500); // Ben reads the briefing
  await shot(ben, '01-ben-briefing.png');
  await ana.page.getByRole('button', { name: 'Kick off' }).click();
  say('Ana kicks off with three at the table');
  await sleep(6000);

  // --- Pointing at the pitch --------------------------------------------------
  const canvas = await cy.page.locator('.pitch-canvas canvas').boundingBox();
  await cy.page.mouse.click(canvas.x + canvas.width * 0.4, canvas.y + canvas.height * 0.6);
  say('Cy clicks the pitch to point at the space behind the back line');
  await sleep(700);
  await shot(ana, '02-ana-sees-cy-pointing.png');
  check('a ping reaches every other member', (await ana.pingsSeen()) === 1 && (await ben.pingsSeen()) === 1);

  // --- First vote: opens with three eligible, Di arrives during it -------------
  await ana.page.getByRole('button', { name: /Propose/ }).click();
  choose(ana);
  const ball = (await frame(ana)).ball;
  say(`Ana proposes "Drop defensive line" (ball at x=${ball[0]}, ${(await frame(ana)).possession} in possession)`);
  await cy.page.getByTestId('ballot').waitFor();
  await sleep(800);
  await shot(cy, '03-cy-vote-on-small-laptop.png');
  check('vote buttons sit on the TV, in view, on a 1280x720 laptop', await voteInsideScreen(cy));
  check('vote buttons sit on the TV, in view, at 1366x768', await voteInsideScreen(ben));

  await join(di, code);
  await sleep(900);
  await shot(di, '04-di-arrives-mid-vote.png');
  check('a latecomer is told why she cannot vote', await di.page.getByText('Opened before you sat down').isVisible());

  await sleep(1500);
  await cy.page.keyboard.press('y');
  choose(cy);
  say('Cy votes yes from the keyboard without leaving the pitch');
  await ana.page.getByTestId('ballot-result').waitFor();
  check('2 of 3 passes without waiting for Ben', (await plan(ana)) === 'deep line');
  await sleep(1500);
  await shot(ben, '05-ben-sees-the-change.png');
  await sleep(7000);

  // --- Second vote: four eligible, a refresh, and a tie --------------------------
  await ben.page.getByRole('button', { name: /Propose/ }).click();
  choose(ben);
  say('Ben proposes "Push defensive line up"');
  await di.page.getByTestId('ballot').waitFor();
  await di.page.reload();
  await di.page.getByTestId('ballot').waitFor();
  say('Di refreshes her browser while the vote is open');
  await sleep(1200);
  await di.page.getByRole('button', { name: 'Vote yes' }).click();
  choose(di);
  await sleep(1500);
  await ana.page.getByRole('button', { name: 'Vote no' }).click();
  await sleep(1200);
  await shot(ana, '06-ana-during-split-vote.png');
  await cy.page.keyboard.press('n');
  say('Di yes, Ana no, Cy no: 2-2');
  await ben.page.getByTestId('ballot-result').waitFor();
  check('a 2-2 split keeps the current plan', (await plan(ben)) === 'deep line');
  check('the result is stamped for everyone', await di.page.getByText('Rejected').isVisible());
  await sleep(1000);
  await shot(di, '07-di-after-the-tie.png');

  // --- Everyone ends on the same state --------------------------------------------
  await sleep(1500);
  const frames = await Promise.all(everyone.map(frame));
  const agree = frames.every((f) => f.lineHeight === frames[0].lineHeight && f.score.join() === frames[0].score.join() && Math.abs(f.tick - frames[0].tick) <= 4);
  check('all four browsers agree on score, clock and instruction', agree, frames.map((f) => `${f.tick}`).join(' '));
  check('no browser errors', problems.length === 0, problems.slice(0, 3).join(' | '));

  console.log('\nTime from sitting down to a first decision:');
  for (const p of everyone) {
    console.log(`  ${p.name.padEnd(4)} ${p.firstChoiceAt ? ((p.firstChoiceAt - p.joinedAt) / 1000).toFixed(1) + ' s' : 'no decision made'}`);
  }
  console.log(`\nScreenshots: ${OUT}`);
  await browser.close();
  if (checks.some((c) => !c.ok)) process.exit(1);
})().catch((e) => {
  console.error('PLAYTEST FAILED', e);
  process.exit(1);
});
