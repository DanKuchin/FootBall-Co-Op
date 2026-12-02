// The Thursday demo, as two people: start from the save after Tuesday, split
// up to read at different stations, regroup at the TV for the Brennan clip,
// show each other a report at a desk, decide at the table, and watch the
// start of Saturday with the team they picked.
//
// It checks that the room makes that possible and times the walking and the
// waiting. Its seats follow a script: it cannot say whether doing this with a
// friend feels good.
//
//   npm run build && npm start
//   BASE=http://localhost:8787 node playtest/thursday-demo.cjs
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const BASE = process.env.BASE || 'http://localhost:5173';
const OUT = path.resolve(process.env.OUT || path.join(__dirname, 'out-demo'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const started = Date.now();
const at = () => { const s = Math.floor((Date.now() - started) / 1000); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
const say = (...a) => console.log(at(), ...a);
let failed = 0;
const check = (what, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`      ${ok ? 'PASS' : 'FAIL'}  ${what}${detail ? `  (${detail})` : ''}`);
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const problems = [];
  const person = async (name) => {
    const page = await (await browser.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
    page.on('pageerror', (e) => problems.push(`${name}: ${e.message}`));
    return { name, page, walks: [] };
  };
  const room = (p) => p.page.evaluate(() => window.__fc.getState().room);
  const shot = (p, f) => p.page.screenshot({ path: path.join(OUT, f) });
  /** Walk to a station; remember how long the walk took. */
  const go = async (p, station) => {
    if ((await p.page.getByTestId(`station-${station}`).count()) > 0) return 0;
    const t = Date.now();
    await p.page.getByTestId(`go-${station}`).click();
    await p.page.getByTestId(`station-${station}`).waitFor({ timeout: 10000 });
    const sec = (Date.now() - t) / 1000;
    p.walks.push(sec);
    return sec;
  };
  const vote = (p, choice) => p.page.getByRole('button', { name: `Vote ${choice}` }).click();
  const settled = (p, label) => p.page.waitForFunction((l) => { const r = window.__fc.getState().room; return !r.ballot && r.lastBallot && r.lastBallot.label === l; }, label, { timeout: 60000 });

  const sam = await person('Sam');
  const jo = await person('Jo');
  await sam.page.goto(BASE);
  await sam.page.getByPlaceholder('e.g. Sam').fill('Sam');
  await sam.page.getByTestId('demo-thursday').click();
  await sam.page.getByTestId('phase').waitFor();
  const code = new URL(sam.page.url()).searchParams.get('room');
  await jo.page.goto(`${BASE}/?room=${code}`);
  await jo.page.getByPlaceholder('e.g. Sam').fill('Jo');
  await jo.page.getByRole('button', { name: `Join room ${code}` }).click();
  await jo.page.getByTestId('review').waitFor();
  let r = await room(sam);
  const m = r.meta;
  const runId = `${code}-${started}`;
  console.log(`RUN ${runId} | Thursday demo | ${m.scenario} v${m.scenarioVersion} | save ${m.saveVersion} | engine ${m.engine} | Saturday seed ${m.seeds.saturday} | spell ${m.spellSec}s, club day ${m.daySec}s`);
  const holder = (role) => [sam, jo].find((p) => r.members.find((x) => x.name === p.name).roles.includes(role));
  say(`Room ${code} opens on Tuesday's review: ${r.review.headline}. ${r.members.map((x) => `${x.name}: ${x.roles.join(' + ')}`).join('; ')}.`);
  check('a new board of two is dealt two departments each', r.members.every((x) => x.roles.length === 2));
  check('the minutes are the last board\'s, and say so', r.log.some((l) => /A new board takes the chairs/.test(l.text)) && r.decisions.some((d) => d.label === 'Promise Reyes a start'));
  await shot(jo, '01-jo-tuesday-review.png');

  // --- Thursday ----------------------------------------------------------------------
  await sam.page.getByRole('button', { name: /On to Thursday/ }).click();
  await jo.page.getByTestId('boardroom').waitFor();
  const thursday = Date.now();
  r = await room(sam);
  const analyst = holder('analysis');
  const recruiter = holder('recruitment');
  const other = (p) => (p === sam ? jo : sam);
  check('everyone starts at the meeting table', r.members.every((x) => x.at === 'table'));
  await shot(sam, '02-sam-thursday-at-the-table.png');

  // Split up: each reads at their own stations.
  const read = async (p) => {
    const mine = (await room(p)).members.find((x) => x.name === p.name).roles;
    for (const role of mine) {
      await go(p, role);
      for (const s of await p.page.locator(`[data-testid=station-${role}] details summary`).all()) await s.click();
      await sleep(2500);
    }
  };
  await Promise.all([read(sam), read(jo)]);
  r = await room(sam);
  say(`They split up and read. Sam is ${r.members[0].at}, Jo is ${r.members[1].at}.`);
  check('they were at different stations, each reading their own department', r.members[0].at !== r.members[1].at && r.members.every((x) => x.roles.includes(x.at)));
  await shot(sam, '03-sam-reading-at-a-station.png');

  // Regroup at the TV: the analyst puts the Brennan clip on.
  await go(analyst, 'tv');
  await analyst.page.locator('.clip-btn', { hasText: "on Brennan's side" }).first().click();
  say(`${analyst.name} walks to the TV and puts on the ball in behind on Brennan's side.`);
  await sleep(600);
  check('the other is told the clip is on, from where they stand', /has a clip on the TV/.test(await other(analyst).page.getByTestId('where').innerText()));
  const walk = await go(other(analyst), 'tv');
  await other(analyst).page.locator('.tv.small canvas').waitFor();
  check('walking over to the TV takes seconds', walk < 6, `${walk.toFixed(1)} s`);
  await sleep(2500);
  await shot(other(analyst), '04-both-at-the-tv.png');
  check('both are at the TV watching the same clip', (await room(sam)).members.every((x) => x.at === 'tv') && (await analyst.page.locator('.tv.small canvas').count()) === 1);
  await sam.page.waitForFunction(() => !window.__fc.getState().room.tv, null, { timeout: 40000 });

  // "Come and look at this": recruitment shows its item at its desk.
  await go(recruiter, 'recruitment');
  await go(other(recruiter), 'recruitment');
  await other(recruiter).page.getByTestId('being-shown').waitFor({ timeout: 8000 });
  await other(recruiter).page.locator('[data-testid=station-recruitment] details summary').first().click();
  say(`${recruiter.name} shows ${other(recruiter).name} the scout's visit at the recruitment desk.`);
  await shot(other(recruiter), '05-shown-at-the-recruitment-desk.png');
  check('a visitor reads another department\'s report at its desk, with its holder there', /scout will be at Saturday's match/.test(await other(recruiter).page.getByTestId('report-day-rec').innerText()));

  // And the other way round: the recruiter is shown something at one of the other's stations.
  const theirs = (await room(sam)).members.find((x) => x.name === other(recruiter).name).roles[0];
  await go(other(recruiter), theirs);
  await go(recruiter, theirs);
  await recruiter.page.getByTestId('being-shown').waitFor({ timeout: 8000 });
  await recruiter.page.locator(`[data-testid=station-${theirs}] details summary`).first().click();
  say(`${other(recruiter).name} shows ${recruiter.name} what is at the ${theirs} station.`);

  // Private views, then back to the table to decide.
  await sam.page.getByLabel('Centre-backs').selectOption({ label: 'Hallam + Reyes' });
  await sam.page.getByLabel('Training').selectOption('recovery');
  await sam.page.getByRole('button', { name: 'Lodge my view' }).click();
  await jo.page.getByTestId('no-preference').click();
  await Promise.all([go(sam, 'table'), go(jo, 'table')]);
  check('at the table both see the physio, the promise and the result', (await jo.page.getByTestId('physio').innerText()).includes('Hallam (34)') && (await jo.page.getByTestId('promise').count()) === 1);
  await shot(jo, '06-jo-back-at-the-table.png');
  for (const [who, label] of [[sam, 'Start Reyes instead of Brennan'], [jo, 'Train for recovery']]) {
    await who.page.getByRole('button', { name: label, exact: true }).click();
    await sleep(1500); // read the terms
    await vote(other(who), 'yes');
    await settled(who, label);
  }
  // The team sheet is a ready check, not a vote.
  for (const p of [sam, jo]) await p.page.getByTestId('ready').click();
  await jo.page.getByRole('button', { name: 'Kick off' }).waitFor({ timeout: 30000 });
  const thursdaySec = Math.round((Date.now() - thursday) / 1000);
  say(`Team sheet in after ${thursdaySec} s of Thursday: Hallam + Reyes, recovery.`);
  r = await room(sam);
  check('the eleven is the one they picked', r.lineup.map((x) => x.name).join(' ') === 'Pryce Adeyemi Hallam Reyes Soto', r.lineup.map((x) => x.name).join(' '));

  // --- Saturday: the first Northgate attack with the team they picked ----------------
  await sam.page.getByRole('button', { name: 'Kick off' }).click();
  await sam.page.waitForFunction(() => window.__fc.getState().room.moments.length > 0, null, { timeout: 120000 }).catch(() => {});
  await sleep(1500);
  r = await room(sam);
  const first = r.moments[0];
  say(first ? `Saturday, first moment worth a second look: ${first.clock} ${first.text}` : 'Saturday: nothing flagged in the first two minutes.');
  await shot(sam, '07-sam-saturday.png');
  check('recruitment has the notebook on matchday, and only recruitment', (await recruiter.page.getByRole('button', { name: /Note this moment/ }).count()) === 1 && (await other(recruiter).page.getByRole('button', { name: /Note this moment/ }).count()) === 0);

  const walks = [...sam.walks, ...jo.walks];
  console.log(`      Walking: ${walks.length} walks, longest ${Math.max(...walks).toFixed(1)} s, average ${(walks.reduce((a, b) => a + b, 0) / walks.length).toFixed(1)} s`);
  for (const u of r.meta.usage) console.log(`      ${u.name}: waited ${u.waitedSec} s on the other; opened ${u.lookedOwn} of their own reports and ${u.lookedOthers} of another department's`);
  check('each of them opened at least one report from a department they do not run', r.meta.usage.every((u) => u.lookedOthers >= 1), r.meta.usage.map((u) => `${u.name} ${u.lookedOthers}`).join(', '));
  check('nobody walked for more than six seconds', Math.max(...walks) < 6);
  check('no browser errors', problems.length === 0, problems.slice(0, 2).join(' | '));
  console.log(`RESULTS ${runId} | Thursday took ${thursdaySec} s | ${failed ? `${failed} FAILED` : 'all checks passed'} | ran ${((Date.now() - started) / 1000).toFixed(0)} s`);
  console.log(`\nScreenshots: ${OUT}`);
  await browser.close();
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error('RUN FAILED', e);
  process.exit(1);
});
