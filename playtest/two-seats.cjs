// Two people, every department between them, at normal speed: the whole week.
// This is the run where reading load hurts most, so each seat "reads" at a
// fixed pace before it is allowed to speak or vote, and the script times how
// long it takes each of them to have a recommendation.
//
//   npm run build && npm start           (or npm run dev)
//   BASE=http://localhost:8787 node playtest/two-seats.cjs
//
// Takes about seventeen minutes. Options: BASE, OUT, WPM (reading speed, default 220).
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const BASE = process.env.BASE || 'http://localhost:5173';
const OUT = path.resolve(process.env.OUT || path.join(__dirname, 'out-two'));
const WPM = Number(process.env.WPM || 220);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const started = Date.now();
const at = () => { const s = Math.floor((Date.now() - started) / 1000); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
const say = (...a) => console.log(at(), ...a);
const words = (t) => t.trim().split(/\s+/).filter(Boolean).length;
const notes = [];
const note = (k, v) => { notes.push([k, v]); console.log(`      ${k}: ${v}`); };

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const problems = [];
  const person = async (name) => {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => problems.push(`${name}: ${e.message}`));
    return { name, page };
  };
  const room = (p) => p.page.evaluate(() => window.__fc.getState().room);
  const shot = (p, f) => p.page.screenshot({ path: path.join(OUT, f) });
  const join = async (p, code) => {
    await p.page.goto(code ? `${BASE}/?room=${code}` : BASE);
    await p.page.getByPlaceholder('e.g. Sam').fill(p.name);
    await p.page.getByRole('button', { name: code ? `Join room ${code}` : 'Create room' }).click();
    await p.page.getByTestId('phase').waitFor();
  };
  /** Read for as long as that many words take. */
  const read = async (n) => sleep((n / WPM) * 60000);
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
    await p.page.getByRole('button', { name: label, exact: true }).click();
  };
  const vote = async (p, choice) => {
    await p.page.getByTestId('ballot').waitFor();
    // Read the exact terms before voting.
    await read(words(await p.page.locator('.vote-terms').first().innerText().catch(() => '')));
    await p.page.getByRole('button', { name: `Vote ${choice}` }).click();
  };
  const settled = (p, label) => p.page.waitForFunction((l) => { const r = window.__fc.getState().room; return !r.ballot && r.lastBallot && r.lastBallot.label === l; }, label, { timeout: 90000 });

  const ana = await person('Ana'); // recruitment + development
  const ben = await person('Ben'); // tactics + analysis
  await join(ana);
  const code = new URL(ana.page.url()).searchParams.get('room');
  await join(ben, code);
  const meta = (await room(ana)).meta;
  const runId = `${code}-${started}`;
  console.log(`RUN ${runId} | ${meta.scenario} v${meta.scenarioVersion} | save ${meta.saveVersion} | engine ${meta.engine} | seeds ${meta.seeds.tuesday}/${meta.seeds.saturday} | spell ${meta.spellSec}s, deadline ${meta.deadlineSec}s, club day ${meta.daySec}s | reading ${WPM} wpm`);
  say(`Room ${code}. Both read the secretary's handover.`);
  await read(words((await room(ana)).handover.join(' ')));
  await ana.page.getByRole('button', { name: 'Take Recruitment' }).click();
  await ana.page.getByRole('button', { name: 'Take Development' }).click();
  await ana.page.getByRole('button', { name: 'Open the meeting' }).click();
  await ben.page.getByTestId('meeting-clock').waitFor();
  const opened = Date.now();
  say('The meeting opens: five minutes on the clock.');

  // --- Reading load -----------------------------------------------------------------
  for (const p of [ana, ben]) {
    const r = await room(p);
    const head = r.desk.reduce((n, c) => n + words(c.title) + words(c.headline), 0);
    const all = head + r.desk.reduce((n, c) => n + words(c.lines.join(' ')) + words(c.basis), 0);
    // What is in front of the seat without opening anything: one lead report per department.
    const lead = r.desk.filter((c) => !c.more).reduce((n, c) => n + words(c.title) + words(c.headline), 0);
    p.desk = r.desk;
    p.head = lead;
    p.all = all;
    note(`${p.name}'s desk`, `${r.desk.length} reports; shown first ${lead} words (${Math.round((lead / WPM) * 60)} s); every first sentence ${head} words; everything ${all} words (${Math.round((all / WPM) * 60)} s)`);
  }
  /** A report that is not its department's lead sits behind "More": open that first. */
  const openMore = async (p) => {
    const more = p.page.getByTestId('more-reports');
    if ((await more.count()) && !(await more.evaluate((d) => d.open))) await more.locator(':scope > summary').click();
  };
  // Each reads what is shown first, then opens the numbers of the two reports their recommendation rests on.
  const form = async (p, ids) => {
    const extra = p.desk.filter((c) => ids.includes(c.id)).reduce((n, c) => n + words(c.lines.join(' ')) + words(c.basis), 0);
    await read(p.head + extra);
    for (const id of ids) {
      await go(p, deskOf(id));
      await openMore(p);
      await p.page.getByTestId(`report-${id}`).locator('summary').click();
    }
    p.readyAt = Date.now();
    return Math.round((p.readyAt - opened) / 1000);
  };
  const [anaReady, benReady] = await Promise.all([form(ana, ['rec-firm', 'dev-kid']), form(ben, ['ana-prevents', 'ana-exposed'])]);
  note('Time to a recommendation', `Ana ${anaReady} s, Ben ${benReady} s after the meeting opened`);
  await shot(ana, '01-ana-desk-read.png');

  // --- They disagree ---------------------------------------------------------------
  await go(ana, 'recruitment');
  // The firm deal is not recruitment's lead report: it is behind "More".
  await openMore(ana);
  await ana.page.getByTestId('report-rec-firm').getByRole('button', { name: 'Put on the table' }).click();
  await go(ben, 'analysis');
  await openMore(ben);
  await ben.page.getByTestId('report-ana-prevents').getByRole('button', { name: 'Put on the table' }).click();
  await Promise.all([go(ana, 'table'), go(ben, 'table')]);
  say('Ana tables the Maddox deal; Ben tables what Hallam prevents. Each reads the other\'s first sentence.');
  await read(60);
  await propose(ana, 'Sell Hallam to Harbour City');
  note('Clock left at the first proposal', `${(await room(ana)).clockSecondsLeft} s of ${300}`);
  await vote(ben, 'no');
  await settled(ana, 'Sell Hallam to Harbour City');
  say('Ana proposes selling. Ben votes no: 1–1, Hallam stays.');
  await propose(ana, 'Promise Reyes a start');
  await vote(ben, 'yes');
  await settled(ana, 'Promise Reyes a start');
  say('They agree on one thing: Reyes is promised Saturday.');
  await propose(ben, 'Call the deadline now');
  await vote(ana, 'yes');
  await ana.page.waitForFunction(() => window.__fc.getState().room.phase === 'aftermath', null, { timeout: 60000 });
  note('Meeting length', `${Math.round((Date.now() - opened) / 1000)} s from opening to the deadline being called`);
  await ana.page.waitForFunction(() => window.__fc.getState().room.deals[2].status !== 'unknown', null, { timeout: 60000 });
  const ready = (p) => p.page.getByTestId('ready').click();
  await ready(ana);
  await ready(ben);
  await ben.page.getByRole('button', { name: 'Kick off' }).waitFor({ timeout: 30000 });

  // --- Tuesday -----------------------------------------------------------------------
  await ben.page.getByRole('button', { name: 'Kick off' }).click();
  say('Tuesday kicks off: the second half, watched in full, Hallam in the side, playing through Castleton\'s press.');
  await ana.page.getByTestId('review').waitFor({ timeout: 400000 });
  let r = await room(ana);
  say(`Tuesday ends ${r.review.headline}.`);
  for (const line of r.review.happened) console.log(`      happened: ${line}`);
  for (const inc of r.review.incidents) console.log(`      incident: ${inc.clock} ${inc.text}`);
  const tuesdayReview = JSON.stringify([r.review.happened, r.review.incidents.map((i) => i.text)]);
  await shot(ben, '02-ben-tuesday-review.png');
  await read(words(r.review.decided.join(' ') + ' ' + r.review.happened.join(' ')));
  const top = r.review.incidents[0];
  if (top) {
    await ben.page.locator('.incidents button').first().click();
    say(`Ben puts ${top.clock} back on the TV: ${top.text}`);
    await ana.page.waitForFunction(() => !window.__fc.getState().room.tv, null, { timeout: 40000 });
  }

  // --- Thursday ------------------------------------------------------------------------
  await ana.page.getByRole('button', { name: /On to Thursday/ }).click();
  await ben.page.getByTestId('meeting-clock').waitFor();
  const thursday = Date.now();
  for (const p of [ana, ben]) {
    const d = (await room(p)).desk;
    p.day = d;
    await 0;
    note(`${p.name}'s Thursday desk`, `${d.length} items, first sentences ${d.reduce((n, c) => n + words(c.headline), 0)} words`);
  }
  r = await room(ana);
  await Promise.all([ana, ben].map((p) => read(p.day.reduce((n, c) => n + words(c.headline), 0) + words(r.physio.join(' ')) + words(r.promises.map((x) => x.terms + ' ' + x.detail).join(' ')))));
  note('Time to a Thursday recommendation', `${Math.round((Date.now() - thursday) / 1000)} s`);

  // Each seat lodges its own view from its own desk, before either has said a word.
  // Ana (recruitment + development) has the promise and the player in front of her.
  // Ben (tactics + analysis) has Northgate and the one moment from Tuesday.
  const lodgeView = async (p, pairWanted, training) => {
    const options = await p.page.getByLabel('Centre-backs').locator('option').allInnerTexts();
    const pick = options.find((o) => o.split(' + ').sort().join() === pairWanted.split(' + ').sort().join());
    await p.page.getByLabel('Centre-backs').selectOption({ label: pick });
    await p.page.getByLabel('Training').selectOption(training);
    await p.page.getByRole('button', { name: 'Lodge my view' }).click();
    await p.page.getByTestId('own-view-lodged').waitFor();
  };
  const benDesk = JSON.stringify(ben.day);
  const benPair = /got in behind on Hallam's side/.test(benDesk) ? 'Reyes + Brennan' : 'Hallam + Brennan';
  await lodgeView(ana, 'Hallam + Reyes', 'recovery');
  await lodgeView(ben, benPair, 'restDefence');
  note('Private views before talking', `Ana: Hallam + Reyes, recovery (her desk has the promise and the physio's worry). Ben: ${benPair}, rest defence (his desk has Northgate's forwards and Tuesday's moment).`);

  // The selection rests on what Tuesday showed: this is the thing to be able to name before Saturday.
  // What the review listed, the minutes, and Ben's Thursday item: any of them may carry it.
  const tuesday = (await ben.page.evaluate(() => window.__fc.getState().room.log.map((l) => l.text))).join(' ');
  const hallamCaught = [tuesdayReview, tuesday, JSON.stringify(ben.day)].some((t) => /got in behind on Hallam's side/.test(t));
  const hallamTired = r.physio.some((l) => /^Hallam.*off his pace/.test(l));
  const out = hallamCaught ? 'Hallam' : 'Brennan';
  const why = hallamCaught
    ? `On Tuesday a runner got in behind Hallam, the physio says he is ${hallamTired ? 'short of pace' : 'fine'}, and Northgate leave two quick forwards on halfway.`
    : `On Tuesday nobody got in behind Hallam and he won his headers, so he keeps his place${hallamTired ? ' even though the physio says he is short of pace' : ''}; the promise costs Brennan his.`;
  note('What Tuesday changed or strengthened', why);
  await shot(ana, '03-ana-thursday.png');
  await propose(ana, `Start Reyes instead of ${out}`);
  await ben.page.getByTestId('ballot').waitFor();
  await shot(ben, '04-ben-selection-vote.png');
  await vote(ben, 'yes');
  await settled(ana, `Start Reyes instead of ${out}`);
  say(`They vote 2–0 to start Reyes instead of ${out}. The promise will be kept.`);
  const focus = hallamCaught || out === 'Brennan' ? 'Train rest defence' : 'Train playing out';
  await propose(ben, focus);
  await vote(ana, 'yes');
  await settled(ben, focus);
  say(`Training: ${focus.toLowerCase()}.`);
  await ready(ana);
  await ready(ben);
  await ben.page.getByRole('button', { name: 'Kick off' }).waitFor({ timeout: 30000 });
  note('Thursday length', `${Math.round((Date.now() - thursday) / 1000)} s`);

  // --- Saturday ------------------------------------------------------------------------
  // Both would rather have the highlights this time.
  for (const p of [ana, ben]) await p.page.getByTestId('watch-highlights').click();
  await sleep(400);
  note('How Saturday is taken', (await room(ana)).watch.mode);
  await ana.page.getByRole('button', { name: 'Kick off' }).click();
  say('Saturday kicks off against Northgate, as highlights.');
  await sleep(20000);
  await shot(ana, '05-ana-saturday-live.png');
  await ben.page.getByTestId('review').waitFor({ timeout: 400000 });
  r = await room(ben);
  say(`Saturday ends ${r.review.headline}.`);
  await shot(ben, '06-ben-final-review.png');
  for (const line of r.review.decided) console.log(`      decided: ${line}`);
  for (const line of r.review.happened) console.log(`      happened: ${line}`);
  for (const b of r.review.backs) console.log(`      ${b.name}: headers ${b.headers}, beaten in behind ${b.behind}, stopped / passed ${b.duels}`);
  for (const line of r.review.before) console.log(`      before: ${line}`);
  note('Promise', `${r.promises[0].status}: ${r.promises[0].detail}`);

  // --- Monday --------------------------------------------------------------------------
  await ana.page.getByRole('button', { name: /On to Monday/ }).click();
  await ben.page.getByTestId('meeting-clock').waitFor();
  const talk = (await room(ana)).desk.find((c) => c.id === 'mon-dev');
  say(`Monday. Ana hears from the player: ${talk.headline}`);
  await read(words(talk.headline + ' ' + talk.lines.join(' ')));
  await propose(ana, 'Turn Fenwick Town down');
  await vote(ben, 'yes');
  await ana.page.getByTestId('week').waitFor({ timeout: 30000 });
  await ben.page.getByTestId('week').waitFor({ timeout: 30000 }); // both seats have the finished week before it is written down
  r = await room(ben);
  for (const line of r.week) console.log(`      week: ${line}`);
  note('Whole flow', `${at()} from sitting down to the end of the week`);
  console.log(`RESULTS ${runId} | ${r.meta.results.join(' | ')}`);

  // Leave the seats behind so a restart check can come back to this save.
  const seats = await Promise.all([ana, ben].map((p) => p.page.evaluate((c) => localStorage.getItem(`fc.seat.${c}`), code)));
  fs.writeFileSync(path.join(OUT, 'save.json'), JSON.stringify({ runId, code, seat: JSON.parse(seats[0]), results: r.meta.results, week: r.week, decisions: r.decisions.map((d) => d.label), promise: r.promises[0].status, cashK: r.finance.cashK }, null, 2));
  if (problems.length) console.log('browser errors:', problems.slice(0, 3));
  await browser.close();
})().catch((e) => {
  console.error('RUN FAILED', e);
  process.exit(1);
});
