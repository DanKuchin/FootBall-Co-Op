// Four seats with (fake) microphones: can two pairs talk separately at two
// desks, does the bell open the room, does a vote, and does everyone arrive
// in match voice still connected?
//
// This uses Chromium's built-in fake microphone, which beeps. It proves the
// connections and who is sent sound; it cannot tell you how it feels to talk.
//
//   FC_PASSAGE_SEC=60 FC_ICE_SERVERS='[]' npm start
//   BASE=http://localhost:8787 node playtest/voice-check.cjs
const { chromium } = require('playwright');

const BASE = process.env.BASE || 'http://localhost:5173';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const started = Date.now();
const at = () => `${String(Math.floor((Date.now() - started) / 1000)).padStart(3, ' ')}s`;
let failed = 0;
const check = (what, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${at()} ${ok ? 'PASS' : 'FAIL'}  ${what}${detail ? `  (${detail})` : ''}`);
};
/**
 * How loud what arrived was over the listening window (root mean square, from the browser's own count
 * of received audio). The fake microphone's beep comes out around 0.05 to 0.2; silence is 0.
 */
const LOUD = 0.01;
const QUIET = 0.002;

(async () => {
  const browser = await chromium.launch({
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--disable-features=WebRtcHideLocalIpsWithMdns', '--autoplay-policy=no-user-gesture-required'],
  });
  const problems = [];
  const people = [];
  let code = '';
  for (const name of ['Ana', 'Ben', 'Cy', 'Di']) {
    const page = await (await browser.newContext({ viewport: { width: 1366, height: 768 }, permissions: ['microphone'] })).newPage();
    page.on('pageerror', (e) => problems.push(`${name}: ${e.message}`));
    await page.goto(code ? `${BASE}/?room=${code}` : BASE);
    await page.getByPlaceholder('e.g. Sam').fill(name);
    await page.getByRole('button', { name: code ? `Join room ${code}` : 'Create room' }).click();
    await page.getByTestId('phase').waitFor();
    code ||= new URL(page.url()).searchParams.get('room');
    people.push({ name, page });
  }
  const [ana, ben, cy, di] = people;
  const room = (p) => p.page.evaluate(() => window.__fc.getState().room);
  const go = async (p, station) => {
    await p.page.getByTestId(`go-${station}`).click();
    await p.page.getByTestId(`station-${station}`).waitFor({ timeout: 8000 });
  };
  /** Listen for a few seconds: for each listener, the loudest each other member was. */
  const listen = async (ms = 3500) => {
    await Promise.all(people.map((p) => p.page.evaluate(() => window.__voice.report())));
    await sleep(ms);
    const heard = {};
    for (const p of people) heard[p.name] = await p.page.evaluate(() => window.__voice.report());
    return heard;
  };
  const show = (heard) => people.map((p) => `${p.name} hears ${Object.entries(heard[p.name]).map(([n, r]) => `${n} ${r.heard.toFixed(3)}`).join(', ')}`).join(' | ');
  const pairs = (heard, test) => people.every((l) => people.every((s) => l === s || test(l.name, s.name, heard[l.name][s.name])));

  // Before the meeting: two of them sort their microphones out in the lobby, and stay connected when it opens.
  for (const p of [ana, ben]) await p.page.getByTestId('voice-join').click();
  await ana.page.waitForFunction(() => window.__fc.getState().room.voice.links.some((l) => l.state === 'direct'), null, { timeout: 20000 }).catch(() => {});
  check('voice can be joined in the lobby, before any clock is running', (await room(cy)).voice.links.map((l) => l.state).join() === 'direct' && (await room(cy)).voice.mode === 'all');

  await ana.page.getByRole('button', { name: 'Open the meeting' }).click();
  await di.page.getByTestId('boardroom').waitFor();
  const m = (await room(ana)).meta;
  console.log(`RUN ${code}-${started} | ${m.scenario} v${m.scenarioVersion} | save ${m.saveVersion} | engine ${m.engine} | voice check, fake microphones`);

  for (const p of [cy, di]) await p.page.getByTestId('voice-join').click();
  const connected = Date.now();
  await Promise.all(people.map((p) => p.page.waitForFunction(async () => Object.values(await window.__voice.report()).filter((r) => r.state === 'connected').length === 3, null, { timeout: 30000 }).catch(() => {})));
  console.log(`${at()}       voice connected for all four ${((Date.now() - connected) / 1000).toFixed(1)} s after the last of them joined`);
  await sleep(1500);
  let heard = await listen(1000);
  check('all four are connected to each other for voice', pairs(heard, (_l, _s, r) => r && r.state === 'connected'), people.map((p) => `${p.name}: ${Object.values(heard[p.name]).map((r) => r.state).join('/')}`).join(' '));
  check('every seat shows every microphone as on', (await room(di)).members.every((x) => x.mic === 'on'));
  await sleep(600);
  const links = (await room(cy)).voice.links;
  check('the room shows all six pairs as connected, to everyone', links.length === 6 && links.every((l) => l.state === 'direct'), links.map((l) => l.state).join(' '));
  check('each seat lists its three connections in the voice panel', (await ana.page.getByTestId('voice-links').locator('li.direct').count()) === 3);
  await ana.page.context().grantPermissions(['microphone', 'clipboard-read', 'clipboard-write']);
  await ana.page.getByTestId('copy-report').click();
  const report = await ana.page.evaluate(() => navigator.clipboard.readText()).catch(() => '');
  check('the test report can be copied, and says how voice connected', /Ana and Ben: direct/.test(report) && /relay configured: no/.test(report) && /Room [A-Z]{4} \|/.test(report), report.split('\n')[1]);

  // --- Two pairs, two desks ---------------------------------------------------------
  await Promise.all([go(ana, 'recruitment'), go(ben, 'recruitment'), go(cy, 'analysis'), go(di, 'analysis')]);
  heard = await listen();
  const side = { Ana: 'L', Ben: 'L', Cy: 'R', Di: 'R' };
  check('each pair hears itself at its desk', pairs(heard, (l, s, r) => side[l] !== side[s] || r.heard > LOUD), show(heard));
  check('neither pair hears the other across the room', pairs(heard, (l, s, r) => side[l] === side[s] || r.heard < QUIET), show(heard));
  check('nobody is even sent the other pair\'s sound', pairs(heard, (l, s, r) => side[l] === side[s] || r.sending === 0));
  check('the voice panel says who can hear you', /Heard by Ben/.test(await ana.page.getByTestId('voice-who').innerText()), await ana.page.getByTestId('voice-who').innerText());

  // --- Mute -------------------------------------------------------------------------
  await ben.page.getByTestId('voice-mute').click();
  await sleep(600);
  heard = await listen(2500);
  check('a muted microphone reaches nobody, and everyone sees it is muted', heard.Ana.Ben.heard < QUIET && (await room(cy)).members.find((x) => x.name === 'Ben').mic === 'muted', `Ana hears Ben ${heard.Ana.Ben.heard}`);
  await ben.page.keyboard.press('m');
  await sleep(400);
  check('M unmutes', (await room(cy)).members.find((x) => x.name === 'Ben').mic === 'on');

  // --- The bell ---------------------------------------------------------------------
  await cy.page.getByTestId('bell').click();
  await sleep(600);
  check('the bell is announced to everyone', /Cy rang the bell/.test(await ana.page.getByTestId('voice-who').innerText()));
  heard = await listen();
  check('while the bell rings, everyone hears everyone from where they stand', pairs(heard, (_l, _s, r) => r.heard > LOUD), show(heard));
  await ana.page.waitForFunction(() => !window.__fc.getState().room.voice.bell, null, { timeout: 30000 });
  await sleep(800); // voices fade over a fraction of a second rather than cutting off mid-word
  heard = await listen(2500);
  check('when it stops, the desks are private again', pairs(heard, (l, s, r) => side[l] === side[s] || r.heard < QUIET), show(heard));

  // --- A formal vote ----------------------------------------------------------------
  await go(ana, 'table');
  await ana.page.getByRole('button', { name: 'Promise Reyes a start', exact: true }).click();
  await di.page.getByTestId('ballot').waitFor();
  heard = await listen(3000);
  check('a vote is heard by the whole room', pairs(heard, (_l, _s, r) => r.heard > LOUD), show(heard));
  for (const p of [ben, cy]) await p.page.getByRole('button', { name: 'Vote yes' }).click();
  await ana.page.waitForFunction(() => !window.__fc.getState().room.ballot);

  // --- Into the match ---------------------------------------------------------------
  const pass = async (label) => {
    await ana.page.getByRole('button', { name: label, exact: true }).click();
    await di.page.getByTestId('ballot').waitFor();
    for (const p of [ben, cy]) await p.page.getByRole('button', { name: 'Vote yes' }).click();
    await ana.page.waitForFunction(() => !window.__fc.getState().room.ballot);
  };
  await pass('Call the deadline now');
  await ana.page.waitForFunction(() => window.__fc.getState().room.phase === 'aftermath');
  for (const p of people) await p.page.getByTestId('ready').click();
  await ana.page.getByRole('button', { name: 'Kick off' }).click();
  await sleep(1500);
  heard = await listen();
  check('at kick-off all four are in one channel and nobody was dropped', pairs(heard, (_l, _s, r) => r && r.state === 'connected' && r.heard > LOUD), show(heard));
  check('the match screen keeps the microphone button', await di.page.getByTestId('voice-mute').isVisible());

  check('no browser errors', problems.length === 0, problems.slice(0, 2).join(' | '));
  console.log(`RESULTS ${code}-${started} | ${failed ? `${failed} FAILED` : 'all voice checks passed'} | ran ${((Date.now() - started) / 1000).toFixed(0)} s`);
  await browser.close();
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error('RUN FAILED', e);
  process.exit(1);
});
