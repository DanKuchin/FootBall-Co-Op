// The whole week in each language, driven without reading a word: every
// control is found by its test id. Two seats play a short week in Hebrew and
// in Russian (and English, as the control), and at each stop the script
// checks the page's language and direction, looks for words left in the wrong
// alphabet, and saves what a player was looking at.
//
// It proves that every screen is reachable and written in the room's
// language. It cannot tell you whether the Hebrew or the Russian reads well:
// that takes a person who speaks it. Look at the screenshots.
//
//   FC_PASSAGE_SEC=60 npm start
//   BASE=http://localhost:8787 node playtest/languages.cjs          (LANGS=he,ru to choose)
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const BASE = process.env.BASE || 'http://localhost:5173';
const OUT = path.resolve(process.env.OUT || path.join(__dirname, 'out-lang'));
const LANGS = (process.env.LANGS || 'he,ru,en').split(',');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const check = (what, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`      ${ok ? 'PASS' : 'FAIL'}  ${what}${detail ? `  (${detail})` : ''}`);
};

// Words a page may hold in another alphabet without it being a mistake: what the players typed, the room code.
const NAMES = { he: ['דנה', 'יואב'], ru: ['Аня', 'Боря'], en: ['Ana', 'Ben'] };
const FOREIGN = {
  he: /[A-Za-zЀ-ӿ]{3,}/g,
  ru: /[A-Za-zא-ת]{3,}/g,
  en: /[Ѐ-ӿא-ת]{2,}/g,
};

async function week(browser, lang) {
  const dir = path.join(OUT, lang);
  fs.mkdirSync(dir, { recursive: true });
  const problems = [];
  const leftovers = new Map();
  const seat = async (name) => {
    const page = await (await browser.newContext({ viewport: { width: 1366, height: 860 }, deviceScaleFactor: 1 })).newPage();
    page.on('pageerror', (e) => problems.push(`${name}: ${e.message}`));
    return { name, page };
  };
  const room = (p) => p.page.evaluate(() => window.__fc.getState().room);
  const id = (p, testid) => p.page.getByTestId(testid);
  let n = 0;
  /** Save the screen, and note any word in the wrong alphabet. */
  const stop = async (p, label, code) => {
    await sleep(350);
    const text = await p.page.evaluate(() => document.body.innerText);
    for (const w of text.match(FOREIGN[lang]) || []) {
      // The language picker names each language in itself.
      if (w === code || NAMES[lang].includes(w) || ['English', 'עברית', 'Русский'].includes(w)) continue;
      leftovers.set(w, label);
    }
    await p.page.screenshot({ path: path.join(dir, `${String(++n).padStart(2, '0')}-${label}.png`) });
  };
  const vote = async (p) => {
    await id(p, 'vote-yes').first().click();
  };
  const settle = (p) => p.page.waitForFunction(() => !window.__fc.getState().room.ballot, null, { timeout: 60000 });
  const walk = async (p, station) => {
    if ((await id(p, `station-${station}`).count()) > 0) return;
    await id(p, `go-${station}`).click();
    await id(p, `station-${station}`).waitFor({ timeout: 10000 });
  };
  const propose = async (a, b, actionId) => {
    await walk(a, 'table');
    await id(a, `propose-${actionId}`).first().click();
    await id(b, 'ballot').waitFor();
    await sleep(500);
    await vote(b);
    await settle(a);
  };
  const playMatch = async (a, b, how) => {
    await id(a, 'kick-off').waitFor({ timeout: 60000 });
    for (const p of [a, b]) await id(p, `watch-${how}`).first().click();
    await stop(a, 'before-kick-off');
    await id(a, 'kick-off').click();
    await sleep(6000);
    await stop(b, 'match-live');
    await id(a, 'review').waitFor({ timeout: 400000 });
  };

  const [a, b] = [await seat(NAMES[lang][0]), await seat(NAMES[lang][1])];
  await a.page.goto(BASE);
  await id(a, `lang-${lang}`).click();
  const html = await a.page.evaluate(() => [document.documentElement.lang, document.documentElement.dir]);
  check(`${lang}: the first screen switches language and direction`, html[0] === lang && html[1] === (lang === 'he' ? 'rtl' : 'ltr'), html.join(' '));
  await stop(a, 'first-screen');
  await id(a, 'name-input').fill(a.name);
  await id(a, 'create-room').click();
  await id(a, 'phase').waitFor();
  const code = new URL(a.page.url()).searchParams.get('room');
  // The second seat arrives with a browser in another language: the room's language wins.
  await b.page.goto(`${BASE}/?room=${code}`);
  await id(b, 'name-input').fill(b.name);
  await id(b, 'join-room').first().click();
  await id(b, 'phase').waitFor();
  let r = await room(b);
  check(`${lang}: the room is in the language it was created in, for whoever joins`, r.lang === lang && (await b.page.evaluate(() => document.documentElement.lang)) === lang, r.lang);
  await stop(b, 'lobby', code);

  await id(a, 'take-recruitment').click();
  await id(b, 'take-analysis').click();
  await id(a, 'open-meeting').click();
  await id(b, 'meeting-clock').waitFor();
  await stop(a, 'table', code);
  await walk(a, 'recruitment');
  if (await id(a, 'more-reports').count()) await id(a, 'more-reports').locator(':scope > summary').click();
  for (const s of await a.page.locator('[data-testid^=report-] details > summary').all()) await s.click().catch(() => {});
  await stop(a, 'desk-everything-open', code);
  await walk(b, 'analysis');
  await stop(b, 'analyst-desk', code);
  await walk(b, 'tv');
  if (await id(b, 'clip-0').count()) {
    await id(b, 'clip-0').click();
    await sleep(3000);
    await stop(b, 'tv-clip', code);
    await b.page.waitForFunction(() => !window.__fc.getState().room.tv, null, { timeout: 40000 });
  }
  await walk(b, 'table');

  // Sell the captain and promise the academy player: two votes with terms on screen.
  await walk(a, 'table');
  await id(a, 'propose-bid.accept').first().click();
  await id(b, 'ballot').waitFor();
  await stop(b, 'vote-open', code);
  await vote(b);
  await settle(a);
  await propose(a, b, 'promise.make');
  await stop(a, 'after-the-sale', code);
  await propose(a, b, 'meeting.close');
  await a.page.waitForFunction(() => window.__fc.getState().room.phase === 'aftermath', null, { timeout: 30000 });
  await a.page.waitForFunction(() => window.__fc.getState().room.deals[2].status !== 'unknown', null, { timeout: 60000 });
  await stop(a, 'after-the-deadline', code);
  for (const p of [a, b]) await id(p, 'ready').click();

  await playMatch(a, b, 'full');
  r = await room(a);
  check(`${lang}: Tuesday is played and reviewed`, !!r.review && r.review.decided.length >= 2 && r.review.backs.length === 2, r.review && r.review.headline);
  await stop(a, 'tuesday-review', code);
  await a.page.locator('[data-testid=numbers] > summary').click().catch(() => {});
  await stop(a, 'tuesday-numbers', code);

  await id(a, 'next-day').click();
  await id(b, 'meeting-clock').waitFor();
  await stop(b, 'thursday-table', code);
  await walk(a, 'recruitment');
  for (const s of await a.page.locator('[data-testid^=report-] details > summary').all()) await s.click().catch(() => {});
  await stop(a, 'thursday-desk', code);
  for (const p of [a, b]) await id(p, 'no-preference').click();
  await walk(a, 'table');
  await a.page.waitForFunction(() => window.__fc.getState().room.proposals.some((p) => p.available), null, { timeout: 90000 });
  await propose(a, b, 'train:recovery');
  await stop(b, 'thursday-after-training', code);
  for (const p of [a, b]) await id(p, 'ready').click();

  await playMatch(a, b, 'highlights');
  await stop(b, 'saturday-review', code);
  await id(a, 'next-day').click();
  await id(b, 'meeting-clock').waitFor();
  await stop(a, 'monday-table', code);
  await walk(a, 'recruitment');
  for (const s of await a.page.locator('[data-testid^=report-] details > summary').all()) await s.click().catch(() => {});
  await stop(a, 'monday-desk', code);
  await propose(a, b, 'week.close');
  await id(b, 'week').waitFor({ timeout: 30000 });
  await b.page.locator('[data-testid=minutes]').click().catch(() => {});
  await stop(b, 'the-week', code);
  r = await room(b);
  check(`${lang}: the week ends with a verdict from all three`, !!r.standing.verdict && r.standing.verdict.judges.length === 3, r.standing.verdict && r.standing.verdict.headline);

  const odd = [...leftovers].map(([w, where]) => `${w} (${where})`);
  check(`${lang}: nothing on any screen is left in another alphabet`, odd.length === 0, odd.slice(0, 14).join(', '));
  check(`${lang}: no browser errors`, problems.length === 0, problems.slice(0, 2).join(' | '));
  console.log(`      ${lang}: ${n} screens saved to ${dir}`);
  for (const p of [a, b]) await p.page.context().close();
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const lang of LANGS) {
    console.log(`LANGUAGE ${lang}`);
    await week(browser, lang);
  }
  console.log(`RESULTS languages ${LANGS.join(',')} | ${failed ? `${failed} FAILED` : 'all checks passed'}`);
  await browser.close();
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error('RUN FAILED', e);
  process.exit(1);
});
